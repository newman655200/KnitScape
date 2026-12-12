import { spawn, spawnSync } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import path from 'node:path';
import { ApiError } from './http.mjs';

export function killTreeSync(child) {
  if (!child?.pid || child.exitCode !== null || child.signalCode !== null) return;
  if (process.platform === 'win32') spawnSync('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { shell: false, windowsHide: true, stdio: 'ignore', timeout: 10000 });
  else { try { process.kill(-child.pid, 'SIGKILL'); } catch (error) { if (error.code !== 'ESRCH') throw error; } }
}
export async function killTree(child) {
  if (!child?.pid || child.exitCode !== null || child.signalCode !== null) return;
  const deadline=Date.now()+10000;
  const exited = new Promise(resolve => child.once('close', resolve));
  if (process.platform === 'win32') await new Promise(resolve => {
    const killer = spawn('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { shell: false, windowsHide: true, stdio: 'ignore' });
    const timer = setTimeout(() => { killer.kill(); resolve(); }, 10000);
    killer.once('error', () => {clearTimeout(timer); resolve();}); killer.once('close', () => {clearTimeout(timer); resolve();});
  });
  else { try { process.kill(-child.pid, 'SIGKILL'); } catch (error) { if (error.code !== 'ESRCH') throw error; } }
  let timer; await Promise.race([exited, new Promise(resolve => {timer=setTimeout(resolve,Math.max(0,deadline-Date.now()));})]); clearTimeout(timer);
}
export async function runProcess(job, command, { root, stage, timeout, attempt = 1 }) {
  if (/\.(cmd|bat)$/i.test(command.executable)) throw new ApiError(500, 'BLENDER_FAILED', 'Batch executables are not supported.', { stage });
  const stdout = createWriteStream(path.join(job.directory, `${stage}-${attempt}.stdout.log`));
  const stderr = createWriteStream(path.join(job.directory, `${stage}-${attempt}.stderr.log`));
  try { await Promise.all([stdout,stderr].map(stream=>new Promise((resolve,reject)=>{stream.once('open',resolve);stream.once('error',reject);})));
  }catch(error){stdout.destroy();stderr.destroy();throw new ApiError(500,'OUTPUT_INVALID','Unable to open subprocess logs.',{stage,check:error.message});}
  if(job.cancelRequested){stdout.end();stderr.end();return {code:null,stderr:'',output:'',timedOut:false};}
  let tail = '', outputTail = '', timedOut = false, line = '';
  const child = spawn(command.executable, command.args, { cwd: root, shell: false, windowsHide: true,
    detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'] });
  job.child = child;
  child.stdout.on('data', bytes => {
    stdout.write(bytes); outputTail = (outputTail + bytes.toString()).slice(-65536);
    line += bytes.toString(); const lines=line.split(/\r?\n/); line=lines.pop();
    if (stage === 'bake') for (const text of lines) if (text.startsWith('BL0_FACE_COMPLETE')) job.facesDone += 1;
    if (stage === 'geometry' && ['yarnLength', 'greige'].includes(job.options.sizing)) for (const text of lines) {
      const run = /^FT3_GEOMETRY_RUN (\d+) (\d+)$/.exec(text);
      if (run) job.geometryRun = { index: Number(run[1]), max: Number(run[2]) };
    }
  });
  child.stderr.on('data', bytes => { stderr.write(bytes); tail=(tail+bytes.toString()).slice(-65536); });
  let stopResult;
  const forced=new Promise(resolve=>{stopResult=resolve;});
  for(const stream of [stdout,stderr])stream.on('error',error=>{void killTree(child).finally(()=>stopResult({code:null,logError:error.message}));});
  const timer = setTimeout(() => { timedOut=true; void killTree(child).finally(()=>stopResult({code:null})); }, timeout);
  const result = await Promise.race([forced,new Promise(resolve => {
    child.once('error', error => resolve({code:null,spawnError:error.message}));
    child.once('close', (code,signal) => resolve({code,signal}));
  })]);
  clearTimeout(timer);
  await Promise.all([stdout,stderr].map(stream=>stream.destroyed?Promise.resolve():new Promise(resolve=>{stream.once('error',resolve);stream.end(resolve);})));
  if (job.child === child) job.child=null;
  return { ...result, timedOut, stderr:tail, output:outputTail+'\n'+tail };
}
