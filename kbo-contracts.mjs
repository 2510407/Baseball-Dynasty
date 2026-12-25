// KBO 2026 foreign-player rules. Money is integer million KRW at the game's fixed
// 1 USD = 1,400 KRW rate. The regular foreign cap is soft, the newcomer cap hard.
export const FOREIGN_RULES=Object.freeze({newMax:1400,teamBase:5600,renewRaise:140,asiaNew:280,asiaMonthly:28});
const OPENING_RENEWALS={LG:{'오스틴':4,'톨허스트':2},KIA:{'네일':3,'올러':3},LOT:{'레이예스':3},SAM:{'후라도':2,'디아즈':3}};
const all=t=>[...t.roster,...t.reserve],foreign=p=>p.quota==='foreign'||p.quota==='asia';
const cost=x=>x.annual+x.bonus+x.option+x.fee;
export function ensureForeignContracts(l){
 if(l.office.foreignRevision===1)return;
 for(const t of l.teams){t.foreignCosts??=[];t.foreignOverStreak??=0;t.foreignPenalties??=[];
  for(const p of all(t).filter(foreign)){
   const renewals=Math.max(l.season===2027?(OPENING_RENEWALS[t.abbr]?.[p.name]||0):0,p.salary>(p.quota==='asia'?280:1400)?1:0,p.real2026?.G||p.real2026?.IPouts||p.real2026?.PA?1:0);
   const year=p.signedSeason===l.season+1?l.season+1:l.season;
   p.foreignContract??={club:t.id,year,annual:p.salary,bonus:0,option:0,fee:0,renewals,quota:p.quota,id:p.id,estimated:true};
   if(!t.foreignCosts.some(x=>x.id===p.id&&x.year===year))t.foreignCosts.push({...p.foreignContract});
  }
 }
 l.office.foreignRevision=1;
}
export const contractYear=l=>l.phase==='offseason'?l.season+1:l.season;
export function foreignCap(l,t,year=contractYear(l)){
 const list=(t.foreignCosts||[]).filter(x=>x.year===year&&x.quota==='foreign');
 for(const p of all(t).filter(p=>p.quota==='foreign'&&p.years>1&&p.signedSeason!==l.season+1&&year===l.season+1&&!list.some(x=>x.id===p.id)))list.push({annual:p.salary,bonus:0,option:0,fee:0,renewals:p.foreignContract?.renewals||0});
 const cap=FOREIGN_RULES.teamBase+list.reduce((n,x)=>n+x.renewals*FOREIGN_RULES.renewRaise,0),spent=list.reduce((n,x)=>n+cost(x),0),excess=Math.max(0,spent-cap);
 const streak=t.foreignOverStreak||0;
 return {cap,spent,excess,penalty:Math.round(excess*(streak===0?.5:streak===1?1:1.5)),streak};
}
export function foreignTerms(l,t,p,offer={},renew=false){
 const year=contractYear(l),prev=p.foreignContract,renewals=renew&&prev?.club===t.id?(prev.renewals||0)+1:0;
 const annual=Number(offer.annual??p.salary),bonus=Number(offer.bonus??0),option=Number(offer.optionCost??0),fee=Number(offer.transferFee??0),q={id:p.id,club:t.id,year,annual,bonus,option,fee,renewals,quota:p.quota};
 if(![annual,bonus,option,fee].every(x=>Number.isSafeInteger(x)&&x>=0)||annual<1)return {error:'계약 금액이 올바르지 않습니다.'};
 const total=cost(q),asia=p.quota==='asia';
 const previous=(t.foreignCosts||[]).filter(x=>x.year===year&&x.quota==='asia');
 const midseason=!renew&&l.phase==='season'&&l.day>0;
 const months=midseason?Math.max(1,Math.min(10,11-(Number(new Date(Date.UTC(l.season,2,(l.calendarStart||27)+l.day)).getUTCMonth())+1))):10;
 const max=asia?Math.min(280+renewals*140,midseason?months*28:Infinity):renew?Infinity:1400;
 if(asia&&midseason&&previous.length>=2)return {error:'아시아쿼터 교체는 시즌당 1회만 가능합니다.'};
 if(total>max)return {error:asia?'아시아쿼터 계약 상한 초과':'신규 외국인 계약 총액 $1M 상한 초과',max,total};
 const b=foreignCap(l,t,year),cap=b.cap+(asia?0:renewals*140),spent=b.spent+(asia?0:total),excess=Math.max(0,spent-cap);
 return {...q,total,max,cap,spent,excess,penalty:Math.round(excess*(b.streak===0?.5:b.streak===1?1:1.5))};
}
export function registerForeign(t,p,q){
 const record={id:p.id,club:t.id,year:q.year,annual:q.annual,bonus:q.bonus,option:q.option,fee:q.fee,renewals:q.renewals,quota:p.quota};
 t.foreignCosts??=[];t.foreignCosts.push(record);p.foreignContract={...record};t.cash-=q.bonus+q.option+q.fee;
}
export function carryForeign(t,p,year){
 if((t.foreignCosts||[]).some(x=>x.id===p.id&&x.year===year))return;
 const x={id:p.id,club:t.id,year,annual:p.salary,bonus:0,option:0,fee:0,renewals:p.foreignContract?.renewals||0,quota:p.quota};
 t.foreignCosts.push(x);p.foreignContract={...x};
}
export function settleForeignYear(l,t,record){
 if(t.foreignPenalties?.some(x=>x.year===l.season))return;
 const q=foreignCap(l,t,l.season);t.foreignPenalties??=[];t.foreignPenalties.push({year:l.season,...q});
 t.foreignOverStreak=q.excess?(t.foreignOverStreak||0)+1:0;
 if(q.excess){t.cash-=q.penalty;if(t.foreignOverStreak>=2)t.foreignPickPenaltyYear=l.season+2;record(l,t.name+' 외국인 샐러리캡 초과 · 제재금 '+(q.penalty/100).toFixed(2)+'억원'+(t.foreignOverStreak>=2?' · 차기 2라운드 지명 순번 하락':''),'salary-cap');}
 t.foreignCosts=(t.foreignCosts||[]).filter(x=>x.year>=l.season-2);
}
export function renewalDemand(p){
 if(p.quota==='domestic')return Math.max(30,Math.round(Math.max(p.salary*.9,30+Math.max(0,p.ovr-52)**2*.69)));
 const s=p.stats||{},ip=(s.IPouts||0)/3,era=ip?9*(s.ER||0)/ip:4.5,pa=s.PA||0,avg=s.AB?(s.H||0)/s.AB:.25;
 const factor=['SP','RP'].includes(p.pos)?ip>=40?era<3?1.18:era<4.2?1.05:era<5.3?.92:.78: .85:pa>=200?avg>.30?1.15:avg>.25?1.02:.84:.85;
 const target=Math.max(30,Math.round(p.salary*factor/5)*5);
 return p.quota==='asia'?Math.min(target,280+((p.foreignContract?.renewals||0)+1)*140):target;
}
