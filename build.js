/* node build.js   makes the website version of One More Strum in dist/ from the same files the desktop version uses.
   The Supabase address and publishable key come from online/config.json (or PA_SUPABASE_URL / PA_SUPABASE_KEY).
   basePath there is the folder part of the website's address: "/one-more-strum" on GitHub Pages, "" when the site has an address of its own (or PA_BASE).
   Nothing here needs installing. If a sentence listed in WORDS is changed in the app, the build stops and says which one. */
const fs=require('fs'),path=require('path');
const R=f=>path.join(__dirname,f),read=f=>fs.readFileSync(R(f),'utf8').replace(/\r\n/g,'\n');
const stop=m=>{console.error('\nBuild stopped: '+m+'\n');process.exit(1);};
const out=path.resolve(__dirname,(process.argv.find(a=>a.startsWith('--out='))||'--out=dist').slice(6));
const cfg=JSON.parse(read('online/config.json')),url=(process.env.PA_SUPABASE_URL||cfg.supabaseUrl||'').trim().replace(/\/+$/,''),key=(process.env.PA_SUPABASE_KEY||cfg.supabasePublishableKey||'').trim();
const base=(process.env.PA_BASE!==undefined?process.env.PA_BASE:cfg.basePath||'').trim().replace(/\/+$/,'');
if(base&&!/^(\/[a-z0-9._-]+)+$/i.test(base))stop('basePath in online/config.json should look like /one-more-strum (or be empty).');

/* the key ends up in the page, so it must be the public one */
if(/YOUR-PROJECT/.test(url)||/PASTE-/.test(key)||!url||!key)stop('fill in online/config.json first: the project address and the publishable key from Supabase.');
if(!/^https:\/\/[a-z0-9.-]+$/i.test(url)&&!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(url))stop('the Supabase address should look like https://abcdefgh.supabase.co');
let role='';try{role=JSON.parse(Buffer.from(key.split('.')[1]||'','base64').toString()).role||'';}catch(e){}
if(/^sb_secret_/.test(key)||role&&role!=='anon')stop('that is a SECRET Supabase key. Never put it here: anyone could read it. Use the publishable key (it starts with sb_publishable_).');

/* sentences that are only true for the desktop version, and what the website says instead */
const WORDS={
'playalong.html':[
 ["Keep the words so I can sing along with the chords (stays on this computer only)","Keep the words so I can sing along with the chords (only your account can see them)"],
 ["The recording stays on this computer. You can also add it later","The recording is kept in your private account. You can also add it later"],
 ["The file stays on this computer. Search for","The file is kept in your private account. Search for"],
 ["Keep this recording so I can play along with the real song (stays on this computer)","Keep this recording so I can play along with the real song (only your account can see it)"],
 ["I could not save your progress to the data folder. Is One More Strum still running?","I could not reach your account just now. Your progress is safe in this browser, and I will keep trying to send it."],
 ["(kept in your data folder; tick Share to let every player use one)","(kept in your account; tick Share to let every player use one)"],
 ["It will be removed from your data folder. Your original file is not touched.","It will be removed from your account. Your original file is not touched."],
 ["is removed from this browser, along with","is removed from your account, along with"],
 ["This permanently deletes it from this computer, and it cannot be undone.","This permanently deletes it from your account, and it cannot be undone."],
 ["Everything is saved in a folder on this computer after every change.","Everything is saved to your account after every change."],
 ["Close One More Strum and open it again from its icon. Your progress is safe.","Check your internet connection, then reload. Your progress is safe."],
 ["<p>Everything is saved in a normal folder on this computer, so clearing your browser cannot erase it:</p><p><code>'+esc(info.dataDir)+'</code></p>","<p>Everything is saved to your private account, so you can carry on from any computer, tablet or phone. You are signed in as <strong>'+esc(info.email||'')+'</strong>.</p>"],
 ["<button id=\"setOpen\">Open the data folder</button>","<button id=\"setOut\">Sign out</button>"],
 ["$('setOpen').onclick=async()=>{try{await fetch('/api/open-folder',{method:'POST'});}catch(e){toast('I could not open the folder. It is: '+info.dataDir);}};","$('setOut').onclick=()=>PA_ONLINE.signOut();"],
 ["so it is also how you move to another computer. Backing up is just copying the folder.","so it is also how you bring a player over from the desktop version. Export now and then to keep a backup of your own."],
 ["The folder is not deleted. It is moved to \"removed-players\" inside the data folder, so it can still be recovered by hand.","Nothing is erased yet. You can bring them back from \"Removed players\" on the Who is playing? screen."],
 ["If the data folder is open in another window, close it and try again.","Check your internet connection and try again."],
 ["A copy of your old progress is saved in your data folder first, so nothing is lost by accident.","Your old progress and files are kept under \"Removed players\" on the Who is playing? screen, so nothing is lost by accident."],
 ["I could not reset. Is One More Strum still running?","I could not reset just now. Check your internet connection and try again."],
 ["When you close the One More Strum window, the app stops by itself a few seconds later. Your progress is saved a moment after every change.","Your progress is saved a moment after every change, so you can close this page whenever you like."]],
'picker.html':[
 ["There is no password: pick your name to play. All of it is saved in a folder on this computer.","Pick your name to play. All of it is saved to your account, so you can carry on from any computer, tablet or phone."],
 ["A copy stays in the \"removed-players\" folder inside the data folder below, in case you change your mind.","They stay under \"Removed players\" at the bottom of this screen, in case you change your mind."],
 ["$('where').textContent='Your data is saved in: '+info.dataDir;",""],
 ["The copy is still in the removed-players folder.","They are still under Removed players, at the bottom of this screen."],
 ["If the data folder is open in another window, close it and try again.","Check your internet connection and try again."],
 ["I could not save that. Is the One More Strum server still running?","I could not save that. Check your internet connection and try again."],
 ["I cannot reach the One More Strum server. Please close this window and open One More Strum again with its desktop icon.","I cannot reach your account right now. Check your internet connection, then <a href=\"/?pick=1\">try again</a>."]]};
const LEFT=/data folder|removed-players|desktop icon|One More Strum server|on this computer only|open-folder'/;

/* every link inside the site starts at the site's own folder. /api/... stays as it is: cloud.js answers those, they never leave the page */
function rebase(t,name){
  t=t.replace(/((?:location\.href=|location\.replace\(|location\.origin\+|AT_DIR=)'|(?:href|src)=\\?")\/(?=['"?]|app\?|vendor\/|icon|cloud\.js|manifest)/g,(m,a)=>a+base+'/');
  const left=base&&t.split('\n').findIndex(l=>/(?<!,)['"]\/(['"?]|app\b|vendor\/|icon|cloud\.js|manifest)/.test(l.replace(/(split|join|indexOf|startsWith|endsWith|includes|lastIndexOf)\((['"])\/\2/g,'').replace(/\+'\/'\+/g,'')));
  if(base&&left>=0)stop('in '+name+' line '+(left+1)+' has a link that would miss the website\'s folder: '+t.split('\n')[left].slice(0,200));
  return t;
}
const csp=`default-src 'self'; script-src 'self' 'unsafe-inline' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data: blob:; connect-src 'self' data: blob: ${url}; object-src 'none'; base-uri 'none'; form-action 'self'`;
function page(file,kind,title){
  let t=read(file);
  for(const [a,b] of WORDS[file]){const n=t.split(a).length-1;if(n!==1)stop('in '+file+' I expected to find this once but found it '+n+' times. Update WORDS in build.js:\n  '+a);t=t.split(a).join(b);}
  const left=t.split('\n').findIndex(l=>LEFT.test(l)&&!/PA_ONLINE|OFFLINE/.test(l)&&!/^\s*(\/\/|\/\*)/.test(l));
  if(left>=0)stop('in '+file+' line '+(left+1)+' still talks about the desktop version. Add it to WORDS in build.js.');
  /* the page's own script waits (type text/plain) until cloud.js has signed in and loaded the progress */
  const i=t.lastIndexOf('<script>'),j=t.lastIndexOf('</script>');if(i<0||j<i)stop('no script found in '+file);
  t=t.slice(0,i)+'<script type="text/plain" data-pa-main="'+kind+'">'+t.slice(i+8,j)+'</script>\n<script src="/cloud.js?v='+stamp+'"></script>'+t.slice(j+9);
  const b=t.match(/<body[^>]*>/);if(!b)stop('no body in '+file);
  t=t.replace(b[0],()=>b[0]+'<div id="paGate" style="position:fixed;inset:0;z-index:100000;background:Canvas;color:CanvasText;display:flex"><p style="margin:auto;font:18px system-ui">Opening One More Strum…</p></div>');
  t=t.replace(/<meta charset="?utf-8"?>/i,m=>m+'<meta http-equiv="Content-Security-Policy" content="'+csp+'"><meta name="referrer" content="no-referrer"><meta name="robots" content="noindex"><link rel="apple-touch-icon" href="/icon-180.png"><link rel="manifest" href="/manifest.json"><meta name="theme-color" content="#2a1c16">');
  return rebase(t,file).split('__APP_VERSION__').join(version);
}
const version=JSON.parse(read('package.json')).version;
const cloud='window.PA_CLOUD='+JSON.stringify({url,key})+';\n'+read('online/merge.js').replace(/\nif\(typeof module[^\n]*/,'')+rebase(read('online/cloud.js'),'online/cloud.js');
const stamp=require('crypto').createHash('sha256').update(cloud).digest('hex').slice(0,10);
const files={'index.html':page('picker.html','picker'),'app.html':page('playalong.html','app'),'cloud.js':cloud,'manifest.json':JSON.stringify({name:'One More Strum',short_name:'One More Strum',start_url:base+'/',display:'standalone',background_color:'#ecf1ef',theme_color:'#2a1c16',icons:[{src:base+'/icon-512.png',sizes:'512x512',type:'image/png',purpose:'any maskable'}]}),'robots.txt':'User-agent: *\nDisallow: /\n',
/* read by Cloudflare Pages and Netlify. GitHub Pages ignores it, which is why the main rules are also inside each page */
'_headers':`/*
  Content-Security-Policy: ${csp}; frame-ancestors 'none'
  Permissions-Policy: microphone=(self), camera=(), geolocation=()
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  X-Robots-Tag: noindex
  Cache-Control: no-cache
/vendor/*
  ! Cache-Control
  Cache-Control: public, max-age=604800
`};
/* only ever clear a folder that an earlier build made */
if(fs.existsSync(out)&&fs.readdirSync(out).length&&!fs.existsSync(path.join(out,'cloud.js')))stop(out+' has other things in it. Choose an empty folder.');
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
for(const [f,t] of Object.entries(files))fs.writeFileSync(path.join(out,f),t);
fs.cpSync(R('icons'),out,{recursive:true});
fs.cpSync(R('vendor'),path.join(out,'vendor'),{recursive:true});
console.log('Built One More Strum '+version+' for '+url+' at '+(base||'')+'/ in '+out);
