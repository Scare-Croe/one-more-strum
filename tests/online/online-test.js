/* node tests/online/online-test.js : builds the website, serves it with a pretend Supabase, and uses it in a real (headless) Chrome as
   two devices of one person plus a second account. No internet and no real account needed.
   It is tested in the folder GitHub Pages uses (basePath in online/config.json). PA_BASE= tests it at the root of an address instead. */
const {spawn,execFileSync}=require('child_process'),fs=require('fs'),os=require('os'),path=require('path'),http=require('http'),M=require('./mock.js');
const root=path.join(__dirname,'..','..'),dir=path.join(os.tmpdir(),'playalong-online'),SITE=8871,API=8872,DBG=8873,BASE=process.env.PA_BASE!==undefined?process.env.PA_BASE:require('../../online/config.json').basePath||'',HOME='http://localhost:'+SITE+BASE;
fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
execFileSync(process.execPath,['build.js','--out='+path.join(dir,'dist')],{cwd:root,env:{...process.env,PA_SUPABASE_URL:'http://127.0.0.1:'+API,PA_SUPABASE_KEY:'sb_publishable_test'},stdio:'inherit'});
const servers=M.start(path.join(dir,'dist'),SITE,API,BASE),{db,objects,ctl,users,access,refresh}=M;
const chrome=spawn(process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+path.join(dir,'prof'),'--no-first-run','--mute-audio','--autoplay-policy=no-user-gesture-required','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),bad=[];let n=0;
const ok=(what,v,extra)=>{n++;if(v!==true)bad.push(what);console.log((v===true?'ok   ':'FAIL ')+what+(v===true?'':'  '+JSON.stringify(extra===undefined?v:extra)));};
const end=c=>{try{chrome.kill();}catch(e){}servers.forEach(s=>{s.close();s.closeAllConnections();});setTimeout(()=>process.exit(c),200);};
setTimeout(()=>{console.log('TIMEOUT');end(2);},170000);
const get=u=>new Promise((res,rej)=>http.get(u,r=>{let b='';r.on('data',c=>b+=c);r.on('end',()=>res(JSON.parse(b)));}).on('error',rej));
(async()=>{
  let v;for(let i=0;i<60&&!v;i++){try{v=await get('http://127.0.0.1:'+DBG+'/json/version');}catch(e){await sleep(200);}}
  const ws=new WebSocket(v.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
  let id=0;const pend={},errs=[];
  ws.onmessage=e=>{const j=JSON.parse(e.data);if(j.id&&pend[j.id]){pend[j.id](j);delete pend[j.id];}
    if(j.method==='Runtime.exceptionThrown')errs.push((j.params.exceptionDetails.exception||{}).description||j.params.exceptionDetails.text);
    if(j.method==='Log.entryAdded'&&/Content Security Policy/i.test(j.params.entry.text))errs.push(j.params.entry.text);
    if(j.method==='Page.javascriptDialogOpening')cmd('Page.handleJavaScriptDialog',{accept:true},j.sessionId);};
  const cmd=(method,params={},sessionId)=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params,sessionId}));});
  async function device(){
    const c=(await cmd('Target.createBrowserContext')).result.browserContextId,t=(await cmd('Target.createTarget',{url:'about:blank',browserContextId:c})).result.targetId,s=(await cmd('Target.attachToTarget',{targetId:t,flatten:true})).result.sessionId;
    for(const d of ['Page','Runtime','Log','Network'])await cmd(d+'.enable',{},s);
    const o={ev:async e=>{const r=await cmd('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true},s);if(r.error)return r.error.message;return r.result.exceptionDetails?'ERR '+(r.result.exceptionDetails.exception||{}).description:r.result.result.value;},
      go:async u=>{await cmd('Page.navigate',{url:HOME+u},s);await sleep(300);},
      until:async(e,ms=8000)=>{for(const t=Date.now();Date.now()-t<ms;){const r=await o.ev(e);if(r===true)return true;await sleep(100);}return await o.ev('document.body.innerText.slice(0,300)');},
      shot:async name=>fs.writeFileSync(path.join(dir,name+'.png'),Buffer.from((await cmd('Page.captureScreenshot',{format:'png'},s)).result.data,'base64')),
      size:(w,h)=>cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<700},s),
      signIn:async(e,p)=>{await o.until("!!document.getElementById('paE')");await o.ev("paE.value="+JSON.stringify(e)+";paP.value="+JSON.stringify(p)+";paGo.click();1");},
      file:async(sel,f)=>{const d=(await cmd('DOM.getDocument',{},s)).result.root.nodeId,q=(await cmd('DOM.querySelector',{nodeId:d,selector:sel},s)).result.nodeId;return cmd('DOM.setFileInputFiles',{nodeId:q,files:[f]},s);},
      downloads:p=>cmd('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:p,browserContextId:c})};
    await o.size(1200,850);return o;
  }
  const inApp="typeof store==='object'&&!document.getElementById('paGate')",xp=x=>"(()=>{const d=store.get();d.xp=(d.xp||0)+"+x+";store.set(d);return d.xp;})()";
  const row=name=>db.strum_players.find(p=>p.name===name&&!p.deleted_at),A=users['a@test.invalid'].id;
  const until=async(f,ms=6000)=>{for(const t=Date.now();Date.now()-t<ms;){if(f())return true;await sleep(80);}return false;};
  const one=await device();

  /* signing in */
  await one.go('/');ok('signed out: asks to sign in, shows nothing else',await one.until("!!document.getElementById('paE')&&document.getElementById('grid').innerHTML===''&&document.querySelector('#paGate img').naturalWidth>0"));await one.shot('1-signin');
  await one.signIn('a@test.invalid','wrong');ok('wrong password: says so and lets you try again',await one.until("/do not match/.test(document.querySelector('#paGate .bad').textContent)&&!paGo.disabled"));
  await one.ev("document.getElementById('paF').click()");ok('forgot password sends an email',await until(()=>ctl.mail.includes('a@test.invalid')));
  await one.signIn('a@test.invalid','pretend-a');ok('signed in: welcome, add a name',await one.until("!document.getElementById('paGate')&&!document.getElementById('addBox').hidden"));await one.shot('2-welcome');
  await one.ev("document.getElementById('nm').value='Sam';document.getElementById('go').click()");ok('a new player goes straight into the app',await one.until(inApp));await sleep(700);await one.shot('3-app');
  ok('the name is in the header',await one.until("/Sam/.test(document.getElementById('whoChip').textContent)"));
  const sam=row('Sam').id;

  /* saving */
  await one.ev(xp(40));ok('progress reaches the database',await until(()=>row('Sam').progress.xp===40));
  ok('nothing is left waiting in the browser',await one.until("!Object.keys(localStorage).some(k=>k.startsWith('pa-unsaved'))"));
  await one.go('/app?p='+sam);ok('a reload brings it back',await one.until(inApp+"&&store.get().xp===40"));
  await one.ev(xp(5)+";location.href='"+BASE+"/?pick=1'");ok('leaving the page at once still saves',await until(()=>row('Sam').progress.xp===45,9000),row('Sam').progress);
  ok('the first screen shows it',await one.until("/45 XP/.test(document.body.innerText)&&/Signed in as a@test/.test(document.body.innerText)"));await one.shot('4-picker');

  /* a second device */
  const two=await device();await two.go('/app?p='+sam);await two.signIn('a@test.invalid','pretend-a');ok('second device: same progress after signing in',await two.until(inApp+"&&store.get().xp===45"));
  await one.go('/app?p='+sam);await one.until(inApp);
  await one.ev(xp(10));await until(()=>row('Sam').progress.xp===55);await two.ev("(()=>{const d=store.get();d.xp+=100;d.course=d.course||{};d.course['x-two']=1;store.set(d);})()");
  ok('both played: both are counted',await until(()=>row('Sam').progress.xp===155&&row('Sam').progress.course['x-two']===1),row('Sam').progress.xp);ok('and the screen that was behind has caught up',await two.until("store.get().xp===155"));
  await Promise.all([one.ev(xp(1)),two.ev(xp(2)),one.ev(xp(1)),two.ev(xp(2))]);ok('both at the same moment',await until(()=>row('Sam').progress.xp===161),row('Sam').progress.xp);

  /* bad connections */
  ctl.dropPatch=1;await two.ev(xp(9));await sleep(900);await two.ev(xp(1));await two.ev("window.dispatchEvent(new Event('online'))");
  ok('saved but the answer got lost: not counted twice',await until(()=>row('Sam').progress.xp===171,20000),row('Sam').progress.xp);
  ctl.down=true;await two.ev(xp(20));await sleep(900);ok('offline: says so, keeps going',await two.ev("/safe in this browser/.test(document.body.innerText)&&store.get().xp===191"));
  await two.go('/app?p='+sam);ok('offline start: waits instead of starting empty',await two.until("!!document.getElementById('paR')&&typeof store==='undefined'"));await two.shot('5-offline');
  await one.ev(xp(1000));await sleep(500);
  ctl.down=false;await two.ev("paR.click();1");ok('back online: the offline practice is still there',await two.until(inApp+"&&store.get().xp>=191",12000));
  await one.ev("window.dispatchEvent(new Event('online'))");ok('and both devices end up in the total',await until(()=>row('Sam').progress.xp===1191,20000),row('Sam').progress.xp);

  /* signing in runs out in the middle of playing */
  access.clear();await one.go('/app?p='+sam);ok('an expired pass is renewed by itself',await one.until(inApp+"&&store.get().xp===1191"));
  access.clear();refresh.clear();await one.ev(xp(3));ok('signed out while playing: asks, keeps the page',await one.until("!!document.getElementById('paE')&&typeof store==='object'"));
  await one.signIn('a@test.invalid','pretend-a');ok('sign in again: the practice is saved',await until(()=>row('Sam').progress.xp===1194),row('Sam').progress.xp);ok('and you are back where you were',await one.until(inApp));

  /* song files */
  const F="const by=async r=>[...new Uint8Array(r.bytes.buffer||r.bytes)].join();";
  ok('a recording is stored and comes back the same',await one.ev("(async()=>{"+F+"await tabDB.put({id:'audio-s-test',name:'Söng \"1\".mp3',type:'audio/mpeg',bytes:new Uint8Array([1,2,3,250]).buffer});const r=await tabDB.get('audio-s-test');return r.name==='Söng \"1\".mp3'&&r.type==='audio/mpeg'&&r.bytes instanceof ArrayBuffer&&await by(r)==='1,2,3,250';})()"));
  ok('it is in your own private folder',objects.size===1&&[...objects.keys()][0].startsWith(A+'/'));
  await one.ev("tabDB.put({id:'audio-s-test',name:'again.mp3',type:'audio/mpeg',bytes:new Uint8Array([9]).buffer}).then(()=>1)");ok('replacing it leaves no old copy behind',await until(()=>objects.size===1)&&await one.ev("tabDB.get('audio-s-test').then(r=>r.bytes.byteLength===1)"));
  ok('too big: refused with a reason',await one.ev("tabDB.put({id:'big',name:'big.wav',type:'',bytes:new ArrayBuffer(51*1048576)}).then(()=>'saved',()=>/up to 50 MB/.test(document.getElementById('paNote').textContent))"));
  ok('a tab file can be shared with the other players',await one.ev("(async()=>{await tabDB.put({id:'t1',name:'tab.gp',bytes:new Uint8Array([7,7])});await tabDB.share('t1',true);const l=await tabDB.list();return l.length===2&&l.find(f=>f.id==='t1').shared===true;})()"));
  const kim=await one.ev("fetch('/api/players',{method:'POST',body:JSON.stringify({name:'Kim',emoji:'🐱'})}).then(r=>r.json()).then(p=>p.id)");
  ok('Kim sees the shared tab, not Sam\'s recording',await one.ev("fetch('/api/p/"+kim+"/files').then(r=>r.json()).then(l=>l.length===1&&l[0].id==='t1')"));

  /* the second account */
  const bob=await device();await bob.go('/');await bob.signIn('b@test.invalid','pretend-b');ok('another account sees none of these players',await bob.until("!document.getElementById('paGate')&&document.querySelectorAll('.player').length===0&&!document.getElementById('addBox').hidden"));
  await bob.go('/app?p='+sam);ok('not even with the exact address',await bob.until("location.pathname==='"+BASE+"/'&&document.querySelectorAll('.player').length===0"));

  /* somebody new asks to join, the administrator answers */
  const cat=await device(),people="document.querySelector('#paPeople')",list=()=>one.ev(people+".innerText");
  await cat.go('/');await cat.until("!!document.getElementById('paJ')");await cat.ev("paJ.click();1");ok('a newcomer can ask to join',await cat.until("!!document.getElementById('paN')"));await cat.shot('a1-join');
  const ask=(e)=>cat.ev("paN.value='Cat <b>x</b>';paE.value="+JSON.stringify(e)+";paP.value='pretend-c';paGo.click();1");
  await ask('b@test.invalid');ok('an email that is taken: says so',await cat.until("/already has an account/.test(document.querySelector('#paGate .bad').textContent)"));
  ctl.closed=true;await ask('c@test.invalid');ok('sign-ups closed: says so',await cat.until("/Nobody new can join/.test(document.querySelector('#paGate .bad').textContent)"));ctl.closed=false;
  await ask('c@test.invalid');ok('then they wait',await cat.until("/You are on the list/.test(document.body.innerText)&&document.getElementById('grid').innerHTML===''"));await cat.shot('a2-waiting');
  ok('while waiting the database refuses everything',await cat.ev("(async()=>{const s=JSON.parse(localStorage.getItem('pa-session'));const r=await fetch(PA_CLOUD.url+'/rest/v1/strum_players',{method:'POST',headers:{apikey:PA_CLOUD.key,authorization:'Bearer '+s.at},body:JSON.stringify({id:'px',name:'x'})});return r.status===403;})()"));
  await cat.go('/app?p='+sam);ok('the app itself stays shut too',await cat.until("/You are on the list/.test(document.body.innerText)&&typeof store==='undefined'"));
  await cat.ev("paR.click();1");ok('"Check again" answers',await cat.until("/Not yet/.test(document.querySelector('#paGate .bad').textContent)"));
  await one.go('/app?p='+sam);ok('the administrator is told while playing',await one.until(inApp+"&&/Somebody is waiting to join/.test((document.getElementById('paNote')||{}).textContent||'')"));
  await one.go('/?pick=1');ok('and sees who is asking',await one.until("/1 person is waiting/.test(("+people+"||{}).innerText||'')"));ok('a name cannot smuggle anything into the page',await one.ev("!"+people+".querySelector('b b')&&/Cat <b>x/.test("+people+".innerText)"));await one.shot('a3-people');
  await one.size(390,780);await one.shot('a4-people-phone');ok('the list fits a phone',await one.ev("document.documentElement.scrollWidth<=391"));await one.size(1200,850);
  await bob.go('/?pick=1');ok('somebody who is not the administrator has no such list',await bob.until("/Signed in as b@/.test(document.body.innerText)")&&await bob.ev("!"+people));
  await one.ev(people+".querySelector('[data-what=approved]').click();1");ok('"Let in" works',await one.until("/Nobody is waiting/.test("+people+".innerText)&&/Can play \\(3\\)/.test("+people+".innerText)"),await list());
  await cat.ev("paR.click();1");ok('the newcomer gets in without signing in again',await cat.until("location.pathname==='"+BASE+"/'&&!document.getElementById('paGate')&&!document.getElementById('addBox').hidden",9000));
  await cat.ev("document.getElementById('nm').value='Cat';document.getElementById('go').click()");await cat.until(inApp);await cat.ev(xp(7));await until(()=>row('Cat')&&row('Cat').progress.xp===7);
  ok('the administrator still does not see their players',await one.ev("fetch('/api/players').then(r=>r.json()).then(l=>!l.some(p=>p.name==='Cat'))"));
  const off=people+".querySelector('[data-k=a] [data-who=\""+users['c@test.invalid'].id+"\"]')";
  await one.ev(off+".click();1");await sleep(150);ok('"Turn off" asks once more',db.strum_members.find(x=>x.name.startsWith('Cat')).status==='approved');await one.ev(off+".click();1");await one.until("/Not allowed \\(1\\)/.test("+people+".innerText)");
  await cat.ev(xp(5));ok('turned off while playing: the app shuts',await cat.until("/not allowed to use/.test(document.body.innerText)&&typeof store==='undefined'",12000));await cat.shot('a5-off');
  await one.ev(people+".querySelector('[data-what=delete]').click();1");await sleep(150);await one.ev(people+".querySelector('[data-what=delete]').click();1");ok('an account with practice cannot be deleted by accident',await one.until("/has saved practice/.test("+people+".innerText)")&&!!users['c@test.invalid']);
  await one.ev(people+".querySelector('[data-k=d] [data-what=approved]').click();1");await one.until("!/Not allowed/.test("+people+".innerText)");
  await cat.ev("paR.click();1");ok('let back in: nothing is lost, not even the last bit',await cat.until("!document.getElementById('paGate')",9000)&&await until(()=>row('Cat').progress.xp===12,9000),(row('Cat')||{progress:{}}).progress.xp);
  await cat.go('/?pick=1');await cat.until("!!document.getElementById('paOut')");await one.go('/app?p='+sam);await one.until(inApp);

  /* export, import */
  await one.downloads(dir);await one.ev("showTab('settings')");await sleep(500);await one.shot('6-settings');
  ok('Settings talks about the account, not a folder',await one.ev("/private account/.test($('setBox').innerText)&&!/folder|computer, so/.test($('setBox').innerText)&&!!$('setOut')"));
  await one.ev("$('setExport').click();1");const ex=path.join(dir,'one-more-strum-Sam.json');ok('Export downloads one file',await until(()=>fs.existsSync(ex),9000));await sleep(300);
  const x=JSON.parse(fs.readFileSync(ex,'utf8'));ok('with the progress and the files',x.playalongExport===1&&x.progress.xp===1194&&x.files.length===1&&x.files[0].data==='CQ==');
  await bob.go('/');await bob.until("!document.getElementById('paGate')");fs.writeFileSync(ex,JSON.stringify({...x,name:'Moved'}));await bob.file('#imp',ex);
  ok('Import on another account makes the player there',await bob.until(inApp+"&&store.get().xp===1194&&PROFILE.name==='Moved'"));ok('including the recording',await bob.ev("tabDB.get('audio-s-test').then(r=>r.bytes.byteLength===1)"));
  await bob.go('/?pick=1');await bob.until("!document.getElementById('paGate')");const n0=db.strum_players.length;ctl.full=true;await bob.file('#imp',ex);ok('storage full: nothing half-imported',await bob.until("/nothing was imported/.test(document.body.innerText)")&&await until(()=>db.strum_players.length===n0));ctl.full=false;

  /* removing, undo, delete for good */
  await one.go('/?pick=1');await one.until("document.querySelectorAll('.player').length===2");
  await one.ev("$('rmBtn').click();[...document.querySelectorAll('.player')].find(b=>/Kim/.test(b.textContent)).click();$('askYes').click()");ok('remove a player',await one.until("document.querySelectorAll('.player').length===1&&!!$('undo')"));
  await one.ev("$('undo').click()");ok('undo',await one.until("document.querySelectorAll('.player').length===2"));
  await one.ev("[...document.querySelectorAll('.player')].find(b=>/Kim/.test(b.textContent)).click();$('askYes').click()");await one.until("/Removed players \\(1\\)/.test(document.body.innerText)");await one.ev("document.querySelector('#paBar details').open=true");await one.shot('7-removed');
  await one.ev("document.querySelector('[data-gone]').click()");await sleep(200);ok('delete for good asks once more',!!db.strum_players.find(p=>p.id===kim));await one.ev("document.querySelector('[data-gone]').click()");ok('then really deletes',await until(()=>!db.strum_players.find(p=>p.id===kim)));

  /* reset */
  await one.go('/app?p='+sam);await one.until(inApp);await one.ev("showTab('settings')");await sleep(400);await one.ev("$('setReset').click()");await sleep(300);await one.ev("$('dlgYes').click();1");
  ok('reset: a fresh start',await until(()=>Object.keys(row('Sam').progress).length<4&&!row('Sam').progress.xp,8000)&&await one.until(inApp+"&&!store.get().xp"));
  await one.go('/?pick=1');ok('the old progress is still there to bring back',await one.until("/before reset/.test(document.querySelector('#paBar').textContent)"));await one.ev("document.querySelector('[data-back]').click()");
  ok('and it comes back, recording included',await one.until("/1194 XP/.test(document.body.innerText)")&&db.strum_files.some(f=>f.id==='audio-s-test'&&f.player===row('Sam before reset').id));

  /* the tab player: big files, a worker and sound, under the site's security rules */
  await one.go('/app?p='+sam);await one.until(inApp);ok('the tab player loads its files',await one.ev("atLoadLib().then(()=>!!window.alphaTab)"));
  const xml='<?xml version="1.0"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name>G</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes><note><pitch><step>E</step><octave>4</octave></pitch><duration>4</duration><type>whole</type></note></measure></part></score-partwise>';
  await one.ev("atOpenBytes(new TextEncoder().encode("+JSON.stringify(xml)+"),'t.musicxml')");ok('it draws the tab and is ready to play',await one.until("!!atApi&&atApi.isReadyForPlayback===true",15000));
  await one.ev("enableMic&&enableMic()");ok('the microphone works',await one.until("micOn===true"));

  /* sign out, password link, phone */
  await one.ev("showTab('settings')");await sleep(300);await one.ev("$('setOut').click()");ok('sign out',await one.until("!!document.getElementById('paE')&&!localStorage.getItem('pa-session')"));
  const g=M.grant('a@test.invalid');await one.go('/#access_token='+g.access_token+'&refresh_token='+g.refresh_token+'&expires_in=3600&type=recovery');
  ok('the link from the email: choose a new password',await one.until("/Choose a password/.test(document.body.innerText)&&!/access_token/.test(location.href)"));await one.shot('8-newpassword');await one.ev("paP.value='pretend-new';document.querySelector('#paGate form button').click()");ok('and you are in',await one.until("!document.getElementById('paGate')&&document.querySelectorAll('.player').length===2")&&users['a@test.invalid'].password==='pretend-new');
  await one.size(390,780);await one.go('/app?p='+sam);await one.until(inApp);await sleep(500);await one.shot('9-phone');ok('on a phone nothing sticks out sideways',await one.ev("document.documentElement.scrollWidth<=391"),await one.ev("document.documentElement.scrollWidth"));
  ok('no errors and nothing blocked by the security rules',errs.length===0,errs.slice(0,5));
  console.log(bad.length?bad.length+' OF '+n+' ONLINE CHECKS FAILED: '+bad.join('; '):'ALL '+n+' ONLINE CHECKS PASSED');console.log('Screenshots: '+dir);end(bad.length?1:0);
})().catch(e=>{console.log('STUCK',e);end(1);});
