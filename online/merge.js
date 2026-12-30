/* Two devices saved the same player: put both sets of progress together so nobody loses practice.
   base = what both started from, mine = this device now, theirs = what is saved online. Plain function, tested in tests/online/merge-test.js */
function paMerge(base,mine,theirs,path){
  path=path||[];
  const eq=(a,b)=>canon(a)===canon(b),obj=v=>v&&typeof v==='object'&&!Array.isArray(v),num=v=>typeof v==='number';
  function canon(v){if(Array.isArray(v))return '['+v.map(canon).join()+']';if(obj(v))return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join()+'}';return v===undefined?'undefined':JSON.stringify(v);}
  if(eq(mine,theirs)||eq(theirs,base))return mine;
  if(eq(mine,base))return theirs;
  const top=path[0],leaf=path[path.length-1];
  // things that are counted: add up what each device added
  if(path.length&&(leaf==='xp'&&path.length===1||top==='plays'||leaf==='ok'&&top==='mastery'||leaf==='fail'&&top==='mastery'||leaf==='n'&&top==='perf'||leaf==='tries'&&top==='changes')&&[base,mine,theirs].every(v=>v===undefined||num(v)))
    return Math.max(0,(theirs||0)+(mine||0)-(base||0));
  if(mine===undefined)return theirs;
  if(theirs===undefined)return mine;
  // today's plan belongs together: the newer day wins; the same plan keeps every tick
  if(top==='today'&&path.length===1&&obj(mine)&&obj(theirs)){
    if(mine.day!==theirs.day)return String(mine.day)>String(theirs.day)?mine:theirs;
    if(!eq(mine.plan,theirs.plan))return mine;
  }
  if(obj(mine)&&obj(theirs)){
    const b=obj(base)?base:{},out={};
    for(const k of new Set([...Object.keys(theirs),...Object.keys(mine)])){const v=paMerge(b[k],mine[k],theirs[k],path.concat(k));if(v!==undefined)out[k]=v;}
    return out;
  }
  if(Array.isArray(mine)&&Array.isArray(theirs)){
    const b=Array.isArray(base)?base:[],all=[...mine,...theirs];
    if(all.every(v=>typeof v==='boolean'))return (mine.length>=theirs.length?mine:theirs).map((v,i)=>!!(mine[i]||theirs[i]));
    if(all.every(v=>obj(v)&&v.id!==undefined)){
      const by=(l,id)=>l.find(x=>x.id===id),out=[];
      for(const id of new Set([...theirs,...mine].map(x=>x.id))){const v=paMerge(by(b,id),by(mine,id),by(theirs,id),path.concat('#'));if(v!==undefined)out.push(v);}
      return out;
    }
    if(all.every(v=>typeof v==='string'||num(v)))return [...new Set([...theirs.filter(v=>mine.includes(v)||!b.includes(v)),...mine.filter(v=>theirs.includes(v)||!b.includes(v))])];
    return mine;
  }
  if(['stars','acc','best','bestStreak'].includes(leaf)&&num(mine)&&num(theirs)||top==='strumBest'&&num(mine)&&num(theirs))return Math.max(mine,theirs);
  if(mine===true||theirs===true)return true;
  if(typeof mine==='string'&&typeof theirs==='string'&&/^\d{4}-\d\d-\d\d/.test(mine)&&/^\d{4}-\d\d-\d\d/.test(theirs))return mine>theirs?mine:theirs;
  return mine;
}
if(typeof module!=='undefined')module.exports={paMerge};
