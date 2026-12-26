import assert from 'node:assert/strict';
import {createKboLeague,upgradeKboLeague,advanceKbo,completeKboPlayoffs,nextKboSeason,quoteKbo,signKbo,postKbo,acceptKboPosting,quota,saveKbo,loadKbo} from './kbo-franchise.mjs?v=0.11.1';
import {KBO_OFFICIAL_RECORDS,KBO_LOGOS} from './kbo-official.mjs?v=0.11.1';
import {futuresSchedule} from './kbo-futures.mjs?v=0.11.1';
import {postingFeeUSD,worldPostingCandidates} from './world-leagues.mjs?v=0.11.1';
import {createLeague} from './engine.mjs?v=0.11.1';
import {upgradeTransactions,signWorldPosting,count40,payroll} from './transactions.mjs?v=0.11.1';
import {createKboUI} from './kbo-ui.mjs?v=0.11.1';
import {worldView} from './dynasty-ui.mjs?v=0.11.1';
const all=t=>[...t.roster,...t.reserve],club=(l,abbr)=>l.teams.find(t=>t.abbr===abbr),find=(l,abbr,name)=>all(club(l,abbr)).find(p=>p.name===name);
const l=createKboLeague(2510407,7);
assert.equal(KBO_OFFICIAL_RECORDS.length,92);assert.equal(KBO_OFFICIAL_RECORDS.filter(p=>p.photo).length,90);assert.equal(Object.keys(KBO_LOGOS).length,10);
assert.equal(l.teams.reduce((n,t)=>n+quota(t).foreign+quota(t).asia,0),37);
assert.equal(l.freeAgents.filter(p=>p.fa).length,7);
assert.equal(find(l,'SSG','구자욱').years,8);assert.equal(find(l,'SSG','구자욱').contract2027.max,308);assert.equal(find(l,'KIA','홍창기').contract2027.guaranteed,80);assert(find(l,'DOO','박동원'));assert(find(l,'SAM','박시후'));assert(find(l,'LG','박민'));assert(find(l,'KT','김기연'));assert(find(l,'KT','천현재'));
assert.equal(find(l,'NC','김주원').years,10);assert.equal(find(l,'HAN','노시환').years,11);
const known=l.teams.flatMap(all).concat(l.freeAgents).filter(p=>p.kboId);assert.equal(new Set(known.map(p=>p.kboId)).size,known.length);assert(known.length>=85);assert(known.filter(p=>p.photo).length>=80);
const old=structuredClone(l);delete old.dataRevision;delete old.office;delete old.futures;old.day=30;const oldp=all(old.teams[0])[0],pre={salary:oldp.salary,ovr:oldp.ovr,stats:structuredClone(oldp.stats)};upgradeKboLeague(old);assert.deepEqual({salary:oldp.salary,ovr:oldp.ovr,stats:oldp.stats},pre);assert(old.futures.startedRound>0);
const plan=futuresSchedule().flat();for(let t=0;t<12;t++){assert.equal(plan.filter(x=>x.home===t||x.away===t).length,121);assert(Math.abs(plan.filter(x=>x.home===t).length-60.5)===.5);}
const fa=l.freeAgents.find(p=>p.name==='김민혁'),target=l.teams[7],origin=l.teams[fa.fa.from];target.cash=1e5;target.budget=1e5;origin.budget=1e5;
const cash=quoteKbo(l,fa.id,7,{mode:'cash'}),player=quoteKbo(l,fa.id,7,{mode:'player'});assert.equal(cash.fee,fa.fa.oldSalary*3);assert.equal(player.fee,fa.fa.oldSalary*2);assert(player.player);const compId=player.player.id,beforeCash=target.cash,originCash=origin.cash;
signKbo(l,fa.id,7,{mode:'player'});assert.equal(target.cash,beforeCash-player.fee);assert.equal(origin.cash,originCash+player.fee);assert(all(origin).some(p=>p.id===compId));assert(all(target).some(p=>p.id===fa.id));assert(!l.freeAgents.some(p=>p.id===fa.id));
const fa2=l.freeAgents.find(p=>p.name==='박치국');const q2=quoteKbo(l,fa2.id,7,{mode:'cash'});assert.equal(q2.fee,fa2.fa.oldSalary*2);signKbo(l,fa2.id,7,{mode:'cash'});assert(l.office.ledger.some(x=>x.type==='compensation'));
assert.equal(postingFeeUSD(10e6),2e6);assert.equal(postingFeeUSD(40e6),7625000);assert.equal(postingFeeUSD(60e6),10875000);
advanceKbo(l,7);assert(l.futures.round>0);const fPlayer=l.teams[7].reserve.find(p=>p.futuresStats?.G);assert(fPlayer);assert.equal(fPlayer.stats.G,0);
const twin=structuredClone(l);advanceKbo(l,2);advanceKbo(twin,2);assert.deepEqual(l,twin);
advanceKbo(l,999);for(const t of l.futures.teams)assert.equal(t.W+t.L+t.T,121);assert.equal(l.futures.teams.reduce((n,t)=>n+t.RS-t.RA,0),0);
completeKboPlayoffs(l);assert(l.futures.history.length===1);const candidate=all(target).find(p=>p.name==='노시환');candidate.service=8;candidate.ovr=90;
const d=postKbo(l,candidate.id,'MLB');assert(d.offers.length);const cashBefore=target.cash;acceptKboPosting(l,candidate.id,0);assert.equal(target.cash,cashBefore+d.offers[0].feeKrw);assert(l.office.abroad.some(p=>p.id===candidate.id));assert(!all(target).some(p=>p.id===candidate.id));
assert.throws(()=>postKbo(l,all(target).find(p=>p.service>=7).id,'NPB'),/구단별/);nextKboSeason(l);assert.equal(l.futures.round,0);assert.equal(l.futures.history.length,1);assert.equal(l.office.abroad[0].abroad.start,2028);
const mlb=createLeague(733,0);upgradeTransactions(mlb);mlb.options={unlimitedBudget:true};const w=worldPostingCandidates(mlb,'NPB')[0];assert(!signWorldPosting(mlb,'NPB',w.id).ok);mlb.market.phase='offseason';const mt=mlb.teams[0],n=count40(mt),b=mt.cashBalance;assert(signWorldPosting(mlb,'NPB',w.id).ok);assert.equal(count40(mt),n+1);assert.equal(mt.cashBalance,b-w.fee);assert(!signWorldPosting(mlb,'NPB',w.id).ok);assert(worldView(mlb,{world:'NPB',worldTab:'posting'}).includes('계약 완료'));
const store=new Map(),storage={get length(){return store.size;},key:i=>[...store.keys()][i],getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};globalThis.localStorage=storage;saveKbo(l,'test',storage);assert.deepEqual(loadKbo('test',storage),l);
const ui=createKboUI();await ui.action('load:test',()=>{},()=>{},{});for(const tab of ['futures','international','market','roster']){await ui.action('tab:'+tab,()=>{},()=>{},{});assert(ui.render().includes('kb-main'));}
await ui.action('profile:'+all(l.teams[7]).find(p=>p.kboId).id,()=>{},()=>{},{});assert(ui.render().includes('2026 공식 기록'));await ui.action('close-profile',()=>{},()=>{},{});await ui.action('tab:market',()=>{},()=>{},{});await ui.action('offer:'+l.freeAgents[0].id,()=>{},()=>{},{});assert(ui.render().includes('계약 확정'));
const years=Number(process.argv[2]||1),long=createKboLeague(90821,7);for(let i=0;i<years;i++){advanceKbo(long,999);for(const t of long.teams){assert.equal(t.W+t.L+t.T,144);assert.equal(t.roster.length,27);}for(const t of long.futures.teams)assert.equal(t.W+t.L+t.T,121);completeKboPlayoffs(long);nextKboSeason(long);const ids=long.teams.flatMap(all).concat(long.freeAgents,long.office.abroad).map(p=>p.id);assert.equal(new Set(ids).size,ids.length);for(const t of long.teams){assert(all(t).length<=68);assert(t.roster.length===27);assert(quota(t).foreign<=3&&quota(t).asia<=1);assert(all(t).every(p=>Number.isFinite(p.ovr)&&p.ovr<=p.potential));}if((i+1)%5===0)console.log('verified',i+1,'seasons');}
saveKbo(long,'long',storage);assert.deepEqual(loadKbo('long',storage),long);console.log('0.10.0 tests: official records + winter roster, FA cash/player, posting, deterministic Futures, MLB world signing, save migration, UI, '+years+' seasons; save chars: '+store.get('bd27-kbo-save-v1:long').length);
