const go=(id,late,wrong)=>`(async()=>{openLesson('${id}');lp.step=1;renderPlayer();await zz(150);tap('#stStart');await zz(60);const n=st.n;for(const e of st.expected){const b=Math.floor(e.slot/n),k=e.slot%n,t=e.t+vg.g()*0.02,sh=SHAPES.guitar[st.seq[b]],fg='PIMA'.indexOf(e.dir);if(${late}&&k<2&&b)continue;const sym=(${JSON.stringify(wrong)}).includes(b)?'x00000':st.seq[b];
 if(fg>=0||e.dir==='B'){const first=[...sh].findIndex(c=>c!=='x'),s=e.dir==='B'||fg===0?first:[0,3,4,5][fg];vg.pluck(s,+sh[s]||0,t,.7);}else vg.strum(sym,t,{up:e.dir==='U'});}
 await waitFor(()=>!st.on,60000);return {msg:$('stMsg').textContent,ok:lp.tryOk};})()`;
module.exports={progress:require('./_ready')(),limit:89,run:async({ev,shot,log})=>{await ev('enableMic()');await ev("showTab('lessons')");
  log('good camp',await ev(go('g-camp',false,[])));await shot('camp');}};
