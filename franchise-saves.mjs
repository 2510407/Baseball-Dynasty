import {kboSaves,loadKbo,deleteKbo} from './kbo-franchise.mjs?v=0.10.3';
import {controlledLeague,isKboControl} from './universe.mjs?v=0.10.3';
import {compactFarmSave,expandFarmSave} from './farm.mjs?v=0.10.3';
import {encodeSave,decodeSave} from './save-codec.mjs?v=0.10.3';
// Each career occupies a separate localStorage key; the old single-slot save is kept in place.
const PREFIX='bd27-franchise-slot-v2:', LEGACY='bd27-save-v1';
// Large saves use browser IndexedDB rather than its small localStorage quota.
// The synchronous interface is retained via a boot-loaded cache. A commit is
// reported as complete only when its transaction finishes.
let careerDB=null,initPromise=null;
const dbCache=new Map(),committedCache=new Map(),pendingWrites=new Map(),metaCache=new Map();
const keyFor=id=>id==='legacy'?LEGACY:PREFIX+id;
const rawFor=id=>{if(dbCache.has(id))return dbCache.get(id);try{return localStorage.getItem(keyFor(id));}catch{return null;}};
export function initCareerStorage(){
 if(initPromise)return initPromise;
 if(typeof indexedDB==='undefined')return Promise.resolve(false);
 initPromise=new Promise(resolve=>{
  try{
   const req=indexedDB.open('bd27-career-storage',1);let ended=false;
   const finish=value=>{if(!ended){ended=true;clearTimeout(timer);resolve(value);}};
   const timer=setTimeout(()=>finish(false),3000);
   req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('slots'))req.result.createObjectStore('slots',{keyPath:'id'});};
   req.onerror=req.onblocked=()=>finish(false);
   req.onsuccess=()=>{if(ended){req.result.close();return;}const db=req.result,tx=db.transaction('slots','readonly'),get=tx.objectStore('slots').getAll();
    get.onsuccess=()=>{if(ended){db.close();return;}for(const row of get.result||[])if(validId(row.id)&&typeof row.raw==='string'){dbCache.set(row.id,row.raw);committedCache.set(row.id,row.raw);}careerDB=db;finish(true);};
    get.onerror=()=>{db.close();finish(false);};
   };
  }catch{resolve(false);}
 });return initPromise;
}
export const careerStoragePending=id=>pendingWrites.has(id);
export async function waitCareerStorage(id){const p=pendingWrites.get(id);return p?await p:true;}
const status=(id,ok)=>{try{window.dispatchEvent(new CustomEvent('bd27:storage-commit',{detail:{id,ok}}));}catch{}};
function dbWrite(id,raw){
 dbCache.set(id,raw);
 // Roll back to the last *committed* snapshot, not a preceding optimistic write.
 // Two quick autosaves can both fail (quota/device error); neither may replace a durable save.
 const rollback=()=>{if(dbCache.get(id)===raw){if(committedCache.has(id))dbCache.set(id,committedCache.get(id));else dbCache.delete(id);}};
 const p=new Promise(resolve=>{try{const tx=careerDB.transaction('slots','readwrite');tx.objectStore('slots').put({id,raw});tx.oncomplete=()=>{committedCache.set(id,raw);if(dbCache.get(id)===raw){try{localStorage.removeItem(keyFor(id));}catch{}}resolve(true);};tx.onerror=tx.onabort=()=>{rollback();resolve(false);};}catch{rollback();resolve(false);}});
 pendingWrites.set(id,p);p.then(ok=>{if(pendingWrites.get(id)===p){pendingWrites.delete(id);status(id,ok);}});return p;
}
const validId=id=>typeof id==='string'&&/^[a-z0-9-]{1,80}$/i.test(id);
export const careerOptions=options=>({fantasyDraft:options?.fantasyDraft===true,unlimitedBudget:options?.unlimitedBudget===true});
const validLeague=l=>l?.schema===1&&Array.isArray(l.teams)&&l.teams.length===30&&Number.isInteger(l.userTeam)&&l.userTeam>=0&&l.userTeam<30&&Array.isArray(l.schedule)&&Number.isInteger(l.day)&&l.day>=0&&l.day<=l.schedule.length;
function read(id,expand=true){
 if(!validId(id))return null;
 const raw=rawFor(id);if(!raw)return null;
 try{const data=JSON.parse(decodeSave(raw));const league=id==='legacy'?data:data?.league;if(!validLeague(league))return null;if(expand)expandFarmSave(league);return {id,league,createdAt:id==='legacy'?0:Number(data.createdAt)||0,updatedAt:id==='legacy'?Number(league.savedAt)||0:Number(data.updatedAt)||0};}catch{return null;}
}
const summary=({id,league,createdAt,updatedAt})=>{const active=controlledLeague(league),t=active.teams[active.userTeam];return {id,managerName:league.managerCareer?.profile.name||null,managerStatus:league.managerCareer?.status||null,league:isKboControl(league)?'KBO':'MLB',teamId:active.userTeam,season:league.season,day:league.day,W:t.W,L:t.L,T:t.T||0,options:careerOptions(league.options),rosterData:league.rosterData||null,legacyKboKey:league.universe?.legacyKboKey||null,createdAt,updatedAt};};
export const isLegacyKboSlot=id=>typeof id==='string'&&id.startsWith('kbo-legacy-');
export const legacyKboKey=id=>id.slice('kbo-legacy-'.length);

function metadata(id){
 const raw=rawFor(id);if(!raw){metaCache.delete(id);return null;}const cached=metaCache.get(id);if(cached?.raw===raw)return cached;
 const slot=read(id,false);if(!slot)return null;const l=slot.league,teams=[l.teams[l.userTeam],...l.teams.filter(t=>t.id!==l.userTeam)],active=teams.flatMap(t=>t.roster.map(p=>p.mlbId)).filter(n=>Number.isInteger(n)&&n>0),m={raw,summary:summary(slot),active};metaCache.set(id,m);return m;
}
export function listSaves(){
 const ids=new Set(['legacy',...dbCache.keys()]);try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k?.startsWith(PREFIX))ids.add(k.slice(PREFIX.length));}}catch{}
 const current=[...ids].map(id=>metadata(id)?.summary).filter(Boolean),migrated=new Set(current.map(x=>x.legacyKboKey).filter(Boolean));try{for(const s of kboSaves())if(!migrated.has(s.key))current.push({id:'kbo-legacy-'+s.key,league:'KBO',teamId:s.team,season:s.season,day:s.day,W:s.W,L:s.L,T:s.T,options:careerOptions(),rosterData:{type:'kbo'},createdAt:0,updatedAt:0});}catch{}return current.sort((a,b)=>b.updatedAt-a.updatedAt||b.createdAt-a.createdAt||a.id.localeCompare(b.id));
}
export function savedActivePhotoIds(){return [...new Set(listSaves().flatMap(s=>metadata(s.id)?.active||[]))];}
export function loadSave(id){const slot=read(id);if(!slot)throw Error('저장 데이터를 읽을 수 없습니다.');slot.league.options=careerOptions(slot.league.options);return slot.league;}
function writeCareer(id,league,{create=false}={}){
 if(!validId(id)||!validLeague(league))throw Error('올바르지 않은 저장 데이터입니다.');
 const old=metadata(id)?.summary,now=Date.now();
 if(!create&&!old)throw Error('이미 삭제되었거나 존재하지 않는 저장 데이터입니다.');
 league.options=careerOptions(league.options);
 const compact=compactFarmSave(league);const raw=JSON.stringify(id==='legacy'?{...compact,savedAt:now}:{createdAt:old?.createdAt||now,updatedAt:now,league:compact});
 const key=id==='legacy'?LEGACY:PREFIX+id;
 const packed=raw.length>=2500000||league.farmVersion?encodeSave(raw):raw;
 const teams=[league.teams[league.userTeam],...league.teams.filter(t=>t.id!==league.userTeam)],meta={raw:packed,summary:summary({id,league,createdAt:old?.createdAt||now,updatedAt:now}),active:teams.flatMap(t=>t.roster.map(p=>p.mlbId)).filter(n=>Number.isInteger(n)&&n>0)};
 metaCache.set(id,meta);
 if(careerDB&&(dbCache.has(id)||packed.length>850000)){dbWrite(id,packed);return id;}
 try{localStorage.setItem(key,packed);}catch(e){
  if(careerDB){dbWrite(id,packed);return id;}
  // Reclaim space from older uncompressed slots, preserving their full JSON.
  const keys=Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).filter(k=>k!==key&&(k===LEGACY||k?.startsWith(PREFIX)));
  for(const k of keys){const oldRaw=localStorage.getItem(k);if(oldRaw?.startsWith('{')&&oldRaw.length>100000)try{localStorage.setItem(k,encodeSave(oldRaw));}catch{}}
  localStorage.setItem(key,packed===raw?encodeSave(raw):packed);
 }
 return id;
}
export function saveCareer(id,league){return writeCareer(id,league);}
export function createSave(league){
 let id;do{id=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12);}while(rawFor(id)!==null);
 return writeCareer(id,league,{create:true});
}

// Delete one existing slot only, after exact explicit user confirmation.
export function deleteSave(id,confirmation){
 if(confirmation!=='삭제')throw Error('삭제하려면 “삭제”를 정확히 입력하세요.');
 if(isLegacyKboSlot(id)){deleteKbo(legacyKboKey(id),confirmation);return true;}
 if(!validId(id)||!read(id,false))throw Error('삭제할 저장 데이터를 찾을 수 없습니다.');
 const key=id==='legacy'?LEGACY:PREFIX+id;
 if(careerDB&&dbCache.has(id)){return new Promise((resolve,reject)=>{try{const tx=careerDB.transaction('slots','readwrite');tx.objectStore('slots').delete(id);tx.oncomplete=()=>{dbCache.delete(id);committedCache.delete(id);metaCache.delete(id);try{localStorage.removeItem(key);resolve(true);}catch(e){reject(e);}};tx.onerror=tx.onabort=()=>reject(Error('저장 데이터를 삭제하지 못했습니다.'));}catch(e){reject(e);}});}
 localStorage.removeItem(key);metaCache.delete(id);
 if(localStorage.getItem(key)!==null)throw Error('저장 데이터를 삭제하지 못했습니다.');
 return true;
}
