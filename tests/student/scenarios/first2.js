/* pass 2: the real first evening, with sound: basics, tuner, first chord, first song */
const {basics}={};module.exports={limit:89,progress:Object.assign(require('./_ready')(),{micDefault:undefined,basics:{},course:{welcome:'x'},lefty:false}),run:async({ev,shot,log})=>{
  await ev("showTab('lessons');goNextStep()");
  log('strings',await ev("(async()=>{for(const b of document.querySelectorAll('#sRows button'))tap(b);await zz(150);return $('bNav').innerText;})()"));
  await ev("tapText(/^Next/)");log('frets',await ev("(async()=>{const c=[...document.querySelectorAll('#fbMain .cell')];for(let i=0;i<8;i++){c[i*7+1].dispatchEvent(new MouseEvent('click',{bubbles:true}));}await zz(150);return $('bNav').innerText;})()"));
  await ev("tapText(/^Next/)");await ev("vg.detune=[-14,20,-10,5,-25,12];tap('#gtOpen')");await new Promise(r=>setTimeout(r,900));log('mic question:',await ev("$('dlgT').textContent+' open='+!$('dlg').hidden"));await shot('mic');await ev("tapText(/Yes, turn it on/)");
  log('tuned',await ev("(async()=>{const t=performance.now();while(performance.now()-t<45000){if(gt.on){const k=tuneOrder('guitar')[gt.idx],s=5-k;vg.pluck(s,0,ctx.currentTime+.02,.8);await zz(1300);if(gt.on&&tuneOrder('guitar')[gt.idx]===k)vg.detune[s]*=.2;}else if(sc.on){await zz(900);vg.damp(ctx.currentTime);await zz(150);vg.strum('000000',ctx.currentTime+.05);await waitFor(()=>!sc.on,6000);if(/great/i.test($('scMsg').textContent))break;}else await zz(120);}return Math.round((performance.now()-t)/1000)+'s '+$('scMsg').textContent+' | button: '+($('scBackBtn')||{}).textContent;})()"));await shot('tuned');
  await ev("tap('#scBackBtn')");log('back in lesson 1 at',await ev("document.querySelector('#bChecks .cur').textContent+' | '+$('bNav').innerText"));
  log('first notes',await ev("(async()=>{await zz(600);while(fn.i<5){const T=FIRST_NOTES[fn.i],i0=fn.i;vg.damp(ctx.currentTime);await zz(250);vg.pluck(5-T.s,T.f,ctx.currentTime+.03,.6);await waitFor(()=>fn.i!==i0,3500);}await zz(200);return basicsDone().notes;})()"));
  await ev("tapText(/^Next/);tapText(/^Next/);tapText(/^Next/)");
  log('quiz',await ev("(async()=>{for(let i=0;i<14&&!basicsDone().quiz;i++){const q=bState.quiz.q;tap('#qChoices [data-choice=\"'+q.answer+'\"]');await zz(1000);}return $('bNav').innerText+' | '+$('bChecks').innerText.replace(/\\n+/g,' / ').slice(0,300);})()"));await shot('L1done');
}};
