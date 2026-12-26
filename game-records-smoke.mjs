import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createLeague,simulateGame,random,advanceDay,isPitcher} from './engine.mjs?v=0.11.0';
import {swapPitchers} from './club-management.mjs?v=0.11.0';
import {extraStats,estimatedWAR,upgradeGameRecords,gameRecorder} from './game-records.mjs?v=0.11.0';
const data=JSON.parse(gunzipSync(readFileSync(new URL('./data/mlb-roster-2026.json.gz',import.meta.url))));
const league=createLeague(2027,25,data),home=league.teams[25],away=league.teams[24];
const r=random(777),sum=(xs,k)=>xs.reduce((v,x)=>v+x[k],0);
const fixture={away:24,home:25};
const initial=home.rotation.slice();
swapPitchers(home,initial[0],initial[4]);assert.equal(home.rotationIndex,0);assert.equal(home.rotation[0],initial[4]);
let errors=0,unearned=0,saves=0,holds=0;
for(let i=0;i<30;i++){
 const expected=home.rotation[home.rotationIndex],cursor=home.rotationIndex;
 const g=simulateGame(league,fixture,r,true);
 assert.equal(g.arms[1][0].id,expected);assert.equal(home.rotationIndex,(cursor+1)%5);
 for(let side=0;side<2;side++){
  const b=g.bats[side],p=g.arms[side],op=g.arms[1-side];
  assert(b.length>=9&&b.length<=11);assert.equal(new Set(b.map(x=>x.id)).size,b.length);assert.equal(sum(b,'r'),g.score[side]);assert.equal(sum(b,'h'),g.hits[side]);assert.equal(sum(b,'bb'),g.walks[side]);
  assert.equal(sum(op,'r'),g.score[side]);assert.equal(sum(op,'h'),g.hits[side]);assert.equal(sum(op,'bb'),g.walks[side]);assert.equal(sum(op,'k'),sum(b,'k'));assert(sum(b,'rbi')<=g.score[side]);
  assert(p.every(x=>x.er<=x.r&&x.ip>=0));assert.equal(sum(p,'pitches'),g.playByPlay.filter(x=>x.half===(side?'Top':'Bot')).length);
  assert.equal(p.filter(x=>x.starter).length,1);assert.equal(new Set(p.map(x=>x.id)).size,p.length);
  errors+=g.errors[side];unearned+=sum(p,'r')-sum(p,'er');saves+=p.filter(x=>x.decision.includes('SV')).length;holds+=p.filter(x=>x.decision.includes('H')).length;
 }
 assert.equal(g.decisions.win.teamId,g.score[0]>g.score[1]?g.away:g.home);assert.equal(g.decisions.loss.teamId,g.score[0]>g.score[1]?g.home:g.away);
 assert.equal(g.arms.flat().filter(x=>x.decision.includes('W')).length,1);assert.equal(g.arms.flat().filter(x=>x.decision.includes('L')).length,1);
 if(g.decisions.save)assert.notEqual(g.decisions.save.id,g.decisions.win.id);
}
for(const t of [home,away]){
 const ps=t.roster.filter(isPitcher).map(x=>x.stats);
 assert.equal(sum(ps,'W'),t.W);assert.equal(sum(ps,'L'),t.L);assert.equal(sum(ps,'RA'),t.RA);
 assert(t.roster.every(p=>Number.isFinite(estimatedWAR(p))));
}
assert(errors>0&&unearned>0&&saves>0&&holds>0);
const old=structuredClone(league);old.day=30;delete old.recordingSinceDay;for(const t of old.teams)for(const p of t.roster)for(const k of Object.keys(extraStats()))delete p.stats[k];const previous=JSON.stringify(old.teams.map(x=>[x.rotationIndex,x.rotation,x.games,x.W,x.L,x.RS]));
assert(upgradeGameRecords(old));assert.equal(old.recordingSinceDay,30);assert.equal(JSON.stringify(old.teams.map(x=>[x.rotationIndex,x.rotation,x.games,x.W,x.L,x.RS])),previous);assert(!upgradeGameRecords(old));
assert(old.teams.every(t=>t.roster.every(p=>p.stats.W===0&&p.stats.L===0)));
console.log('Game statistics: 30 real-roster games, score/box/season reconciliation, rotation wrap, decisions, saves, holds, errors, unearned runs, and legacy migration verified.',{errors,unearned,saves,holds});
