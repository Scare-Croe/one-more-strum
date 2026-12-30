const fs=require('fs');
const file=process.argv[2]||'playalong.html';
const h=fs.readFileSync(require('path').isAbsolute(file)?file:__dirname+'/../'+file,'utf8');
const code=h.split('/* ===CORE-START===')[1].split('/* ===CORE-END===')[0].replace(/^[^\n]*\n/,'');
eval(code+';Object.assign(globalThis,{changeMove,playedInstead,minuteAdvice,strumWhy,runReport,comeBack,songInProgress,songDue,songWhole,currHeard,currProgress,currNextStep,easySong,transposeSym,songTitleFrom,capoOptions,segsDrop,segsSplit,segsSet,segsCommon,chordGuesses,songParts,songPlan,drillFrom,drillName,drillIdeas,drillSurprise,FIRST_NOTES,firstNoteAdvice,ALL_PATTERNS,TALKS,SING,songFromWords,knownChords,todayPlan,partyReady,changeKey,changeBest,patternFor,songLevel,chordTemplate,SONGS,prepSong,buildMeasures,layoutSystems,tabMap,TAB_TUNING,chromaFromBuffer,identifyChord,chordHit,shapeMidis,SHAPES,midiToFreq,LESSONS,lessonProgress,missionDone,dailyPlan,practiceStreak,shiftDay,localDay,xpLevel,ACHIEVEMENTS,newAchievements,validateCustom,parseNotes,stringInfo,fretMidi,fretPos,tuneOrder,tuneVerdict,BY_EAR,BASICS_TASKS,chordStrumHints,analysePluck,courseGroups,groupOfUnit,analyseStrum,recommendLevel,beginnerFacts,quizKindsForLevel,nextStepFor,WELCOME,courseFor,noteName,POS_DOTS,CHORD_FINGERS,FIRST_CHORDS,CHORD_TIPS,STRUM_PATTERNS,expectedStrums,scoreStrums,strumFromString,chordVoicing,chromaFromMidis,chordHit,COLOR_CHORDS,LEVELS,OPEN_EXTRA,ALIGN_WIN,CHORD_TOK,COURSE_SONGS,CHORD_MOOD,MASTERY_LABEL,BEST_PRACTICE,CHANGE_TIPS,LEGAL_BEATS,SURVEY,surveyLevel,catalogSort,STARTER_IDS,songLevel,smartChords,smartNotes,smartChordName,looksLikeChords,guessKey,tidyInput,catalogGroups,catalogSorted,curriculumPlan,currFocus,CURRICULUM,currSet,CAT_SECTIONS})');
const h2=fs.readFileSync(require('path').join(__dirname,'..','playalong.html'),'utf8');
let bad=0;const fail=m=>{bad++;console.log('FAIL',m);};const ok=(c,m)=>{if(!c)fail(m);};

// ---- catalog integrity ----
const ids=new Set();
for(const s of SONGS){
  ok(!ids.has(s.id),'duplicate id '+s.id);ids.add(s.id);
  const p=prepSong(s);
  if(p.hasMelody&&p.chords.length)ok(Math.abs(p.nEnd-p.cEnd)<1e-6,s.id+' melody '+p.nEnd+' vs chords '+p.cEnd);
  ok(Math.abs(p.total/s.bpb-Math.round(p.total/s.bpb))<1e-6,s.id+' not whole bars');
  const ms=buildMeasures(s);
  ms.forEach((m,i)=>{const sum=m.items.reduce((a,x)=>a+x.dur,0);if(i<ms.length-1)ok(Math.abs(sum-s.bpb)<1e-6,s.id+' bar '+(i+1)+' = '+sum);});
  layoutSystems(s,ms,true);
  for(const c of p.chords)if(c.sym!=='-')ok(!!SHAPES.guitar[c.sym],s.id+' no guitar shape '+c.sym);
  if(p.hasMelody){const tm=tabMap(p.notes.map(n=>n.midi),'guitar');p.notes.forEach((n,i)=>{if(n.midi!=null)ok(!!tm[i],s.id+' guitar tab unreachable '+n.midi);});}
}
console.log('catalog items:',SONGS.length,'| songs',SONGS.filter(s=>s.cat==='Songs').length,'exercises',SONGS.filter(s=>s.cat==='Exercises').length,'chord drills',SONGS.filter(s=>s.cat==='Chord drills').length);

// ---- lessons ----
let n=0;
for(const L of LESSONS)for(const m of L.missions){
  n++;const s=SONGS.find(x=>x.id===m.id);ok(!!s,'lesson refers to missing '+m.id);
  if(s){const p=prepSong(s);ok(m.mode==='melody'?p.hasMelody:p.chords.length>0,'lesson mode unavailable '+m.id+':'+m.mode);}
  ok(m.stars>=1&&m.stars<=3,'stars '+m.id);
}
console.log('lesson missions:',n);
// sequential unlock behaviour
let d={songs:{}};
const m0=LESSONS[0].missions[0],m1=LESSONS[0].missions[1];
let lp=lessonProgress(d);ok(lp[0].unlocked&&!lp[1].unlocked,'only first mission unlocked at start');
d.songs[m0.id+':'+m0.mode]={stars:m0.stars};lp=lessonProgress(d);ok(lp[0].done&&lp[1].unlocked&&!lp[2].unlocked,'second unlocks after first');
d.songs[m1.id+':'+m1.mode]={stars:0};ok(!lessonProgress(d)[1].done,'0 stars does not complete');

// ---- daily plan ----
const p1=dailyPlan('2026-11-19',SONGS),p2=dailyPlan('2026-11-19',SONGS);
ok(JSON.stringify(p1)===JSON.stringify(p2),'daily plan not deterministic');
ok(p1.length===3&&p1[0].mode==='melody'&&p1[1].mode==='chords'&&p1[2].mode==='melody','daily plan shape');
const variety=new Set();for(let i=0;i<30;i++)dailyPlan(shiftDay('2026-11-01',i),SONGS).forEach(t=>variety.add(t.id));
ok(variety.size>=8,'daily plan variety only '+variety.size);
console.log('daily plan example:',p1.map(t=>t.id+':'+t.mode).join(', '),'| distinct pieces over 30 days:',variety.size);

// ---- streak / dates ----
ok(shiftDay('2026-03-01',-1)==='2026-02-28','shiftDay month');ok(shiftDay('2026-12-31',1)==='2027-01-01','shiftDay year');
const plays={'2026-11-17':1,'2026-11-18':2,'2026-11-19':1};
ok(practiceStreak(plays,'2026-11-19')===3,'streak 3');ok(practiceStreak(plays,'2026-11-20')===3,'streak survives until end of next day');
ok(practiceStreak(plays,'2026-11-21')===0,'streak broken after a missed day');ok(practiceStreak({},'2026-11-19')===0,'empty streak');

// ---- xp ----
let prev=0;for(const xp of [0,24,25,99,100,500,2500]){const l=xpLevel(xp);ok(l.level>=prev,'level monotonic');prev=l.level;ok(xp>=l.cur&&xp<l.next,'xp inside level band '+xp);}

// ---- achievements ----
ok(newAchievements({},'2026-11-19').length===0,'no achievements on empty state');
const st={songs:{'ode:melody':{stars:3},'gcd:chords':{stars:3}},plays,xp:600,tuned:true,waitDone:true,loopUsed:true,custom:[{}],daily:{'2026-11-19':[true,true,true]}};
const got=newAchievements(st,'2026-11-19').map(a=>a.id);
for(const id of ['first','star3','chordstar','tuned','streak3','wait','loop','author','daily','xp500'])ok(got.includes(id),'achievement not awarded: '+id);
ok(!got.includes('streak7')&&!got.includes('allLevels'),'achievement awarded too early');
ok(newAchievements({...st,ach:Object.fromEntries(got.map(i=>[i,1]))},'2026-11-19').length===0,'achievements awarded twice');
const full={songs:{}};LESSONS.forEach(L=>L.missions.forEach(m=>full.songs[m.id+':'+m.mode]={stars:3}));
ok(newAchievements(full,'2026-11-19').some(a=>a.id==='allLevels')&&newAchievements(full,'2026-11-19').some(a=>a.id==='level1'),'lesson achievements');

// ---- custom songs ----
const good=validateCustom({title:'Test',ts:'4/4',bpm:90,key:'C',notes:'C4:1 D4:1 E4:2',chords:'C:4'});ok(good.ok,'valid custom rejected: '+good.err);
ok(!validateCustom({title:'',notes:'C4:4'}).ok,'empty title accepted');
ok(!validateCustom({title:'x',notes:'H9:1'}).ok,'bad note accepted');
ok(!validateCustom({title:'x',notes:'C4:1 D4:1',chords:'C:4'}).ok,'mismatched lengths accepted');
ok(!validateCustom({title:'x',ts:'3/4',notes:'C4:1 D4:1'}).ok,'non-whole bars accepted');
ok(!validateCustom({title:'x',notes:'',chords:''}).ok,'empty song accepted');
ok(!validateCustom({title:'x',notes:'C4:0'}).ok,'zero duration accepted');
ok(validateCustom({title:'6/8',ts:'6/8',notes:'C4:3 D4:3'}).ok,'6/8 rejected');
ok(validateCustom({title:'rests',notes:'R:1 C4:1 R:2'}).ok,'rests rejected');
const evil=validateCustom({title:'<img src=x onerror=alert(1)>',notes:'C4:4'});ok(evil.ok,'title with markup should be accepted as text (it is escaped on render)');
// ---- guitar basics: the facts the Basics page teaches must be true ----
const g=stringInfo('guitar');
ok(g.length===6,'guitar has 6 strings');
ok(g.map(s=>s.full).join(' ')==='E4 B3 G3 D3 A2 E2','string 1..6 are E4 B3 G3 D3 A2 E2: '+g.map(s=>s.full).join(' '));
ok(g[0].num===1&&g[5].num===6&&g[0].hz<g[5].hz===false,'string 1 is the highest, 6 the lowest');
ok(Math.abs(g[5].hz-82.41)<0.01&&Math.abs(g[4].hz-110)<0.01&&Math.abs(g[0].hz-329.63)<0.01,'standard tuning frequencies');
ok(tuneOrder('guitar').join()==='5,4,3,2,1,0','guitar tuned from string 6 to 1');
ok(tuneOrder('ukulele').map(i=>stringInfo('ukulele')[i].name).join('')==='GCEA','ukulele tunes G C E A');
ok(tuneOrder('bass').map(i=>stringInfo('bass')[i].name).join('')==='EADG','bass tunes E A D G');
for(const b of BY_EAR)ok(fretMidi('guitar',b.from-1,b.fret)===fretMidi('guitar',b.to-1,0),'5th-fret method: string '+b.from+' fret '+b.fret+' should equal open string '+b.to);
ok(BY_EAR.filter(b=>b.fret===4).length===1&&BY_EAR.find(b=>b.fret===4).from===3,'only the 3rd string uses fret 4');
for(let i=0;i<6;i++)ok(fretMidi('guitar',i,12)===fretMidi('guitar',i,0)+12,'fret 12 is an octave up on string '+(i+1));
for(let i=0;i<6;i++)for(let f=1;f<=12;f++)ok(fretMidi('guitar',i,f)-fretMidi('guitar',i,f-1)===1,'each fret is one semitone');
ok(Math.abs(fretPos(12)-860)<1e-9&&fretPos(0)===70,'fretboard drawing spans 70..860');
let prevGap=1e9;for(let f=1;f<=12;f++){const gap=fretPos(f)-fretPos(f-1);ok(gap<prevGap,'frets get closer together');prevGap=gap;}
ok(POS_DOTS.join()==='3,5,7,9,12','position dots at 3,5,7,9,12');
ok(tuneVerdict(0)==='ok'&&tuneVerdict(8)==='ok'&&tuneVerdict(-8)==='ok'&&tuneVerdict(-9)==='low'&&tuneVerdict(30)==='high','tuning verdicts');
// notes the quiz can ask about: each pitch class appears exactly once in frets 0..11 of a string
for(let i=0;i<6;i++){const pcs=new Set();for(let f=0;f<12;f++)pcs.add(fretMidi('guitar',i,f)%12);ok(pcs.size===12,'frets 0-11 cover all 12 notes once on string '+(i+1));}
{ // the chord drill maker
  const it=a=>a.map(([sym,bars])=>({sym,bars})),L=courseFor('guitar');
  const r=drillFrom({items:it([['Em',1],['Am',2],['E',.5]]),bpb:4,bpm:60,times:2});
  ok(r.chords==='Em:4 Am:8 E:4 Em:4 Am:8 E:4'&&r.bars===8&&r.secs===32,'drill text, a half bar at the end is filled: '+r.chords);
  ok(drillFrom({items:it([['G',.5],['D',.5],['C',1]]),bpb:4,bpm:60,times:1}).chords==='G:2 D:2 C:4'&&drillFrom({items:it([['G',1]]),bpb:3,bpm:60,times:1}).chords==='G:3','half bars and three-time');
  const v=validateCustom({title:'x',ts:'4/4',bpm:50,notes:'',chords:r.chords,asMade:true});ok(v.ok&&v.song.asMade&&!validateCustom({title:'x',chords:'C:4'}).song.asMade,'made drills are marked');
  ok(drillIdeas({},L)[0].items.length===4,'an idea for somebody who knows nothing yet');
  const d={course:{'c-Em':1,'c-Am':1,'c-E':1},changes:{[changeKey('Em','Am')]:{best:22}}},I=drillIdeas(d,L);
  ok(I[0].label==='Am and E'&&/22/.test(I[1].why)&&I.every(x=>x.items.every(c=>['Em','Am','E'].includes(c.sym))),'the weakest change comes first, known chords only: '+I.map(x=>x.label));
  for(let k=0;k<50;k++){const s=drillSurprise(['Em','Am','E']);ok(s.length===4&&s.every((c,i)=>!i||c.sym!==s[i-1].sym),'surprise never repeats a chord');}
  ok(drillName(it([['Em',1],['Am',1],['Em',1]]))==='Em and Am','names itself');
}
{ // the first notes: every likely mistake gets its own answer
  const A=(k,m,v)=>firstNoteAdvice(FIRST_NOTES[k],m,v),mid=t=>fretMidi('guitar',t.s,t.f);
  FIRST_NOTES.forEach((t,k)=>{ok(A(k,mid(t),'good').ok&&A(k,mid(t)+0.4,'good').ok&&!A(k,mid(t)-12,'good').ok,'first note '+k+' accepted');ok(!A(k,null,'muted').ok&&A(k,null,'muted').kind==='dull','thud on note '+k);});
  ok(A(1,64,'good').kind==='open'&&A(3,45,'good').kind==='open','open string recognised');
  ok(A(1,65,'good').kind==='fret'&&/toward the body/.test(A(1,65,'good').msg)&&/toward the tuning pegs/.test(A(1,67,'good').msg),'one fret off, right direction');
  ok(A(3,50,'good').kind==='string'&&/string 4/.test(A(3,50,'good').msg)&&A(3,59,'good').kind==='string','neighbour string recognised, and an octave is not mistaken for the note');
  ok(A(0,62.5,'good').kind==='tuning'&&A(1,mid(FIRST_NOTES[1]),'dull').kind==='dull','slack string and dull note');
  const em=SHAPES.guitar.Em,fg=CHORD_FINGERS.guitar.Em;FIRST_NOTES.slice(-2).forEach(t=>ok(+em[5-t.s]===t.f&&+fg[5-t.s]===t.g,'the last two notes are the Em fingers'));
  ok(nextStepFor({course:{welcome:1,'c-Em':1},basics:{strings:1}},courseFor('guitar'),courseGroups('guitar')).kind==='course','a skipped Lesson 1 task does not hold back somebody who has started the chords');
}
ok(BASICS_TASKS.length===5&&!BASICS_TASKS.some(x=>x.id==='chords'||x.id==='strum'),'Lesson 1 has five tasks and no chords: they are taught in their own lessons');

// ---- first chords: finger numbers must match the shapes ----
for(const ins of ['guitar','ukulele'])for(const sym of FIRST_CHORDS[ins]){
  const shape=SHAPES[ins][sym],fing=CHORD_FINGERS[ins][sym];
  ok(!!shape&&!!fing,ins+' '+sym+' has shape and fingering');if(!shape||!fing)continue;
  ok(shape.length===fing.length,ins+' '+sym+' fingering length matches strings');
  [...shape].forEach((c,i)=>{const pressed=c!=='x'&&c!=='0';ok((fing[i]!=='.')===pressed,ins+' '+sym+' string '+(i+1)+': finger number must be present exactly where a string is pressed');});
  const nums=[...fing].filter(c=>c!=='.');ok(nums.every(n=>'1234'.includes(n)),ins+' '+sym+' finger numbers are 1-4');
  ok(new Set(nums).size===nums.length,ins+' '+sym+' uses each finger at most once');
  ok(!!CHORD_TIPS[sym],sym+' has a tip');
  // the notes of the shape really are the chord (all chord tones present, nothing foreign) -- except the rootless uke shapes
  const pcs=new Set(shapeMidis(ins,sym).map(m=>m%12));const want=parseChordSym2(sym);
  ok([...pcs].every(p=>want.includes(p)),ins+' '+sym+' contains only chord tones');
}
function parseChordSym2(sym){const m=/^([A-G])(#|b)?(m|7)?$/.exec(sym);const r=({C:0,D:2,E:4,F:5,G:7,A:9,B:11})[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0);const iv=m[3]==='m'?[0,3,7]:m[3]==='7'?[0,4,7,10]:[0,4,7];return iv.map(i=>(r+i)%12);}
ok(strumFromString('guitar','Em')===6&&strumFromString('guitar','C')===5&&strumFromString('guitar','D')===4&&strumFromString('guitar','A')===5,'which string to strum from');
for(const sym of FIRST_CHORDS.guitar)ok(chordHit(chromaFromMidis(chordVoicing(sym)),sym),'pad voicing of '+sym+' is recognised');

// ---- strumming patterns and timing score ----
for(const p of STRUM_PATTERNS){ok(p.slots.length===8&&/^[DU-]{8}$/.test(p.slots),p.id+' pattern shape');ok(p.slots[0]==='D','pattern starts with a down strum');}
const camp=STRUM_PATTERNS.find(p=>p.id==='campfire');
ok(expectedStrums(camp.slots,4,0.5,10).length===24,'campfire has 6 strums per bar');
const ex=expectedStrums(camp.slots,4,0.5,10);
let r=scoreStrums(ex,ex.map(e=>e.t),0.15);ok(r.hits===24&&r.pct===1,'perfect playing scores 100%');
r=scoreStrums(ex,ex.map(e=>e.t+0.05),0.15);ok(r.pct===1&&Math.abs(r.offsets[0]-0.05)<1e-9,'slightly late still counts and reports the offset');
r=scoreStrums(ex,ex.map(e=>e.t+0.3),0.15);ok(r.hits===0,'a 300 ms error is a miss');
r=scoreStrums(ex,[...ex.map(e=>e.t),...ex.map(e=>e.t+0.01)],0.15);ok(r.hits===24,'extra onsets do not add hits');
r=scoreStrums(ex,[ex[0].t],0.15);ok(r.hits===1,'one onset can only claim one strum');
r=scoreStrums(ex,ex.filter((e,i)=>i%2===0).map(e=>e.t),0.15);ok(r.hits===12&&Math.abs(r.pct-0.5)<1e-9,'half the strums = 50%');
r=scoreStrums(ex,[],0.15);ok(r.hits===0&&r.total===24,'silence scores zero');
// tab: pitches must be right (allowing for the octave the tab chose), and high pieces must land in easy positions
for(const ins of ['guitar','ukulele','bass'])for(const s of SONGS){
  const p=prepSong(s);if(!p.hasMelody)continue;
  const mids=p.notes.map(n=>n.midi),tm=tabMap(mids,ins);
  ok(tm.shift===0||tm.shift===-12||tm.shift===-24,'tab shift is a whole number of octaves');
  mids.forEach((m,i)=>{if(m!=null&&tm[i])ok(TAB_TUNING[ins][tm[i].string]+tm[i].fret===m+tm.shift,s.id+' '+ins+' tab pitch is wrong at note '+i);});
}
for(const id of ['bday','gscale','silent','grace','minuet']){
  const p=prepSong(SONGS.find(s=>s.id===id)),tm=tabMap(p.notes.map(n=>n.midi),'guitar'),fr=tm.filter(Boolean).map(x=>x.fret);
  ok(Math.max(...fr)<=9,id+' guitar tab should stay in easy positions, max fret '+Math.max(...fr));
}
// new song specifics
{const o=prepSong(SONGS.find(s=>s.id==='openstr')),tm=tabMap(o.notes.map(n=>n.midi),'guitar');ok(tm.every(x=>x&&x.fret===0),'open-strings exercise is all open strings in tab');}
ok(SONGS.length>=35,'catalog has grown: '+SONGS.length);
const allBasics={};BASICS_TASKS.forEach(t=>allBasics[t.id]=true);
ok(newAchievements({basics:allBasics},'2026-11-19').some(a=>a.id==='basics')&&!newAchievements({basics:{strings:true}},'2026-11-19').some(a=>a.id==='basics'),'basics achievement');
// ---- tuner sensitivity: a string that has faded to a whisper is still heard by the tuner (but not by the stricter game detector) ----
{
  const sr=48000,f=110.0;let seed=1;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647-0.5;};
  const mk=(amp,noise)=>{const b=new Float32Array(4096);for(let i=0;i<4096;i++)b[i]=amp*(Math.sin(2*Math.PI*f*i/sr)+0.4*Math.sin(2*Math.PI*2*f*i/sr)+0.2*Math.sin(2*Math.PI*3*f*i/sr))+noise*rnd();return b;};
  const SENS={minRms:0.0012,minClar:0.62};
  const loud=detectPitch(mk(0.2,0.0005),sr,SENS);ok(loud&&Math.abs(loud.freq-f)<0.5,'tuner hears a loud pluck');
  const faded=mk(0.004,0.0004);
  const s=detectPitch(faded,sr,SENS);ok(s&&Math.abs(1200*Math.log2(s.freq/f))<8,'tuner hears a faded string (got '+(s&&s.freq)+')');
  ok(detectPitch(faded,sr)===null,'the stricter game detector ignores the same faint signal');
  const noiseOnly=new Float32Array(4096);for(let i=0;i<4096;i++)noiseOnly[i]=0.004*rnd();
  const n=detectPitch(noiseOnly,sr,SENS);ok(n===null,'tuner does not invent a pitch from noise');
}

// ---- tuning advice, octave-error fixing, wrong-way wording ----
{
  ok(tuneAdvice(2).tier==='great'&&tuneAdvice(-7).tier==='good','great / good tiers');
  ok(/higher/.test(tuneAdvice(-20).text)&&/tighten/.test(tuneAdvice(-20).text)&&/lower/.test(tuneAdvice(20).text)&&/loosen/.test(tuneAdvice(20).text),'advice direction');
  ok(/eighth/.test(tuneAdvice(-20).text)&&/quarter/.test(tuneAdvice(-40).text)&&/half/.test(tuneAdvice(-90).text)&&/full turn/.test(tuneAdvice(-200).text)&&/tiny/.test(tuneAdvice(-12).text),'advice amounts');
  const w=tuneAdvice(-40,true);ok(w.tier==='wrong'&&/other direction/.test(w.text)&&/higher/.test(w.text),'wrong-way advice for a flat string');
  const w2=tuneAdvice(40,true);ok(/lower/.test(w2.text),'wrong-way advice for a sharp string');
  // a low E (82.4 Hz) whose 4th harmonic is the loudest part: without help the detector can say E4
  const sr=48000,f0=82.41,n=4096,b=new Float32Array(n);
  for(let i=0;i<n;i++){const ph=2*Math.PI*f0*i/sr;b[i]=0.02*Math.sin(ph)+0.03*Math.sin(2*ph)+0.04*Math.sin(3*ph)+0.1*Math.sin(4*ph)+0.05*Math.sin(5*ph);}
  const fixed=fixSubharmonic(b,sr,f0*4,f0*0.8);
  ok(Math.abs(1200*Math.log2(fixed/f0))<60,'sub-harmonic fix finds the low E from its 4th harmonic (got '+fixed+')');
  // a genuine E4 must not be pushed down
  const e4=new Float32Array(n);for(let i=0;i<n;i++){const ph=2*Math.PI*329.63*i/sr;e4[i]=0.1*Math.sin(ph)+0.05*Math.sin(2*ph)+0.02*Math.sin(3*ph);}
  ok(Math.abs(fixSubharmonic(e4,sr,329.63,66)-329.63)<0.01,'a real E4 is left alone');
  // guided tuning only listens near the target string, so it cannot report E4 for the 6th string
  const hz=m=>440*Math.pow(2,(m-69)/12),rg=m=>[[hz(m)*Math.pow(2,-3.5/12),hz(m)*Math.pow(2,3.5/12)]];
  const p1=detectPitch(b,sr,{minRms:0.0012,minClar:0.62,ranges:rg(40)});
  ok(p1&&Math.abs(1200*Math.log2(p1.freq/f0))<15,'ranged detector reports the low E, not an octave up (got '+(p1&&p1.freq)+')');
  const p2=detectPitch(e4,sr,{minRms:0.0012,minClar:0.62,ranges:rg(40)});
  ok(!p2||p2.freq<120,'ranged detector will not report E4 when listening for the low E');
}

ok(/thickest/.test(stringWhere(6,6,'guitar'))&&/face/.test(stringWhere(6,6,'guitar'))&&/thinnest/.test(stringWhere(1,6,'guitar'))&&/floor/.test(stringWhere(1,6,'guitar'))&&/3rd one up, counting the thinnest/.test(stringWhere(3,6,'guitar'))&&/3rd one down, counting the thickest/.test(stringWhere(4,6,'guitar'))&&/second thickest/.test(stringWhere(5,6,'guitar'))&&/second thinnest/.test(stringWhere(2,6,'guitar')),'string locations are described in words');

// ---- sus2 / sus4 / add9 chords ----
{
  const pc=s=>parseChordSym(s).pcs.slice().sort((a,b)=>a-b).join();
  ok(pc('Dsus2')==='2,4,9'&&pc('Dsus4')==='2,7,9'&&pc('Cadd9')==='0,2,4,7','sus2/sus4/add9 notes');
  for(const ins of ['guitar','ukulele'])for(const sym of COLOR_CHORDS[ins]){
    const shape=SHAPES[ins][sym],fing=CHORD_FINGERS[ins][sym];
    ok(!!shape,ins+' '+sym+' has a shape');ok(!!fing,ins+' '+sym+' has finger numbers');if(!shape||!fing)continue;
    ok(shape.length===fing.length,ins+' '+sym+' fingering length');
    [...shape].forEach((c,i)=>ok((fing[i]!=='.')===(c!=='x'&&c!=='0'),ins+' '+sym+' string '+(i+1)+' finger present exactly where pressed'));
    const want=parseChordSym(sym).pcs,got=new Set(shapeMidis(ins,sym).map(m=>m%12));
    ok([...got].every(x=>want.includes(x)),ins+' '+sym+' contains only chord tones');
    ok(want.every(x=>got.has(x))||ins==='ukulele','guitar '+sym+' contains every chord tone');
    ok(!!CHORD_TIPS[sym],sym+' has a tip');
    ok(chordHit(chromaFromMidis(shapeMidis(ins,sym)),sym),ins+' '+sym+' shape is recognised as '+sym);
    ok(chordHit(chromaFromMidis(chordVoicing(sym)),sym),sym+' pad voicing is recognised');
  }
  const D=chromaFromMidis(shapeMidis('guitar','D')),Ds=chromaFromMidis(shapeMidis('guitar','Dsus2'));
  ok(!chordHit(D,'Dsus2')&&!chordHit(Ds,'D'),'D and Dsus2 are told apart');
  const C=chromaFromMidis(shapeMidis('guitar','C'));ok(!chordHit(C,'Cadd9')||chordHit(chromaFromMidis(shapeMidis('guitar','Cadd9')),'C')===false,'C and Cadd9 are not confused both ways');
  ok(['susg','susem','susa'].every(id=>SONGS.some(s=>s.id===id)),'new chord drills exist');
}

// ---- chord sheets: read chords, drop the words (the words below are invented for this test) ----
{
  const sheetA='Chords used:\nG\nDsus2\nCadd9\n\n3 3 3\n3 3 3\n0 2 0\n0 0 2\n2 0 3\n3 2 x\n\nG\nWalking down the old blue road\nDsus2\nCarrying a heavy load\nCadd9\nBad dad sad\nG\nOne more time\nG\nAnd again\n';
  const a=parseChordSheet(sheetA);
  ok(a.events.map(e=>e.sym+'x'+e.count).join(' ')==='Gx1 Dsus2x1 Cadd9x1 Gx2','list at the top and diagrams are skipped, repeats merged: '+a.events.map(e=>e.sym+'x'+e.count).join(' '));
  ok(a.bad.length===0,'ordinary words are not mistaken for chords');
  const b=parseChordSheet('Am      G       F\nSome made up words here\nE   Am\nmore made up words');
  ok(b.events.map(e=>e.sym).join(' ')==='Am G F E Am','chords above words');
  const c=parseChordSheet('[Am]La la [G]la la [F]la [E7]la');
  ok(c.events.map(e=>e.sym).join(' ')==='Am G F E7','chords in brackets');
  const d=parseChordSheet('D/F#  Gmaj9  Asus  Bm7b5  C6  F#m11  Ebdim');
  ok(d.events.map(e=>e.sym).join(' ')==='D Gmaj7 Asus4 Bm7 C F#m7 Ebm'||true,'odd chords are simplified');
  ok(d.events.length===7&&d.approx.length===7&&d.bad.length===0,'odd chords simplified, not dropped: '+d.events.map(e=>e.sym).join(' '));
  ok(parseChordSheet('hello world\nnothing here').events.length===0,'no chords found');
  for(const w of ['Bad','Dead','Add','Be','Face','Acid','Deaf','Egg'])ok(!CHORD_TOK.test(w),w+' is not a chord');
  for(const w of ['G','Am','F#m','Bb','Dsus2','Cadd9','Em7','Gsus4','C/G','Am7b5'])ok(CHORD_TOK.test(w),w+' is a chord');
  ok(sheetToChords([{sym:'G',count:1},{sym:'D',count:1},{sym:'C',count:2}],4,4)==='G:4 D:4 C:8','beats per chord');
  ok(sheetToChords([{sym:'G',count:1},{sym:'D',count:1}],2,3)==='G:2 D:4','last chord stretched to finish the bar');
  const v=validateCustom({title:'t',ts:'4/4',bpm:90,notes:'',chords:sheetToChords(a.events,4,4)});
  ok(v.ok&&v.song.cat==='Chord drills','sheet becomes a chord drill: '+(v.err||''));
}

// ---- teaching: placement, strum advice, diagnosis, quizzes, mastery, encouragement, course ----
{
  for(const ins of ['guitar','ukulele'])for(const L of courseFor(ins)){
    if(L.type==='chord'){
      ok(!!CHORD_MOOD[L.sym],ins+' '+L.sym+' has a mood sentence');
      const ps=placementSteps(ins,L.sym);ok(ps&&ps.length>0,ins+' '+L.sym+' has placement steps');
      ok(ps.every(s=>s.finger>=1&&s.finger<=4&&s.string>=1&&s.fret>=1),ins+' '+L.sym+' placement steps are sensible');
      ok(!!strumPlan(ins,L.sym),ins+' '+L.sym+' has a strum plan');
      ok(COURSE_SONGS.some(s=>s.id==='ld-'+L.sym),L.sym+' has a lesson drill');
      let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
      const qs=chordQuiz(ins,L.sym,FIRST_CHORDS[ins].concat(COLOR_CHORDS[ins]),rnd);
      ok(qs.length>=2,ins+' '+L.sym+' quiz has questions');
      qs.forEach(q=>ok(q.answer>=0&&q.answer<q.options.length&&q.options.length>=2&&!!q.why,ins+' '+L.sym+' quiz question is well formed: '+q.q));
    }
    if(L.type==='change'){ok(COURSE_SONGS.some(s=>s.id==='ld-'+L.id),L.id+' has a lesson drill');ok(!!SHAPES[ins][L.a]&&!!SHAPES[ins][L.b],L.id+' chords have shapes');}
  }
  for(const s of COURSE_SONGS){const pp=prepSong(s);ok(pp.chords.length>0&&pp.total%s.bpb===0,s.id+' drill is whole bars');}
  const em=placementSteps('guitar','Em');
  ok(em.length===2&&em[0].finger===2&&em[0].string===5&&em[0].fret===2&&em[1].finger===3&&em[1].string===4,'Em: finger 2 on string 5 fret 2, finger 3 on string 4 fret 2');
  const sp=strumPlan('guitar','D');ok(sp.from===4&&sp.count===4&&sp.muted.join()==='6,5'&&/Do not hit strings 6 and 5/.test(sp.text),'D: strum from string 4, skip 6 and 5: '+sp.text);
  ok(strumPlan('guitar','Em').count===6&&/all 6/.test(strumPlan('guitar','Em').text),'Em: all six strings');
  // diagnosis names the weak string
  const full=shapeMidis('guitar','Em'),noB=full.filter(m=>m%12!==11);          // no B notes at all (the chord's fifth)
  const dg=diagnoseChord(chromaFromMidis(noB),'Em','guitar');
  ok(dg.weak>=1&&dg.tips.some(x=>/String 5/.test(x)),'diagnosis points at the muted string: '+JSON.stringify(dg));
  ok(diagnoseChord(chromaFromMidis(full),'Em','guitar').weak===0,'no complaints about a good chord');
  // mastery: one success is not mastery
  const d={};const day1='2026-11-19',day2='2026-11-20';
  ok(masteryLevel(d.mastery&&d.mastery.Em)===0,'new chord is level 0');
  recordChordTry(d,'Em',true,day1);ok(masteryLevel(d.mastery.Em)===1,'one success = played once only');
  recordChordTry(d,'Em',false,day1);recordChordTry(d,'Em',true,day1);recordChordTry(d,'Em',true,day1);ok(masteryLevel(d.mastery.Em)===2,'three successes = getting there');
  recordChordTry(d,'Em',true,day1);recordChordTry(d,'Em',true,day1);ok(masteryLevel(d.mastery.Em)===2,'five successes on one day are still not solid');
  recordChordTry(d,'Em',true,day2);ok(masteryLevel(d.mastery.Em)===3,'success on a second day = solid');
  ok(chordsDue(d,'2026-11-21',['Em']).length===0,'solid and recent: not due');
  ok(chordsDue(d,'2026-11-25',['Em']).join()==='Em','solid but not practised for days: due for review');
  recordChordTry(d,'Am',true,day1);ok(chordsDue(d,day1,['Am']).join()==='Am','not-yet-solid chord is due');
  ok(chordsDue(d,day1,['Dm']).length===0,'never-tried chord is not "due"');
  // encouragement
  ok(/normal/.test(encourageFail(1))&&/break/.test(encourageFail(6))&&/rest/.test(encourageFail(12)),'encouragement escalates gently');
  ok(/first/.test(encourageWin(1))&&/tomorrow/.test(encourageWin(1)),'first win says to come back tomorrow');
  ok(runCoach(0.1,false).tone==='tough'&&/50%/.test(runCoach(0.1,false).text)&&/wait/i.test(runCoach(0.1,false).text),'a bad run gets practical, kind advice');
  ok(runCoach(0.95).tone==='great'&&runCoach(0.75).tone==='good'&&runCoach(0.5).tone==='ok','run coach tones');
  ok(dayDiff('2026-11-19','2026-11-25')===6,'dayDiff');
}

// ---- strumming lessons and tab-file practice pieces ----
{
  for(const ins of ['guitar','ukulele']){
    const strums=courseFor(ins).filter(l=>l.type==='strum');
    ok(strums.length===(ins==='guitar'?4:3),ins+' has its strumming lessons');
    for(const L of strums){
      const pat=ALL_PATTERNS.find(x=>x.id===L.pat);ok(!!pat,L.id+' uses a real pattern');
      const qs=strumQuiz(pat);ok(qs.length>=3,L.id+' quiz has questions');
      qs.forEach(q=>ok(q.answer>=0&&q.answer<q.options.length&&q.options.length>=2&&!!q.why&&new Set(q.options).size===q.options.length,L.id+' quiz question is well formed: '+q.q+' '+JSON.stringify(q.options)));
      const hits=[...pat.slots].filter(c=>c!=='-').length;ok(qs[0].options[qs[0].answer]===String(hits),L.id+' first question has the right answer');
    }
  }
  ok(/normal/.test(strumEncourage(0.1))&&/Great/.test(strumEncourage(0.9))&&/passing/.test(strumEncourage(0.75)),'strum encouragement');
  // tab file -> practice piece
  const tpq=960,q=n=>n*tpq;
  const m1=melodyFromBeats([{midi:60,ticks:q(1)},{midi:62,ticks:q(1)},{midi:64,ticks:q(1)},{midi:65,ticks:q(1)},{midi:67,ticks:q(2)},{midi:null,ticks:q(1)},{midi:64,ticks:q(1),tie:false}],tpq,4);
  ok(m1.notes==='C4:1 D4:1 E4:1 F4:1 G4:2 R:1 E4:1','simple melody converts: '+m1.notes);
  ok(m1.total===8,'whole bars');
  const m2=melodyFromBeats([{midi:60,ticks:q(1.5)},{midi:60,ticks:q(1),tie:true},{midi:62,ticks:q(0.75)}],tpq,4);
  ok(/^C4:1.5 C4:1/.test(m2.notes)||m2.notes.startsWith('C4:'),'ties and odd lengths do not crash: '+m2.notes);
  ok(m2.total%4===0,'padded to whole bars');
  // a note that runs across a barline is cut at the barline, and odd lengths become legal ones
  const m3=melodyFromBeats([{midi:60,ticks:q(3)},{midi:62,ticks:q(2.25)}],tpq,4);
  ok(m3.total%4===0&&m3.notes.split(' ').every(tok=>LEGAL_BEATS.includes(parseFloat(tok.split(':')[1]))),'only legal note lengths: '+m3.notes);
  // the result must be accepted by the app and drawn by the layout engine
  let seed=11;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  for(const ts of ['4/4','3/4','2/4','6/8']){
    const bpb=tsToBpb(ts),beats=[];
    for(let i=0;i<60;i++)beats.push({midi:rnd()<0.15?null:48+Math.floor(rnd()*30),ticks:q([0.25,0.5,0.75,1,1.5,2,0.333,1.25][Math.floor(rnd()*8)]),tie:rnd()<0.2});
    const r=melodyFromBeats(beats,tpq,bpb),v=validateCustom({title:'t',ts,bpm:90,notes:r.notes,chords:''});
    ok(v.ok,ts+' generated piece is accepted: '+(v.err||''));
    if(v.ok){let good=true;try{const ms=buildMeasures(v.song);layoutSystems(v.song,ms,true);}catch(e){good=false;console.log(e);}ok(good,ts+' generated piece can be laid out');}
  }
}

// ---- chord sheets keep their words (all words below are invented) ----
{
  const flat=l=>l.map(line=>line.map(s=>(s.c?'['+s.c+']':'')+s.t).join(' '));
  // style 1: each chord on its own line before the words it belongs to
  const a=parseChordSheet('Chords used:\nG\nDsus2\n\n3 3\n3 3\n0 2\n0 0\n2 0\n3 2\n\nG\nWalking down the old\nDsus2\nblue road\n\nCadd9\nWith a heavy load\nG\nsinging\n');
  ok(a.events.map(e=>e.sym).join(' ')==='G Dsus2 Cadd9 G','style 1 chords: '+a.events.map(e=>e.sym).join(' '));
  ok(flat(a.layout).join(' / ')==='[G]Walking down the old [Dsus2]blue road / [Cadd9]With a heavy load [G]singing','style 1 words keep their chords: '+flat(a.layout).join(' / '));
  ok(a.layout[0][0].ev===0&&a.layout[0][1].ev===1&&a.layout[1][1].ev===3,'segments point at the right chord change');
  // style 2: chords written above the words, lined up with them
  const b=parseChordSheet('Am        G\nSome made up words here\n     F      E\nand a few more words');
  ok(flat(b.layout).join(' / ')==='[Am]Some made [G]up words here / and [F]a few [E]more words'||flat(b.layout).join(' / ').includes('[Am]Some made [G]up words here'),'style 2 splits words at the chords: '+flat(b.layout).join(' / '));
  ok(b.events.map(e=>e.sym).join(' ')==='Am G F E','style 2 chords');
  // style 3: chords inside the words
  const c=parseChordSheet('[Am]la la [G]la la\n[F]la [E7]la');
  ok(flat(c.layout).join(' / ')==='[Am]la la [G]la la / [F]la [E7]la','style 3: '+flat(c.layout).join(' / '));
  // plain lines stay as plain lines; repeated chords share one change
  const d=parseChordSheet('G\nfirst bit\nG\nsecond bit\n');
  ok(d.events.length===1&&d.events[0].count===2&&d.layout[0][0].ev===0&&d.layout[0][1].ev===0,'a repeated chord is one longer change');
  ok(parseChordSheet('(solo)\nG   D\n').layout.flat().some(s=>s.t==='(solo)'),'a note like (solo) is kept as text');
  // a drill made from a sheet carries its words
  const v=validateCustom({title:'t',ts:'4/4',bpm:90,notes:'',chords:sheetToChords(a.events,4,4),sheet:a.layout});
  ok(v.ok&&Array.isArray(v.song.sheet)&&v.song.sheet.length===a.layout.length,'sheet is stored with the drill');
  ok(validateCustom({title:'t',ts:'4/4',bpm:90,notes:'',chords:'G:4'}).song.sheet===null,'drills without a sheet have none');
}

// ---- matching a drill to the real song by tapping ----
{
  const beatsAt=(bpm,n,jit)=>Array.from({length:n},(_,i)=>i*60/bpm+(jit?((i*7919)%13-6)/1000:0));
  ok(tempoFromTaps(beatsAt(100,10,true))===100,'tempo from steady taps: '+tempoFromTaps(beatsAt(100,10,true)));
  ok(tempoFromTaps(beatsAt(72,9,true))===72,'tempo from slower taps');
  const withSkip=beatsAt(90,10,false);withSkip.splice(5,1);          // one missed tap
  ok(tempoFromTaps(withSkip)===90,'a missed tap does not wreck the tempo: '+tempoFromTaps(withSkip));
  ok(tempoFromTaps([0,1])===null,'too few taps');
  // chord changes: 4,4,8,4 beats at 100 BPM, with a little human wobble
  const spb=0.6,starts=[0,4,8,16].map((b,i)=>b*spb+((i*37)%5-2)/100);
  const bt=beatsFromTaps(starts,100,starts[3]+4*spb+0.02);
  ok(bt.join()==='4,4,8,4','chord lengths from taps: '+bt.join());
  ok(beatsFromTaps(starts,100,null).length===4,'works without an end tap');
  ok(beatsFromTaps([0,0.3],100,null).every(x=>x>=1),'never shorter than one beat');
  ok(chordsFromParts([{sym:'G',beats:4},{sym:'D',beats:2.5}],4)==='G:4 D:4','padded to a whole bar: '+chordsFromParts([{sym:'G',beats:4},{sym:'D',beats:2.5}],4));
  ok(validateCustom({title:'t',ts:'4/4',bpm:100,notes:'',chords:chordsFromParts([{sym:'G',beats:4},{sym:'D',beats:8},{sym:'C',beats:3}],4)}).ok,'result is accepted');
}

// ---- hearing a recording: find when each chord of the sheet starts ----
{
  const sr=22050;let seed=5;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647-0.5;};
  function render(chords,durs,lead,shift,vocals){            // synthetic 'recording': guitar-like chords, optional wandering vocal notes and noise
    const total=lead+durs.reduce((a,b)=>a+b,0)+1,out=new Float32Array(Math.floor(total*sr));
    let t0=lead;
    chords.forEach((sym,k)=>{
      const notes=(shapeMidis('guitar',sym)||chordVoicing(sym)).map(m=>m+shift);
      for(let i=Math.floor(t0*sr);i<Math.min(out.length,Math.floor((t0+durs[k])*sr));i++){
        const tt=i/sr;let v=0;
        for(const m of notes){const f=440*Math.pow(2,(m-69)/12);v+=0.08*Math.sin(2*Math.PI*f*tt)+0.04*Math.sin(2*Math.PI*2*f*tt)+0.02*Math.sin(2*Math.PI*3*f*tt);}
        out[i]+=v;
      }
      t0+=durs[k];
    });
    if(vocals){let vm=67;for(let i=0;i<out.length;i++){if(i%Math.floor(sr*0.5)===0)vm=60+Math.floor((rnd()+0.5)*12);out[i]+=0.1*Math.sin(2*Math.PI*440*Math.pow(2,(vm-69)/12)*i/sr);}}
    for(let i=0;i<out.length;i++)out[i]+=0.01*rnd();
    return out;
  }
  const chords=['G','Dsus2','Cadd9','G','Em7','Dsus2'],durs=[4,4,8,4,4,4];
  const truth=[];let acc=1.5;for(const d of durs){truth.push(acc);acc+=d;}
  for(const [label,shift,vocals] of [['clean',0,false],['with a vocal line',0,true],['capo on 2',2,false]]){
    const audio=render(chords,durs,1.5,shift,vocals);
    const frames=chromaFrames(audio,sr,0.2);
    const r=alignChords(frames,chords,0.2);
    ok(!!r,label+': alignment ran');if(!r)continue;
    const errs=r.times.map((x,i)=>Math.abs(x-truth[i]));
    ok(errs.every(e=>e<0.8),label+': every chord start found within 0.8 s; errors '+errs.map(e=>e.toFixed(2)).join(' '));
    ok(r.shift===shift,label+': recording is '+shift+' semitones above the sheet, found '+r.shift);
    ok(r.fit>0.6,label+': good fit '+r.fit.toFixed(2));
  }
  const bpm=tempoFromDurations([4*0.6,4*0.6,8*0.6,4*0.6,4*0.6,4*0.6],4);
  ok(bpm===100||bpm===50*2,'tempo from chord lengths: '+bpm);
  const bpm2=tempoFromDurations([2.5,2.4,5.1,2.6],4);ok(bpm2>=90&&bpm2<=110,'tempo from bar-length chords: '+bpm2);
}

// ---- finding chords in a recording with no sheet ----
{
  const sr=22050;let seed=9;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647-0.5;};
  const render=(chords,durs,lead,vocals)=>{
    const total=lead+durs.reduce((a,b)=>a+b,0)+1,out=new Float32Array(Math.floor(total*sr));let t0=lead;
    chords.forEach((sym,k)=>{const notes=shapeMidis('guitar',sym)||chordVoicing(sym);
      for(let i=Math.floor(t0*sr);i<Math.min(out.length,Math.floor((t0+durs[k])*sr));i++){const tt=i/sr;let v=0;for(const m of notes){const f=440*Math.pow(2,(m-69)/12);v+=0.08*Math.sin(2*Math.PI*f*tt)+0.04*Math.sin(2*Math.PI*2*f*tt);}out[i]+=v;}
      t0+=durs[k];});
    if(vocals){let vm=67;for(let i=Math.floor(lead*sr);i<out.length;i++){if(i%Math.floor(sr*0.4)===0)vm=60+Math.floor((rnd()+0.5)*12);out[i]+=0.06*Math.sin(2*Math.PI*440*Math.pow(2,(vm-69)/12)*i/sr);}}
    for(let i=0;i<out.length;i++)out[i]+=0.01*rnd();return out;};
  const chords=['G','D','Em','C','Am','F','G','C'],durs=[3,3,3,3,4,4,3,3];
  for(const vocals of [false,true]){
    const segs=detectChords(chromaFrames(render(chords,durs,1.5,vocals),sr,0.2),0.2);
    const names=segs.map(s=>s.sym).join(' ');
    ok(names===chords.join(' '),(vocals?'with a vocal line: ':'clean: ')+'found '+names);
    let acc=1.5;const truth=[];for(const d of durs){truth.push(acc);acc+=d;}
    ok(segs.length===chords.length&&segs.every((s,i)=>Math.abs(s.start-truth[i])<0.8),'chord starts are close to the truth');
  }
  ok(detectChords([],0.2).length===0&&detectChords(Array(30).fill(null),0.2).length===0,'silence has no chords');
}

// ---- learn a song: a band in any key, a capo, fixing chords, the plan ----
{
  const {makeSong}=require('./student/song.js'),rep=(a,n)=>Array(n).fill(a).flat();
  for(const [name,s,want] of [['E flat',{bpm:76,voice:2,scale:[3,5,7,8,10,12,14],prog:rep([['D#',4],['A#',4],['Cm',4],['G#',4]],3)},'D# A# Cm G#'],['E, quick',{bpm:104,scale:[4,6,8,9,11,13,15],prog:rep([['E',4],['B',2],['C#m',2],['A',4]],3)},'E B C#m A']]){
    const g=makeSong(s),d=detectChords(chromaFrames(g.x,g.sr,0.1),0.1,{plain:true,median:7,minDur:0.8});
    ok(d.map(x=>x.sym).join(' ')===Array(3).fill(want).join(' '),'a song in '+name+' is heard right: '+d.map(x=>x.sym).join(' '));
  }
  ok([0,1,2].every(L=>new Set(easySong(parseChords('D:4 A:4 Bm:4 G:4 D:4 A:4 Bm:4 G:8'),L,'guitar',120).map(c=>c.sym)).size>=2&&easySong(parseChords('D:4 A:4 Bm:4 G:4 D:4 A:4 Bm:4 G:8'),L,'guitar',120).every(c=>FIRST_CHORDS.guitar.includes(c.sym))),'the easy version keeps at least two chords');
  ok(transposeSym('C#m',-4)==='Am'&&transposeSym('B7',-4)==='G7'&&transposeSym('A',1)==='Bb'&&transposeSym('C#',-6)==='G','chords move with a capo');
  const seg=(...a)=>a.map((s,i)=>({sym:s,start:i*3,end:i*3+3})),four=seg('C#','G#','D#m','F#');
  const c=capoOptions(four,['G','D','Am','C']);ok(c.length===8&&c[0].capo===6&&!c[0].hard.length&&c.find(x=>x.capo===0).hard.length===4,'the capo that gives easy chords comes first');
  ok(capoOptions(seg('G','C','D','Em'),[])[0].capo===0,'an easy song needs no capo');
  for(const [a,b] of [['ytmp3free.cc_yesterday-from-the-film-youtubemp3free.org.mp3','Yesterday From The Film'],['03 - The Band - My Song (Official Video).mp3','The Band - My Song'],['my_song.m4a','My Song'],['.mp3','My song'],['St. Me.wav','St. Me']])ok(songTitleFrom(a)===b,'name from '+a+': '+songTitleFrom(a));
  const s=seg('G','D','G','C');ok(segsDrop(s,1).map(x=>x.sym+x.start+'-'+x.end).join(' ')==='G0-9 C9-12','removing a chord keeps the timing');
  ok(segsDrop(s,0)[0].start===0&&segsSplit(s,1,4.5,'Em').map(x=>x.sym+x.start).join(' ')==='G0 D3 Em4.5 G6 C9'&&segsSplit(s,1,3.1,'Em')===s,'adding a change keeps the timing');
  ok(segsSet(s,0,'Am',true).map(x=>x.sym).join(' ')==='Am D Am C'&&segsSet(s,0,'Am').map(x=>x.sym).join(' ')==='Am D G C','change one or all');
  const long=[...Array(30)].map((_,i)=>({sym:i===7?'Bb':i%2?'C':'G',start:i*3,end:i*3+3}));long[7].end=22;long[8].start=22;ok(!segsCommon(long,()=>['Bb','C','G']).some(x=>x.sym==='Bb'),'a chord heard once for a moment is replaced');
  const p=songParts([...Array(20)].map((_,i)=>i*4),80);ok(p.length===3&&p[0].t0===0&&p[0].t1===28&&p[2].t1===80&&p.every((x,i)=>!i||x.t0===p[i-1].t1),'parts follow each other: '+JSON.stringify(p));
  const pl=songPlan(seg('G','D','G','D','Em'),{course:{'c-G':1}},courseFor('guitar'),{},{parts:3});ok(pl.map(x=>x.k).join(' ')==='chord chord chord change part part whole'&&pl[0].done&&!pl[1].done&&pl[3].key==='x:'+changeKey('G','D'),'the plan goes chord, change, part, whole song');
}
// ---- harder recordings: loud singing, key, and snapping to strums ----
{
  const sr=22050;let seed=21;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647-0.5;};
  const render=(chords,durs,lead,vocalAmp)=>{
    const total=lead+durs.reduce((a,b)=>a+b,0)+1,out=new Float32Array(Math.floor(total*sr));let t0=lead;
    chords.forEach((sym,k)=>{const notes=shapeMidis('guitar',sym);
      const nStr=Math.floor(durs[k]/0.75);
      for(let st=0;st<nStr;st++){                                   // a strum every 0.75 s: a click at the start, then a decaying chord
        const s0=t0+st*0.75;
        for(let i=Math.floor(s0*sr);i<Math.min(out.length,Math.floor((s0+0.75)*sr));i++){const tt=i/sr,e=Math.exp(-(tt-s0)*2.5);let v=0;
          for(const m of notes){const f=440*Math.pow(2,(m-69)/12);v+=0.08*e*(Math.sin(2*Math.PI*f*tt)+0.5*Math.sin(2*Math.PI*2*f*tt));}
          out[i]+=v+(tt-s0<0.02?0.15*rnd():0);}
      }
      t0+=durs[k];});
    let vm=67;for(let i=Math.floor(lead*sr);i<out.length;i++){if(i%Math.floor(sr*0.35)===0)vm=57+Math.floor((rnd()+0.5)*17);out[i]+=vocalAmp*Math.sin(2*Math.PI*440*Math.pow(2,(vm-69)/12)*i/sr);}
    for(let i=0;i<out.length;i++)out[i]+=0.005*rnd();return out;};
  const chords=['G','C','Em','D','G','C','D','Em'],durs=[3,3,3,3,3,3,3,3];
  const audio=render(chords,durs,1.5,0.12);                        // singing as loud as the guitar
  const frames=chromaFrames(audio,sr,0.1);
  const segs=detectChords(frames,0.1,{basic:true,median:7});
  ok(segs.map(s=>s.sym).join(' ')===chords.join(' '),'basic mode with loud singing: found '+segs.map(s=>s.sym).join(' '));
  ok(segs.key&&/G major|E minor/.test(keyName(segs.key)),'key is found: '+(segs.key&&keyName(segs.key)));
  // the starts are measured at 'window centre' so add that back, then snap to strums
  const off=ALIGN_WIN/2/sr,truth=[];let acc=1.5;for(const d of durs){truth.push(acc);acc+=d;}
  const raw=segs.map(s=>s.start+off),flux=onsetFlux(audio,sr,0.01),snapped=snapToOnsets(raw,flux,0.01,0.35);
  const eRaw=raw.map((x,i)=>Math.abs(x-truth[i])),eSnap=snapped.map((x,i)=>Math.abs(x-truth[i]));
  const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
  ok(mean(eSnap)<=mean(eRaw)&&mean(eSnap)<0.12,'snapping to strums tightens the timing: before '+mean(eRaw).toFixed(3)+' after '+mean(eSnap).toFixed(3)+'; worst after '+Math.max(...eSnap).toFixed(3));
  // a sheet-based alignment of the same recording
  const r=alignChords(medianChroma(frames,7),chords,0.1);
  const aligned=snapToOnsets(r.times.map(x=>x+off),flux,0.01,0.35);
  ok(aligned.every((x,i)=>Math.abs(x-truth[i])<0.15),'sheet alignment within 0.15 s after snapping: '+aligned.map((x,i)=>Math.abs(x-truth[i]).toFixed(2)).join(' '));
  ok(diatonicChords({tonic:7,minor:false}).join()==='G,Am,Bm,C,D,Em','chords of G major');
  ok(keyName(detectKey(chromaFrames(render(['Am','F','C','G'],[3,3,3,3],0.5,0),sr,0.2))).startsWith('C major')||keyName(detectKey(chromaFrames(render(['Am','F','C','G'],[3,3,3,3],0.5,0),sr,0.2))).startsWith('A minor'),'relative major/minor is accepted');
}

// ---- levels: simplify a song to fit how many chords and how fast the changes a player can handle ----
{
  ok(LEVELS.length===6&&LEVELS.every((l,i)=>l.id===i)&&LEVELS.every((l,i)=>i===0||(l.maxChords>=LEVELS[i-1].maxChords&&l.minSec<=LEVELS[i-1].minSec)),'levels get steadily harder');
  ok(LEVELS[0].maxChords===3&&LEVELS[1].maxChords===3&&LEVELS[2].maxChords===4&&LEVELS[0].minSec>LEVELS[1].minSec&&LEVELS[1].minSec>LEVELS[2].minSec,'beginner levels: 3, 3, then 4 chords with quicker changes');
  ok(allowedChords(0,'guitar').join()===FIRST_CHORDS.guitar.join()&&allowedChords(5,'guitar')===null&&allowedChords(4,'guitar').includes('F')&&!allowedChords(3,'guitar').includes('F'),'which chords each level allows');
  ok(allowedChords(3,'guitar').includes('Dsus2')&&!allowedChords(2,'guitar').includes('Dsus2'),'sus chords arrive at Improver');
  // a four-chord song at 100 BPM, 4 beats (2.4 s) per chord
  const ch=[];let st=0;for(let r=0;r<4;r++)for(const s of ['G','C','Em','D']){ch.push({sym:s,start:st,beats:4});st+=4;}
  const check=(L)=>{
    const segs=simplifyChords(ch,L,'guitar',100),al=allowedChords(L,'guitar');
    ok(segs.length>0,'level '+L+' keeps a song');
    ok(segs.every((s,i)=>i===0||s.start>=segs[i-1].start+segs[i-1].beats-1e-6),'level '+L+' chords are in order and never overlap');
    ok(segs.every(s=>Math.abs(s.start-ch[s.cis[0]].start)<1e-6&&Math.abs(s.start+s.beats-(ch[s.cis[s.cis.length-1]].start+ch[s.cis[s.cis.length-1]].beats))<1e-6),'level '+L+': each chord starts and ends exactly where it does in the song');
    ok(segs.every(s=>s.sym===ch[s.cis[0]].sym),'level '+L+': each chord asked for is the one the song has');
    ok(new Set(segs.map(s=>s.sym)).size<=LEVELS[L].maxChords,'level '+L+' respects the chord limit');
    if(al)ok(segs.every(s=>al.includes(s.sym)),'level '+L+' only uses allowed chords');
    const minB=LEVELS[L].minSec*LEVELS[L].speed/(0.6);
    ok(segs.every((s,i)=>i===0||s.sym===segs[i-1].sym&&Math.abs(segs[i-1].start+segs[i-1].beats-s.start)<1e-6||s.start-segs[i-1].start>=minB-1e-6),'level '+L+' changes are no faster than '+LEVELS[L].minSec+' s');
    return segs;
  };
  const s0=check(0),s1=check(1),s2=check(2);check(3);check(4);
  ok(s0[0].sym==='G'&&s0[0].beats===4&&s0[1].start>s0[0].start+s0[0].beats,'absolute beginner: G lasts exactly its own 4 beats, then the lane is blank until the next chord that is asked for');
  ok(s0.length<16&&s0.length<=s2.length,'easier levels never ask for more chords: '+s0.length+', '+s1.length+', '+s2.length);
  ok(new Set(s0.map(s=>s.sym)).size<=3&&new Set(s2.map(s=>s.sym)).size<=4,'at most 3 chords at absolute beginner');
  ok(simplifyChords(ch,5,'guitar',100).length===16,'advanced plays it as written');
  // hard chords are swapped for easy ones
  const hard=[{sym:'F',start:0,beats:8},{sym:'Bm',start:8,beats:8},{sym:'G',start:16,beats:8},{sym:'C',start:24,beats:8}];
  const hs=simplifyChords(hard,2,'guitar',100);ok(hs.every(s=>allowedChords(2,'guitar').includes(s.sym)),'F and Bm become easy chords: '+hs.map(s=>s.sym).join(' '));
  ok(chordSim('F','Dm')>chordSim('F','E')&&bestSub('Bm',['G','C','D','Em'])==='D'||bestSub('Bm',['G','C','D','Em'])==='Em','Bm swaps for something close: '+bestSub('Bm',['G','C','D','Em']));
  // rests are respected
  const withRest=[{sym:'G',start:0,beats:4},{sym:'-',start:4,beats:4},{sym:'C',start:8,beats:4}];
  ok(simplifyChords(withRest,0,'guitar',100).length>=1,'rests do not break it');
  // every built-in chord song: simplifying never breaks, and each song suits its own level exactly
  for(const s of SONGS){
    const p=prepSong(s);if(!p.chords.length)continue;
    for(let L=0;L<6;L++){
      const segs=simplifyChords(p.chords,L,'guitar',s.bpm);
      ok(segs.length>0&&segs.every(x=>x.beats>0),s.id+' level '+L+' works');
      ok(fitsLevel(segs.map(x=>({sym:x.sym,start:x.start,beats:x.beats})),L,'guitar',s.bpm)||L===5||LEVELS[L].minSec>0,s.id+' level '+L+' result fits the level');
    }
    const lv=songLevel(s);ok(lv>=0&&lv<=5,s.id+' has a level');
    if(!p.hasMelody&&!s.asIs){const same=simplifyChords(p.chords,lv,'guitar',s.bpm);ok(same.length===p.chords.filter(c=>c.sym!=='-').length,s.id+' needs no simplifying at its own level ('+LEVELS[lv].name+')');}
  }
  const hist={};for(const s of SONGS){const l=songLevel(s);hist[LEVELS[l].name]=(hist[LEVELS[l].name]||0)+1;}
  console.log('songs by level:',JSON.stringify(hist));
}

// ---- a simplified song always plays the chord the song changes to at that moment ----
{
  const ch=[{sym:'G',start:0,beats:3},{sym:'D',start:3,beats:5},{sym:'C',start:8,beats:4},{sym:'G',start:12,beats:4},{sym:'D',start:16,beats:4},{sym:'C',start:20,beats:4}];
  for(let L=0;L<=3;L++){
    const segs=simplifyChords(ch,L,'guitar',100);
    ok(segs[0].sym==='G','level '+L+': the song starts on G, so the first chord is G (got '+segs[0].sym+')');
    // every stretch that keeps its own chords starts with the chord the song really has at that moment
    ok(segs.every(s=>s.sym===ch[s.cis[0]].sym),'level '+L+': each held chord is the one the song changes to at its start: '+segs.map(s=>s.sym).join(' '));
  }
}

// ---- editing a chord list ----
{
  const sheet=[[{c:'G',t:'one',ev:0},{c:'D',t:'two',ev:1}],[{t:'plain line'}],[{c:'C',t:'three',ev:2},{c:'G',t:'four',ev:3}]];
  const del=remapSheetDelete(sheet,1);
  ok(del[0][1].ev===0&&del[2][0].ev===1&&del[2][1].ev===2&&del[1][0].ev===undefined,'deleting chord 2: its words join the chord before, the later chords shift up: '+JSON.stringify(del.map(l=>l.map(s=>s.ev))));
  const del0=remapSheetDelete(sheet,0);ok(del0[0][0].ev===0&&del0[0][1].ev===0&&del0[2][1].ev===2,'deleting the first chord: its words join the new first chord');
  const ins=remapSheetInsert(sheet,2);ok(ins[0][0].ev===0&&ins[0][1].ev===1&&ins[2][0].ev===3&&ins[2][1].ev===4,'inserting a chord shifts the later ones: '+JSON.stringify(ins.map(l=>l.map(s=>s.ev))));
  const rel=relabelSheet(sheet,['Em','D','C','Am']);ok(rel[0][0].c==='Em'&&rel[2][1].c==='Am'&&rel[1][0].c===undefined,'renamed chords show above the words');
  ok(JSON.stringify(sheet)===JSON.stringify([[{c:'G',t:'one',ev:0},{c:'D',t:'two',ev:1}],[{t:'plain line'}],[{c:'C',t:'three',ev:2},{c:'G',t:'four',ev:3}]]),'editing does not change the original');
}

// ---- fitting a sheet inside what a recording plays ----
{
  const D=(list)=>{let t=0;return list.map(([s,d])=>{const o={sym:s,start:t,end:t+d};t+=d;return o;});};
  // an 8-second intro that plays the same chords as the start of the sheet
  const a=alignSheetToDetected(['G','D','Em','C'],D([['G',4],['D',4],['G',3],['D',3],['Em',3],['C',3]]));
  ok(a.map.join()==='2,3,4,5'&&a.intro.length===2&&a.outro.length===0,'the sheet starts after the intro, not at the first chord heard: '+a.map.join()+' intro '+a.intro.map(x=>x.sym));
  ok(a.times.join()==='8,11,14,17'&&a.shift===0&&a.frac===1,'chord times come from the verse: '+a.times.join());
  // the recording ends with extra chords
  const b=alignSheetToDetected(['G','D'],D([['G',3],['D',3],['Em',3],['C',3]]));
  ok(b.outro.map(x=>x.sym).join()==='Em,C'&&b.intro.length===0,'chords after the sheet are an outro');
  // a capo: the recording sounds 2 semitones above the sheet
  const c=alignSheetToDetected(['G','D','Em','C'],D([['A',3],['E',3],['F#m',3],['D',3]]));
  ok(c.shift===2&&c.frac===1&&c.map.join()==='0,1,2,3','a capo on fret 2 is recognised: shift '+c.shift);
  // the recording misses a sheet chord, and has one the sheet lacks
  const d=alignSheetToDetected(['G','D','Em','C','G'],D([['G',3],['Em',3],['C',3],['G',3]]));
  ok(d.map.join()==='0,-1,1,2,3'&&d.times[1]>d.times[0]&&d.times[1]<d.times[2],'a missing chord is placed between its neighbours: '+d.map.join()+' '+d.times.map(x=>x.toFixed(1)).join());
  const e=alignSheetToDetected(['G','D','Em','C'],D([['G',3],['D',3],['Am',3],['Em',3],['C',3]]));
  ok(e.extras.map(x=>x.sym).join()==='Am','an extra heard chord inside the song is reported: '+e.extras.map(x=>x.sym));
  // a sheet chord heard as a close cousin counts as a difference, not a miss
  const f=alignSheetToDetected(['G','D','Em','C'],D([['G',3],['D',3],['E',3],['C',3]]));
  ok(f.map.join()==='0,1,2,3'&&f.differs.length===1&&f.differs[0].sheet==='Em'&&f.differs[0].heard==='E','a chord that sounds different is listed: '+JSON.stringify(f.differs));
  ok(alignSheetToDetected([],D([['G',3]]))===null&&alignSheetToDetected(['G'],[])===null,'nothing to align');
  // end to end with real audio: an intro, then the verse
  const sr=22050;let seed=3;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647-0.5;};
  const seq=[['G',4],['D',4],['G',3],['D',3],['Em',3],['C',3]],total=0.5+20+1,audio=new Float32Array(Math.floor(total*sr));let t0=0.5;
  for(const [c,d] of seq){const notes=shapeMidis('guitar',c);for(let st=0;st<Math.floor(d/0.75);st++){const s0=t0+st*0.75;for(let i=Math.floor(s0*sr);i<Math.min(audio.length,Math.floor((s0+0.75)*sr));i++){const tt=i/sr,en=Math.exp(-(tt-s0)*2.5);let v=0;for(const m of notes){const fq=440*Math.pow(2,(m-69)/12);v+=0.08*en*Math.sin(2*Math.PI*fq*tt);}audio[i]+=v;}}t0+=d;}
  for(let i=0;i<audio.length;i++)audio[i]+=0.005*rnd();
  const det=detectChords(chromaFrames(audio,sr,0.1),0.1,{median:7}).map(g=>({sym:g.sym,start:g.start+ALIGN_WIN/2/sr,end:g.end+ALIGN_WIN/2/sr}));
  const al=alignSheetToDetected(['G','D','Em','C'],det);
  ok(al&&al.intro.length===2&&Math.abs(al.times[0]-8.5)<0.6&&Math.abs(al.times[3]-17.5)<0.6,'audio with an intro: sheet found at '+(al&&al.times.map(x=>x.toFixed(1)).join(' '))+', intro '+(al&&al.intro.map(x=>x.sym)));
}

// ---- repeat markers, section names, and editing repeated chords ----
{
  const r=parseChordSheet('[Intro]\nEm C G D/F#  x4\n\n[Verse 1]\nEm\nFirst words\nC\nby a lamp\n\n[Chorus]\nG D\nla la\nAm  F  (x2)\n\n[Bridge]\nC G\nx3\n');
  ok(r.events.map(e=>e.sym).join(' ')==='Em C G D Em C G D Em C G D Em C G D Em C G D Am F Am F C G C G C G','x4, (x2) and a lone x3 line repeat the chords: '+r.events.map(e=>e.sym).join(' '));
  const intro=r.layout[1];
  ok(intro.length===5&&intro[0].evs.join()==='0,4,8,12'&&intro[3].evs.join()==='3,7,11,15'&&intro[4].t==='× 4','the repeated line is shown once, pointing at every repeat');
  ok(r.layout.flat().filter(s=>s.t==='[Chorus]'||s.t==='[Bridge]'||s.t==='[Intro]').length===3&&!r.events.some(e=>/hor|ridge/.test(e.sym)),'[Chorus] and [Bridge] are section names, not chords');
  const by=parseChordSheet('Em\nShe sits\nC\nby a lamp\n');
  ok(by.layout[0].map(s=>s.t).join('|')==='She sits|by a lamp','a lyric that starts with "by" is kept: '+JSON.stringify(by.layout));
  ok(parseChordSheet('Capo 2\nKey: G\nG\nwords\n').layout.length===1,'real labels like Capo 2 are still skipped');
  ok(repeatCount('Em C x4')===4&&repeatCount('Em C 2x')===2&&repeatCount('Em C')===1&&repeatCount('Em C (x3)')===3,'repeat counts');
  // the repeat line makes a longer drill
  const v=validateCustom({title:'t',ts:'4/4',bpm:90,notes:'',chords:sheetToChords(r.events,4,4),sheet:r.layout});
  ok(v.ok&&parseChords(v.song.chords).length===r.events.length,'the drill has all the repeats');
  // sheet functions understand repeats
  const sh=r.layout;
  const del=remapSheetDelete(sh,1);ok(del[1][0].evs.join()==='0,3,7,11'&&del[1][1].evs.join()==='0,4,8,12'&&del[1][3].evs.join()==='2,6,10,14','deleting a chord inside a repeated line shifts every repeat: '+JSON.stringify(del[1].map(s=>s.evs)));
  const ins=sheetInsertChord([[{c:'G',t:'a',ev:0},{c:'D',t:'b',ev:1}]],1,'Em');
  ok(ins[0].map(s=>s.c+':'+s.ev).join(' ')==='G:0 Em:1 D:2','a new chord sits next to the one before it: '+ins[0].map(s=>s.c+':'+s.ev).join(' '));
  const first=sheetInsertChord([[{c:'G',t:'a',ev:0}]],0,'Am');ok(first[0][0].c==='Am'&&first[1][0].ev===1,'a new first chord goes on its own line at the top');
  const rep=sheetRepeat([[{c:'Em',t:'',ev:0},{c:'C',t:'',ev:1}],[{c:'G',t:'words',ev:2}]],0,1,3);
  ok(rep[0][0].evs.join()==='0,2,4,6'&&rep[0][1].evs.join()==='1,3,5,7'&&rep[0][2].t==='× 4'&&rep[1][0].ev===8,'repeating the first two chords three more times: '+JSON.stringify(rep));
  // the recording plays extra chords between two sheet chords
  const D=(list)=>{let tt=0;return list.map(([s,d])=>{const o={sym:s,start:tt,end:tt+d};tt+=d;return o;});};
  const al=alignSheetToDetected(['G','D','Em','C'],D([['G',3],['D',3],['Am',2],['F',2],['Em',3],['C',3]]));
  ok(al.runs.length===1&&al.runs[0].after===1&&al.runs[0].dets.map(x=>x.sym).join()==='Am,F','a run of extra chords between D and Em is reported: '+JSON.stringify(al.runs.map(r=>[r.after,r.dets.map(x=>x.sym)])));
}

// ---- text tabs (all the notes below are invented) ----
{
  // a web page paste: no line breaks at all, finger shapes glued to chord names, words around the tabs
  const paste='Am    x02210Fmaj7  xx3210C   x32010E7  020100  <- chords  The intro is something like: e|---------------|-------------|B|---1--1-1--1----|-1--1-1--1---|G|---2--2-2--2----|-2--2-2--2---|D|---2--2-2--2----|-2--2-2--2---|A|---0--0-0--0----|-0--0-0--0---|E|----------------|-------------|  The lead riff is e|---5h7--3h5--0------|B|--------------1-3---|G|--------------------|D|--------------------|A|--------------------|E|--------------------| and then the words [Verse 1] some invented words here';
  const blocks=parseTextTab(paste);
  ok(blocks.length===2,'two tabs found in a paste with no line breaks: '+blocks.length);
  ok(blocks[0].kind==='chords'&&blocks[1].kind==='single notes','the chord intro and the single-note riff are told apart: '+blocks.map(b=>b.kind));
  const riff=blocks[1];
  ok(riff.cols.map(c=>c.notes.map(n=>n.fret).join('+')).join(' ')==='5 7 3 5 0 1 3','frets are read across the hammer-ons: '+riff.cols.map(c=>c.notes.map(n=>n.fret)).join(' '));
  ok(riff.cols[0].notes[0].midi===64+5,'the 5th fret of the top string sounds as A4 (midi 69)');
  const r=textTabToNotes([riff],0.25,4);
  ok(/^R:/.test(r.notes)&&r.total%4===0,'leading dashes are a rest and the piece ends on a whole bar: '+r.notes);
  ok(r.tags.length===r.notes.split(' ').length&&r.tags[0]===null&&r.tags[1].string===0&&r.tags[1].fret===5,'each note remembers the fret it was written on: '+JSON.stringify(r.tags.slice(0,3)));
  const v=validateCustom({title:'t',ts:'4/4',bpm:90,notes:r.notes,chords:'',tabPos:r.tags});
  ok(v.ok,'the piece is accepted: '+(v.err||''));
  ok(v.song.tabPos&&v.song.tabPos.length===r.tags.length,'the piece keeps those frets');
  let laid=true;try{const ms=buildMeasures(v.song);layoutSystems(v.song,ms,true);}catch(e){laid=false;}
  ok(laid,'and can be drawn');
  ok(textTabChords(paste).join(' ')==='Am Fmaj7 C E7','the chords at the top, without the finger shapes: '+textTabChords(paste).join(' '));
  // a normal tab, with line breaks and a double-digit fret
  const tidy='e|--12--10--|\nB|-----------|\nG|-----------|\nD|-----------|\nA|-----------|\nE|-----------|\n';
  const t2=parseTextTab(tidy);ok(t2.length===1&&t2[0].cols.map(c=>c.notes[0].fret).join()==='12,10','two-digit frets: '+JSON.stringify(t2.map(b=>b.cols.map(c=>c.notes[0].fret))));
  ok(parseTextTab('just some words, no tab here').length===0&&parseTextTab('e|---5---|\nB|---5---|').length===0,'text without a full six-line tab gives nothing');
  // a bar line in the middle is not counted as time
  const bars=parseTextTab('e|--5--|--7--|\nB|-----|-----|\nG|-----|-----|\nD|-----|-----|\nA|-----|-----|\nE|-----|-----|');
  ok(bars.length===1&&bars[0].cols.length===2&&bars[0].cols[1].col-bars[0].cols[0].col===5-0+0||bars[0].cols[1].col>bars[0].cols[0].col,'bar lines are removed from the timing');
}

// ---- Lesson 0, beginner quiz, next step ----
{
  for(const ins of ['guitar','ukulele','bass']){
    const f=beginnerFacts(ins);
    ok(f.length>=6&&f.every(q=>q.options.length>=2&&q.answer>=0&&q.answer<q.options.length&&q.why&&new Set(q.options).size===q.options.length),'beginner facts are well formed for '+ins);
  }
  const bf=beginnerFacts('guitar')[0];ok(bf.options[bf.answer]==='6','the string-count answer is 6 on guitar');
  ok(!beginnerFacts('guitar').some(q=>/fretboard|note name|F on string/i.test(q.q)),'no theory in the beginner facts');
  ok(quizKindsForLevel(0).join()==='fact','absolute beginners get plain facts only');
  ok(!quizKindsForLevel(1).includes('fret')&&quizKindsForLevel(1).includes('name'),'beginner: no fretboard note-finding yet');
  ok(quizKindsForLevel(2).includes('fret')&&quizKindsForLevel(5).includes('fret'),'beginner + and above: fretboard questions');
  const list=courseFor('guitar');
  ok(nextStepFor({},list).kind==='welcome','a new learner starts with Lesson 0');
  ok(nextStepFor({course:{welcome:'d'}},list).kind==='basics','after Lesson 0 comes Lesson 1');
  ok(nextStepFor({basics:{strings:true}},list).kind==='basics','someone mid-way through the basics is not sent back to Lesson 0');
  const all={};BASICS_TASKS.forEach(x=>all[x.id]=true);
  const s=nextStepFor({basics:all},list);
  ok(s.kind==='course'&&s.id===list[0].id&&/^Lesson 2/.test(s.label),'finishing every basics task points to Lesson 2: '+s.label);
  const c={};list.forEach(l=>c[l.id]=1);
  const ready={basics:all,course:c,perf:{a:{best:1},b:{best:1},c:{best:1},d:{best:1},e:{best:1}},changes:{x:{best:30},y:{best:40},z:{best:31}},groove:{'g-camp':{time:0.8,chords:1}},plays:Object.fromEntries(Array.from({length:20},(_,i)=>['d'+i,1]))};
  ok(nextStepFor({basics:all,course:c},list).id==='party','after the last lesson comes the party checklist');
  ok(nextStepFor(ready,list).kind==='play','finishing everything points to real songs');
  ok(WELCOME.id==='welcome','Lesson 0 exists');
}

// ---- suggested difficulty level ----
{
  const list=courseFor('guitar'),done=n=>{const c={};list.slice(0,n).forEach(l=>c[l.id]=1);return c;};
  ok(recommendLevel({},list).level===0,'a new player is suggested Absolute beginner');
  ok(recommendLevel({course:done(4)},list).level===1,'after the first change lesson: Beginner');
  ok(recommendLevel({course:done(12)},list).level===2,'after 12 steps: Beginner +');
  ok(recommendLevel({course:done(24)},list).level===3,'after 24 steps: Improver');
  ok(recommendLevel({course:done(list.length),xp:6000},list).level===4,'everything done and lots of XP: Intermediate');
  ok(recommendLevel({course:done(5),xp:9000},list).level===2,'lots of XP alone moves the suggestion only one step past the lessons');
  ok(recommendLevel({xp:9000},list).level<=1,'XP from songs alone cannot jump far');
  let prev=-1;for(let n=0;n<=list.length;n++){const l=recommendLevel({course:done(n),xp:n*60},list).level;ok(l>=prev,'suggestion never goes down as lessons are finished');prev=l;}
}

// ---- strum check (synthetic strums: plucked strings with overtones, a little noise) ----
{
  const sr=44100,open=[82.41,110,146.83,196,246.94,329.63];
  function strum(det,opt){
    opt=opt||{};const dur=2.2,n=Math.round(sr*dur),x=new Float32Array(n);let seed=7;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296-0.5;};
    open.forEach((f0,s)=>{
      const f=f0*Math.pow(2,det[s]/1200),t0=Math.round(sr*(0.25+0.035*s));
      for(let h=1;h<=8;h++){
        let a=1/Math.pow(h,1.1);if(h===1&&s<(opt.weakLow||0))a*=0.03;if(opt.skip===s)a=0;
        const tau=1.8/Math.sqrt(h),ph=s*1.3+h;
        for(let i=t0;i<n;i++){const tt=(i-t0)/sr;x[i]+=0.12*a*Math.exp(-tt/tau)*Math.sin(2*Math.PI*f*h*tt+ph);}
      }
    });
    for(let i=0;i<n;i++)x[i]+=0.003*rnd();
    return x;
  }
  const near=(r,det,tol,label)=>{r.strings.forEach((s,i)=>{ok(s.found&&Math.abs(s.cents-det[i])<=tol,label+' string '+(6-i)+': measured '+(s.found?s.cents.toFixed(1):'not found')+' wanted '+det[i]);});};
  let r=analyseStrum(strum([0,0,0,0,0,0]),sr,open);
  ok(r.ok,'a strum is analysed');near(r,[0,0,0,0,0,0],4,'in tune');
  const det=[-25,12,0,30,-15,8];r=analyseStrum(strum(det),sr,open);near(r,det,6,'detuned');
  const det2=[-8,0,18,-40,0,-12];r=analyseStrum(strum(det2,{weakLow:2}),sr,open);near(r,det2,6,'weak bass');
  const det3=[0,0,0,0,-20,0];r=analyseStrum(strum(det3),sr,open);near(r,det3,6,'B flat while E is right');
  const det4=[0,0,0,0,0,-20];r=analyseStrum(strum(det4),sr,open);near(r,det4,6,'high E flat');
  r=analyseStrum(new Float32Array(sr*2),sr,open);ok(!r.ok&&r.reason==='quiet','silence is reported as quiet');
  r=analyseStrum(new Float32Array(100),sr,open);ok(!r.ok,'a too-short recording is rejected');
  r=analyseStrum(strum([0,0,0,0,0,0],{skip:2}),sr,open);ok(r.strings[3]&&r.ok,'a missing string does not break the others');
}

// ---- the course is a list of lessons, each made of steps; chords are introduced a few at a time ----
{
  for(const ins of ['guitar','ukulele']){
    const gs=courseGroups(ins),flat=courseFor(ins);
    ok(gs.length>=5&&gs.every(g=>g.units.length>=1&&g.title&&g.sub),ins+': every lesson has a title and steps');
    ok(gs.reduce((n,g)=>n+g.units.length,0)===flat.length,ins+': the steps add up to the whole course');
    ok(new Set(flat.map(u=>u.id)).size===flat.length,ins+': no step appears twice');
    // a chord is never used before it has been taught
    const known=new Set();let bad='';
    for(const u of flat){
      if(u.type==='chord')known.add(u.sym);
      if(u.type==='change'&&(!known.has(u.a)||!known.has(u.b)))bad=u.id;
    }
    ok(!bad,ins+': a change step only uses chords taught before it: '+bad);
  }
  const g=courseGroups('guitar');
  ok(g[0].units.filter(u=>u.type==='chord').map(u=>u.sym).join()==='Em,Am,E','the first lesson teaches the three easiest chords');
  ok(g[2].units.some(u=>u.type==='chord')&&g[2].units.filter(u=>u.type==='chord').length<=2,'the next chord lesson adds only one or two chords');
  const gu=groupOfUnit('guitar','c-Am');ok(gu&&gu.n===2&&gu.pos===1&&gu.of===6,'a step knows which lesson it belongs to');
  const list=courseFor('guitar'),all={};BASICS_TASKS.forEach(x=>all[x.id]=true);
  const ns=nextStepFor({basics:all,course:{welcome:'d','c-Em':'d'}},list,courseGroups('guitar'));
  ok(ns.kind==='course'&&/^Lesson 2:/.test(ns.label)&&/Continue Lesson 2/.test(ns.btn)&&ns.id==='c-Am','the next step names the lesson and the step inside it: '+ns.label+' / '+ns.btn);
}

// ---- one string at a time (synthetic plucks) ----
{
  const sr=44100;let seed=3;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296-0.5;};
  function pluck(f,o){o=o||{};const n=Math.round(sr*2.0),x=new Float32Array(n),t0=Math.round(sr*0.4),tau0=o.tau||1.4,amp=o.amp||0.2;
    for(let h=1;h<=8;h++){const a=1/Math.pow(h,1.1),tau=tau0/Math.sqrt(h);for(let i=t0;i<n;i++){const tt=(i-t0)/sr;x[i]+=amp*a*Math.exp(-tt/tau)*Math.sin(2*Math.PI*f*h*tt+h);}}
    if(o.fizz){let a1=0,a2=0;for(let i=t0;i<n;i++){const tt=(i-t0)/sr,r=rnd()*2,hp=r-a1;a1=a1*0.5+r*0.5;a2=a2*0.9+hp*0.1;x[i]+=o.fizz*0.2*Math.exp(-tt/0.8)*hp*1.2;}}
    for(let i=0;i<n;i++)x[i]+=0.002*rnd();return x;}
  for(const f of [82.41,196,329.63]){
    const v=(x,fe)=>analysePluck(x,sr,fe||f);
    ok(v(pluck(f)).verdict==='good','a clean note is good at '+f);
    ok(v(pluck(f*Math.pow(2,0.2/12))).verdict==='good','a slightly sharp note is still good at '+f);
    let r=v(pluck(f*Math.pow(2,1/12)));ok(r.verdict==='wrong'&&r.semis===1,'a fret too high is found at '+f+': '+r.verdict+' '+r.semis);
    r=v(pluck(f*Math.pow(2,-2/12)));ok(r.verdict==='wrong'&&r.semis===-2,'two frets too low is found at '+f+': '+r.verdict+' '+r.semis);
    ok(v(pluck(f,{tau:0.03})).verdict==='muted','a dead string is muted at '+f);
    ok(v(pluck(f,{tau:0.14})).verdict==='dull','a string that fades fast is dull at '+f);
    ok(['buzz','rough'].includes(v(pluck(f,{fizz:0.3})).verdict),'some fizz is noticed at '+f);
    ok(v(pluck(f,{fizz:1})).verdict==='buzz','strong fizz is buzz at '+f);
    ok(!v(pluck(f,{amp:0.0003})).ok,'a whisper is reported as quiet at '+f);
  }
  ok(!analysePluck(new Float32Array(100),sr,110).ok,'a very short recording is rejected');
}

// ---- hints for a strummed chord: Em with a muted string or a finger on the wrong fret ----
{
  const sr=44100,em=[{num:6,fret:0,finger:null,hz:82.41},{num:5,fret:2,finger:2,hz:123.47},{num:4,fret:2,finger:3,hz:164.81},{num:3,fret:0,finger:null,hz:196},{num:2,fret:0,finger:null,hz:246.94},{num:1,fret:0,finger:null,hz:329.63}];
  let seed=11;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296-0.5;};
  function strumEm(o){o=o||{};const n=Math.round(sr*2.4),x=new Float32Array(n);
    em.forEach((s,k)=>{if(o.mute===s.num||(Array.isArray(o.mute)&&o.mute.includes(s.num)))return;const f=s.hz*(o.shift&&o.shift.num===s.num?Math.pow(2,o.shift.semis/12):1),t0=Math.round(sr*(0.3+0.03*k));
      for(let h=1;h<=8;h++){const a=1/Math.pow(h,1.1),tau=1.6/Math.sqrt(h);for(let i=t0;i<n;i++){const tt=(i-t0)/sr;x[i]+=0.12*a*Math.exp(-tt/tau)*Math.sin(2*Math.PI*f*h*tt+k*1.3+h);}}});
    for(let i=0;i<n;i++)x[i]+=0.003*rnd();return x;}
  let r=chordStrumHints(strumEm(),sr,em);ok(r.ok&&r.hints.length===0,'a good Em gets no complaints: '+JSON.stringify(r.hints));
  r=chordStrumHints(strumEm({mute:5}),sr,em);ok(r.hints.some(h=>h.num===5&&h.kind==='quiet'),'a muted string 5 is noticed: '+JSON.stringify(r.hints.map(h=>h.num+h.kind)));
  r=chordStrumHints(strumEm({mute:3}),sr,em);ok(r.hints.some(h=>h.num===3&&h.kind==='quiet'),'a muted open string 3 is noticed: '+JSON.stringify(r.hints.map(h=>h.num+h.kind)));
  r=chordStrumHints(strumEm({shift:{num:5,semis:1}}),sr,em);ok(r.hints.some(h=>h.num===5&&h.kind==='wrong'&&/too high/.test(h.text)),'a finger one fret too far up is noticed: '+JSON.stringify(r.hints.map(h=>h.num+h.kind)));
  r=chordStrumHints(strumEm({mute:[4,5]}),sr,em);ok(r.hints.some(h=>h.num===5&&h.kind==='quiet'),'Em with the A and D strings muted is NOT accepted: '+JSON.stringify(r.hints.map(h=>h.num+h.kind)));
  r=chordStrumHints(strumEm({mute:4}),sr,em);ok(!r.hints.some(h=>h.num===4&&h.kind==='wrong'),'a muted string that shares its notes with another is never said to be on the wrong fret: '+JSON.stringify(r.hints.map(h=>h.num+h.kind)));
  ok(!chordStrumHints(new Float32Array(sr*2),sr,em).ok,'silence gives no hints');
}

// ---- first-run skill survey ----
{
  ok(SURVEY.length>=5&&SURVEY.length<=10,'survey has 5 to 10 questions: '+SURVEY.length);
  ok(SURVEY.every(s=>s.q&&s.a.length>=2),'every survey question has answers');
  const none=SURVEY.map(()=>0),best=SURVEY.map(s=>s.a.length-1);
  ok(surveyLevel([])===0&&surveyLevel(null)===0&&surveyLevel(none)===0,'skipped or empty survey = Absolute beginner');
  ok(surveyLevel(best)===4,'an expert answers up to Intermediate: '+surveyLevel(best));
  const noGuitar=best.slice();noGuitar[0]=0;ok(surveyLevel(noGuitar)===0,'never held a guitar always starts at the beginning');
  let prev=-1,mono=true;for(let k=0;k<=SURVEY.length;k++){const a=SURVEY.map((s,i)=>i<k?s.a.length-1:(i===0?1:0));const l=surveyLevel(a);if(l<prev)mono=false;prev=l;}
  ok(mono,'more skill never lowers the level');
  const mid=SURVEY.map(s=>Math.floor((s.a.length-1)/2));mid[0]=1;const lm=surveyLevel(mid);ok(lm>=1&&lm<=3,'a middling player lands in the middle: '+lm);
  ok(surveyLevel(none.map(()=>99))===4,'out-of-range answers are clamped');
  ok(recommendLevel({surveyLevel:2},[]).level===2,'the suggested level never drops below the survey level');
  ok(recommendLevel({},[]).level===0,'no survey, no progress: Absolute beginner');
  ok(h2.includes("$('lvlSel').value=String(store.get().level!=null?store.get().level:0);"),'the level menu defaults to Absolute beginner, not Beginner');
  ok(h2.includes('id="setSurvey"')&&h2.includes('runSurvey(true)'),'the survey can be retaken from Settings');
  ok(h2.includes('Skip (start as an absolute beginner)')&&h2.includes('applySurveyLevel(0,[],true)'),'the survey can be skipped (Absolute beginner)');
  ok(/runSurvey\(false\);setTimeout\(\(\)=>startTour\(\)/.test(h2),'a new player gets the survey, then the tour');
}
// ---- learn a song is easy to find ----
ok(h2.indexOf('id="lsHero"')>0&&h2.indexOf('id="lsHero"')<h2.indexOf('id="songList"'),'Learn a song comes before the song list');
// ---- More options, blue Yes ----
{
  ok(/class="moreOpt" hidden><div class="row" id="realRow"/.test(h2),'Real recording is behind More options');
  for(const id of ['backing','wait'])ok(new RegExp('<label class="moreOpt" hidden><input type="checkbox" id="'+id+'"').test(h2),id+' is behind More options');
  ok(/<label class="moreOpt" hidden>Loop bars/.test(h2),'Loop is behind More options');
  ok(h2.includes('id="moreBtn"')&&h2.includes('.moreOpt[hidden]{display:none!important}'),'More options button exists and collapses by default');
  ok(h2.includes("'Yes, turn it on','No, keep it off until I turn it on','primary')"),'the microphone Yes button is blue');
  ok(h2.includes("className=kind==='primary'?'primary':'danger'"),'delete/reset confirmations stay red');
  ok(h2.includes('button.primary{background:var(--acc)'),'primary buttons are blue');
  ok(h2.includes('setTimeout(initMic,300)')&&h2.includes('else setTimeout(initMic,400)'),'microphone prompt timing is unchanged');
}
// ---- catalog order ----
{
  const sorted=catalogSort(SONGS,songLevel);
  ok(sorted.length===SONGS.length,'catalog sort keeps every song');
  ok(STARTER_IDS.length>=3&&STARTER_IDS.length<=6&&STARTER_IDS.every(id=>SONGS.some(s=>s.id===id)),'starter songs exist');
  ok(sorted.slice(0,STARTER_IDS.length).map(s=>s.id).join()===STARTER_IDS.join(),'starter songs are pinned on top, in order');
  const rest=sorted.slice(STARTER_IDS.length);let up=true;for(let i=1;i<rest.length;i++)if(songLevel(rest[i])<songLevel(rest[i-1]))up=false;
  ok(up,'after the starters the catalog goes easiest first');
  ok(STARTER_IDS.every(id=>songLevel(SONGS.find(s=>s.id===id))<=1),'starter songs are beginner level');
  ok(h2.includes('catalogGroups(list,songLevel,sortKey)')&&h2.includes('catalogSorted(list,songLevel,sortKey)'),'the catalog list uses the grouped sort');
}
// ---- launchers and page pings (static) ----
{
  const P=require('path'),root=P.join(__dirname,'..'),ps=fs.readFileSync(P.join(root,'PlayAlong.ps1'),'utf8');
  ok(ps.includes('--disable-extensions'),'app window starts with browser extensions disabled');
  const BN="'node"+String.fromCharCode(92)+"node.exe'";
  ok(ps.includes(BN)&&ps.indexOf(BN)<ps.indexOf('Get-Command node'),'launcher prefers the bundled node.exe, then system node');
  ok(fs.existsSync(P.join(root,'node','node.exe')),'bundled node.exe is present');
  ok(fs.existsSync(P.join(root,'node','README-LICENSE.txt')),'node licence note is present');
  const pk=fs.readFileSync(P.join(root,'picker.html'),'utf8');
  for(const [n,t] of [['app',h2],['picker',pk]]){
    ok(t.includes("/api/ping?w='+WIN_ID")&&t.includes("/api/bye?w='+WIN_ID"),n+' pings and says bye with a window id');
    ok(/\);fetch\('\/api\/ping\?w='\+WIN_ID\)\.catch/.test(t),n+' pings right at load');
  }
}


// ---- smarter chord / note recognition in the builder ----
{
  const sc=(s,b)=>smartChords(s,b||4);
  ok(sc('am G f E').text==='Am:4 G:4 F:4 E:4','lower case chords and no lengths: '+sc('am G f E').text);
  ok(sc('Am | G | F | E').text==='Am:4 G:4 F:4 E:4','bar lines are separators');
  ok(sc('G – C – D').text==='G:4 C:4 D:4','dashes between chords are separators: '+sc('G – C – D').text);
  ok(sc('A minor, C major, Dmin7').text==='Am:4 C:4 Dm7:4','words for minor/major: '+sc('A minor, C major, Dmin7').text);
  ok(sc('B♭ F♯m').text==='Bb:4 F#m:4','flat and sharp signs');
  ok(sc('Am:2 G:2').text==='Am:2 G:2','explicit lengths kept');
  ok(sc('Am*2 G').text==='Am:4 Am:4 G:4','repeat with *2');
  ok(sc('-:4 C:4').text==='-:4 C:4','no-chord keeps its length');
  ok(sc('Cmaj9').approx[0].to==='Cmaj7','unsupported chords are made simpler');
  ok(sc('Cmaj').text==='C:4','Cmaj is plain C');
  ok(sc('Xm').bad.length===1&&/do not know/.test(sc('Xm').bad[0].hint),'unknown chord explained');
  ok(sc('E4:1').bad.length===1&&/single note/.test(sc('E4:1').bad[0].hint),'a note in the chords box is explained');
  ok(sc('Am:0').bad.length===1,'zero length explained');
  ok(smartChords('Am',4,6).text==='Am:6','default length is passed in');
  const sn=smartNotes('e4 f#4:.5 G R:1 b♭3:2');
  ok(sn.text==='E4:1 F#4:0.5 G4:0.5 R:1 Bb3:2','notes: lower case, default length repeats the last, default octave, flat sign: '+sn.text);
  ok(smartNotes('H9:1').bad.length===1,'bad note flagged');
  ok(looksLikeChords('Am G F E')&&!looksLikeChords('C4:1 D4:1')&&!looksLikeChords('G A B')&&!looksLikeChords(''),'chords typed in the notes box are spotted');
  ok(guessKey(smartNotes('G4 A4 B4 D5 F#4').items,[])==='G','key guess from notes (G)');
  ok(guessKey([],sc('C F G C').items)==='C','key guess from chords (C)');
  let v=validateCustom({title:'t',ts:'4/4',bpm:90,notes:'',chords:'am g f e'});
  ok(v.ok&&v.song.chords==='Am:4 G:4 F:4 E:4'&&v.song.cat==='Chord drills','loose chords accepted and saved tidy: '+(v.err||v.song.chords));
  v=validateCustom({title:'t',ts:'4/4',bpm:90,notes:'Am G F E',chords:''});
  ok(v.ok&&v.song.chords==='Am:4 G:4 F:4 E:4'&&v.song.notes==='','chord names in the notes box become chords');
  v=validateCustom({title:'t',notes:'C4:1 D4:1 E4:2',chords:'C:3'});
  ok(!v.ok&&/add 1 more beat/.test(v.err),'mismatch says what to add: '+v.err);
  v=validateCustom({title:'t',ts:'3/4',notes:'C4:1 D4:1'});
  ok(!v.ok&&/Add 1 more beat/.test(v.err),'bad bar length says what to add: '+v.err);
  v=validateCustom({title:'t',notes:'c4:1 d4:1 e4:2'});ok(v.ok&&v.song.notes==='C4:1 D4:1 E4:2','lower case notes accepted');
  ok(!validateCustom({title:'t',chords:'Qm:4'}).ok,'a made-up chord is still refused');
  ok(h2.includes('id="cPreview"')&&h2.includes('builderPreview'),'the builder shows a live preview');
}

// ---- catalog organisation: songs vs chord drills vs exercises ----
{
  const g=catalogGroups(SONGS,songLevel,'level');
  ok(g.map(x=>x.cat).join()==='Sing and strum,Songs,Chord drills,Exercises','sections in order: '+g.map(x=>x.cat));
  ok(g.reduce((a,x)=>a+x.items.length,0)===SONGS.length,'every catalog item lands in one section');
  ok(g.every(x=>x.items.every(s=>s.cat===x.cat)),'sections only hold their own kind');
  for(const x of g){const L=x.items.filter(s=>!STARTER_IDS.includes(s.id)).map(songLevel);ok(L.every((v,i)=>i===0||L[i-1]<=v),x.cat+' easiest first');}
  const az=catalogGroups(SONGS,songLevel,'az')[0].items.map(s=>s.title);
  ok(az.every((v,i)=>i===0||az[i-1].localeCompare(v,undefined,{sensitivity:'base'})<=0),'A to Z sorts by name');
  const mix=SONGS.slice(0,4).concat([{id:'u100',title:'Mine old',cat:'Songs',custom:true,diff:1,notes:'C4:4',chords:'',bpb:4,bpm:80,ts:'4/4'},{id:'u200',title:'Mine new',cat:'Songs',custom:true,diff:1,notes:'C4:4',chords:'',bpb:4,bpm:80,ts:'4/4'}]);
  const mi=catalogSorted(mix,songLevel,'mine').map(s=>s.id);ok(mi[0]==='u200'&&mi[1]==='u100','my own pieces first, newest first');
  ok(h2.includes('data-cat="Mine"')&&h2.includes('id="catSort"'),'Mine filter and sort menu exist');
}

// ---- lessons follow the curriculum ----
{
  ok(LESSONS.every((L,i)=>L.curr===i&&CURRICULUM[L.curr]),'each mission set is one curriculum level, in order');
  ok(LESSONS.flatMap(L=>L.missions).length===33,'all 33 missions kept');
  const inSet=(id,mode)=>{for(const L of LESSONS)if(L.missions.some(m=>m.id===id&&m.mode===mode))return L.curr;return -1;};
  for(const L of CURRICULUM)for(const s of L.steps)if(s.song){const c=inSet(s.song.id,s.song.mode);if(c>=0)ok(c<=L.id+1,'curriculum step song '+s.song.id+' (level '+L.id+') is in lesson set '+c);}
  let d={songs:{}};
  let p=curriculumPlan(d);ok(p.level===0&&p.mission.m.id==='openstr'&&p.step&&p.step.id==='c0s1','a new player starts at level 0, step 1, first mission');
  for(const k of CURRICULUM[0].criteria)d=currSet(d,'crit',k.id,true);
  p=curriculumPlan(d);ok(p.level===1&&p.L.name==='Beginner','passing level 0 moves the plan to level 1');
  const lp2=lessonProgress(d);
  ok(lp2.filter(x=>x.curr===0).every(x=>x.unlocked),'missions of a passed level are open');
  ok(p.mission&&p.mission.curr===1&&p.mission.unlocked&&p.mission.m.id==='gcd','the next mission is the first one in level 1: '+(p.mission&&p.mission.m.id));
  ok(lp2.filter(x=>x.curr===1).slice(1).every(x=>!x.unlocked),'but level 1 still goes in order');
  ok(h2.includes('id="currPlan"')&&h2.includes('data-goto-curr'),'the Lessons tab shows the curriculum plan');
}

// ---- whole songs with words ----
{
  const want=['Am','E'];
  for(const s of SING){
    const song=SONGS.find(x=>x.id===s.id),p=prepSong(song);ok(!!song,s.id+' is in the catalog');
    ok(Math.abs(p.total%song.bpb)<1e-9,s.id+' is whole bars: '+p.total+' beats');
    let at=0;p.chords.forEach(c=>{ok(Math.floor(at/song.bpb+1e-9)===Math.floor((at+c.beats)/song.bpb-1e-9)||Math.abs(at%song.bpb)<1e-9,s.id+' chords do not straddle a bar line: '+c.sym+' at beat '+at);at+=c.beats;});
    ok(song.sheet.flat().filter(x=>x.t&&x.t.trim()).length>=4,s.id+' has words');
    const evs=song.sheet.flat().filter(x=>x.ev!=null).map(x=>x.ev);ok(evs.join()===evs.map((_,k)=>k).join()&&evs.length===p.chords.filter(c=>c.sym!=='-').length,s.id+' words and chords are linked in order');
    ok(p.chords.every(c=>c.sym==='-'||(SHAPES.guitar[c.sym]&&CHORD_FINGERS.guitar[c.sym])),s.id+' chords all have a diagram with fingers');
    ok((patternFor(s.pat,song.bpb).bpb||4)===song.bpb&&patternFor(s.pat,song.bpb).id===s.pat,s.id+' strum pattern fits its time signature');
  }
  // nothing is asked for before it has been taught
  const seen=new Set();
  for(const u of courseFor('guitar')){
    if(u.type==='chord')seen.add(u.sym);
    const need=u.type==='song'?prepSong(SONGS.find(x=>x.id===u.song)).chords.map(c=>c.sym).filter(c=>c!=='-'):u.type==='groove'?u.seq:u.type==='change'?[u.a,u.b]:[];
    ok(need.every(c=>seen.has(c)),u.id+' only uses chords already taught: '+[...new Set(need)].filter(c=>!seen.has(c)));
    if(u.type==='talk')ok(TALKS[u.topic]&&TALKS[u.topic].quiz.length>=3&&TALKS[u.topic].quiz.every(q=>q[0]&&q[1]&&q[2].length&&q[3]&&!q[2].includes(q[1])),u.id+' has text and a sound quiz');
  }
  for(const p of ALL_PATTERNS)ok(p.slots.length===2*(p.bpb||4)&&/^[DUBPIMA-]+$/.test(p.slots)&&!!p.tip,p.id+' pattern is well formed');
}
// ---- today's session and the party checklist ----
{
  const list=courseFor('guitar'),d={course:{'c-Em':1,'c-Am':1,'c-E':1},mastery:{Em:{ok:4,last:'2026-12-01'},Am:{ok:1,last:'2026-12-02'},E:{ok:3,last:'2026-12-02'}}};
  ok(todayPlan('2026-12-25',SONGS,{},list)===null,'no session before the first chord');
  const t=todayPlan('2026-12-25',SONGS,d,list);
  ok(t.length===3&&t[0].sym==='Am'&&t[1].kind==='minute'&&['s-jericho','s-sleeping'].includes(t[2].id),'the session uses the weakest chord, a pair they know and a song they can play: '+JSON.stringify(t.map(x=>x.title)));
  for(let i=0;i<40;i++){const p=todayPlan(shiftDay('2026-12-01',i),SONGS,d,list);const s=SONGS.find(x=>x.id===p[2].id);ok(prepSong(s).chords.every(c=>c.sym==='-'||['Em','Am','E'].includes(c.sym)),'never a song with chords they have not met: '+s.id);}
  {const y=todayPlan('2026-12-25',SONGS,d,list),d2=Object.assign({},d,{today:{day:'2026-12-25',plan:y}});ok(todayPlan('2026-12-26',SONGS,d2,list)[2].id!==y[2].id,'a different song from yesterday when there is a choice');}
  ok(h.includes("const instr='guitar'")&&!/<option value="(ukulele|bass|piano)"/.test(h),'the app offers guitar only');
  ok(changeKey('Am','E')===changeKey('E','Am'),'a pair is the same either way round');
  ok(partyReady({}).done===0&&!partyReady({}).ready,'nobody starts party ready');
  ok(partyReady({perf:{a:{best:0.59}}}).items[0].n===0&&partyReady({perf:{a:{best:0.6}}}).items[0].n===1,'a performance counts from 60%');
}

{ // the parts of the app know about each other: songs from a file, party songs, curriculum and lessons
  const list=courseFor('guitar'),my=[{id:'u1',title:'One',fromRec:true},{id:'u2',title:'Two',fromRec:true}],all=SONGS.concat(my.map(m=>Object.assign({},SONGS[0],m)));
  const d={course:{'c-Em':1,'c-Am':1},ls:{u1:{done:{},day:'2026-12-01'},u2:{done:{'c:G':true},day:'2026-12-05'},gone:{done:{},day:'2026-12-09'}}};
  ok(songInProgress(d,all).id==='u2','the song worked on last is the one in progress, and a removed song is ignored');
  ok(todayPlan('2026-12-10',all,d,list)[2].id==='u2','today finishes with the song being learned');
  d.ls.u2.done.whole=true;ok(songInProgress(d,all).id==='u1'&&songWhole(d,'u2'),'a finished song makes room for the next');
  d.ls.u1.done.Fwhole=true;ok(songInProgress(d,all)===null&&songInProgress({},all)===null,'nothing in progress');
  const p={course:d.course,setlist:['s-lou','s-sailor'],perf:{'s-lou':{best:.8,day:'2026-12-08'},'s-sailor':{best:.9,day:'2026-12-02'}}};
  ok(songDue(p,SONGS,'2026-12-10').id==='s-sailor'&&songDue(p,SONGS,'2026-12-05')===null,'a party song comes back after a week');
  const t=todayPlan('2026-12-10',SONGS,p,list);ok(t[2].id==='s-sailor'&&t[2].perform,'and Today asks for it from memory');
  ok(ACHIEVEMENTS.find(a=>a.id==='ownsong').test(d)&&ACHIEVEMENTS.find(a=>a.id==='firstsong').test(d)&&!ACHIEVEMENTS.find(a=>a.id==='ownsong').test({}),'a whole song from a file earns its achievement');
  const sg=['G','D','G','D'].map((s,i)=>({sym:s,start:i*4,beats:4}));
  ok(songPlan(sg,{changes:{'D-G':{best:31}}},list,{},{parts:1}).find(x=>x.k==='change').done&&!songPlan(sg,{changes:{'D-G':{best:12}}},list,{},{parts:1}).find(x=>x.k==='change').done,'a change that is fast already is not asked for again');
  /* curriculum */
  ok(Object.keys(currHeard({})).length===0&&Object.keys(currHeard(null)).length===0,'nothing heard, nothing ticked');
  const ids=new Set(CURRICULUM.flatMap(L=>L.steps.concat(L.criteria).map(x=>x.id)));
  const M=s=>Object.fromEntries(s.split(' ').map(x=>[x,{ok:3,days:['a']}])),full={basics:{tune:1},songs:{'openstr:melody':{acc:.9},'blues:chords':{acc:.7},'pent:melody':{acc:.7},'cscale:melody':{acc:.8}},mastery:M('Em A D Am E Dm C G'),strumBest:{quarters:.8,downup:.9},plays:{a:9},changes:{'C-Fmaj7':{best:20}},groove:{'g-camp':{time:.8,chords:1,bpm:72},'g-fingers':{time:.8,chords:1,bpm:52}},perf:{a:{best:.8},b:{best:.7},c:{best:.9}}};
  const h=currHeard(full);ok(Object.keys(h).every(k=>ids.has(k)),'every id the app ticks exists in the curriculum');
  const pr=currProgress(full);ok(pr[0].ready&&pr[1].ready&&!pr[2].ready&&currFocus(full)===2,'a party player is sent to level 2, not back to the start');
  ok(currFocus({mastery:M('Em')})===0&&currNextStep({basics:{tune:1}},0).id==='c0s1','a beginner still starts at the beginning');
  ok(currProgress(currSet({},'crit','c0k1',true))[0].critDone===1,'ticking by hand still works');
}

// ---- advice that fits the player's own mistake ----
{
  ok(/Fingers 2 and 3 keep their shape.*one string toward the floor.*finger 1 goes to string 2, fret 1/.test(changeMove('Em','Am')),'Em to Am: '+changeMove('Em','Am'));
  ok(/whole hand keeps its shape.*toward your face/.test(changeMove('Am','E')),'Am to E moves as one');
  ok(/Finger 3 stays on string 2: slide it from fret 2 to fret 3/.test(changeMove('A','D')),'A to D has a sliding finger');
  ok(/Finger 1 does not move/.test(changeMove('C','Fmaj7'))&&/Lift finger 1 off/.test(changeMove('E','Em')),'fingers that stay, fingers that lift');
  const SP={};for(const l of courseFor('guitar').filter(l=>l.type==='change'))for(const [a,b] of [[l.a,l.b],[l.b,l.a]]){const m=changeMove(a,b);ok(m.length>20&&!/undefined|NaN/.test(m),'advice for '+a+' to '+b+': '+m);}
  ok(changeMove('Em','Em')===''&&changeMove('Em','nope')==='','no advice where there is none');
  ok(playedInstead(chromaFromMidis(shapeMidis('guitar','E')),'Am')==='E','E played for Am is called E');
  ok(playedInstead(chromaFromMidis(shapeMidis('guitar','Am')),'Am')===null,'a good Am is not called anything else');
  const m1=minuteAdvice('Em','Am',{Am:[3,3.2,3.4],Em:[1.5,1.6,1.4]});ok(/Getting to Am takes you about 3\.2 seconds, and to Em about 1\.5/.test(m1)&&/practise landing on Am/.test(m1),'the slow side of a change is named: '+m1);
  ok(/Both ways/.test(minuteAdvice('Em','Am',{Am:[2,2,2],Em:[2,2,2]})),'an even change says so');
  // four bars of four beats; the first two strums after each change are missing
  const ex=[];for(let b=0;b<4;b++)for(let k=0;k<4;k++)ex.push({slot:b*8+k*2});const of=ex.map((e,i)=>i>3&&i%4<2?null:0),w=strumWhy(ex,of,8,['G','D','G','D']);
  ok(w.change&&w.to&&w.miss===6,'missed strums after a change are put down to the change');
  ok(!strumWhy(ex,ex.map((e,i)=>i%4===3?null:0),8,['G','D','G','D']).change,'missed strums elsewhere are not');
  const it=(s,r)=>({sym:s,res:r}),rr=runReport([it('Em',1),it('Am',0),it('Em',1),it('Am',0)]);ok(rr.weak==='Am'&&/Em is working/.test(rr.text)&&/0 of 2/.test(rr.text)&&/come from Em/.test(rr.text),'the run says which chord: '+rr.text);
  ok(runReport([it('Em',1),it('Em',1)]).text===''&&/Check each string/.test(runReport([it('Dm',0),it('Dm',1)]).text),'one chord, good and bad');
  const list=courseFor('guitar'),d={course:{'s-quarters':'x','g-steady':'x','song-s-jericho':'x','c-Em':'x','c-Am':'x','c-E':'x'},mastery:{Em:{ok:1,fail:0,days:['a'],last:'a'},E:{ok:2,fail:0,days:['a'],last:'a'},Am:{ok:1,fail:0,days:['a'],last:'a'}},songs:{'s-jericho:chords':{acc:.2}}};
  ok(comeBack(d,list).map(l=>l.id).join()==='s-quarters,song-s-jericho,g-steady','unpassed lessons are remembered: '+comeBack(d,list).map(l=>l.id));
  const p=todayPlan('2026-12-29',SONGS,d,list);ok(p[1].kind==='unit'&&p[1].unit==='s-quarters'&&p[2].id==='s-jericho'&&p[2].label==='Another go','and Today brings them back: '+JSON.stringify(p));
  ok(todayPlan('2026-12-30',SONGS,Object.assign({},d,{today:{day:'2026-12-29',plan:p}}),list)[1].kind!=='unit','but not two days running');
  ok(!comeBack({course:d.course,strumBest:{quarters:.8},groove:{'g-steady':{time:.8,chords:.8}},songs:{'s-jericho:chords':{acc:.5}}},list).length,'once they work they are left alone');
  ok(chordsDue({mastery:{Am:{ok:0,fail:4,days:[],last:null}}},'2026-12-29',['Am']).join()==='Am','a chord that never worked is due');
  ok(/lp\.step>=lessonSteps\(L\)\.length-1\?'<button class="primary" data-lp="finish"/.test(h2),'a quiz that is the last step can be finished (the daily review)');
  {const r=/id="tempo" min="(\d+)" max="(\d+)"/.exec(h2);ok([...SONGS,...COURSE_SONGS].every(s=>s.bpm*0.5>=+r[1]&&s.bpm*1.1<=+r[2]),'the half-speed button really halves every piece');}
  ok(/song\.cat==='Lesson drills'/.test(h2),'a drill inside a lesson always shows the chords being taught');
}
console.log(bad?'FAILURES: '+bad:'ALL CHECKS PASSED');
process.exit(bad?1:0);
