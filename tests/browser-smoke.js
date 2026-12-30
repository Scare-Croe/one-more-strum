// Drives headless Chrome over CDP against a temp-data copy of the server. Usage: node browser-smoke.js <app dir> <scratch dir>
const {spawn}=require('child_process'),fs=require('fs'),path=require('path'),http=require('http');
const app=process.argv[2],scratch=process.argv[3],PORT=8791,DBG=9333;
const data=path.join(scratch,'smoke-data');fs.rmSync(data,{recursive:true,force:true});
fs.mkdirSync(path.join(data,'players','tester','files'),{recursive:true});
fs.writeFileSync(path.join(data,'players','tester','progress.json'),'{"surveyDone":true,"seenBasics":true,"tourDone":true}');
const srv=spawn(path.join(app,'node','node.exe'),['serve.js'],{cwd:app,env:{...process.env,PLAYALONG_KEEP:'1',PLAYALONG_PORT:String(PORT),PLAYALONG_DATA:data}});
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+path.join(scratch,'chrome-prof'),'--no-first-run','--window-size=1100,1400','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const getJSON=u=>new Promise((res,rej)=>http.get(u,r=>{let b='';r.on('data',c=>b+=c);r.on('end',()=>{try{res(JSON.parse(b))}catch(e){rej(e)}});}).on('error',rej));
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++;};
(async()=>{
  let tabs;for(let i=0;i<40;i++){try{tabs=await getJSON('http://127.0.0.1:'+DBG+'/json');break;}catch(e){await sleep(300);}}
  const pg=tabs.find(t=>t.type==='page');const ws=new WebSocket(pg.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
  let id=0;const pend={},errs=[];
  ws.onmessage=m=>{const j=JSON.parse(m.data);if(j.id&&pend[j.id])pend[j.id](j);else if(j.method==='Runtime.exceptionThrown')errs.push(j.params.exceptionDetails.exception&&j.params.exceptionDetails.exception.description||j.params.exceptionDetails.text);};
  const send=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}));});
  const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r.result.exceptionDetails)throw new Error(JSON.stringify(r.result.exceptionDetails.exception&&r.result.exceptionDetails.exception.description));return r.result.result.value;};
  await send('Runtime.enable');await send('Page.enable');
  await send('Page.navigate',{url:'http://localhost:'+PORT+'/playalong.html?p=tester'});await sleep(2500);
  console.log(await ev('location.href+" "+document.title+" "+document.body.innerText.slice(0,200)'));ok(await ev("!!document.querySelector('nav button[data-tab=path]')"),'Curriculum nav button present');
  await ev("document.querySelector('nav button[data-tab=path]').click()");await sleep(300);
  ok(await ev("!document.getElementById('tab-path').hidden"),'Curriculum tab shows');
  const txt=await ev("document.getElementById('pathBox').innerText");
  ok(/Absolute beginner/.test(txt)&&/What you will learn/.test(txt)&&/Ready to move on/.test(txt),'level 0 page shows learn list and readiness list');
  for(let lv=0;lv<5;lv++){
    await ev("document.querySelector('[data-plevel=\""+lv+"\"]').click()");await sleep(150);
    const n=await ev("({steps:document.querySelectorAll('[data-pstep]').length,crit:document.querySelectorAll('[data-pcrit]').length,figs:document.querySelectorAll('#pathChords figure').length,svgs:document.querySelectorAll('#pathChords svg').length,title:document.querySelector('#pathBox h3').innerText})");
    ok(n.steps>=5&&n.crit>=4&&n.figs>=3,'level '+lv+' renders: '+JSON.stringify(n));
  }
  await ev("document.querySelector('[data-plevel=\"1\"]').click()");await sleep(100);
  await ev("document.querySelector('[data-pcrit]').click()");await sleep(100);
  ok(await ev("document.querySelector('[data-pcrit]').getAttribute('aria-pressed')")==='true','tick a check');
  await ev("document.querySelector('[data-pstep]').click()");await sleep(100);
  await sleep(700);
  const saved=JSON.parse(fs.readFileSync(path.join(data,'players','tester','progress.json'),'utf8'));
  ok(saved.curr&&Object.keys(saved.curr.crit).length===1&&Object.keys(saved.curr.steps).length===1,'ticks are saved to the player folder: '+JSON.stringify(saved.curr));
  await ev("document.querySelector('[data-pcrit]').click()");await sleep(100);
  ok(await ev("document.querySelector('[data-pcrit]').getAttribute('aria-pressed')")==='false','untick works');
  await ev("document.querySelector('[data-pmove]').click()");await sleep(150);
  ok(/Level 2/.test(await ev("document.querySelector('#pathBox h3').innerText")),'move on goes to next level');
  await ev("document.querySelector('[data-puse]').click()");await sleep(200);
  ok(await ev("document.getElementById('lvlSel').value")==='2','use-as-app-level sets the level selector');
  await ev("document.querySelector('[data-chord]')&&document.querySelector('[data-chord]').click();1");
  await ev("document.querySelector('[data-pplay]').click()");await sleep(600);
  ok(await ev("!document.getElementById('tab-play').hidden"),'Play button opens Play along');
  ok(await ev("typeof song!=='undefined'&&!!song")==true,'a song is loaded');
  ok(errs.length===0,'no page errors '+JSON.stringify(errs.slice(0,3)));
  await send('Page.navigate',{url:'http://localhost:'+PORT+'/playalong.html?p=tester'});await sleep(1500);
  await ev("document.querySelector('nav button[data-tab=path]').click()");await sleep(200);
  ok(/Level 0/.test(await ev("document.querySelector('#pathBox h3').innerText")),'after reload, focus returns to first unfinished level (0)');
  const shot=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(scratch,'path.png'),Buffer.from(shot.result.data,'base64'));
  ws.close();
})().catch(e=>{console.log('ERROR',e.message);bad++;}).finally(()=>{try{chrome.kill();srv.kill();}catch(e){}setTimeout(()=>{console.log(bad?'SMOKE FAILED':'SMOKE PASSED');process.exit(bad?1:0);},500);});
