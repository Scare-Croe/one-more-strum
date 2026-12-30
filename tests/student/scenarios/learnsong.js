/* a beginner puts a song file into the app and learns it, up to playing the whole song with the recording. The song is a pretend band in E (hard chords), so a capo should make it easy */
const fs=require('fs'),path=require('path');
module.exports={limit:150,progress:require('./_ready')({course:{welcome:1,'c-Em':1,'c-G':1,'c-C':1},level:1}),run:async({ev,shot,log,go,guitar})=>{const ok=(c,m)=>{log((c?'ok ':'FAIL ')+m);if(!c)throw new Error(m);};
  await ev(fs.readFileSync(path.join(__dirname,'..','song.js'),'utf8')+';window.makeSong=makeSong;window.songWav=songWav;1');
  await ev("showTab('catalog')");await shot('0');
  await ev("(()=>{const R=[];for(let i=0;i<2;i++)R.push(['E',4],['B',4],['C#m',4],['A',4]);const s=window.S=makeSong({bpm:120,prog:R,scale:[4,6,8,9,11,13,15]});const f=new File([songWav(s)],'freemp3.cc_my-test-song-official-video.wav',{type:'audio/wav'}),d=new DataTransfer();d.items.add(f);$('lsInput').files=d.files;$('lsInput').onchange({target:$('lsInput')});})()");
  ok(await ev("waitFor(()=>$('lsSeq'),20000).then(x=>!!x)"),'the song was read');await shot('1');
  const r=await ev("({title:ls.title,capo:ls.capo,syms:ls.segs.map(g=>g.sym).join(' '),err:Math.max(...ls.segs.map((g,i)=>Math.abs(g.start-S.starts[i])))})");log(r);
  ok(/^my test song/i.test(r.title)&&!/freemp3|official/i.test(r.title),'a clean name');ok(r.syms==='E B C#m A E B C#m A','chords found in a hard key');ok(r.err<.25,'at the right moments');
  ok(await ev("ls.capo>0&&/Put a capo on fret/.test($('lsBox').innerText)&&ls.segs.filter(g=>!FIRST_CHORDS.guitar.includes(lsShape(g.sym))).length<4"),'a capo makes it easier');
  await ev("tap('#lsPlay');zz(2600)");ok(await ev("!!document.querySelector('.lsSeq .now')&&!ls.el.paused"),'plays and lights the chord');await ev("document.querySelector('#lsSeq').scrollIntoView({block:'center'})");await shot('2');await ev("tap('#lsPlay')");
  await ev("tap('.lsSeq button:nth-child(3)');zz(200)");await shot('3');
  const n=await ev("(()=>{const b=ls.segs.length,t=ls.segs.map(g=>g.start);tap('[data-ls=split]');const a=ls.segs.length;tap('.lsSeq button:nth-child(4)');tap('[data-ls=drop]');return {b,a,c:ls.segs.length,same:ls.segs.every((g,i)=>g.start===t[i])};})()");log(n);ok(n.a===n.b+1&&n.c===n.b&&n.same,'split and remove keep the timing');
  await ev("tap('.lsSeq button:nth-child(2)');tap('[data-ls=set]')");ok(await ev("ls.segs[1].sym!=='B'&&ls.segs[5].sym===ls.segs[1].sym"),'one tap changes that chord all through the song');
  await ev("(()=>{ls.sel=1;lsFix();$('lsMore').value='B';if(!$('lsMore').value)tap('[data-ls=set][data-s=B]');else $('lsMore').onchange({target:$('lsMore')});})()");ok(await ev("ls.segs.map(g=>g.sym).join(' ').startsWith('E B C#m A')"),'and back');
  await ev("tap('[data-ls=go]')");ok(await ev("waitFor(()=>!$('lsBar').hidden,4000).then(x=>!!x)"),'the plan opens');await ev('zz(400)');await shot('4');
  log('plan',await ev("lsPlan().map(x=>(x.done?'v ':'')+x.title)"),await ev('({tab:curTab,step:lq.step})'));
  await ev("completeLesson()");ok(await ev("lsRec(lq.id).done['c:'+lsPlan().find(x=>x.k==='chord'&&lsRec(lq.id).done[x.key]).sym]&&!(lq.step.k==='chord'&&lq.step.done)"),'finishing a chord lesson carries on with the song');
  let window0=0,guard=0;while(await ev("curTab==='lessons'")&&guard++<5)await ev("(()=>{const b=document.querySelector('[data-lq=skip]');tap(b);})()");
  ok(await ev("lq.step.k==='change'&&song.id==='lsx'"),'then the hardest change');await shot('5');
  await ev("vg.detune=vg.detune.map(()=>100*(store.get().capo[lq.id]||0));enableMic()");
  await ev("(()=>{$('tempo').value=120;})()");log('change',await ev("(async()=>{tap('#startBtn');return await playRun({jit:.03,gap:.1});})()"));await ev('zz(500)');await shot('6');ok(await ev("!!lq.wait"),'the next step is counted in');
  ok(await ev("waitFor(()=>run&&song.id===lq.id,14000).then(x=>!!x)"),'and starts with no click');
  const p=await ev("({audio:!!(run.audio),rate:+run.rate.toFixed(2),items:run.items.length,all:adapted(song).length,part:lsPartNow(),parts:lsPartsOf(song).length})");log(p);ok(p.audio&&p.rate<.8,'the recording plays, slowed down');
  await ev('zz(4000)');await shot('7');await ev("window.PR=playRun({jit:.03,gap:.1}).then(r=>{window.PRr=r;});1");for(let i=0;i<14;i++){await ev("zz(5000)");const q=await ev("window.PRr||{t:songAudio.currentTime,vt:run&&run.vt,n:run&&run.items.length,step:lq.step.key,rate:run&&run.rate}");log(q);if(q.score)break;ok(!(window0>q.t+1),'the recording does not start over');window0=q.t;};await ev('zz(400)');await shot('8');
  for(let i=0;i<3&&await ev("!!lq.wait");i++){await ev("tap('[data-lq=now]')");ok(await ev("waitFor(()=>run,8000).then(x=>!!x)"),'next: '+await ev('lq.step.title'));log(await ev("playRun({jit:.03,gap:.1})"));await ev('zz(400)');}
  await shot('9');ok(await ev("!lsNext()&&/whole song/.test($('lsBar').innerText)"),'the whole song is done');
  if(await ev("!!document.querySelector('[data-lq=full]')")){await ev("tap('[data-lq=full]');zz(300)");ok(await ev("adapted(prepSong&&lsSong()).length===8&&lq.step.k==='chord'"),'every chord starts its own steps');}
  await ev("tap('[data-lq=leave]')");await go('/app?p=st');await guitar();await ev("showTab('catalog');tapText(/^Mine/)");await ev("tap('[data-edit]')");ok(await ev("waitFor(()=>$('lsSeq'),20000).then(x=>!!x&&ls.segs.length===8&&ls.segs[1].sym==='B'&&ls.capo>0)"),'can be changed after a reload');
  await ev("tap('[data-ls=go]')");ok(await ev("waitFor(()=>!$('lsBar').hidden,4000).then(()=>SONGS.filter(s=>s.custom).length===1)"),'no copy made');
}};
