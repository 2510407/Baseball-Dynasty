import assert from 'node:assert/strict';
import {createLeague,advanceDay} from './engine.mjs?v=0.10.4';
import {ensureUniverse} from './universe.mjs?v=0.10.4';
import {upgradeTransactions,startPostseason,advancePostseason,enterOffseason,nextSeason} from './transactions.mjs?v=0.10.4';
import {ensureManagerCareer,searchManagerJobs} from './manager-career.mjs?v=0.10.4';
import {nextPostseasonFixture} from './postseason.mjs?v=0.10.4';
import {postseasonView} from './postseason-ui.mjs?v=0.10.4';
import {createSave,loadSave,saveCareer} from './franchise-saves.mjs?v=0.10.4';
const store=new Map();globalThis.localStorage={get length(){return store.size},key:i=>[...store.keys()][i],getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
let l=createLeague(417,0);upgradeTransactions(l);ensureUniverse(l,{control:{league:'KBO',teamId:7}});ensureManagerCareer(l);
while(advanceDay(l)){}
const regular=()=>[l,l.kbo].map(x=>x.teams.map(t=>[t.W,t.L,t.T??0,t.games.length]));
const statMap=()=>new Map([l,l.kbo].flatMap(x=>[...x.teams.flatMap(t=>[...t.roster,...(t.reserve||[]),...(t.farm||[])]),...(x.market?.freeAgents||x.freeAgents||[])].map(p=>[p.id,JSON.stringify(p.stats)])));
const base=regular();assert(startPostseason(l).ok);const statBase=statMap();const verifyStats=()=>{assert.deepEqual(regular(),base);for(const [id,stats] of statMap())if(statBase.has(id))assert.equal(stats,statBase.get(id),'regular stats changed for '+id);};assert.equal(l.market.phase,'playoffs');assert.equal(l.market.postseason.results.length,0);assert.equal(l.kbo.postseason.results.length,0);
assert(!enterOffseason(l).ok);assert(!searchManagerJobs(l).ok);assert.equal(l.managerCareer.history.length,0);
const mlb=l.market.postseason,kbo=l.kbo.postseason;assert.equal(mlb.series.length,11);assert.equal(kbo.series.length,4);assert.equal(Object.keys(mlb.seeds).length,12);assert.equal(Object.keys(kbo.seeds).length,5);
for(const s of mlb.series.filter(s=>s.round===0)){assert.equal(s.pattern,'wc');assert.equal(s.need,2);assert.equal(nextPostseasonFixture(mlb,s.a).home,s.a);}
const wc=kbo.series[0];assert.equal(wc.adv,1);assert.equal(kbo.seeds[wc.a],4);assert.equal(kbo.seeds[wc.b],5);assert.equal(nextPostseasonFixture(kbo,wc.a).home,wc.a);
let start=l.market.playoffDay;advancePostseason(l,1);assert.equal(l.market.playoffDay,start+1);assert.equal(mlb.results.length,4);assert.equal(kbo.results.length,1);verifyStats();
const markup=postseasonView({root:l,group:'KBO',mark:()=>'',teamName:t=>t.name,date:d=>String(d),busy:false,canOperate:true});assert(markup.includes('post-game:KBO:0'));assert(markup.includes('sim:1'));
const id=createSave(l);let restored=loadSave(id);assert.deepEqual(restored.market.postseason,l.market.postseason);assert.deepEqual(restored.kbo.postseason,l.kbo.postseason);
advancePostseason(l);advancePostseason(restored);assert.deepEqual(restored.market.postseason,l.market.postseason);assert.deepEqual(restored.kbo.postseason,l.kbo.postseason);
l=restored;let count=0;
while(l.market.phase==='playoffs'){assert(!enterOffseason(l).ok);advancePostseason(l);assert(++count<100);}
assert.equal(l.market.phase,'postseason');assert.equal(l.kbo.phase,'offseason');assert.equal(l.managerCareer.history.length,1);
const rules={wc:[0,0,0],kwc:[0,0],five:[0,0,1,1,0],seven:[0,0,1,1,1,0,0]};
for(const p of [l.market.postseason,l.kbo.postseason]){
 assert(p.champion!=null);assert(p.results.every(g=>g.bats?.length===2&&g.pitchers?.length===2||g.pitches?.length===2||g.box?.length>0));
 for(const s of p.series){
  assert(s.winner!=null);if(s.pattern==='kwc'){assert(s.winner===s.a?s.games.some(([a,b])=>a>=b):s.wins[1]===2);assert(s.games.length<=2);}else assert.equal(s.wins[s.winner===s.a?0:1],s.need);
  const games=p.results.filter(g=>g.postseason.seriesId===s.id);assert.equal(games.length,s.games.length);
  games.slice(0,rules[s.pattern].length).forEach((g,i)=>{assert.equal(g.home,rules[s.pattern][i]===0?s.a:s.b);assert.equal(g.postseason.number,i+1);if(i)assert(g.day>games[i-1].day);});
  if(s.fromA||s.fromB){for(const src of [s.fromA,s.fromB].filter(Boolean)){const prev=p.series.find(x=>x.id===src);assert([s.a,s.b].includes(prev.winner));}}
 }
}
verifyStats();saveCareer(id,l);assert.deepEqual(loadSave(id).market.postseason,l.market.postseason);
assert(enterOffseason(l).ok);console.log('POSTSEASON OK: MLB',l.market.postseason.results.length,'games; KBO',l.kbo.postseason.results.length,'games; regular statistics unchanged; day-by-day, save/reload, home patterns, progression and manager review verified.');
