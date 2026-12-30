/* node tests/tour-test.js : takes the short and the full tour on phone, tablet and computer screens in a headless Chrome, and checks at every
   step that the whole box is on the screen, its buttons can be pressed, and the thing it points at can be seen. Pictures go to the temp folder. */
const {spawn}=require('child_process'),fs=require('fs'),os=require('os'),path=require('path'),http=require('http');
const app=path.join(__dirname,'..'),dir=path.join(os.tmpdir(),'strum-tour'),PORT=8796,DBG=9346;
const SIZES=[[320,568],[360,640],[375,667],[390,844],[667,375],[768,1024],[1280,800]];
fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(path.join(dir,'data','players','tester','files'),{recursive:true});
fs.writeFileSync(path.join(dir,'data','players','tester','progress.json'),'{"surveyDone":true,"seenBasics":true,"tourDone":true}');
const node=path.join(app,'node','node.exe'),srv=spawn(fs.existsSync(node)?node:process.execPath,['serve.js'],{cwd:app,stdio:'ignore',env:{...process.env,PLAYALONG_KEEP:'1',PLAYALONG_PORT:String(PORT),PLAYALONG_DATA:path.join(dir,'data')}});
const chrome=spawn(process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+path.join(dir,'prof'),'--no-first-run','--mute-audio','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),get=u=>new Promise((res,rej)=>http.get(u,r=>{let b='';r.on('data',c=>b+=c);r.on('end',()=>res(JSON.parse(b)));}).on('error',rej));
const end=c=>{try{chrome.kill();}catch(e){}try{srv.kill();}catch(e){}setTimeout(()=>process.exit(c),200);};setTimeout(()=>{console.log('TIMEOUT');end(2);},150000);
/* runs in the page: everything that is wrong with the step on the screen */
const LOOK=`(()=>{const c=document.getElementById('tourCard'),bad=[];if(!c)return {bad:['no box']};
  const V={w:document.documentElement.clientWidth,h:innerHeight},r=c.getBoundingClientRect(),n=x=>Math.round(x);
  if(r.left<0||r.top<0||r.right>V.w+.5||r.bottom>V.h+.5)bad.push('box off the screen: '+[r.left,r.top,r.right,r.bottom].map(n)+' on '+V.w+'x'+V.h);
  for(const b of c.querySelectorAll('button')){const q=b.getBoundingClientRect(),e=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);if(!e||!b.contains(e))bad.push('cannot press "'+b.textContent+'"');}
  if(c.scrollWidth>c.clientWidth+1)bad.push('text sticks out sideways');
  for(const p of c.querySelectorAll('p,h3')){const b=p.closest('.tourText')||c;if(p.offsetHeight&&getComputedStyle(b).overflowY!=='auto'&&p.getBoundingClientRect().bottom>r.bottom+1)bad.push('text is cut off');}
  const s=tour.list[tour.i],t=s.at&&document.querySelector(s.at);
  if(t&&t.getBoundingClientRect().width){const q=t.getBoundingClientRect(),top=Math.max(0,q.top),bot=Math.min(V.h,q.bottom);let see=0;
    for(let y=top+2;y<bot;y+=4)if(y<r.top||y>r.bottom)see+=4;if(see<Math.min(q.height*.8,60))bad.push('the box hides what it points at ('+n(see)+' of '+n(q.height)+')');}
  else if(!t&&Math.abs((r.left+r.right)/2-V.w/2)>2)bad.push('not in the middle');
  return {bad,i:tour.i,n:tour.list.length,h:s.h};})()`;
(async()=>{
  let v;for(let i=0;i<60&&!v;i++){try{v=(await get('http://127.0.0.1:'+DBG+'/json')).find(t=>t.type==='page');await get('http://127.0.0.1:'+PORT+'/api/players');}catch(e){v=null;await sleep(250);}}
  const ws=new WebSocket(v.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0,bad=0,n=0;const pend={},errs=[];
  ws.onmessage=m=>{const j=JSON.parse(m.data);if(j.id&&pend[j.id])pend[j.id](j);else if(j.method==='Runtime.exceptionThrown')errs.push(j.params.exceptionDetails.exception&&j.params.exceptionDetails.exception.description);};
  const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}));}),ev=async e=>{const r=await cmd('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r.result.exceptionDetails)throw new Error(JSON.stringify(r.result.exceptionDetails));return r.result.result.value;};
  await cmd('Runtime.enable');await cmd('Page.enable');
  for(const [w,h] of SIZES){
    await cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<900&&h<900});
    await cmd('Page.navigate',{url:'http://localhost:'+PORT+'/playalong.html?p=tester'});for(let i=0;i<40&&!(await ev("typeof startTour==='function'&&!!document.querySelector('#lessonBox .nextStep')").catch(()=>false));i++)await sleep(100);await sleep(400);
    for(const full of [false,true]){
      await ev('startTour('+full+');1');
      for(let i=0;;i++){
        await sleep(260);const s=await ev(LOOK);n++;const at=w+'x'+h+' '+(full?'full':'short')+' '+(i+1)+' '+s.h;
        if(s.bad.length){bad++;console.log('FAIL '+at+': '+s.bad.join('; '));}else if(i===s.n-1)console.log('ok   '+w+'x'+h+' '+(full?'full':'short')+' tour, '+s.n+' steps');
        if(s.bad.length||w<400&&(!full||i<5)){fs.writeFileSync(path.join(dir,w+'x'+h+(full?'-full':'-short')+(i+1)+'.png'),Buffer.from((await cmd('Page.captureScreenshot',{format:'png'})).result.data,'base64'));}
        if(s.i===undefined||s.i>=s.n-1)break;await ev("document.getElementById('tourMain').click();1");
      }
      /* back from the last step, turn the phone, and close */
      await ev("document.querySelector('[data-tour=prev]').click();1");await sleep(220);
      await cmd('Emulation.setDeviceMetricsOverride',{width:h,height:w,deviceScaleFactor:1,mobile:w<900&&h<900});await sleep(300);const t=await ev(LOOK);n++;if(t.bad.length){bad++;console.log('FAIL '+w+'x'+h+' turned on its side: '+t.bad.join('; '));}
      await cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<900&&h<900});await sleep(150);
      await ev("document.querySelector('[data-tour=skip]').click();1");await sleep(100);n++;if(!await ev("!document.getElementById('tourCard')&&!document.getElementById('tourBack')&&!document.querySelector('.tourHi')&&curTab==='lessons'")){bad++;console.log('FAIL '+w+'x'+h+': the tour does not close cleanly');}
    }
  }
  n++;if(errs.length){bad++;console.log('FAIL errors on the page: '+errs.slice(0,3));}
  console.log(bad?bad+' OF '+n+' TOUR CHECKS FAILED':'ALL '+n+' TOUR CHECKS PASSED');console.log('Pictures: '+dir);end(bad?1:0);
})().catch(e=>{console.log('STUCK',e);end(1);});
