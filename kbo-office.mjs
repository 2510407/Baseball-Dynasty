import {ensureForeignContracts} from './kbo-contracts.mjs?v=0.10.6';
import {random,emptyStats} from './engine.mjs?v=0.10.6';
import {WORLD_RULES,postingFeeUSD} from './world-leagues.mjs?v=0.10.6';
const all=t=>[...t.roster,...t.reserve],arm=p=>['SP','RP'].includes(p.pos);
export const payrollOf=t=>all(t).reduce((n,p)=>n+p.salary,0);
const value=p=>p.ovr+.35*(p.potential-p.ovr)-Math.max(0,p.age-31)*.7;
const budgetFree=(l,t)=>l.unlimited&&t.id===l.userTeam;
const viable=(t,p)=>{const a=all(t).filter(x=>x.id!==p.id);return a.filter(arm).length>=13&&a.filter(x=>!arm(x)).length>=14&&a.some(x=>x.pos==='C');};
export function ensureOffice(l){
 if(!l.office)l.office={version:1,window:{year:l.season,approved:0,acquired:Array(10).fill(0)},ledger:[],postings:[],abroad:[]};
 for(const t of l.teams){t.cash??=6000;for(const p of all(t)){p.salaryHistory??=[p.reportedSalary2026||p.salary];p.registeredDays??=0;p.faCount??=0;p.lastFaService??=0;p.serviceEstimated??=p.realName!==false;}}
 for(const p of l.freeAgents){p.salaryHistory??=[p.reportedSalary2026||p.salary];p.registeredDays??=0;p.faCount??=0;p.lastFaService??=0;p.serviceEstimated??=p.realName!==false;}
 ensureForeignContracts(l);
 return l.office;
}
export function recordOffice(l,text,type='transaction'){const office=l.office;office.ledger.unshift({year:l.season,day:l.day,type,text});office.ledger=office.ledger.slice(0,250);}
export function creditService(l){ensureOffice(l);for(const t of l.teams)for(const p of all(t))if(p.serviceCreditSeason!==l.season){if(p.quota==='domestic'&&(p.registeredDays>=145||(!arm(p)&&p.stats.G>=96)||(arm(p)&&p.stats.IPouts>=288)))p.service++;p.serviceCreditSeason=l.season;}}
export function canFA(p){return p.quota==='domestic'&&p.years<=1&&(p.faCount?p.service-p.lastFaService>=4:p.service>=(p.university?7:8));}
const avgSalary=p=>{const a=p.salaryHistory?.slice(-3)||[p.salary];return a.reduce((n,x)=>n+x,0)/a.length;};
export function gradeFA(l,t,p){
 if((p.faCount||0)>=2||p.age>=35&&!p.faCount)return 'C';
 if(p.faCount)return p.lastFaGrade==='C'?'C':'B';
 const rank=a=>a.slice().sort((a,b)=>avgSalary(b)-avgSalary(a)||a.id-b.id).findIndex(x=>x.id===p.id)+1;
 const a=rank(all(t).filter(x=>x===p||x.quota==='domestic'&&!x.faCount&&!(x.contract2027?.note==='비FA'&&l.season<2027+x.contract2027.years))),b=rank(l.teams.flatMap(all).filter(x=>x===p||x.quota==='domestic'&&!x.faCount&&!(x.contract2027?.note==='비FA'&&l.season<2027+x.contract2027.years)));
 return a<=3&&b<=30?'A':a<=10&&b<=60?'B':'C';
}
export function prepareFA(l,autoRoster){
 ensureOffice(l);creditService(l);const candidates=l.teams.flatMap(t=>all(t).filter(canFA).map(p=>({t,p,grade:gradeFA(l,t,p)})));
 for(const p of l.freeAgents)if(p.fa&&p.fa.approvedYear<l.season+1)delete p.fa;
 l.office.window={year:l.season+1,approved:0,acquired:Array(10).fill(0)};
 for(const {t,p,grade} of candidates){if(!viable(t,p))continue;const oldSalary=p.salary;p.fa={from:t.id,grade,oldSalary,approvedYear:l.season+1};p.salary=Math.max(30,Math.round(Math.max(oldSalary*.9,30+Math.max(0,p.ovr-52)**2*.69)*1.08/5)*5);p.years=0;t.roster=t.roster.filter(x=>x.id!==p.id);t.reserve=t.reserve.filter(x=>x.id!==p.id);l.freeAgents.push(p);l.office.window.approved++;}
 for(const t of l.teams)autoRoster(t);
 recordOffice(l,l.office.window.approved+'명 국내 FA 승인','FA');
}
function acquisitionLimit(count){return count<=9?1:count<=19?2:count<=29?3:4;}
export function compensationQuote(l,t,p,mode='cash'){
 if(!l.office)ensureOffice(l);const fa=p.fa,origin=fa&&l.teams[fa.from];if(!fa||!origin||origin===t)return {fee:0,player:null,from:null};
 const grade=fa.grade,old=fa.oldSalary;
 if(l.office.window.acquired[t.id]>=acquisitionLimit(l.office.window.approved))return {error:'외부 FA 영입 인원 한도',fee:0,player:null};
 if(grade==='C')return {fee:Math.round(old*1.5),player:null,from:origin.id};
 if(mode!=='player')return {fee:old*(grade==='A'?3:2),player:null,from:origin.id};
 const protection=grade==='A'?20:25,eligible=all(t).filter(x=>x.quota==='domestic'&&(!x.draftYear||x.draftYear<l.season)).sort((a,b)=>value(b)-value(a)||a.id-b.id),protectedIds=new Set(eligible.slice(0,protection).map(x=>x.id));
 const target=eligible.find(x=>!protectedIds.has(x.id)&&viable(t,x));
 if(!target||all(origin).length>=68||payrollOf(origin)+target.salary>origin.budget&&!budgetFree(l,origin))return {error:'보상선수 인원/예산 부족 · 현금 보상 선택',fee:0,player:null};
 return {fee:old*(grade==='A'?2:1),player:target,from:origin.id,protection};
}
export function settleFA(l,t,p,quote,autoRoster){
 if(quote.from!=null){const origin=l.teams[quote.from];t.cash-=quote.fee;origin.cash+=quote.fee;l.office.window.acquired[t.id]++;
  if(quote.player){const x=quote.player;t.roster=t.roster.filter(y=>y.id!==x.id);t.reserve=t.reserve.filter(y=>y.id!==x.id);origin.reserve.push(x);autoRoster(t);autoRoster(origin);}
  recordOffice(l,origin.name+' FA 보상 · '+(quote.fee/100).toFixed(2)+'억원'+(quote.player?' + '+quote.player.name:''),'compensation');
 }
 if(p.fa){p.faCount=(p.faCount||0)+1;p.lastFaService=p.service;p.lastFaGrade=p.fa.grade;delete p.fa;}
}
export {postingFeeUSD};
const MLB=['BOS','NYY','BAL','TB','TOR','CWS','CLE','DET','KC','MIN','HOU','TEX','SEA','ATH','LAA','PHI','NYM','ATL','MIA','WSH','CHC','STL','MIL','PIT','CIN','LAD','SD','SF','COL','ARI'];
export function postingEligible(l,t,p){return l.phase==='offseason'&&p.quota==='domestic'&&p.service>=7&&viable(t,p)&&!l.office.postings.some(x=>x.year===l.season&&x.team===t.id);}
export function postPlayer(l,id,destination='MLB'){
 ensureOffice(l);const t=l.teams[l.userTeam],p=all(t).find(x=>x.id===id);if(!p||!postingEligible(l,t,p))throw Error('오프시즌 · 국내 선수 7년 이상 서비스 · 구단별 연 1명 · 필수 선수단 조건');
 if(!['MLB','NPB'].includes(destination))throw Error('지원하지 않는 리그');
 const r=random(l.rng),clubs=destination==='MLB'?MLB:WORLD_RULES.NPB.clubs.map(c=>c[0]),available=clubs.slice(),offers=[];
 // Fictional negotiations. No live connection to another save.
 const strength=p.ovr-.8*Math.max(0,p.age-29),interest=Math.max(0,Math.min(4,Math.floor((strength-(destination==='MLB'?66:59))/5)));
 for(let i=0;i<interest;i++){const club=available.splice(Math.floor(r()*available.length),1)[0],years=1+Math.floor(r()*Math.min(5,Math.max(1,36-p.age))),annual=Math.round((destination==='MLB'?Math.max(.8,(strength-64)*.45):Math.max(.3,(strength-55)*.10))*(.8+r()*.4)*1e6/100000)*100000,total=annual*years,fee=destination==='MLB'?postingFeeUSD(total):Math.round(total*.15);offers.push({club,years,annual,total,fee,feeKrw:Math.round(fee*1400/1e6)});}
 const deal={id:p.id,name:p.name,year:l.season,team:t.id,destination,offers:offers.sort((a,b)=>b.total-a.total),status:offers.length?'open':'no-offers'};l.office.postings.push(deal);l.rng=r.state();recordOffice(l,p.name+' '+destination+' 포스팅 · '+offers.length+'개 제안','posting');return deal;
}
export function acceptPosting(l,id,index,autoRoster){
 ensureOffice(l);const d=l.office.postings.find(x=>x.id===id&&x.year===l.season&&x.status==='open'),t=l.teams[l.userTeam],p=all(t).find(x=>x.id===id),o=d?.offers[index];if(!d||!o||!p||d.team!==t.id||l.phase!=='offseason'||!viable(t,p))throw Error('유효하지 않은 포스팅 제안');
 t.roster=t.roster.filter(x=>x.id!==id);t.reserve=t.reserve.filter(x=>x.id!==id);t.cash+=o.feeKrw;d.status='signed';d.selected=index;p.abroad={from:t.id,league:d.destination,club:o.club,start:l.season+1,years:o.years,annual:o.annual,fee:o.fee};l.office.abroad.push(p);autoRoster(t);recordOffice(l,p.name+' → '+d.destination+' '+o.club+' · 이적료 '+(o.feeKrw/100).toFixed(2)+'억원','posting');return p;
}
export function cancelPosting(l,id){const d=l.office.postings.find(x=>x.id===id&&x.status==='open'&&x.team===l.userTeam);if(!d)throw Error('진행 중인 제안 없음');d.status='cancelled';}
function archive(p){for(const k of Object.keys(p.stats||{}))if(typeof p.stats[k]==='number')p.career[k]=(p.career[k]||0)+p.stats[k];p.stats=emptyStats();}
export function rolloverAbroad(l){
 ensureOffice(l);for(const d of l.office.postings)if(d.status==='open')d.status='expired';
 l.office.abroad=l.office.abroad.filter(p=>{archive(p);p.age++;p.registeredDays=0;p.fatigue=0;if(p.abroad.linkedMLB)return true;if(l.season<p.abroad.start)return true;p.abroad.years--;p.ovr=Math.max(35,p.ovr-(p.age>=33?1:0));if(p.abroad.years>0)return true;const t=l.teams[p.abroad.from];p.outsideHistory??=[];p.outsideHistory.push({...p.abroad,end:l.season});delete p.abroad;p.years=1;p.salary=Math.max(30,Math.round((30+Math.max(0,p.ovr-52)**2*.69)/5)*5);if(p.age>=42){l.retired.push({id:p.id,name:p.name,age:p.age,year:l.season,career:p.career,futuresCareer:p.futuresCareer||emptyStats(),outsideHistory:p.outsideHistory||[]});return false;}p.returnRights=t.id;l.freeAgents.push(p);recordOffice(l,p.name+' 해외 계약 종료 · 국내 복귀 후보','return');return false;});
}
export function canPay(l,t,annual,fee){return (budgetFree(l,t)||payrollOf(t)+annual<=t.budget)&&t.cash>=fee;}
