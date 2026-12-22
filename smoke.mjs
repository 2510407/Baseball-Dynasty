import assert from 'node:assert/strict';
const events={},app={innerHTML:'',addEventListener:(name,fn)=>events[name]=fn};
let saved;globalThis.document={querySelector:s=>app};globalThis.window={scrollTo(){}};
globalThis.localStorage={getItem:()=>null,setItem:(k,v)=>{saved=JSON.parse(v)}};
const {openFranchise}=await import('./app.mjs');openFranchise(12);
const click=action=>events.click({target:{closest:()=>({dataset:{action}})}});
assert(app.innerHTML.includes('구단을 선택하세요'));
click('team:12');assert.equal(saved.userTeam,12);
click('sim:1');await new Promise(r=>setTimeout(r,10));
assert.equal(saved.day,1);assert(app.innerHTML.includes('경기 진행 완료'));
for(const view of ['dashboard','roster','lineup','league','stats','schedule','game','settings']){click('nav:'+view);assert(app.innerHTML.includes('class="content"'));}
click('nav:game');click('game:pitch');assert(app.innerHTML.includes('투구 추적'));
click('nav:roster');click('player:1200');assert(app.innerHTML.includes('선수 프로필'));click('close');
click('nav:lineup');const first=saved.teams[12].lineup[0];click('order:0:1');assert.equal(saved.teams[12].lineup[1],first);
console.log('UI markup and action smoke tests passed (mock DOM).');