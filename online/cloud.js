/* The online version of One More Strum. The app itself does not know it is online: it asks for /api/... exactly as it does on the desktop,
   and this file answers those requests from Supabase instead of serve.js. It also does the signing in, and starts the page only
   once the player's progress has really arrived, so an empty page can never be saved over somebody's progress.
   build.js puts window.PA_CLOUD (address + publishable key) and online/merge.js in front of this file. */
(function(){
'use strict';
const URL0=PA_CLOUD.url.replace(/\/+$/,''),KEY=PA_CLOUD.key,BUCKET='strum-files',MAX=50*1024*1024;
if(window.top!==window.self){document.body.textContent='Open One More Strum in its own tab.';return;}  // never run hidden inside somebody else's page
const main=document.querySelector('script[data-pa-main]'),isApp=main.dataset.paMain==='app';
const net=window.fetch.bind(window),beacon0=navigator.sendBeacon?navigator.sendBeacon.bind(navigator):null;
const rid=()=>crypto.randomUUID?crypto.randomUUID():'r'+Date.now().toString(36)+Math.random().toString(36).slice(2,12);
const okId=s=>/^[A-Za-z0-9_.-]{1,80}$/.test(s||''),enc=encodeURIComponent,sleep=ms=>new Promise(r=>setTimeout(r,ms));
const esc=s=>String(s==null?'':s).replace(/[<>&"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c]));
const fail=(message,x)=>Object.assign(new Error(message),x);
const lock=(name,fn)=>navigator.locks?navigator.locks.request(name,fn):fn();

/* ---------- who is signed in ---------- */
const SKEY='pa-session';
const session=()=>{try{return JSON.parse(localStorage.getItem(SKEY));}catch(e){return null;}};
function claims(t){try{return JSON.parse(decodeURIComponent(escape(atob(t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')))));}catch(e){return {};}}
function keepSession(x){const c=claims(x.access_token);const s={at:x.access_token,rt:x.refresh_token,exp:Date.now()/1000+(+x.expires_in||3600),uid:c.sub,email:c.email||''};localStorage.setItem(SKEY,JSON.stringify(s));return s;}
async function auth(path,body,o){
  let r;try{r=await net(URL0+'/auth/v1/'+path,Object.assign({method:'POST',headers:Object.assign({apikey:KEY,'content-type':'application/json'},o&&o.headers),body:JSON.stringify(body||{})},o&&o.method?{method:o.method}:{}));}
  catch(e){throw fail('offline',{net:true});}
  const j=await r.json().catch(()=>({}));
  if(!r.ok)throw fail(j.msg||j.error_description||j.message||'sign-in error',{status:r.status,code:j.error_code||j.error||'',net:r.status>=500});
  return j;
}
async function token(force){
  const s=session();if(!s)throw fail('signed out',{auth:true});
  if(!force&&s.exp-60>Date.now()/1000)return s.at;
  return lock('pa-refresh',async()=>{                                   // one tab renews it, the others use the result
    const n=session();if(!n)throw fail('signed out',{auth:true});
    if(n.at!==s.at&&n.exp-60>Date.now()/1000)return n.at;
    try{return keepSession(await auth('token?grant_type=refresh_token',{refresh_token:n.rt})).at;}
    catch(e){if([400,401,403].includes(e.status)){localStorage.removeItem(SKEY);throw fail('signed out',{auth:true});}throw fail('offline',{net:true});}
  });
}
async function req(path,o,again){
  o=o||{};const t=again?await token(true):await token();let r;
  try{r=await net(URL0+path,Object.assign({},o,{headers:Object.assign({apikey:KEY,authorization:'Bearer '+t},o.headers)}));}
  catch(e){throw fail('offline',{net:true});}
  if(r.ok)return r;
  const text=await r.text().catch(()=>'');
  if(r.status===401||(r.status===400||r.status===403)&&/jwt|token.*expired/i.test(text)){if(!again)return req(path,o,true);throw fail('signed out',{auth:true});}
  throw fail(text.slice(0,300)||'error '+r.status,{status:r.status,net:r.status>=500||r.status===429});
}
const rows=async(path,o)=>(await req('/rest/v1/'+path,o)).json();
const write=(path,method,body,extra)=>rows(path,Object.assign({method,headers:{'content-type':'application/json',prefer:'return=representation'+(method==='POST'&&/on_conflict/.test(path)?',resolution=merge-duplicates':'')},body:body===undefined?undefined:JSON.stringify(body)},extra));

/* ---------- who may play ----------
   Anybody can ask to join; the administrator says yes. The database enforces this (supabase/migrations/..._approval.sql): these screens only explain it. */
let me=null;
const getMe=async()=>me=(await rows('strum_members?user_id=eq.'+enc(session().uid)+'&select=name,status,admin'))[0]||{status:'declined'};

/* ---------- saving progress ----------
   Every change is first written to this browser (a "slot"), then sent. The slot is only thrown away once Supabase has confirmed it.
   Each save carries the version it was based on: if another device saved in between, both are merged instead of one winning. */
const WIN=rid(),SLOT='pa-unsaved:';
if(navigator.locks)navigator.locks.request('pa-win-'+WIN,()=>new Promise(()=>{}));     // held while this page is open
const slotKey=(uid,pid,win)=>SLOT+uid+':'+pid+':'+win;
const getRow=async pid=>(await rows('strum_players?id=eq.'+enc(pid)+'&select=id,name,emoji,created,progress,version,last_save,deleted_at'))[0]||null;
function putRow(pid,v,id,data){
  const body={progress:data,version:v+1,last_save:id},size=JSON.stringify(body).length;
  return write('strum_players?id=eq.'+enc(pid)+'&version=eq.'+v+'&select=version','PATCH',body,size<20000?{keepalive:true}:{});   // keepalive lets it finish while the page closes (browsers allow this for small ones only)
}
let cur=null,hooks=null,retry=null;
function writeSlot(){
  const s=session(),uid=cur.uid||(s&&s.uid);
  const k=slotKey(uid,cur.pid,WIN);
  try{if(cur.want)localStorage.setItem(k,JSON.stringify({pid:cur.pid,v:cur.v,base:cur.base,data:cur.want,id:cur.wantId,unsure:cur.unsure}));else localStorage.removeItem(k);}catch(e){}
}
let leaving=false;
function save(data){cur.want=data;cur.wantId=rid();writeSlot();return leaving?Promise.resolve():pump();}
function pump(){
  clearTimeout(retry);
  if(!cur.busy)cur.busy=send().finally(()=>{cur.busy=null;}).catch(e=>{
    if(e.auth)askSignIn('You were signed out. Sign in again to keep saving. Nothing you just did is lost.').then(pump,()=>{});
    else if(!e.gone)retry=setTimeout(()=>pump().catch(()=>{}),15000);
    throw e;
  });
  return cur.busy;
}
async function send(){
  while(cur.want){
    if(cur.unsure){                                                     // the last save got no answer: find out whether it arrived
      const now=await getRow(cur.pid);
      if(now&&now.last_save===cur.unsure.id){cur.v=now.version;cur.base=cur.unsure.data;}
      cur.unsure=null;
    }
    const data=cur.want,id=cur.wantId;let done;
    cur.unsure={id,data};
    try{done=await putRow(cur.pid,cur.v,id,data);}catch(e){if(!e.net)cur.unsure=null;writeSlot();throw e;}
    cur.unsure=null;
    if(done.length){cur.v++;cur.base=data;if(cur.want===data)cur.want=null;writeSlot();continue;}
    const now=await getRow(cur.pid);
    if(!now&&(await getMe()).status!=='approved'){leaving=true;location.reload();throw fail('no longer approved',{gone:true});}  // the unsent practice stays in this browser, in case they are let back in
    if(!now){cur.want=null;writeSlot();throw fail('this player is gone',{gone:true});}
    if(now.last_save===id){cur.v=now.version;cur.base=data;if(cur.want===data)cur.want=null;writeSlot();continue;}
    const latest=cur.want,both=paMerge(cur.base,latest,now.progress);
    if(hooks)hooks.set(paMerge(latest,hooks.get(),both));
    cur.v=now.version;cur.base=now.progress;cur.want=both;cur.wantId=rid();writeSlot();
  }
}
async function openPages(){try{return new Set((await navigator.locks.query()).held.map(l=>l.name));}catch(e){return new Set();}}
async function flushSlots(){                                            // practice that never reached Supabase (the wifi dropped, the page was closed)
  const uid=session().uid,open=await openPages();
  for(const k of Object.keys(localStorage).filter(k=>k.startsWith(SLOT+uid+':'))){
    if(open.has('pa-win-'+k.split(':').pop()))continue;
    let s;try{s=JSON.parse(localStorage.getItem(k));}catch(e){}
    await lock('pa-flush',async()=>{
      if(!localStorage.getItem(k))return;
      for(let i=0;s&&s.data&&i<6;i++){
        const now=await getRow(s.pid);if(!now||now.last_save===s.id)break;
        let base=s.base,v=s.v;if(s.unsure&&now.last_save===s.unsure.id){base=s.unsure.data;v=now.version;}
        if((await putRow(s.pid,now.version,s.id,now.version===v?s.data:paMerge(base,s.data,now.progress))).length)break;
        if(i===5)throw fail('busy',{net:true});
      }
      localStorage.removeItem(k);
    });
  }
}
addEventListener('online',()=>{if(cur&&cur.want)pump().catch(()=>{});});

/* ---------- song files ---------- */
const fsel='&select=player,id,name,type,buf,size,path';
const filesOf=(pid,id)=>rows('strum_files?player=in.('+enc('"'+pid+'","shared"')+')'+(id?'&id=eq.'+enc(id):'')+fsel);
const findFile=async(pid,id)=>{const l=await filesOf(pid,id);return l.find(f=>f.player===pid)||l[0]||null;};
const meta=f=>({id:f.id,name:f.name,type:f.type,buf:f.buf,size:f.size,shared:f.player==='shared'});
const cacheName=p=>location.origin+'/__file/'+p;
async function fetchBytes(f){                                           // a stored file never changes, so keep a copy in this browser: the song starts faster next time
  let c=null;try{c=await caches.open('pa-files');const hit=await c.match(cacheName(f.path));if(hit)return hit.arrayBuffer();}catch(e){}
  const b=await (await req('/storage/v1/object/authenticated/'+BUCKET+'/'+f.path)).arrayBuffer();
  try{if(c)await c.put(cacheName(f.path),new Response(b.slice(0)));}catch(e){}
  return b;
}
async function dropBytes(paths){
  try{const c=await caches.open('pa-files');for(const p of paths)await c.delete(cacheName(p));}catch(e){}
  for(const p of paths)try{await req('/storage/v1/object/'+BUCKET+'/'+p,{method:'DELETE'});}catch(e){if(e.net||e.auth)throw e;}
}
async function putFile(player,id,name,type,buf,blob){
  if(blob.size>MAX)throw fail('too big',{status:413});
  const path=session().uid+'/'+rid(),old=(await rows('strum_files?player=eq.'+enc(player)+'&id=eq.'+enc(id)+fsel))[0];
  await req('/storage/v1/object/'+BUCKET+'/'+path,{method:'POST',headers:{'content-type':'application/octet-stream'},body:blob});
  try{await write('strum_files?on_conflict=owner,player,id','POST',{player,id,name:String(name||id).slice(0,300),type:String(type||'').slice(0,120),buf,size:blob.size,path});}
  catch(e){dropBytes([path]).catch(()=>{});throw e;}
  if(old)await dropBytes([old.path]).catch(()=>{});
}
const mb=n=>(n/1048576).toFixed(n<10485760?1:0)+' MB';

/* ---------- the same requests serve.js answers ---------- */
const json=(x,status)=>new Response(JSON.stringify(x),{status:status||200,headers:{'content-type':'application/json'}});
const cleanName=n=>String(n||'').trim().slice(0,30);
async function newPlayer(name,emoji,progress){
  const id='p'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
  const p=(await write('strum_players?select=id,name,emoji,created','POST',{id,name:cleanName(name)||'Player',emoji:String(emoji||'🎸').slice(0,8),created:Date.now(),progress:progress||{}}))[0];
  return p;
}
const listPlayers=async()=>(await rows('strum_players?deleted_at=is.null&order=created&select=id,name,emoji,created,xp:progress->xp,course:progress->course,basics:progress->basics'))
  .map(p=>({id:p.id,name:p.name,emoji:p.emoji,created:p.created,xp:p.xp||0,lessons:Object.keys(p.course||{}).length+Object.keys(p.basics||{}).length}));
async function erase(pid){                                              // for good: files first, then the player
  const l=await rows('strum_files?player=eq.'+enc(pid)+fsel);await dropBytes(l.map(f=>f.path));
  await write('strum_files?player=eq.'+enc(pid),'DELETE');await write('strum_players?id=eq.'+enc(pid),'DELETE');
}
async function importPlayer(text){
  let raw;try{raw=JSON.parse(text);}catch(e){}
  if(!raw||raw.playalongExport!==1)return json({error:'That is not a One More Strum player file.'},400);
  const list=await listPlayers(),p=await newPlayer((raw.name||'Imported player')+(list.some(x=>x.name===raw.name)?' (imported)':''),raw.emoji,raw.progress&&typeof raw.progress==='object'&&!Array.isArray(raw.progress)?raw.progress:{});
  const files=(raw.files||[]).filter(f=>okId(f.id)&&typeof f.data==='string'),big=[];
  try{
    for(let i=0;i<files.length;i++){
      const f=files[i];notice('Bringing in your songs and files: '+(i+1)+' of '+files.length+'. Please keep this page open.',true);
      const bin=atob(f.data),u=new Uint8Array(bin.length);for(let j=0;j<bin.length;j++)u[j]=bin.charCodeAt(j);
      if(u.length>MAX){big.push(f.name);continue;}
      await putFile(p.id,f.id,f.name,f.type,!!f.buf,new Blob([u]));
    }
  }catch(e){await erase(p.id).catch(()=>{});notice(e.net?'The connection dropped before everything was in, so nothing was imported. Your file is fine: try it again.':'The files could not be stored, so nothing was imported. Your online storage may be full.');throw e;}
  notice('');
  if(big.length){alert('Your player is in, but '+big.length+(big.length===1?' file was':' files were')+' too big for the online version (the limit is 50 MB each): '+big.join(', '));}
  return json(p);
}
async function exportFile(pid){
  notice('Getting your file ready…',true);
  try{
    if(cur&&cur.want)await pump();
    const row=await getRow(pid),l=await rows('strum_files?player=eq.'+enc(pid)+fsel);
    const parts=[JSON.stringify({playalongExport:1,name:row.name,emoji:row.emoji,progress:hooks?hooks.get():row.progress}).slice(0,-1)+',"files":['];
    for(let i=0;i<l.length;i++){
      notice('Getting your file ready: song '+(i+1)+' of '+l.length+'…',true);
      const b=await fetchBytes(l[i]),url=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(new Blob([b]));});
      parts.push((i?',':'')+JSON.stringify({id:l[i].id,name:l[i].name,type:l[i].type,buf:l[i].buf}).slice(0,-1)+',"data":"'+url.slice(url.indexOf(',')+1)+'"}');
    }
    parts.push(']}');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(parts,{type:'application/json'}));a.download='one-more-strum-'+row.name.replace(/[^\w.-]+/g,'_')+'.json';
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    notice('Saved to your downloads: '+a.download);
  }catch(e){notice('I could not get everything just now. Check your connection and try again.');}
}
async function reset(pid){                                              // the old progress and files become a removed player, so they can be brought back
  clearTimeout(retry);if(cur){try{await cur.busy;}catch(e){}cur.want=null;writeSlot();}
  const row=await getRow(pid);if(!row)return json({error:'No such player'},404);
  const keep=await newPlayer((row.name+'').slice(0,17)+' before reset',row.emoji,cur&&hooks?hooks.get():row.progress);
  await write('strum_players?id=eq.'+enc(keep.id),'PATCH',{deleted_at:new Date().toISOString()});
  await write('strum_files?player=eq.'+enc(pid),'PATCH',{player:keep.id});
  for(let i=0,v=row.version;i<5;i++){if((await putRow(pid,v,rid(),{})).length)return json({ok:true,backup:keep.id});v=(await getRow(pid)).version;}
  return json({error:'busy'},500);
}
async function api(url,o){
  const u=new URL(url,location.origin),p=u.pathname.split('/').filter(Boolean).map(decodeURIComponent),q=u.searchParams,m=(o.method||'GET').toUpperCase(),what=p[1];
  if(what==='ping'||what==='bye')return json({ok:true});
  if(what==='info')return json({dataDir:'',online:true,email:(session()||{}).email||''});
  if(what==='players'){if(m==='GET')return json(await listPlayers());const b=JSON.parse(o.body||'{}');return json(await newPlayer(b.name,b.emoji));}
  if(what==='import'&&m==='POST')return importPlayer(o.body);
  if(what==='restore'&&m==='POST'&&okId(p[2])){const x=await write('strum_players?id=eq.'+enc(p[2])+'&select=id','PATCH',{deleted_at:null});showRemoved();return x.length?json({ok:true,id:p[2]}):json({error:'not found'},404);}
  if(what!=='p'||!okId(p[2]))return json({error:'Not found'},404);
  const pid=p[2],one='strum_players?id=eq.'+enc(pid);
  if(p[3]==='progress'){
    if(m==='GET'){const r=await getRow(pid);return r?json(r.progress):json({error:'No such player'},404);}
    if(!cur||cur.pid!==pid)return json({error:'not open'},409);
    await save(JSON.parse(o.body));return json({ok:true});
  }
  if(p[3]==='profile'){
    if(m==='GET'){if(boot&&boot.id===pid)return json({name:boot.name,emoji:boot.emoji,created:boot.created});const r=await getRow(pid);return r?json({name:r.name,emoji:r.emoji,created:r.created}):json({error:'No such player'},404);}
    if(m==='PUT'){const b=JSON.parse(o.body),c={};if(cleanName(b.name))c.name=cleanName(b.name);if(b.emoji)c.emoji=String(b.emoji).slice(0,8);const r=(await write(one+'&select=name,emoji,created','PATCH',c))[0];return r?json(r):json({error:'No such player'},404);}
    if(m==='DELETE'){if(cur&&cur.pid===pid){clearTimeout(retry);const last=hooks&&hooks.get();if(last)try{await save(last);}catch(e){if(e.net||e.auth)throw e;}}const r=await write(one+'&select=id','PATCH',{deleted_at:new Date().toISOString()});showRemoved();return r.length?json({ok:true,key:pid}):json({error:'No such player'},404);}
  }
  if(p[3]==='reset'&&m==='POST')return reset(pid);
  if(p[3]==='files'){
    const id=p[4];
    if(!id)return json((await filesOf(pid)).map(meta));
    if(!okId(id))return json({error:'Not found'},404);
    if(m==='GET'){const f=await findFile(pid,id);if(!f)return json({error:'No such file'},404);const b=await fetchBytes(f);return new Response(b,{headers:{'content-type':'application/octet-stream','x-meta':enc(JSON.stringify(meta(f)))}});}
    if(m==='PUT'){
      const blob=new Blob([o.body]),name=q.get('name')||id;
      if(blob.size>MAX){notice('“'+name+'” is '+mb(blob.size)+'. The online version can keep files up to 50 MB each. An mp3 or m4a of the same song is much smaller.');return json({error:'too big'},413);}
      if(blob.size>400000)notice('Saving “'+name+'” to your account ('+mb(blob.size)+')…',true);
      try{await putFile(q.get('shared')==='1'?'shared':pid,id,name,q.get('type'),q.get('buf')==='1',blob);notice('');return json({ok:true});}
      catch(e){notice(e.net?'“'+name+'” was not saved: I lost the connection. Please add it again when you are back online.':'“'+name+'” could not be saved. Your online storage may be full: remove a recording you no longer need, then try again.');throw e;}
    }
    if(m==='DELETE'){const f=await findFile(pid,id);if(f){await write('strum_files?player=eq.'+enc(f.player)+'&id=eq.'+enc(id),'DELETE');await dropBytes([f.path]).catch(()=>{});}return json({ok:true});}
    if(m==='POST'&&p[5]==='share'){
      const f=await findFile(pid,id);if(!f)return json({error:'No such file'},404);
      const to=q.get('on')==='1'?'shared':pid;if(to!==f.player){
        const there=(await rows('strum_files?player=eq.'+enc(to)+'&id=eq.'+enc(id)+fsel))[0];
        if(there){await write('strum_files?player=eq.'+enc(to)+'&id=eq.'+enc(id),'DELETE');await dropBytes([there.path]).catch(()=>{});}
        await write('strum_files?player=eq.'+enc(f.player)+'&id=eq.'+enc(id),'PATCH',{player:to});
      }
      return json({ok:true});
    }
  }
  return json({error:'Not found'},404);
}
window.fetch=function(u,o){
  if(typeof u!=='string'||!u.startsWith('/api/'))return net(u,o);
  return api(u,o||{}).catch(e=>{
    if(e.auth){if(!/\/progress$/.test(u))askSignIn('You were signed out. Please sign in again.').then(()=>{if(!isApp)location.reload();},()=>{});return json({error:'signed out'},401);}
    if(e.net)throw new TypeError('offline');
    console.warn('One More Strum online:',e.message);return json({error:e.message},e.status||500);
  });
};
if(beacon0)navigator.sendBeacon=(u,d)=>String(u).startsWith('/api/')?true:beacon0(u,d);

/* ---------- what the player sees: a small message bar, the sign-in screen, "try again" ---------- */
const css=document.createElement('style');css.textContent=`
#paGate{--bg:#ecf1ef;--card:#fff;--ink:#18211f;--mute:#56635f;--line:#b9c6c1;--acc:#0b6b6f;--on:#fff;--bad:#b3261e;position:fixed;inset:0;z-index:100000;overflow:auto;background:var(--bg);color:var(--ink);font:17px/1.5 "Segoe UI",system-ui,sans-serif;display:flex;padding:20px}
@media(prefers-color-scheme:dark){#paGate{--bg:#101514;--card:#1a2120;--ink:#e8eeec;--mute:#9daba7;--line:#46534f;--acc:#63c9c3;--on:#071d1c;--bad:#ff8170}}
#paGate .box{margin:auto;width:100%;max-width:420px;background:var(--card);border-radius:14px;padding:26px;box-shadow:0 4px 14px rgba(20,40,36,.12)}
#paGate h1{all:unset;display:block;color:var(--ink);margin:0 0 4px;font:700 34px/1.1 Bahnschrift,"Segoe UI",system-ui,sans-serif}#paGate p{margin:6px 0;color:var(--mute)}#paGate .bad{color:var(--bad);font-weight:600;min-height:1.5em}
#paGate label{display:block;margin:14px 0 4px;font-weight:600}#paGate input[type=email],#paGate input[type=password],#paGate input[type=text]{font:inherit;width:100%;box-sizing:border-box;padding:11px 12px;border:1px solid var(--line);border-radius:9px;background:var(--bg);color:var(--ink)}
#paGate .see{font-weight:400;margin:8px 0;display:flex;gap:8px;align-items:center}#paGate button{font:inherit;font-weight:600;padding:12px 18px;border-radius:9px;border:1px solid var(--acc);background:var(--acc);color:var(--on);cursor:pointer;width:100%;margin-top:10px}
#paGate button.link{background:none;border:0;color:var(--acc);text-decoration:underline;padding:8px}#paGate .new{text-align:center;border-top:1px solid var(--line);margin-top:14px;padding-top:12px}#paGate .new button{display:inline;width:auto;margin:0;padding:4px}#paGate button[disabled]{opacity:.6;cursor:default}#paGate :focus-visible{outline:3px solid var(--acc);outline-offset:2px}
#paNote{position:fixed;left:50%;transform:translateX(-50%);bottom:18px;z-index:99999;max-width:min(560px,calc(100vw - 32px));background:#18211f;color:#fff;padding:12px 16px;border-radius:10px;font:16px/1.45 "Segoe UI",system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.35);display:flex;gap:12px;align-items:center}
#paNote button{font:inherit;background:none;border:1px solid #7f8d88;color:#fff;border-radius:7px;padding:4px 10px;cursor:pointer}
#paBar{margin-top:26px;font-size:15px}#paBar button{font:inherit}
#paPeople .who{padding:10px 0;border-bottom:1px solid var(--line)}#paPeople .nm{flex:1 1 240px;overflow-wrap:anywhere}#paPeople .nm .mute{display:block;font-size:14px}#paPeople details{margin-top:14px}#paPeople summary{cursor:pointer;font-weight:600}#paPeople .err{color:var(--bad);margin:8px 0 0}`;document.head.appendChild(css);
function gate(html){let g=document.getElementById('paGate');if(html==null){if(g)g.remove();return null;}if(!g){g=document.createElement('div');g.id='paGate';document.body.appendChild(g);}g.removeAttribute('style');g.innerHTML='<div class="box">'+html+'</div>';g.setAttribute('role','dialog');g.setAttribute('aria-modal','true');return g;}
let noteT=null;
function notice(t,stay){
  let n=document.getElementById('paNote');clearTimeout(noteT);if(!t){if(n)n.remove();return;}
  if(!n){n=document.createElement('div');n.id='paNote';n.setAttribute('role','status');document.body.appendChild(n);}
  n.innerHTML='<span>'+esc(t)+'</span>'+(stay?'':'<button type="button">OK</button>');if(!stay){n.querySelector('button').onclick=()=>n.remove();noteT=setTimeout(()=>n.remove(),12000);}
}
const why=e=>e.net?'I cannot reach the sign-in service. Check your internet connection and try again.':e.status===429?'Too many tries in a row. Wait a minute, then try again.':/invalid/i.test(e.code+e.message)?'That email and password do not match. Have another go, or press "I forgot my password".':/confirm/i.test(e.code+e.message)?'This account has not been confirmed yet. Open the link in the email you were sent, then sign in.':'That did not work: '+e.message;
let asking=null;
function askSignIn(msg){                                                 // resolves once the same person is signed in again
  if(asking)return asking;const before=cur&&cur.uid;
  return asking=new Promise(res=>{
    const g=gate('<img src="/icon.svg" alt="" width="64" height="64"><h1>One More Strum</h1><p>'+esc(msg||'Sign in to pick up where you left off.')+'</p><form><label for="paE">Email</label><input id="paE" type="email" autocomplete="username" required><label for="paP">Password</label><input id="paP" type="password" autocomplete="current-password" required><label class="see"><input type="checkbox" id="paS"> Show my password</label><div class="bad" role="alert"></div><button id="paGo">Sign in</button><button type="button" class="link" id="paF">I forgot my password</button></form>'+(before?'':'<p class="new">New here? <button type="button" class="link" id="paJ">Ask to join</button></p>'));
    if(!before)g.querySelector('#paJ').onclick=()=>join(E.value).then(ok=>{asking=null;if(ok)res();else askSignIn(msg).then(res);});
    const E=g.querySelector('#paE'),P=g.querySelector('#paP'),bad=g.querySelector('.bad'),go=g.querySelector('#paGo');(E.value?P:E).focus();
    g.querySelector('#paS').onchange=e=>{P.type=e.target.checked?'text':'password';};
    g.querySelector('form').onsubmit=async e=>{e.preventDefault();bad.textContent='';go.disabled=true;go.textContent='Signing in…';
      try{const s=keepSession(await auth('token?grant_type=password',{email:E.value.trim(),password:P.value}));asking=null;if(before&&s.uid!==before){location.href='/?pick=1';return;}gate('<p role="status">Getting your progress…</p>');if(before)gate(null);res();}
      catch(x){bad.textContent=why(x);go.disabled=false;go.textContent='Sign in';P.focus();P.select();}};
    g.querySelector('#paF').onclick=async()=>{const m=E.value.trim();if(!/.@./.test(m)){bad.textContent='Type your email first, then press "I forgot my password" again.';E.focus();return;}
      try{await auth('recover?redirect_to='+enc(location.origin+'/'),{email:m});g.querySelector('p').textContent='If '+m+' has an account, an email with a link is on its way. Open the link on this device and choose a new password. It can take a few minutes, and it may land in the spam folder.';bad.textContent='';}catch(x){bad.textContent=why(x);}};
  });
}
function join(email){                                                   // true once the request is in, false for "back"
  return new Promise(res=>{
    const g=gate('<h1>Ask to join</h1><p>This is a private guitar app. Fill this in, and the person who runs it can let you in.</p><form><label for="paN">Your name</label><input id="paN" type="text" autocomplete="name" maxlength="40" required><label for="paE">Email</label><input id="paE" type="email" autocomplete="username" required><label for="paP">Choose a password</label><input id="paP" type="password" autocomplete="new-password" minlength="8" required aria-describedby="paH"><p id="paH">At least 8 characters. Pick one you do not use anywhere else.</p><label class="see"><input type="checkbox" id="paS"> Show my password</label><div class="bad" role="alert"></div><button id="paGo">Ask to join</button><button type="button" class="link" id="paB">I already have an account</button></form>');
    const N=g.querySelector('#paN'),E=g.querySelector('#paE'),P=g.querySelector('#paP'),bad=g.querySelector('.bad'),go=g.querySelector('#paGo');E.value=email||'';N.focus();
    g.querySelector('#paS').onchange=e=>{P.type=e.target.checked?'text':'password';};
    g.querySelector('#paB').onclick=()=>res(false);
    g.querySelector('form').onsubmit=async e=>{e.preventDefault();bad.textContent='';if(!N.value.trim()){bad.textContent='Type your name, so they know who is asking.';N.focus();return;}
      go.disabled=true;go.textContent='Sending…';
      try{const x=await auth('signup',{email:E.value.trim(),password:P.value,data:{name:N.value.trim().slice(0,40)}});
        if(!x.access_token){gate('<h1>Check your email</h1><p>Open the link we sent to '+esc(E.value.trim())+', then come back here and sign in.</p>');return;}
        keepSession(x);res(true);}
      catch(x){bad.textContent=/exists|already/i.test(x.code+x.message)?'That email already has an account. Press "I already have an account" to sign in.':/weak|password/i.test(x.code+x.message)?'That password is too easy to guess. Try a longer one.':/disabled/i.test(x.code+x.message)?'Nobody new can join at the moment. Ask the person who told you about this app.':x.status===429?'Too many tries in a row. Wait a few minutes, then try again.':x.status>=500?'I could not send your request just now. Please try again later.':why(x);go.disabled=false;go.textContent='Ask to join';}};
  });
}
function waitForYes(){                                                  // resolves once the administrator has said yes, or somebody else has to sign in
  return new Promise(res=>{
    const no=me.status!=='waiting';
    const g=gate('<h1>'+(no?'Not this time':'You are on the list')+'</h1><p>'+(no?'This account is not allowed to use One More Strum. If you think that is a mistake, ask the person who runs it.':'Thanks'+(me.name?', '+esc(me.name):'')+'. The person who runs One More Strum has to let you in. Tell them you have asked: the app does not send them a message.')+'</p><p>Signed in as '+esc(session().email)+'.</p><div class="bad" role="status"></div><button id="paR">Check again</button><button type="button" class="link" id="paO">Sign out</button>');
    let t=null,done=false;const say=g.querySelector('.bad'),end=()=>{done=true;clearTimeout(t);res();};
    const look=async by=>{clearTimeout(t);if(done)return;
      try{const was=me.status;await getMe();if(done)return;if(me.status!==was){end();return;}if(by)say.textContent=no?'Nothing has changed yet.':'Not yet. This page also checks by itself.';}
      catch(e){if(e.auth){end();return;}if(by)say.textContent='I cannot reach the app right now. Check your internet connection.';}
      t=setTimeout(look,20000);};
    g.querySelector('#paR').onclick=()=>look(true);g.querySelector('#paO').onclick=()=>{done=true;clearTimeout(t);signOut();};t=setTimeout(look,20000);
  });
}
function newPassword(){                                                  // arrived from a "forgot password" or invitation email
  return new Promise(res=>{
    const g=gate('<h1>Choose a password</h1><p>For '+esc(session().email)+'. Use at least 8 characters.</p><form><input type="text" autocomplete="username" value="'+esc(session().email)+'" hidden><label for="paP">New password</label><input id="paP" type="password" autocomplete="new-password" minlength="8" required><label class="see"><input type="checkbox" id="paS"> Show my password</label><div class="bad" role="alert"></div><button>Save and start playing</button></form>'),P=g.querySelector('#paP');P.focus();
    g.querySelector('#paS').onchange=e=>{P.type=e.target.checked?'text':'password';};
    g.querySelector('form').onsubmit=async e=>{e.preventDefault();try{await auth('user',{password:P.value},{method:'PUT',headers:{authorization:'Bearer '+await token()}});gate('<p>Getting your progress…</p>');res();}catch(x){g.querySelector('.bad').textContent=why(x);}};
  });
}
function tryAgain(e){
  return new Promise(res=>{
    const g=gate('<h1>One moment</h1><p>'+(navigator.onLine===false?'You seem to be offline.':'I cannot reach your saved progress right now.')+' I will not start without it, so nothing gets overwritten.</p><p>'+(navigator.onLine===false?'I will carry on by myself as soon as you are back online.':'Check your internet connection. If nobody has played for more than a week, the free database may have gone to sleep: open your Supabase dashboard and press the button to restore it.')+'</p><button id="paR">Try again</button>');
    const go=()=>{removeEventListener('online',go);res();};addEventListener('online',go);g.querySelector('#paR').onclick=go;
    if(e&&!e.net)g.querySelector('.box').insertAdjacentHTML('beforeend','<p style="font-size:14px">Details: '+esc(e.message)+'</p>');
  });
}
async function signOut(){
  if(cur&&hooks){try{await save(hooks.get());}catch(e){}if(cur.want&&!confirm('Your latest practice has not reached your account yet. It is kept in this browser and will be sent the next time you sign in here. Sign out anyway?'))return;}
  try{const t=await token();await net(URL0+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:KEY,authorization:'Bearer '+t}});}catch(e){}
  localStorage.removeItem(SKEY);try{await caches.delete('pa-files');}catch(e){}
  leaving=true;location.href='/?pick=1';
}
async function countWaiting(){
  try{const n=(await rows('strum_members?status=eq.waiting&select=user_id')).length;if(n)notice((n===1?'Somebody is':n+' people are')+' waiting to join. Press "switch" next to your name to answer.');}catch(e){}
}
let peopleBox=null;
async function showPeople(open){                                         // the first screen, for the administrator only: who is asking, who can play
  if(isApp||!me||!me.admin)return;
  if(!peopleBox){peopleBox=document.createElement('section');peopleBox.id='paPeople';peopleBox.className='card';const m=document.querySelector('main');m.insertBefore(peopleBox,removedBox);}
  let l;try{l=await rows('strum_members?order=asked_at&select=user_id,email,name,status,admin,asked_at');}catch(e){peopleBox.innerHTML='<strong>People</strong><p class="mute">I could not get the list just now.</p>';return;}
  const of=s=>l.filter(p=>p.status===s),day=t=>new Date(t).toLocaleDateString(),
    btn=(p,what,text,first)=>'<button type="button" class="btn'+(first?' primary':'')+'" data-who="'+esc(p.user_id)+'" data-what="'+what+'" aria-label="'+esc(text+': '+(p.name||p.email))+'">'+text+'</button>',
    line=(p,b)=>'<div class="row who"><span class="nm"><b>'+esc(p.name||'(no name)')+'</b> '+esc(p.email)+'<span class="mute"> '+(p.admin?'you, the administrator':'asked '+day(p.asked_at))+'</span></span>'+b+'</div>',
    w=of('waiting'),a=of('approved'),d=of('declined');
  peopleBox.innerHTML='<strong>'+(w.length?(w.length===1?'1 person is':w.length+' people are')+' waiting to join':'People')+'</strong>'
    +(w.length?'<p class="mute">Only let in people you know. The email is what they typed and has not been checked, so ask them first if you are not sure.</p>'+w.map(p=>line(p,btn(p,'approved','Let in',1)+btn(p,'declined','Say no'))).join(''):'<p class="mute">Nobody is waiting. To invite somebody, send them the address of this page and tell them to press "Ask to join".</p>')
    +'<details data-k="a"><summary>Can play ('+a.length+')</summary>'+a.map(p=>line(p,p.admin?'':btn(p,'declined','Turn off'))).join('')+'<p class="mute">Turning somebody off locks them out but keeps their practice. You cannot see what anybody else has saved.</p></details>'
    +(d.length?'<details data-k="d"><summary>Not allowed ('+d.length+')</summary>'+d.map(p=>line(p,btn(p,'approved','Let in')+btn(p,'delete','Delete'))).join('')+'</details>':'')+'<p class="err" role="alert"></p>';
  (open||[]).forEach(k=>{const x=peopleBox.querySelector('[data-k='+k+']');if(x)x.open=true;});
  peopleBox.onclick=async e=>{
    const b=e.target.closest('[data-who]');if(!b)return;const p=l.find(x=>x.user_id===b.dataset.who),what=b.dataset.what;
    if((what==='delete'||p.status==='approved')&&!b.dataset.sure){b.dataset.sure=1;b.textContent=what==='delete'?'Really delete?':'Really turn off?';b.classList.add('bad');return;}
    b.disabled=true;
    try{await req('/rest/v1/rpc/strum_decide',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({who:p.user_id,what})});await showPeople([...peopleBox.querySelectorAll('details[open]')].map(x=>x.dataset.k));}
    catch(x){b.disabled=false;peopleBox.querySelector('.err').textContent=/saved practice/.test(x.message)?'This account has saved practice, so it is kept. It stays locked out.':'That did not work. Check your connection and try again.';}
  };
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&peopleBox&&!peopleBox.querySelector('[data-sure]'))showPeople([...peopleBox.querySelectorAll('details[open]')].map(x=>x.dataset.k));});
let removedBox=null;
async function showRemoved(){                                            // the first screen: who is signed in, and players that can be brought back
  if(isApp)return;
  if(!removedBox){removedBox=document.createElement('div');removedBox.id='paBar';document.querySelector('main').appendChild(removedBox);showPeople();}
  let l=[];try{l=await rows('strum_players?deleted_at=not.is.null&order=deleted_at.desc&select=id,name,emoji,deleted_at');}catch(e){}
  removedBox.innerHTML='<p class="mute">Signed in as '+esc((session()||{}).email)+' <button type="button" class="btn" id="paOut">Sign out</button></p>'+(l.length?'<details><summary>Removed players ('+l.length+')</summary><p class="mute">They are hidden, not erased. Bring one back, or delete it for good to free up space.</p>'+l.map(p=>'<div class="row" style="margin:8px 0"><span>'+esc(p.emoji)+' '+esc(p.name)+' <span class="mute">removed '+new Date(p.deleted_at).toLocaleDateString()+'</span></span><button type="button" class="btn" data-back="'+esc(p.id)+'">Bring back</button><button type="button" class="btn" data-gone="'+esc(p.id)+'">Delete for good</button></div>').join('')+'</details>':'');
  removedBox.querySelector('#paOut').onclick=signOut;
  removedBox.onclick=async e=>{
    const b=e.target.closest('[data-back],[data-gone]');if(!b)return;
    if(b.dataset.gone&&!b.dataset.sure){b.dataset.sure=1;b.textContent='Really delete? This cannot be undone';b.classList.add('bad');return;}
    b.disabled=true;
    try{if(b.dataset.back){await write('strum_players?id=eq.'+enc(b.dataset.back),'PATCH',{deleted_at:null});location.href='/?pick=1';}else{await erase(b.dataset.gone);await showRemoved();const d=removedBox.querySelector('details');if(d)d.open=true;}}
    catch(x){b.disabled=false;notice('That did not work. Check your connection and try again.');}
  };
}

/* ---------- start ---------- */
let boot=null;
window.PA_ONLINE={get boot(){return boot.progress;},bind(h){hooks=h;},exportFile,signOut,unsaved:()=>!!(cur&&cur.want)};
(async()=>{
  const h=new URLSearchParams(location.hash.slice(1)),pid=new URLSearchParams(location.search).get('p');let setPw=false,msg='';
  if(h.get('access_token')&&session()&&session().uid!==claims(h.get('access_token')).sub){history.replaceState(null,'',location.pathname+location.search);notice('That link is for a different account. Sign out first, then open the link again.');}
  else if(h.get('access_token')&&h.get('refresh_token')){keepSession({access_token:h.get('access_token'),refresh_token:h.get('refresh_token'),expires_in:h.get('expires_in')});setPw=/recovery|invite|signup/.test(h.get('type')||'');history.replaceState(null,'',location.pathname+location.search);}
  else if(h.get('error_description')){msg='That link did not work: it may have been used already or be too old. Sign in, or press "I forgot my password" for a new one.';history.replaceState(null,'',location.pathname+location.search);}
  if(isApp&&!okId(pid)){location.replace('/');return;}
  for(;;){
    try{
      if(!session())await askSignIn(msg);
      if(setPw){await newPassword();setPw=false;}
      if((await getMe()).status!=='approved'){await waitForYes();gate('<p role="status">Getting your progress…</p>');continue;}
      await flushSlots();
      if(isApp){
        boot=await getRow(pid);if(!boot||boot.deleted_at){location.replace('/?pick=1');return;}
        cur={pid,uid:session().uid,v:boot.version,base:boot.progress,want:null,wantId:'',unsure:null,busy:null};
      }else await rows('strum_players?select=id&limit=1');           // make sure the list can really be read before showing "Welcome, let's set you up"
      break;
    }catch(e){if(e.auth)continue;await tryAgain(e);gate('<p role="status">Getting your progress…</p>');}
  }
  const s=document.createElement('script');s.textContent=main.textContent;main.after(s);
  gate(null);if(!isApp)showRemoved();else if(me.admin)countWaiting();
})();
})();
