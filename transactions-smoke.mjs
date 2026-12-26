import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createLeague,advanceDay,isPitcher,dateAt} from './engine.mjs?v=0.10.6';
import {upgradeTransactions,allPlayers,count40,payroll,contractInfo,emptyTrade,evaluateTrade,executeTrade,offerDemand,signFA,placeWaiver,resolveWaivers,qualifyingOffer,decideOption,arbitrate,tradeOpen,marketTick,finishSeason,enterOffseason,nextSeason,startDraft,draftPick,autoDraft,rule5Candidates,rule5Pick,moveRoster,advanceMarket} from './transactions.mjs?v=0.10.6';
import {marketView,newMarketState,marketAction} from './market-ui.mjs?v=0.10.6.1';
import {encodeSave,decodeSave} from './save-codec.mjs?v=0.10.6';
import {createSave,loadSave,saveCareer,listSaves} from './franchise-saves.mjs?v=0.10.6';
const roster=JSON.parse(gunzipSync(readFileSync('data/mlb-roster-2026.json.gz')));
const l=createLeague(2027,24,roster);l.options={unlimitedBudget:true};upgradeTransactions(l);assert(!upgradeTransactions(l));
const t=l.teams[l.userTeam],initial=l.teams.flatMap(allPlayers);
assert.equal(initial.length,1191);assert.equal(l.market.freeAgents.length,210);assert.equal(initial.filter(p=>p.mlbId&&p.contract.source==='snapshot').length,780);
assert.equal(initial.find(p=>p.name==='Shohei Ohtani').contract.faYear,2034);
assert.equal(initial.find(p=>p.name==='Aaron Judge').contract.faYear,2032);
assert.equal(initial.find(p=>p.name==='Juan Soto').contract.faYear,2030);
const assertUnique=()=>{const ids=l.teams.flatMap(allPlayers).map(p=>p.id).concat(l.market.freeAgents.map(p=>p.id),l.market.waivers.map(w=>w.p.id));assert.equal(new Set(ids).size,ids.length);assert(l.teams.every(t=>count40(t)<=40));};
assertUnique();
const rival=l.teams.find(x=>x.id!==t.id&&x.reserve.length>0),receive=rival.reserve[0],give=t.reserve[0];
const ticket=emptyTrade();ticket.other=rival.id;ticket.give.players=[give.id];ticket.get.players=[receive.id];ticket.give.cash=50000;
assert(evaluateTrade(l,ticket,t.id,false).ok);assert(executeTrade(l,ticket,t.id,false).ok);assert(allPlayers(t).some(p=>p.id===receive.id));assert(!allPlayers(rival).some(p=>p.id===receive.id));assertUnique();
const fake=emptyTrade();fake.other=rival.id;fake.give.picks=['ordinary-round-1'];fake.get.players=[give.id];assert(!evaluateTrade(l,fake).ok);
const cb=l.market.picks.find(p=>p.owner===t.id),cbo=emptyTrade();cbo.other=rival.id;cbo.give.picks=[cb.id];cbo.get.cash=50000;assert(!evaluateTrade(l,cbo,t.id,false).ok);
cbo.give.players=[receive.id];cbo.get.players=[give.id];cbo.get.cash=0;assert(executeTrade(l,cbo,t.id,false).ok);assert(cb.traded&&cb.owner===rival.id);
const bad=emptyTrade();bad.other=t.id;bad.give.picks=[cb.id];bad.get.players=[give.id];assert(!evaluateTrade(l,bad,rival.id,false).ok);
const releasing=t.reserve.find(p=>p.contract.status!=='minor');assert(placeWaiver(l,releasing.id).ok);assert(!allPlayers(t).some(p=>p.id===releasing.id));resolveWaivers(l,true);
const f=l.market.freeAgents[0],d=offerDemand(f);assert(!signFA(l,f.id,1,0).ok);assert(signFA(l,f.id,d.years,d.salary).ok);assert(allPlayers(t).some(p=>p.id===f.id));assertUnique();
for(const tab of ['trades','fa','contracts','waivers','draft','rule5','offseason','log']){const s=newMarketState();s.tab=tab;assert(marketView(l,s,t=>t.name).includes('mk-screen'));}const s=newMarketState();marketAction(l,s,'contract-select',String(t.roster[0].id));assert(marketView(l,{...s,tab:'contracts'},t=>t.name).includes(t.roster[0].name));
const userPid=t.roster[0].id;const fakeStorage=new Map();globalThis.localStorage={get length(){return fakeStorage.size},key:i=>[...fakeStorage.keys()][i],getItem:k=>fakeStorage.get(k)??null,setItem:(k,v)=>fakeStorage.set(k,v),removeItem:k=>fakeStorage.delete(k)};
const slot=createSave(l);assert.equal(loadSave(slot).day,0);
let season=2027;
for(let n=0;n<3;n++){
 const playing=l.teams[l.userTeam];while(l.day<l.schedule.length){advanceDay(l);marketTick(l);if(l.day===100){assert(!tradeOpen(l)||dateAt(l.day,l.season).slice(5)<='07-31');if(!l.market.draft&&dateAt(l.day,l.season).slice(5)>='07-01'){assert(startDraft(l).ok);assert(draftPick(l,l.market.draft.pool[0].id).ok);assert(autoDraft(l).ok);}}}
 assert(l.teams.every(t=>t.W+t.L===162));assert(!tradeOpen(l));
 assert(finishSeason(l).ok);assert.equal(l.market.postseason.series.length,11);assert(enterOffseason(l).ok);assert(l.market.history.length===n+1);assert(l.market.freeAgents.length>0);
 const arb=allPlayers(playing).find(p=>p.contract.arbPending);if(arb)assert(arbitrate(l,arb.id,arb.contract.salary).ok);
 if(n===0){const q=l.market.freeAgents.find(p=>p.qoEligible&&p.formerTeam===playing.id);if(q&&count40(playing)<40)assert(qualifyingOffer(l,q.id).ok);}
 assert(advanceMarket(l,7).ok);assert(nextSeason(l).ok);season++;assert.equal(l.season,season);assert.equal(l.day,0);assert(l.teams.every(t=>t.roster.length===26&&t.rotation.length===5&&t.lineup.length===9&&t.roster.filter(isPitcher).length===13));assertUnique();assert.equal(dateAt(0,l.season),season+'-03-30');const raw=JSON.stringify(l),packed=encodeSave(raw);assert.equal(decodeSave(packed),raw);assert(packed.length<raw.length*.6);saveCareer(slot,l);assert.equal(loadSave(slot).season,season);assert.equal(listSaves()[0].season,season);console.log('Season',season,'raw/packed',raw.length,packed.length,'FA',l.market.freeAgents.length,'transactions',l.market.log.length);
}
console.log('Verified actual contract matching, multi-assets, CB pick one-time/cash-only restrictions, waivers, FA, draft, postseason, offseason, unique players, compressed save, 3 consecutive seasons.');
