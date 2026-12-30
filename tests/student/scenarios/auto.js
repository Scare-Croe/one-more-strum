/* hands on the guitar: no clicks between tries */
module.exports={progress:require('./_ready')(),limit:80,run:async({ev,shot,log})=>{await ev('enableMic()');
  await ev("showTab('lessons');openLesson('c-Em');lp.step=3;renderPlayer();1");
  const r=await ev("(async()=>{const out=[];await zz(1500);out.push('waiting: '+chkMsgs.Em);const c0=vg.clicks||0;vg.strum('Em',ctx.currentTime+.05,{mute:[1]});await zz(3300);out.push('dead A string: '+chkMsgs.Em.slice(0,150));await zz(900);vg.damp(ctx.currentTime);vg.strum('Am',ctx.currentTime+.05,{});await zz(7600);out.push('wrong chord: '+chkMsgs.Em.slice(0,170));await zz(1800);vg.damp(ctx.currentTime);await zz(200);vg.strum('Em',ctx.currentTime+.05,{});await zz(3300);out.push('good: '+chkMsgs.Em.slice(0,120)+' ok='+lp.tryOk);out.push('clicks '+((vg.clicks||0)-c0));return out;})()");r.forEach(x=>log(x));await shot('auto');
}};
