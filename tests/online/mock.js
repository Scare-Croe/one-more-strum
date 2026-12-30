/* A pretend Supabase (sign-in, database rows, private files) and a pretend web host for dist/. For tests only: it copies the parts of
   the real service that online/cloud.js uses, including "an account only ever sees its own rows". ctl switches faults on. */
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const users={'a@test.invalid':{id:crypto.randomUUID(),password:'pretend-a'},'b@test.invalid':{id:crypto.randomUUID(),password:'pretend-b'}};
const db={strum_players:[],strum_files:[],strum_members:[]},objects=new Map(),PK={strum_players:['owner','id'],strum_files:['owner','player','id']};
const member=(email,x)=>db.strum_members.push({user_id:users[email].id,email,name:'',status:'waiting',admin:false,asked_at:new Date().toISOString(),...x});
member('a@test.invalid',{name:'Ann',status:'approved',admin:true});member('b@test.invalid',{name:'Bob',status:'approved'});
const mine=id=>db.strum_members.find(m=>m.user_id===id)||{};
const access=new Map(),refresh=new Map(),ctl={down:false,dropPatch:0,log:[],mail:[]};
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
function grant(email,ttl){const u=users[email],at=b64({alg:'none'})+'.'+b64({sub:u.id,email,role:'authenticated',n:crypto.randomUUID()})+'.x',rt=crypto.randomUUID();access.set(at,u.id);refresh.set(rt,email);return {access_token:at,refresh_token:rt,token_type:'bearer',expires_in:ttl||ctl.ttl||3600,user:{id:u.id,email}};}
const jpath=(row,e)=>{const [n,...p]=e.split('->');return p.reduce((v,k)=>v==null?null:v[k]===undefined?null:v[k],row[n]);};
function filter(list,q,owner){
  let l=list.filter(r=>r.owner===owner);
  for(const [k,v] of q){
    if(['select','order','limit','on_conflict'].includes(k))continue;
    let m;const s=r=>r[k]==null?null:String(r[k]);
    if(m=v.match(/^eq\.(.*)$/))l=l.filter(r=>s(r)===m[1]);
    else if(m=v.match(/^in\.\((.*)\)$/)){const set=m[1].split(',').map(x=>x.replace(/^"|"$/g,''));l=l.filter(r=>set.includes(s(r)));}
    else if(v==='is.null')l=l.filter(r=>r[k]==null);else if(v==='not.is.null')l=l.filter(r=>r[k]!=null);
    else throw new Error('mock does not know the filter '+k+'='+v);
  }
  return l;
}
const view=(l,q)=>{const s=q.get('select');return !s?l:l.map(r=>Object.fromEntries(s.split(',').map(c=>{const [a,e]=c.includes(':')?c.split(':'):[c.split('->').pop(),c];if(!e.includes('->')&&!(e in r))throw new Error('no column '+e);return [a,jpath(r,e)];})));};
/* the same lock as the real database: an account that is not approved sees and saves nothing */
const COLS={strum_players:{emoji:'🎸',progress:{},version:0,last_save:null,deleted_at:null,created:0},strum_files:{type:'',buf:false,size:0}};
function supabase(q,r){
  const ch=[];q.on('data',c=>ch.push(c));q.on('error',()=>{});q.on('end',()=>{
    if(ctl.down){q.socket.destroy();return;}
    const H={'access-control-allow-origin':'*','access-control-allow-headers':'*, authorization, apikey, content-type, prefer','access-control-allow-methods':'*'};
    const send=(c,o,x)=>{r.writeHead(c,{...H,'content-type':'application/json',...x});r.end(o===undefined?'':Buffer.isBuffer(o)?o:JSON.stringify(o));};
    if(q.method==='OPTIONS')return send(204);
    const u=new URL(q.url,'http://x'),body=Buffer.concat(ch),J=()=>JSON.parse(body.toString()||'{}'),p=u.pathname;ctl.log.push(q.method+' '+q.url.slice(0,160));
    try{
      if(q.headers.apikey!=='sb_publishable_test')return send(401,{message:'No API key found in request'});
      const at=(q.headers.authorization||'').replace(/^Bearer /,''),me=access.get(at);
      if(p==='/auth/v1/token'){const b=J();
        if(u.searchParams.get('grant_type')==='password'){const x=users[b.email];return x&&x.password===b.password?send(200,grant(b.email)):send(400,{error_code:'invalid_credentials',msg:'Invalid login credentials'});}
        const e=refresh.get(b.refresh_token);if(!e)return send(400,{error_code:'refresh_token_not_found',msg:'Invalid Refresh Token'});refresh.delete(b.refresh_token);return send(200,grant(e));}
      if(p==='/auth/v1/signup'){const b=J();if(ctl.closed)return send(422,{error_code:'signup_disabled',msg:'Signups not allowed for this instance'});if(users[b.email])return send(422,{error_code:'user_already_exists',msg:'User already registered'});users[b.email]={id:crypto.randomUUID(),password:b.password};member(b.email,{name:(b.data||{}).name||''});return send(200,grant(b.email));}
      if(p==='/auth/v1/recover'){ctl.mail.push(J().email);return send(200,{});}
      if(!me)return p.startsWith('/storage')?send(400,{statusCode:'403',error:'Unauthorized',message:'jwt expired'}):send(401,{code:'PGRST303',message:'JWT expired'});
      if(p==='/auth/v1/user'&&q.method==='PUT'){Object.values(users).find(x=>x.id===me).password=J().password;return send(200,{});}
      if(p==='/auth/v1/logout'){access.delete(at);return send(204);}
      let m;
      if(p==='/rest/v1/rpc/strum_decide'){const b=J(),w=mine(b.who);if(!mine(me).admin||w.admin)return send(403,{code:'42501',message:'only the administrator can do this'});
        if(b.what==='delete'){if(db.strum_players.some(x=>x.owner===b.who))return send(409,{code:'23503',message:'this account has saved practice'});if(w.status==='declined'){db.strum_members=db.strum_members.filter(x=>x!==w);delete users[w.email];}}else w.status=b.what;return send(204);}
      if(p==='/rest/v1/strum_members'){if(q.method!=='GET')return send(403,{code:'42501',message:'permission denied'});const l=db.strum_members.filter(x=>mine(me).admin||x.user_id===me).map(x=>({...x,owner:me}));return send(200,view(filter(l,u.searchParams,me),u.searchParams));}
      const locked=mine(me).status!=='approved';
      if(locked&&p.startsWith('/storage'))return send(400,{statusCode:'403',message:'row level security'});
      if(locked){if(q.method==='POST')return send(403,{code:'42501',message:'row level security'});return send(200,[]);}
      if(m=p.match(/^\/rest\/v1\/(strum_\w+)$/)){
        const T=m[1],Q=u.searchParams;
        if(q.method==='GET'){let l=filter(db[T],Q,me);const o=(Q.get('order')||'').split('.');if(o[0])l=[...l].sort((a,b)=>(a[o[0]]>b[o[0]]?1:-1)*(o[1]==='desc'?-1:1));if(Q.get('limit'))l=l.slice(0,+Q.get('limit'));return send(200,view(l,Q));}
        if(q.method==='POST'){const row={...COLS[T],owner:me,...J()};if(row.owner!==me)return send(403,{code:'42501',message:'row level security'});const i=db[T].findIndex(x=>PK[T].every(k=>x[k]===row[k]));if(i>=0){if(!Q.get('on_conflict'))return send(409,{code:'23505'});db[T][i]=row;}else db[T].push(row);return send(201,view([row],Q));}
        if(q.method==='PATCH'){const l=filter(db[T],Q,me),b=J();l.forEach(x=>Object.assign(x,JSON.parse(JSON.stringify(b))));if(ctl.dropPatch>0&&b.progress){ctl.dropPatch--;q.socket.destroy();return;}return send(200,view(l,Q));}
        if(q.method==='DELETE'){const l=filter(db[T],Q,me);db[T]=db[T].filter(x=>!l.includes(x));return send(200,view(l,Q));}
      }
      if(m=p.match(/^\/storage\/v1\/object\/(authenticated\/)?strum-files\/(.+)$/)){
        const k=decodeURIComponent(m[2]);if(k.split('/')[0]!==me)return send(400,{statusCode:'404',error:'not_found',message:'Object not found'});
        if(q.method==='POST'){if(ctl.full)return send(400,{statusCode:'403',message:'quota'});if(objects.has(k))return send(400,{statusCode:'409',error:'Duplicate'});objects.set(k,body);return send(200,{Key:k});}
        if(!objects.has(k))return send(400,{statusCode:'404',error:'not_found',message:'Object not found'});
        if(q.method==='GET')return send(200,objects.get(k),{'content-type':'application/octet-stream'});
        if(q.method==='DELETE'){objects.delete(k);return send(200,{message:'Successfully deleted'});}
      }
      send(404,{message:'mock: '+q.method+' '+p});
    }catch(e){send(400,{message:'mock error: '+e.message});}
  });
}
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.txt':'text/plain','.woff2':'font/woff2','.woff':'font/woff','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'};
function site(dir,base){                                                  // like the real host: /app shows app.html. With a base it is GitHub Pages (its own folder, no _headers), without one _headers is obeyed
  const rules=[];let cur;if(!base)for(const l of fs.readFileSync(path.join(dir,'_headers'),'utf8').split('\n')){if(/^\S/.test(l))rules.push(cur={at:l.trim().replace(/\*$/,''),h:[]});else if(l.trim())cur.h.push(l.trim());}
  return (q,r)=>{
    let u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(base){if(u===base){r.writeHead(301,{location:base+'/'});return r.end();}if(!u.startsWith(base+'/')){r.statusCode=404;return r.end('not found');}u=u.slice(base.length);}let f=path.join(dir,u==='/'?'index.html':u);if(!fs.existsSync(f)&&fs.existsSync(f+'.html'))f+='.html';
    for(const s of rules)if(u.startsWith(s.at))for(const h of s.h){if(h[0]==='!')r.removeHeader(h.slice(1).trim());else{const i=h.indexOf(':');r.setHeader(h.slice(0,i),h.slice(i+1).trim());}}
    if(!f.startsWith(dir)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end('not found');}
    r.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(r);
  };
}
module.exports={users,db,objects,access,refresh,ctl,grant,start:(dir,sitePort,apiPort,base)=>[http.createServer(site(dir,base)).listen(sitePort,'127.0.0.1'),http.createServer(supabase).listen(apiPort,'127.0.0.1')]};
