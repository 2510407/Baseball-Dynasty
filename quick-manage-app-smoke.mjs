import assert from 'node:assert/strict';
import {createLeague} from './engine.mjs?v=0.11.0';
import {ensureUniverse} from './universe.mjs?v=0.11.0';
import {upgradeTransactions} from './transactions.mjs?v=0.11.0';
import {createSave,loadSave} from './franchise-saves.mjs?v=0.11.0';
const events={},storage=new Map(),app={innerHTML:'',hidden:false,style:{setProperty(){}},addEventListener:(n,f)=>events[n]=f};
globalThis.document={querySelector:s=>s==='#app'?app:null,addEventListener(){}};
let menu=0;globalThis.window={scrollTo(){},addEventListener(){},dispatchEvent:e=>{if(e.type==='bd27:menu')menu++;}};
globalThis.localStorage={get length(){return storage.size},key:i=>[...storage.keys()][i]??null,getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
const click=action=>events.click({target:{closest:()=>({dataset:{action}})}});
const until=async check=>{for(let i=0;i<300&&!check();i++)await new Promise(r=>setTimeout(r,10));assert(check());};
const {openFranchise}=await import('./app.mjs?v=0.11.0');
for(const kind of ['MLB','KBO']){
 const l=createLeague(523,0);upgradeTransactions(l);ensureUniverse(l,{control:{league:kind,teamId:0}});
 const slot=createSave(l);openFranchise(slot);
 click('nav:pregame');assert(app.innerHTML.includes('quick-start')&&app.innerHTML.includes('play-next'));click('quick-start');
 await until(()=>app.innerHTML.includes('qm-screen'));const initial=loadSave(slot);assert(initial.quickManage);const day=initial.day;
 click('qm:next');assert.equal(loadSave(slot).day,day);assert.equal(loadSave(slot).quickManage.commands.length,1);
 click('qm:auto');await until(()=>app.innerHTML.includes('일시정지'));await new Promise(r=>setTimeout(r,800));click('qm:auto');
 assert(loadSave(slot).quickManage.commands.length>=2);const commands=loadSave(slot).quickManage.commands.length;
 click('back');assert(menu>0);openFranchise(slot);assert(app.innerHTML.includes('qm-screen'));click('qm:next');assert.equal(loadSave(slot).quickManage.commands.length,commands+1);
 click('qm:inning');assert(app.innerHTML.includes('qm-screen'));click('qm:finish');await until(()=>app.innerHTML.includes('gc-board'));
 const final=loadSave(slot);assert.equal(final.day,day+1);assert.equal(final.quickManage,undefined);assert((kind==='KBO'?final.kbo:final).lastGame);
 console.log(kind,'quick manage UI, auto/pause, save/resume, inning and final box score passed');
}
