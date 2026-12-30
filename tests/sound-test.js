/* Listening tests with a realistic guitar: plucked-string synthesis with overtones, uneven strings, small tuning errors, body tone, a microphone that
   loses bass, and room noise. Clean sine tones hide problems that real strings cause, so everything that listens is checked here.   node tests/sound-test.js */
const fs=require('fs'),path=require('path');
const {guitar,sr,OPEN}=require('./guitar-model.js');
const h=fs.readFileSync(path.join(__dirname,'..','playalong.html'),'utf8'),code=h.split('/* ===CORE-START===')[1].split('/* ===CORE-END===')[0].replace(/^[^\n]*\n/,'');
const A=new Function(code+';return {SHAPES,chromaFromBuffer,chordHit,chordStrumHints,analyseStrum,analysePluck,midiToFreq};')();
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++;};
const SY=['Em','Am','E','A','D','Dm','C','G','Dsus2','Cadd9','Em7','Fmaj7','F'];
const strings=s=>[...A.SHAPES.guitar[s]].map((c,i)=>c==='x'?null:{i,num:6-i,fret:+c,finger:null,hz:A.midiToFreq(OPEN[i]+ +c)}).filter(Boolean);
{ // the right chord is recognised, the wrong one is not
  let hit=0,n=0,wrong=0,m=0;
  for(let g=1;g<=5;g++){const G=guitar(g);for(const p of SY){const x=G.strum(A.SHAPES.guitar[p],1.4);for(const t of [0.15,0.35,0.6]){const a=Math.round(sr*(0.35+t)),c=A.chromaFromBuffer(x.slice(a,a+8192),sr,{gate:0.002});if(!c)continue;
    for(const q of SY){const v=A.chordHit(c,q);if(q===p){n++;hit+=v;}else{m++;wrong+=v;}}}}}
  ok(hit/n>0.95,'right chord recognised '+hit+' of '+n);ok(wrong/m<0.04,'wrong chord accepted '+wrong+' of '+m);
}
{ // string by string
  let refused=0,n=0,caught=0,judged=0,other=0;
  for(let g=40;g<43;g++){const G=guitar(g);for(const s of SY.slice(0,11)){const Q=strings(s);let r=A.chordStrumHints(G.strum(A.SHAPES.guitar[s],2.2),sr,Q);n++;if(r.hints.length)refused++;
    for(const z of Q){r=A.chordStrumHints(G.strum(A.SHAPES.guitar[s],2.2,{mute:[z.i]}),sr,Q);if(!r.unsure.includes(z.num)){judged++;if(r.hints.some(h=>h.num===z.num))caught++;}if(r.hints.some(h=>h.num!==z.num))other++;}}}
  ok(refused===0,'a good strum is never refused ('+refused+' of '+n+')');ok(caught/judged>0.9,'deadened strings caught '+caught+' of '+judged+' that can be judged');ok(other<=2,'the wrong string is blamed '+other+' times');
}
{ // tuner and single strings
  const hz=OPEN.map(m=>A.midiToFreq(m)).reverse();let good=0;
  for(let g=100;g<105;g++){const G=guitar(g);G.V.det.fill(0);const r=A.analyseStrum(G.strum('000000',2.6),sr,hz);if(r.ok&&r.strings.every(s=>s.found&&Math.abs(s.cents)<=8))good++;}
  ok(good===5,'a guitar in tune is told so ('+good+' of 5)');
  const v={good:0,mute:0,fret:0};let n=0;
  for(let g=200;g<203;g++){const G=guitar(g);for(let s=0;s<6;s++)for(const f of [0,2]){n++;const sh=[...'xxxxxx'];sh[s]=String(f);const e=A.midiToFreq(OPEN[s]+f),t=o=>A.analysePluck(G.strum(sh.join(''),1.9,o),sr,e).verdict;
    v.good+=['good','rough'].includes(t({}));v.mute+=t({mute:[s]})==='muted';v.fret+=t({shift:{[s]:1}})==='wrong';}}
  ok(v.good/n>0.93,'a clean string passes '+v.good+' of '+n);ok(v.mute===n,'a dead string is muted '+v.mute+' of '+n);ok(v.fret===n,'a finger one fret too high is noticed '+v.fret+' of '+n);
}
console.log(bad?'SOUND CHECKS FAILED: '+bad:'SOUND CHECKS PASSED');process.exit(bad?1:0);
