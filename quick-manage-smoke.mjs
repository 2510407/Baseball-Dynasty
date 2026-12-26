import assert from 'node:assert/strict';
import {createLeague,advanceDay} from './engine.mjs?v=0.11.2';
import {upgradeTransactions,marketTick,startPostseason,advancePostseason} from './transactions.mjs?v=0.11.2';
import {ensureUniverse,controlledLeague} from './universe.mjs?v=0.11.2';
import {quickFixture,startQuickManage,resumeQuickManage} from './quick-manage.mjs?v=0.11.2';
const auto=s=>{let n=0;while(!s.done){assert(s.step({type:'auto'}));assert(++n<5000);}return s.work;};
const summary=l=>({day:l.day,rng:l.rng,teams:l.teams.map(t=>[t.W,t.L,t.T,t.RS,t.RA,t.rotationIndex,t.roster.map(p=>[p.id,p.stats,p.fatigue])]),last:l.lastGame&&{score:l.lastGame.score,hits:l.lastGame.hits,line:l.lastGame.line,bats:l.lastGame.bats,arms:l.lastGame.arms,decisions:l.lastGame.decisions},kbo:l.kbo&&summary(l.kbo),post:l.market?.postseason?.series,kpost:l.postseason?.series});
const ready=l=>{let f=quickFixture(l);assert(f);while((f.post?l.market.playoffDay:l.day)<f.day){if(f.post)advancePostseason(l);else{advanceDay(l);marketTick(l);}}return f;};
for(const kind of ['MLB','KBO']){
 const l=createLeague(157,0);upgradeTransactions(l);ensureUniverse(l,{control:{league:kind,teamId:0}});ready(l);
 const normal=structuredClone(l),before=summary(l),session=startQuickManage(l);assert.equal(session.state.inning,1);assert.equal(session.state.outs,0);assert.deepEqual(summary(l),before);
 assert(!session.step({type:'pitcher',id:-1}));for(let i=0;i<11;i++)assert(session.step({type:'auto'}));
 const restored=resumeQuickManage(JSON.parse(JSON.stringify(l)));assert.deepEqual(restored.state,session.state);
 const finished=auto(restored);advanceDay(normal);marketTick(normal);
 assert.deepEqual(summary(finished),summary(normal));assert.deepEqual(summary(l),before);assert.equal(finished.quickManage,undefined);
 console.log(kind,'regular: auto = skip, snapshot replay and atomic day passed');
 // Explicit manager actions (a pinch hitter on attack, a pitching change on defense).
 const manual=startQuickManage(finished);let move=false,arm=false,ibb=false;
 for(let i=0;!manual.done&&i<220;i++){
  const s=manual.state,q=s.choices;
  if(!move&&q.bench.length){const p=q.bench[0];assert(manual.step({type:'pinch',id:p.id}));assert.equal(manual.state.batter.id,p.id);move=true;}
  else if(!arm&&q.pitchers.length){const p=q.pitchers[0];assert(manual.step({type:'pitcher',id:p.id}));assert.equal(manual.state.pitcher.id,p.id);arm=true;}
  else if(!ibb&&q.ibb){assert(manual.step({type:'ibb'}));ibb=true;}
  else assert(manual.step({type:'next'}));
 }
 assert(move&&arm&&ibb);
 if(!manual.done)auto(manual);
 assert(controlledLeague(manual.work).lastGame.bats.flat().some(p=>p.subType==='PH'));
 console.log(kind,'manual substitutions and IBB passed');
 // Build a playoff bracket at end of regular season; choose a first-round team.
 const p=createLeague(232,0);upgradeTransactions(p);ensureUniverse(p,{control:{league:kind,teamId:0}});while(advanceDay(p)){}
 assert(startPostseason(p).ok);const post=kind==='KBO'?p.kbo.postseason:p.market.postseason;
 const series=post.series.find(s=>s.round===post.round&&s.a!=null);
 const cl=controlledLeague(p);cl.userTeam=series.a;p.universe.control.teamId=series.a;ready(p);
 const pn=structuredClone(p),ps=startQuickManage(p),pf=auto(ps);advancePostseason(pn);
 assert.deepEqual(summary(pf),summary(pn));assert.equal(controlledLeague(pf).lastGame.postseason.seriesId,series.id);console.log(kind,'postseason: auto = skip and series advanced');
}
