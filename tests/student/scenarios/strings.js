/* Check each string, hands never leave the guitar: each string is played badly once, then well */
module.exports={limit:85,progress:require('./_ready')({}),run:async({ev,shot,log})=>{await ev('enableMic()');
  await ev("showTab('lessons');openLesson('c-Em');lp.step=3;renderPlayer();1");await ev('zz(1500)');await ev("tap('[data-lp=strings]')");const c0=await ev('vg.clicks');
  const seen={};for(let n=0;n<16;n++){
    await ev("waitFor(()=>!pk.on||pk.state!=='between',4000)");await ev('zz(1300)');
    const s=await ev("pk.on?6-pk.queue[pk.idx].num:-1");if(s<0)break;const bad=!seen[s]&&(s===1||s===4);seen[s]=1;
    log('string '+(6-s)+(bad?' (deadened)':''),await ev(`(async()=>{const n=JSON.stringify(pk.rows)+pk.idx,f=pk.queue[pk.idx].fret;vg.damp(ctx.currentTime);vg.pluck(${s},f,ctx.currentTime+.1,.7,'${bad?'mute':''}');await waitFor(()=>JSON.stringify(pk.rows)+pk.idx!==n,3200);const r=pk.rows.find(r=>r.num===${6-s});return r?(r.ok?'OK ':'NO ')+r.msg.slice(0,70):'none';})()`));}
  log('end',await ev("chkMsgs.Em+' clicks '+(vg.clicks-"+c0+")"));
}};
