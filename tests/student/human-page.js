/* page side: a clumsy human. It makes the mistakes beginners make, and gets better only by practising and by being told what is really wrong. Load after guitar.js */
(()=>{
const H=window.H={day:0,log:[],late:0.12,flaws:{},gap:{},tries:{},hist:[]};
/* p = chance of each mistake on one strum. m3 = string 3 is dead, as:E = fingers land in the shape of E */
const START={Em:{m3:.7,m2:.3},Am:{'as:E':.4,m1:.75,m2:.3},E:{m2:.6,m1:.3},A:{m1:.75,m3:.4},D:{'as:Dm':.4,m1:.6,m3:.3},Dm:{m1:.6,m2:.4},C:{m3:.8,m1:.5,m4:.3},G:{m1:.4,m4:.5,m3:.4},
  Dsus2:{m1:.6},Cadd9:{m3:.6,m2:.3},Em7:{m4:.5},Fmaj7:{m2:.6,m1:.5},F:{m1:.9,m2:.9,m3:.6,m4:.5}};
const pair=(a,b)=>[a,b].sort().join('-');
H.f=s=>H.flaws[s]=H.flaws[s]||Object.assign({},START[s]||{m2:.4});
H.g=(a,b)=>{const k=pair(a,b);if(H.gap[k]==null)H.gap[k]=(/^(C|G|F)$/.test(a)||/^(C|G|F)$/.test(b))?3.4:2.8;return H.gap[k];};
H.roll=sym=>{const f=H.f(sym),o={mute:[],as:null,made:[]};for(const [k,p] of Object.entries(f)){if(vg.rnd()>=p)continue;if(k.startsWith('as:')){o.as=k.slice(3);o.mute=[];o.made=[k];break;}o.mute.push(6-(+k.slice(1)));o.made.push(k);}return o;};
H.strum=(sym,t,o,up)=>vg.strum(o.as||sym,t,{mute:o.mute,up:!!up,vol:.5});
/* learning: being told the real fault helps a lot, playing helps a little */
H.learn=(sym,made,msg)=>{const f=H.f(sym);let told=0;for(const k of Object.keys(f)){let q=.95;if(made.includes(k)){const hit=k.startsWith('as:')?(/That was \w+, not|sounded more like|I hear \w+ instead|which string each finger/i.test(msg)||[0,1,2,3,4,5].some(i=>SHAPES.guitar[sym][i]!==SHAPES.guitar[k.slice(3)][i]&&new RegExp('string '+(6-i)+'\\b','i').test(msg))):new RegExp('string '+k.slice(1)+'\\b','i').test(msg);if(hit){told++;q=.55;}else q=.9;}f[k]*=q;}return told;};
H.used=sym=>{const f=H.f(sym);for(const k in f)f[k]*=.98;};
H.say=(...a)=>H.log.push(a.join(' '));
const read=e=>e?e.innerText.replace(/\s*\n+\s*/g,' / ').trim():'';
H.setDay=n=>{H.day=n;const D=new Date(2026,11,29+n);localDay=d=>{d=d||D;return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};};

/* Try it: strum, read what it says, fix that, strum again. Stops when the app says yes, or when it says to rest */
H.doTry=async sym=>{let n=0;for(;n<16&&!lp.tryOk;n++){
    await waitFor(()=>chk.on,4000);await zz(250);const o=H.roll(sym);chkMsgs[sym]='';H.strum(sym,ctx.currentTime+.03,o);
    await waitFor(()=>lp.tryOk||(/still listening|Press Check|heard your hand/.test(chkMsgs[sym])),9500);const m=chkMsgs[sym]||'';vg.damp(ctx.currentTime);await zz(200);
    const told=H.learn(sym,o.made,m);H.hist.push({k:'try',sym,made:o.made,ok:lp.tryOk,told,m});
    if(lp.tryOk&&o.made.length)H.say('   ! said yes although my hand did',o.made.join('+'));
    if(!lp.tryOk)H.say('   try',n+1,'I did',o.made.join('+')||'it right','|',m.slice(0,230));
    if(/stopping for today/.test(m)){H.say('   (told to rest)');break;}}
  await zz(300);H.say('  try',sym,lp.tryOk?'yes after '+(n)+' tries':'NOT YET after '+n,'|',read($('lessonBox').querySelector('p.mute:last-of-type')).slice(0,200));return lp.tryOk;};

/* one minute of changes, played as 20 seconds and counted three times */
H.doMinute=async(a,b)=>{tap('#mcBtn');await waitFor(()=>mc.on,2000);const g0=H.g(a,b),S=[a,b];let i=0,t=mc.start+.2,cut=false;
  while(mc.on){if(!cut&&t-ctx.currentTime<.4&&ctx.currentTime<mc.start+20){const s=S[i%2],o=H.roll(s);vg.damp(t);H.strum(s,t+.03,o);H.used(s);i++;t+=H.g(a,b)*(s===a?1.25:.75)*(.85+vg.rnd()*.3)+.5;}
    if(!cut&&ctx.currentTime>mc.start+20){cut=true;mc.n=Math.max(0,mc.n)*3;if(mc.waits)for(const k in mc.waits)mc.waits[k]=mc.waits[k].concat(mc.waits[k],mc.waits[k]);mc.end=ctx.currentTime;}await zz(40);}
  await zz(200);const m=read($('mcMsg')),sharp=new RegExp('practise landing on '+b+'\\b').test(m);H.gap[pair(a,b)]=Math.max(.35,g0*(sharp?.78:.88));
  H.hist.push({k:'minute',sym:a+'-'+b,n:mc.score,sharp,m});H.say('  minute',a,b,'got',mc.score,'(my change takes '+g0.toFixed(1)+'s, slower into '+b+') |',m.slice(0,330));return lp.tryOk;};

/* the strumming exercise, alone or with chord changes */
H.doStrum=async L=>{tap('#stStart');await zz(80);const n=st.n,seq=st.seq,bpm=st.bpm,free={};let bar=-1,o=null,open=0;
  if(seq)for(let b=0;b<seq.length;b++){const g=b&&seq[b]!==seq[b-1]?H.g(seq[b-1],seq[b]):0;free[b]=st.t0+b*n*st.eighth-.4+g*.8;}
  for(const e of st.expected){const b=Math.floor(e.slot/n),sym=seq?seq[b]:'Em';if(b!==bar){bar=b;o=H.roll(sym);H.used(sym);}const t=e.t+H.late+vg.g()*.045;if(seq&&t<free[b])continue;
    const sh=SHAPES.guitar[sym],fg='PIMA'.indexOf(e.dir);if(fg>=0||e.dir==='B'){const first=[...sh].findIndex(c=>c!=='x'),s=e.dir==='B'||fg===0?first:[0,3,4,5][fg];vg.pluck(s,+sh[s]||0,t,.7);}else H.strum(sym,t,o,e.dir==='U');}
  await waitFor(()=>!st.on,90000);await zz(200);const m=read($('stMsg'));
  if(/late/.test(m))H.late*=.6;else H.late*=.9;const tw=/going from (\S+) to (\S+)\./.exec(m);if(seq){const u=new Set(seq.map((s,i)=>i?pair(seq[i-1],s):null));u.forEach(k=>{if(k&&H.gap[k]!=null)H.gap[k]=Math.max(.35,H.gap[k]*(tw&&pair(tw[1],tw[2])===k?.82:.93));});}
  H.hist.push({k:'strum',sym:L.id,bpm,ok:lp.tryOk,m});H.say('  strum',L.id,'at',bpm,'BPM',lp.tryOk?'PASS':'not yet','|',m.slice(0,420),'| buttons:',[...document.querySelectorAll('#strumTrainer button')].filter(b=>vis(b)).map(b=>b.textContent+(b.classList.contains('primary')?'*':'')).join(', '));return lp.tryOk;};

/* play along with whatever is on the screen */
H.doRun=async()=>{await zz(200);tap('#startBtn');await waitFor(()=>run,3000);const speed=+$('tempo').value,title=$('curSong').textContent,done=new Set();let last=null,r=run,fails=[];
  while(run&&!run.fin){r=run;const now=ctx.currentTime,rate=r.rate||1;
    if(r.wait){const nx=r.items.find(x=>!x.done);if(nx&&r.vt>=nx.start-.02&&(!nx.hT||now>nx.hT)){const first=!nx.hT;const g=first&&last&&last!==nx.sym?H.g(last,nx.sym):0;if(first&&g){nx.hT=now+g;}else{const o=H.roll(nx.sym);vg.damp(now);H.strum(nx.sym,now+.05,o);H.used(nx.sym);nx.hT=now+1.6;last=nx.sym;}}await zz(40);continue;}
    for(const it of r.items){const off=(it.start-r.vt)/rate;if(off>.35||done.has(it)||it.end<r.vt)continue;done.add(it);const t0=now+Math.max(.01,off);
      if(r.md==='melody'){const m=it.midi-12<40?it.midi:Math.min(...r.items.map(x=>x.midi))<52?it.midi:it.midi-12;let q=null;[40,45,50,55,59,64].forEach((op,s)=>{const f=m-op;if(f>=0&&f<=12&&(q==null||f<q.f))q={s,f};});if(q&&vg.rnd()>.15){vg.damp(t0);vg.pluck(q.s,q.f,t0+H.late+vg.g()*.04,.7);}continue;}
      const beats=Math.max(1,Math.round((it.end+.06-it.start)/r.spb)),o=H.roll(it.sym),wait=last&&last!==it.sym?H.g(last,it.sym):0;
      if(wait){const k=pair(last,it.sym);H.gap[k]=Math.max(.35,H.gap[k]*.985);}last=it.sym;H.used(it.sym);
      for(let e=0;e<beats;e++){const t=t0+e*r.spb/rate;if(t<t0+wait*.8-.4)continue;H.strum(it.sym,t+H.late*.6+vg.g()*.05,o);}}
    await zz(30);}
  await zz(300);const acc=r.items.filter(n=>n.res).length/r.items.length,by={};r.items.forEach(n=>{const k=n.sym||'note';by[k]=by[k]||[0,0];by[k][1]++;if(n.res)by[k][0]++;});
  const m=read($('runMsg')),wk=/come from (\S+)\./.exec(m),ws=/(\S+) was right \d/.exec(m);if(wk&&ws){const k=pair(wk[1],ws[1]);if(H.gap[k])H.gap[k]=Math.max(.35,H.gap[k]*.82);}H.hist.push({k:'run',sym:song.id,acc,speed,by,m,wait:!!r.wait});
  H.say('  play',title,'at',speed,'BPM'+(r.wait?' (waits for me)':''),Math.round(acc*100)+'%',Object.entries(by).map(([k,v])=>k+' '+v.join('/')).join(', '),'|',m.slice(0,480));return acc;};
/* what a person who does as the screen says presses next: the main button */
H.primary=root=>{const e=[...document.querySelectorAll(root+' button.primary')].find(b=>b.getClientRects().length&&!b.disabled);return e||null;};
H.table=()=>({late:Math.round(H.late*1000)+'ms',gaps:Object.fromEntries(Object.entries(H.gap).map(([k,v])=>[k,+v.toFixed(1)])),worst:Object.fromEntries(Object.entries(H.flaws).map(([k,f])=>[k,+Math.max(0,...Object.values(f)).toFixed(2)]))});
})();
/* after the first yes the app keeps listening and asks for two more */
H.doMore=async sym=>{for(let n=0;n<8&&(lp.tryN||0)<3;n++){await waitFor(()=>chk.on,5000);await zz(300);const o=H.roll(sym),was=lp.tryN;chkMsgs[sym]='';H.strum(sym,ctx.currentTime+.03,o);await waitFor(()=>lp.tryN>was||/still listening|Press Check/.test(chkMsgs[sym]),9500);const m=chkMsgs[sym]||'';vg.damp(ctx.currentTime);await zz(200);const ok=lp.tryN>was;H.hist.push({k:'try',sym,made:o.made,ok,told:H.learn(sym,o.made,m),m});if(!ok)H.say('   again',n+1,'I did',o.made.join('+')||'it right','|',m.slice(0,200));}
  H.moreDone=true;H.say('  built',sym,'from nothing',lp.tryN,'times');};
