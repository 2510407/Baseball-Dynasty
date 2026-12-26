import assert from 'node:assert/strict';
import {createLeague,advanceDay} from './engine.mjs?v=0.11.1';
import {ensureUniverse,controlledLeague} from './universe.mjs?v=0.11.1';
import {upgradeTransactions,finishSeason,enterOffseason,nextSeason,marketTick} from './transactions.mjs?v=0.11.1';
import {ensureManagerCareer,managerCanOperate,managerCanAdvance,managerTotals,managerLeaderboard,recordManagerSeason,acceptManagerOffer,resignManager,retireManager,searchManagerJobs} from './manager-career.mjs?v=0.11.1';
import {managerView} from './manager-ui.mjs?v=0.11.1';
const l=createLeague(2510407,0);upgradeTransactions(l);ensureUniverse(l,{control:{league:'KBO',teamId:7}});
assert(ensureManagerCareer(l,{name:'테스트 감독',age:38,nationality:'대한민국',style:'development'}));
const c=l.managerCareer;
assert.equal(c.profile.name,'테스트 감독');assert.equal(c.skills.development,65);assert.equal(Object.keys(c.clubs).length,40);assert(!ensureManagerCareer(l));assert.equal(c.contract.league,'KBO');
while(advanceDay(l)){marketTick(l);}
assert(finishSeason(l).ok);assert.equal(c.history.length,1);assert.equal(c.history[0].W+c.history[0].L+c.history[0].T,144);assert.equal(c.awards.length,2);assert(!recordManagerSeason(l));assert(l.kbo.history.length===1);
console.log('2027',c.status,c.history[0].score,c.reputation,c.offers.map(x=>x.league+':'+x.teamId));
assert(enterOffseason(l).ok);
assert(!c.offers.some(o=>o.league==='MLB'&&o.status==='open'),'KBO first season cannot lead directly to MLB');
const low=structuredClone(l);if(managerCanOperate(low))assert(resignManager(low).ok);
for(let i=0;i<5;i++)assert(searchManagerJobs(low).ok);
assert(!low.managerCareer.offers.some(o=>o.league==='MLB'&&o.status==='open'));
const domestic=low.managerCareer.offers.find(o=>o.league==='KBO'&&o.status==='open');assert(domestic);assert(acceptManagerOffer(low,domestic.id).ok);
assert.equal(low.universe.control.league,'KBO');assert(!searchManagerJobs(low).ok);
// Isolate the international-transfer path with four prior successful full KBO
// seasons added to the genuine simulated 2027 result. The first-season scenario
// above must remain in Korea; the fixture below represents a proven champion.
c.startYear=2023;c.reputation=85;
c.history.unshift(...[2023,2024,2025,2026].map((season,i)=>({season,league:'KBO',teamId:7,W:85,L:57,T:2,target:72,score:88,champion:i<2,playoffs:true,award:i<2,partial:false,parts:c.history[0].parts})));
const weak=l.teams.slice().sort((a,b)=>a.W-b.W)[0];c.clubs['MLB:'+weak.id].targetWins=72;c.clubs['MLB:'+weak.id].vacant=true;

const oldTeam=l.kbo.teams[7],oldIDs=oldTeam.roster.map(x=>x.id);const history=JSON.stringify(l.market.history),khistory=JSON.stringify(l.kbo.history);
if(managerCanOperate(l))assert(resignManager(l).ok);
assert(!managerCanOperate(l));assert(!managerCanAdvance(l));assert(!nextSeason(l).ok);
assert(searchManagerJobs(l).ok);let o=c.offers.find(x=>x.league==='MLB'&&x.status==='open');
assert(o,'qualified KBO veteran may receive a rebuilding MLB offer');assert.equal(o.marketTier,'rebuild');assert(acceptManagerOffer(l,o.id).ok);assert(!acceptManagerOffer(l,o.id).ok);
assert.equal(l.universe.control.league,'MLB');assert.equal(l.userTeam,o.teamId);assert.equal(l.kbo.humanManaged,false);assert.deepEqual(oldTeam.roster.map(x=>x.id),oldIDs);assert.equal(JSON.stringify(l.market.history),history);assert.equal(JSON.stringify(l.kbo.history),khistory);assert(l.teams[o.teamId].staff.some(s=>s.id==='user-manager'));
assert(nextSeason(l).ok);assert.equal(l.season,2028);assert.equal(l.kbo.season,2028);assert.equal(c.profile.age,39);assert.equal(c.history.length,5);assert.equal(c.baseline.league,'MLB');
const mm=JSON.parse(JSON.stringify(l));assert(!ensureManagerCareer(mm));assert.equal(mm.managerCareer.profile.name,'테스트 감독');assert.equal(controlledLeague(mm).userTeam,o.teamId);
// Second evaluation deliberately isolates firing with an extreme season record;
// the first season above ran every fixture in both leagues.
const team=l.teams[l.userTeam];l.day=l.schedule.length;l.market.phase='postseason';l.market.postseason={champion:(team.id+1)%30,series:[]};team.W=5;team.L=157;for(const p of team.roster)p.stats.G=0;
c.trust=20;assert(recordManagerSeason(l));assert.equal(c.status,'seeking');assert.equal(c.history.length,6);assert(!managerCanAdvance(l));assert(!l.teams[l.userTeam].staff.some(s=>s.id==='user-manager'));
let back=c.offers.find(x=>x.league==='KBO'&&x.status==='open');if(!back){const candidate=l.kbo.teams[1];c.clubs['KBO:'+candidate.id].vacant=true;assert(searchManagerJobs(l).ok);back=c.offers.find(x=>x.league==='KBO'&&x.status==='open');}assert(back);assert(acceptManagerOffer(l,back.id).ok);assert.equal(l.universe.control.league,'KBO');assert.equal(l.kbo.userTeam,back.teamId);assert.equal(l.kbo.humanManaged,true);
assert(managerTotals(c).seasons===6);assert(managerLeaderboard(c).some(x=>x.user));for(const tab of ['profile','jobs','history','rank'])assert(managerView(l,tab,()=>'',t=>t.name).includes('테스트 감독'));
assert(retireManager(l).ok);assert(!managerCanAdvance(l));assert(!managerCanOperate(l));assert.equal(c.status,'retired');
console.log('MANAGER CAREER OK — actual 40-team season, evaluation, awards, first-year KBO-only market, qualified KBO → MLB transfer, rollover, save roundtrip, firing, MLB → KBO transfer, retirement, career UI');
