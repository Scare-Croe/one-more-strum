/* make a chord drill by tapping pictures, hear it, play it, change it, find it again after a reload */
const P=()=>require('./_ready')({course:{welcome:1,'c-Em':1,'c-Am':1,'c-E':1,'c-A':1},changes:{'Am|Em':{best:14,tries:2}},level:0});
module.exports={limit:85,progress:P(),run:async({ev,shot,log,go,guitar})=>{const ok=(c,m)=>{log((c?'ok ':'FAIL ')+m);if(!c)throw new Error(m);};
  await ev("showTab('catalog')");await shot('0');await ev("tap('#dmOpen')");await shot('1');
  log('ideas',await ev("[...document.querySelectorAll('.dmIdea')].map(b=>b.innerText.replace(/\\n/g,': '))"));
  await ev("(async()=>{for(const s of ['Em','Am','E','A']){tap('.dmAdd[data-sym='+s+']');await zz(120);}tap('[data-dm=len][data-i=\"1\"]');tap('[data-dm=len][data-i=\"2\"]');tap('[data-dm=len][data-i=\"2\"]');tap('[data-dm=left][data-i=\"3\"]');tap('[data-dm=bpm][data-v=\"90\"]');tap('[data-dm=times][data-v=\"1\"]');})()");
  log('text',await ev("$('dmSeqWrap').querySelector('.dmSet+p').innerText"));await ev("tap('#dmHear')");await ev('zz(900)');ok(await ev("!!document.querySelector('.dmT.now')&&/Stop/.test($('dmHear').textContent)"),'plays and lights the chord');await shot('2');await ev("tap('#dmHear')");
  await ev("tap('[data-dm=play]');zz(300)");await shot('3');
  const s=await ev("({tab:curTab,id:song.id,title:song.title,chords:song.chords,play:adapted(song).map(c=>c.sym+':'+c.beats).join(' '),tempo:$('tempo').value,note:$('adaptNote').textContent})");log(s);
  ok(s.tab==='play'&&s.chords==='Em:4 Am:8 A:4 E:4'&&s.play===s.chords&&s.tempo==='90','plays exactly what was made, at the speed chosen');
  await ev('enableMic()');log('played',await ev("(async()=>{tap('#startBtn');return await playRun({jit:.03,gap:.1});})()"));
  await ev("tap('#editSongBtn');zz(200)");await shot('4');ok(await ev("dm.open&&dm.items.length===4&&dm.id===song.id"),'Edit opens the maker');
  await ev("tap('[data-dm=del][data-i=\"3\"]');tap('[data-dm=bpb][data-v=\"3\"]');$('dmName').value='My waltz';$('dmName').oninput();tap('[data-dm=play]');zz(300)");
  ok(await ev("song.chords==='Em:3 Am:6 A:3'&&song.title==='My waltz'&&song.ts==='3/4'&&store.get().custom.length===1"),'changed in place, no copy');
  await ev('zz(900)');await go('/app?p=st');await guitar();await ev("showTab('catalog');tapText(/^Mine/)");await shot('5');
  ok(await ev("SONGS.filter(s=>s.custom).length===1&&SONGS.find(s=>s.custom).asMade&&/My waltz/.test($('songList').innerText)&&!/simplified/.test($('songList').innerText)"),'still there after a reload');
  await ev("tap('#dmOpen');tapText(/Surprise/);tap('[data-dm=play]')");ok(await ev("curTab==='play'&&adapted(song).length>3"),'surprise plays');
  await ev("showTab('catalog');$('sheetBox').open=true;$('shText').value='Am G F E';tap('#shMake')");ok(await ev("curTab==='play'&&/Am/.test(song.chords)"),'chord sheet opens straight away');
}};
