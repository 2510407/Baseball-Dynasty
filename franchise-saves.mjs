// Each career occupies a separate localStorage key; the old single-slot save is kept in place.
const PREFIX='bd27-franchise-slot-v2:', LEGACY='bd27-save-v1';
const validId=id=>typeof id==='string'&&/^[a-z0-9-]{1,80}$/i.test(id);
export const careerOptions=options=>({fantasyDraft:options?.fantasyDraft===true,unlimitedBudget:options?.unlimitedBudget===true});
const validLeague=l=>l?.schema===1&&Array.isArray(l.teams)&&l.teams.length===30&&Number.isInteger(l.userTeam)&&l.userTeam>=0&&l.userTeam<30&&Array.isArray(l.schedule)&&Number.isInteger(l.day)&&l.day>=0&&l.day<=l.schedule.length;
function read(id){
 if(!validId(id))return null;
 const raw=localStorage.getItem(id==='legacy'?LEGACY:PREFIX+id);if(!raw)return null;
 try{const data=JSON.parse(raw);const league=id==='legacy'?data:data?.league;if(!validLeague(league))return null;return {id,league,createdAt:id==='legacy'?0:Number(data.createdAt)||0,updatedAt:id==='legacy'?Number(league.savedAt)||0:Number(data.updatedAt)||0};}catch{return null;}
}
const summary=({id,league,createdAt,updatedAt})=>({id,teamId:league.userTeam,season:league.season,day:league.day,W:league.teams[league.userTeam].W,L:league.teams[league.userTeam].L,options:careerOptions(league.options),rosterData:league.rosterData||null,createdAt,updatedAt});
export function listSaves(){
 try{
  const ids=['legacy'];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k?.startsWith(PREFIX))ids.push(k.slice(PREFIX.length));}
  return ids.map(read).filter(Boolean).map(summary).sort((a,b)=>b.updatedAt-a.updatedAt||b.createdAt-a.createdAt||a.id.localeCompare(b.id));
 }catch{return [];}
}
export function loadSave(id){const slot=read(id);if(!slot)throw Error('저장 데이터를 읽을 수 없습니다.');slot.league.options=careerOptions(slot.league.options);return slot.league;}
export function saveCareer(id,league){
 if(!validId(id)||!validLeague(league))throw Error('올바르지 않은 저장 데이터입니다.');
 const old=read(id),now=Date.now();league.options=careerOptions(league.options);
 if(id==='legacy')localStorage.setItem(LEGACY,JSON.stringify({...league,savedAt:now}));
 else localStorage.setItem(PREFIX+id,JSON.stringify({createdAt:old?.createdAt||now,updatedAt:now,league}));
 return id;
}
export function createSave(league){
 let id;do{id=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12);}while(localStorage.getItem(PREFIX+id)!==null);
 return saveCareer(id,league);
}
