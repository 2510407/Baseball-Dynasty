import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createLeague} from './engine.mjs?v=0.10.6';
import {upgradeTransactions,offerDemand,submitFAOffer,submitTradeOffer,withdrawOffer,clubOffers,faOffers,marketTick,advanceMarket,emptyTrade,evaluateTrade,count40,allPlayers,payroll,MIN} from './transactions.mjs?v=0.10.6';
import {createSave,loadSave} from './franchise-saves.mjs?v=0.10.6';
import {marketView,marketAction,newMarketState} from './market-ui.mjs?v=0.10.6.1';
const roster=JSON.parse(gunzipSync(readFileSync('data/mlb-roster-2026.json.gz')));
const l=createLeague(2027,24,roster);l.options={unlimitedBudget:true};upgradeTransactions(l);
assert(!upgradeTransactions(l));const t=l.teams[l.userTeam];
if(count40(t)>=40)t.reserve.pop(); // fixture: one free 40-man slot
const tick=(n=1)=>{for(let i=0;i<n;i++){l.day++;marketTick(l,{newBids:false});}};
const p=l.market.freeAgents.slice().sort((a,b)=>b.ovr-a.ovr)[0],d=offerDemand(p);
const s=newMarketState();s.tab='fa';
assert(marketView(l,s,x=>x.name).includes('mk-fa-card'));
marketAction(l,s,'fa-select',String(p.id));assert(marketView(l,s,x=>x.name).includes('CONTRACT OFFER'));
assert(!marketView(l,s,x=>x.name).includes('mk-tabs'));
const before=payroll(t);
s.salary=Math.round(d.salary*1.8)/1e6;
assert(marketAction(l,s,'sign'));const o=clubOffers(l).find(o=>o.kind==='fa'&&o.playerId===p.id);
assert(o&&o.status==='pending');assert(o.due-o.submitted>=2&&o.due-o.submitted<=7);
assert(l.market.freeAgents.some(q=>q.id===p.id));assert.equal(payroll(t),before);assert(!allPlayers(t).some(q=>q.id===p.id));
assert(faOffers(l,p.id).length>1,'expected AI competitor');
assert(!submitFAOffer(l,p.id,d.years,d.salary).ok);
const cache=new Map();globalThis.localStorage={get length(){return cache.size},key:i=>[...cache.keys()][i],getItem:k=>cache.get(k)??null,setItem:(k,v)=>cache.set(k,v),removeItem:k=>cache.delete(k)};const restored=loadSave(createSave(l));assert.equal(clubOffers(restored)[0].due,o.due);assert(!upgradeTransactions(restored));
tick(o.due-l.market.offerClock-1);assert.equal(o.status,'pending');const clock=l.market.offerClock;marketTick(l,{newBids:false});assert.equal(l.market.offerClock,clock);
tick();assert.equal(o.status,'accepted');assert(allPlayers(t).some(q=>q.id===p.id));assert(!l.market.freeAgents.some(q=>q.id===p.id));assert(!faOffers(l,p.id).length);
assert.equal(l.market.offers.filter(q=>q.kind==='fa'&&q.playerId===p.id&&q.status==='accepted').length,1);
if(count40(t)>=40)t.reserve.pop();
const p2=l.market.freeAgents.slice().sort((a,b)=>b.ovr-a.ovr)[0],d2=offerDemand(p2);
const low=submitFAOffer(l,p2.id,1,MIN);assert(low.ok);assert(faOffers(l,p2.id).length>1);tick(low.offer.due-l.market.offerClock);assert.notEqual(low.offer.status,'accepted');assert(l.market.offers.some(q=>q.playerId===p2.id&&q.team!==t.id&&q.status==='accepted'));
const p3=l.market.freeAgents.find(p=>p.ovr>60),d3=offerDemand(p3),cancel=submitFAOffer(l,p3.id,d3.years,d3.salary,'',t.id,false);assert(cancel.ok);assert(withdrawOffer(l,cancel.offer.id).ok);tick(7);assert.equal(cancel.offer.status,'withdrawn');assert(l.market.freeAgents.some(q=>q.id===p3.id));
let ticket;
for(const r of l.teams.filter(r=>r.id!==t.id)){
 for(const give of t.reserve.slice(0,6))for(const get of r.reserve.slice(0,6)){const v=emptyTrade();v.other=r.id;v.give.players=[give.id];v.get.players=[get.id];if(evaluateTrade(l,v,t.id,true).ok){ticket=v;break;}}
 if(ticket)break;
}
assert(ticket);const trade=submitTradeOffer(l,ticket);assert(trade.ok);assert(trade.offer.due-trade.offer.submitted>=1&&trade.offer.due-trade.offer.submitted<=4);
const received=ticket.get.players[0];assert(!allPlayers(t).some(p=>p.id===received));tick(trade.offer.due-l.market.offerClock);assert.equal(trade.offer.status,'accepted');assert(allPlayers(t).some(p=>p.id===received));
const offerView={...newMarketState(),tab:'offers',offerTab:'done'};assert(marketView(l,offerView,x=>x.name).includes('트레이드 성사'));
const old=JSON.parse(JSON.stringify(l));delete old.market.offers;delete old.market.offerClock;delete old.market.nextOfferId;assert(upgradeTransactions(old));assert(Array.isArray(old.market.offers));
l.market.phase='offseason';l.market.offseasonDay=6;
const p4=l.market.freeAgents.find(p=>p.ovr>60),d4=offerDemand(p4);if(count40(t)>=40)t.reserve.pop();const off=submitFAOffer(l,p4.id,d4.years,Math.round(d4.salary*1.9),'',t.id,false);assert(off.ok);const remain=off.offer.due-l.market.offerClock;assert(advanceMarket(l,remain,false).ok);assert.equal(off.offer.status,'accepted');
const ids=l.teams.flatMap(allPlayers).map(p=>p.id).concat(l.market.freeAgents.map(p=>p.id));assert.equal(new Set(ids).size,ids.length);assert(l.teams.every(t=>count40(t)<=40));
console.log('PASS: FA grid and negotiation, timed bidding, AI wins and loses, no early transfers, save migration, withdrawal, trade and offseason responses, uniqueness.');
