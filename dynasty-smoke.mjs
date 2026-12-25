import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createLeague,advanceDay,isPitcher} from './engine.mjs?v=0.10.3';
import {allPlayers,upgradeTransactions,marketTick,finishSeason,enterOffseason,nextSeason,count40,payroll,submitTradeOffer,emptyTrade,respondIncoming,evaluateTrade} from './transactions.mjs?v=0.10.3';
import {setFarmSnapshot,upgradeFarm,compactFarmSave,expandFarmSave} from './farm.mjs?v=0.10.3';
import {worldSchedule,WORLD_RULES,worldStandings} from './world-leagues.mjs?v=0.10.3';
import {staffCandidates,hireStaff,setTraining,scoutReport,toggleTradeBlock,careerTotals} from './dynasty.mjs?v=0.10.3';
import {legacyView,operationsView,worldView} from './dynasty-ui.mjs?v=0.10.3';
import {encodeSave,decodeSave} from './save-codec.mjs?v=0.10.3';
const manifest=JSON.parse(fs.readFileSync('data/farm-2026.json'));setFarmSnapshot({...manifest,registry:JSON.parse(fs.readFileSync('data/reserve-photo-ids.json')),teams:manifest.parts.flatMap(p=>JSON.parse(gunzipSync(fs.readFileSync('data/'+p))))});
const major=JSON.parse(gunzipSync(fs.readFileSync('data/mlb-roster-2026.json.gz'))),l=createLeague(Number(process.argv[3]||731723),25,major);l.options={unlimitedBudget:true};upgradeTransactions(l);upgradeFarm(l);
for(const key of ['KBO','NPB']){const plan=worldSchedule(key);assert.equal(plan.length,WORLD_RULES[key].games);const count=Array(WORLD_RULES[key].clubs.length).fill(0),home=count.slice();for(const round of plan){const seen=new Set();for(const [a,b] of round){assert(a!==b&&!seen.has(a)&&!seen.has(b));seen.add(a);seen.add(b);count[a]++;count[b]++;home[a]++;}}assert(count.every(n=>n===WORLD_RULES[key].games));assert(home.every(n=>Math.abs(n-WORLD_RULES[key].games/2)<=.5));}
const t=l.teams[l.userTeam],staff=staffCandidates(l,'Scout')[0];assert(hireStaff(l,'Scout',staff.id,payroll(t)).ok);assert.equal(t.staff.find(x=>x.role==='Scout').id,staff.id);
const prospect=t.farm.find(p=>!isPitcher(p));assert(setTraining(l,prospect.id,'power'));assert.equal(prospect.trainingFocus,'power');assert(scoutReport(l,prospect).low<=scoutReport(l,prospect).high);
assert(toggleTradeBlock(l,t.reserve[0].id));assert(operationsView(l,{ops:'trade'}).includes('등록됨'));assert(operationsView(l,{ops:'staff'}).includes(staff.name));assert(worldView(l,{world:'NPB'}).includes('Giants'));
let incoming;
const other=l.teams.find(a=>a.id!==t.id&&a.reserve.length>0);
for(const a of other.reserve)for(const b of t.reserve){if(incoming)break;const o=emptyTrade();o.other=t.id;o.give.players=[a.id];o.get.players=[b.id];if(!evaluateTrade(l,o,other.id,false).ok)continue;incoming=submitTradeOffer(l,o,other.id).offer;break;}
assert(incoming?.incoming);assert(respondIncoming(l,incoming.id,false).ok);assert.equal(incoming.status,'rejected');
const seasons=Number(process.argv[2]||10);
for(let i=0;i<seasons;i++){
 for(let n=l.day;n<l.schedule.length;n++){assert(advanceDay(l));marketTick(l);}
 assert(l.teams.every(t=>t.W+t.L===162&&t.roster.length===26&&count40(t)<=40));
 const id=l.season;assert.equal(l.dynasty.allStars.filter(a=>a.year===id).length,1);const g=l.dynasty.allStars.at(-1);assert.equal(g.rosters.length,2);assert.equal(g.derby.length,8);
 assert(finishSeason(l).ok);assert(l.dynasty.awards.find(a=>a.year===id).groups.every(g=>g.awards.some(x=>x[0]==='MVP')));assert(l.world.leagues.KBO.teams.every(t=>t.W+t.L+t.T===144));assert(l.world.leagues.NPB.teams.every(t=>t.W+t.L+t.T===143));assert(l.world.leagues.KBO.champion!==null&&l.world.leagues.NPB.champion!==null);
 assert(legacyView(l,{tab:'awards'}).includes('CY YOUNG'));assert(legacyView(l,{tab:'allstar'}).includes('HOME RUN DERBY'));
 const all=l.teams.flatMap(t=>t.roster),avg=all.reduce((s,p)=>s+p.ovr,0)/all.length,elite=all.filter(p=>p.ovr>=90).length;assert(avg<86);assert(elite<155);
 assert(enterOffseason(l).ok);assert(nextSeason(l).ok);assert(l.teams.every(t=>t.roster.length===26&&count40(t)<=40));
 const ids=l.teams.flatMap(allPlayers).map(p=>p.id).concat(l.market.freeAgents.map(p=>p.id));assert.equal(new Set(ids).size,ids.length);
 assert.equal(l.world.leagues.KBO.year,l.season);assert.equal(l.world.leagues.KBO.history.length,i+1);assert.equal(l.market.history.length,i+1);
 const raw=JSON.stringify(compactFarmSave(l)),packed=encodeSave(raw);assert.equal(decodeSave(packed),raw);
 console.log('year',id,'avg',avg.toFixed(1),'90+',elite,'retired',l.dynasty.retired.length,'HOF',l.dynasty.hall.length,'farm',l.teams.reduce((s,t)=>s+t.farm.length,0),'packedMiB',(packed.length*2/1048576).toFixed(2));
 if(i===seasons-1){const restored=expandFarmSave(JSON.parse(raw));assert.deepEqual(restored.dynasty,l.dynasty);assert.deepEqual(restored.world,l.world);}
}
assert(l.dynasty.retired.length>10);
console.log('DYNASTY SMOKE OK',seasons);
