// 2026 KBO Futures structure: 12 clubs, 121 games each. The exact
// fixture calendar is generated, not copied; 10 affiliates share KBO identities.
import {random,emptyStats,simulateGame} from './engine.mjs?v=0.10.6';
const NAMES=['KIA 2군','삼성 2군','LG 2군','두산 2군','KT 2군','SSG 2군','롯데 2군','한화 2군','NC 2군','고양 히어로즈','상무','울산 웨일즈'];
const NORTH=new Set([2,3,5,7,9,10]);
export const FUTURES_RULES={games:121,clubs:NAMES.map((name,id)=>({id,name,group:NORTH.has(id)?'북부':'남부',affiliate:id<10?id:null}))};
export function futuresSchedule(){
 const ids=Array.from({length:12},(_,i)=>i),rounds=[];
 for(let j=0;j<11;j++){rounds.push(Array.from({length:6},(_,i)=>[ids[i],ids[11-i]]));ids.splice(1,0,ids.pop());}
 const schedule=[];for(let cycle=0;cycle<11;cycle++)for(let k=0;k<11;k++)schedule.push(rounds[k].map(([a,b],i)=>{const flip=(b-a+12)%12<6||((b-a+12)%12===6&&a<b);return Boolean(cycle%2)!==flip?{away:a,home:b}:{away:b,home:a};}));return schedule;
}
const SCHEDULE=futuresSchedule();
export function makeFutures(l,startedRound=0){
 return {version:1,year:l.season,round:startedRound,startedRound,rng:(l.seed^Math.imul(l.season,28381)^0x382d619)>>>0,teams:FUTURES_RULES.clubs.map(c=>({...c,W:0,L:0,T:0,RS:0,RA:0,streak:0,games:[],rotationIndex:0})),history:l.futures?.history||[],lastGame:null};
}
export function ensureFutures(l){
 if(l.futures?.version===1)return false;
 const round=Math.min(121,Math.floor((l.day||0)/(l.schedule?.length||167)*121));l.futures=makeFutures(l,round);return true;
}
const isArm=p=>p.pos==='SP'||p.pos==='RP';
const positions=['C','1B','2B','3B','SS','LF','CF','RF','DH','C','IF','OF','UTIL','OF','SP','SP','SP','SP','SP','RP','RP','RP','RP','RP','RP','RP','RP'];
function makePool(team,season,makePlayer){
 const rng=random((Math.imul(season,2917)^Math.imul(team.id+3,238901))>>>0);
 return positions.map((pos,i)=>makePlayer(-1000000-team.id*100-i,team.id>=10?'가상 '+team.name+' '+(i+1):'육성 보충 '+(i+1),pos,20+Math.floor(rng()*9),team.id===10?57+Math.floor(rng()*12):team.id===11?53+Math.floor(rng()*10):38+Math.floor(rng()*6),69,'domestic',rng,{realName:false,ageEstimated:false,temporary:true}));
}
function simulationTeam(l,club,makePlayer,autoRoster){
 const actual=club.id<10?l.teams[club.id].reserve:[],roster=actual.map(p=>({...p,stats:{...(p.futuresStats||emptyStats())},fatigue:Math.max(0,(p.futuresFatigue||0)-30)}));
 // Synthetic short-term fill-ins only when the affiliate cannot field a complete squad.
 // They are not added to the 68-player organization and do not appear in the draft/FA pool.
 const fill=makePool(club,l.season,makePlayer);
 if(club.id>=10)roster.push(...fill);
 else{
  const shortage=(arm,n)=>Math.max(0,n-roster.filter(p=>isArm(p)===arm).length);
  for(const arm of [true,false])roster.push(...fill.filter(p=>isArm(p)===arm).slice(0,shortage(arm,arm?13:14)));
  if(!roster.some(p=>p.pos==='C'))roster.push(fill[0]);
 }
 const t={...club,roster:[],reserve:roster,lineup:[],rotation:[]};autoRoster(t);return t;
}
export function advanceFutures(l,target,makePlayer,autoRoster){
 ensureFutures(l);const f=l.futures,r=random(f.rng);target=Math.min(121,target);
 while(f.round<target){
  const teams=f.teams.map(c=>simulationTeam(l,c,makePlayer,autoRoster)),sim={day:f.round,teams,recordVersion:2,recordingSinceDay:0,rules:{maxInnings:12,ghostRunner:true,allowTie:true}};
  for(const fixture of SCHEDULE[f.round]){
   const game=simulateGame(sim,fixture,r,false);
   if(fixture.away===l.userTeam||fixture.home===l.userTeam)f.lastGame={day:f.round,away:fixture.away,home:fixture.home,score:game.score};
  }
  for(const t of teams){const base=f.teams[t.id];for(const key of ['W','L','T','RS','RA','streak','rotationIndex','games'])base[key]=t[key];if(t.id<10){const byId=new Map(l.teams[t.id].reserve.map(p=>[p.id,p]));for(const p of t.roster){const source=byId.get(p.id);if(source){source.futuresStats=p.stats;source.futuresFatigue=p.fatigue;}}}}
  f.round++;
 }f.rng=r.state();
}
export function futuresStandings(l,group=null){ensureFutures(l);return l.futures.teams.filter(t=>!group||t.group===group).slice().sort((a,b)=>b.W/(b.W+b.L||1)-a.W/(a.W+a.L||1)||b.RS-b.RA-(a.RS-a.RA)||a.id-b.id);}
export function archiveFutures(l){
 ensureFutures(l);const f=l.futures;f.history.push({year:l.season,startedRound:f.startedRound,teams:f.teams.map(t=>({id:t.id,W:t.W,L:t.L,T:t.T,RS:t.RS,RA:t.RA})),north:futuresStandings(l,'북부')[0]?.id,south:futuresStandings(l,'남부')[0]?.id});f.history=f.history.slice(-50);
}
export function futuresDevelopment(p){
 const s=p.futuresStats;if(!s||p.age>26)return 0;
 if(isArm(p)){if(s.IPouts<60)return 0;return Math.max(-.5,Math.min(1.1,(4.6-(27*s.ER/s.IPouts))*.23));}
 if(s.PA<90)return 0;const o=(s.PA?(s.H+s.BB+s.HBP)/s.PA:0)+(s.AB?(s.H+s.D2+2*s.D3+3*s.HR)/s.AB:0);return Math.max(-.5,Math.min(1.1,(o-.65)*3));
}
export function archiveFuturesPlayer(p){
 const s=p.futuresStats;if(s){p.futuresCareer??=emptyStats();for(const k of Object.keys(s))if(typeof s[k]==='number')p.futuresCareer[k]=(p.futuresCareer[k]||0)+s[k];}p.futuresStats=emptyStats();p.futuresFatigue=0;
}
