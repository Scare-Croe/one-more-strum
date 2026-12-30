/* Server shutdown behaviour: starts serve.js on a spare port with a temporary data folder. Run: node tests/server-test.js */
const {spawn}=require('child_process'),path=require('path'),os=require('os'),fs=require('fs'),http=require('http');
const PORT=18700+Math.floor(Math.random()*200),DATA=fs.mkdtempSync(path.join(os.tmpdir(),'playalong-test-'));
let bad=0;const ok=(c,m)=>{if(!c){bad++;console.log('FAIL',m);}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const get=(p,method)=>new Promise(res=>{const q=http.request({host:'127.0.0.1',port:PORT,path:p,method:method||'GET'},r=>{r.resume();r.on('end',()=>res(r.statusCode));});q.on('error',()=>res(0));q.setTimeout(1000,()=>{q.destroy();});q.end();});
async function waitUp(){for(let i=0;i<40;i++){if(await get('/api/ping')===200)return true;await sleep(100);}return false;}
function start(){
  const env=Object.assign({},process.env,{PLAYALONG_PORT:String(PORT),PLAYALONG_DATA:DATA,PLAYALONG_GRACE_MS:'800'});delete env.PLAYALONG_KEEP;
  const bundled=path.join(__dirname,'..','node','node.exe');
  const p=spawn(fs.existsSync(bundled)?bundled:process.execPath,[path.join(__dirname,'..','serve.js')],{env,stdio:'ignore'});
  p.exited=false;p.on('exit',()=>p.exited=true);return p;
}
(async()=>{
  let p=start();ok(await waitUp(),'server starts (with the bundled node.exe when present)');
  // launcher-style ping (no window id) is not a window
  ok(await get('/api/ping')===200,'ping works');
  // window opens, closes: server stops within the grace
  await get('/api/ping?w=A');await sleep(1500);ok(!p.exited,'server keeps running while a window is open');
  const t0=Date.now();await get('/api/bye?w=A','POST');
  for(let i=0;i<40&&!p.exited;i++)await sleep(100);
  ok(p.exited,'server stops after the window closes');ok(Date.now()-t0<3000,'... within a few seconds ('+(Date.now()-t0)+' ms)');
  // reload: bye then ping again right away (new id) must not stop it
  p=start();ok(await waitUp(),'server restarts');
  await get('/api/ping?w=A');await get('/api/bye?w=A','POST');await sleep(200);await get('/api/ping?w=B');
  await sleep(2000);ok(!p.exited,'a page reload (bye then ping) does not stop the server');
  // two windows: closing one keeps it alive
  await get('/api/ping?w=C');await get('/api/bye?w=B','POST');await sleep(2000);ok(!p.exited,'closing one of two windows keeps the server running');
  await get('/api/bye?w=C','POST');for(let i=0;i<40&&!p.exited;i++)await sleep(100);ok(p.exited,'closing the last window stops the server');
  if(!p.exited)p.kill();
  try{fs.rmSync(DATA,{recursive:true,force:true});}catch(e){}
  console.log(bad?'SERVER FAILURES: '+bad:'SERVER CHECKS PASSED');process.exit(bad?1:0);
})();
