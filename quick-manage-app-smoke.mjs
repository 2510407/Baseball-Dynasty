import assert from 'node:assert/strict';
import {createLeague} from './engine.mjs?v=0.11.3';
import {ensureUniverse} from './universe.mjs?v=0.11.3';
import {upgradeTransactions} from './transactions.mjs?v=0.11.3';
import {createSave,loadSave} from './franchise-saves.mjs?v=0.11.3';
const events={},storage=new Map(),app={innerHTML:'',hidden:false,style:{setProperty(){}},addEventListener:(n,f)=>events[n]=f};
globalThis.document={querySelector:s=>s==='#app'?app:null,addEventListener(){}};
let menu=0;const windowEvents={},saveLabel={textContent:''};app.querySelector=s=>s==='.qm-save'?saveLabel:null;globalThis.window={scrollTo(){},addEventListener(n,f){windowEvents[n]=f;},dispatchEvent:e=>{if(e.type==='bd27:menu')menu++;windowEvents[e.type]?.(e);}};
globalThis.localStorage={get length(){return storage.size},key:i=>[...storage.keys()][i]??null,getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
const click=action=>events.click({target:{closest:()=>({dataset:{action}})}});
const until=async check=>{for(let i=0;i<300&&!check();i++)await new Promise(r=>setTimeout(r,10));assert(check());};
const {openFranchise}=await import('./app.mjs?v=0.11.3');
for(const kind of ['MLB','KBO']){
 const l=createLeague(523,0);upgradeTransactions(l);ensureUniverse(l,{control:{league:kind,teamId:0}});
 const slot=createSave(l);openFranchise(slot);
 click('nav:pregame');assert(app.innerHTML.includes('quick-start')&&app.innerHTML.includes('play-next'));click('quick-start');
 await until(()=>app.innerHTML.includes('qm-screen'));
 assert(app.innerHTML.includes('class="qm-pitch"'));assert(app.innerHTML.includes('qm-pitcher'));assert(app.innerHTML.includes('qm-batter'));assert(app.innerHTML.includes('qm-ondeck'));
 for(const pos of ['LF','CF','RF','3B','SS','2B','1B','C'])assert(app.innerHTML.includes('qm-fielder-'+pos));
 assert(!app.innerHTML.includes('class="qm-drawer"'));click('qm:panel:intervene');assert(app.innerHTML.includes('class="qm-drawer"'));assert(app.innerHTML.includes('qm:panel:pitcher'));assert(app.innerHTML.includes('qm:steal'));
 click('qm:panel:field');assert(!app.innerHTML.includes('class="qm-drawer"'));click('qm:panel:lineup');assert(app.innerHTML.includes('공격 타순')&&app.innerHTML.includes('수비 타순'));
 click('qm:panel:log');assert(app.innerHTML.includes('경기 기록'));click('qm:panel:field');
 const initial=loadSave(slot);assert(initial.quickManage);const day=initial.day;
 click('qm:next');assert.equal(loadSave(slot).day,day);assert.equal(loadSave(slot).quickManage.commands.length,1);
 // An asynchronous storage notification must not replace the live field.
 for(let i=0;i<25&&!app.innerHTML.includes('qm-runner-travel');i++)click('qm:next');
 assert(app.innerHTML.includes('qm-runner-travel'));
 const beforeSaveNotification=app.innerHTML;
 windowEvents['bd27:storage-commit']({detail:{id:slot,ok:true}});
 assert.equal(app.innerHTML,beforeSaveNotification);assert.equal(saveLabel.textContent,'자동 저장 완료');
 click('qm:auto');await until(()=>app.innerHTML.includes('일시정지'));await new Promise(r=>setTimeout(r,800));click('qm:auto');
 assert(loadSave(slot).quickManage.commands.length>=2);const commands=loadSave(slot).quickManage.commands.length;
 click('back');assert(menu>0);openFranchise(slot);assert(app.innerHTML.includes('qm-screen'));click('qm:next');assert.equal(loadSave(slot).quickManage.commands.length,commands+1);
 click('qm:panel:advance');assert(app.innerHTML.includes('qm:inning'));click('qm:inning');assert(app.innerHTML.includes('qm-screen'));assert(!app.innerHTML.includes('class="qm-drawer"'));click('qm:panel:advance');click('qm:finish');await until(()=>app.innerHTML.includes('gc-board'));
 const final=loadSave(slot);assert.equal(final.day,day+1);assert.equal(final.quickManage,undefined);assert((kind==='KBO'?final.kbo:final).lastGame);
 console.log(kind,'quick manage UI, auto/pause, save/resume, inning and final box score passed');
}
