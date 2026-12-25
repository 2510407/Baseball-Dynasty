import {ensureClubManagement} from './club-management.mjs?v=0.10.4';
import {createLeague,positions,random} from './engine.mjs?v=0.10.4';
// Every position has a fixed 26-player roster quota. Snake order ensures each
// team receives one pick per round; every player leaves the shared pool once.
export const draftPositions=[...new Set(positions)];
export const positionQuota=Object.freeze(Object.fromEntries(draftPositions.map(pos=>[pos,positions.filter(p=>p===pos).length])));
const priority=p=>p.ovr*.83+p.potential*.17;
const sortPlayers=(a,b)=>priority(b)-priority(a)||b.ovr-a.ovr||a.id-b.id;
export function createDraft(seed,teamId,options,mlbRoster=null){
 const league=createLeague(seed,teamId,mlbRoster);league.options={fantasyDraft:true,unlimitedBudget:options?.unlimitedBudget===true};
 const r=random(seed^0x7a2f1721),order=league.teams.map(t=>t.id);
 for(let i=order.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
 const state={league,order,pick:0,pool:league.teams.flatMap(t=>t.roster.map(p=>({...p,origin:t.id}))).sort(sortPlayers),rosters:Array.from({length:30},()=>[]),finished:false};
 runCpu(state);return state;
}
const turn=s=>{const round=Math.floor(s.pick/30),i=s.pick%30;return s.order[round%2?29-i:i];};
export function draftRound(s){return Math.min(26,Math.floor(s.pick/30)+1);}
export function userRoster(s){return s.rosters[s.league.userTeam];}
export function remainingSlots(s,team=s.league.userTeam){const list=s.rosters[team];return Object.fromEntries(draftPositions.map(pos=>[pos,positionQuota[pos]-list.filter(p=>p.pos===pos).length]));}
export function availablePlayers(s,position='ALL',sort='OVR'){
 const need=remainingSlots(s);
 return s.pool.filter(p=>need[p.pos]>0&&(position==='ALL'||p.pos===position)).sort((a,b)=>sort==='POT'?b.potential-a.potential||b.ovr-a.ovr||a.id-b.id:b.ovr-a.ovr||b.potential-a.potential||a.id-b.id);
}
function take(s,id,team){
 const index=s.pool.findIndex(p=>p.id===id&&remainingSlots(s,team)[p.pos]>0);
 if(index<0)throw Error('이미 지명되었거나 해당 포지션 정원이 찼습니다.');
 s.rosters[team].push(s.pool.splice(index,1)[0]);s.pick++;
}
function runCpu(s){
 while(s.pick<positions.length*30&&turn(s)!==s.league.userTeam){
  const team=turn(s),need=remainingSlots(s,team),p=s.pool.find(p=>need[p.pos]>0);if(!p)throw Error('드래프트 로스터 구성 실패');take(s,p.id,team);
 }
 if(s.pick===positions.length*30){
  s.finished=true;
  for(const t of s.league.teams){
   const available=s.rosters[t.id].slice().sort(sortPlayers);
   const list=positions.map(pos=>{const i=available.findIndex(p=>p.pos===pos);if(i<0)throw Error('드래프트 포지션 오류');const {origin,...p}=available.splice(i,1)[0];return p;});
   t.roster=list;
   t.lineup=list.slice(0,9).sort((a,b)=>(b.skills.contact+b.skills.power*.7+b.skills.discipline*.5)-(a.skills.contact+a.skills.power*.7+a.skills.discipline*.5)).map(p=>p.id);
   t.rotation=list.filter(p=>p.pos==='SP').sort(sortPlayers).map(p=>p.id);t.rotationIndex=0;delete t.lineupPositions;delete t.bullpen;ensureClubManagement(t);
  }
 }
}
export function pickPlayer(s,id){
 if(s.finished||turn(s)!==s.league.userTeam)throw Error('지명할 수 없는 상태입니다.');
 take(s,id,s.league.userTeam);runCpu(s);return s;
}
export function autoPick(s){if(!s.finished){const p=availablePlayers(s)[0];if(!p)throw Error('남은 선수가 없습니다.');pickPlayer(s,p.id);}return s;}
export function autoComplete(s){while(!s.finished)autoPick(s);return s;}
