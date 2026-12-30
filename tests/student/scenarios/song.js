module.exports={progress:require('./_ready')({level:0}),limit:80,run:async({ev,shot,log})=>{await ev('enableMic()');
  await ev("pickSong('s-world','chords');$('tempo').value=150;tap('#startBtn');1");const p=ev("playRun({jit:.03,gap:.3})");await new Promise(r=>setTimeout(r,7000));await shot('during');log('no capo',await p);
  const c=await ev("(async()=>{pickSong('s-world','chords');$('capoSel').value='2';$('capoSel').onchange();vg.detune=[200,200,200,200,200,200];$('tempo').value=150;tap('#startBtn');await zz(50);return await playRun({jit:.03,gap:.3});})()");log('capo 2, set in the app',c);
  const c2=await ev("(async()=>{$('capoSel').value='0';$('capoSel').onchange();$('tempo').value=150;tap('#startBtn');await zz(9000);return 1})()");
}};
