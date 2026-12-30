/* Curriculum checks, per level. Run: node curriculum-test.js <path to playalong.html> */
const fs=require('fs'),path=require('path');
const file=process.argv[2]||'playalong.html';
const h=fs.readFileSync(path.isAbsolute(file)?file:path.join(__dirname,'..',file),'utf8');
const code=h.split('/* ===CORE-START===')[1].split('/* ===CORE-END===')[0].replace(/^[^\n]*\n/,'');
eval(code+';Object.assign(globalThis,{CURRICULUM,CURR_EXTRA_SHAPES,CURR_BAD_WORDS,currProgress,currFocus,currNextStep,currSet,currBlank,tempoLadder,currChordShape,SONGS,COURSE_SONGS,SHAPES,LEVELS,CHORD_FINGERS,prepSong})');
let bad=0;const fail=m=>{bad++;console.log('FAIL',m);};const ok=(c,m)=>{if(!c)fail(m);};
const allSongs=SONGS.concat(COURSE_SONGS);
const textOf=o=>typeof o==='string'?o:Array.isArray(o)?o.map(textOf).join(' '):o&&typeof o==='object'?Object.values(o).map(textOf).join(' '):'';

ok(CURRICULUM.length===5,'five levels');
const ids=new Set();
const NEEDS=['id','name','weeks','summary','learn','theory','chords','songIdeas','steps','criteria'];
CURRICULUM.forEach((L,i)=>{
  const before=bad,tag='Level '+i+' ('+L.name+')';
  ok(L.id===i,tag+': id matches position');
  for(const k of NEEDS)ok(L[k]!=null&&L[k].length!==0,tag+': has '+k);
  ok(L.appLevel>=0&&L.appLevel<LEVELS.length,tag+': appLevel maps to a real app level');
  ok(L.learn.length>=4,tag+': states what to learn (>=4 items)');
  ok(L.steps.length>=5,tag+': guided steps (>=5)');
  ok(L.criteria.length>=4,tag+': proficiency criteria (>=4)');
  for(const s of L.steps){
    ok(!ids.has(s.id),tag+': duplicate id '+s.id);ids.add(s.id);
    ok(s.title&&s.explain&&s.practice&&s.ifStuck,tag+' '+s.id+': needs title, explain, practice, ifStuck');
    ok(s.explain.length>=60&&s.practice.length>=25,tag+' '+s.id+': explanation too thin');
    ok(s.minutes>=3&&s.minutes<=30,tag+' '+s.id+': minutes in range');
    if(s.song){
      const song=allSongs.find(x=>x.id===s.song.id);ok(!!song,tag+' '+s.id+': song '+s.song.id+' exists');
      if(song){const p=prepSong(song);ok(s.song.mode==='melody'?p.hasMelody:p.chords.length>0,tag+' '+s.id+': song '+s.song.id+' supports mode '+s.song.mode);}
    }
    ok(!s.tab||['tuner','chords','catalog','play'].includes(s.tab),tag+' '+s.id+': tab target is real');
    for(const c of s.chords||[])ok(L.chords.includes(c),tag+' '+s.id+': chord '+c+' is listed for the level');
  }
  for(const k of L.criteria){
    ok(!ids.has(k.id),tag+': duplicate id '+k.id);ids.add(k.id);
    ok(k.text&&k.check&&k.easier&&k.stuck,tag+' '+k.id+': needs text, check, easier version and stuck tip');
    if(k.bpm!=null)ok(k.bpm>=40&&k.bpm<=120,tag+' '+k.id+': bpm in range');
  }
  for(const c of L.chords)ok(typeof currChordShape(c)==='string'&&/^[x0-9]{6}$/.test(currChordShape(c)),tag+': chord '+c+' has a valid 6-string shape');
  for(const c of L.chords)if(!SHAPES.guitar[c])ok(!!CURR_EXTRA_SHAPES[c],tag+': '+c+' needs an extra shape');
  ok(!CURR_BAD_WORDS.test(textOf(L)),tag+': warm wording only (found '+(CURR_BAD_WORDS.exec(textOf(L))||[''])[0]+')');
  console.log(tag+': '+L.steps.length+' steps, '+L.criteria.length+' checks, '+L.chords.length+' chords, '+(bad===before?'OK':'PROBLEMS'));
});

ok(['Em','A','D'].every(c=>CURRICULUM[0].chords.includes(c)),'L0 teaches Em, A, D');
ok(['A','D','E','Em','Am','C','G','Dm'].every(c=>CURRICULUM[1].chords.includes(c)),'L1 teaches all 8 essential chords');
ok(CURRICULUM[1].criteria.some(k=>k.bpm===60)&&CURRICULUM[1].criteria.some(k=>k.bpm===70),'L1 uses 60 and 70 BPM goals');
ok(CURRICULUM[2].chords.some(c=>/^[ADE]7$/.test(c))&&CURRICULUM[2].chords.some(c=>/sus/.test(c))&&CURRICULUM[2].chords.includes('A5'),'L2 has 7ths, sus chords and power chords');
ok(!CURRICULUM[2].chords.includes('Bm'),'L2 has no barre chords (JustinGuitar Grade 2)');
ok(['F','B','Bm'].every(c=>CURRICULUM[3].chords.includes(c)),'L3 has barre chords');
ok(CURRICULUM[3].criteria.some(k=>k.bpm===80),'L3 barre change at 80 BPM');
ok(CURRICULUM[4].chords.includes('Cmaj7')&&CURRICULUM[4].chords.includes('Am7'),'L4 has maj7 and min7 chords');
ok(currChordShape('F')==='133211'&&currChordShape('Fsimple')==='xx3211','F shapes');
ok(currChordShape('A5')==='x022xx'&&currChordShape('E5')==='022xxx'&&currChordShape('D5')==='xx023x','power chord shapes');
{const open6=40,open5=45,nm=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
 const n=(o,f)=>nm[(o+f)%12];
 ok(n(open6,3)==='G'&&n(open6,5)==='A'&&n(open6,7)==='B'&&n(open6,8)==='C'&&n(open6,10)==='D'&&n(open6,12)==='E','6th string note names');
 ok(n(open5,2)==='B'&&n(open5,3)==='C'&&n(open5,5)==='D'&&n(open5,7)==='E'&&n(open5,8)==='F'&&n(open5,10)==='G','5th string note names');
 ok(/6th string is E \(fret 0\), F \(1\), G \(3\), A \(5\), B \(7\), C \(8\), D \(10\), E \(12\)/.test(textOf(CURRICULUM[3])),'L3 text lists the 6th string notes as tested');}

{
  let d={};let p=currProgress(d);
  ok(p.length===5&&p.every(x=>!x.passed&&!x.started),'new player: nothing started');
  ok(currFocus(d)===0,'new player is pointed at level 0');
  ok(currNextStep(d,0).id===CURRICULUM[0].steps[0].id,'first step is suggested first');
  d=currSet(d,'crit',CURRICULUM[3].criteria[0].id,true);d=currSet(d,'step',CURRICULUM[3].steps[0].id,true);
  p=currProgress(d);ok(p[3].started&&p[3].critDone===1&&p[3].stepsDone===1,'ticks in a later level work (nothing locked)');
  ok(currFocus(d)===0,'focus stays on the first unfinished level');
  for(const k of CURRICULUM[0].criteria)d=currSet(d,'crit',k.id,true);
  p=currProgress(d);ok(p[0].ready&&p[0].passed,'all checks ticked means ready');ok(currFocus(d)===1,'focus advances to level 1');
  const un=currSet(d,'crit',CURRICULUM[0].criteria[0].id,false);ok(!currProgress(un)[0].ready,'unticking works');
  ok(currProgress(d)[0].ready,'currSet does not mutate its input');
  d=currSet(d,'moved',1,true);p=currProgress(d);ok(p[1].passed&&!p[1].ready,'moving on early is allowed and recorded separately');ok(currFocus(d)===2,'focus skips a level you moved on from');
  for(let i=0;i<5;i++)d=currSet(d,'moved',i,true);ok(currFocus(d)===4,'after the last level the focus stays on it');
  ok(JSON.stringify(currSet({xp:50,songs:{a:1}},'step','x',true)).includes('"xp":50'),'other data is untouched');
  ok(currBlank().steps&&currBlank().crit&&currBlank().moved,'blank record shape');
}
{for(const g of [60,70,80]){const l=tempoLadder(g);ok(l[l.length-1]===g,'ladder ends at '+g);ok(l[0]<g&&l[0]>=40,'ladder starts under '+g);ok(l.every((v,i)=>!i||v>l[i-1]),'ladder increases');}
 ok(tempoLadder(40).length>=1&&tempoLadder(40)[0]===40,'ladder floor at 40');}

ok(/data-tab="path"/.test(h)&&/id="tab-path"/.test(h)&&/id="pathBox"/.test(h),'Curriculum tab, section and box exist');
ok(/const TABS=\[[^\]]*'path'/.test(h),'path is in TABS');
ok(/if\(name==='path'\)renderPath\(\)/.test(h),'showTab renders the curriculum');
try{new Function(h.split('<script>')[1].split('</script>')[0]);}catch(e){fail('inline script does not parse: '+e.message);}

if(bad){console.log(bad+' CURRICULUM CHECK(S) FAILED');process.exit(1);}
console.log('CURRICULUM CHECKS PASSED');
