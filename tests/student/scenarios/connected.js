// do the parts of the app know about each other? One player a week in, with a song from a music file half learned
const day=n=>new Date(Date.now()-n*864e5).toISOString().slice(0,10),ID='u1766600000000';
const song={id:ID,title:'Our Song',key:'C',ts:'4/4',bpm:90,notes:'',chords:Array(10).fill('G:4 D:4 Em:4 C:4').join(' '),times:[...Array(40)].map((_,i)=>1+i*2.667),fromRec:true};
const B=require('./_ready')({level:1,custom:[song],ls:{[ID]:{done:{'c:G':true},day:day(1)}},capo:{[ID]:2},mastery:{Em:{ok:7,fail:1,days:[day(9),day(6)],last:day(5)}},setlist:[ID]});
for(const k of ['c-Em','c-Am','c-E'])B.course[k]=day(6);
module.exports={progress:B,limit:60,run:async({ev,shot,log})=>{
 const bad=[],ok=async(what,js)=>{const r=await ev(js);if(r!==true){bad.push(what);log('FAIL '+what+' '+JSON.stringify(r));}else log('ok   '+what);};
 const click=async s=>{await ev("document.querySelector('"+s+"').click()");await ev("zz(400)");};
 const home=()=>ev("lsLeave();lp.on=false;showTab('lessons')");
 await ok('the app opens on Lessons',"curTab==='lessons'");
 await ok('Today carries on with the song',"/Our Song[\\s\\S]*Step 3 of 6/.test($('lessonBox').innerText)");
 await click('#lessonBox [data-id="'+ID+'"]');await ok('Carry on opens the next step of the song',"lq.id==='"+ID+"'&&!$('lsBar').hidden");await shot('carry');
 await home();await ev("song=null;userNav=true;showTab('play');userNav=false");await ok('an empty Play along offers the song',"!!document.querySelector('#score [data-lsgo]')");await shot('play');
 for(const [s,want] of [['G','c-G'],['Em','rev-Em'],['B7','rev-B7']]){await ev("lp.on=false;showTab('chords')");await click('[data-lib='+s+']');await ok('the library opens '+s,"curTab==='lessons'&&lp.id==='"+want+"'");}
 await ok('a new chord outside the course is taught first',"lessonSteps(curLesson())[0]==='meet'");await shot('b7');
 await ev("openLesson('c-Em');lp.step=1;renderPlayer()");await ev("zz(900)");await ok('fingers land one at a time',"(()=>{const o=[...document.querySelectorAll('.bigDiag circle')].map(c=>c.style.opacity);return o.includes('1')&&o.includes('0');})()");
 await ev("showTab('lessons');openLesson('party')");await ok('the song is on the party list',"!!document.querySelector('[data-perform=\""+ID+"\"]')");
 await click('[data-perform="'+ID+'"]');await ok('performing hides the chords and the band',"perf.on&&!$('realOn').checked&&['scoreWrap','liveDiag'].every(i=>getComputedStyle($(i)).display==='none')");await shot('perform');
 await ev("pickSong('s-lou','chords')");await ok('and both come back afterwards',"!perf.on&&$('realOn').checked&&!document.body.classList.contains('perf')");
 await ev("window.__see=()=>[...document.querySelectorAll('#liveDiag [data-sym]')].map(x=>x.dataset.sym).join()+' '+$('scoreWrap').scrollTop;pickSong('s-saints','chords');window.__a=__see();startGame();run.vt=run.items.find(n=>n.k===9).start+.1");await ev("zz(500)");
 await ok('the pictures move with the song',"viewMoved&&__see()!==__a");await ev("$('stopBtn').click()");await ok('Stop takes the pictures and the music back to the first chord',"__see()===__a");
 await ev("startGame();run.vt=run.items.find(n=>n.k===9).start+.1");await ev("zz(400)");await ev("$('startBtn').onclick()");await ok('so does starting again',"__see()===__a&&run.items[0].k===0");
 await ev("run.vt=run.items.find(n=>n.k===9).start+.1");await ev("zz(400)");await ev("finish()");await ev("zz(200)");await ev("document.querySelector('[data-speed=\"0.5\"]').click()");await ok('and changing the speed after the end',"__see()===__a");
 await ev("$('loopA').value='7';$('loopB').value='10';startGame()");await ok('a loop shows its own first chord',"document.querySelector('#liveDiag [data-sym]').dataset.sym===run.items[0].sym");await ev("$('stopBtn').click();$('loopA').value='0';$('loopB').value='0'");
 await ev("(()=>{const d=store.get();d.level=3;$('lvlSel').value='3';store.set(d);lsStart('"+ID+"');lsFull;const r=store.get();r.ls['"+ID+"'].full=true;store.set(r);lsGo(lsPlan().find(x=>x.k==='part'));const p=$('lsPart');p.value='1';p.onchange();})()");await ev("zz(300)");
 await ok('one part of a song: the lane and the pictures start on that part',"(()=>{const a=adapted(song),f=viewFirst(),v=laneView.items;return f>0&&v[0].sym===a[f].sym&&document.querySelector('#liveDiag [data-sym]').dataset.sym===a[f].sym;})()");
 await ok('and so does playing it',"(()=>{const r=buildRun();return r.items[0].k===viewFirst()&&r.items.every(n=>adapted(song)[n.k].sym===n.sym);})()");await shot('part');await ev("lsLeave()");
 await ev("showTab('path')");await ok('the curriculum shows what was heard',"/The app heard you do this/.test($('pathBox').innerText)");await shot('path');
 log(bad.length?'CONNECTED FAILED: '+bad.join('; '):'CONNECTED PASSED');
}};
