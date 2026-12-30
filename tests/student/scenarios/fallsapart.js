/* a run that falls apart: the main button must offer an easier go (half speed, then waiting), not wave the player on; afterwards Today brings unpassed things back */
const fs=require('fs'),path=require('path');
module.exports={progress:Object.assign(require('./_ready')({level:0}),{course:{welcome:1,'c-Em':1,'c-Am':1,'c-E':1,'song-s-sleeping':1,'chg-Em-Am':1,'chg-Am-E':1,'s-quarters':1,'song-s-jericho':1},mastery:{Em:{ok:4,fail:0,days:['2026-12-20'],last:'2026-12-20'},Am:{ok:4,fail:0,days:['2026-12-20'],last:'2026-12-20'},E:{ok:4,fail:0,days:['2026-12-20'],last:'2026-12-20'}},songs:{'s-sleeping:chords':{stars:3,acc:1},'s-jericho:chords':{stars:0,acc:.2}}}),limit:88,run:async({ev,shot,log})=>{
  const ok=(n,v)=>{log((v?'ok   ':'FAIL ')+n);if(!v)throw new Error(n);};
  await ev(fs.readFileSync(path.join(__dirname,'..','human-page.js'),'utf8')+';1');await ev("enableMic();showTab('lessons')");
  const plan=await ev("[...document.querySelectorAll('#lessonBox .card')].find(c=>/Today: about/.test(c.textContent)).innerText");log(plan.replace(/\s*\n+\s*/g,' / ').slice(0,700));
  ok('Today brings back the strumming that never passed',/Come back to this: Strumming: one down/.test(plan));ok('and the song that got away',/Another go: Joshua/.test(plan));
  ok('the lesson list says so',await ev("/not passed yet/.test($('lessonBox').textContent)"));await shot('today');
  // both chords of a switching drill are really there, at the lowest level
  const syms=await ev("(()=>{openLesson('chg-Am-E');lp.step=2;renderPlayer();tap('#lessonBox [data-lp=drill]');return [...new Set(adapted(song).map(c=>c.sym))].join();})()");ok('the switching drill has both chords: '+syms,syms==='Am,E');
  // one bad go after another: shortened runs that miss nearly everything
  const go=async()=>ev("(async()=>{await zz(150);if(!run)tap('#startBtn');await waitFor(()=>run,3000);const w=run.wait;run.items.forEach((n,i)=>{n.done=true;n.res=i===0;});finish();await zz(250);const b=[...document.querySelectorAll('#runMsg button.primary')].map(x=>x.dataset.coach+'|'+x.textContent);return {b,w,txt:$('runMsg').innerText.replace(/\\s*\\n+\\s*/g,' / ')};})()");
  let r=await go();log(r);ok('first bad go: one main button, half speed',r.b.length===1&&/^slow/.test(r.b[0]));ok('it says which chord',/What to work on: .*(Am|E) was right \d of 4/.test(r.txt));await shot('fell');
  await ev("tap('#runMsg button.primary')");r=await go();log(r.b);ok('second: the song waits',r.b.length===1&&/^wait/.test(r.b[0]));
  await ev("tap('#runMsg button.primary')");r=await go();log(r.b,r.w);ok('third: back to the lesson, nobody is trapped',r.w&&r.b.length===1&&/^lesson/.test(r.b[0]));
  await ev("tap('#runMsg button.primary')");ok('and the lesson lets them go on',await ev("(()=>{const b=[...document.querySelectorAll('#lessonBox button.primary')];return b.length===1&&b[0].dataset.lp==='finish';})()"));await shot('after');
  ok('the next drill does not keep waiting',await ev("(()=>{openLesson('c-Em');lp.step=5;lp.passed=true;renderPlayer();tap('#lessonBox [data-lp=drill]');return !$('wait').checked;})()"));
  // the daily review can be finished
  await ev("showTab('lessons');lp.on=false;renderLessons();tap('.mission [data-review]')");
  for(let i=0;i<20;i++){const d=await ev("(()=>{if(!lp.on)return 1;if(lessonSteps(curLesson())[lp.step]!=='quiz'){tap('#lessonBox [data-lp=next]');return 0;}if(lp.quiz&&lp.qi<lp.quiz.length){if(lp.ans==null)tap('[data-lp=ans][data-i=\"'+lp.quiz[lp.qi].answer+'\"]');else tap('[data-lp=qnext]');return 0;}tap('#lessonBox button.primary');return 0;})()");if(d)break;}
  ok('the review ends and gets its tick',await ev("!lp.on&&store.get().today.done[0]===true"));
  ok('an old lesson done again leads back to the list, not into the next old lesson',await ev("(()=>{openLesson('chg-Em-Am');lp.step=2;renderPlayer();tap('#lessonBox [data-lp=finish]');return !lp.on&&!!document.querySelector('.nextStep');})()"));
  ok('a new one still leads on to the next',await ev("(()=>{const d=store.get();delete d.course['chg-Am-E'];delete d.course['chg-Em-Am'];store.set(d);openLesson('chg-Em-Am');lp.step=2;renderPlayer();tap('#lessonBox [data-lp=finish]');return lp.on&&lp.id==='chg-Am-E';})()"));
  await ev("lp.on=false;showTab('lessons');tap('.mission button[data-id]')");r=await go();ok('the Today song has a main button back to Today',r.b.some(x=>/^today/.test(x)));await ev("tap('[data-coach=today]')");ok('which shows the Today card',await ev("/Today: about/.test($('lessonBox').innerText)"));
}};
