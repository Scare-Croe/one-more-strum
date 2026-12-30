/* A human who follows the lessons strictly: always the main button, never a shortcut. human(from,to) = which lesson groups (0 = Lesson 2) */
const fs=require('fs'),path=require('path');
module.exports=(from,to,o={})=>({progress:require('./scenarios/_ready')({level:0}),limit:o.limit||900,run:async({ev,shot,log})=>{
  await ev(fs.readFileSync(path.join(__dirname,'human-page.js'),'utf8')+';1');await ev('enableMic()');await ev('H.setDay(0)');
  const flush=async()=>{for(const l of await ev('H.log.splice(0)'))log(l);};
  /* everything before this part of the course is done, by somebody who found it so-so */
  await ev(`(()=>{const G=courseGroups('guitar'),d=store.get();d.course=d.course||{};d.mastery=d.mastery||{};d.changes=d.changes||{};d.plays={};for(let i=0;i<${from};i++)for(const u of G[i].units){d.course[u.id]='2026-12-20';if(u.type==='chord'){d.mastery[u.sym]={ok:4,fail:3,days:['2026-12-20'],last:'2026-12-20'};const f=H.f(u.sym);for(const k in f)f[k]*=.2;}if(u.type==='change'){H.g(u.a,u.b);H.gap[[u.a,u.b].sort().join('-')]=1.5;d.changes[changeKey(u.a,u.b)]={best:18,last:18,tries:3,day:'2026-12-20'};}}if(${from}>1)H.late=.05;if(${from}>0)d.plays['2026-12-28']=2;store.set(d);showTab('lessons');})()`);
  const left=()=>ev(`(()=>{const c=store.get().course||{};return courseGroups('guitar').slice(${from},${to}+1).flatMap(g=>g.units).filter(u=>!c[u.id]).map(u=>u.id);})()`);
  let guard=0,last='',same=0,left0=(await left()).length;
  const drive=async()=>{      // one lesson from wherever it stands until it closes
    for(;guard++<900;){
      const s=await ev("(()=>{if(!lp.on)return null;const L=curLesson();return {id:L.id,type:L.type,sym:L.sym,a:L.a,b:L.b,rev:!!L.review,k:lessonSteps(L)[lp.step],ok:lp.tryOk,played:lp.played,n:lp.step,more:chk.auto&&(lp.tryN||0)>0&&(lp.tryN||0)<3&&!H.moreDone};})()");
      if(!s||s.k==='list')return s;
      const key=s.id+s.n;if(key!==last){same=0;last=key;if(s.n===0)log('■ '+s.id);await ev('H.moreDone=false');}else same++;
      if(s.k==='quiz'){await ev("(()=>{if(lp.quiz&&lp.qi<lp.quiz.length){if(lp.ans==null){const q=lp.quiz[lp.qi],r=vg.rnd()<.8;tap('[data-lp=ans][data-i=\"'+(r?q.answer:(q.answer+1)%q.options.length)+'\"]');if(!r)H.say('   quiz wrong: '+q.q.replace(/<[^>]+>/g,'').slice(0,80)+' | '+q.why.replace(/<[^>]+>/g,'').slice(0,120));}else tap('[data-lp=qnext]');}else tap(H.primary('#lessonBox'));})()");continue;}
      if(s.k==='try'&&s.sym&&s.ok&&s.more){await ev(`H.doMore('${s.sym}')`);await flush();continue;}
      if(s.k==='try'&&s.sym&&!s.ok&&same<2){await ev(`H.doTry('${s.sym}')`);await flush();if(!same)await shot('try_'+s.id);if(!(await ev('lp.tryOk')))await ev("tap('#lessonBox [data-lp=next]')");continue;}
      if(s.k==='minute'&&!s.ok&&same<5){await ev(`H.doMinute('${s.a}','${s.b}')`);await flush();if(!same)await shot('minute_'+s.id);continue;}
      if(s.k==='try'&&/strum|groove/.test(s.type)&&!s.ok&&same<6){
        const b=await ev(`(async()=>{const L=curLesson();await H.doStrum(L);if(lp.tryOk)return 'pass';const s=document.querySelector('#stAgain');if(s&&vis(s)){return 'offer';}const m=$('stMsg').textContent;if(+$('stBpm').value!==H.hist[H.hist.length-1].bpm)return 'the app set it to '+$('stBpm').value+' BPM';if(/slow/i.test(m)){const e=$('stBpm');e.value=Math.max(40,Math.round(+e.value*.8));e.dispatchEvent(new Event('input',{bubbles:true}));return 'I moved the slider to '+e.value;}return '';})()`);await flush();if(b)log('   '+b);if(!same)await shot('strum_'+s.id);continue;}
      const btn=await ev("(()=>{const b=H.primary('#lessonBox .card')||document.querySelector('#lessonBox [data-lp=next]')||document.querySelector('#lessonBox [data-lp=finish]');if(!b)return null;const r=[b.dataset.lp,b.textContent];if(r[0]!=='next')H.say('  → '+r[1]);tap(b);return r;})()");await flush();
      if(!btn){log('DEAD END',s);return s;}
      if(btn[0]==='drill'||btn[0]==='drillslow'){      // the play-along screen: play, then do what its main button says until it leads back
        for(let i=0;i<6;i++){await ev('H.doRun()');await flush();if(!i)await shot('play_'+s.id);
          const nx=await ev("(()=>{const b=H.primary('#runMsg');if(!b)return null;H.say('  → '+b.textContent);const k=b.dataset.coach;if(k==='lesson'){tap(b);return k;}tap(b);stopGame();return k;})()");await flush();if(nx==='lesson'||!nx){if(!nx){log('  no main button after the run');await ev("showTab('lessons')");}break;}}
      }
    }};
  while(guard<900){
    await ev("if(lp.on){lp.on=false;}showTab('lessons')");
    if(await ev('H.day')>0&&!o.noToday){                       // a new day: the Today card first, as it says
      const parts=await ev("[...document.querySelectorAll('#lessonBox [data-review],#lessonBox [data-minute],#lessonBox .mission button[data-id]')].slice(0,3).map(b=>b.closest('.mission')?b.closest('.mission').innerText.replace(/\\s*\\n+\\s*/g,' '):b.textContent)");log('TODAY',parts);await shot('today'+await ev('H.day'));
      for(let i=0;i<Math.min(3,parts.length);i++){const k=await ev(`(()=>{showTab('lessons');const m=[...document.querySelectorAll('#lessonBox .mission')].filter(x=>x.querySelector('[data-review],[data-minute],button[data-id]'))[${i}];const b=m&&m.querySelector('button');if(!b)return null;tap(b);return lp.on?'lesson':'song';})()`);
        if(k==='lesson')await drive();else if(k){}else if(k){await ev('H.doRun()');await flush();if(!(await ev("(()=>{const b=H.primary('#runMsg');if(b)tap(b);return !!b;})()")))log('  no main button after the Today song');}}
    }
    const L=await left();if(!L.length)break;
    await ev("showTab('lessons')");log('NEXT STEP:',await ev("document.querySelector('.nextStep h2').textContent+' | '+document.querySelector('.nsWhy').textContent"));
    const g0=await ev("(()=>{const c=store.get().course;return courseGroups('guitar').filter(g=>g.units.every(u=>c[u.id])).length;})()");
    await ev("tap('[data-nextstep]')");await drive();await flush();
    const g1=await ev("(()=>{const c=store.get().course;return courseGroups('guitar').filter(g=>g.units.every(u=>c[u.id])).length;})()");
    if(g1>g0||o.short){await ev('H.setDay(H.day+1)');log('=== next day ('+await ev('H.day')+')');if(await ev('H.day')>8)break;}
  }
  await flush();log('left undone:',await left());log('my hands now:',await ev('H.table()'));
  const S=await ev("(()=>{const t=H.hist.filter(x=>x.k==='try'&&!x.ok&&x.made.length),r=H.hist.filter(x=>x.k==='run');return {triesWithMistake:t.length,toldTheRealFault:t.filter(x=>x.told).length,blamedAGoodStrum:H.hist.filter(x=>x.k==='try'&&!x.ok&&!x.made.length).length,yesToABadOne:H.hist.filter(x=>x.k==='try'&&x.ok&&x.made.length).length,runs:r.length,runsUnder40:r.filter(x=>x.acc<.4).map(x=>x.sym+' '+Math.round(x.acc*100)),runsUnder70:r.filter(x=>x.acc<.7).length,minutes:H.hist.filter(x=>x.k==='minute').map(x=>x.sym+' '+x.n)};})()");log('SUMMARY',S);
}});
