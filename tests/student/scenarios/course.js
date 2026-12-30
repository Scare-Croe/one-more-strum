module.exports={progress:Object.assign(require('./_ready')(),{course:{},basics:{strings:true,frets:true,tune:true,notes:true,quiz:true}}),limit:85,run:async({ev,shot,log})=>{
  await ev("showTab('lessons')");await shot('0lessons');
  await ev("tapText(/Start Lesson 0/)").catch(()=>ev("openLesson('welcome')"));
  let n=0,last='',seen=[];
  for(;n<420;n++){
    const s=await ev("(()=>{if(!lp.on)return {off:1,txt:$('lessonBox').innerText.slice(0,200)};const L=curLesson();return {id:L.id,step:lp.step,of:lessonSteps(L).length,kind:lessonSteps(L)[lp.step],txt:$('lessonBox').innerText,bad:/undefined|NaN|\\[object/.test($('lessonBox').innerHTML),wide:document.documentElement.scrollWidth>innerWidth+2};})()");
    if(s.off){const k=await ev("(()=>{const x=nextStepFor(store.get(),courseFor('guitar'),courseGroups('guitar'));return x.kind+' '+x.label+' | '+x.why;})()");log('back at the list:',k);if(/^play|party/.test(k)||k===last)break;last=k;await ev("goNextStep()");continue;}
    const key=s.id+'/'+s.kind;if(!seen.includes(key)){seen.push(key);if(s.bad||s.wide)log('BAD TEXT/WIDE',key,s.bad,s.wide);if(/minute|about|talk|list/.test(s.kind)||/^g-camp/.test(s.id)||/^t-/.test(s.id))await shot(key.replace('/','_'));}
    if(s.id==='party'){log('party page:',s.txt.slice(0,900));break;}
    const did=await ev("(()=>{const L=curLesson(),k=lessonSteps(L)[lp.step];if(k==='quiz'){if(lp.quiz&&lp.qi<lp.quiz.length){if(lp.ans==null){tap('[data-lp=ans][data-i=\"'+lp.quiz[lp.qi].answer+'\"]');return 'ans';}tap('[data-lp=qnext]');return 'qnext';}}const f=document.querySelector('#lessonBox [data-lp=next]')||document.querySelector('#lessonBox [data-lp=finish]');if(!f)return null;tap(f);return f.textContent;})()");
    if(!did){log('DEAD END at',key,s.txt.slice(0,300));break;}
  }
  if(seen.length<150)throw new Error('the walk stopped early after '+seen.length+' screens');
  log('screens',seen.length,'clicks',n);log(seen.join(' '));
}};
