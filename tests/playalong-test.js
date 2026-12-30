/* node tests/playalong-test.js : play-along logic. Do the chords fit the tunes, does the song fit the player, and is the beat found in a recording? */
const fs=require('fs'),path=require('path');
const h=fs.readFileSync(path.join(__dirname,'..','playalong.html'),'utf8'),code=h.split('/* ===CORE-START===')[1].split('/* ===CORE-END===')[0].replace(/^[^\n]*\n/,'');
eval(code+';Object.assign(globalThis,{SONGS,prepSong,parseChordSym,NAMES,FIRST_CHORDS,LEVELS,ALL_PATTERNS,fitSong,easierKey,songInKey,sameRoot,soundsClose,strumTimes,beatTrack,beatsOnGrid,tidyStarts,startPattern,describeFit,chromaFrames,detectChords,onsetFlux,snapToOnsets,allowedChords})');
const {makeSong}=require('./student/song.js');
let n=0,bad=0;const ok=(c,m)=>{n++;if(!c){bad++;console.log('FAIL',m);}};
const by=id=>SONGS.find(s=>s.id===id);

// 1. the written chords fit the tune
for(const s of SONGS){const p=prepSong(s);if(!p.hasMelody||!p.chords.length)continue;
  ok(p.nEnd===p.cEnd,s.id+': the chords last as long as the tune ('+p.cEnd+' and '+p.nEnd+')');
  ok(s.id==='frere'||p.chords.every(c=>c.start%s.bpb+c.beats<=s.bpb+1e-6||c.start%s.bpb===0),s.id+': chords start on a bar line, or stay inside a bar');
  if(s.cat!=='Songs')continue;let m=0,fit=0;
  for(const x of p.notes){if(x.midi==null)continue;const c=p.chords.find(c=>x.start>=c.start-1e-6&&x.start<c.start+c.beats-1e-6);ok(!!c,s.id+' has a chord under every note');if(!c||c.sym==='-')continue;m+=x.beats;if(parseChordSym(c.sym).pcs.includes(x.midi%12))fit+=x.beats;}
  ok(fit/m>=0.6,s.id+': most of the tune is made of the chord under it ('+Math.round(fit/m*100)+'%)');}
ok(prepSong(by('bday')).chords.map(c=>c.sym).join(' ')==='- C G7 G7 C C F C G7 C','Happy Birthday has its real chords');

// 2. the song fits the player
const real=s=>new Set(prepSong(s).chords.map(c=>c.sym)),players=[[],['Em'],['Em','Am','E'],['Em','Am','E','A','D'],['Em','Am','E','A','D','Dm','C','G']];
for(const s0 of SONGS)for(const known of players)for(let level=0;level<=5;level++){
  if(!prepSong(s0).chords.length)continue;const o={known,level,ins:'guitar',d:{}},k=s0.cat==='Songs'||s0.cat==='Sing and strum'?easierKey(s0,{...o}):0,s=songInKey(s0,k),p=prepSong(s),f=fitSong(p.chords,{...o,bpm:s.bpm,words:!!s.asIs}),id=s0.id+' level '+level+' knowing '+known.length;
  ok(f.segs.length>0,id+': something to play');
  ok(f.segs.length+f.skips.length===p.chords.filter(c=>c.sym!=='-').length||f.segs.length===1,id+': every chord is either played or accounted for');
  if(level<=2)ok(f.segs.every(g=>known.includes(g.sym)||f.fresh.includes(g.sym)),id+': only chords they know, or ones named as new');
  ok(f.segs.every(g=>g.sym===p.chords[g.cis[0]].sym||sameRoot(p.chords[g.cis[0]].sym,[g.sym])||!FIRST_CHORDS.guitar.includes(g.sym)||level<5&&!real(s).has(g.sym)&&soundsClose(g.sym,p.chords[g.cis[0]].sym)),id+': never a wrong chord: '+f.segs.map(g=>g.sym));
  if(s.id!=='frere')ok(new Set(f.segs.map(g=>g.sym)).size>=Math.min(2,real(s).size-(real(s).has('-')?1:0),1+(known.length>2||!known.length)),id+': not just one long chord ('+f.segs.map(g=>g.sym).join(' ')+')');
  if(k)ok(prepSong(s).total===prepSong(s0).total&&s.keyFrom===s0.key,id+': same song in the new key');
}
{const play=(id,known,level)=>{const o={known,level,ins:'guitar',d:{}},s=songInKey(by(id),easierKey(by(id),o));return {s,f:fitSong(prepSong(s).chords,{...o,bpm:s.bpm,words:!!s.asIs})};};
 let r=play('twinkle',[],0);ok(r.s.keyFrom==='C'&&!r.f.segs.some(g=>g.sym==='F'||g.sym==='Dm'),'a beginner gets Twinkle without F: key of '+r.s.key);
 r=play('s-saints',['Em','Am','E','A','D'],1);ok(r.s.key==='A'&&!r.f.fresh.length&&!r.f.skips.length&&new Set(r.f.segs.map(g=>g.sym)).size===3,'the Saints moves to A, D and E for somebody who knows those');
 ok(r.s.sheet.flat().filter(x=>x.c).every(x=>['A','D','E'].includes(x.c)),'and so do the names above the words');
 r=play('s-saints',['G','C','D'],1);ok(!r.s.keyFrom,'and stays put for somebody who knows G, C and D');
 const a=play('ode',['C'],0),b=play('ode',['C','G'],0);ok(b.f.segs.length>=a.f.segs.length&&b.f.segs.length>4,'learning G means more of the song: '+a.f.segs.length+' then '+b.f.segs.length);
 const ch=prepSong(by('gcd')).chords,f=fitSong(ch,{known:['G','D'],level:1,ins:'guitar',bpm:70,d:{}});ok(f.learn.join()==='C'&&f.skips.every(x=>x.sym==='C'),'a chord not learned yet is left to the app');
 const K={known:['C','G','Am','D'],level:0,ins:'guitar',bpm:150},c4=[..."GCDGAmCDG".matchAll(/[A-G]m?/g)].map((m,i)=>({sym:m[0],start:i*4,beats:4})),slow=fitSong(c4,{...K,d:{}}),fast=fitSong(c4,{...K,d:{changes:Object.fromEntries(['C-G','C-D','D-G','Am-G','Am-C'].map(k=>[k,{best:50}]))}});ok(fast.segs.length>slow.segs.length,'quicker hands get more changes: '+slow.segs.length+' then '+fast.segs.length);}
ok(startPattern({},by('s-saints'),0)==='quarters'&&startPattern({course:{'s-campfire':1}},by('s-saints'),0)==='campfire','the campfire strum waits until it has been learned');

// 3. the strums: on the beat, following the pattern, and one at every new chord
{const spb=0.6,beats=Array.from({length:40},(_,i)=>({t:i*spb,pos:i%4}));
 for(const p of ALL_PATTERNS.filter(p=>(p.bpb||4)===4)){const items=[{start:4*spb,end:8*spb-.06},{start:8*spb,end:10*spb-.06},{start:10*spb,end:16*spb-.06}],e=strumTimes(beats,p.slots,items),st=e.filter(x=>x.dir!=='-');
  ok(st.every(x=>Math.abs(x.t/(spb/2)-Math.round(x.t/(spb/2)))<1e-6),p.id+': every strum is on a beat or half way between');ok(items.every(i=>st.some(x=>Math.abs(x.t-i.start)<1e-6)),p.id+': a strum where each chord starts');
  ok(st.filter(x=>x.t>=16*spb-.001||x.t<4*spb-.001).length===0,p.id+': none outside the chords');ok(st.filter(x=>x.item===items[0]).map(x=>x.slot).join()===[...p.slots].map((c,i)=>c==='-'?null:i).filter(x=>x!=null).join(),p.id+': one bar is the whole pattern');}}

// 4. the beat of a recording
for(const [bpm,lens] of [[64,[4,4,4,4]],[72,[4,4,4,4]],[78,[4,4,2,2]],[92,[4,4,4,4]],[104,[4,2,2,4]],[126,[4,4,4,4]],[140,[8,4,4,8]]]){
  const R=[];for(let i=0;i<4;i++)['G','D','Em','C'].forEach((c,k)=>R.push([c,lens[k]]));const s=makeSong({bpm,prog:R,lead:1.7,seed:bpm}),fl=onsetFlux(s.x,s.sr,0.01),hp=Math.round(s.sr*0.01)/s.sr;
  const det=detectChords(chromaFrames(s.x,s.sr,0.1),0.1,{plain:true,median:7,minDur:0.8}).map(g=>g.start+8192/2/s.sr),T=snapToOnsets(det,fl,hp,0.35),g=beatTrack(fl,hp,T,4);
  if(!g){ok(false,bpm+': no beat found');continue;}
  const r=g.bpm/bpm,k=[1,2,.5].find(x=>Math.abs(r-x)<0.04*x);ok(!!k,bpm+' BPM found as '+g.bpm);
  const spb=60/bpm/(k||1),err=g.beats.filter(t=>t>2&&t<s.x.length/s.sr-3).map(t=>{const q=(t-1.7)/spb;return Math.abs(q-Math.round(q))*spb;}).sort((a,b)=>a-b);ok(err[Math.floor(err.length*.9)]<0.05,bpm+': beats within 50 ms ('+Math.round(err[Math.floor(err.length*.9)]*1000)+')');
  const T2=tidyStarts(T,g.beats,4);
  const bt=beatsOnGrid(T2,g.beats,null);if(k===1&&T.length===16)ok(bt.slice(0,-1).every((b,i)=>b===lens[i%4]),bpm+': chord lengths '+bt.join(' '));console.log(bpm,'->',g.bpm,'chords',T.length,bt.slice(0,8).join(' '));
}
console.log(bad?bad+' of '+n+' FAILED':'play-along: all '+n+' checks passed');process.exit(bad?1:0);
