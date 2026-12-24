import {compactFarmSave,expandFarmSave} from './farm.mjs?v=0.7.0';
import {encodeSave,decodeSave} from './save-codec.mjs?v=0.6.0.1';
// Each career occupies a separate localStorage key; the old single-slot save is kept in place.
const PREFIX='bd27-franchise-slot-v2:', LEGACY='bd27-save-v1';
const validId=id=>typeof id==='string'&&/^[a-z0-9-]{1,80}$/i.test(id);
export const careerOptions=options=>({fantasyDraft:options?.fantasyDraft===true,unlimitedBudget:options?.unlimitedBudget===true});
const validLeague=l=>l?.schema===1&&Array.isArray(l.teams)&&l.teams.length===30&&Number.isInteger(l.userTeam)&&l.userTeam>=0&&l.userTeam<30&&Array.isArray(l.schedule)&&Number.isInteger(l.day)&&l.day>=0&&l.day<=l.schedule.length;
function read(id,expand=true){
 if(!validId(id))return null;
 const raw=localStorage.getItem(id==='legacy'?LEGACY:PREFIX+id);if(!raw)return null;
 try{const data=JSON.parse(decodeSave(raw));const league=id==='legacy'?data:data?.league;if(!validLeague(league))return null;if(expand)expandFarmSave(league);return {id,league,createdAt:id==='legacy'?0:Number(data.createdAt)||0,updatedAt:id==='legacy'?Number(league.savedAt)||0:Number(data.updatedAt)||0};}catch{return null;}
}
const summary=({id,league,createdAt,updatedAt})=>({id,teamId:league.userTeam,season:league.season,day:league.day,W:league.teams[league.userTeam].W,L:league.teams[league.userTeam].L,options:careerOptions(league.options),rosterData:league.rosterData||null,createdAt,updatedAt});
export function listSaves(){
 try{
  const ids=['legacy'];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k?.startsWith(PREFIX))ids.push(k.slice(PREFIX.length));}
  return ids.map(id=>read(id,false)).filter(Boolean).map(summary).sort((a,b)=>b.updatedAt-a.updatedAt||b.createdAt-a.createdAt||a.id.localeCompare(b.id));
 }catch{return [];}
}
// Read only active players, including prospects promoted in an existing career.
export function savedActivePhotoIds(){
 const out=[],seen=new Set();try{for(const slot of listSaves()){const l=read(slot.id,false)?.league;if(!l)continue;const teams=[l.teams[l.userTeam],...l.teams.filter(t=>t.id!==l.userTeam)];for(const t of teams)for(const p of t?.roster||[])if(Number.isInteger(p.mlbId)&&p.mlbId>0&&!seen.has(p.mlbId)){out.push(p.mlbId);seen.add(p.mlbId);}}}catch{}return out;
}
export function loadSave(id){const slot=read(id);if(!slot)throw Error('저장 데이터를 읽을 수 없습니다.');slot.league.options=careerOptions(slot.league.options);return slot.league;}
function writeCareer(id,league,{create=false}={}){
 if(!validId(id)||!validLeague(league))throw Error('올바르지 않은 저장 데이터입니다.');
 const old=read(id,false),now=Date.now();
 if(!create&&!old)throw Error('이미 삭제되었거나 존재하지 않는 저장 데이터입니다.');
 league.options=careerOptions(league.options);
 const compact=compactFarmSave(league);const raw=JSON.stringify(id==='legacy'?{...compact,savedAt:now}:{createdAt:old?.createdAt||now,updatedAt:now,league:compact});
 const key=id==='legacy'?LEGACY:PREFIX+id;
 const packed=raw.length>=2500000||league.farmVersion?encodeSave(raw):raw;
 try{localStorage.setItem(key,packed);}catch(e){
  // Reclaim space from older uncompressed slots, preserving their full JSON.
  const keys=Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).filter(k=>k!==key&&(k===LEGACY||k?.startsWith(PREFIX)));
  for(const k of keys){const oldRaw=localStorage.getItem(k);if(oldRaw?.startsWith('{')&&oldRaw.length>100000)try{localStorage.setItem(k,encodeSave(oldRaw));}catch{}}
  localStorage.setItem(key,packed===raw?encodeSave(raw):packed);
 }
 return id;
}
export function saveCareer(id,league){return writeCareer(id,league);}
export function createSave(league){
 let id;do{id=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12);}while(localStorage.getItem(PREFIX+id)!==null);
 return writeCareer(id,league,{create:true});
}

// Delete one existing slot only, after exact explicit user confirmation.
export function deleteSave(id,confirmation){
 if(confirmation!=='삭제')throw Error('삭제하려면 “삭제”를 정확히 입력하세요.');
 if(!validId(id)||!read(id,false))throw Error('삭제할 저장 데이터를 찾을 수 없습니다.');
 const key=id==='legacy'?LEGACY:PREFIX+id;
 localStorage.removeItem(key);
 if(localStorage.getItem(key)!==null)throw Error('저장 데이터를 삭제하지 못했습니다.');
 return true;
}
