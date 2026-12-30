module.exports={progress:require('./_ready')({course:{welcome:1,'c-Em':1,'c-Am':1,'c-E':1}}),limit:88,run:async({ev,shot,log})=>{
  await ev('enableMic()');await ev("showTab('lessons');openLesson('chg-Em-Am');lp.step=1;renderPlayer();");
  const r=await ev("(async()=>{tap('#mcBtn');await zz(3300);let i=0,real=0;const S=['Em','Am'];let t=ctx.currentTime+0.1;while(mc.on){if(t-ctx.currentTime<0.4){const miss=vg.rnd()<0.1;vg.damp(t);vg.strum(miss?'x00000':S[i%2],t+0.03+Math.abs(vg.g())*0.05,{});if(!miss)real++;i++;t+=1.9+vg.rnd()*0.6;}await zz(40);if(i===8)window.mid=$('mcN').textContent+' '+$('mcNext').textContent;}return {played:i,clean:real,counted:mc.n,mid,msg:$('mcMsg').innerText};})()");log(r);await shot('minute');
}};
