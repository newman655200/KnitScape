import path from 'node:path';
import os from 'node:os';
import { randomBytes, createHash } from 'node:crypto';
import { mkdir, writeFile, readFile, rm, cp, realpath } from 'node:fs/promises';
import { existsSync, cpSync, rmSync, mkdirSync, realpathSync } from 'node:fs';
import { ApiError, sendJson, sendError, isAllowedRequest, streamBody, readPackage, readJson } from './http.mjs';
import { findBlender as discoverBlender } from './blender.mjs';
import { runProcess, killTree, killTreeSync } from './process.mjs';
import { createProjectStore } from './projects.mjs';
import { createYarnStore } from './yarns.mjs';
import { prepareFabricBakeParameters, computeGreigeDensity, computeFabricBakeSignature, FABRIC_BAKE_RECIPE_VERSION } from '../../src/domain/fabricBakeInput.js';
import { prepareStructureInput } from '../../src/fabricGeometry/index.js';

const FACES = ['technicalFace', 'technicalBack'];
const MAPS = ['baseColor','normal','normalDirectX','height','roughness','ambientOcclusion','opacity'];
const STAGES = ['geometry','bake','previewFace','previewBack','packaging'];
const TIMEOUTS = { geometry: 1800000, bake: 1800000, previewFace: 1200000, previewBack: 1200000 };
const FALLBACK = '--device GPU requested but no supported Cycles GPU was found';
const inside = (file, root) => { const relative=path.relative(root,file); return !relative || (!relative.startsWith('..'+path.sep) && relative !== '..' && !path.isAbsolute(relative)); };
const readJsonFile = async file => JSON.parse(await readFile(file,'utf8'));
function optionsFrom(url) {
  const params=url.searchParams, sizing=params.get('sizing')??'density', source=params.get('source');
  const number=key=>Number(params.get(key)), pxPerMm=number('pxPerMm');
  const invalid=()=>new ApiError(400,'INVALID_BAKE_OPTIONS','Invalid fabric bake options.');
  if (params.has('tint') || new Set(params.keys()).size !== params.size) throw invalid();
  if (!['measured','processCard','estimate'].includes(source) || ![400,200].includes(pxPerMm)) throw invalid();
  const options={pxPerMm,sizing}, appearance={};
  if (params.has('coreWidth')) {
    if (!['1.15','1.25','1.35'].includes(params.get('coreWidth'))) throw invalid();
    appearance.coreWidth=number('coreWidth');
  }
  if (params.has('hairBand')) {
    if (params.get('hairBand')!=='1') throw invalid();
    appearance.hairBand=true;
  }
  if (params.has('fabricColor')) {
    const color=params.get('fabricColor');
    if (!/^[0-9a-fA-F]{6}$/.test(color)) throw invalid();
    appearance.fabricColor='#'+color.toLowerCase();
  }
  if (Object.keys(appearance).length) options.appearance=appearance;
  if (sizing==='greige') {
    const needleCount=number('needleCount'), widthIn=number('widthIn'), yardWeightG=number('yardWeightG');
    if (!Number.isInteger(needleCount) || needleCount<1 || needleCount>100000 ||
        !(widthIn>0 && widthIn<=400 && yardWeightG>0 && yardWeightG<=10000) ||
        params.has('wpc') || params.has('cpc')) throw invalid();
    return {size:{source,greige:{needleCount,widthIn,yardWeightG}},...options};
  }
  const wpc=number('wpc'), cpc=number('cpc');
  if (!['density','yarnLength'].includes(sizing) || ![wpc,cpc].every(value=>Number.isFinite(value)&&value>0&&value<=200)) throw invalid();
  return {size:{wpc,cpc,source},...options};
}
function checkImageSize(cell,pxPerMm,derived) {
  const width=Math.ceil(cell.W*pxPerMm),height=Math.ceil(cell.H*pxPerMm);
  if (width*height>4000000) throw new ApiError(derived?500:400,'BAKE_IMAGE_TOO_LARGE','Estimated bake image exceeds four million pixels.',
    {width,height,...(derived?{wpc:derived.wpc,cpc:derived.cpc}:{})});
}
async function validPng(file,width,height) {
  const bytes=await readFile(file), signature=[137,80,78,71,13,10,26,10];
  if (bytes.length<33 || !signature.every((byte,i)=>bytes[i]===byte) || bytes.toString('ascii',12,16)!=='IHDR' ||
    bytes.readUInt32BE(16)!==width || bytes.readUInt32BE(20)!==height) throw new Error(`Invalid PNG header or dimensions: ${path.basename(file)}`);
  return bytes;
}

/** All injection is in this factory; no test mode is exposed through HTTP or environment variables. */
export function createLocalService({ repositoryRoot, httpServer, projectsDirectory, yarnsDirectory, keepDirectory,
  findBlender=discoverBlender, geometryCommand, stageTimeouts={}, completedLifetimeMs=3600000 }={}) {
  const root=path.resolve(repositoryRoot ?? '.'), directory=path.resolve(projectsDirectory ??
    (path.isAbsolute(process.env.KNITSCAPE_PROJECTS_DIR ?? '') ? process.env.KNITSCAPE_PROJECTS_DIR : path.join(root,'Projects')));
  const yarnDirectory=path.resolve(yarnsDirectory ??
    (path.isAbsolute(process.env.KNITSCAPE_YARNS_DIR ?? '') ? process.env.KNITSCAPE_YARNS_DIR : path.join(root,'Yarns')));
  const keepInput=keepDirectory ?? process.env.KNITSCAPE_BAKE_KEEP_DIR;
  let keep=keepInput && path.isAbsolute(keepInput) && !inside(path.resolve(keepInput),root) ? path.resolve(keepInput) : null;
  if (keepInput && !keep) console.warn('KNITSCAPE_BAKE_KEEP_DIR ignored: expected an absolute path outside the repository.');
  const projects=createProjectStore({directory}), yarns=createYarnStore({directory:yarnDirectory}), jobs=new Map();
  const settingsFile=path.join(directory,'.local-settings.json');
  async function configuredBlenderPath() {
    try {
      const settings=await readJsonFile(settingsFile);
      return typeof settings?.blenderPath==='string' ? settings.blenderPath : '';
    } catch { return ''; }
  }
  async function blenderEnvironment() {
    const configuredPath=await configuredBlenderPath();
    return {...await findBlender({configuredPath}),configuredPath};
  }
  async function setBlenderPath(req) {
    const body=await readJson(req,os.tmpdir()), configuredPath=body?.path;
    if(typeof configuredPath!=='string')throw new ApiError(400,'BLENDER_PATH_INVALID','Invalid Blender path.',{reason:'Path must be a string.'});
    const environment=await findBlender({configuredPath});
    const candidate=environment.candidates.find(item=>item.source==='configured');
    if(configuredPath&&!candidate?.ok)throw new ApiError(400,'BLENDER_PATH_INVALID','Invalid Blender path.',{reason:candidate?.reason??'Configured path could not be checked.'});
    await mkdir(directory,{recursive:true});
    await writeFile(settingsFile,JSON.stringify({blenderPath:configuredPath},null,2)+'\n');
    return {...environment,configuredPath};
  }
  let active=null, pendingJob=null, accepting=false, closed=false;
  const snapshot=job=>({id:job.id,state:job.state,stage:job.stage,stages:job.stages.map(stage=>({...stage,
    seconds:stage.state==='running' ? (Date.now()-Date.parse(stage.startedAt))/1000 : stage.seconds})),
    elapsedSeconds:((job.endedAt??Date.now())-job.startedAt)/1000,signature:job.signature,
    ...(job.stage==='geometry'&&job.geometryRun?{geometryRun:job.geometryRun}:{}),
    ...(job.stage==='bake'?{facesDone:job.facesDone}:{}),...(job.error?{error:job.error}:{}),...(job.result?{result:job.result}:{})});
  async function archive(job) {
    if (!keep || job.archived || !existsSync(job.directory)) return;
    // Resolve existing parents before writing: an external symlink must not lead back into the checkout.
    await mkdir(keep,{recursive:true});
    const actual=await realpath(keep);
    if (inside(actual,await realpath(root))) {console.warn('KNITSCAPE_BAKE_KEEP_DIR ignored: resolved path is inside repository.');keep=null;return;}
    await cp(job.directory,path.join(keep,job.id),{recursive:true});job.archived=true;
  }
  async function release(job) {
    clearTimeout(job.expiry);
    try { await archive(job); } catch(error) { console.error('Unable to retain diagnostic bake directory:',error); }
    finally { await rm(job.directory,{recursive:true,force:true,maxRetries:3,retryDelay:100});job.files={}; }
    if (job.result) delete job.result;
  }
  function setStage(job,name) {
    job.stage=name;
    const stage=job.stages.find(row=>row.name===name);stage.state='running';stage.startedAt=new Date().toISOString();
    return stage;
  }
  function endStage(stage,state) {stage.state=state;stage.seconds=(Date.now()-Date.parse(stage.startedAt))/1000;}
  async function validateStage(job,stage) {
    try {
      if (stage==='geometry') {
        const structure=await readJsonFile(path.join(job.directory,'structure','structure.json'));
        await readJsonFile(path.join(job.directory,'structure','summary.json'));
        if (job.options.sizing==='yarnLength') checkImageSize(structure.cell,job.options.pxPerMm,structure.geometryMetadata.sizing.derived);
      } else if (stage==='bake') {
        const metadata=await readJsonFile(path.join(job.directory,'bake','metadata.json'));
        for (const face of FACES) {
          if (!metadata.faces?.[face]) throw new Error(`Missing ${face} metadata.`);
          for (const map of MAPS) await validPng(path.join(job.directory,'bake',`${face}_${map==='ambientOcclusion'?'ao':map}.png`),metadata.width,metadata.height);
        }
      } else {
        const face=stage==='previewFace'?'technicalFace':'technicalBack', name=`preview_oblique_20mm_${face}`;
        const metadata=await readJsonFile(path.join(job.directory,'preview',name+'.json'));
        if (!['complete','memory-limit-exceeded'].includes(metadata.status)) throw new Error(`Incomplete ${face} preview.`);
        await validPng(path.join(job.directory,'preview',name+'.png'),metadata.width,metadata.height);
      }
    } catch(error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(500,'OUTPUT_INVALID','Stage output is invalid.',{stage,check:error.message});
    }
  }
  function blenderCommand(job,stage) {
    const bake=stage==='bake', script=path.join(root,'tools','blender',bake?'bake_knit_texture.py':'render_fabric_preview.py');
    const args=[...(job.blender.commandPrefix??[]),'-b','--factory-startup','--python-exit-code','1','-P',script,'--','--in',path.join(job.directory,'structure'),'--out',path.join(job.directory,bake?'bake':'preview')];
    if (bake) args.push('--px-per-mm',String(job.options.pxPerMm),'--samples','256');
    else args.push('--view','oblique','--size-mm','20','--face',stage==='previewFace'?'technicalFace':'technicalBack');
    args.push('--device',job.device); return {executable:job.blender.path,args};
  }
  async function packageResult(job) {
    const structure=await readJsonFile(path.join(job.directory,'structure','structure.json'));
    const summary=await readJsonFile(path.join(job.directory,'structure','summary.json'));
    const bake=await readJsonFile(path.join(job.directory,'bake','metadata.json')), faces={},assets={};
    async function asset(key,file,width,height) {
      const bytes=await validPng(file,width,height);job.files[key]=file;
      assets[key]={mimeType:'image/png',byteLength:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),url:`/api/fabric-bake/jobs/${job.id}/files/${key}`};
    }
    for (const face of FACES) {
      const previewName=`preview_oblique_20mm_${face}`;
      const preview=await readJsonFile(path.join(job.directory,'preview',previewName+'.json'));
      const range=bake.faces[face].heightRangeMm;
      faces[face]={width:bake.width,height:bake.height,pixelPitchMm:bake.pixelPitchMm,heightRangeMm:range,
        displacementAmountMm:range[1]-range[0],preview:{anyRGBChannel255PixelRatio:preview.clipping.anyRGBChannel255PixelRatio,memoryWithinLimit:preview.memoryWithinLimit}};
      for (const map of MAPS) await asset(`${face}_${map}`,path.join(job.directory,'bake',`${face}_${map==='ambientOcclusion'?'ao':map}.png`),bake.width,bake.height);
      await asset(`preview_${face}`,path.join(job.directory,'preview',previewName+'.png'),preview.width,preview.height);
    }
    const geometry=summary.geometry, source=structure.source;
    const yarns=Object.entries(job.parameters.yarnParameters).map(([yarnId,parameters])=>({yarnId,
      name:job.yarnNames[yarnId],roles:[...new Set(structure.yarns.filter(y=>y.yarnId===yarnId).map(y=>y.role))],
      tex:parameters.tex.value,fiberDensity:parameters.densityGPerCm3.value,packingFraction:parameters.phi0.value,
      diameterMm:structure.yarns.find(y=>y.yarnId===yarnId).diameterMm,
      sources:{tex:parameters.tex.source,fiberDensity:parameters.densityGPerCm3.source,packingFraction:parameters.phi0.source}}));
    const cell={...job.options.size};
    const geometrySummary={...structure.cell,kb:0.002,stopCondition:geometry.stopCondition,rhoSeg:geometry.rhoSeg,rhoOwn:geometry.rhoOwn,
      maxSegmentStrain:geometry.maxSegmentStrain,yarnCount:summary.yarnCount,sampleCount:summary.sampleCount,yarns};
    if (job.options.sizing==='yarnLength') {
      const {derived:{wpc,cpc},target,excludes}=structure.geometryMetadata.sizing;
      cell.sizing='yarnLength';
      cell.derived={wpc,cpc};
      geometrySummary.sizing={...summary.sizing,targetMainMeanMmPerNeedle:target.mainMeanMmPerNeedle,
        deviation:{wpc:cell.wpc/wpc-1,cpc:cell.cpc/cpc-1},excludes};
    } else if (job.options.sizing==='greige') {
      cell.greige={...cell.greige,gsm:job.gsm};
      const {derived,...range}=summary.sizing;
      geometrySummary.sizing={...range,targetMainMeanMmPerNeedle:structure.geometryMetadata.sizing.target.mainMeanMmPerNeedle};
    }
    return {fabricTextureBake:{signature:job.signature,cell,pxPerMm:job.options.pxPerMm,generatedAt:new Date().toISOString(),
      generator:{name:'KnitScape FT-3 Blender bake',recipeVersion:FABRIC_BAKE_RECIPE_VERSION,repositoryCommit:source.repositoryCommit,
        generatorVersion:source.generatorVersion,blenderVersion:bake.blenderVersion,device:{type:bake.device.type,backend:bake.device.backend},deviceFallback:job.deviceFallback,
        bake:{samples:256,kb:0.002},preview:{view:'oblique',sizeMm:20,width:1600,height:1200,samples:128}},faces,
      geometrySummary,assets,...(job.options.appearance && {appearance:job.options.appearance})}};
  }
  async function execute(job) {
    try {
      for (const name of STAGES) {
        if (closed || job.cancelRequested) return;
        const stage=setStage(job,name);
        if (name==='packaging') {
          try {job.result=await packageResult(job);} catch(error) {throw new ApiError(500,'OUTPUT_INVALID','Result packaging failed.',{stage:name,check:error.message});}
        } else {
          const command=name==='geometry' ? (geometryCommand ? await geometryCommand({jobDirectory:job.directory,jobFile:path.join(job.directory,'job.json')})
            : {executable:process.execPath,args:[path.join(root,'tools','local-service','structure-export.mjs'),'--job',path.join(job.directory,'job.json')]}) : blenderCommand(job,name);
          let result=await runProcess(job,command,{root,stage:name,timeout:stageTimeouts[name]??TIMEOUTS[name]});
          if (job.cancelRequested) return;
          if (!result.timedOut && result.code!==0 && name!=='geometry' && job.device==='GPU' && result.output.includes(FALLBACK)) {
            job.device='CPU';job.deviceFallback=true;
            if (name==='bake') job.facesDone=0;
            result=await runProcess(job,blenderCommand(job,name),{root,stage:name,timeout:stageTimeouts[name]??TIMEOUTS[name],attempt:2});
          }
          if (job.cancelRequested) return;
          if (result.timedOut) throw new ApiError(500,'TIMEOUT','Bake stage timed out.',{stage:name});
          if (result.code!==0) {
            if (name==='geometry') {
              const {code,runs,timings,memory,...details}=await readJsonFile(path.join(job.directory,'error.json')).catch(()=>({stopCondition:null,rhoSeg:null,S:null}));
              if (['yarnLength','greige'].includes(job.options.sizing)) details.run??=job.geometryRun?.index??null;
              const failure=['YARN_LENGTH_TOO_SHORT','YARN_LENGTH_NOT_CONVERGED','YARN_LENGTH_DENSITY_MISMATCH'].includes(code)?code:'GEOMETRY_FAILED';
              throw new ApiError(500,failure,'Structure geometry failed.',details);
            }
            throw new ApiError(500,'BLENDER_FAILED','Blender stage failed.',{stage:name,exitCode:result.code,stderr:result.stderr.split(/\r?\n/).slice(-40).join('\n')});
          }
          await validateStage(job,name);
        }
        endStage(stage,'done');
      }
      await archive(job);
      if (closed || job.cancelRequested) return;
      job.endedAt=Date.now();if(active===job)active=null;job.state='done';
      job.expiry=setTimeout(()=>{void release(job).catch(console.error);},completedLifetimeMs);job.expiry.unref();
    } catch(error) {
      if (job.cancelRequested) return;
      job.error={code:error instanceof ApiError?error.code:'OUTPUT_INVALID',message:error.message,...(error.details?{details:error.details}:{})};
      const stage=job.stages.find(row=>row.state==='running');if(stage)endStage(stage,'failed');
      try {await release(job);} catch(cleanupError) {console.error('Bake cleanup failed:',cleanupError);}
      job.endedAt=Date.now();if(active===job)active=null;job.state='failed';
    } finally { if (active===job && !job.cancelRequested) active=null; }
  }
  async function start(req,url) {
    if (accepting || active) {req.resume();throw new ApiError(409,'BAKE_BUSY','A fabric bake job is already running.');}
    accepting=true;let job,loaded;
    try {
      const options=optionsFrom(url),id=randomBytes(16).toString('hex');
      job={id,directory:path.join(os.tmpdir(),`knitscape-bake-${id}`),options,files:{},facesDone:0,device:'GPU',deviceFallback:false};
      pendingJob=job;job.request=req;
      await mkdir(job.directory);const projectFile=path.join(job.directory,'input.knitscape');
      await streamBody(req,projectFile);loaded=await readPackage(projectFile);const {project,registry}=loaded;
      if (closed || job.cancelRequested) throw new ApiError(503,'SERVICE_CLOSED','The local service is closing.');
      if (project.fabricTextureBake) throw new ApiError(400,'BAKE_INPUT_HAS_RESULT','Bake input already contains a result.');
      const {sizing,size,appearance}=options;
      if (sizing==='greige') {
        const {wpc,cpc,gsm,missing}=computeGreigeDensity({project,...size.greige});
        if (missing.length) throw new ApiError(400,'YARN_LENGTH_MISSING','All yarns require process lengths.',{feeds:missing});
        Object.assign(size,{wpc,cpc});
        job.gsm=gsm;
      }
      const parameters=prepareFabricBakeParameters({project,size});
      if (parameters.problems.length) throw new ApiError(400,'YARN_PROPERTIES_MISSING','Assigned yarns are missing physical properties.',{yarns:parameters.problems});
      let input;
      try {input=prepareStructureInput({project,size:parameters.size,yarnParameters:parameters.yarnParameters});}
      catch(error) {throw new ApiError(400,'UNSUPPORTED_STRUCTURE','The project structure is unsupported.',{code:error.code??'INVALID_STRUCTURE'});}
      let ratio;
      if (sizing==='yarnLength' || sizing==='greige') {
        const feeds=input.feeds.map(feed=>feed.yarns[0])
          .filter(yarn=>!Number.isFinite(yarn.targetLengthMmPerNeedle)||yarn.targetLengthMmPerNeedle<=0)
          .map(({feed,yarnId})=>({feed,yarnId}));
        if (feeds.length) throw new ApiError(400,'YARN_LENGTH_MISSING','Main yarns require process lengths.',{feeds});
        if (sizing==='yarnLength') ratio={wpc:size.wpc,cpc:size.cpc,source:parameters.size.wpc.source,description:parameters.size.wpc.description};
      }
      checkImageSize(input.cell,options.pxPerMm);
      const environment=await blenderEnvironment();
      if (!environment.available || !environment.blender) throw new ApiError(503,'BLENDER_NOT_FOUND','Blender 4.2 or newer was not found.');
      job.signature=await computeFabricBakeSignature({project,registry,size:{...size,sizing},pxPerMm:options.pxPerMm,appearance});
      job.parameters=parameters;job.yarnNames=Object.fromEntries(project.yarnLibrary.map(y=>[y.id,y.name]));job.blender=environment.blender;
      await writeFile(path.join(job.directory,'job.json'),JSON.stringify({projectFile,size:parameters.size,sizing,ratio,yarnParameters:parameters.yarnParameters,
        materialColors:parameters.materialColors,kb:0.002,outputDirectory:path.join(job.directory,'structure'),appearance},null,2));
      if (closed) throw new ApiError(503,'SERVICE_CLOSED','The local service is closing.');
      for (const previous of jobs.values()) if (previous.state==='done') await release(previous);
      Object.assign(job,{state:'running',stage:'geometry',startedAt:Date.now(),stages:STAGES.map(name=>({name,state:'pending',startedAt:null,seconds:0}))});
      jobs.set(job.id,job);active=job;
      // Begin after the accepting HTTP response has been scheduled.
      job.work=new Promise(resolve=>setImmediate(resolve)).then(()=>execute(job));
      return {id:job.id,signature:job.signature};
    } catch(error) {req.resume();if(job)await rm(job.directory,{recursive:true,force:true});throw error;}
    finally {loaded?.registry.clear();if(pendingJob===job)pendingJob=null;accepting=false;}
  }
  async function cancel(job) {
    if (job.state==='running') {
      job.cancelRequested=true;await killTree(job.child);await job.work;
      for(const stage of job.stages)if(stage.state==='running')endStage(stage,'cancelled');
    }
    await release(job);
    if(job.cancelRequested){job.endedAt=Date.now();if(active===job)active=null;job.state='cancelled';}
    return snapshot(job);
  }
  async function handle(req,res,next=()=>{}) {
    let url;try {url=new URL(req.url,'http://localhost');}catch{return next();}
    if (!url.pathname.startsWith('/api/')) return next();
    try {
      const port=httpServer?.address()?.port ?? req.socket.localPort;
      if (!isAllowedRequest(req,port)) {req.resume();throw new ApiError(403,'FORBIDDEN','Only same-origin local API requests are allowed.');}
      if(closed)throw new ApiError(503,'SERVICE_CLOSED','The local service is closing.');
      if(req.method==='GET'&&url.pathname==='/api/service')return sendJson(res,200,{service:'knitscape-local',apiVersion:1,projectsDirectory:directory,yarnsDirectory:yarnDirectory});
      if(req.method==='GET'&&url.pathname==='/api/fabric-bake/environment')return sendJson(res,200,await blenderEnvironment());
      if(req.method==='PUT'&&url.pathname==='/api/fabric-bake/blender-path')return sendJson(res,200,await setBlenderPath(req));
      if(req.method==='POST'&&url.pathname==='/api/fabric-bake/jobs')return sendJson(res,202,await start(req,url));
      const match=/^\/api\/fabric-bake\/jobs\/([a-f0-9]{32})(?:\/files\/([^/]+))?$/.exec(url.pathname);
      if(match) {
        const job=jobs.get(match[1]);if(!job)throw new ApiError(404,'JOB_NOT_FOUND','Bake job was not found.');
        if(req.method==='GET'&&match[2]) {
          const file=Object.hasOwn(job.files,match[2])?job.files[match[2]]:null;if(job.state!=='done'||!file)throw new ApiError(404,'ASSET_NOT_FOUND','Bake asset is unavailable.');
          const data=await readFile(file);res.writeHead(200,{'Content-Type':'image/png','Content-Length':data.length,'Cache-Control':'no-store'});return res.end(data);
        }
        if(!match[2]&&req.method==='GET')return sendJson(res,200,snapshot(job));
        if(!match[2]&&req.method==='DELETE')return sendJson(res,200,await cancel(job));
      }
      if(await projects.handle(req,res,url))return;
      if(await yarns.handle(req,res,url))return;
      req.resume();throw new ApiError(404,'NOT_FOUND','API route was not found.');
    }catch(error){sendError(res,error);}
  }
  function closeSync() {
    closed=true;
    for(const job of new Set([...jobs.values(),...(pendingJob?[pendingJob]:[])])) {
      job.cancelRequested=true;clearTimeout(job.expiry);killTreeSync(job.child);
      if(job===pendingJob)job.request?.destroy();
      try {
        if(keep&&!job.archived&&existsSync(job.directory)){
          mkdirSync(keep,{recursive:true});
          if(!inside(realpathSync(keep),realpathSync(root)))cpSync(job.directory,path.join(keep,job.id),{recursive:true});
          else console.warn('KNITSCAPE_BAKE_KEEP_DIR ignored: resolved path is inside repository.');
        }
      }catch(error){console.error('Unable to retain diagnostic bake directory on shutdown:',error);}
      finally {rmSync(job.directory,{recursive:true,force:true,maxRetries:3,retryDelay:100});}
    }
  }
  async function close() {
    if(closed)return;closed=true;
    if(pendingJob){pendingJob.cancelRequested=true;pendingJob.request?.destroy();await rm(pendingJob.directory,{recursive:true,force:true,maxRetries:3,retryDelay:100});}
    for(const job of jobs.values())await cancel(job);
    process.off('exit',closeSync);httpServer?.off('close',closeSync);
  }
  process.once('exit',closeSync);httpServer?.once('close',closeSync);
  return {handle,close};
}
