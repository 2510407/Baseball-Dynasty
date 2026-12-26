import {kboMarketTick} from './kbo-market.mjs?v=0.11.4';
import {createPostseason,stepPostseasonSteps,postseasonSummary} from './postseason.mjs?v=0.11.4';
import {recordManagerSeason,managerCanAdvance,beginManagerSeason} from './manager-career.mjs?v=0.11.4';
import {reconcileKboRoster,acceptKboPosting,advanceKbo,startKboPlayoffs,advanceKboPlayoffDaySteps} from './kbo-franchise.mjs?v=0.11.4';
import {postingEligible,recordOffice} from './kbo-office.mjs?v=0.11.4';
import {finishKboYear,rollKboYear,onNewUniverseYear,isKboControl,refreshKboMLBMarket} from './universe.mjs?v=0.11.4';
import {ensureDynasty,staffCost,recordAwards,runAllStar,retirePlayers,rolloverStaff,news} from './dynasty.mjs?v=0.11.4';
import {worldTick,worldPostingCandidates,WORLD_RULES} from './world-leagues.mjs?v=0.11.4';
import {upgradeLife,injured,formScore,finishDevelopment,rolloverDevelopment,recoverHealth} from './franchise-life.mjs?v=0.11.4';
import {ensureMinorAssignments,resetMinorSeason,affiliateFor,affiliates} from './farm.mjs?v=0.11.4';
// BD27 franchise economy. 2022–26 rules carried forward until the next CBA is known.
// All financial amounts are integer USD; no hard league salary cap.
import {contractSnapshot,reserveSnapshot,freeAgentSnapshot} from './contracts-data.mjs?v=0.11.4';
import {random,generateSchedule,emptyStats,isPitcher,simulateGame,standings,dateAt} from './engine.mjs?v=0.11.4';
import {MLB_VISUALS} from './mlb-visuals.mjs?v=0.11.4';
import {ensureClubManagement,fieldPositions,fitsPosition,preserveClubAssignments} from './club-management.mjs?v=0.11.4';
export const MIN=780000, CBT=244000000; // 2026 CBA baseline
const cap=(n,a,b)=>Math.max(a,Math.min(b,n)), integer=n=>Number.isSafeInteger(n)&&n>=0;
const round=n=>Math.round(n/50000)*50000;
export const dollars=n=>n==null?'—':'$'+(n/1e6).toFixed(n>=1e7?1:2).replace(/\.0+$/,'').replace(/(\.\d)0$/,'$1')+'M';
export const allPlayers=t=>[...t.roster,...(t.reserve||[]),...(t.farm||[])];
export const count40=t=>t.roster.length+(t.reserve||[]).length;
export const payroll=t=>allPlayers(t).filter(p=>p.contract?.status!=='minor').reduce((n,p)=>n+(p.contract?.salary||MIN),0)+(t.deadMoney||0)+staffCost(t);
export const taxPayroll=t=>[...t.roster,...(t.reserve||[])].reduce((n,p)=>n+(p.contract?.cbt??p.contract?.aav??p.contract?.salary??MIN),0)+(t.deadMoney||0);
export const taxEstimate=t=>{const over=Math.max(0,taxPayroll(t)-CBT),base=[.2,.3,.5][Math.min(2,t.taxYears||0)];return Math.round(over*base+Math.max(0,Math.min(over-20000000,20000000))*.12+Math.max(0,Math.min(over-40000000,20000000))*((t.taxYears||0)>0?.45:.425)+Math.max(0,over-60000000)*.60);};
const sourceStatus=x=>x==='guaranteed'?'guaranteed':x==='arbitration'?'arb':x==='pre-arbitration'?'prearb':'control';
export const marketSalary=p=>round(cap(MIN+Math.pow(Math.max(0,p.ovr-56),2)*21000*(isPitcher(p)&&p.pos==='RP'?.64:1),MIN,55000000));
const serviceText=n=>Math.floor(n/172)+'.'+String(n%172).padStart(3,'0');
export const contractLabel=p=>({guaranteed:'보장 계약',arb:'연봉조정',prearb:'프리 아비트레이션',control:'구단 보유권',minor:'마이너 계약',fa:'FA',waiver:'웨이버'}[p.contract?.status]||'—');
export function contractInfo(p,year){const c=p.contract;if(!c)return {};return {salary:dollars(c.salary),aav:dollars(c.aav),fa:c.faYear??'미확인',end:c.endYear??'—',service:c.serviceKnown===false?'—':serviceText(c.service||0),status:contractLabel(p),source:c.source==='snapshot'?(c.projected?'2026.12.22 · FA 예상':'2026.12.22') : c.source==='estimated'?'추정':'게임 내 계약',options:c.options?.filter(x=>x.year>year)||[]};}
function fromSnapshot(row,p,year){
 if(!row){const debut=Number(p.debut?.slice(0,4)),service=Number.isFinite(debut)&&debut>1900?Math.max(0,year-debut-1)*172:0;return {salary:marketSalary(p),aav:marketSalary(p),cbt:marketSalary(p),endYear:year,faYear:Math.max(year+1,year+Math.max(1,6-Math.floor(service/172))),service,status:service>=3*172?'arb':'prearb',source:'estimated',projected:true,salaryEstimated:true,options:[],optionYears:3};}
 const [salary,aav,cbt,fa,full,end,service,status,optionYears,options,projected,salaryEstimated]=row;
 return {salary:salary??aav??(status==='guaranteed'?marketSalary(p):MIN),aav:aav??salary??(status==='guaranteed'?marketSalary(p):MIN),cbt:cbt??aav??salary??(status==='guaranteed'?marketSalary(p):MIN),faYear:fa&&fa>year?fa:full&&full>year?full:year+Math.max(1,6-Math.floor((service||0)/172)),fullFA:full||fa||null,endYear:end&&end>=year?end:year,service:service??0,status:sourceStatus(status),optionYears:optionYears??0,options:options.map(([year,type,amount,buyout])=>({year,type,amount,buyout})),source:'snapshot',projected:projected||!fa,serviceKnown:service!=null,salaryEstimated:salaryEstimated||salary===null};
}
const posOf=s=>{const v=s.split('/')[0].toUpperCase();return ['SP','RP','C','1B','2B','3B','SS','LF','CF','RF','DH','OF','IF'].includes(v)?v:v==='P'?'RP':v==='CP'?'RP':'UTIL';};
const minorNames=['Aiden','Mateo','Elias','Noah','Nolan','Luis','Rafael','Jasper','Theo','Jalen','Owen','Micah','Diego','Emil','Luca','Tomas','Cameron','Adrian','Finn','Julian'];
const minorLast=['Graves','Morales','Rivers','Vega','Merritt','Hale','Bishop','Medina','Chen','Kim','Santos','Bennett','Cruz','Ross','Dunn','Nash','Holt','Parker','Solis','Delgado','Vale','Ford','Mendez','Rios','Baker','Austin','Shaw','Cole','Reeves','Ray'];
function newPlayer(l,pos,ovr,potential,age,name,contract=null){
 const id=l.market.nextId++,r=random(id^l.seed),skill=()=>cap(Math.round(ovr+(r()-.5)*16),25,99),pit=['SP','RP'].includes(pos);
 return {id,name:name||minorNames[id%minorNames.length]+' '+minorLast[Math.floor(id/minorNames.length)%minorLast.length]+(Math.floor(id/600)>16668?' '+['Jr.','II','III','IV','V','VI','VII'][Math.floor(id/600)%7]:''),pos,primaryPos:pos,age,ageKnown:!name,hand:r()<.28?'L':'R',ovr,potential,skills:pit?{stuff:skill(),command:skill(),movement:skill(),stamina:pos==='SP'?74:40,velocity:Math.round(90+r()*7)}:{contact:skill(),power:skill(),discipline:skill(),speed:skill(),fielding:skill()},repertoire:pit?[0,1,3]:[],stats:emptyStats(),fatigue:0,contract:contract||{salary:0,aav:0,cbt:0,service:0,faYear:null,endYear:null,status:'minor',source:'game',optionYears:3,options:[]},serviceThisSeason:0};
}
const cbTeams=[2,3,5,6,7,8,9,13,18,19,22,23,24,28,29];
const sharing=new Set([2,3,6,7,8,9,12,13,18,21,22,23,24,28,29]);
const cbClass=t=>t.taxYears>0?'tax':sharing.has(t.id)?'sharing':'other';
function setPicks(l,year){const sorted=standings(l).slice().reverse(),post=l.market.postseason,played=new Set((post?.series||[]).flatMap(s=>[s.a,s.b])),non=sorted.filter(t=>!played.has(t.id)),postOrder=sorted.filter(t=>played.has(t.id)).sort((a,b)=>{const finish=t=>t.id===post?.champion?99:(post?.series||[]).filter(x=>x.a===t.id||x.b===t.id).length;return finish(a)-finish(b)||Number(sharing.has(b.id))-Number(sharing.has(a.id));}),ordered=[...non,...postOrder];
 const eligible=non.filter(t=>!post||(t.lotteryStreak||0)<(sharing.has(t.id)?2:1)),r=random(l.seed^year^l.rng),first=[];
 const weights=[16.5,16.5,16.5,13.25,10,7.5,5.5,3.9,2.7,1.8,1.4,1.1,.9,.76,.62,.48,.36,.23];
 while(first.length<6&&eligible.length){let draw=r()*eligible.reduce((n,t)=>n+(weights[non.indexOf(t)]||.23),0),idx=0;for(;idx<eligible.length-1;idx++){draw-=weights[non.indexOf(eligible[idx])]||.23;if(draw<=0)break;}first.push(eligible.splice(idx,1)[0]);}
 l.market.picks=cbTeams.map((id,i)=>({id:year+'-'+id,year,round:(i+year)%2?'B':'A',owner:id,original:id,traded:false,used:false}));
 l.market.order=[...first,...ordered.filter(t=>!first.includes(t))].map(t=>t.id);l.market.roundOrder=ordered.map(t=>t.id);for(const t of l.teams)t.lotteryStreak=first.includes(t)?(t.lotteryStreak||0)+1:0;
}
function seasonSchedule(r){const games=generateSchedule(r),extra=Math.max(0,187-games.length),out=[];for(let i=0;i<games.length;i++){if(Math.floor((i+1)*extra/games.length)>Math.floor(i*extra/games.length))out.push([]);out.push(games[i]);}return out;}
export function upgradeTransactions(l){
 if(l.market?.version===1){let changed=ensureOffers(l);if(upgradeLife(l))changed=true;if(ensureDynasty(l)){worldTick(l,l.market.phase!=='regular');changed=true;}const fix=p=>{if(p.realReserve&&p.name==='Frankie Montas'&&p.pos!=='SP'){const r=random(p.id^l.seed);p.pos=p.primaryPos='SP';p.skills={stuff:p.ovr,command:Math.max(25,p.ovr-3),movement:p.ovr,stamina:68,velocity:94};p.repertoire=[0,1,3];changed=true;}};for(const t of l.teams){const before=changed;for(const p of allPlayers(t))fix(p);if(changed!==before)reconcile(l,t);}for(const p of l.market.freeAgents)fix(p);for(const w of l.market.waivers)fix(w.p);return changed;}
 l.market={version:1,phase:'regular',nextId:10000000,freeAgents:[],waivers:[],log:[],history:[],picks:[],draft:null,offseasonDay:0};
 for(const t of l.teams){
  t.reserve=[];t.farm=[];t.deadMoney=0;t.retained=[];t.taxYears=0;t.tradeCash=25000000;t.intBase=5000000;t.intPool=t.intBase;t.intReceived=0;t.cashBalance=0;
  for(const p of t.roster){p.contract=fromSnapshot(contractSnapshot[p.mlbId],p,l.season);p.serviceThisSeason=Math.min(172,Math.floor(l.day*Math.max(187,l.schedule.length)/l.schedule.length));p.teamSince=l.season;}
  if(l.rosterData?.type==='mlb')for(const [name,position,row] of reserveSnapshot[t.id]){
   if(t.roster.length+t.reserve.length>=40)break;
   const pos=name==='Frankie Montas'?'SP':posOf(position),service=row[6]||0,ovr=cap(Math.round(57+Math.min(8,service/172)+Math.log10(Math.max(1,row[0]||MIN)/MIN)*6),54,74);
   const p=newPlayer(l,pos,ovr,Math.min(88,ovr+8),cap(23+Math.floor(service/172),23,38),name,fromSnapshot(row,{ovr,pos},l.season));p.realReserve=true;t.reserve.push(p);
  }
  t.budget=Math.max(95000000,Math.ceil((payroll(t)*1.12+25000000)/5000000)*5000000);t.tradeCash=Math.max(0,t.budget-payroll(t));t.intBase=cbTeams.includes(t.id)?5750000:5000000;t.intPool=t.intBase;
 }
 if(l.rosterData?.type==='mlb')for(const [name,position,age,war,aav,years,former] of freeAgentSnapshot){
  const pos=posOf(position),ovr=cap(Math.round(62+Math.max(-1,war||0)*3.7+Math.max(0,Math.log10(Math.max(MIN,aav||MIN)/MIN))*5),53,91);
  const p=newPlayer(l,pos,ovr,Math.min(99,ovr+Math.max(0,28-(age||31))),age||31,name,{salary:0,aav:0,cbt:0,service:0,status:'fa',endYear:null,faYear:l.season,source:'snapshot',options:[],optionYears:0});
  p.ageKnown=age!==null;p.realReserve=true;p.formerAbbr=former;p.demand={salary:aav||marketSalary(p),years:years||1};l.market.freeAgents.push(p);
 }
 setPicks(l,l.season);ensureOffers(l);upgradeLife(l);ensureDynasty(l);return true;
}
const clubCode=t=>MLB_VISUALS.teams[t.id]?.abbr||t.abbr;
const log=(l,type,detail)=>{l.market.log.unshift({season:l.season,phase:l.market.phase,day:l.day,type,detail});if(l.market.log.length>250)l.market.log.length=250;};
export const tradeOpen=l=>l.market.phase==='offseason'||(l.market.phase==='regular'&&dateAt(l.day,l.season).slice(5)<='07-31'&&l.day<l.schedule.length);
export const assetValue=(p,l)=>{const c=p.contract||{},years=cap((c.faYear??l.season+5)-l.season,1,8),young=cap(29-p.age,0,12);return Math.max(.3,Math.pow(Math.max(0,p.ovr-53)/10,1.65)*5+young*.9+Math.max(0,p.potential-p.ovr)*.35+(years-1)*2.5-(c.salary||0)/1e6*.45);};
const affordable=(l,t,delta)=>l.options?.unlimitedBudget&&!isKboControl(l)&&t.id===l.userTeam||payroll(t)+delta<=t.budget+(t.cashBalance||0)+1;
const playerList=(t,ids)=>ids.map(id=>allPlayers(t).find(p=>p.id===id));
const isMinor=p=>p.contract.status==='minor';
const countAt=(list,pit)=>list.filter(p=>isPitcher(p)===pit&&!isMinor(p)&&!injured(p)).length;
const pickValue=p=>p.round==='A'?7:4;
const packageValue=(l,ps,picks,cash,intl)=>ps.reduce((n,p)=>n+assetValue(p,l),0)+picks.reduce((n,p)=>n+pickValue(p),0)+(cash+intl*.65)/1e6;
const emptySide=()=>({players:[],picks:[],cash:0,intl:0});
export const emptyTrade=()=>({other:null,give:emptySide(),get:emptySide()});
function fail(reason){return {ok:false,reason};}
export function evaluateTrade(l,offer,from=l.userTeam,ai=true){
 if(!tradeOpen(l))return fail('트레이드 마감 이후에는 거래할 수 없습니다.');
 const a=l.teams[from],b=l.teams[offer.other],g=offer.give,r=offer.get;
 if(!a||!b||a===b||!g||!r)return fail('상대 구단을 선택하세요.');
 const read=(t,s)=>{
  if(!Array.isArray(s.players)||!Array.isArray(s.picks)||new Set(s.players).size!==s.players.length||new Set(s.picks).size!==s.picks.length||!integer(s.cash)||!integer(s.intl)||s.intl%250000)return null;
  if(s.cash>t.tradeCash||s.intl>t.intPool)return null;
  const ps=playerList(t,s.players),picks=s.picks.map(id=>l.market.picks.find(p=>p.id===id&&p.owner===t.id&&!p.traded&&!p.used));
  if(ps.some(p=>!p)||picks.some(p=>!p)||picks.length&&l.market.phase!=='regular')return null;
  return {ps,picks,cash:s.cash,intl:s.intl};
 };
 const x=read(a,g),y=read(b,r);if(!x||!y)return fail('보유 선수, 현금, 지명권 또는 국제 계약금 한도를 확인하세요.');
 if(!g.players.length&&!g.picks.length&&!g.cash&&!g.intl||!r.players.length&&!r.picks.length&&!r.cash&&!r.intl)return fail('양쪽에 거래 자산을 추가하세요.');
 if(l.market.phase!=='offseason'&&[...x.ps,...y.ps].some(p=>p.draftYear===l.season))return fail('신인 드래프트 지명 선수는 월드시리즈 종료 뒤 거래할 수 있습니다.');
 if((x.picks.length||y.picks.length)&&!x.ps.length&&!y.ps.length)return fail('경쟁균형 지명권은 현금만으로 거래할 수 없습니다.');
 if(x.ps.some(p=>p.contract.noTrade||(p.contract.service>=1720&&l.season-p.teamSince>=5))||y.ps.some(p=>p.contract.noTrade||(p.contract.service>=1720&&l.season-p.teamSince>=5)))return fail('트레이드 거부권이 있는 선수가 포함되어 있습니다.');
 if(a.intReceived+y.intl>a.intBase*.6||b.intReceived+x.intl>b.intBase*.6)return fail('국제 계약금 추가 확보 한도(원 배정액 60%) 초과.');
 const remain=(t,s,other)=>allPlayers(t).filter(p=>!s.ps.includes(p)).concat(other.ps);
 for(const [t,s,other] of [[a,x,y],[b,y,x]]){
  const list=remain(t,s,other);if(list.filter(p=>!isMinor(p)).length>40)return fail(clubCode(t)+' 40인 로스터가 가득 찼습니다.');
  if(l.market.phase==='regular'&&(countAt(list,true)<13||countAt(list,false)<13))return fail(clubCode(t)+' 활성 로스터를 구성할 투수/야수가 부족합니다.');
  const delta=other.ps.reduce((n,p)=>n+(p.contract.salary||0),0)-s.ps.reduce((n,p)=>n+(p.contract.salary||0),0)+s.cash-other.cash;
  if(!affordable(l,t,delta))return fail(clubCode(t)+' 구단 예산 초과.');
 }
 const offered=packageValue(l,x.ps,x.picks,x.cash,x.intl),wanted=packageValue(l,y.ps,y.picks,y.cash,y.intl);
 // Rebuilders favor younger pre-FA assets; contenders value immediate ability.
 if(a.id!==l.userTeam&&b.id!==l.userTeam){
  const aGain=strategyValue(l,a,y.ps)+packageValue(l,[],y.picks,y.cash,y.intl),aLoss=strategyValue(l,a,x.ps)+packageValue(l,[],x.picks,x.cash,x.intl);
  const bGain=strategyValue(l,b,x.ps)+packageValue(l,[],x.picks,x.cash,x.intl),bLoss=strategyValue(l,b,y.ps)+packageValue(l,[],y.picks,y.cash,y.intl);
  const fair=offered>=wanted*.63&&wanted>=offered*.63&&aGain>=aLoss*.86&&bGain>=bLoss*.86;
  return {ok:!ai||fair,reason:fair?'양 구단의 로스터 계획에 부합합니다.':'구단 운영 계획 또는 가치 불일치',offered,wanted,x,y,a,b};
 }
 const need=b.W+b.L>25&&b.W/(b.W+b.L)<.43?1.04:1.09;
 return {ok:!ai||offered>=wanted*need,reason:offered>=wanted*need?'상대 구단이 제안을 수락할 의향이 있습니다.':'상대 구단이 더 높은 가치를 요구합니다.',offered,wanted,x,y,a,b};
}
function remove(t,p){for(const key of ['roster','reserve','farm'])t[key]=t[key].filter(x=>x.id!==p.id);}
function add(t,p){(isMinor(p)?t.farm:t.reserve).push(p);}
function reconcile(l,t){
 ensureMinorAssignments(t);
 // Keep incumbents where possible; fill vacancies by ability and natural role.
 const previous=t.roster.slice(),available=[...previous,...t.reserve];const active=[];
 for(const pit of [false,true]){
  const group=available.filter(p=>isPitcher(p)===pit&&!injured(p)).sort((a,b)=>(b.contract.rule5?1000:0)+(previous.includes(b)?100:0)+b.ovr-((a.contract.rule5?1000:0)+(previous.includes(a)?100:0)+a.ovr));
  active.push(...group.slice(0,13));
 }
 const manual=!isKboControl(l)&&t.id===l.userTeam;
 t.roster=manual?previous.filter(p=>active.includes(p)).concat(active.filter(p=>!previous.includes(p))):active;
 t.reserve=available.filter(p=>!active.includes(p));
 if(manual){preserveClubAssignments(t);ensureMinorAssignments(t);return;}
 const bat=t.roster.filter(p=>!isPitcher(p)),arms=t.roster.filter(isPitcher),used=new Set();
 const oldFields=t.lineupPositions||fieldPositions,old=t.lineup||[],newOrder=[],fields=[];
 for(let i=0;i<9&&bat.length;i++){const pos=oldFields[i]||fieldPositions[i],p=bat.find(p=>p.id===old[i]&&!used.has(p.id))||bat.filter(p=>!used.has(p.id)).sort((a,b)=>Number(fitsPosition(b,pos))-Number(fitsPosition(a,pos))||b.ovr-a.ovr)[0];if(!p)break;used.add(p.id);newOrder.push(p.id);fields.push(pos);}
 t.lineup=newOrder;t.lineupPositions=fields;
 const prev=(t.rotation||[]).filter(id=>arms.some(p=>p.id===id));const fill=arms.filter(p=>!prev.includes(p.id)).sort((a,b)=>Number(b.pos==='SP')-Number(a.pos==='SP')||b.skills.stamina-a.skills.stamina||b.ovr-a.ovr);
 t.rotation=prev.concat(fill.map(p=>p.id)).slice(0,5);t.rotationIndex=(t.rotationIndex||0)%Math.max(1,t.rotation.length);ensureClubManagement(t);ensureMinorAssignments(t);
}
export function executeTrade(l,o,from=l.userTeam,ai=true){
 const v=evaluateTrade(l,o,from,ai);if(!v.ok)return v;const {a,b,x,y}=v;
 for(const [t,other,s] of [[a,b,x],[b,a,y]])for(const p of s.ps){remove(t,p);p.teamSince=l.season;p.tradedSeason=l.season;if(p.injury){p.injury.replacement=null;p.injury.rehab=0;}add(other,p);}
 for(const [t,other,s] of [[a,b,x],[b,a,y]]){for(const p of s.picks){p.owner=other.id;p.traded=true;}t.tradeCash-=s.cash;t.cashBalance-=s.cash;other.cashBalance+=s.cash;t.intPool-=s.intl;other.intPool+=s.intl;other.intReceived+=s.intl;}
 reconcile(l,a);reconcile(l,b);log(l,'TRADE',clubCode(a)+' → '+clubCode(b)+': '+[...x.ps.map(p=>p.name),...x.picks.map(p=>'CB '+p.round),...(x.cash?[dollars(x.cash)]:[]),...(x.intl?['INT '+dollars(x.intl)]:[])].join(', ')+' | '+clubCode(b)+' → '+clubCode(a)+': '+[...y.ps.map(p=>p.name),...y.picks.map(p=>'CB '+p.round),...(y.cash?[dollars(y.cash)]:[]),...(y.intl?['INT '+dollars(y.intl)]:[])].join(', '));return v;
}
const contractYear=l=>l.market.phase==='offseason'?l.season+1:l.season;
export function offerDemand(p){if(p.demand&&p.contract.status==='fa')return {years:Math.max(1,Math.round(p.demand.years)),salary:Math.max(MIN,round(p.demand.salary))};return {years:cap(Math.round((p.ovr-61)/6-(p.age-29)*.25),1,9),salary:marketSalary(p)};}
function deal(p,year,years,salary,option){p.contract={...p.contract,salary,aav:salary,cbt:salary,endYear:year+years-1,faYear:year+years,fullFA:year+years,status:'guaranteed',source:'game',projected:false,salaryEstimated:false,options:option? [{year:year+years,type:option,amount:salary,buyout:0}]:[]};}
function compensation(l,p,newTeam,years,salary){if(p.qoDeclined&&p.formerTeam!==newTeam&&(l.market.phase==='offseason'||!l.market.draft)){l.market.compensation??=[];const old=l.teams[p.formerTeam],t=l.teams[newTeam],type=cbClass(old),receiver=cbClass(t),year=contractYear(l),count=l.market.compensation.filter(x=>x.year===year&&x.lostBy===newTeam).length,round=type==='tax'?4:type==='sharing'&&years*salary>=50000000?1:2;const forfeits=receiver==='tax'?[2+count,5+count]:receiver==='sharing'?[3+count]:[2+count];l.market.compensation.push({owner:p.formerTeam,year,round,lostBy:newTeam,forfeits});const penalty=receiver==='tax'?1000000:receiver==='other'?500000:0;t.intPool=Math.max(0,t.intPool-penalty);log(l,'QO COMPENSATION',clubCode(old)+' · '+p.name);}delete p.qoDeclined;delete p.qoEligible;}
export function qualifyingAmount(l){if(l.market.qoAmount)return l.market.qoAmount;const salaries=l.teams.flatMap(t=>allPlayers(t).map(p=>p.contract.salary||0)).sort((a,b)=>b-a).slice(0,125);return round(salaries.reduce((a,b)=>a+b,0)/Math.max(1,salaries.length));}
export function qualifyingOffer(l,id){const p=l.market.freeAgents.find(p=>p.id===id),t=l.teams[l.userTeam];if(l.market.phase!=='offseason'||l.market.offseasonDay>5||!p?.qoEligible||p.formerTeam!==t.id)return fail('퀄리파잉 오퍼 대상 또는 기간이 아닙니다.');const amount=qualifyingAmount(l);if(count40(t)>=40||!affordable(l,t,amount))return fail('예산 또는 40인 로스터 공간이 부족합니다.');p.qoEver=true;delete p.qoEligible;const d=offerDemand(p);if(d.salary<=amount*1.08&&d.years<=2){l.market.freeAgents=l.market.freeAgents.filter(x=>x!==p);deal(p,l.season+1,1,amount,'');add(t,p);reconcile(l,t);log(l,'QO ACCEPTED',p.name);return {ok:true,reason:'퀄리파잉 오퍼 수락 · '+dollars(amount)};}p.qoDeclined=true;log(l,'QO DECLINED',p.name);return {ok:true,reason:'퀄리파잉 오퍼 거절 · 보상 지명권 대상'};}
export function decideOption(l,id,exercise){const p=allPlayers(l.teams[l.userTeam]).find(p=>p.id===id);if(l.market.phase!=='postseason'||!p?.contract.options.some(o=>o.year===l.season+1&&o.type==='Club option'))return fail('행사할 구단 옵션이 없습니다.');p.contract.optionDecision=exercise;return {ok:true,reason:exercise?'구단 옵션 행사 예약':'구단 옵션 거절 예약'};}
export function arbitrate(l,id,salary){const p=allPlayers(l.teams[l.userTeam]).find(p=>p.id===id),t=l.teams[l.userTeam];if(l.market.phase!=='offseason'||!p?.contract.arbPending||!integer(salary)||salary<MIN)return fail('연봉조정 대상 또는 제안 금액을 확인하세요.');const demand=p.contract.salary;if(!affordable(l,t,Math.max(salary,demand)-demand))return fail('구단 예산 초과.');const negotiated=salary>=demand*.94,award=negotiated?salary:salary>=demand*.78?salary:demand;p.contract.salary=p.contract.aav=p.contract.cbt=award;delete p.contract.arbPending;log(l,'ARBITRATION',p.name+' · '+dollars(award));return {ok:true,reason:(negotiated?'합의':'연봉조정 판정')+' · '+dollars(award)};}
function free(l,t,p,reason){remove(t,p);p.formerTeam=t.id;p.qoEligible=reason==='FREE AGENCY'&&p.tradedSeason!==l.season&&!p.qoEver;p.contract.status='fa';if(p.injury){p.injury.mlbIL=false;p.injury.rehab=0;p.injury.minimum=0;}delete p.demand;l.market.freeAgents.push(p);log(l,reason,p.name+' · '+clubCode(t));}
function checkFA(l,id,years,salary,option='',teamId=l.userTeam,allowUpgrade=false){
 const t=l.teams[teamId],p=l.market.freeAgents.find(p=>p.id===id);if(!t||!p)return fail('FA 시장에 없는 선수입니다.');
 if(!integer(years)||years<1||years>15||!integer(salary)||salary<MIN||!['','Club option','Player option'].includes(option))return fail('계약 기간과 연봉을 확인하세요.');
 if(['postseason','playoffs'].includes(l.market.phase)||l.market.phase==='regular'&&l.day>=l.schedule.length)return fail('오프시즌 개막 후 계약할 수 있습니다.');
 if(l.market.phase==='offseason'&&l.market.offseasonDay<=5&&Number.isInteger(p.formerTeam)&&p.formerTeam!==t.id)return fail('FA 최초 5일은 원소속 구단의 독점 협상 기간입니다.');
 const drop=count40(t)>=40&&allowUpgrade&&teamId!==l.userTeam?aiReleaseCandidate(t,p):null;
 if(count40(t)>=40&&!drop)return fail('40인 로스터 공간이 필요합니다.');
 if(!affordable(l,t,salary-(drop?.contract.salary||0)))return fail('구단 예산을 초과합니다.');
 return {ok:true,t,p,drop};
}
function contractQuality(p,years,salary,option){const d=offerDemand(p),factor=option==='Player option'?1.06:option==='Club option'?.93:1;return salary*factor*(1+Math.min(years,d.years+2)*.065)/(d.salary*(1+d.years*.065));}
function aiReleaseCandidate(t,p){return t.reserve.filter(q=>!injured(q)&&!q.contract.rule5&&['prearb','control','arb'].includes(q.contract.status)&&isPitcher(q)===isPitcher(p)&&p.ovr-q.ovr>=8).sort((a,b)=>a.ovr-b.ovr||a.potential-b.potential)[0]||null;}
export function signFA(l,id,years,salary,option='',teamId=l.userTeam,allowUpgrade=false){
 const v=checkFA(l,id,years,salary,option,teamId,allowUpgrade);if(!v.ok)return v;const {t,p,drop}=v,d=offerDemand(p);
 if(contractQuality(p,years,salary,option)<.92||years>d.years+5)return fail('선수가 계약 조건을 거절했습니다.');
 if(drop)free(l,t,drop,'RELEASE');
 l.market.freeAgents=l.market.freeAgents.filter(x=>x!==p);compensation(l,p,t.id,years,salary);deal(p,contractYear(l),years,salary,option);p.teamSince=contractYear(l);add(t,p);reconcile(l,t);log(l,'FA SIGN',p.name+' → '+clubCode(t)+' · '+years+'Y / '+dollars(years*salary));return {ok:true,reason:'계약 체결'};
}
// Direct posting contract from the fictional overseas scouting market.
// The posting fee is charged separately from the guaranteed annual salary.
export function signWorldPosting(l,key,id){
 if(l.market.phase!=='offseason')return fail('오프시즌에만 포스팅 계약이 가능합니다.');
 const x=worldPostingCandidates(l,key).find(p=>p.id===id),t=l.teams[l.userTeam];
 if(!x||x.signed)return fail('이미 계약되었거나 유효하지 않은 후보입니다.');
 if(count40(t)>=40)return fail('40인 로스터 공간이 필요합니다.');
 if(!affordable(l,t,x.annual+x.fee))return fail('연봉 및 포스팅 비용 예산이 부족합니다.');
 let src=null;if(x.kboPlayerId){const k=l.kbo,kt=k.teams[x.club];src=[...kt.roster,...kt.reserve].find(p=>p.id===x.kboPlayerId);if(!src||!postingEligible(k,kt,src))return fail('KBO 포스팅 조건이 충족되지 않습니다.');kt.roster=kt.roster.filter(p=>p!==src);kt.reserve=kt.reserve.filter(p=>p!==src);kt.cash+=Math.round(x.fee*1400/1e6);src.abroad={from:kt.id,league:'MLB',club:clubCode(t),start:l.season+1,years:x.years,annual:x.annual,fee:x.fee,linkedMLB:true};k.office.abroad.push(src);k.office.postings.push({id:src.id,name:src.name,year:k.season,team:kt.id,destination:'MLB',offers:[],status:'signed'});reconcileKboRoster(k,kt);recordOffice(k,src.name+' → MLB '+clubCode(t),'posting');}
 const p=newPlayer(l,x.pos,x.ovr,x.potential,x.age,x.name);if(src){Object.assign(p,{kboId:src.kboId,photoKboId:src.photoKboId,photoMlbId:src.photoMlbId,photo:src.photo,photoFallback:src.photoFallback,photoSmall:src.photoSmall,photoSmallFallback:src.photoSmallFallback,photoSource:src.photoSource,photoQuality:src.photoQuality,photoWidth:src.photoWidth,photoHeight:src.photoHeight,fromKboId:src.id,birth:src.birth,birthDate:src.birth,birthYear:src.birthYear,ageSource:src.ageSource,kboCalibration:src.kboCalibration,kboBaseOvr:src.kboBaseOvr,ratingEvidence:src.ratingEvidence,ratingSource:src.ratingSource,primaryPos:src.primaryPos||src.pos,positions:[...(src.positions||[])],hand:src.hand,skills:{...src.skills},repertoire:[...(src.repertoire||[])],pitchArsenal:src.pitchArsenal?structuredClone(src.pitchArsenal):undefined,pitchSource:src.pitchSource,photoQuality:src.photoQuality,ovr:src.ovr,potential:src.potential});src.abroad.mlbPlayerId=p.id;}p.ageKnown=true;p.originLeague=key;p.worldPosting={id:x.id,league:key,club:WORLD_RULES[key].clubs[x.club][0],fee:x.fee,year:l.season+1};
 deal(p,l.season+1,x.years,x.annual,'');p.teamSince=l.season+1;t.cashBalance=(t.cashBalance||0)-x.fee;add(t,p);reconcile(l,t);
 l.market.worldPosting??=[];l.market.worldPosting.push({...p.worldPosting,name:p.name,team:t.id,playerId:p.id});l.market.worldPosting=l.market.worldPosting.slice(-250);
 log(l,'POSTING SIGN',p.name+' · '+key+' → '+clubCode(t)+' · '+x.years+'Y / '+dollars(x.years*x.annual)+' · FEE '+dollars(x.fee));return {ok:true,reason:'포스팅 계약 완료 · 이적료 '+dollars(x.fee),player:p};
}
// KBO-managed posting: accept a real MLB club's generated offer in this world.
export function acceptUniversePosting(l,id,index){
 const k=l.kbo,d=k.office.postings.find(x=>x.id===id&&x.year===k.season&&x.status==='open'),o=d?.offers[index];
 if(!o)throw Error('유효하지 않은 포스팅 제안');
 if(d.destination!=='MLB')return acceptKboPosting(k,id,index);
 if(l.market.phase!=='offseason')throw Error('MLB 오프시즌을 먼저 시작하세요.');
 const t=l.teams.find(t=>clubCode(t)===o.club||(o.club==='ARI'&&clubCode(t)==='AZ'));
 if(!t||count40(t)>=40||!affordable(l,t,o.annual+o.fee))throw Error('해당 MLB 구단의 40인 로스터 또는 예산이 부족합니다.');
 const src=acceptKboPosting(k,id,index),ovr=src.ovr,p=newPlayer(l,src.pos,ovr,src.potential,src.age,src.name);
 Object.assign(p,{originLeague:'KBO',kboId:src.kboId,photoKboId:src.photoKboId,photoMlbId:src.photoMlbId,photo:src.photo,photoFallback:src.photoFallback,photoSmall:src.photoSmall,photoSmallFallback:src.photoSmallFallback,photoSource:src.photoSource,photoQuality:src.photoQuality,photoWidth:src.photoWidth,photoHeight:src.photoHeight,fromKboId:src.id,birth:src.birth,birthDate:src.birth,birthYear:src.birthYear,ageSource:src.ageSource,kboCalibration:src.kboCalibration,kboBaseOvr:src.kboBaseOvr,ratingEvidence:src.ratingEvidence,ratingSource:src.ratingSource,primaryPos:src.primaryPos||src.pos,positions:[...(src.positions||[])],hand:src.hand,skills:{...src.skills},repertoire:[...(src.repertoire||[])],pitchArsenal:src.pitchArsenal?structuredClone(src.pitchArsenal):undefined,pitchSource:src.pitchSource,photoQuality:src.photoQuality,ovr:src.ovr,potential:src.potential,ageKnown:true});
 deal(p,l.season+1,o.years,o.annual,'');p.teamSince=l.season+1;t.cashBalance=(t.cashBalance||0)-o.fee;add(t,p);reconcile(l,t);
 src.abroad.linkedMLB=true;src.abroad.mlbPlayerId=p.id;log(l,'POSTING SIGN',p.name+' · KBO → '+clubCode(t));return p;
}
export function extendPlayer(l,id,years,salary,option=''){
 const t=l.teams[l.userTeam],p=allPlayers(t).find(p=>p.id===id);if(!p||isMinor(p))return fail('계약 대상이 아닙니다.');
 if(!integer(years)||years<1||years>15||!integer(salary)||salary<MIN)return fail('계약 조건을 확인하세요.');
 if(!affordable(l,t,salary-p.contract.salary))return fail('예산 초과.');
 const d=offerDemand(p);if(salary<d.salary*.88||years>d.years+5)return fail('선수가 연장 계약을 거절했습니다.');
 // Add guaranteed seasons after any existing guarantee; annual salary currently modeled as AAV.
 const start=Math.max(contractYear(l),p.contract.status==='guaranteed'?p.contract.endYear+1:contractYear(l));p.contract.extension={start,years,salary,option};
 if(start===contractYear(l)){deal(p,start,years,salary,option);delete p.contract.extension;}
 log(l,'EXTENSION',p.name+' · '+years+'Y / '+dollars(years*salary));return {ok:true,reason:'연장 계약 체결'};
}
export function register40(l,id){
 const t=l.teams[l.userTeam],p=t.farm.find(p=>p.id===id);
 if(!p)return fail('40인 미등록 선수를 선택하세요.');
 if(injured(p))return fail('부상 중인 선수는 40인 로스터에 등록할 수 없습니다.');
 if(count40(t)>=40)return fail('40인 로스터가 가득 찼습니다.');
 if(!affordable(l,t,MIN))return fail('구단 예산이 부족합니다.');
 const c=p.contract||{},y=contractYear(l),service=c.service||0,rights=p.outrightRights;
 p.contract={...c,status:service>=516?'arb':'prearb',salary:MIN,aav:MIN,cbt:MIN,endYear:y,faYear:Math.max(y+1,rights?.faYear||y+Math.max(1,6-Math.floor(service/172))),optionYears:c.optionYears??3,source:'game'};
 remove(t,p);t.reserve.push(p);ensureMinorAssignments(t);
 log(l,'40-MAN ADD',p.name+' · '+clubCode(t));return {ok:true,reason:p.name+' · 40인 로스터 등록 완료'};
}
export function placeWaiver(l,id,disposition='release'){
 const t=l.teams[l.userTeam],p=allPlayers(t).find(p=>p.id===id);if(!p||isMinor(p))return fail('40인 로스터 선수를 선택하세요.');
 if(injured(p))return fail('부상자 명단 선수를 먼저 복귀시켜야 합니다.');
 if(l.market.phase==='regular'&&countAt(allPlayers(t).filter(x=>x!==p),isPitcher(p))<13)return fail('활성 로스터 구성 인원이 부족합니다.');
 remove(t,p);l.market.waivers.push({p,owner:t.id,day:l.day,offday:l.market.offseasonDay,claims:[],disposition});reconcile(l,t);log(l,'DFA',p.name+' · '+clubCode(t));return {ok:true,reason:'DFA · 웨이버 등록'};
}
export function claimWaiver(l,id){
 const t=l.teams[l.userTeam],w=l.market.waivers.find(w=>w.p.id===id);if(!w||w.owner===t.id||w.claims.includes(t.id))return fail('클레임할 수 없습니다.');
 if(count40(t)>=40||!affordable(l,t,w.p.contract.salary))return fail('로스터 또는 예산 초과.');
 w.claims.push(t.id);return {ok:true,reason:'클레임 신청'};
}
export function resolveWaivers(l,force=false){
 const expired=l.market.waivers.filter(w=>force||(l.market.phase==='offseason'?l.market.offseasonDay-w.offday:l.day-w.day)>=2);
 for(const w of expired){
  const p=w.p,former=l.teams[w.owner],cpu=l.teams.filter(t=>t.id!==w.owner&&t.id!==l.userTeam&&p.ovr>=68&&count40(t)<40&&affordable(l,t,p.contract.salary)&&((p.id+t.id+l.day)%7===0)).map(t=>t.id),eligible=[...new Set([...w.claims,...cpu])].map(id=>l.teams[id]).filter(t=>count40(t)<40&&affordable(l,t,p.contract.salary)).sort((a,b)=>a.W/(a.W+a.L||1)-b.W/(b.W+b.L||1));
  if(eligible.length){p.teamSince=l.season;add(eligible[0],p);reconcile(l,eligible[0]);log(l,'WAIVER CLAIM',p.name+' → '+clubCode(eligible[0]));}
  else if(p.contract.rule5){const origin=l.teams[p.contract.rule5.original];p.contract={...p.contract,status:'minor',salary:0,aav:0,cbt:0,faYear:null,endYear:null,optionYears:3};delete p.contract.rule5;origin.farm.push(p);former.cashBalance=(former.cashBalance||0)+50000;origin.cashBalance=(origin.cashBalance||0)-50000;log(l,'RULE 5 RETURN',p.name+' → '+clubCode(origin));}
  else if(w.disposition==='outright'&&p.contract.status!=='guaranteed'&&(p.contract.service||0)<516&&!p.outrightCount){p.outrightRights={faYear:p.contract.faYear};p.outrightCount=1;p.contract={...p.contract,status:'minor',salary:0,aav:0,cbt:0,faYear:null,endYear:null};former.farm.push(p);ensureMinorAssignments(former);log(l,'OUTRIGHT',p.name+' · '+clubCode(former));}
  else{if(p.contract.status==='guaranteed'){former.deadMoney+=(p.contract.salary||0);former.retained??=[];if(p.contract.endYear>contractYear(l))former.retained.push({name:p.name,annual:p.contract.aav||p.contract.salary,end:p.contract.endYear});}p.contract.status='fa';p.formerTeam=w.owner;l.market.freeAgents.push(p);log(l,'RELEASE',p.name+' · '+clubCode(former));}
 }
 l.market.waivers=l.market.waivers.filter(w=>!expired.includes(w));
}
export function nonTender(l,id){
 const t=l.teams[l.userTeam],p=allPlayers(t).find(p=>p.id===id);if(l.market.phase!=='offseason'||!p||!['arb','prearb','control'].includes(p.contract.status))return fail('오프시즌 구단 보유권 선수만 논텐더할 수 있습니다.');
 free(l,t,p,'NON-TENDER');reconcile(l,t);return {ok:true,reason:'논텐더 완료'};
}
const optionYear=l=>l.market.phase==='offseason'?l.season+1:l.season;
function canOption(l,p){const y=optionYear(l),c=p.contract;return !injured(p)&&!c.rule5&&(c.service||0)<860&&(c.optionYears>0||p.optionUsedSeason===y)&&(p.optionCounter?.year!==y||p.optionCounter.count<5);}
function assignOption(l,p){const y=optionYear(l);if(p.optionCounter?.year!==y){p.optionCounter={year:y,count:0};p.optionDays=0;}p.optionCounter.count++;p.optionAssignment={year:y,day:l.market.phase==='offseason'?0:l.day,days:0};}
function recallAllowed(l,p){return l.market.phase==='offseason'||p.optionAssignment?.year!==l.season||p.optionAssignment.days>=(isPitcher(p)?15:10);}
export function moveRoster(l,id,promote,teamId=l.userTeam,demoteId=null){
 const t=l.teams[teamId],p=allPlayers(t).find(p=>p.id===id);if(!p)return fail('선수 없음');if(injured(p))return fail('IL에서 먼저 복귀해야 합니다.');
 if(promote){
  if(t.roster.includes(p))return fail('이미 활성 로스터입니다.');if(!recallAllowed(l,p))return fail('마이너 옵션 후 최소 체류 기간이 남아 있습니다.');
  if(isMinor(p)&&count40(t)>=40)return fail('40인 로스터가 가득 찼습니다.');
  if(isMinor(p)&&!affordable(l,t,MIN))return fail('구단 예산이 부족합니다.');
  const candidates=t.roster.filter(q=>isPitcher(q)===isPitcher(p)&&canOption(l,q)&&(demoteId===null||q.id===demoteId)).sort((a,b)=>a.ovr-b.ovr);
  if(t.roster.filter(q=>isPitcher(q)===isPitcher(p)).length>=13&&!candidates.length)return fail('옵션으로 내릴 수 있는 선수가 없습니다.');
  if(candidates.length&&t.roster.filter(q=>isPitcher(q)===isPitcher(p)).length>=13){const q=candidates[0];remove(t,q);assignOption(l,q);t.reserve.push(q);}
  remove(t,p);delete p.optionAssignment;if(isMinor(p)){p.contract={...p.contract,status:'prearb',salary:MIN,aav:MIN,cbt:MIN,faYear:l.season+6,endYear:l.season};}t.roster.push(p);
 }else{
  if(!t.roster.includes(p)||!canOption(l,p))return fail('마이너 옵션이 남아 있지 않습니다.');
  const q=t.reserve.filter(q=>!injured(q)&&isPitcher(q)===isPitcher(p)&&recallAllowed(l,q)).sort((a,b)=>b.ovr-a.ovr)[0];if(!q)return fail('대체할 40인 로스터 선수가 없습니다.');
  remove(t,p);assignOption(l,p);t.reserve.push(p);remove(t,q);delete q.optionAssignment;t.roster.push(q);
 }
 reconcile(l,t);log(l,promote?'CALL UP':'OPTION',p.name+' · '+clubCode(t));return {ok:true,reason:'로스터 변경 완료'};
}
// Interactive entry: do not simulate a single postseason game yet.
export function startPostseason(l){
 if(l.market.phase!=='regular'||l.day<l.schedule.length)return fail('정규 시즌을 먼저 완료하세요.');
 resolveWaivers(l,true);ensureDynasty(l);runAllStar(l,simulateGame,random,true);recordAwards(l);
 if(!l.market.draft||l.market.draft.index<l.market.draft.picks.length)autoDraft(l);
 const start=l.schedule.length+1;l.market.postseason=createPostseason(l,'MLB',start);l.market.phase='playoffs';l.market.playoffDay=start;
 if(l.kbo){if(l.kbo.phase==='season')advanceKbo(l.kbo,l.kbo.schedule.length-l.kbo.day);if(l.kbo.phase==='playoffs')startKboPlayoffs(l.kbo,start);}
 return {ok:true,reason:'포스트시즌 개막 · 다음 경기를 준비하세요.'};
}
export function* advancePostseasonSteps(l,n=1,watch=true,interactive=false){
 if(l.market.phase!=='playoffs')return false;
 for(let i=0;i<n&&l.market.phase==='playoffs';i++){
  const p=l.market.postseason,day=l.market.playoffDay??p.day;
  if(p.champion==null)yield* stepPostseasonSteps(l,p,day,watch&&!isKboControl(l),interactive&&!isKboControl(l));
  if(l.kbo?.phase==='playoffs')yield* advanceKboPlayoffDaySteps(l.kbo,day,watch&&isKboControl(l),interactive&&isKboControl(l));
  l.market.playoffDay=day+1;
  if(p.champion!=null&&(!l.kbo||l.kbo.phase==='offseason')){
   refreshKboMLBMarket(l);worldTick(l,true);l.market.phase='postseason';recordManagerSeason(l);
   log(l,'WORLD SERIES',clubCode(l.teams[p.champion])+' 우승');news(l,'CHAMPION',clubCode(l.teams[p.champion])+' 월드시리즈 우승',p.champion);
  }
 }
 return true;
}
export function advancePostseason(l,n=1,watch=true){return advancePostseasonSteps(l,n,watch).next().value;}
// Explicit bulk path for simulation tools and legacy completed-season migration.
export function finishSeason(l){
 if(l.market.phase==='regular'){const r=startPostseason(l);if(!r.ok)return r;}
 if(l.market.phase!=='playoffs')return fail('포스트시즌을 먼저 시작하세요.');
 while(l.market.phase==='playoffs')advancePostseason(l,1,false);
 return {ok:true,reason:'포스트시즌 완료'};
}
function expires(l,t,p,next){
 const c=p.contract;if(c.status==='minor')return;
 if(c.rule5&&c.rule5.season===l.season&&p.serviceThisSeason>=90)delete c.rule5;
 const accrued=Math.min(172,p.serviceThisSeason||0);c.service=Math.min(10000,(c.service||0)+accrued);p.serviceThisSeason=0;
 if(c.extension?.start===next){const e=c.extension;deal(p,e.start,e.years,e.salary,e.option);delete p.contract.extension;return;}
 if(c.status==='guaranteed'){
  const opt=c.options.find(x=>x.year===next);
  if(opt){
   const amount=opt.amount??c.aav;let exercise=opt.type==='Opt-out'?marketSalary(p)<c.aav*1.20:opt.type==='Player option'?marketSalary(p)<amount*1.12:opt.type==='Vesting option'?p.stats.G>=100||p.stats.IPouts>=360:marketSalary(p)>=amount*.85;
   if(opt.type==='Club option'&&typeof c.optionDecision==='boolean')exercise=c.optionDecision;delete c.optionDecision;
   if(opt.type==='Opt-out'){if(!exercise){free(l,t,p,'OPT-OUT');return;}}
   else if(exercise){c.endYear=Math.max(c.endYear,next);c.salary=amount;c.faYear=Math.min(...c.options.filter(x=>x.year>next).map(x=>x.year),Math.max(next+1,c.endYear+1));log(l,'OPTION',p.name+' · '+opt.type);return;}
   else if(c.endYear<next||opt.type==='Player option'||opt.type==='Mutual option'){t.deadMoney+=opt.buyout||0;free(l,t,p,'OPTION DECLINED');return;}
  }
  if(c.endYear<next){free(l,t,p,'FREE AGENCY');return;}c.salary=c.aav||c.salary;c.faYear=Math.min(...c.options.filter(x=>x.year>next).map(x=>x.year),c.endYear+1);return;
 }
 // Source FA date includes service-time projection. Delay when a full year was not accrued.
 if((c.source==='snapshot'&&c.faYear<=next&&(c.serviceKnown===false||accrued>=162||c.service>=6*172))||c.service>=6*172||(c.source!=='snapshot'&&c.faYear<=next&&c.service>=5*172+120)){free(l,t,p,'FREE AGENCY');return;}
 c.faYear=c.source==='snapshot'&&c.faYear>next&&accrued>=162?c.faYear:next+Math.max(1,Math.ceil((6*172-c.service)/172));c.endYear=next;c.status=c.service>=3*172||l.market.superTwo?.includes(p.id)?'arb':'prearb';
 c.salary=c.status==='arb'?round(Math.max(MIN,Math.min(marketSalary(p)*.88, Math.max(c.salary*1.35,marketSalary(p)*(.25+(c.service/172-3)*.17))))):MIN;c.aav=c.cbt=c.salary;if(c.status==='arb')c.arbPending=true;
}
export function enterOffseason(l){
 if(l.market.phase!=='postseason')return fail('포스트시즌을 먼저 완료하세요.');
 finishDevelopment(l);
 delete l.market.qoAmount;l.market.qoAmount=qualifyingAmount(l);const superPool=l.teams.flatMap(t=>allPlayers(t)).filter(p=>p.contract.status!=='guaranteed'&&p.contract.status!=='minor'&&p.serviceThisSeason>=86&&p.contract.service+p.serviceThisSeason>=344&&p.contract.service+p.serviceThisSeason<516).sort((a,b)=>(b.contract.service+b.serviceThisSeason)-(a.contract.service+a.serviceThisSeason));l.market.superTwo=superPool.slice(0,Math.ceil(superPool.length*.22)).map(p=>p.id);l.market.phase='offseason';l.market.offseasonDay=0;setPicks(l,l.season+1);
 l.market.history.push({season:l.season,champion:l.market.postseason.champion,teams:l.teams.map(t=>({id:t.id,W:t.W,L:t.L,RS:t.RS,RA:t.RA})),series:postseasonSummary(l.market.postseason).series});
 for(const p of l.market.freeAgents)if((p.stats?.G||p.stats?.PA||p.stats?.IPouts)&&!(p.career||[]).some(y=>y.year===l.season)){p.career??=[];p.career.push({year:l.season,team:p.formerTeam??null,stats:{...p.stats}});}
 for(const t of l.teams){t.taxYears=taxPayroll(t)>CBT?t.taxYears+1:0;t.retained=(t.retained||[]).filter(x=>x.end>=l.season+1);t.deadMoney=t.retained.reduce((n,x)=>n+x.annual,0);t.tradeCash=Math.max(0,t.budget-payroll(t));t.cashBalance=0;t.intPool=t.intBase;t.intReceived=0;for(const p of allPlayers(t).slice()){p.career??=[];if(p.stats.G||p.stats.PA||p.stats.IPouts)p.career.push({year:l.season,team:t.id,stats:{...p.stats}});expires(l,t,p,l.season+1);}reconcile(l,t);}
 return {ok:true,reason:'오프시즌 개막'};
}
// Every proposal is a persisted ticket, resolved only on a later game day.
export const OFFER_WINDOWS={fa:[2,7],trade:[1,4]};
function ensureOffers(l){const m=l.market;let changed=false;
 if(!Array.isArray(m.offers)){m.offers=[];changed=true;}
 if(!Number.isSafeInteger(m.offerClock)){m.offerClock=0;changed=true;}
 if(!Number.isSafeInteger(m.nextOfferId)){m.nextOfferId=1;changed=true;}
 return changed;
}
const pending=l=>l.market.offers.filter(o=>o.status==='pending');
export const clubOffers=(l,id=l.userTeam)=>(l.market.offers||[]).filter(o=>o.team===id||o.kind==='trade'&&o.trade.other===id).slice().reverse();
export const faOffers=(l,id)=>(l.market.offers||[]).filter(o=>o.kind==='fa'&&o.playerId===id&&o.status==='pending').sort((a,b)=>b.salary*b.years-a.salary*a.years);
export const offerInterest=(p,years,salary,option)=>!Number.isFinite(years)||!Number.isFinite(salary)?0:Math.max(0,Math.min(100,Math.round(contractQuality(p,years,salary,option)*75)));
function offerTime(l){return l.market.phase==='offseason'?l.season+' · OFF '+l.market.offseasonDay:dateAt(l.day,l.season);}
function newOffer(l,kind,team,extra,due){
 const m=l.market,id=m.nextOfferId++,r=random((l.seed^Math.imul(id,2654435761)^m.offerClock)>>>0),[lo,hi]=OFFER_WINDOWS[kind];
 const o={id,kind,team,status:'pending',submitted:m.offerClock,submittedDate:offerTime(l),due:due??m.offerClock+lo+Math.floor(r()*(hi-lo+1)),...extra};m.offers.push(o);return o;
}
function settle(l,o,status,reason){o.status=status;o.reason=reason;o.resolved=l.market.offerClock;o.resolvedDate=offerTime(l);}
function pruneOffers(l){const m=l.market;let userDone=0,cpuDone=0;m.offers=m.offers.slice().reverse().filter(o=>o.status==='pending'||(o.team===l.userTeam||o.kind==='trade'&&o.trade.other===l.userTeam?++userDone<=160:++cpuDone<=100)).reverse();}
export function clubStrategy(l,t){
 const games=t.W+t.L,pct=games?t.W/games:.5,power=t.roster.reduce((sum,p)=>sum+p.ovr,0)/Math.max(t.roster.length,1);
 if(games>=45)return pct>=.54?'contender':pct<=.44?'rebuild':'balanced';
 return power>=80?'contender':power<=73?'rebuild':'balanced';
}
const similar=(p,q)=>isPitcher(p)?isPitcher(q)&&p.pos===q.pos:!isPitcher(q)&&(p.pos===q.pos||fitsPosition(q,p.primaryPos||p.pos));
function cpuInterest(l,t,p){
 if(injured(p))return -10;
 const group=t.roster.filter(q=>!injured(q)&&similar(p,q)).sort((a,b)=>b.ovr-a.ovr),best=group[0]?.ovr||62;
 const base=p.ovr-best+(group.length< (isPitcher(p)?3:1)?6:1),role=clubStrategy(l,t);
 return base+(role==='rebuild'?Math.max(-10,(28-p.age)*1.1)+Math.max(0,p.potential-p.ovr)*.33:role==='contender'?3:1);
}
function strategyValue(l,t,ps){
 const role=clubStrategy(l,t);
 return ps.reduce((v,p)=>{
  const age=p.age||27,control=(p.contract.faYear||l.season+1)-l.season;
  const factor=role==='rebuild'?(age<=25?1.29:age>=29&&control<=2?.74:.94):role==='contender'?(p.ovr>=76?1.26:age<=24&&p.ovr<68?.80:1):1;
  return v+assetValue(p,l)*factor;
 },0);
}
function cpuBid(l,t,p,r){
 if(t.id===l.userTeam&&!isKboControl(l)||faOffers(l,p.id).some(o=>o.team===t.id)||pending(l).filter(o=>o.kind==='fa'&&o.team===t.id).length>=3)return false;
 const d=offerDemand(p),years=Math.min(15,Math.max(1,d.years+(r()<.2?1:0)-(clubStrategy(l,t)==='rebuild'&&p.age>=30?1:0))),salary=Math.max(MIN,round(d.salary*(.94+r()*.21))),option=r()<.12?'Player option':'';
 return submitFAOffer(l,p.id,years,salary,option,t.id,false).ok;
}
function competingBids(l,p,r){
 const teams=l.teams.filter(t=>(isKboControl(l)||t.id!==l.userTeam)&&cpuInterest(l,t,p)>=2).map(t=>({t,score:cpuInterest(l,t,p)+r()*16})).sort((a,b)=>b.score-a.score);
 const target=1+Math.floor(r()*3);let made=0;for(const {t} of teams){if(cpuBid(l,t,p,r)&&++made>=target)break;}
}
export function submitFAOffer(l,id,years,salary,option='',team=l.userTeam,compete=true){
 ensureOffers(l);const v=checkFA(l,id,years,salary,option,team,team!==l.userTeam);if(!v.ok)return v;
 const bids=faOffers(l,id);if(bids.some(o=>o.team===team))return fail('이미 답변을 기다리는 제안이 있습니다.');
 // All bids for this player share one decision date. A late bid from the user gets at least two days.
 let due=bids[0]?.due;if(due!=null&&team===l.userTeam&&due<l.market.offerClock+2){due=l.market.offerClock+2;for(const o of bids)o.due=due;}
 const o=newOffer(l,'fa',team,{playerId:id,playerName:v.p.name,years,salary,option},due);
 if(compete&&team===l.userTeam)competingBids(l,v.p,random((l.seed^Math.imul(o.id,15485863))>>>0));
 pruneOffers(l);return {ok:true,reason:'계약 제안 접수 · 선수의 답변을 기다립니다.',offer:o};
}
export function submitTradeOffer(l,trade,team=l.userTeam){
 ensureOffers(l);const v=evaluateTrade(l,trade,team,false);if(!v.ok)return v;
 if(pending(l).some(o=>o.kind==='trade'&&o.team===team&&o.trade.other===trade.other&&JSON.stringify(o.trade)===JSON.stringify(trade)))return fail('동일한 트레이드 제안이 이미 접수되어 있습니다.');
 const incoming=team!==l.userTeam&&trade.other===l.userTeam;const o=newOffer(l,'trade',team,{incoming,trade:JSON.parse(JSON.stringify(trade)),giveNames:v.x.ps.map(p=>p.name),getNames:v.y.ps.map(p=>p.name)},incoming?l.market.offerClock+7:undefined);pruneOffers(l);
 return {ok:true,reason:'트레이드 제안 접수 · 상대 구단 검토 중',offer:o};
}
export function withdrawOffer(l,id){const o=pending(l).find(o=>o.id===id&&o.team===l.userTeam);if(!o)return fail('철회할 제안이 없습니다.');settle(l,o,'withdrawn','제안을 철회했습니다.');return {ok:true,reason:o.reason};}
export function respondIncoming(l,id,accept){
 const o=pending(l).find(o=>o.id===id&&o.incoming&&o.trade.other===l.userTeam);if(!o)return fail('답변할 제안이 없습니다.');
 if(!accept){settle(l,o,'rejected','구단이 제안을 거절했습니다.');return {ok:true,reason:o.reason};}
 const v=executeTrade(l,o.trade,o.team,false);settle(l,o,v.ok?'accepted':'rejected',v.ok?'트레이드 성사':v.reason);return v;
}
function resolveOffers(l){
 const m=l.market;for(const o of pending(l).filter(o=>o.kind==='trade'&&o.due<=m.offerClock)){
  if(o.incoming){settle(l,o,'rejected','제안 기간 만료');continue;}const v=executeTrade(l,o.trade,o.team,true);settle(l,o,v.ok?'accepted':'rejected',v.ok?'트레이드 성사':v.reason);
 }
 const dueIds=new Set(pending(l).filter(o=>o.kind==='fa'&&o.due<=m.offerClock).map(o=>o.playerId));
 for(const id of dueIds){
  const bids=faOffers(l,id),p=m.freeAgents.find(p=>p.id===id);
  if(!p){for(const o of bids)settle(l,o,'lost','이미 다른 계약이 체결되었습니다.');continue;}
  if(['postseason','playoffs'].includes(m.phase)||m.phase==='regular'&&l.day>=l.schedule.length)continue;
  const ranked=bids.map(o=>({o,score:contractQuality(p,o.years,o.salary,o.option)+(random((l.seed^Math.imul(o.id,73939133))>>>0)()-.5)*.055})).sort((a,b)=>b.score-a.score);
  let winner=null;
  for(const {o} of ranked){if(winner){settle(l,o,'lost',clubCode(l.teams[winner.team])+' 구단의 제안을 선택했습니다.');continue;}
   const v=signFA(l,id,o.years,o.salary,o.option,o.team,o.team!==l.userTeam);settle(l,o,v.ok?'accepted':'rejected',v.ok?'계약 체결 · '+clubCode(l.teams[o.team]):v.reason);if(v.ok)winner=o;
  }
 }
 pruneOffers(l);
}
function cpuMarket(l,r,offseason){
 const teams=l.teams.filter(t=>isKboControl(l)||t.id!==l.userTeam);
 const attempts=offseason?5:2;
 for(let i=0;i<attempts;i++){
  const t=teams[Math.floor(r()*teams.length)];if(!t)continue;
  const candidates=l.market.freeAgents.filter(p=>p.ovr>=65&&cpuInterest(l,t,p)>=2&&affordable(l,t,offerDemand(p).salary-(aiReleaseCandidate(t,p)?.contract.salary||0))&&(count40(t)<40||aiReleaseCandidate(t,p))).sort((a,b)=>cpuInterest(l,t,b)-cpuInterest(l,t,a)||b.ovr-a.ovr).slice(0,12);
  if(candidates.length)cpuBid(l,t,candidates[Math.floor(r()*candidates.length)],r);
 }
}
function fillClub(l,t,force=false){
 for(const pit of [false,true]){
  while(countAt(allPlayers(t),pit)<13){
   if(!force)break;
   let q=t.farm.filter(p=>isPitcher(p)===pit&&!injured(p)).sort((a,b)=>b.ovr-a.ovr)[0];
   if(q){remove(t,q);}else {q=newPlayer(l,pit?'RP':'UTIL',52,62,24);}
   if(count40(t)>=40){const surplus=t.reserve.filter(p=>isPitcher(p)!==pit&&!injured(p)).sort((a,b)=>a.ovr-b.ovr)[0];if(!surplus)throw Error('40인 로스터 구성 실패');free(l,t,surplus,'RELEASE');}
   q.contract={...q.contract,status:'prearb',salary:MIN,aav:MIN,cbt:MIN,endYear:contractYear(l),faYear:contractYear(l)+6};add(t,q);
  }
 }
 reconcile(l,t);
}
function cpuDevelopmentMoves(l,t){
 const levels=[16,14,13,12,11],threshold={16:47,14:54,13:59,12:65};
 for(const p of t.farm.slice().sort((a,b)=>b.ovr-a.ovr||b.potential-a.potential)){
  const a=affiliateFor(t,p),i=levels.indexOf(a?.level);if(i<0||i===4||p.age>28||injured(p)||p.ovr<threshold[a.level])continue;
  const form=formScore(p);if(form.confidence<.25||form.value<=.12)continue;
  const source=allPlayers(t).filter(q=>!t.roster.includes(q)&&affiliateFor(t,q)?.id===a.id&&isPitcher(q)===isPitcher(p)&&!injured(q));
  if(source.length<=(isPitcher(p)?8:11))continue;
  const dest=affiliates(t).filter(x=>x.level===levels[i+1]).sort((x,y)=>allPlayers(t).filter(q=>q.minorTeamId===x.id).length-allPlayers(t).filter(q=>q.minorTeamId===y.id).length)[0];
  if(!dest||allPlayers(t).filter(q=>q.minorTeamId===dest.id&&!t.roster.includes(q)).length>=36)continue;
  p.minorTeamId=dest.id;p.minorLevel=dest.level;a.lineup=(a.lineup||[]).filter(id=>id!==p.id);a.rotation=(a.rotation||[]).filter(id=>id!==p.id);return true;
 }
 return false;
}
function cpuRosterMoves(l,t){
 const pool=[...t.reserve,...(count40(t)<40?t.farm:[])].filter(p=>!injured(p)&&recallAllowed(l,p)).sort((a,b)=>b.ovr-a.ovr);
 for(const p of pool){
  const q=t.roster.filter(q=>similar(p,q)&&canOption(l,q)).sort((a,b)=>a.ovr-b.ovr)[0];
  if(!q||p.ovr-q.ovr<5||p.age<=23&&formScore(p).value<-.45)continue;
  if(moveRoster(l,p.id,true,t.id,q.id).ok)return true;
 }
 return false;
}
function cpuTrades(l,r){
 const clubs=l.teams.filter(t=>isKboControl(l)||t.id!==l.userTeam),sellers=clubs.filter(t=>clubStrategy(l,t)==='rebuild'),buyers=clubs.filter(t=>clubStrategy(l,t)==='contender');
 const busy=new Set(pending(l).filter(o=>o.kind==='trade').flatMap(o=>[...o.trade.give.players,...o.trade.get.players]));
 const eligible=p=>!injured(p)&&!busy.has(p.id)&&!p.contract.noTrade;
 const shuffle=xs=>xs.map(x=>({x,n:r()})).sort((a,b)=>a.n-b.n).map(v=>v.x);
 for(const a of shuffle(sellers).slice(0,6)){
  const vets=a.roster.filter(p=>eligible(p)&&p.age>=28&&p.ovr>=72&&(p.contract.faYear||l.season+1)<=l.season+3).sort((x,y)=>y.ovr-x.ovr);
  for(const p of vets.slice(0,5))for(const b of shuffle(buyers).filter(b=>cpuInterest(l,b,p)>=1).slice(0,7)){
   const val=assetValue(p,l),prospects=[...b.reserve,...b.farm].filter(q=>eligible(q)&&q.age<=26&&q.potential>=72&&q.ovr>=55).sort((x,y)=>Math.abs(assetValue(x,l)-val)-Math.abs(assetValue(y,l)-val)).slice(0,15);
   for(const q of prospects){
    const o=emptyTrade();o.other=b.id;o.give.players=[p.id];o.get.players=[q.id];
    const v=assetValue(q,l);
    // A second prospect or cash may bridge a modest valuation gap.
    if(v<val*.72){const q2=prospects.filter(x=>x!==q).sort((x,y)=>Math.abs(v+assetValue(x,l)-val)-Math.abs(v+assetValue(y,l)-val))[0];if(q2&&v+assetValue(q2,l)<=val*1.38)o.get.players.push(q2.id);}
    const want=playerList(b,o.get.players).reduce((sum,x)=>sum+assetValue(x,l),0);
    if(want<val*.92)o.get.cash=Math.min(b.tradeCash,Math.max(0,round((val*.92-want)*1e6)));
    if(count40(b)>=40&&isMinor(q)&&o.get.players.every(id=>isMinor(playerList(b,[id])[0]))){const filler=b.reserve.filter(x=>eligible(x)&&x.age>=26&&x.ovr<=69&&isPitcher(x)===isPitcher(p)).sort((x,y)=>x.ovr-y.ovr)[0];if(filler)o.get.players.push(filler.id);}
    if(evaluateTrade(l,o,a.id,true).ok&&submitTradeOffer(l,o,a.id).ok)return true;
   }
  }
 }
 // Smaller depth trades between clubs with complementary needs.
 for(const a of shuffle(clubs).slice(0,8))for(const b of shuffle(clubs.filter(t=>t!==a)).slice(0,4)){
  const ap=a.reserve.filter(p=>eligible(p)&&p.ovr>=60),bp=b.reserve.filter(p=>eligible(p)&&p.ovr>=60);
  for(const p of shuffle(ap).slice(0,4)){const q=bp.filter(q=>isPitcher(q)!==isPitcher(p)&&Math.abs(assetValue(q,l)-assetValue(p,l))<3&&cpuInterest(l,a,q)>=0&&cpuInterest(l,b,p)>=0).sort((x,y)=>Math.abs(assetValue(x,l)-assetValue(p,l))-Math.abs(assetValue(y,l)-assetValue(p,l)))[0];if(!q)continue;
   const o=emptyTrade();o.other=b.id;o.give.players=[p.id];o.get.players=[q.id];if(evaluateTrade(l,o,a.id,true).ok&&submitTradeOffer(l,o,a.id).ok)return true;
  }
 }
 return false;
}
function cpuIncoming(l,r){
 const t=l.teams[l.userTeam],list=(l.dynasty?.tradeBlock||[]).map(id=>allPlayers(t).find(p=>p.id===id)).filter(p=>p&&!injured(p)&&!p.contract.noTrade);
 if(!list.length||pending(l).filter(o=>o.incoming).length>=3)return false;
 const busy=new Set(pending(l).filter(o=>o.kind==='trade').flatMap(o=>[...o.trade.give.players,...o.trade.get.players]));
 for(const p of list.filter(p=>!busy.has(p.id))){
  const clubs=l.teams.filter(b=>b!==t&&cpuInterest(l,b,p)>=0).map(b=>({b,n:r()})).sort((a,b)=>a.n-b.n).slice(0,12).map(x=>x.b),value=assetValue(p,l);
  for(const b of clubs){const candidates=allPlayers(b).filter(q=>!injured(q)&&!busy.has(q.id)&&!q.contract.noTrade&&assetValue(q,l)>=value*.68&&assetValue(q,l)<=value*1.5).sort((a,b)=>Math.abs(assetValue(a,l)-value)-Math.abs(assetValue(b,l)-value)).slice(0,10);
   for(const q of candidates){const o=emptyTrade();o.other=t.id;o.give.players=[q.id];o.get.players=[p.id];const delta=round((value-assetValue(q,l))*1e6);if(delta>0)o.give.cash=Math.min(delta,b.tradeCash);else o.get.cash=Math.min(-delta,t.tradeCash);
    if(evaluateTrade(l,o,b.id,false).ok&&submitTradeOffer(l,o,b.id).ok)return true;}}
 }return false;
}
export function marketTick(l,{newBids=true}={}){
 ensureOffers(l);const m=l.market,stamp=l.season+':'+m.phase+':'+(m.phase==='offseason'?m.offseasonDay:l.day);if(m.offerStamp===stamp)return;
 m.offerStamp=stamp;m.offerClock++;resolveWaivers(l);resolveOffers(l);kboMarketTick(l,{newBids});
 const off=m.phase==='offseason',day=off?m.offseasonDay:l.day,r=random((l.rng^Math.imul(m.offerClock,67211))>>>0);
 if(newBids&&(off?day%2===0:m.phase==='regular'&&l.day<l.schedule.length&&day%7===0))cpuMarket(l,r,off);
 if(!newBids)return;
 if(!off&&m.phase==='regular'&&day%7===0){for(const t of l.teams.filter(t=>isKboControl(l)||t.id!==l.userTeam)){if(r()<.40)cpuRosterMoves(l,t);if(day%28===0)cpuDevelopmentMoves(l,t);}}
 if(tradeOpen(l)&&day%7===0){cpuTrades(l,r);if(off||dateAt(l.day,l.season).slice(5)>='07-01')cpuTrades(l,r);if(day%14===0)cpuIncoming(l,r);}
}
export function rule5Candidates(l){if(l.market.phase!=='offseason')return [];return l.teams.filter(t=>t.id!==l.userTeam).flatMap(t=>t.farm.filter(p=>!injured(p)&&p.draftYear&&l.season-p.draftYear+1>=(p.draftAge<=18?5:4)).map(p=>({p,team:t}))).sort((a,b)=>b.p.ovr-a.p.ovr||b.p.potential-a.p.potential);}
export function rule5Pick(l,id){if(l.market.phase!=='offseason'||l.market.offseasonDay<30||l.market.rule5Done===l.season)return fail('오프시즌 30일 이후 Rule 5 지명이 가능합니다.');const t=l.teams[l.userTeam],x=rule5Candidates(l).find(x=>x.p.id===id);if(!x)return fail('지명 가능한 선수가 아닙니다.');if(count40(t)>=40||!affordable(l,t,MIN+100000))return fail('40인 로스터 공간과 예산이 필요합니다.');const {p,team}=x;const demote=t.roster.filter(q=>isPitcher(q)===isPitcher(p)&&canOption(l,q)).sort((a,b)=>a.ovr-b.ovr)[0];if(t.roster.filter(q=>isPitcher(q)===isPitcher(p)).length>=13&&!demote)return fail('26인 로스터에 자리를 마련하세요.');if(demote){remove(t,demote);t.reserve.push(demote);assignOption(l,demote);}remove(team,p);p.contract={...p.contract,status:'prearb',salary:MIN,aav:MIN,cbt:MIN,endYear:l.season+1,faYear:l.season+7,rule5:{original:team.id,season:l.season+1}};t.roster.push(p);t.cashBalance-=100000;team.cashBalance+=100000;l.market.rule5Done=l.season;reconcile(l,t);log(l,'RULE 5',p.name+' → '+clubCode(t));return {ok:true,reason:'Rule 5 지명 완료 · 다음 시즌 활성 로스터 유지'};}
export function advanceMarket(l,days=1,newBids=true){
 if(l.market.phase!=='offseason')return fail('오프시즌에만 시장을 진행할 수 있습니다.');
 for(let i=0;i<days;i++){l.market.offseasonDay++;recoverHealth(l,1,true);marketTick(l,{newBids});}
 return {ok:true,reason:'FA 시장 '+days+'일 진행'};
}
export function nextSeason(l){
 if(l.market.phase!=='offseason')return fail('오프시즌을 먼저 시작하세요.');
 if(!managerCanAdvance(l))return fail('감독 계약을 먼저 확정하세요.');
 resolveWaivers(l,true);advanceMarket(l,7,false);rollKboYear(l);finishDevelopment(l);recoverHealth(l,Math.max(0,145-l.market.offseasonDay),true);
 ensureDynasty(l);retirePlayers(l);
 for(const t of l.teams)fillClub(l,t,true);
 const r=random(l.rng),next=l.season+1;rolloverStaff(l,next);
 for(const t of l.teams){const pct=t.W/(t.W+t.L||1);t.budget=Math.round(Math.max(payroll(t)+8000000,Math.min(t.budget*1.07,Math.max(90000000,t.budget*(.98+(pct-.45)*.12))))/1000000)*1000000;}
 rolloverDevelopment(l);
 for(const t of l.teams){for(const p of allPlayers(t)){delete p.contract.arbPending;p.stats=emptyStats();p.fatigue=0;p.serviceThisSeason=0;}
  t.farm=t.farm.filter(p=>!p.draftYear||next-p.draftYear<7||p.ovr>=65||p.potential>=78);t.W=t.L=t.RS=t.RA=t.streak=0;t.games=[];t.rotationIndex=0;}
 l.market.freeAgents=l.market.freeAgents.filter(p=>p.age<44&&(p.age<37||p.ovr>=62));for(const p of l.market.freeAgents){p.stats=emptyStats();p.fatigue=0;p.serviceThisSeason=0;}
 resetMinorSeason(l);l.season=next;l.day=0;l.schedule=seasonSchedule(r);l.lastGame=null;l.recordingSinceDay=0;l.rng=r.state();l.market.phase='regular';l.market.offseasonDay=0;l.market.postseason=null;delete l.market.playoffDay;l.market.draft=null;onNewUniverseYear(l);beginManagerSeason(l);return {ok:true,reason:next+' 시즌 개막'};
}
// 20-round amateur draft. All CPU picks advance automatically to the user's next turn.
export function startDraft(l){
 if(l.market.phase!=='regular'||dateAt(l.day,l.season).slice(5)<'07-01'||l.market.draft)return fail('7월 정규 시즌 중 드래프트를 시작할 수 있습니다.');
 const r=random(l.rng),order=l.market.order,picks=[];
 for(let round=1;round<=20;round++){for(const owner of (round===1?order:l.market.roundOrder||order)){const lost=(l.market.compensation||[]).some(p=>p.year===l.season&&p.lostBy===owner&&p.forfeits?.includes(round));if(!lost)picks.push({owner,round});}const comp=(l.market.compensation||[]).filter(p=>p.year===l.season&&p.round===round);if(round===1)for(const p of comp)picks.push({owner:p.owner,round:'COMP'});if(round<=2)for(const p of l.market.picks.filter(p=>p.round===(round===1?'A':'B')&&!p.used)){picks.push({owner:p.owner,round:'CB '+p.round});p.used=true;}if(round!==1)for(const p of comp)picks.push({owner:p.owner,round:'COMP'});}
 const pool=Array.from({length:picks.length+20},(_,i)=>{const pos=['SP','RP','C','1B','2B','3B','SS','LF','CF','RF'][Math.floor(r()*10)];const pot=cap(Math.round(60+Math.pow(r(),3)*35),60,95),ovr=cap(Math.round(pot-12-r()*18),40,74);return newPlayer(l,pos,ovr,pot,18+Math.floor(r()*5));}).sort((a,b)=>b.potential-a.potential||b.ovr-a.ovr);
 l.market.draft={picks,pool,index:0,userPicks:[]};l.rng=r.state();cpuDraft(l);return {ok:true,reason:'드래프트 시작'};
}
function draftTake(l,id){const d=l.market.draft,i=d.pool.findIndex(p=>p.id===id);if(i<0||d.index>=d.picks.length)return false;const p=d.pool.splice(i,1)[0],pick=d.picks[d.index++];p.draftYear=l.season;p.draftAge=p.age;l.teams[pick.owner].farm.push(p);if(pick.owner===l.userTeam)d.userPicks.push({id:p.id,name:p.name,round:pick.round});return true;}
function cpuDraft(l){const d=l.market.draft;while(d.index<d.picks.length&&d.picks[d.index].owner!==l.userTeam)draftTake(l,d.pool[0].id);if(d.index===d.picks.length)d.pool=[];}
export function draftPick(l,id){const d=l.market.draft;if(!d||d.picks[d.index]?.owner!==l.userTeam||!draftTake(l,id))return fail('지명할 수 없습니다.');cpuDraft(l);return {ok:true,reason:'지명 완료'};}
export function autoDraft(l){if(!l.market.draft){const v=startDraft(l);if(!v.ok)return v;}const d=l.market.draft;while(d.index<d.picks.length){draftTake(l,d.pool[0].id);cpuDraft(l);}return {ok:true,reason:'20라운드 드래프트 완료'};}
