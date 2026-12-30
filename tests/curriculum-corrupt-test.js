// Corrupt progress.json must not break the Curriculum tab. Usage: node curriculum-corrupt-test.js <app dir> <scratch dir>
const fs=require('fs'),path=require('path'),{spawn}=require('child_process'),http=require('http');
const app=process.argv[2]||path.join(__dirname,'..'),scratch=process.argv[3]||require('os').tmpdir();
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++;};
// --- logic part
const h=fs.readFileSync(path.join(app,'playalong.html'),'utf8');
const code=h.split('/* ===CORE-START===')[1].split('/* ===CORE-END===')[0].replace(/^[^\n]*\n/,'');
eval(code+';Object.assign(globalThis,{currProgress,currFocus,currNextStep,currSet,CURRICULUM})');
const cases={'steps null':{curr:{steps:null}},'crit null':{curr:{crit:null}},'moved null':{curr:{moved:null}},'all null':{curr:{steps:null,crit:null,moved:null}},
 'curr string':{curr:'x'},'curr number':{curr:5},'curr null':{curr:null},'curr array':{curr:[1]},'curr true':{curr:true},'steps array':{curr:{steps:[1,2]}},'steps string':{curr:{steps:'abc'}},'data null':null,'empty':{}};
for(const [n,d] of Object.entries(cases)){
  try{const p=currProgress(d);currFocus(d);currNextStep(d,0);const s=currSet(d,'step','c0s1',true);
    ok(p.length===5&&p.every(x=>x.stepsDone===0&&!x.passed)&&currProgress(s)[0].stepsDone===1,'logic: '+n);}
  catch(e){ok(false,'logic: '+n+' threw '+e.message);}
}
// --- browser part, for each corrupt shape
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const getJSON=u=>new Promise((res,rej)=>http.get(u,r=>{let b='';r.on('data',c=>b+=c);r.on('end',()=>{try{res(JSON.parse(b))}catch(e){rej(e)}});}).on('error',rej));
const browserCases={'steps null':'{"steps":null,"crit":{},"moved":{}}','crit+moved null':'{"steps":{},"crit":null,"moved":null}','curr non-object':'"oops"'};
(async()=>{
  const PORT=8793,DBG=9335;const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+path.join(scratch,'chrome-prof-c'),'--no-first-run','about:blank'],{stdio:'ignore'});
  let tabs;for(let i=0;i<40;i++){try{tabs=await getJSON('http://127.0.0.1:'+DBG+'/json');break;}catch(e){await sleep(300);}}
  const ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
  let id=0;const pend={};let errs=[];
  ws.onmessage=m=>{const j=JSON.parse(m.data);if(j.id&&pend[j.id])pend[j.id](j);else if(j.method==='Runtime.exceptionThrown')errs.push(j.params.exceptionDetails.exception&&j.params.exceptionDetails.exception.description||j.params.exceptionDetails.text);};
  const send=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}));});
  const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r.result.exceptionDetails)throw new Error('eval '+e);return r.result.result.value;};
  await send('Runtime.enable');await send('Page.enable');
  for(const [name,cur] of Object.entries(browserCases)){
    const data=path.join(scratch,'corrupt-data');fs.rmSync(data,{recursive:true,force:true});fs.mkdirSync(path.join(data,'players','tester','files'),{recursive:true});
    fs.writeFileSync(path.join(data,'players','tester','progress.json'),'{"surveyDone":true,"seenBasics":true,"tourDone":true,"curr":'+cur+'}');
    const srv=spawn(path.join(app,'node','node.exe'),['serve.js'],{cwd:app,env:{...process.env,PLAYALONG_KEEP:'1',PLAYALONG_PORT:String(PORT),PLAYALONG_DATA:data}});
    await sleep(1200);errs=[];
    try{
      await send('Page.navigate',{url:'http://localhost:'+PORT+'/playalong.html?p=tester'});await sleep(2000);
      await ev("document.querySelector('nav button[data-tab=path]').click()");await sleep(300);
      const n=await ev("({steps:document.querySelectorAll('[data-pstep]').length,crit:document.querySelectorAll('[data-pcrit]').length,h:(document.querySelector('#pathBox h3')||{}).innerText})");
      ok(n.steps===6&&n.crit>=4&&/Level 0/.test(n.h||''),'browser ('+name+'): Curriculum renders level 0 '+JSON.stringify(n));
      await ev("document.querySelector('[data-pstep]').click()");await sleep(900);
      ok(await ev("document.querySelector('[data-pstep]').getAttribute('aria-pressed')")==='true','browser ('+name+'): tick works');
      const saved=JSON.parse(fs.readFileSync(path.join(data,'players','tester','progress.json'),'utf8'));
      ok(saved.curr&&saved.curr.steps&&Object.keys(saved.curr.steps).length===1,'browser ('+name+'): save repaired to '+JSON.stringify(saved.curr));
      ok(errs.length===0,'browser ('+name+'): no page errors '+JSON.stringify(errs.slice(0,2)));
    }catch(e){ok(false,'browser ('+name+'): '+e.message);}
    srv.kill();await sleep(400);
  }
  ws.close();chrome.kill();
})().catch(e=>{console.log('ERROR',e.message);bad++;}).finally(()=>setTimeout(()=>{console.log(bad?'CORRUPT TEST FAILED':'CORRUPT TEST PASSED');process.exit(bad?1:0);},500));
