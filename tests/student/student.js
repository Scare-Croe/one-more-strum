/* node student.js <scenario> [app dir]  : runs one scenario from scenarios/<name>.js (it clicks the real buttons and plays a pretend guitar into the microphone code). Screenshots go to the temp folder playalong-student in its own server + headless Chrome */
const {spawn}=require('child_process'),fs=require('fs'),path=require('path'),http=require('http');
const name=process.argv[2],app=process.argv[3]||path.join(__dirname,'..','..'),idx=[...name].reduce((a,c)=>(a*31+c.charCodeAt(0))%900,7);
const PORT=9100+idx,DBG=10100+idx,dir=path.join(require('os').tmpdir(),'playalong-student',name);fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(path.join(dir,'data'),{recursive:true});
const sc=require('./scenarios/'+name+'.js');
if(sc.progress){fs.mkdirSync(path.join(dir,'data/players/st/files'),{recursive:true});fs.writeFileSync(path.join(dir,'data/players/st/profile.json'),'{"name":"Sam","emoji":"🎸","created":1}');fs.writeFileSync(path.join(dir,'data/players/st/progress.json'),JSON.stringify(sc.progress));}
const srv=spawn(process.execPath,['serve.js'],{cwd:app,env:{...process.env,PLAYALONG_KEEP:'1',PLAYALONG_PORT:String(PORT),PLAYALONG_DATA:path.join(dir,'data')},stdio:'ignore'});
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+path.join(dir,'prof'),'--no-first-run','--mute-audio','--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling','--disable-renderer-backgrounding','--window-size='+(sc.size||'1280,900'),'about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const getJSON=u=>new Promise((res,rej)=>http.get(u,r=>{let b='';r.on('data',c=>b+=c);r.on('end',()=>{try{res(JSON.parse(b))}catch(e){rej(e)}});}).on('error',rej));
let code=0;const T0=Date.now();
const end=c=>{try{chrome.kill();}catch(e){}try{srv.kill();}catch(e){}setTimeout(()=>process.exit(c),200);};
setTimeout(()=>{console.log('['+name+'] TIMEOUT');end(2);},(sc.limit||85)*1000);
(async()=>{
  let tabs;for(let i=0;i<60;i++){try{tabs=await getJSON('http://127.0.0.1:'+DBG+'/json');if(tabs.some(t=>t.type==='page'))break;}catch(e){}await sleep(200);}
  const ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
  let id=0;const pend={};ws.onmessage=m=>{const j=JSON.parse(m.data);if(j.id&&pend[j.id])pend[j.id](j);};
  const send=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}));});
  const ev=async e=>{const r=await send('Runtime.evaluate',{expression:typeof e==='function'?'('+e+')()':e,returnByValue:true,awaitPromise:true});if(r.error)throw new Error(r.error.message);if(r.result.exceptionDetails)throw new Error((r.result.exceptionDetails.exception||{}).description||r.result.exceptionDetails.text);return r.result.result.value;};
  const shot=async n=>{const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(dir,n+'.png'),Buffer.from(r.result.data,'base64'));};
  const log=(...a)=>console.log('['+name+' '+((Date.now()-T0)/1000).toFixed(0)+'s]',...a.map(x=>typeof x==='string'?x:JSON.stringify(x)));
  const go=async u=>{await send('Page.navigate',{url:'http://localhost:'+PORT+u});await sleep(1500);};
  await send('Page.enable');await send('Runtime.enable');
  const guitar=()=>ev(fs.readFileSync(path.join(__dirname,'guitar.js'),'utf8')+';1');
  if(sc.progress){await go('/app?p=st');await guitar();}
  try{await sc.run({ev,shot,log,go,guitar,sleep,send});const er=await ev('window.vg?vg.errs:[]');if(er.length){log('PAGE ERRORS',er);code=1;}}catch(e){log('STUCK: '+e.message.slice(0,400));try{await shot('stuck');}catch(_){}code=1;}
  end(code);
})();
