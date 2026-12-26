import {KBO_DEVELOPMENT_REVISION,draftTalent,upgradeKboDevelopment,developmentBenchmarks,developKboPlayer,retentionValue} from './kbo-development.mjs?v=0.11.4';
import {foreignTerms,registerForeign,settleForeignYear,carryForeign,renewalDemand,contractYear} from './kbo-contracts.mjs?v=0.11.4';
import {createPostseason,stepPostseasonSteps,postseasonSummary} from './postseason.mjs?v=0.11.4';
import {applyGlobalKboRatings,KBO_RATING_REVISION} from './kbo-global-ratings.mjs?v=0.11.4';
import {applyKboPitchProfile,upgradeKboPitchers} from './kbo-pitch-model.mjs?v=0.11.4';
import {upgradeKboCutouts,KBO_PHOTO_REVISION} from './kbo-cutouts.mjs?v=0.11.4';
import {applyKboPortraits} from './kbo-portraits.mjs?v=0.11.4';
import {random,emptyStats,simulateGame,simulateGameSteps,battingAverage,ops,era} from './engine.mjs?v=0.11.4';
import {ensureClubManagement,fieldPositions,fitsPosition,swapBatters,swapPitchers,preserveClubAssignments} from './club-management.mjs?v=0.11.4';
import {WORLD_RULES} from './world-leagues.mjs?v=0.11.4';
import {freeAgentSnapshot} from './contracts-data.mjs?v=0.11.4';
import {KBO_DATA,KNOWN_BIRTH,POSITION_OVERRIDES} from './kbo-data.mjs?v=0.11.4';
import {encodeSave,decodeSave} from './save-codec.mjs?v=0.11.4';
import {officialRecord,applyKboRecord,KBO_OFFICIAL_RECORDS,KBO_LOGOS} from './kbo-ratings.mjs?v=0.11.4';
import {WINTER_DATE,DOMESTIC_DEALS,WINTER_MOVES,UNSIGNED_FA,FOREIGN_DEALS} from './kbo-winter-data.mjs?v=0.11.4';
import {ensureFutures,advanceFutures,archiveFutures,makeFutures,archiveFuturesPlayer} from './kbo-futures.mjs?v=0.11.4';
import {ensureOffice,creditService,prepareFA,compensationQuote,settleFA,canPay,recordOffice,rolloverAbroad,postPlayer,acceptPosting,cancelPosting} from './kbo-office.mjs?v=0.11.4';
export {KBO_LOGOS,compensationQuote,cancelPosting};
export const KBO_RULES=Object.freeze({maxInnings:11,ghostRunner:false,allowTie:true,active:29,gameRoster:27,organization:68,foreign:3,asia:1,minSalary:30,usdToKrw:1400}); // salary unit: million KRW
export const KBO_CLUBS=WORLD_RULES.KBO.clubs.map(([abbr,name,city,color],id)=>({id,abbr,name,city,color}));
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),pick=(a,r)=>a[Math.floor(r()*a.length)],split=s=>s.trim().split(/\s+/).filter(Boolean);
export const isArm=p=>p&&['SP','RP'].includes(p.pos);
const valueSort=(a,b)=>b.ovr-a.ovr||a.id-b.id,all=t=>[...t.roster,...t.reserve];
const salary=(ovr)=>Math.round(Math.max(30,30+Math.pow(Math.max(0,ovr-52),2)*.69)/5)*5;
export const payroll=t=>all(t).reduce((n,p)=>n+p.salary,0);
export const quota=t=>{const f=all(t).filter(p=>p.quota==='foreign');return {foreign:f.length,foreignP:f.filter(isArm).length,foreignH:f.filter(p=>!isArm(p)).length,asia:all(t).filter(p=>p.quota==='asia').length};};
function playerProfile(id,name,pos,age,ovr,potential,quota,r,extra={}){
 const rate=(d=0)=>Math.round(clamp(ovr+d+(r()-.5)*12,25,99)),pitch=['SP','RP'].includes(pos);
 const skills=pitch?{stuff:rate(),command:rate(),movement:rate(),stamina:pos==='SP'?rate(8):Math.round(31+r()*13),velocity:Math.round(87+r()*7)}:{contact:rate(2),power:rate(pos==='1B'||pos==='DH'?5:-2),discipline:rate(),speed:rate(pos==='CF'||pos==='SS'?6:-5),fielding:rate()};
 const actual=Math.round((pitch?skills.stuff+skills.command+skills.movement:skills.contact+skills.power+skills.discipline+skills.speed+skills.fielding)/(pitch?3:5));
 const p={id,name,pos,positions:pos==='IF'?['1B','2B','3B','SS']:pos==='OF'?['LF','CF','RF']:[],age,ageEstimated:true,ovr:actual,potential:Math.round(Math.max(actual,potential)),quota,hand:r()<.25?'L':'R',skills,repertoire:pitch?[0,1,3,...(pos==='SP'?[4]:[])]:[],stats:emptyStats(),fatigue:0,salary:quota==='asia'?200:quota==='foreign'?Math.min(1400,Math.max(450,salary(ovr))):salary(ovr),years:quota==='domestic'?1+Math.floor(r()*3):1,service:Math.max(0,age-22),career:emptyStats(),originLeague:'KBO',...extra};
 if(pitch&&!p.realName)applyKboPitchProfile(p);return p;
}
const byGroup=(g,n,i)=>POSITION_OVERRIDES[n]||g;
export function autoKboRoster(t){
 const list=all(t).sort(valueSort),chosen=[],ids=new Set();
 function add(p){if(p&&!ids.has(p.id)){chosen.push(p);ids.add(p.id);return true;}return false;}
 const bats=list.filter(p=>!isArm(p)),arms=list.filter(isArm);
 const order=fieldPositions.map(pos=>{let p=pos==='C'?bats.find(p=>!ids.has(p.id)&&p.pos==='C'):null;p??=bats.find(p=>!ids.has(p.id)&&fitsPosition(p,pos));if(!p)p=bats.find(p=>!ids.has(p.id));if(!add(p))throw Error('타자 부족');return p.id;});
 const rotation=[];for(const p of [...arms.filter(p=>p.pos==='SP'),...arms.filter(p=>p.pos==='RP')])if(rotation.length<5&&add(p))rotation.push(p.id);
 if(rotation.length<5)throw Error('투수 부족');
 // 27 eligible players: 5 starters, 8 relievers, 9 starters, 5 bench.
 for(const p of arms)if(chosen.filter(isArm).length<13)add(p);
 for(const p of bats)if(chosen.filter(p=>!isArm(p)).length<14)add(p);
 const defensive=new Map(order.map((id,i)=>[id,fieldPositions[i]]));
 t.roster=chosen;t.reserve=list.filter(p=>!ids.has(p.id));t.lineup=order.slice().sort((a,b)=>{const x=chosen.find(p=>p.id===a),y=chosen.find(p=>p.id===b);return y.skills.contact+.5*y.skills.power-x.skills.contact-.5*x.skills.power;});
 t.lineupPositions=t.lineup.map(id=>defensive.get(id));
 t.rotation=rotation;t.rotationIndex=(t.rotationIndex||0)%5;delete t.bullpen;ensureClubManagement(t);
}
// The manual auto-sort button still calls autoKboRoster explicitly. All
// background roster changes use this repair path for the controlled club.
const manualKbo=(l,t)=>t.id===l.userTeam&&l.humanManaged!==false;
export function reconcileKboRoster(l,t){
 if(!manualKbo(l,t))return autoKboRoster(t);
 // Keep existing active players in place, including lower-rated prospects.
 for(const [arm,limit] of [[true,13],[false,14]]){
  const missing=limit-t.roster.filter(p=>isArm(p)===arm).length;
  if(missing<=0)continue;
  const eligible=t.reserve.filter(p=>isArm(p)===arm);
  const activeIds=new Set(t.roster.map(p=>p.id));
  const needsStarter=arm&&(t.rotation||[]).filter(id=>activeIds.has(id)).length<5;
  const needFields=arm?[]:(t.lineupPositions||[]).filter((_,i)=>!activeIds.has(t.lineup?.[i]));
  const priority=p=>arm?Number(needsStarter&&p.pos==='SP'):needFields.some(pos=>fitsPosition(p,pos))?1:0;
  const added=eligible.sort((a,b)=>priority(b)-priority(a)||valueSort(a,b)).slice(0,missing);
  const ids=new Set(added.map(p=>p.id));t.roster.push(...added);t.reserve=t.reserve.filter(p=>!ids.has(p.id));
 }
 preserveClubAssignments(t);
}
export function kboSchedule(){
 const list=Array.from({length:10},(_,i)=>i),rounds=[];
 for(let k=0;k<9;k++){rounds.push(Array.from({length:5},(_,i)=>[list[i],list[9-i]]));list.splice(1,0,list.pop());}
 // four cycles of four-game pairings (two 2-game series at each park per cycle).
 const days=[];let games=0;
 for(let c=0;c<8;c++)for(const pairs of rounds)for(let j=0;j<2;j++){
  days.push(pairs.map(([a,b])=>c%2?{away:b,home:a}:{away:a,home:b}));if(++games%6===0&&games<144)days.push([]);
 }
 return days;
}
export function createKboLeague(seed=Date.now(),userTeam=0,unlimited=false){
 const r=random(seed),teams=KBO_CLUBS.map(c=>{
  const data=KBO_DATA[c.abbr],stars=Object.fromEntries(split(data.stars).map(x=>x.split(':'))),foreign=split(data.F),t={...c,league:'KBO',division:'KBO',roster:[],reserve:[],W:0,L:0,T:0,RS:0,RA:0,streak:0,games:[],rotationIndex:0,budget:0};
  let idx=1;
  for(const g of ['SP','RP','C','IF','OF'])split(data[g]).forEach((name,i)=>{
   const birth=KNOWN_BIRTH[name]||Number(name.match(/\((\d{4})\)/)?.[1])||null,q=foreign.includes(name)?'foreign':'domestic',age=birth?2027-birth:Math.floor(q==='foreign'?28+r()*7:20+r()*14),ovr=Number(stars[name])||(q==='foreign'?78+Math.floor(r()*7):Math.round(53+r()*20+(i<3?4:0))),pos=byGroup(g,name,i);
   const p=playerProfile(100000+c.id*1000+idx++,name,pos,age,ovr,clamp(ovr+Math.max(0,27-age)*1.6+r()*5,ovr,96),q,r,{ageEstimated:!birth,realName:true});applyKboRecord(p,officialRecord(c.abbr,name),{initial:true});t.reserve.push(p);
  });
  const [name,pos]=data.AS.split(':');t.reserve.push(playerProfile(100000+c.id*1000+idx++,name,pos,27,72,78,'asia',r,{realName:true}));
  autoKboRoster(t);t.budget=Math.ceil((payroll(t)+2500)/500)*500;return t;
 });
 const l={schema:'bd27-kbo-1',season:2027,userTeam,seed:seed>>>0,rng:r.state(),day:0,recordVersion:2,recordingSinceDay:0,teams,schedule:kboSchedule(),rules:{...KBO_RULES},unlimited,phase:'season',history:[],news:[],freeAgents:[],nextId:200000,retired:[],lastGame:null};
 applyWinter(l);importMarket(l);applyKboPortraits(l,true);applyGlobalKboRatings(l,{initial:true});upgradeKboDevelopment(l);upgradeKboCutouts(l);upgradeKboPitchers(l);for(const t of l.teams)autoKboRoster(t);ensureOffice(l);ensureFutures(l);return l;
}
// Update the new-career 2027 opening roster only. Existing saves keep their own timelines.
function applyWinter(l){
 const r=random(l.rng),team=abbr=>l.teams.find(t=>t.abbr===abbr),before=new Map(l.teams.map(t=>[t.abbr,all(t)]));
 for(const t of l.teams){t.roster=[];t.reserve=before.get(t.abbr).filter(p=>p.quota==='domestic');}
 function move(from,to,name,pos='OF'){
  const src=team(from),dst=team(to);let p=src.reserve.find(p=>p.name===name);
  if(!p){p=playerProfile(l.nextId++,name,pos,23,57,75,'domestic',r,{realName:true});applyKboRecord(p,officialRecord(from,name),{initial:true});src.reserve.push(p);}
  if(src!==dst){src.reserve=src.reserve.filter(x=>x.id!==p.id);dst.reserve.push(p);}
  return p;
 }
 for(const [from,to,name,years,max,guaranteed,note] of DOMESTIC_DEALS){
  const p=move(from,to,name);p.contract2027={year:2027,years,max,guaranteed:guaranteed??null,currency:'억원',note:note||'FA'};
  p.salary=Math.max(30,Math.round((guaranteed??max)*100/years));p.years=years;p.salaryHistory=[p.reportedSalary2026||p.salary];
  if(note!=='비FA'){p.faCount=1;p.lastFaService=p.service;p.lastFaGrade='B';}
 }
 for(const [from,to,name] of WINTER_MOVES)move(from,to,name);
 for(const [abbr,name,grade,ordinal=1] of UNSIGNED_FA){const t=team(abbr),p=t.reserve.find(p=>p.name===name);if(!p)continue;const oldSalary=p.salary;p.fa={from:t.id,grade,oldSalary,approvedYear:2027};p.faCount=ordinal-1;p.lastFaService=Math.max(0,p.service-4);p.salary=Math.max(30,Math.round(oldSalary*1.15));p.years=0;t.reserve=t.reserve.filter(x=>x.id!==p.id);l.freeAgents.push(p);}
 for(const t of l.teams){
  for(const [name,pos,quota,years,max,englishName,birth] of FOREIGN_DEALS[t.abbr]){
   let p=before.get(t.abbr).find(x=>x.name===name);
   if(!p)p=playerProfile(l.nextId++,name,pos,2027-birth,quota==='asia'?71:79,quota==='asia'?77:85,quota,r,{realName:true});
   const rec=officialRecord(t.abbr,name)||KBO_OFFICIAL_RECORDS.find(x=>x.name===name&&['데이비슨'].includes(name));
   applyKboRecord(p,rec,{initial:true});p.quota=quota;p.englishName=englishName;p.originLeague=quota==='asia'?'아시아 리그':'MLB/해외';p.years=years;p.salary=Math.round(max*14/years);p.contract2027={year:2027,years,max,guaranteed:null,currency:'만 USD',note:'계약 총액 기준 환산'};t.reserve.push(p);
  }
  autoKboRoster(t);t.budget=Math.ceil((payroll(t)+2500)/500)*500;
 }
 l.dataRevision=2;l.rosterData={date:WINTER_DATE,officialRecords:KBO_OFFICIAL_RECORDS.length,description:'2026 공식 기록 일부 + 확인된 2027 겨울 이적 및 계약 스냅샷'};
 ensureOffice(l);l.office.window={year:2027,approved:22,acquired:l.teams.map(t=>['SSG','KIA','DOO','KIW'].includes(t.abbr)?1:0)};l.rng=r.state();
}
export function upgradeKboLeague(l){
 if(l.dataRevision!==2){
  for(const t of l.teams)for(const p of all(t))if(p.realName){const original=p.id>=100000&&p.id<110000?KBO_CLUBS[Math.floor((p.id-100000)/1000)]?.abbr:null;applyKboRecord(p,officialRecord(original||t.abbr,p.name)||officialRecord(t.abbr,p.name));}
  for(const p of l.freeAgents)if(p.realName&&p.id>=100000&&p.id<110000)applyKboRecord(p,officialRecord(KBO_CLUBS[Math.floor((p.id-100000)/1000)]?.abbr,p.name));
  l.dataRevision=2;l.rosterData={date:WINTER_DATE,description:'이전 세이브 · 기존 선수단/계약 유지, 확인 가능한 공식 데이터만 연결'};
 }
 if(!l.photoRevision)applyKboPortraits(l);if(l.ratingRevision!==KBO_RATING_REVISION){const pristine=l.season===2027&&l.day===0;applyGlobalKboRatings(l,{initial:pristine});}ensureOffice(l);upgradeKboDevelopment(l);if(l.photoRevision!==KBO_PHOTO_REVISION)upgradeKboCutouts(l);upgradeKboPitchers(l);ensureFutures(l);return l;
}
export function postKbo(l,id,destination){const d=postPlayer(l,id,destination);news(l,d.name+' '+destination+' 포스팅 · '+d.offers.length+'개 제안');return d;}
export function acceptKboPosting(l,id,index){const p=acceptPosting(l,id,index,t=>reconcileKboRoster(l,t));news(l,p.name+' '+p.abroad.league+' '+p.abroad.club+' 이적');return p;}
function importMarket(l){
 const r=random(l.rng),existing=new Set([...l.teams.flatMap(all),...l.freeAgents].flatMap(p=>[p.name,p.englishName].filter(Boolean)));
 // Reuse the existing game's projected MLB free agents; independent career, not live MLB movement.
 for(const [name,positions,age,war,ask,,origin] of freeAgentSnapshot.filter(x=>x[4]<=1500000&&x[6]!=='KBO'&&x[6]!=='NPB').slice(0,65)){
  if(existing.has(name))continue;
  const ovr=Math.round(clamp(58+(war||0)*3+r()*6,52,76)),pos=positions.split('/')[0];
  l.freeAgents.push(playerProfile(l.nextId++,name,pos,age,ovr,ovr,'foreign',r,{originLeague:'MLB',realName:true,ageEstimated:false,salary:Math.min(1400,Math.round(ask/1000000*1400)),years:1}));existing.add(name);
 }
 for(let i=0;i<12;i++){const name=['사토','나카무라','모리','야마모토','이시카와','왕','린','천','장','리','앤더슨','밀러'][i]+' '+['하루','렌','소타','유키','카이','웨이','하오','쥔','위','밍','루크','잭'][i];if(existing.has(name))continue;const pos=i%3===0?'SP':i%3===1?'RP':'OF';l.freeAgents.push(playerProfile(l.nextId++,name,pos,24+Math.floor(r()*8),53+Math.floor(r()*12),70,'asia',r,{realName:false,originLeague:i<5?'NPB (가상)':'아시아 스카우팅 (가상)',salary:200,years:1}));}
 l.rng=r.state();
}
export function kboStandings(l){return [...l.teams].sort((a,b)=>b.W/(b.W+b.L||1)-a.W/(a.W+a.L||1)||(b.RS-b.RA)-(a.RS-a.RA)||a.id-b.id);}
export function kboDate(l,day=l.day){return new Date(Date.UTC(l.season,2,(l.calendarStart||27)+day)).toISOString().slice(0,10);}
const compact=g=>{const {playByPlay,log,...rest}=g;return rest;};
export function* advanceKboSteps(l,n=1,interactive=false){
 if(l.phase!=='season')return false;
 upgradeKboLeague(l);const r=random(l.rng);
 for(let i=0;i<n&&l.day<l.schedule.length;i++){
  for(const t of l.teams)for(const p of t.roster){p.fatigue=Math.max(0,p.fatigue-25);p.registeredDays=(p.registeredDays||0)+1;}
  for(const f of l.schedule[l.day]){
   const watched=f.away===l.userTeam||f.home===l.userTeam;const g=interactive&&watched&&l.humanManaged===true?yield* simulateGameSteps(l,f,r,true,true):simulateGame(l,f,r,watched&&l.humanManaged===true);if(watched)l.lastGame=l.humanManaged?g:compact(g);
  }
  l.day++;
  advanceFutures(l,Math.floor(l.day/l.schedule.length*121),playerProfile,autoKboRoster);
 }
 l.rng=r.state();
 if(l.day===l.schedule.length)l.phase='playoffs';return true;
}
export function advanceKbo(l,n=1){return advanceKboSteps(l,n).next().value;}
function news(l,s){l.news.unshift({year:l.season,day:l.day,text:s});l.news=l.news.slice(0,100);}
function eligible(t,p){const q=quota(t);if(all(t).length>=KBO_RULES.organization)return '보유 선수 68명 한도';if(p.quota==='asia'&&q.asia>=1)return '아시아쿼터 1명 한도';if(p.quota==='foreign'&&(q.foreign>=3||(isArm(p)?q.foreignP:q.foreignH)>=2))return '외국인 3명 / 투타 각 2명 한도';return '';}
export function quoteKbo(l,id,teamId=l.userTeam,offer={}){
 if(!l.office)upgradeKboLeague(l);const t=l.teams[teamId],p=l.freeAgents.find(p=>p.id===id);
 if(!t||!p)return {error:'선수를 찾을 수 없습니다.'};
 if(p.returnRights!=null&&p.returnRights!==teamId)return {error:'원소속 구단 복귀 우선권'};
 const limit=eligible(t,p);if(limit)return {error:limit};
 if(l.phase==='playoffs')return {error:'포스트시즌 종료 후 협상 가능'};
 if(p.fa&&p.fa.approvedYear!==l.office.window.year&&p.fa.from!==teamId)return {error:'FA 보상 창구 종료 · 다음 오프시즌까지 대기'};
 const years=Number(offer.years??(p.quota==='domestic'?2:1)),annual=Number(offer.annual??Math.min(p.quota==='asia'?280:p.quota==='foreign'?1400:99999,p.salary));
 if(!Number.isInteger(years)||years<1||years>(p.quota==='domestic'?5:1)||!Number.isSafeInteger(annual)||annual<(p.quota==='domestic'?30:1))return {error:'계약 금액 또는 기간이 올바르지 않습니다.'};
 const f=p.quota==='domestic'?null:foreignTerms(l,t,p,{...offer,annual},false);if(f?.error)return f;
 if(!offer.preview&&(f?.total??annual)<Math.min(p.salary,f?.max??99999)*.9)return {error:'선수가 연봉 제안을 거절했습니다.'};
 const q=compensationQuote(l,t,p,offer.mode||'cash');if(q.error)return q;
 if(!canPay(l,t,annual-(q.player?.salary||0),q.fee+(f?f.bonus+f.option+f.fee:0)))return {error:'구단 연봉 예산 또는 보상 현금 부족',...q};
 return {...q,years,annual,foreign:f};
}
export function signKbo(l,id,teamId=l.userTeam,offer={}){
 const q=quoteKbo(l,id,teamId,{...offer,preview:false});if(q.error)throw Error(q.error);const t=l.teams[teamId],p=l.freeAgents.find(p=>p.id===id);
 settleFA(l,t,p,q,club=>reconcileKboRoster(l,club));p.years=q.years;p.salary=q.annual;p.salaryHistory??=[];p.salaryHistory.push(p.salary);p.signedSeason=contractYear(l);delete p.returnRights;
 if(q.foreign)registerForeign(t,p,q.foreign);
 t.reserve.push(p);l.freeAgents=l.freeAgents.filter(x=>x.id!==id);recordOffice(l,t.name+' · '+p.name+' '+q.years+'년 계약','sign');news(l,t.name+' · '+p.name+' 영입');return p;
}
export function quoteKboRenewal(l,id,teamId=l.userTeam,offer={}){
 const t=l.teams[teamId],p=t&&all(t).find(x=>x.id===id);
 if(!p||l.phase!=='offseason'||p.years>1||p.signedSeason===l.season+1)return {error:'오프시즌 계약 만료 예정 선수만 재계약할 수 있습니다.'};
 const years=Number(offer.years??1),annual=Number(offer.annual??renewalDemand(p));
 if(!Number.isInteger(years)||years<1||years>(p.quota==='domestic'?5:1)||!Number.isSafeInteger(annual)||annual<(p.quota==='domestic'?30:1))return {error:'계약 금액 또는 기간 오류'};
 const f=p.quota==='domestic'?null:foreignTerms(l,t,p,{...offer,annual},true);if(f?.error)return f;
 if(!canPay(l,t,annual-p.salary,f?f.bonus+f.option+f.fee:0))return {error:'구단 예산 부족'};
 if(!offer.preview&&(f?.total??annual)<renewalDemand(p)*.9)return {error:'선수가 재계약 조건을 거절했습니다.'};
 return {years,annual,foreign:f};
}
export function renewKbo(l,id,teamId=l.userTeam,offer={}){
 const q=quoteKboRenewal(l,id,teamId,{...offer,preview:false});if(q.error)throw Error(q.error);const t=l.teams[teamId],p=all(t).find(x=>x.id===id);
 p.salary=q.annual;p.years=q.years;p.signedSeason=l.season+1;if(q.foreign)registerForeign(t,p,q.foreign);
 recordOffice(l,t.name+' · '+p.name+' '+q.years+'년 재계약 · '+(p.salary/100).toFixed(2)+'억원','renew');return p;
}
export function releaseKbo(l,id){const t=l.teams[l.userTeam],p=all(t).find(x=>x.id===id);if(!p)throw Error('선수가 없습니다.');const rest=all(t).filter(x=>x.id!==id);if(rest.filter(isArm).length<13||rest.filter(x=>!isArm(x)).length<14||!rest.some(x=>x.pos==='C'))throw Error('필수 선수단 인원이 부족합니다.');t.roster=t.roster.filter(x=>x.id!==id);t.reserve=t.reserve.filter(x=>x.id!==id);delete p.fa;delete p.returnRights;l.freeAgents.push(p);reconcileKboRoster(l,t);recordOffice(l,t.name+' · '+p.name+' 방출','release');news(l,t.name+' · '+p.name+' 방출');}
export function swapKbo(l,a,b){const t=l.teams[l.userTeam],p=all(t).find(x=>x.id===a),q=all(t).find(x=>x.id===b);if(!p||!q||a===b||isArm(p)!==isArm(q))return false;const inA=t.roster.includes(p),inB=t.roster.includes(q);
 if(inA&&inB)return isArm(p)?swapPitchers(t,a,b):swapBatters(t,a,b);
 if(inA===inB)return false;const out=inA?p:q,inc=inA?q:p;if(out.pos==='C'&&inc.pos!=='C'&&t.roster.filter(x=>x.pos==='C').length===1)return false;const at=t.roster.indexOf(out),rt=t.reserve.indexOf(inc);t.roster[at]=inc;t.reserve[rt]=out;t.lineup=t.lineup.map(id=>id===out.id?inc.id:id);t.rotation=t.rotation.map(id=>id===out.id?inc.id:id);for(const x of t.bullpen)if(x.id===out.id)x.id=inc.id;return true;}
export function tradeKbo(l,otherId,send,receive){const t=l.teams[l.userTeam],o=l.teams[otherId];if(!o||o===t)throw Error('상대 구단 선택');const p=all(t).find(x=>x.id===send),q=all(o).find(x=>x.id===receive);if(!p||!q||p.quota!=='domestic'||q.quota!=='domestic')throw Error('국내 선수끼리만 트레이드할 수 있습니다.');
 if(isArm(p)!==isArm(q))throw Error('투수/야수 구분을 맞춰주세요.');if(p.pos==='C'&&q.pos!=='C'&&all(t).filter(x=>x.pos==='C').length===1||q.pos==='C'&&p.pos!=='C'&&all(o).filter(x=>x.pos==='C').length===1)throw Error('포수 필수 인원 부족');const val=p=>p.ovr+(p.potential-p.ovr)*.42-Math.max(0,p.age-30)*.8;if(val(p)+3<val(q))throw Error('상대 구단이 제안을 거절했습니다.');if((!l.unlimited&&payroll(t)-p.salary+q.salary>t.budget)||payroll(o)-q.salary+p.salary>o.budget)throw Error('연봉 예산 초과');for(const [a,src,dst] of [[t,p,q],[o,q,p]]){a.roster=a.roster.filter(x=>x.id!==src.id);a.reserve=a.reserve.filter(x=>x.id!==src.id);a.reserve.push(dst);reconcileKboRoster(l,a);}recordOffice(l,t.name+' ↔ '+o.name+' · '+p.name+' / '+q.name,'trade');news(l,t.name+' ↔ '+o.name+' · '+p.name+' / '+q.name);}
export function startKboPlayoffs(l,startDay=l.schedule.length+1){
 if(l.phase!=='playoffs')return false;upgradeKboLeague(l);
 if(!l.postseason)l.postseason=createPostseason(l,'KBO',startDay);
 return true;
}
export function* advanceKboPlayoffDaySteps(l,day=l.postseason?.day,watch=l.humanManaged===true,interactive=false){
 if(l.phase!=='playoffs')return false;if(!l.postseason)startKboPlayoffs(l);
 const p=l.postseason;if(!(yield* stepPostseasonSteps(l,p,day??p.day,watch,interactive)))return false;
 if(p.champion!=null)finishKboPlayoffs(l);return true;
}
export function advanceKboPlayoffDay(l,day=l.postseason?.day,watch=l.humanManaged===true){return advanceKboPlayoffDaySteps(l,day,watch).next().value;}
export function completeKboPlayoffs(l){
 if(l.phase!=='playoffs')throw Error('정규시즌 종료 후 가능합니다.');startKboPlayoffs(l);
 while(l.phase==='playoffs')advanceKboPlayoffDay(l,l.postseason.day,false);
}
function finishKboPlayoffs(l){
 const {champion,series}=postseasonSummary(l.postseason);
 const players=l.teams.flatMap(all),hitters=players.filter(x=>!isArm(x)&&x.stats.PA>=250),arms=players.filter(x=>isArm(x)&&x.stats.IPouts>=240);
 const bat=hitters.sort((a,b)=>(ops(b)*b.stats.PA)-(ops(a)*a.stats.PA))[0],pitch=arms.sort((a,b)=>(b.stats.IPouts/3*(5-era(b)))-(a.stats.IPouts/3*(5-era(a))))[0];
 l.history.push({season:l.season,champion,series,standings:kboStandings(l).map(t=>[t.id,t.W,t.L,t.T]),mvp:bat?.name||'—',pitcher:pitch?.name||'—'});
 l.phase='offseason';news(l,KBO_CLUBS[champion].name+' 한국시리즈 우승');archiveFutures(l);prepareFA(l,t=>reconcileKboRoster(l,t));
}
const surnames=['김','이','박','최','정','강','조','윤','장','임','한','오','서','신','권','황','안','송','전','홍'];
const given1=['민','준','현','지','태','성','도','유','재','우','하','건','승','영','진','동','시'],given2=['수','훈','호','민','우','혁','빈','진','성','원','현','영','준','찬','율','석'];
function prospect(l,r,year,i,forcedPos=null){const pos=forcedPos||pick(['SP','SP','RP','RP','C','1B','2B','3B','SS','LF','CF','RF'],r),name=pick(surnames,r)+pick(given1,r)+pick(given2,r),{ovr,potential}=draftTalent(r);return playerProfile(l.nextId++,name,pos,18+Math.floor(r()*3),ovr,potential,'domestic',r,{realName:false,ageEstimated:false,service:0,salary:30,years:3,draftYear:year,draftRank:i,kboCalibration:2,kboDevelopmentRevision:KBO_DEVELOPMENT_REVISION});}
// Rights are for the class entering next season. Draft order follows the
// preceding completed season's final ranking (not the unfinished current season).
export function kboDraftRights(l,year=l.season+1){
 l.office.draftRights??=[];if(!l.office.draftRights.some(x=>x.year===year))for(const t of l.teams)for(let round=1;round<=11;round++)l.office.draftRights.push({id:year+'-'+t.id+'-'+round,year,original:t.id,owner:t.id,round,used:false});
 return l.office.draftRights.filter(x=>x.year===year);
}
export function kboTradeRights(l){return kboDraftRights(l,l.draft?l.season+2:l.season+1);}
export function kboDraftOpen(l){return l.phase==='offseason'||l.phase==='playoffs'||l.phase==='season'&&kboDate(l).slice(5)>='09-15';}
export function kboDraftOwner(d){return d.slots?d.slots[d.pick]?.owner:d.order[d.pick%10];}
export function openKboDraft(l){
 if(!kboDraftOpen(l))throw Error('9월 신인 드래프트 기간부터 가능합니다.');if(l.draft)return;
 const prev=l.history.find(x=>x.season===l.season-1);
 let order=prev?.standings?.map(x=>x[0]);if(prev?.champion!=null){const finals=prev.series?.at(-1),runner=finals?(finals.winner===finals.a?finals.b:finals.a):null,top=[prev.champion,...(runner==null?[]:[runner])];order=[...top,...order.filter(id=>!top.includes(id))];}
 if(!order)order=['SAM','KT','KIA','LG','DOO','SSG','LOT','NC','HAN','KIW'].map(abbr=>l.teams.find(t=>t.abbr===abbr).id);
 order=order.reverse();const rights=kboDraftRights(l),slots=[];
 for(let round=1;round<=11;round++)for(const id of order){const x=rights.find(x=>x.original===id&&x.round===round);slots.push({...x});}
 // Repeat cap violations push the second-round right nine overall slots later.
 for(const t of l.teams.filter(t=>t.foreignPickPenaltyYear===l.season+1)){const index=slots.findIndex(x=>x.original===t.id&&x.round===2);if(index>=0)slots.splice(Math.min(slots.length-1,index+9),0,...slots.splice(index,1));}
 const r=random(l.rng);l.draft={order,slots,round:0,pick:0,pool:Array.from({length:135},(_,i)=>prospect(l,r,l.season+1,i)).sort((a,b)=>b.potential+b.ovr*.6-a.potential-a.ovr*.6),picks:[],pending:[],done:false};l.rng=r.state();autoDraftUntilUser(l);
}
function draftOne(l,p){const d=l.draft,id=kboDraftOwner(d),t=l.teams[id],slot=d.slots?.[d.pick],round=slot?.round??Math.floor(d.pick/10)+1;d.pool=d.pool.filter(x=>x.id!==p.id);
 if(d.pending)d.pending.push({team:id,player:p});else if(all(t).length<KBO_RULES.organization)t.reserve.push(p);
 d.picks.push({team:id,name:p.name,pos:p.pos,round,ovr:p.ovr,id:p.id});const right=l.office.draftRights?.find(x=>x.id===slot?.id);if(right)right.used=true;d.pick++;d.round=Math.floor(d.pick/10);if(d.pick>=110)d.done=true;}
function autoDraftUntilUser(l){const d=l.draft;while(!d.done&&kboDraftOwner(d)!==l.userTeam)draftOne(l,d.pool[0]);}
export function pickKboDraft(l,id){const d=l.draft;if(!d||d.done||kboDraftOwner(d)!==l.userTeam)throw Error('지명 순서가 아닙니다.');const p=d.pool.find(p=>p.id===id);if(!p)throw Error('지명 가능한 선수가 아닙니다.');draftOne(l,p);autoDraftUntilUser(l);}
export function autoKboDraft(l){openKboDraft(l);while(!l.draft.done)draftOne(l,l.draft.pool[0]);}
// A new fictional international scouting class keeps foreign quotas viable
// after the 2026 player generation retires. It is not a real-world transfer feed.
function refreshInternational(l,r){
 const first=['Evan','Luis','Mateo','Jayden','Derek','Rafael','Cameron','Nolan','Julian','Andre','Marco','Cole','Miles','Diego','Caleb','Adrian'];
 const last=['Hollis','Montiel','Sutter','Valera','Baxter','Rosales','Vega','Hawthorne','Mercer','Avery','Cortez','Sierra','Hale','Fenn','Duarte','Silva'];
 const af=['사사키','나카무라','히라노','스즈키','마츠다','모리','천','린','왕','장','리','우','이시카와'];
 const al=['하루','렌','소타','유키','카이','료','웨이','하오','쥔','밍','위','젠','타쿠'];
 const seen=new Set([...l.teams.flatMap(all),...l.freeAgents].map(p=>p.name));
 for(const q of ['foreign','asia']){
  const count=q==='foreign'?26:12;
  for(let i=0;i<count;i++){
   let name,tries=0;do{name=q==='foreign'?pick(first,r)+' '+pick(last,r):pick(af,r)+' '+pick(al,r);}while(seen.has(name)&&++tries<80);
   if(seen.has(name))continue;seen.add(name);
   const pos=pick(['SP','SP','RP','1B','CF','RF','3B'],r),ovr=(q==='foreign'?54:48)+Math.floor((r()+r())*.5*17),age=24+Math.floor(r()*8);
   l.freeAgents.push(playerProfile(l.nextId++,name,pos,age,ovr,Math.min(85,ovr+5),q,r,{realName:false,originLeague:q==='asia'?'NPB/아시아 (가상)':'MLB/해외 (가상)',ageEstimated:false,salary:q==='asia'?200:Math.min(1400,460+Math.round((ovr-65)*36))}));
  }
 }
}
function aiKboMarket(l){
 for(const t of l.teams){if(t.id===l.userTeam&&l.humanManaged!==false)continue;
  for(const kind of ['foreign','asia','domestic']){
   const limit=kind==='foreign'?3:1;
   for(let i=0;i<limit;i++){
    if(kind==='foreign'&&quota(t).foreign>=3||kind==='asia'&&quota(t).asia>=1)break;
    const p=l.freeAgents.filter(p=>p.quota===kind&&(kind!=='domestic'||p.ovr>=56)&&!quoteKbo(l,p.id,t.id).error).sort(valueSort)[0];
    if(!p)break;signKbo(l,p.id,t.id);
   }
  }autoKboRoster(t);
 }
}
export function nextKboSeason(l){
 if(l.phase!=='offseason')throw Error('오프시즌에만 가능합니다.');upgradeKboLeague(l);creditService(l);for(const t of l.teams){settleForeignYear(l,t,recordOffice);if(t.id!==l.userTeam||l.humanManaged===false)for(const p of all(t))if(p.quota!=='domestic'&&p.years<=1&&p.signedSeason!==l.season+1&&p.age<37&&p.ovr>=55){try{renewKbo(l,p.id,t.id);}catch{}}}aiKboMarket(l);autoKboDraft(l);const r=random(l.rng),basis=developmentBenchmarks(l.teams.flatMap(all));
 for(const p of l.freeAgents){if(p.mlbSourceId==null||p.universeTransfer){p.age++;developKboPlayer(p,r,l.season,basis);}for(const k of Object.keys(p.stats))if(typeof p.stats[k]==='number')p.career[k]=(p.career[k]||0)+p.stats[k];p.stats=emptyStats();p.fatigue=0;p.registeredDays=0;archiveFuturesPlayer(p);}
 for(const t of l.teams){
  const roster=all(t),protectedActive=new Set(manualKbo(l,t)?t.roster.map(p=>p.id):[]);t.roster=[];t.reserve=[];
  for(const p of roster){
   for(const k of Object.keys(p.stats))if(typeof p.stats[k]==='number')p.career[k]=(p.career[k]||0)+p.stats[k];
   if(p.draftYear!==l.season+1){p.age++;developKboPlayer(p,r,l.season,basis);}
   archiveFuturesPlayer(p);p.stats=emptyStats();p.fatigue=0;p.registeredDays=0;
   if(p.draftYear===l.season+1){p.years=3;t.reserve.push(p);continue;}
   if(p.age>=43||(p.age>=36&&p.ovr<54&&r()<.4)){l.retired.push({id:p.id,name:p.name,age:p.age,year:l.season,career:p.career,futuresCareer:p.futuresCareer||emptyStats(),outsideHistory:p.outsideHistory||[],kboDevelopmentHistory:p.kboDevelopmentHistory});continue;}
   if(p.signedSeason!==l.season+1)p.years--;p.salaryHistory??=[];p.salaryHistory.push(p.salary);p.salaryHistory=p.salaryHistory.slice(-3);
   if(p.years<=0&&p.quota!=='domestic'){p.years=0;l.freeAgents.push(p);recordOffice(l,t.name+' · '+p.name+' 재계약 미체결 / 계약 종료','release');continue;}
   if(p.years<=0){p.years=p.quota==='domestic'?2:1;if(p.quota==='domestic')p.salary=salary(p.ovr+7);}
   if(p.quota!=='domestic')carryForeign(t,p,l.season+1);t.reserve.push(p);
  }
  // Keep balanced viable organizations after retirement/FA, and respect 68 cap.
  for(const [arm,min] of [[true,15],[false,17]])while(t.reserve.filter(p=>isArm(p)===arm).length<min)t.reserve.push(prospect(l,r,l.season+1,0,pick(arm?['SP','RP']:['C','1B','2B','3B','SS','LF','CF','RF'],r)));
  if(!t.reserve.some(p=>p.pos==='C')){t.reserve.push(prospect(l,r,l.season+1,0,'C'));}
  const pending=(l.draft?.pending||[]).filter(x=>x.team===t.id),retainLimit=Math.min(60,KBO_RULES.organization-pending.length);t.reserve.sort((a,b)=>retentionValue(b)-retentionValue(a)||a.id-b.id);while(t.reserve.length>retainLimit){const counts=t.reserve.reduce((a,p)=>(a[isArm(p)?'arm':'bat']++,a.c+=p.pos==='C'?1:0,a),{arm:0,bat:0,c:0});const index=t.reserve.findLastIndex(p=>p.quota==='domestic'&&!protectedActive.has(p.id)&&(isArm(p)?counts.arm>15:counts.bat>17)&&(p.pos!=='C'||counts.c>2));if(index<0)break;l.freeAgents.push(...t.reserve.splice(index,1));}
  for(const x of pending){if(t.reserve.length<KBO_RULES.organization)t.reserve.push(x.player);else{l.freeAgents.push(x.player);recordOffice(l,t.name+' · '+x.player.name+' 지명 후 미계약 (보유 인원 한도)','draft');}}
  if(manualKbo(l,t)){const survivors=new Map(t.reserve.map(p=>[p.id,p]));t.roster=[...protectedActive].map(id=>survivors.get(id)).filter(Boolean);t.reserve=t.reserve.filter(p=>!protectedActive.has(p.id));}
  reconcileKboRoster(l,t);t.W=t.L=t.T=t.RS=t.RA=t.streak=0;t.games=[];t.rotationIndex=0;t.budget=Math.max(t.budget,Math.ceil((payroll(t)+1200)/500)*500);
  // Annual discretionary operating allocation (million KRW, simulation assumption).
  t.cash=Math.min(20000,t.cash+Math.max(500,Math.min(3000,Math.round((t.budget-payroll(t))*.5+500))));
 }
 rolloverAbroad(l);l.freeAgents=l.freeAgents.filter(p=>p.age<42);for(const p of l.freeAgents)if(p.fa&&p.fa.approvedYear<l.season+1){p.lastFaService=p.service;delete p.fa;}refreshInternational(l,r);aiKboMarket(l);l.freeAgents=['domestic','foreign','asia'].flatMap(q=>l.freeAgents.filter(p=>p.quota===q).sort(valueSort).slice(0,q==='domestic'?100:q==='foreign'?60:30));for(const o of l.office.offers||[])if(o.status==='pending'){o.status='rejected';o.reason='시즌 전환으로 제안 만료';o.resolvedDate=l.season+' 오프시즌 종료';}l.season++;l.office.draftRights=(l.office.draftRights||[]).filter(x=>x.year>l.season);l.futures=makeFutures(l);l.phase='season';l.postseason=null;l.day=0;l.lastGame=null;l.draft=null;l.rng=r.state();news(l,l.season+' 시즌 개막');
}
const PREFIX='bd27-kbo-save-v1:';
export function kboSaves(storage=localStorage){const list=[];for(let i=0;i<storage.length;i++){const key=storage.key(i);if(!key?.startsWith(PREFIX))continue;try{const x=JSON.parse(decodeSave(storage.getItem(key)));if(x.schema==='bd27-kbo-1')list.push({key:key.slice(PREFIX.length),team:x.userTeam,season:x.season,day:x.day,phase:x.phase,W:x.teams[x.userTeam].W,L:x.teams[x.userTeam].L,T:x.teams[x.userTeam].T});}catch{}}return list;}
export function saveKbo(l,key,storage=localStorage){upgradeKboLeague(l);storage.setItem(PREFIX+key,encodeSave(JSON.stringify(l)));return key;}
export function loadKbo(key,storage=localStorage){const raw=storage.getItem(PREFIX+key);if(!raw)throw Error('세이브 없음');const l=JSON.parse(decodeSave(raw));if(l.schema!=='bd27-kbo-1'||l.teams?.length!==10||!l.teams[l.userTeam])throw Error('KBO 세이브 형식 오류');return upgradeKboLeague(l);}
export function deleteKbo(key,confirm,storage=localStorage){if(confirm!=='삭제')throw Error('삭제를 입력해 주세요.');storage.removeItem(PREFIX+key);}
export {battingAverage,ops,era};
