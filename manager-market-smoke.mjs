import assert from 'node:assert/strict';
import {createLeague} from './engine.mjs?v=0.11.4';
import {upgradeTransactions} from './transactions.mjs?v=0.11.4';
import {ensureUniverse} from './universe.mjs?v=0.11.4';
import {ensureManagerCareer,searchManagerJobs,managerMarketProfile,acceptManagerOffer,resignManager,managerContractLocked,recordManagerSeason,beginManagerSeason,MANAGER_MARKET_REVISION} from './manager-career.mjs?v=0.11.4';
import {managerView} from './manager-ui.mjs?v=0.11.4';

const base=createLeague(153,0);upgradeTransactions(base);ensureUniverse(base,{control:{league:'KBO',teamId:7}});ensureManagerCareer(base);
base.market.phase='offseason';base.kbo.phase='offseason';
const c0=base.managerCareer,own=c0.contract.teamId;
for(const [lg,ts] of [['MLB',base.teams],['KBO',base.kbo.teams]]){
 for(const t of ts){
  const a=c0.clubs[lg+':'+t.id],n=lg==='KBO'?144:162;
  const frac=t.id%3===0?.60:t.id%3===1?.50:.40;
  t.W=Math.round(n*frac);t.L=n-t.W;t.T=0;a.targetWins=Math.round(n*frac);a.vacant=!a.user;
 }
}
const complete=(season,opts={})=>({season,league:'KBO',teamId:own,W:85,L:57,T:2,target:72,score:88,parts:{results:90,goals:90,development:70,management:75,finance:80},champion:false,playoffs:true,award:false,partial:false,...opts});
const seven=complete(2027,{W:68,L:73,T:3,score:60,playoffs:false,rank:7});
c0.history=[seven];c0.reputation=31;c0.reviewedYear=2027;
const active=c=>c.offers.filter(o=>o.status==='open'&&o.kind==='hire');
const search=l=>assert(searchManagerJobs(l).ok);
const mlb=l=>active(l.managerCareer).filter(o=>o.league==='MLB');
const kbo=l=>active(l.managerCareer).filter(o=>o.league==='KBO');

const low=structuredClone(base);for(let i=0;i<12;i++)search(low);
assert.equal(mlb(low).length,0);assert(kbo(low).length<=1);assert(kbo(low).every(o=>o.marketTier==='rebuild'));
assert(managerView(low,'jobs',()=>'',t=>t.name).includes('MLB 감독직 지원 자격 미충족'));
const stale={id:999,kind:'hire',status:'open',league:'MLB',teamId:2,start:2028,end:2029,years:2,salary:700000,targetWins:72,marketTier:'rebuild'};
low.managerCareer.offers.push(stale);assert(!acceptManagerOffer(low,999).ok);assert.equal(stale.status,'withdrawn');

const career=[2023,2024,2025,2026,2027].map((y,i)=>complete(y,{champion:i===0||i===2,award:i===0}));
function candidate(rows,rep){const x=structuredClone(base);x.managerCareer.history=structuredClone(rows);x.managerCareer.reputation=rep;x.managerCareer.startYear=2023;return x;}
for(const [label,rows,rep] of [
 ['reputation 79',career,79],['four seasons even with 99 rep',career.slice(1),99],
 ['no championships',career.map(x=>({...x,champion:false,award:true})),99],
 ['partial fifth season',career.map((x,i)=>({...x,partial:i===4})),99],
 ['no recent playoff history',career.map((x,i)=>({...x,champion:i<2,playoffs:i<2})),99],
]){
 const x=candidate(rows,rep);search(x);assert.equal(mlb(x).length,0,label);
}
const elite=candidate(career,80);for(let i=0;i<10;i++)search(elite);
assert(managerMarketProfile(elite.managerCareer,elite.season).directMLB);assert.equal(mlb(elite).length,1);assert.equal(mlb(elite)[0].marketTier,'rebuild');
const alternate=candidate(career.map((x,i)=>({...x,champion:i===0,award:i===1||i===2})),85);search(alternate);assert.equal(mlb(alternate).length,1);
const noVacancy=candidate(career,95);for(const t of noVacancy.teams)noVacancy.managerCareer.clubs['MLB:'+t.id].vacant=false;search(noVacancy);assert.equal(mlb(noVacancy).length,0);
assert(acceptManagerOffer(elite,mlb(elite)[0].id).ok);assert.equal(elite.universe.control.league,'MLB');assert(managerContractLocked(elite));assert(!searchManagerJobs(elite).ok);assert(!resignManager(elite).ok);
assert(!managerMarketProfile(elite.managerCareer,elite.season).hasMLB,'next-year contract is not past experience');

// A fired novice is never forced into an MLB vacancy just to continue.
const dismissed=structuredClone(base);const dc=dismissed.managerCareer;dc.reputation=9;dc.status='seeking';for(const a of Object.values(dc.clubs)){a.vacant=false;a.user=false;}search(dismissed);
assert.equal(mlb(dismissed).length,0);assert.equal(kbo(dismissed).length,1);assert(kbo(dismissed)[0].recovery);assert.equal(kbo(dismissed)[0].years,1);
// A low-reputation rookie can never get KBO contender offers even if vacancies exist.
const middle=candidate(career.slice(0,2),45);search(middle);assert(kbo(middle).some(o=>o.marketTier==='middle'));assert(kbo(middle).every(o=>o.marketTier!=='contender'));
const proven=candidate(career.slice(0,2),65);search(proven);assert(kbo(proven).some(o=>o.marketTier==='contender'));

// Legacy migration withdraws an unaccepted invalid MLB offer but preserves
// the renewal, score, career, accepted contracts and player state.
const legacy=structuredClone(base);const lc=legacy.managerCareer;delete lc.marketRevision;
lc.offers=[{...stale,status:'open'},{id:1000,league:'KBO',teamId:own,kind:'renew',status:'open',start:2028,end:2029}];
lc.nextOfferId=1001;const before=JSON.stringify({history:lc.history,contract:lc.contract,rep:lc.reputation,control:legacy.universe.control,teams:legacy.kbo.teams});
assert(ensureManagerCareer(legacy));assert.equal(lc.marketRevision,MANAGER_MARKET_REVISION);assert.equal(mlb(legacy).length,0);assert.equal(lc.offers[0].status,'withdrawn');assert.equal(lc.offers[1].status,'open');
assert.equal(JSON.stringify({history:lc.history,contract:lc.contract,rep:lc.reputation,control:legacy.universe.control,teams:legacy.kbo.teams}),before);assert(!ensureManagerCareer(legacy));

// Direct MLB careers retain the existing league career path.
const direct=structuredClone(base);const d=direct.managerCareer;d.contract={...d.contract,league:'MLB',teamId:0,start:2027};d.history=[];d.reputation=42;d.clubs['MLB:0'].user=true;search(direct);assert(mlb(direct).length>0);
assert(mlb(direct).every(o=>o.marketTier==='rebuild'));
d.reputation=90;d.offers=[];d.history=Array.from({length:3},(_,i)=>complete(2024+i,{league:'MLB',W:97,L:65,T:0,teamId:0}));search(direct);assert(mlb(direct).some(o=>o.marketTier==='contender'));
// A losing year cannot earn a positive reputation just through cheap payroll.
const losing=structuredClone(base),lc2=losing.managerCareer;lc2.history=[];lc2.reviewedYear=0;lc2.reputation=31;lc2.baseline.targetWins=75;lc2.baseline.startedDay=0;
const team=losing.kbo.teams[own];team.W=68;team.L=73;team.T=3;losing.kbo.history=[];losing.market.phase='postseason';losing.market.postseason={champion:0,series:[]};
assert(recordManagerSeason(losing));assert(lc2.reputation<=31);assert.equal(mlb(losing).length,0);
// A complete elite career can earn the gate through the actual review
// function; even a multi-title manager cannot skip the five-season minimum.
const dynasty=structuredClone(base),dc2=dynasty.managerCareer;
dc2.history=[];dc2.reviewedYear=0;dc2.reputation=30;dc2.contract.end=2035;dc2.status='employed';dc2.trust=65;
for(let i=0;i<5;i++){
 dynasty.season=dynasty.kbo.season=2027+i;dynasty.day=0;dynasty.market.phase='regular';
 const ownClub=dynasty.kbo.teams[own];ownClub.W=0;ownClub.L=0;ownClub.T=0;
 beginManagerSeason(dynasty);
 // Two championships and three more excellent playoff seasons.
 ownClub.W=94;ownClub.L=48;ownClub.T=2;dc2.baseline.targetWins=72;
 const champion=i<2?own:(own+1)%10;
 dynasty.kbo.history.push({season:dynasty.season,champion,series:[{label:'한국시리즈',a:own,b:(own+1)%10}]});
 dynasty.market.phase='postseason';dynasty.day=dynasty.schedule.length;
 assert(recordManagerSeason(dynasty));
 if(i<4)assert.equal(mlb(dynasty).length,0,'premature MLB offer after '+(i+1)+' seasons');
}
assert(dc2.reputation>=80,'dominant manager should reach reputation gate: '+dc2.reputation);
assert(managerMarketProfile(dc2,dynasty.season).directMLB);
const rebuild=dynasty.teams[2];dc2.clubs['MLB:2'].vacant=true;dc2.clubs['MLB:2'].targetWins=70;search(dynasty);assert.equal(mlb(dynasty).length,1);
console.log('Elite five-season progression',dc2.history.map(x=>x.reputationChange), 'reputation',dc2.reputation);
console.log('MANAGER MARKET OK — 1-year rank-7 KBO, all credential gates, team tiers, repeated searches, emergency rehiring, legacy migration, MLB experience, season reputation');
