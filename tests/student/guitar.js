/* page side: a pretend guitar that is heard through the app's real microphone code */
(()=>{
const OPEN=[40,45,50,55,59,64];
const vg=window.vg={dest:null,cache:{},detune:[0,0,0,0,0,0],jit:0.02,seed:12345,errs:[]};
vg.rnd=()=>{vg.seed=(vg.seed*1664525+1013904223)>>>0;return vg.seed/4294967296;};
vg.g=()=>{let u=0;for(let i=0;i<6;i++)u+=vg.rnd();return (u-3)/0.7071;};   // about normal
vg.init=()=>{ensureCtx();if(vg.dest)return;vg.dest=ctx.createMediaStreamDestination();
  vg.bus=ctx.createGain();vg.bus.gain.value=0.5;
  const hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=90;          // a laptop microphone loses the bass
  vg.bus.connect(hp);hp.connect(vg.dest);
  const nb=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),nd=nb.getChannelData(0);for(let i=0;i<nd.length;i++)nd[i]=(vg.rnd()-.5)*0.0012;
  const ns=ctx.createBufferSource();ns.buffer=nb;ns.loop=true;ns.connect(vg.dest);ns.start();};
navigator.mediaDevices.getUserMedia=async()=>{vg.init();return vg.dest.stream.clone();};
vg.pluckBuf=(midi,kind)=>{          // Karplus-Strong string with a tuned fractional delay
  const key=midi.toFixed(3)+kind;if(vg.cache[key])return vg.cache[key];
  const sr=ctx.sampleRate,f=440*Math.pow(2,(midi-69)/12),n=Math.round(sr*(kind==='mute'?0.25:3)),b=ctx.createBuffer(1,n,sr),o=b.getChannelData(0);
  const S=kind==='mute'?0.6:0.5,loss=kind==='mute'?0.9:Math.pow(0.001,1/(f*(3.6-(midi-40)*0.05)));
  const per=sr/f-0.5,N=Math.floor(per-0.1),fr=per-N,ap=(1-fr)/(1+fr);
  const buf=new Float32Array(N+1);let lp=0;for(let i=0;i<=N;i++){const w=vg.rnd()*2-1;lp=lp*0.45+w*0.55;buf[i]=lp;}
  const pk=Math.max(2,Math.floor(N*0.18)),ex=Float32Array.from(buf,(v,i)=>v-(i>=pk?buf[i-pk]:0));buf.set(ex);
  let p=0,prev=0,ax=0,ay=0;
  for(let i=0;i<n;i++){const x=buf[p];const avg=(1-S)*x+S*prev;prev=x;const y=ap*avg+ax-ap*ay;ax=avg;ay=y;o[i]=x;buf[p]=y*loss;p=(p+1)%N;}
  let m=0;for(let i=0;i<n;i++)m=Math.max(m,Math.abs(o[i]));for(let i=0;i<n;i++)o[i]*=0.5/m;
  return vg.cache[key]=b;};
vg.live=[null,null,null,null,null,null];
vg.pluck=(s,fret,when,vol,kind)=>{const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=vg.pluckBuf(OPEN[s]+fret+vg.detune[s]/100,kind||'');g.gain.value=vol;
  src.connect(g);g.connect(vg.bus);src.start(when);const old=vg.live[s];if(old){try{old.g.gain.setTargetAtTime(0,when,0.004);old.src.stop(when+0.05);}catch(e){}}vg.live[s]={src,g};};
vg.damp=when=>{vg.live.forEach((o,i)=>{if(o)try{o.g.gain.setTargetAtTime(0,when,0.02);o.src.stop(when+0.2);}catch(e){}vg.live[i]=null;});};
/* one strum of a chord. o.mute = strings (0 = thickest) that a finger is deadening */
vg.strum=(sym,when,o)=>{o=o||{};const sh=typeof sym==='string'&&/^[x0-9]{6}$/.test(sym)?sym:SHAPES.guitar[sym];let k=0;
  const idx=[0,1,2,3,4,5].filter(i=>sh[i]!=='x');const order=o.up?idx.slice(-4).reverse():idx;
  for(const i of order){const muted=(o.mute||[]).includes(i);vg.pluck(i,parseInt(sh[i],10),Math.max(ctx.currentTime,when+k*0.009+vg.rnd()*0.002),(o.vol||0.5)*(o.up?0.7:1)*(0.85+vg.rnd()*0.3),muted?'mute':'');k++;}};
window.addEventListener('error',e=>vg.errs.push(e.message));window.addEventListener('unhandledrejection',e=>vg.errs.push('rej '+(e.reason&&e.reason.message||e.reason)));
window.zz=ms=>new Promise(r=>setTimeout(r,ms));
window.waitFor=async(f,ms)=>{const t=performance.now();while(performance.now()-t<ms){try{const v=f();if(v)return v;}catch(e){}await zz(60);}return null;};
window.vis=sel=>{const e=typeof sel==='string'?document.querySelector(sel):sel;return !!(e&&e.getClientRects().length);};
window.tap=sel=>{const e=typeof sel==='string'?document.querySelector(sel):sel;if(!e||!e.getClientRects().length)throw new Error('cannot see '+sel);if(e.disabled)throw new Error('disabled '+sel);vg.clicks=(vg.clicks||0)+1;e.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));e.click();};
window.tapText=(re,root)=>{const e=[...(root||document).querySelectorAll('button')].find(b=>re.test(b.textContent)&&b.getClientRects().length);if(!e)throw new Error('no button '+re);tap(e);return e.textContent;};
/* play whatever the play-along screen asks. o: jit (s), gap = seconds late at a chord change, bad = chance of a wrong/failed chord, pat = strum pattern per bar */
window.playRun=async(o)=>{o=o||{};const done=new Set();let lastSym=null;
  while(run&&!run.fin){
    const r=run,now=ctx.currentTime,vt=r.vt,rate=r.rate||1;
    for(const it of r.items){const off=(it.start-vt)/rate;if(off>0.35||done.has(it))continue;if(it.end<vt)continue;
      done.add(it);
      const t0=now+Math.max(0.01,off);
      if(r.md==='melody'){const low=Math.min(...r.items.map(x=>x.midi)),m=low<52?it.midi:it.midi-12;let best=null;for(let s=0;s<6;s++){const f=m-OPEN[s];if(f>=0&&f<=12&&(best==null||f<best.f))best={s,f};}
        if(best&&vg.rnd()>=(o.bad||0)){vg.damp(t0+0.01);vg.pluck(best.s,best.f,t0+0.02+vg.g()*(o.jit||0.02),0.7);}}
      else{const beats=Math.max(1,Math.round((it.end+0.06-it.start)/r.spb)),fail=vg.rnd()<(o.bad||0),pat=o.pat||'D-D-D-D-',late=lastSym&&lastSym!==it.sym?(o.gap||0):0;lastSym=it.sym;
        for(let e=0;e<beats*2;e++){const c=pat[e%pat.length];if(c==='-')continue;const t=t0+e*r.spb/2/rate;if(t<t0+late-0.02)continue;
          vg.strum(fail?'x00000':it.sym,t+vg.g()*(o.jit||0.02),{up:c==='U'});}}
    }
    await zz(30);
  }
  await zz(150);return {score:$('sScore').textContent,stars:$('sStars').textContent,msg:$('coachMsg').textContent.slice(0,160)};};
})();
;(()=>{ /* things that happen in real rooms */
const vg=window.vg;
vg.bleedOn=g=>{vg.init();if(!vg.leak){vg.leak=ctx.createGain();vg.leak.connect(vg.dest);const oc=AudioNode.prototype.connect;AudioNode.prototype.connect=function(d,...a){const r=oc.call(this,d,...a);if(d===ctx.destination&&!(this instanceof ScriptProcessorNode)&&this!==vg.leak)oc.call(this,vg.leak);return r;};}vg.leak.gain.value=g;};
vg.talk=(when,secs,vol)=>{const sr=ctx.sampleRate,n=Math.round(sr*secs),b=ctx.createBuffer(1,n,sr),o=b.getChannelData(0);let ph=0,f=120,am=0,t=0;for(let i=0;i<n;i++){if(i%Math.round(sr*.12)===0){f=95+vg.rnd()*110;t=vg.rnd()<.25?0:1;}am+=(t-am)*.0008;ph+=f/sr;let v=0;for(let h=1;h<16;h++)v+=Math.sin(2*Math.PI*ph*h)/h*(Math.exp(-Math.pow((f*h-600)/300,2))+.6*Math.exp(-Math.pow((f*h-1400)/400,2))+.2);o[i]=v*am*.2;}const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=b;g.gain.value=vol;s.connect(g);g.connect(vg.bus);s.start(when);};
vg.slow=(sym,when,o)=>{o=o||{};const sh=SHAPES.guitar[sym];[0,1,2,3,4,5].filter(i=>sh[i]!=='x').forEach((i,k)=>vg.pluck(i,+sh[i],when+k*(o.gap||.05)*(0.6+vg.rnd()*.8),(o.vol||.4)*(0.4+vg.rnd()*.8),(o.mute||[]).includes(i)?'mute':''));};
})();
