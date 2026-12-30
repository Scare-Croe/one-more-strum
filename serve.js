/* One More Strum server: serves the app and keeps every player's data in a normal folder on this PC.
   Data folder: Documents\PlayAlong data  (change it with the PLAYALONG_DATA environment variable)
   The server stops a few seconds (3 s) after the last One More Strum window is closed; a page reload does not stop it. */
const http=require('http'),fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process');
const PORT=+process.env.PLAYALONG_PORT||8765;
const DATA=process.env.PLAYALONG_DATA||path.join(os.homedir(),'Documents','PlayAlong data');
const KEEP_RUNNING=!!process.env.PLAYALONG_KEEP;                 // development: never stop by itself
const types={'.js':'text/javascript','.mjs':'text/javascript','.woff2':'font/woff2','.woff':'font/woff','.sf2':'application/octet-stream','.txt':'text/plain','.md':'text/plain','.html':'text/html','.json':'application/json'};
const vendor=path.join(__dirname,'vendor');
let VERSION='?';try{VERSION=JSON.parse(fs.readFileSync(path.join(__dirname,'package.json'),'utf8')).version||'?';}catch(_){}   // single source of the app version: package.json
const dir=(...p)=>{const d=path.join(DATA,...p);fs.mkdirSync(d,{recursive:true});return d;};
dir('players');dir('shared');
const okId=s=>/^[A-Za-z0-9_.-]{1,80}$/.test(s||'')&&!/^\.+$/.test(s);
const readJSON=(f,def)=>{try{return JSON.parse(fs.readFileSync(f,'utf8'));}catch(e){return def;}};
function writeAtomic(f,data){const t=f+'.tmp';fs.writeFileSync(t,data);fs.renameSync(t,f);}
const playerDir=id=>path.join(DATA,'players',id);
const filesDir=scope=>scope==='shared'?dir('shared'):dir('players',scope,'files');
function listPlayers(){
  return fs.readdirSync(path.join(DATA,'players'),{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>{
    const pr=readJSON(path.join(playerDir(e.name),'profile.json'),null);if(!pr)return null;
    const prog=readJSON(path.join(playerDir(e.name),'progress.json'),{});
    return {id:e.name,name:pr.name,emoji:pr.emoji||'🎸',created:pr.created,xp:prog.xp||0,lessons:Object.keys(prog.course||{}).length+Object.keys(prog.basics||{}).length};
  }).filter(Boolean).sort((a,b)=>(a.created||0)-(b.created||0));
}
function newPlayer(name,emoji){
  name=String(name||'').trim().slice(0,30)||'Player';
  let id='p'+Date.now().toString(36);
  while(fs.existsSync(playerDir(id)))id+='x';
  dir('players',id,'files');
  const pr={name,emoji:String(emoji||'🎸').slice(0,8),created:Date.now()};
  writeAtomic(path.join(playerDir(id),'profile.json'),JSON.stringify(pr));
  writeAtomic(path.join(playerDir(id),'progress.json'),'{}');
  return Object.assign({id},pr);
}
function fileMeta(scope,id){return readJSON(path.join(filesDir(scope),id+'.json'),null);}
function listFiles(pid){
  const out=[];
  for(const scope of [pid,'shared']){
    const d=filesDir(scope);
    for(const f of fs.readdirSync(d)){
      if(!f.endsWith('.json'))continue;const m=readJSON(path.join(d,f),null);if(!m)continue;
      out.push({id:m.id,name:m.name,type:m.type||'',buf:!!m.buf,size:m.size||0,shared:scope==='shared'});
    }
  }
  return out;
}
function findScope(pid,id){for(const s of [pid,'shared'])if(fs.existsSync(path.join(filesDir(s),id+'.json')))return s;return null;}
function body(q,limit){return new Promise((res,rej)=>{const c=[];let n=0;q.on('data',b=>{n+=b.length;if(n>limit){rej(new Error('too big'));q.destroy();return;}c.push(b);});q.on('end',()=>res(Buffer.concat(c)));q.on('error',rej);});}
const send=(r,code,obj)=>{r.statusCode=code;r.setHeader('content-type','application/json');r.end(JSON.stringify(obj));};
/* move a player's folder. Windows refuses while something has it open (File Explorer, a virus scan), so try a few times and then copy instead */
async function moveFolder(from,to){
  for(let i=0;i<4;i++){try{fs.renameSync(from,to);return;}catch(e){if(e.code==='ENOENT')throw e;await new Promise(r=>setTimeout(r,120));}}
  fs.cpSync(from,to,{recursive:true});
  fs.rmSync(path.join(from,'profile.json'),{force:true,maxRetries:5,retryDelay:100});            // without this file the player is no longer listed, even if the empty folder stays
  try{fs.rmSync(from,{recursive:true,force:true,maxRetries:3,retryDelay:100});}catch(e){}
}
function backupProgress(pid){
  const f=path.join(playerDir(pid),'progress.json');if(!fs.existsSync(f))return null;
  const stamp=new Date().toISOString().replace(/[:T]/g,'-').slice(0,19);
  const b=path.join(dir('players',pid,'backups'),'progress-'+stamp+'.json');fs.copyFileSync(f,b);return b;
}
/* ---- stopping by itself ----
   Every open page pings with its own id and says bye when it closes. When no page is left the server stops after a very short
   grace (default 3 s: a reload says bye and then pings again at once, so it does not stop the server). Pages that vanish without
   saying bye (a crash) are forgotten after 3 minutes. */
const BYE_GRACE=+process.env.PLAYALONG_GRACE_MS||3000;
const started=Date.now();
const windows=new Map();let everPinged=false,emptySince=0,lastPageServed=0;
if(!KEEP_RUNNING)setInterval(()=>{
  const now=Date.now();
  for(const [id,t] of windows)if(now-t>180000)windows.delete(id);
  if(everPinged&&!windows.size&&now-lastPageServed>=15000){if(!emptySince)emptySince=now;if(now-emptySince>=BYE_GRACE){console.log('One More Strum window closed. Stopping.');process.exit(0);}}
  else emptySince=0;
  if(!everPinged&&now-started>120000){console.log('No window opened. Stopping.');process.exit(0);}
},250);

async function api(q,r,u,query){
  const parts=u.split('/').filter(Boolean);                                   // ['api',...]
  const m=q.method;
  if(parts[1]==='ping'){const w=query.get('w');if(w){windows.set(w.slice(0,40),Date.now());everPinged=true;emptySince=0;}return send(r,200,{ok:true,app:'playalong',dataDir:DATA});}
  if(parts[1]==='bye'){windows.delete((query.get('w')||'').slice(0,40));r.statusCode=204;return r.end();}
  if(parts[1]==='players'&&parts.length===2){
    if(m==='GET')return send(r,200,listPlayers());
    if(m==='POST'){const b=JSON.parse((await body(q,10000)).toString()||'{}');return send(r,200,newPlayer(b.name,b.emoji));}
  }
  if(parts[1]==='import'&&m==='POST'){
    const raw=JSON.parse((await body(q,400*1024*1024)).toString());
    if(!raw||raw.playalongExport!==1)return send(r,400,{error:'That is not a One More Strum player file.'});
    const p=newPlayer((raw.name||'Imported player')+(listPlayers().some(x=>x.name===raw.name)?' (imported)':''),raw.emoji);
    writeAtomic(path.join(playerDir(p.id),'progress.json'),JSON.stringify(raw.progress||{}));
    for(const f of raw.files||[]){if(!okId(f.id))continue;const d=filesDir(p.id);fs.writeFileSync(path.join(d,f.id+'.bin'),Buffer.from(f.data,'base64'));writeAtomic(path.join(d,f.id+'.json'),JSON.stringify({id:f.id,name:f.name,type:f.type,buf:f.buf,size:Buffer.byteLength(f.data,'base64')}));}
    return send(r,200,p);
  }
  if(parts[1]==='restore'&&m==='POST'&&okId(parts[2])){                       // undo: put a removed player back
    const from=path.join(DATA,'removed-players',parts[2]),pid=parts[2].replace(/-\d+$/,'');
    if(!fs.existsSync(from))return send(r,404,{error:'That player is not in the removed folder.'});
    if(fs.existsSync(path.join(playerDir(pid),'profile.json')))return send(r,409,{error:'That player is already here.'});
    fs.rmSync(playerDir(pid),{recursive:true,force:true});await moveFolder(from,playerDir(pid));return send(r,200,{ok:true,id:pid});
  }
  if(parts[1]==='open-folder'&&m==='POST'){cp.spawn('explorer.exe',[DATA],{detached:true,stdio:'ignore'}).unref();return send(r,200,{ok:true});}
  if(parts[1]==='info')return send(r,200,{dataDir:DATA});
  if(parts[1]==='p'&&okId(parts[2])){
    const pid=parts[2];if(!fs.existsSync(playerDir(pid)))return send(r,404,{error:'No such player'});
    const what=parts[3];
    if(what==='progress'){
      const f=path.join(playerDir(pid),'progress.json');
      if(m==='GET'){r.setHeader('content-type','application/json');return r.end(fs.existsSync(f)?fs.readFileSync(f):'{}');}
      if(m==='PUT'||m==='POST'){const t=(await body(q,20*1024*1024)).toString();JSON.parse(t);writeAtomic(f,t);return send(r,200,{ok:true});}
    }
    if(what==='profile'){
      const f=path.join(playerDir(pid),'profile.json');
      if(m==='GET')return send(r,200,readJSON(f,{}));
      if(m==='PUT'){const b=JSON.parse((await body(q,10000)).toString()),pr=readJSON(f,{});if(b.name)pr.name=String(b.name).trim().slice(0,30)||pr.name;if(b.emoji)pr.emoji=String(b.emoji).slice(0,8);writeAtomic(f,JSON.stringify(pr));return send(r,200,pr);}
      if(m==='DELETE'){const key=pid+'-'+Date.now(),to=path.join(dir('removed-players'),key);await moveFolder(playerDir(pid),to);return send(r,200,{ok:true,movedTo:to,key});}
    }
    if(what==='reset'&&m==='POST'){
      const b=backupProgress(pid);writeAtomic(path.join(playerDir(pid),'progress.json'),'{}');
      const d=filesDir(pid);for(const f of fs.readdirSync(d))fs.rmSync(path.join(d,f),{force:true});
      return send(r,200,{ok:true,backup:b});
    }
    if(what==='export'&&m==='GET'){
      const pr=readJSON(path.join(playerDir(pid),'profile.json'),{}),out={playalongExport:1,name:pr.name,emoji:pr.emoji,progress:readJSON(path.join(playerDir(pid),'progress.json'),{}),files:[]};
      const d=filesDir(pid);
      for(const f of fs.readdirSync(d)){if(!f.endsWith('.json'))continue;const mt=readJSON(path.join(d,f),null);if(!mt)continue;const bin=path.join(d,mt.id+'.bin');if(fs.existsSync(bin))out.files.push({id:mt.id,name:mt.name,type:mt.type,buf:mt.buf,data:fs.readFileSync(bin).toString('base64')});}
      r.setHeader('content-type','application/json');r.setHeader('content-disposition','attachment; filename="one-more-strum-'+String(pr.name||'player').replace(/[^\w.-]+/g,'_')+'.json"');
      return r.end(JSON.stringify(out));
    }
    if(what==='files'){
      const id=parts[4];
      if(!id&&m==='GET')return send(r,200,listFiles(pid));
      if(id&&okId(id)){
        if(m==='GET'){
          const s=findScope(pid,id);if(!s)return send(r,404,{error:'No such file'});
          const mt=fileMeta(s,id);r.setHeader('content-type','application/octet-stream');r.setHeader('x-meta',encodeURIComponent(JSON.stringify(mt)));
          return r.end(fs.readFileSync(path.join(filesDir(s),id+'.bin')));
        }
        if(m==='PUT'){
          const buf=await body(q,400*1024*1024),scope=query.get('shared')==='1'?'shared':pid,d=filesDir(scope);
          fs.writeFileSync(path.join(d,id+'.bin'),buf);
          writeAtomic(path.join(d,id+'.json'),JSON.stringify({id,name:query.get('name')||id,type:query.get('type')||'',buf:query.get('buf')==='1',size:buf.length}));
          return send(r,200,{ok:true});
        }
        if(m==='DELETE'){const s=findScope(pid,id);if(s){const d=filesDir(s);fs.rmSync(path.join(d,id+'.bin'),{force:true});fs.rmSync(path.join(d,id+'.json'),{force:true});}return send(r,200,{ok:true});}
        if(m==='POST'&&parts[5]==='share'){
          const from=findScope(pid,id);if(!from)return send(r,404,{error:'No such file'});
          const to=query.get('on')==='1'?'shared':pid;if(to===from)return send(r,200,{ok:true});
          for(const ext of ['.bin','.json'])fs.renameSync(path.join(filesDir(from),id+ext),path.join(filesDir(to),id+ext));
          return send(r,200,{ok:true});
        }
      }
    }
  }
  send(r,404,{error:'Not found'});
}
http.createServer(async(q,r)=>{
  try{
    // Only this computer's own One More Strum page may talk to the server (blocks other websites from sending requests to it)
    const hp=String(q.headers.host||'').toLowerCase(),okHost=['localhost:'+PORT,'127.0.0.1:'+PORT];
    const org=q.headers.origin;
    if(!okHost.includes(hp)||(org&&!okHost.some(h=>org.toLowerCase()==='http://'+h))){r.statusCode=403;r.end('forbidden');return;}
    const url=new URL(q.url,'http://localhost'),u=decodeURIComponent(url.pathname);
    if(u.startsWith('/api/'))return await api(q,r,u,url.searchParams);
    if(u.startsWith('/vendor/')){
      const f=path.join(__dirname,u);
      if(!f.startsWith(vendor+path.sep)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;r.end('not found');return;}
      r.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(r);return;
    }
    const page=(u==='/app'||u==='/playalong.html')?'playalong.html':(u==='/'||u==='/picker')?'picker.html':null;
    if(!page){r.statusCode=404;r.end('not found');return;}
    lastPageServed=Date.now();everPinged=true;   // opening a page counts as a live window (so a reload is not mistaken for closing)
    r.setHeader('content-type','text/html; charset=utf-8');r.setHeader('cache-control','no-store');r.end(fs.readFileSync(path.join(__dirname,page),'utf8').split('__APP_VERSION__').join(VERSION));
  }catch(e){try{send(r,500,{error:String(e&&e.message||e)});}catch(_){}}
}).listen(PORT,'127.0.0.1',()=>console.log('One More Strum is running at http://localhost:'+PORT+'  data folder: '+DATA));
