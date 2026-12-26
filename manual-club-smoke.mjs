import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createLeague,advanceDay,isPitcher} from './engine.mjs?v=0.11.4';
import {upgradeTransactions,emptyTrade,executeTrade,marketTick} from './transactions.mjs?v=0.11.4';
import {createKboLeague,advanceKbo,nextKboSeason,reconcileKboRoster,isArm} from './kbo-franchise.mjs?v=0.11.4';
import {submitKboTrade,respondKboTrade,kboPending} from './kbo-market.mjs?v=0.11.4';
import {swapBatters,swapPitchers,swapDefensivePositions,ensureClubManagement,bullpenRoles} from './club-management.mjs?v=0.11.4';
import {placeInjury,recoverHealth,activateFromIL} from './franchise-life.mjs?v=0.11.4';
const snapshot=t=>structuredClone({lineup:t.lineup,lineupPositions:t.lineupPositions,rotation:t.rotation,bullpen:t.bullpen});
function custom(t){
 const bench=t.roster.find(p=>!isPitcher(p)&&!t.lineup.includes(p.id));assert(bench);
 assert(swapBatters(t,t.lineup[0],bench.id));assert(swapBatters(t,t.lineup[0],t.lineup[5]));assert(swapDefensivePositions(t,t.lineup[1],t.lineup[4]));
 assert(swapPitchers(t,t.rotation[0],t.rotation[4]));assert(swapPitchers(t,t.rotation[2],t.bullpen.at(-1).id));assert(swapPitchers(t,t.bullpen[0].id,t.bullpen[4].id));t.rotationIndex=3;
}
function intact(t,before){
 const active=new Set(t.roster.map(p=>p.id));
 assert.deepEqual(t.lineupPositions,before.lineupPositions);
 for(const key of ['lineup','rotation'])before[key].forEach((id,i)=>{if(active.has(id))assert.equal(t[key][i],id,key+' slot '+i);});
 before.bullpen.forEach(({id,role},i)=>{assert.equal(t.bullpen[i].role,role);if(active.has(id))assert.equal(t.bullpen[i].id,id,'bullpen slot '+i);});
 assert.equal(new Set([...t.rotation,...t.bullpen.map(x=>x.id)]).size,13);
 assert.equal(new Set(t.lineup).size,9);assert(t.lineup.every(id=>active.has(id)));assert(t.rotation.every(id=>active.has(id)));assert(t.bullpen.every(x=>active.has(x.id)));
 assert.deepEqual(t.bullpen.map(x=>x.role),bullpenRoles);
}
const mlb=createLeague(773,0,JSON.parse(gunzipSync(readFileSync('data/mlb-roster-2026.json.gz'))));upgradeTransactions(mlb);mlb.options={unlimitedBudget:true};const m=mlb.teams[0],r=mlb.teams[1];r.budget=1e10;custom(m);
let before=snapshot(m);
const send=m.reserve.find(p=>!p.injury),get=r.reserve.find(p=>isPitcher(p)===isPitcher(send));
const deal=(a,b)=>{const x=emptyTrade();x.other=r.id;x.give.players=[a.id];x.get.players=[b.id];assert(executeTrade(mlb,x,m.id,false).ok);};
deal(send,get);assert.deepEqual(snapshot(m),before);assert.equal(m.rotationIndex,3);
const cp=m.roster.find(p=>p.id===m.bullpen.at(-1).id),arm=r.reserve.find(isPitcher);deal(cp,arm);assert(!m.roster.includes(cp));intact(m,before);assert.equal(m.rotationIndex,3);
before=snapshot(m);const hurt=m.roster.find(p=>p.id===m.rotation[1]);assert(placeInjury(mlb,m,hurt,'test',1));intact(m,before);
before=snapshot(m);recoverHealth(mlb,20,true);assert(m.reserve.includes(hurt)&&hurt.injury&&!hurt.injury.remaining);assert.deepEqual(snapshot(m),before);
assert(activateFromIL(mlb,m,hurt.id).ok);before=snapshot(m);for(let i=0;i<8;i++){advanceDay(mlb);marketTick(mlb);intact(m,before);before=snapshot(m);}
console.log('MLB: manual order, defense, rotation & bullpen persist; trade/IL repair only vacated slot; recovery requires manual activation.');
const k=createKboLeague(552,0,true);k.humanManaged=true;const t=k.teams[0],u=k.teams[1];t.budget=u.budget=1e10;custom(t);before=snapshot(t);
const incoming=(out,inc)=>{const x=emptyTrade();x.other=t.id;x.give.players=[inc.id];x.get.players=[out.id];assert(submitKboTrade(k,x,u.id,true).ok);const o=kboPending(k).find(q=>q.incoming&&q.team===u.id);assert(respondKboTrade(k,o.id,true).ok);};
const reserve=t.reserve.find(p=>p.quota==='domestic'&&p.pos!=='C'),other=u.reserve.find(p=>p.quota==='domestic'&&isArm(p)===isArm(reserve));incoming(reserve,other);assert.deepEqual(snapshot(t),before);assert.equal(t.rotationIndex,3);
const start=t.roster.find(p=>p.id===t.rotation.find(id=>t.roster.find(p=>p.id===id)?.quota==='domestic')),replace=u.reserve.find(p=>p.quota==='domestic'&&isArm(p));incoming(start,replace);intact(t,before);assert.equal(t.rotationIndex,3);
before=snapshot(t);reconcileKboRoster(k,t);assert.deepEqual(snapshot(t),before);advanceKbo(k,8);assert.deepEqual(snapshot(t),before);
for(const p of t.roster){p.age=25;p.years=3;p.ovr=Math.min(p.ovr,51);p.potential=Math.max(p.potential,63);}
const active=t.roster.map(p=>p.id);k.phase='offseason';nextKboSeason(k);assert.deepEqual(snapshot(t),before);assert(active.every(id=>t.roster.some(p=>p.id===id)));assert(!ensureClubManagement(t));
console.log('KBO: reserve trade, active starter trade, regular games, and offseason rollover preserve every surviving manual slot and active player.');
