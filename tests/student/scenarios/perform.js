module.exports={progress:require('./_ready')({level:0}),limit:88,run:async({ev,shot,log})=>{await ev('enableMic()');
  await ev("showTab('lessons');openLesson('party');");await ev("tap('[data-perform=s-sailor]')");await shot('ready');log('chords hidden before start: '+await ev("document.body.classList.contains('perf')&&['scoreWrap','liveDiag'].every(i=>getComputedStyle($(i)).display==='none')"));
  const r=await ev("(async()=>{await zz(200);$('tempo').value=150;tap('#startBtn');return await playRun({jit:.03,gap:.4,bad:.12,pat:'D-DU-UDU'});})()");await shot('end');log('perform',r);log(await ev("$('runMsg').innerText+' || '+JSON.stringify(store.get().perf)"));
  await ev("tap('[data-coach=party]')");log(await ev("$('lessonBox').innerText.slice(0,300)"));await shot('party');
}};
