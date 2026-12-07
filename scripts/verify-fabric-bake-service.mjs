import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { openAsBlob, createWriteStream } from 'node:fs';
import { mkdir, readFile, writeFile, readdir, access, cp, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readProjectPackage, createProjectPackage } from '../src/actions/projectPackage.js';
import { decodePng } from './lib/fabric-texture-png.mjs';
import { encodePng } from '../src/fabricTexture/png.js';
import { killTree } from '../tools/local-service/process.mjs';
import { ZipReader, ZipWriter, BlobReader, BlobWriter, Uint8ArrayReader, Uint8ArrayWriter } from '@zip.js/zip.js';

const root=fileURLToPath(new URL('..',import.meta.url));
const argv=process.argv.slice(2),options={};
for(let i=0;i<argv.length;i+=2){assert.ok(['--step','--out','--url','--keep-dir','--calibration-project'].includes(argv[i])&&argv[i+1],'Expected --step, --out and optional --url, --keep-dir, --calibration-project');options[argv[i]]=argv[i+1];}
const step=options['--step'],out=path.resolve(options['--out']??'');
assert.ok(['cli','service','compare','cancel','loose','not-found','calibrate','numeric-id'].includes(step),'Unknown verification step');
const relativeOut=path.relative(root,out);
assert.ok(options['--out']&&path.isAbsolute(options['--out'])&&(relativeOut==='..'||relativeOut.startsWith('..'+path.sep)||path.isAbsolute(relativeOut)), '--out must be an absolute directory outside the checkout');
const url=options['--url']??'http://127.0.0.1:5180',keep=options['--keep-dir']??path.join(out,'kept-jobs');
const blender=process.env.KNITSCAPE_BLENDER;
const directory=path.join(out,step),resultFile=path.join(directory,'result.json');
try{await access(directory);throw new Error(`Step directory already exists; preserve it and choose a new --out for an authorized rerun: ${directory}`);}catch(error){if(error.code!=='ENOENT')throw error;}
await mkdir(directory,{recursive:true});
const record={step,startedAt:new Date().toISOString(),commands:[],pass:false};
const json=async(file,value)=>writeFile(file,JSON.stringify(value,null,2)+'\n');
const load=async file=>JSON.parse(await readFile(file,'utf8'));
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function command(executable,args,label,timeout=1800000){
  assert.ok(!/\.(cmd|bat)$/i.test(executable),'Batch executable forbidden');
  const item={executable,args,cwd:root,startedAt:new Date().toISOString()},stdout=createWriteStream(path.join(directory,label+'.stdout.log')),stderr=createWriteStream(path.join(directory,label+'.stderr.log'));
  record.commands.push(item);await json(path.join(directory,'running.json'),record);
  const child=spawn(executable,args,{cwd:root,shell:false,windowsHide:true,detached:process.platform!=='win32',stdio:['ignore','pipe','pipe']});item.pid=child.pid;
  child.stdout.pipe(stdout);child.stderr.pipe(stderr);
  const timer=setTimeout(()=>{item.timedOut=true;void killTree(child);},timeout);
  item.exitCode=await new Promise(resolve=>{child.once('error',error=>{item.error=error.message;resolve(null);});child.once('close',resolve);});
  clearTimeout(timer);await Promise.all([new Promise(resolve=>stdout.end(resolve)),new Promise(resolve=>stderr.end(resolve))]);
  item.finishedAt=new Date().toISOString();await json(path.join(directory,label+'.command.json'),item);
  assert.equal(item.exitCode,0,`${label} failed (exit ${item.exitCode})`);assert.ok(!item.timedOut,`${label} timed out`);
  return item;
}
const bakeArgs=(input,output)=>['-b','--factory-startup','--python-exit-code','1','-P',path.join(root,'tools/blender/bake_knit_texture.py'),'--','--in',input,'--out',output,'--px-per-mm','400','--samples','256','--device','GPU'];
const previewArgs=(input,output,face,calibrate)=>['-b','--factory-startup','--python-exit-code','1','-P',path.join(root,'tools/blender/render_fabric_preview.py'),'--','--in',input,'--out',output,'--view','oblique','--size-mm','20','--face',face,'--device','GPU',...(calibrate?['--calibrate']:[])];
async function api(endpoint,{method='GET',body}={}){
  const item={method,url:url+endpoint,startedAt:new Date().toISOString()};
  const response=await fetch(url+endpoint,{method,body,headers:{'X-KnitScape-Api':'1'}});
  const content=await response.json();Object.assign(item,{finishedAt:new Date().toISOString(),status:response.status});
  if(!/^\/api\/fabric-bake\/jobs\/[a-f0-9]{32}$/.test(endpoint)||method!=='GET')(record.httpRequests??=[]).push(item);
  return {status:response.status,body:content};
}
async function inputProject(){
  const input=path.join(out,'prepared-SOP.knitscape');
  try{await access(input);return input;}catch{}
  const loaded=await readProjectPackage(await openAsBlob(path.join(root,'public/current-SOP.knitscape')));
  try{
    const assigned=[...new Set(loaded.project.singleJerseyCamProgram.feeds.flatMap(feed=>feed.yarns.map(y=>y.yarnId)))];
    assert.equal(assigned.length,2,'Expected exactly two assigned SOP yarns');
    const values=[];
    for(const id of assigned){
      const yarn=loaded.project.yarnLibrary.find(y=>y.id===id);assert.ok(yarn);
      assert.ok(['N6/W(6040)','20D裸氨纶'].includes(yarn.name),'Unexpected assigned SOP yarn identity');
      const spandex=yarn.name==='20D裸氨纶';
      Object.assign(yarn,{linearDensity:{value:spandex?2.22:8,unit:'tex'},fiberDensity:spandex?1.21:1.202415459,packingFraction:spandex?1:0.5});
      values.push({yarnId:id,name:yarn.name,linearDensity:yarn.linearDensity,fiberDensity:yarn.fiberDensity,packingFraction:yarn.packingFraction,
        source:'FT-3-1c §8.1 SOP reference parameters',principle:'Explicit reference values copied for software equivalence comparison',confidence:'reference fixture, not new measurement',applicableState:'SOP reference bake equivalence'});
    }
    const blob=await createProjectPackage(loaded.project,loaded.registry);await writeFile(input,new Uint8Array(await blob.arrayBuffer()));await json(path.join(out,'input-preparation.json'),{values});return input;
  }finally{loaded.registry.clear();}
}
async function createJob(size={wpc:22.6,cpc:44.5,source:'processCard'}){
  const query=new URLSearchParams({...size,pxPerMm:400});
  return api('/api/fabric-bake/jobs?'+query,{method:'POST',body:await openAsBlob(await inputProject())});
}
async function poll(id,onProgress){
  const history=[],started=Date.now();let previous='';
  while(Date.now()-started<10200000){
    const response=await api('/api/fabric-bake/jobs/'+id);assert.equal(response.status,200);const value=response.body;
    const key=[value.state,value.stage,value.facesDone].join(':');if(key!==previous){history.push({at:new Date().toISOString(),...value,result:undefined});previous=key;await json(path.join(directory,'progress.json'),history);}
    if(onProgress)await onProgress(value);
    if(value.state!=='running')return value;
    await sleep(1000);
  }
  throw new Error('Job polling timed out');
}
async function serviceRun(loose=false){
  const environment=await api('/api/fabric-bake/environment');assert.equal(environment.status,200);record.environment=environment.body;
  const created=await createJob(loose?{wpc:10/.794,cpc:10/.45,source:'estimate'}:undefined);assert.equal(created.status,202,JSON.stringify(created.body));
  record.jobId=created.body.id;await json(path.join(directory,'created.json'),created.body);
  const job=await poll(created.body.id);record.job=job;
  await json(path.join(directory,'job.json'),job);
  const retained=path.join(keep,job.id);record.retainedDirectory=retained;
  if(loose)record.retainedMetadata={
    geometryError:await load(path.join(retained,'error.json')).catch(()=>null),
    structure:await load(path.join(retained,'structure/summary.json')).catch(()=>null),
    bake:await load(path.join(retained,'bake/metadata.json')).catch(()=>null),
    previews:await Promise.all(['technicalFace','technicalBack'].map(face=>load(path.join(retained,`preview/preview_oblique_20mm_${face}.json`)).catch(()=>null)))
  };
  if(!loose)assert.equal(job.state,'done',JSON.stringify(job.error));
  if(job.state==='done'){
    assert.equal(job.result.fabricTextureBake.generator.deviceFallback,false,'STOP: GPU fallback occurred');
    const assets=job.result.fabricTextureBake.assets;assert.equal(Object.keys(assets).length,16);
    await mkdir(path.join(directory,'assets'));
    for(const [key,asset]of Object.entries(assets)){
      const response=await fetch(url+asset.url,{headers:{'X-KnitScape-Api':'1'}});assert.equal(response.status,200);
      await writeFile(path.join(directory,'assets',key+'.png'),new Uint8Array(await response.arrayBuffer()));
    }
    record.metadata={structure:await load(path.join(retained,'structure/summary.json')),bake:await load(path.join(retained,'bake/metadata.json')),
      previews:await Promise.all(['technicalFace','technicalBack'].map(face=>load(path.join(retained,`preview/preview_oblique_20mm_${face}.json`))))};
  }
  record.verdict=loose?'Recorded once; loose outcome is not an acceptance gate':'Service completed without device fallback and returned all 16 assets';
}
function differences(a,b,prefix='',rows=[]){
  if(JSON.stringify(a)===JSON.stringify(b))return rows;
  if(a&&b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)){
    for(const key of new Set([...Object.keys(a),...Object.keys(b)]))differences(a[key],b[key],prefix?prefix+'.'+key:key,rows);
  }else rows.push({path:prefix,cli:a??null,service:b??null});return rows;
}
function stripMetadata(a,b){
  const removed=[];
  function walk(left,right,prefix=''){
    if(!left||!right||typeof left!=='object'||typeof right!=='object')return;
    for(const key of new Set([...Object.keys(left),...Object.keys(right)])){
      const location=prefix?prefix+'.'+key:key;
      if((!prefix&&key==='source')||key==='timing'||/seconds$/i.test(key)||key==='peakProcessMemoryBytes'||key==='structureSha256'||/^(inputPath|outputPath|inputDirectory|outputDirectory|structurePath)$/.test(key)){
        removed.push({path:location,cli:left[key]??null,service:right[key]??null});delete left[key];delete right[key];
      }else walk(left[key],right[key],location);
    }
  }walk(a,b);return removed;
}
async function compare(){
  assert.equal((await load(path.join(out,'cli/result.json'))).pass,true,'CLI step must have a persisted passing verdict');
  const service=await load(path.join(out,'service/result.json'));assert.equal(service.pass,true,'Service step must have a persisted passing verdict');
  const A=path.join(out,'cli/structure'),B=service.retainedDirectory;
  const a=await load(path.join(A,'structure.json')),b=await load(path.join(B,'structure/structure.json'));
  const relaxed=[{path:'source',cli:a.source,service:b.source}];delete a.source;delete b.source;
  const records=['geometryMetadata.size.wpc','geometryMetadata.size.cpc',...Object.keys(a.geometryMetadata.yarnParameters).flatMap(id=>['tex','densityGPerCm3','phi0'].map(key=>`geometryMetadata.yarnParameters.${id}.${key}`))];
  for(const recordPath of records){
    const keys=recordPath.split('.');let left=a,right=b;for(const key of keys){left=left?.[key];right=right?.[key];}
    assert.ok(left&&right,`Missing parameter at ${recordPath}`);
    for(const key of new Set([...Object.keys(left),...Object.keys(right)]))if(!['value','unit'].includes(key)){
      relaxed.push({path:recordPath+'.'+key,cli:left[key]??null,service:right[key]??null});delete left[key];delete right[key];
    }
  }
  const structureDifferences=differences(a,b),metadataA=await load(path.join(out,'cli/bake/metadata.json')),metadataB=await load(path.join(B,'bake/metadata.json'));
  const metadataRemoved=stripMetadata(metadataA,metadataB),metadataDifferences=differences(metadataA,metadataB),channels=[];
  // §12.6 permits exactly these two additional timing paths, including equal values.
  const newlyRemoved=metadataRemoved.filter(row=>/seconds$/i.test(row.path.split('.').at(-1))&&!row.path.split('.').at(-1).endsWith('Seconds'));
  record.metadata={removed:metadataRemoved,newlyRemoved,differences:metadataDifferences};
  assert.deepEqual(newlyRemoved.map(row=>row.path).sort(),['faces.technicalBack.renderGroup.seconds','faces.technicalFace.renderGroup.seconds'],'STOP: §12.6 additional exclusions must be exactly the two renderGroup.seconds paths');
  for(const face of ['technicalFace','technicalBack'])for(const map of ['yarnId','classId','opacity','ao','baseColor','normal','normalDirectX','roughness','height']){
    const name=`${face}_${map}.png`,left=decodePng(await readFile(path.join(out,'cli/bake',name))),right=decodePng(await readFile(path.join(B,'bake',name)));
    assert.deepEqual([left.width,left.height,left.channels,left.bitDepth],[right.width,right.height,right.channels,right.bitDepth],`${name} dimensions`);
    const stats=Array.from({length:left.channels},()=>({maxAbsoluteDifference:0,differentPixels:0}));let differentPixels=0;
    for(let pixel=0;pixel<left.width*left.height;pixel++){
      let changed=false;for(let channel=0;channel<left.channels;channel++){
        const i=pixel*left.channels+channel,diff=Math.abs(left.data[i]-right.data[i]);stats[channel].maxAbsoluteDifference=Math.max(stats[channel].maxAbsoluteDifference,diff);
        if(diff){stats[channel].differentPixels++;changed=true;}
      }if(changed)differentPixels++;
    }
    const pixelCount=left.width*left.height,ratio=differentPixels/pixelCount,limit=['yarnId','classId'].includes(map)?{max:0,ratio:0}:map==='height'?{max:2,ratio:.02}:{max:1,ratio:.001};
    channels.push({face,map,pixelCount,differentPixels,differentPixelRatio:ratio,channels:stats.map(row=>({...row,differentPixelRatio:row.differentPixels/pixelCount})),limit,
      pass:stats.every(row=>row.maxAbsoluteDifference<=limit.max&&row.differentPixels/pixelCount<=limit.ratio)&&ratio<=limit.ratio});
  }
  Object.assign(record,{structure:{relaxed, differences:structureDifferences},channels});
  const pass=!structureDifferences.length&&!metadataDifferences.length&&channels.every(row=>row.pass);record.verdict=pass?'All comparisons meet the fixed FT-3-1c tolerances':'STOP: comparison exceeds the task tolerance; no rerun';
  assert.ok(pass,record.verdict);
}
async function processes(){
  if(process.platform!=='win32')throw new Error('Real cancellation verification requires the specified Windows machine');
  const child=spawn('powershell.exe',['-NoProfile','-NonInteractive','-Command',"Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,CommandLine | ConvertTo-Json -Depth 3 -Compress"],{shell:false,windowsHide:true});
  let output='',error='';child.stdout.on('data',data=>output+=data);child.stderr.on('data',data=>error+=data);
  const code=await new Promise(resolve=>child.on('close',resolve));assert.equal(code,0,error);return JSON.parse(output);
}
async function cancellation(){
  record.cancellations=[];
  for(const phase of ['geometry','bake']){
    const created=await createJob();assert.equal(created.status,202);const id=created.body.id,jobDirectory=path.join((await import('node:os')).tmpdir(),`knitscape-bake-${id}`);
    const start=Date.now();let ready=false;
    while(Date.now()-start<1800000){
      const state=(await api('/api/fabric-bake/jobs/'+id)).body;assert.equal(state.state,'running',JSON.stringify(state));
      if(phase==='geometry'&&state.stage==='geometry'&&state.stages[0].startedAt&&Date.now()-Date.parse(state.stages[0].startedAt)>=15000){ready=true;break;}
      if(phase==='bake'&&state.stage==='bake'){
        const log=await readFile(path.join(jobDirectory,'bake-1.stdout.log'),'utf8').catch(()=> '');if(log.includes('BL0_SCENE_COMPLETE')){ready=true;break;}
      }
      await sleep(200);
    }assert.ok(ready,`Cancellation trigger not reached: ${phase}`);
    const before=await processes(),roots=before.filter(row=>row.CommandLine?.includes(jobDirectory));
    const ids=new Set(roots.map(row=>row.ProcessId));let count=-1;while(count!==ids.size){count=ids.size;for(const row of before)if(ids.has(row.ParentProcessId))ids.add(row.ProcessId);}
    const response=await api('/api/fabric-bake/jobs/'+id,{method:'DELETE'}),after=await processes();
    const exists=await access(jobDirectory).then(()=>true,()=>false);
    const item={phase,id,before:before.filter(row=>ids.has(row.ProcessId)),after:after.filter(row=>ids.has(row.ProcessId)||row.Name?.toLowerCase()==='blender.exe'),response,directoryExists:exists};
    item.pass=response.status===200&&response.body.state==='cancelled'&&item.after.length===0&&!exists&&item.before.length>0;record.cancellations.push(item);
    await json(path.join(directory,phase+'-verdict.json'),item);
    assert.ok(item.pass,'Cancellation acceptance failed; see persisted phase verdict');
  }
  record.verdict='Both cancellation triggers terminated the recorded process trees and removed temporary job directories';
}
let reviewSummary;
async function persistReviewSummary(){
  const directory=record.reviewArchive.directory,summaryFile=path.join(directory,'summary.json');
  reviewSummary.steps.calibrate=record;
  async function byteCount(folder){let total=0;for(const item of await readdir(folder,{withFileTypes:true}))total+=item.isDirectory()?await byteCount(path.join(folder,item.name)):(await stat(path.join(folder,item.name))).size;return total;}
  // Account for summary.json itself; converge its recorded sizes before checking the gate.
  for(let attempt=0;attempt<10;attempt++){
    await json(summaryFile,reviewSummary);
    const totalBytes=await byteCount(directory),summaryBytes=(await stat(summaryFile)).size;
    if(totalBytes===record.reviewArchive.totalBytes&&summaryBytes===record.reviewArchive.summaryBytes)return;
    Object.assign(record.reviewArchive,{totalBytes,summaryBytes});
  }
  throw new Error('Review archive byte count did not stabilize');
}
async function imageEvidence(file,face){
  const png=decodePng(await readFile(file)),output=path.join(directory,'review');await mkdir(output,{recursive:true});
  for(const kind of ['full','center']){
    const pixels=new Uint8Array(800*600*3);
    for(let y=0;y<600;y++)for(let x=0;x<800;x++)for(let c=0;c<3;c++){
      const index=(y*800+x)*3+c;
      if(kind==='center')pixels[index]=png.data[(((png.height-600)/2+y)*png.width+(png.width-800)/2+x)*png.channels+c];
      else{let sum=0;for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++)sum+=png.data[((2*y+dy)*png.width+2*x+dx)*png.channels+c];pixels[index]=Math.round(sum/4);}
    }
    const bytes=await encodePng({width:800,height:600,channels:3,data:pixels}),fileName=`${face}_${kind}.png`;
    await writeFile(path.join(output,fileName),bytes);
    record.reviewImages.push({face,kind,fileName,width:800,height:600,byteLength:(await stat(path.join(output,fileName))).size,sha256:createHash('sha256').update(bytes).digest('hex')});
  }
}
async function calibrate(){
  const service=await load(path.join(out,'service/result.json')),compareResult=await load(path.join(out,'compare/result.json'));assert.equal(compareResult.pass,true);
  const sopStructureSha256=createHash('sha256').update(await readFile(path.join(service.retainedDirectory,'structure/structure.json'))).digest('hex');
  record.sopStructureSha256=sopStructureSha256;
  assert.equal(sopStructureSha256,'98a9247cda2f268a89951916bf346cbf79c0aa1134848e261d92aefc52ffc03a','STOP: §12.8 SOP structure hash differs');
  const source=options['--calibration-project'];assert.ok(source&&path.isAbsolute(source),'--calibration-project must name the archived SOP_N6_Spandex.knitscape');await access(source);
  const second=path.join(directory,'user-structure');
  await command(process.execPath,[path.join(root,'scripts/export-structure-centerlines.mjs'),'--case','reference','--kb','0.002','--project',source,'--out',second],'user-structure');
  record.calibrations=[];record.previews=[];
  for(const [name,input] of [['sop',path.join(service.retainedDirectory,'structure')],['user',second]])for(const face of ['technicalFace','technicalBack']){
    const output=path.join(directory,name+'-'+face);await command(blender,previewArgs(input,output,face,true),'calibrate-'+name+'-'+face,1200000);
    const metadata=await load(path.join(output,`calibration_oblique_20mm_${face}.json`));record.calibrations.push({name,face,metadata});
    const expected=[...new Set((await load(path.join(input,'structure.json'))).yarns.map(y=>y.yarnId))].sort();
    const yarns=metadata.calibration?.yarns??[];
    const valid=expected.length>0&&JSON.stringify(yarns.map(y=>y.yarnId).sort())===JSON.stringify(expected)&&
      ['complete','memory-limit-exceeded'].includes(metadata.status)&&metadata.calibration.withinTolerance===true&&yarns.every(y=>{
        if(![y.targetRGB,y.measuredRGB,y.differenceRGB].every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)))return false;
        const delta=y.measuredRGB.map((v,i)=>v-y.targetRGB[i]);const maximum=Math.max(...delta.map(Math.abs));
        return maximum<=10&&y.withinTolerance===true&&Math.abs(maximum-y.maxAbsoluteDifference)<1e-9&&delta.every((v,i)=>Math.abs(v-y.differenceRGB[i])<1e-9);
      });
    await json(path.join(directory,name+'-'+face+'-verdict.json'),{expectedYarnIds:expected,calibration:metadata.calibration,pass:valid});
    assert.ok(valid,'STOP: calibration invalid or yarn difference exceeds 10 encoded levels; no rerun');
  }
  for(const face of ['technicalFace','technicalBack']){
    const output=path.join(directory,'normal-'+face);await command(blender,previewArgs(second,output,face,false),'normal-'+face,1200000);
    const metadata=await load(path.join(output,`preview_oblique_20mm_${face}.json`));record.previews.push({face,metadata});
  }
  const review=path.join(directory,'review');
  await cp(path.join(root,'docs/archive/ft3-1c-bake-service-2026-12-06'),review,{recursive:true,errorOnExist:true,force:false});
  record.reviewImages=[];
  for(const {face,metadata} of record.previews)await imageEvidence(path.join(directory,'normal-'+face,metadata.outputFile),face);
  reviewSummary=await load(path.join(review,'summary.json'));
  reviewSummary.steps.calibrateOriginal={...(reviewSummary.steps.calibrateOriginal??reviewSummary.steps.calibrate),interpretation:'按 1,000,000 字节上限失败，已由 §12.8 裁定修正'};
  reviewSummary.status='VERIFYING_CALIBRATION_UNDER_12_8';
  record.reviewArchive={directory:review,perImageLimitBytes:1500000,totalLimitBytes:8000000,totalBytes:null,summaryBytes:null,perImagePass:null,totalPass:null};
  // All four files and their byte counts must be on disk before either size gate.
  await persistReviewSummary();
  record.reviewArchive.perImagePass=record.reviewImages.length===4&&record.reviewImages.every(item=>item.byteLength<=1500000);
  assert.ok(record.reviewArchive.perImagePass,'STOP: §12.8 review image exceeds 1,500,000 bytes');
  await persistReviewSummary();
  record.reviewArchive.totalPass=record.reviewArchive.totalBytes<=8000000;
  assert.ok(record.reviewArchive.totalPass,'STOP: §12.8 review archive exceeds 8,000,000 bytes');
  record.verdict='Every yarn calibration channel is within ten encoded levels; clipping and hole/board ratios recorded';
}
// Y2-1: build the legacy numeric-ID input directly from ZIP entries, independently
// of the codec under test. This one-shot step never retries a failed bake.
async function numericIdRun(){
  record.commands.push({executable:process.execPath,args:process.argv.slice(1),cwd:root,startedAt:record.startedAt});
  const source=path.join(root,'public/current-SOP.knitscape');
  const reader=new ZipReader(new BlobReader(await openAsBlob(source)),{useWebWorkers:false}),entries=new Map();
  try{for(const entry of await reader.getEntries())if(!entry.directory)entries.set(entry.filename,new Uint8Array(await entry.getData(new Uint8ArrayWriter())));}
  finally{await reader.close();}
  const project=JSON.parse(new TextDecoder().decode(entries.get('project.json')));
  const assigned=new Set(project.singleJerseyCamProgram.feeds.flatMap(feed=>feed.yarns.map(y=>y.yarnId)));
  const defaultYarn=project.yarnLibrary.find(y=>y.id===0);assert.ok(defaultYarn&&defaultYarn.name==='Yarn 1'&&!assigned.has(0));
  project.yarnLibrary=project.yarnLibrary.filter(y=>y!==defaultYarn);
  const main=project.yarnLibrary.find(y=>y.name==='N6/W(6040)'),spandex=project.yarnLibrary.find(y=>y.name==='20D裸氨纶');
  assert.ok(main&&spandex);const oldId=main.id;main.id=0;
  for(const feed of project.singleJerseyCamProgram.feeds)for(const yarn of feed.yarns)if(yarn.yarnId===oldId)yarn.yarnId=0;
  const renames=[];
  function moveReference(value){
    if(!value||typeof value!=='object')return;
    if(value.assetRef){const before=value.assetRef,after=before.replace(`assets/yarn/${encodeURIComponent(String(oldId)).replace(/\./g,'%2E')}/`,'assets/yarn/0/');assert.notEqual(before,after);assert.ok(entries.has(before));assert.ok(!entries.has(after));entries.set(after,entries.get(before));entries.delete(before);value.assetRef=after;renames.push({before,after});}
    for(const item of Object.values(value))moveReference(item);
  }
  moveReference(main.pbr);
  Object.assign(main,{linearDensity:{value:8,unit:'tex'},fiberDensity:1.202415459,packingFraction:.5});
  Object.assign(spandex,{linearDensity:{value:2.22,unit:'tex'},fiberDensity:1.21,packingFraction:1});
  entries.set('project.json',new TextEncoder().encode(JSON.stringify(project)));
  const writer=new ZipWriter(new BlobWriter('application/octet-stream'),{useWebWorkers:false});
  for(const [name,bytes]of entries)await writer.add(name,new Uint8ArrayReader(bytes));
  const input=path.join(directory,'numeric-id-SOP.knitscape'),bytes=new Uint8Array(await(await writer.close()).arrayBuffer());
  await writeFile(input,bytes);
  record.input={file:input,sha256:createHash('sha256').update(bytes).digest('hex'),size:bytes.length,oldId,newId:0,renames,
    preparation:'Direct ZIP edit without project codec; removed only the unassigned numeric default yarn',
    properties:[main,spandex].map(y=>({id:y.id,name:y.name,linearDensity:y.linearDensity,fiberDensity:{value:y.fiberDensity,unit:'g/cm^3'},packingFraction:{value:y.packingFraction,unit:'1'},
      source:'FT-3-1c §8.1',principle:'Explicit reference inputs for software comparison',confidence:'Reference fixture, not a new measurement',applicableState:'SOP bake software verification'}))};
  await json(path.join(directory,'input.json'),record.input);
  record.environment=(await api('/api/fabric-bake/environment')).body;
  const created=await api('/api/fabric-bake/jobs?wpc=22.6&cpc=44.5&source=processCard&pxPerMm=400',{method:'POST',body:await openAsBlob(input)});
  assert.equal(created.status,202,JSON.stringify(created.body));record.jobId=created.body.id;await json(path.join(directory,'created.json'),created.body);
  const job=await poll(created.body.id);record.job=job;await json(path.join(directory,'job.json'),job);
  assert.equal(job.state,'done',JSON.stringify(job.error));
  const assets=job.result.fabricTextureBake.assets;assert.equal(Object.keys(assets).length,16);
  await mkdir(path.join(directory,'assets'));record.assets=[];
  for(const [key,asset]of Object.entries(assets)){
    const response=await fetch(url+asset.url,{headers:{'X-KnitScape-Api':'1'}});assert.equal(response.status,200);
    const data=new Uint8Array(await response.arrayBuffer());assert.ok(data.length>0);await writeFile(path.join(directory,'assets',key+'.png'),data);
    record.assets.push({key,size:data.length,sha256:createHash('sha256').update(data).digest('hex')});
  }
  const retained=path.join(keep,job.id);record.retainedDirectory=retained;
  record.metadata={structure:await load(path.join(retained,'structure/summary.json')),bake:await load(path.join(retained,'bake/metadata.json')),
    previews:await Promise.all(['technicalFace','technicalBack'].map(face=>load(path.join(retained,`preview/preview_oblique_20mm_${face}.json`))))};
  record.device=job.result.fabricTextureBake.generator;
  record.channelComparison={acceptanceGate:false,channels:[]};
  try{
    const reference=process.env.KNITSCAPE_NUMERIC_REFERENCE_DIR??(await load(path.join(root,'docs/archive/ft3-1c-bake-service-2026-12-06/summary.json'))).steps.service.retainedDirectory;
    record.channelComparison.referenceDirectory=reference;
    for(const face of ['technicalFace','technicalBack'])for(const map of ['opacity','ao','baseColor','normal','normalDirectX','roughness','height']){
      try{
      const name=`${face}_${map}.png`,left=decodePng(await readFile(path.join(reference,'bake',name))),right=decodePng(await readFile(path.join(retained,'bake',name)));
      const row={face,map,referenceFormat:[left.width,left.height,left.channels,left.bitDepth],numericFormat:[right.width,right.height,right.channels,right.bitDepth]};
      if(JSON.stringify(row.referenceFormat)!==JSON.stringify(row.numericFormat)){row.comparable=false;record.channelComparison.channels.push(row);continue;}
      const stats=Array.from({length:left.channels},()=>({maxAbsoluteDifference:0,differentPixels:0}));let differentPixels=0;
      for(let pixel=0;pixel<left.width*left.height;pixel++){
        let changed=false;for(let channel=0;channel<left.channels;channel++){const i=pixel*left.channels+channel,diff=Math.abs(left.data[i]-right.data[i]);stats[channel].maxAbsoluteDifference=Math.max(stats[channel].maxAbsoluteDifference,diff);if(diff){stats[channel].differentPixels++;changed=true;}}if(changed)differentPixels++;
      }
      const pixelCount=left.width*left.height;
      Object.assign(row,{comparable:true,pixelCount,differentPixels,differentPixelRatio:differentPixels/pixelCount,channels:stats.map(s=>({...s,differentPixelRatio:s.differentPixels/pixelCount})),referenceTolerance:map==='height'?{max:2,ratio:.02}:{max:1,ratio:.001}});
      record.channelComparison.channels.push(row);
      }catch(error){record.channelComparison.channels.push({face,map,comparable:false,error:error.message});}
    }
  }catch(error){record.channelComparison.error=error.message;}
  record.channelComparison.complete=record.channelComparison.channels.length===14&&record.channelComparison.channels.every(row=>row.comparable);
  record.verdict='Numeric-ID project completed and all 16 assets retrieved; device fallback and 14-map comparison are recorded only';
}
try{
  if(step==='numeric-id')await numericIdRun();
  else if(step==='cli'){
    assert.ok(blender,'Set KNITSCAPE_BLENDER');await command(process.execPath,[path.join(root,'scripts/export-structure-centerlines.mjs'),'--case','reference','--kb','0.002','--out',path.join(directory,'structure')],'structure');
    await command(blender,bakeArgs(path.join(directory,'structure'),path.join(directory,'bake')),'bake');record.metadata=await load(path.join(directory,'bake/metadata.json'));record.verdict='CLI structure and GPU bake completed once';
  }else if(step==='service')await serviceRun();else if(step==='compare')await compare();else if(step==='cancel')await cancellation();else if(step==='loose')await serviceRun(true);
  else if(step==='not-found'){
    record.environment=await api('/api/fabric-bake/environment');record.create=await createJob();assert.equal(record.environment.body.available,false);assert.equal(record.create.status,503);assert.equal(record.create.body.error.code,'BLENDER_NOT_FOUND');record.verdict='Unavailable environment and 503 BLENDER_NOT_FOUND confirmed';
  }else await calibrate();record.pass=true;record.exitCode=0;
}catch(error){record.error={message:error.message,stack:error.stack};record.exitCode=1;process.exitCode=1;console.error(error.stack);}
finally{
  record.finishedAt=new Date().toISOString();
  if(reviewSummary){
    await persistReviewSummary();
    if(record.reviewArchive.totalBytes>8000000){record.reviewArchive.totalPass=false;record.pass=false;record.exitCode=1;process.exitCode=1;record.error={message:'STOP: §12.8 final review archive exceeds 8,000,000 bytes'};await persistReviewSummary();}
  }
  await json(resultFile,record);console.log(JSON.stringify({step,pass:record.pass,verdict:record.verdict,resultFile}));
}
