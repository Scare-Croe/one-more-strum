/* first notes: a beginner who gets each one wrong first. Nothing is clicked once the listening starts. */
module.exports={limit:88,progress:require('./_ready')({course:{welcome:'x'},basics:{strings:1,frets:1,tune:1}}),run:async({ev,shot,log})=>{
  await ev("showTab('lessons');goNextStep()");await shot('a');log('next step lands on',await ev("document.querySelector('#bChecks .cur').textContent+' | '+$('fnMsg').textContent"));
  await ev('enableMic()');await ev('zz(900)');await shot('b');const c0=await ev('vg.clicks||0');
  const p=async(label,s,f,kind)=>log(label,await ev(`(async()=>{const m0=$('fnMsg')&&$('fnMsg').textContent,i0=fn.i;${process.env.RING?'':'vg.damp(ctx.currentTime);await zz(500);'}vg.pluck(${5}-${s},${f},ctx.currentTime+.05,.7,'${kind||''}');await waitFor(()=>fn.i!==i0||!$('fnMsg')||$('fnMsg').textContent!==m0,3500);await zz(fn.cls==='great'?1500:500);return fn.i+' '+(($('fnMsg')||{}).textContent||'end');})()`));
  await p('open ok',0,0);await p('forgot to press',0,0);await p('one fret low',0,1);await p('thud',0,2,'mute');await p('ok',0,2);
  await p('wrong string',1,3);await shot('c');await p('ok',0,3);await p('string 4 open',3,0);await p('string 2 open (octave)',1,0);await p('ok',4,2);await p('one too high',3,3);await p('ok',3,2);
  await ev('zz(600)');await shot('d');log('done?',await ev("basicsDone().notes+' clicks since: '+((vg.clicks||0)-"+c0+")+' '+$('bNav').innerText"));
  await ev("tapText(/^Next/)");await shot('e');await ev("tapText(/^Next/);tapText(/^Next/)");await shot('f');
  // nobody without a microphone gets stuck
  log('leave with tune open',await ev("(()=>{const d=store.get();delete d.basics.tune;d.basics.quiz=true;store.set(d);renderBNav();const t=$('bNav').innerText;tapText(/Go on to Lesson 2/);return t+' => '+curLesson().id;})()"));
  log('next step after one chord',await ev("(()=>{const d=store.get();d.course['c-Em']='x';store.set(d);const n=nextStepFor(d,courseFor('guitar'),courseGroups('guitar'));return n.label+' / '+n.why;})()"));
}};
