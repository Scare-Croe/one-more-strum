/* A pretend guitar for the tests: Karplus-Strong plucked strings heard through a cheap microphone. guitar(seed).strum("022000",seconds,{mute:[string],dull:[string],shift:{string:frets}}), strings counted from the thickest = 0. */
const OPEN=[40,45,50,55,59,64],sr=48000;exports.sr=sr;exports.OPEN=OPEN;
exports.guitar=(seed)=>{let s=(seed*7919+13)>>>0;const rnd=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};for(let i=0;i<5;i++)rnd();
  const g=()=>{let u=0;for(let i=0;i<6;i++)u+=rnd();return (u-3)/0.7071;};
  // this guitar's own voice: body bumps, brightness, how much bass the microphone loses, tuning errors
  const V={hp:60+rnd()*110,bright:0.3+rnd()*0.4,pick:0.1+rnd()*0.15,sus:2.2+rnd()*1.8,det:OPEN.map(()=>g()*3),noise:0.0004+rnd()*0.0012,body:[0,1,2,3].map(()=>({f:100+rnd()*900,g:(rnd()-0.4)*10,q:1+rnd()*3}))};
  const ks=(midi,n,kind)=>{const f=440*Math.pow(2,(midi-69)/12),o=new Float32Array(n),S=kind==='mute'?0.6:0.5,t60=kind==='mute'?0.12:kind==='dull'?0.5:Math.max(1,V.sus*(1-(midi-40)*0.012)),loss=Math.pow(0.001,1/(f*t60));
    const per=sr/f-0.5,N=Math.floor(per-0.1),fr=per-N,ap=(1-fr)/(1+fr);let b=new Float32Array(N),lp=0;for(let i=0;i<N;i++){lp=lp*(1-V.bright)+(rnd()*2-1)*V.bright;b[i]=lp;}
    const pk=Math.max(2,Math.floor(N*V.pick));b=Float32Array.from(b,(v,i)=>v-b[(i-pk+N)%N]);let p=0,prev=0,ax=0,ay=0;
    for(let i=0;i<n;i++){const x=b[p],avg=(1-S)*x+S*prev;prev=x;const y=ap*avg+ax-ap*ay;ax=avg;ay=y;o[i]=x;b[p]=y*loss;p=(p+1)%N;}
    let e=0;for(let i=0;i<Math.min(n,4000);i++)e+=o[i]*o[i];const k=0.25/Math.sqrt(e/Math.min(n,4000));for(let i=0;i<n;i++)o[i]*=k;return o;};
  const bq=(x,b0,b1,b2,a1,a2)=>{let x1=0,x2=0,y1=0,y2=0;for(let i=0;i<x.length;i++){const v=x[i],y=b0*v+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=v;y2=y1;y1=y;x[i]=y;}};
  const mic=x=>{for(const B of V.body){const A=Math.pow(10,B.g/40),w=2*Math.PI*B.f/sr,al=Math.sin(w)/(2*B.q),c=Math.cos(w),a0=1+al/A;bq(x,(1+al*A)/a0,-2*c/a0,(1-al*A)/a0,-2*c/a0,(1-al/A)/a0);}
    {const w=2*Math.PI*V.hp/sr,al=Math.sin(w)/1.414,c=Math.cos(w),a0=1+al;bq(x,(1+c)/2/a0,-(1+c)/a0,(1+c)/2/a0,-2*c/a0,(1-al)/a0);}
    for(let i=0;i<x.length;i++)x[i]=x[i]*0.25+(rnd()-.5)*2*V.noise;return x;};
  // sh: shape string; o.mute/dull: strings; o.shift:{string:frets}; lead seconds of quiet first
  const strum=(sh,secs,o)=>{o=o||{};const lead=o.lead==null?0.35:o.lead,n=Math.round(sr*secs),x=new Float32Array(n);let k=0;
    [...sh].forEach((c,i)=>{if(c==='x')return;const t=Math.round(sr*(lead+k++*(0.006+rnd()*0.012))),kind=(o.mute||[]).includes(i)?'mute':(o.dull||[]).includes(i)?'dull':'',a=Math.pow(10,(rnd()*9-6)/20),y=ks(OPEN[i]+parseInt(c,10)+((o.shift||{})[i]||0)+(V.det[i]+(c==='0'?0:rnd()*6))/100,n-t,kind);for(let j=0;j<y.length;j++)x[t+j]+=y[j]*a;});
    return mic(x);};
  return {strum,V,rnd};};
