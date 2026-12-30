// removing players: from "Who is playing?" (with undo) and from Settings
module.exports={progress:require('./_ready')({xp:120}),limit:50,run:async({ev,shot,log,go,sleep})=>{
 const bad=[],ok=async(what,js)=>{const r=await ev(js);if(r!==true)bad.push(what);log((r===true?'ok   ':'FAIL ')+what,r===true?'':r);};
 const names="[...document.querySelectorAll('.player b')].map(b=>b.textContent).join()",has=n=>names+"==='"+n+"'";
 for(const n of ['Test A','Test B'])await ev("fetch('/api/players',{method:'POST',body:JSON.stringify({name:'"+n+"',emoji:'🐱'})}).then(r=>r.json()).then(()=>1)");
 await go('/?pick=1');await ok('three players',has('Sam,Test A,Test B'));await shot('pick');
 await ev("$('rmBtn').click()");await shot('removing');await ev("document.querySelectorAll('.player')[1].click()");await ok('it asks first',"!$('ask').hidden&&$('askT').textContent==='Remove Test A?'");await shot('ask');
 await ev("$('askNo').click()");await ok('no keeps them',has('Sam,Test A,Test B')+"&&$('ask').hidden");
 await ev("document.querySelectorAll('.player')[1].click();$('askYes').click()");await sleep(500);await ok('yes removes that one only',has('Sam,Test B'));await shot('removed');
 await ev("$('undo').click()");await sleep(500);await ok('undo brings them back',has('Sam,Test A,Test B'));
 for(const n of [2,1]){await ev("document.querySelectorAll('.player')["+n+"].click();$('askYes').click()");await sleep(500);}await ok('several, one after another',has('Sam'));
 await ev("$('rmDone').click();document.querySelector('.player').click()");await sleep(1500);await ok('a tap plays again',"location.pathname==='/app'&&store.get().xp===120");
 await ev("showTab('settings')");await sleep(500);await ev("$('setRemove').click()");await sleep(200);await ev("$('dlgYes').click();1");await sleep(1500);
 await ok('Settings removes the player you are',"location.pathname==='/'&&!document.querySelector('.player')&&!$('addBox').hidden");
 log(bad.length?'PLAYERS FAILED: '+bad.join('; '):'PLAYERS PASSED');
}};
