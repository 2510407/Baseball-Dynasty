import {coachBonus,morale} from './dynasty.mjs?v=0.11.3';
// Long-term player development and health. Deterministic, save-safe and
// deliberately independent of the transaction engine (no circular imports).
import {ensureClubManagement,fitsPosition,fieldPositions} from './club-management.mjs?v=0.11.3';
import {ensureMinorAssignments,affiliateFor,affiliates} from './farm.mjs?v=0.11.3';
const limit=(x,a,b)=>Math.max(a,Math.min(b,x));
const pit=p=>p?.pos==='SP'||p?.pos==='RP';
const rosterAll=t=>[...t.roster,...(t.reserve||[]),...(t.farm||[])];
const round1=x=>Math.round(x*10)/10;
const signedRound=(x,r)=>Math.sign(x)*(Math.floor(Math.abs(x))+(r()<Math.abs(x)%1?1:0));
function rng(seed){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let x=s;x=Math.imul(x^(x>>>15),x|1);x^=x+Math.imul(x^(x>>>7),x|61);return ((x^(x>>>14))>>>0)/4294967296;};}
const playerRandom=(l,p,step,salt=0)=>rng((l.seed^Math.imul(p.id,2654435761)^Math.imul(l.season,104729)^Math.imul(step+1,73856093)^salt)>>>0);
export function upgradeLife(l){
 if(l.life?.version===1)return false;
 l.life={version:1,lastStep:Math.floor(l.day/28),finalYear:0,aiStamp:'',clock:0};
 return true;
}
export const injured=p=>!!p?.injury;
export const rehabEligible=p=>!!p?.injury&&p.injury.rehab>0&&p.injury.remaining===0;
export function injuryLabel(p){const i=p?.injury;if(!i)return '';if(i.rehab>0)return 'REHAB · '+i.rehab+'일';if(i.remaining||i.minimum)return (i.mlbIL?(i.ilDays+'-DAY IL'):'IL')+' · '+Math.max(i.remaining,i.minimum)+'일';return '복귀 가능';}

// Performance is measured only from simulated game records, not imported history.
export function formScore(p){
 const a=p.stats||{},b=p.mstats||{},useMinor=pit(p)?(b.IPouts||0)>(a.IPouts||0):(b.PA||0)>(a.PA||0),s=useMinor?b:a;
 if(pit(p)){
  const ip=(s.IPouts||0)/3,confidence=limit(ip/(useMinor?70:55),0,1);
  if(!ip)return {value:0,confidence:0,work:0};
  const era=27*(s.ER||0)/s.IPouts,kbb=((s.KA||0)-(s.BBA||0))*9/ip;
  return {value:limit((4.35-era)/2.7+(kbb-5.3)*.105,-1.35,1.35)*confidence,confidence,work:ip};
 }
 const pa=s.PA||0,ab=s.AB||0,confidence=limit(pa/(useMinor?210:180),0,1);
 if(!pa||!ab)return {value:0,confidence:0,work:pa};
 const obp=((s.H||0)+(s.BB||0)+(s.HBP||0))/pa,slg=((s.H||0)+(s.D2||0)+2*(s.D3||0)+3*(s.HR||0))/ab;
 return {value:limit((obp+slg-.715)/.24,-1.35,1.35)*confidence,confidence,work:pa};
}
// Expected OVR change per 28 days. Potential affects both upside and downside;
// it is a soft ceiling, not a guaranteed destination.
export function growthExpectation(p){
 const age=p.age||27,headroom=limit(p.potential-p.ovr,0,45),form=formScore(p),health=p.injury?-.24:0;
 const ageBase=age<=21?.34:age<=24?.19:age<=27?.09:age<=29?-.04:age<=32?-.14:age<=35?-.36:age<=38?-.62:-.91;
 const roomRate=age<=23?.038:age<=26?.028:age<=29?.018:age<=32?.012:.006;
 const room=headroom*roomRate,training=age<=25?(form.confidence>0?.12:-.1):form.confidence===0?-.09:0;
 return limit(ageBase+room+form.value*(age<=27?.42:.40)+training+health,-1.6,1.85);
}
const currentDev=(p,year)=>p.dev?.[0]===year?p.dev:null;
export function developmentDelta(p,year){const d=currentDev(p,year);return d?{ovr:p.ovr-d[1],pot:p.potential-d[2]}:{ovr:0,pot:0};}
function recordDevelopment(p,year,step,oldOvr,oldPot){
 if(!currentDev(p,year))p.dev=[year,oldOvr,oldPot,[]];
 const points=p.dev[3];const v=[step,p.ovr,p.potential];if(points.at(-1)?.[0]===step)points[points.length-1]=v;else points.push(v);
}
function applySkills(p,delta,r,scale){
 const age=p.age||27,s=p.skills||{},bias={};
 const change=key=>{
  const group=key.replace(/[LR]$/,'');
  if(bias[group]!==undefined)return bias[group];
  const mental=['command','discipline','vision','clutch','pitchClutch','bb9'].includes(group),
        physical=['speed','stamina','fielding','stuff','k9','power'].includes(group);
  let n=delta;
  if(age>=31&&physical)n+=signedRound(-(age>=36?.35:.17)*scale,r);
  if(age>=26&&age<=32&&mental)n+=signedRound(.16*scale,r);
  if(age<=25&&mental)n+=signedRound(.10*scale,r);
  return bias[group]=limit(n,-3,3);
 };
 for(const key of Object.keys(s))if(key!=='velocity'&&Number.isFinite(s[key])){const focus=key.replace(/[LR]$/,'');s[key]=limit(s[key]+change(key)+(p.trainingFocus===focus&&!p.injury?signedRound(.28*scale,r):0),20,99);}
 if(pit(p)&&Number.isFinite(s.velocity)){
  const v=round1((age<=24?.10:age>=34?-.17:age>=30?-.08:0)*scale+(delta<0?-.04:delta>0?.035:0));
  if(v){s.velocity=round1(limit(s.velocity+v,75,105));for(const q of p.pitchArsenal||[]){if(Number.isFinite(q.mph))q.mph=round1(limit(q.mph+v,45,105));}}
  for(const q of p.pitchArsenal||[]){if(Number.isFinite(q.control))q.control=limit(q.control+(bias.command??delta),20,99);if(Number.isFinite(q.breakRating))q.breakRating=limit(q.breakRating+(bias.movement??delta),20,99);}
 }
}
export function developPlayer(l,p,step,scale=1,final=false,club=null,pressure=0){
 if(!p.skills||!Number.isFinite(p.ovr)||!Number.isFinite(p.potential))return false;
 const oldOvr=p.ovr,oldPot=p.potential,age=p.age||27,r=playerRandom(l,p,step,0x7182);
 // Normal month-to-month variance, scaled for partial periods.
 const variation=(r()-.5)*.72;
 let movement=(growthExpectation(p)+variation+(club?coachBonus(club,p)+(morale(p,club)-72)*.004:0))*scale;
 // Near-ceiling development slows gradually and limits rating inflation.
 if(movement>0&&oldOvr>=80)movement*=Math.max(.25,1-(oldOvr-80)*.044);
 if(oldOvr>=84&&pressure>0)movement-=pressure*Math.min(1,(oldOvr-83)/7)*scale;
 // A player may exceed his ceiling, but it becomes harder to do so.
 if(p.potential<=p.ovr&&movement>0)movement*=.30;
 const delta=limit(signedRound(movement,r),-2,2);
 p.ovr=limit(oldOvr+delta,30,99);
 let ceiling=0;const form=formScore(p),gap=oldPot-oldOvr;
 if(final){
  const base=age<=25?form.value*.95+(gap>=18?.28:0)-.12:age<=29?form.value*.60-.15:age<=32?form.value*.40-.38:age<=35?-.85+form.value*.25:-1.5+form.value*.20;
  ceiling=limit(signedRound(base+(r()-.5)*1.0-(p.injury?.remaining>45?.5:0),r),-3,3);
 }else if(age<=26&&form.confidence>.55&&Math.abs(form.value)>.85&&r()<.13)ceiling=form.value>0?1:-1;
 p.potential=limit(oldPot+ceiling,p.ovr,99);
 applySkills(p,p.ovr-oldOvr,r,scale);
 if(oldOvr!==p.ovr||oldPot!==p.potential){recordDevelopment(p,l.season,step,oldOvr,oldPot);return true;}return false;
}
const developmentPlayers=l=>[...l.teams.flatMap(rosterAll),...(l.market?.freeAgents||[]),...(l.market?.waivers||[]).map(w=>w.p)];
function updateDevelopment(l,step,scale,final){
 const active=l.teams.flatMap(t=>t.roster),elite=active.filter(p=>p.ovr>=90).length/Math.max(1,active.length),pressure=limit((elite-.075)*5.8,0,.78);const seen=new Set();for(const t of l.teams)for(const p of rosterAll(t)){if(seen.has(p.id))continue;seen.add(p.id);developPlayer(l,p,step,scale,final,t,pressure);}for(const p of [...(l.market?.freeAgents||[]),...(l.market?.waivers||[]).map(w=>w.p)])if(!seen.has(p.id)){seen.add(p.id);developPlayer(l,p,step,scale,final,null,pressure);}
}
export function developmentTick(l){
 upgradeLife(l);const step=Math.floor(l.day/28);if(step<=l.life.lastStep||step===0)return;
 l.life.lastStep=step;updateDevelopment(l,step,1,false);
}
export function finishDevelopment(l){
 upgradeLife(l);if(l.life.finalYear===l.season)return;const remain=limit(l.day-l.life.lastStep*28,0,28);
 // Potential evaluation at season close, even if the final month ended exactly.
 updateDevelopment(l,l.life.lastStep+1,remain/28,true);l.life.finalYear=l.season;
}
export function rolloverDevelopment(l){
 for(const p of developmentPlayers(l)){const d=currentDev(p,l.season);if(d){p.devYears??=[];p.devYears.push([l.season,d[1],d[2],p.ovr,p.potential]);p.devYears=p.devYears.slice(-6);delete p.dev;}p.age=(p.age||27)+1;}
 upgradeLife(l);l.life.lastStep=0;l.life.finalYear=0;
}

// Injuries occur after a completed appearance (never leave a mid-game box score
// with a player removed). 10-day position-player and 15-day pitcher IL.
function noteHealth(l,t,p,action,more=''){
 t.healthLog??=[];t.healthLog.unshift([l.season,l.day,p.id,p.name,action,more]);if(t.healthLog.length>35)t.healthLog.length=35;
}
const matches=(p,q)=>pit(p)===pit(q);
const salary=t=>[...t.roster,...(t.reserve||[])].reduce((s,p)=>s+(p.contract?.salary||0),t.deadMoney||0);
const hasRoom=(l,t)=>t.roster.length+(t.reserve||[]).length<40&&(t.id===l.userTeam&&l.options?.unlimitedBudget||salary(t)+780000<=(t.budget||Infinity)+(t.cashBalance||0));
const canRecall=(l,p)=>l.market?.phase==='offseason'||p.optionAssignment?.year!==l.season||p.optionAssignment.days>=(pit(p)?15:10);
const canOption=(l,p)=>{const c=p.contract,y=l.market?.phase==='offseason'?l.season+1:l.season;return !!c&&!p.injury&&!c.rule5&&(c.service||0)<860&&(c.optionYears>0||p.optionUsedSeason===y)&&(p.optionCounter?.year!==y||p.optionCounter.count<5);};
function optionDown(l,p){const y=l.market?.phase==='offseason'?l.season+1:l.season;if(p.optionCounter?.year!==y){p.optionCounter={year:y,count:0};p.optionDays=0;}p.optionCounter.count++;p.optionAssignment={year:y,day:l.market?.phase==='offseason'?0:l.day,days:0};}
function removeFrom(t,key,p){t[key]=t[key].filter(x=>x.id!==p.id);}
function callupCandidate(l,t,p){
 const pos=t.lineupPositions?.[t.lineup.indexOf(p.id)]||p.pos;
 const weight=q=>q.ovr+(!pit(p)&&fitsPosition(q,pos)?16:0)+(pit(p)&&q.pos===p.pos?12:0);
 const choose=ps=>ps.filter(q=>matches(p,q)&&!injured(q)).sort((a,b)=>weight(b)-weight(a)||a.id-b.id)[0];
 // IL replacement may bypass the ordinary 10/15-day recall wait.
 return choose(t.reserve||[])||(hasRoom(l,t)?choose(t.farm||[]):null);
}
function replaceActive(t,p,q){
 const ix=t.roster.findIndex(x=>x.id===p.id);if(ix<0)return;
 t.roster[ix]=q;
 const i=t.lineup.indexOf(p.id);if(i>=0)t.lineup[i]=q.id;
 const j=t.rotation.indexOf(p.id);if(j>=0)t.rotation[j]=q.id;
 const k=t.bullpen?.findIndex(x=>x.id===p.id);if(k>=0)t.bullpen[k]={...t.bullpen[k],id:q.id};
 ensureClubManagement(t);ensureMinorAssignments(t);
}
function addContract(l,p){const c=p.contract||{};p.contract={...c,status:'prearb',salary:780000,aav:780000,cbt:780000,endYear:l.season,faYear:l.season+6,source:'game',optionYears:c.optionYears??3,options:c.options||[]};}
export function placeInjury(l,t,p,type,days){
 if(!p||injured(p)||!Number.isInteger(days)||days<1)return false;
 const major=t.roster.includes(p);let replacement=null;
 if(major){if(!l.market)return false;replacement=callupCandidate(l,t,p);if(!replacement)return false;}
 const ilDays=major?(pit(p)?15:10):0;
 p.injury={type,remaining:days,minimum:ilDays,ilDays,mlbIL:major,season:l.season,day:l.day,originalDays:days,readyDays:0,rehab:0,replacement:replacement?.id??null};
 p.injuryHistory??=[];p.injuryHistory.push([l.season,l.day,type,days]);p.injuryHistory=p.injuryHistory.slice(-8);
 if(major){if(t.farm.includes(replacement)){removeFrom(t,'farm',replacement);addContract(l,replacement);}else removeFrom(t,'reserve',replacement);
  delete replacement.optionAssignment;replaceActive(t,p,replacement);t.reserve.push(p);ensureMinorAssignments(t);noteHealth(l,t,p,'IL',replacement.name+' 콜업');
 }else noteHealth(l,t,p,'IL',type);
 return true;
}
function repairLineup(t){
 const bat=t.roster.filter(p=>!pit(p)),arms=t.roster.filter(pit),used=new Set(),old=t.lineup.slice(),fields=t.lineupPositions||fieldPositions;
 t.lineup=fields.map((pos,i)=>{const p=bat.find(q=>q.id===old[i]&&!used.has(q.id))||bat.filter(q=>!used.has(q.id)).sort((a,b)=>Number(fitsPosition(b,pos))-Number(fitsPosition(a,pos))||b.ovr-a.ovr)[0];if(p)used.add(p.id);return p?.id;}).filter(x=>x!==undefined);
 const current=t.rotation.filter(id=>arms.some(p=>p.id===id));t.rotation=current.concat(arms.filter(p=>!current.includes(p.id)).sort((a,b)=>Number(b.pos==='SP')-Number(a.pos==='SP')||b.ovr-a.ovr).map(p=>p.id)).slice(0,5);
 t.rotationIndex=(t.rotationIndex||0)%Math.max(1,t.rotation.length);ensureClubManagement(t);ensureMinorAssignments(t);
}
export function activateFromIL(l,t,id){
 const p=t.reserve?.find(q=>q.id===id),i=p?.injury;
 if(!i?.mlbIL)return {ok:false,reason:'MLB 부상자 명단 선수를 선택하세요.'};
 if(i.remaining||i.minimum)return {ok:false,reason:'회복 또는 최소 IL 등록 기간이 남아 있습니다.'};
 const occupied=t.roster.filter(q=>matches(p,q)),q=occupied.length>=13?occupied.filter(x=>canOption(l,x)).sort((a,b)=>Number(b.id===i.replacement)-Number(a.id===i.replacement)||a.ovr-b.ovr)[0]:null;
 if(occupied.length>=13&&!q)return {ok:false,reason:'활성 로스터에 빈자리 또는 마이너 옵션 가능한 선수가 필요합니다.'};
 removeFrom(t,'reserve',p);delete p.injury;p.fatigue=Math.min(p.fatigue||0,25);
 if(q){optionDown(l,q);replaceActive(t,q,p);t.reserve.push(q);}else{t.roster.push(p);repairLineup(t);}
 ensureMinorAssignments(t);noteHealth(l,t,p,'ACTIVATE',q?q.name+' 마이너 옵션':'활성 로스터 복귀');
 return {ok:true,reason:p.name+' · MLB 복귀'};
}
export function startRehab(l,t,id){
 const p=t.reserve?.find(q=>q.id===id),i=p?.injury;
 if(!i?.mlbIL||i.remaining||i.minimum||i.rehab||i.rehabDone||!affiliates(t).length)return {ok:false,reason:'회복 완료 후 한 번만 재활 경기에 참가할 수 있습니다.'};
 if(l.market?.phase!=='regular'||l.day>=l.schedule.length)return {ok:false,reason:'정규 시즌 재활 경기만 가능합니다.'};
 const a=affiliates(t).find(x=>x.level===11)||affiliates(t)[0];p.minorTeamId=a.id;p.minorLevel=a.level;i.rehab=pit(p)?10:6;i.rehabDone=true;i.readyDays=0;noteHealth(l,t,p,'REHAB',a.name);return {ok:true,reason:p.name+' · 재활 경기 배정'};
}
function healthOne(l,t,p,days,auto){
 const i=p.injury;if(!i)return;
 i.remaining=Math.max(0,i.remaining-days);i.minimum=Math.max(0,i.minimum-days);
 if(i.remaining||i.minimum)return;
 if(!i.mlbIL){delete p.injury;if(t)noteHealth(l,t,p,'RECOVERED','');return;}
 if(!t){delete p.injury;return;}
 if(i.rehab>0){i.rehab=Math.max(0,i.rehab-days);if(i.rehab>0)return;i.readyDays=2;}
 else i.readyDays=(i.readyDays||0)+days;
 if(auto&&(t.id!==l.userTeam||i.readyDays>=3))activateFromIL(l,t,p.id);
}
export function recoverHealth(l,days=1,auto=true){
 if(!l.market)return;upgradeLife(l);l.life.clock+=days;
 for(const t of l.teams){for(const p of (t.reserve||[]).slice())healthOne(l,t,p,days,auto);for(const p of t.farm||[])if(p.injury)healthOne(l,t,p,days,auto);}
 for(const p of [...l.market.freeAgents,...l.market.waivers.map(w=>w.p)])if(p.injury)healthOne(l,null,p,days,false);
}
const batInjuries=[['햄스트링 염좌',7,28],['손목 염좌',10,32],['발목 염좌',6,24],['복사근 염좌',14,38],['무릎 인대 손상',60,145],['손 골절',35,65]];
const armInjuries=[['어깨 염증',12,35],['전완부 염좌',10,38],['팔꿈치 염증',14,42],['등 근육 염좌',7,25],['팔꿈치 인대 손상',150,340],['어깨 회전근 손상',65,140]];
function drawInjury(p,r){const table=pit(p)?armInjuries:batInjuries,index=r()<.09?4+Math.floor(r()*2):Math.floor(r()*4),[type,min,max]=table[index];return {type,days:min+Math.floor(r()*(max-min+1))};}
export function gameInjuries(l,teams,game){
 if(!l.market)return;
 for(const [side,t] of teams.entries()){
  const players=[...(game.bats?.[side]||[]).filter(x=>x.pa>0),...(game.arms?.[side]||[]).filter(x=>x.pitches>0||x.ip>0)];
  for(const row of players){const p=t.roster.find(q=>q.id===row.id);if(!p||injured(p))continue;const r=playerRandom(l,p,l.day,0x8119);
   const workload=pit(p)?(row.starter?.0063:.0033)*(1+Math.min(.65,(row.pitches||0)/150)):.0036;
   const risk=workload*(1+Math.max(0,p.age-30)*.037)*(1+Math.min(.5,(p.fatigue||0)/180))*(p.injuryHistory?.length?1.13:1);
   if(r()<risk){const v=drawInjury(p,r);placeInjury(l,t,p,v.type,v.days);}
  }
 }
}
export function minorInjuries(l){
 if(!l.market||l.day%7!==0||l.day<5)return;
 for(const t of l.teams)for(const p of [...(t.reserve||[]),...(t.farm||[])]){
  if(injured(p)||!p.mstats?.G)continue;const r=playerRandom(l,p,l.day,0x52a1);
  if(r()<.0017){const v=drawInjury(p,r);placeInjury(l,t,p,v.type,Math.min(100,v.days));}
 }
}
