/* makes a pretend band recording to test "Learn a song" with: strummed guitar, bass, drums and a singer. Works in Node and in the page.
   o: bpm, prog [[chord as root+type like 'G' or 'F#m', beats]...], lead (s), cents (tuned off), drums, voice (0..1), seed. Returns {x, sr, starts} */
function makeSong(o){
  const sr=o.sr||22050,spb=60/o.bpm,lead=o.lead==null?2:o.lead,beats=o.prog.reduce((a,p)=>a+p[1],0),n=Math.floor((lead+beats*spb+2)*sr),x=new Float32Array(n),N=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
  let sd=o.seed||77;const rnd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647;},hz=m=>440*Math.pow(2,(m-69+(o.cents||0)/100)/12);
  const tone=(m,t,len,vol,dec,harm)=>{const f=hz(m),a=Math.floor(t*sr),b=Math.min(n,Math.floor((t+len)*sr)),ph=rnd()*6;for(let h=1;h<=harm;h++){if(f*h>sr/2.2)break;const w=2*Math.PI*f*h/sr,v=vol/Math.pow(h,1.1);let e=1;const k=Math.exp(-dec*(1+h*.15)/sr);for(let i=a;i<b;i++){x[i]+=v*e*Math.min(1,(i-a)/40)*Math.min(1,(b-i)/200)*Math.sin(w*(i-a)+ph*h);e*=k;}}};
  const noise=(t,len,vol,dec)=>{const a=Math.floor(t*sr),b=Math.min(n,Math.floor((t+len)*sr));let e=1;const k=Math.exp(-dec/sr);for(let i=a;i<b;i++){x[i]+=vol*e*(rnd()*2-1);e*=k;}};
  const pcs=s=>{const m=/^([A-G]#?)(m|7)?$/.exec(s),r=N.indexOf(m[1]);return m[2]==='m'?[r,r+3,r+7]:m[2]==='7'?[r,r+4,r+7,r+10]:[r,r+4,r+7];};
  let t=lead;const starts=[];
  for(const [s,b] of o.prog){
    starts.push(t);if(s==='-'){t+=b*spb;continue;}
    const p=pcs(s).map(v=>v%12),notes=[];for(let m=43;m<=67&&notes.length<6;m++)if(p.includes(m%12)&&(!notes.length||m-notes[notes.length-1]>=3))notes.push(m);
    for(let k=0;k<b*2;k++){const at=t+k*spb/2;if(k%4===1&&rnd()<.7)continue;notes.forEach((m,i)=>tone(m,at+i*.008,spb*.9,(k%2?.045:.07),2.5,6));}
    for(let k=0;k<b;k++){tone(28+((p[k%4===2?2:0]-4+12)%12),t+k*spb,spb*.95,.14,1.5,4);if(o.drums!==false){if(k%2===0){tone(33-12,t+k*spb,.15,.3,18,1);noise(t+k*spb,.02,.12,120);}else noise(t+k*spb,.18,.16,22);noise(t+k*spb,.04,.05,90);noise(t+(k+.5)*spb,.04,.05,90);}
      if(o.voice!==0)for(let h=0;h<2;h++)if(rnd()<.75){const q=rnd(),scale=o.scale||[0,2,4,5,7,9,11],m=q<.6?p[Math.floor(rnd()*3)]:scale[Math.floor(rnd()*7)];tone(60+m,t+(k+h/2)*spb,spb*.48,.12*(o.voice||1),.5,5);}}
    t+=b*spb;
  }
  let mx=0;for(let i=0;i<n;i++)mx=Math.max(mx,Math.abs(x[i]));for(let i=0;i<n;i++)x[i]*=.8/mx;
  return {x,sr,starts};
}
function songWav(s){const n=s.x.length,b=new ArrayBuffer(44+n*2),v=new DataView(b),w=(o,t)=>[...t].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,s.sr,true);v.setUint32(28,s.sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);for(let i=0;i<n;i++)v.setInt16(44+i*2,Math.max(-1,Math.min(1,s.x[i]))*32767,true);return b;}
if(typeof module!=='undefined')module.exports={makeSong,songWav};
