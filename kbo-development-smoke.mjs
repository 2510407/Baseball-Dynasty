import assert from 'node:assert/strict';
import {random,emptyStats} from './engine.mjs?v=0.11.1';
import {createKboLeague,upgradeKboLeague,advanceKbo,completeKboPlayoffs,nextKboSeason,openKboDraft,autoKboDraft,isArm,quota,saveKbo,loadKbo} from './kbo-franchise.mjs?v=0.11.1';
import {draftTalent,developmentBenchmarks,seasonPerformance,developKboPlayer,retentionValue} from './kbo-development.mjs?v=0.11.1';
import {playerProfile} from './player-profile.mjs?v=0.11.1';
const all=l=>l.teams.flatMap(t=>[...t.roster,...t.reserve]);
const mean=ps=>ps.reduce((s,p)=>s+p.ovr,0)/ps.length;
const r=random(72517),classCounts=[0,0,0,0];
for(let i=0;i<10000;i++){
 const {ovr,potential}=draftTalent(r);
 assert(ovr>=34&&ovr<=55&&potential>=55&&potential<=95);
 classCounts[potential<=65?0:potential<=76?1:potential<=86?2:3]++;
}
assert(classCounts[0]>5600&&classCounts[0]<6400);
assert(classCounts[1]>2700&&classCounts[1]<3300);
assert(classCounts[2]>750&&classCounts[2]<1050);
assert(classCounts[3]>60&&classCounts[3]<160);
const base={id:888,quota:'domestic',pos:'CF',age:20,ovr:49,potential:62,skills:{contact:49,power:49},stats:emptyStats(),futuresStats:emptyStats(),kboDevelopmentRevision:1};
const poor={...emptyStats(),PA:400,AB:360,H:65,BB:25,HR:3};
const good={...emptyStats(),PA:400,AB:350,H:120,BB:45,HR:20,D2:24};
const basis=developmentBenchmarks([]);
function evolve(pot,stats,key='stats',age=20){
 let total=0;
 for(let seed=1;seed<=200;seed++){const p=structuredClone({...base,potential:pot,age,[key]:stats});const before=p.ovr;developKboPlayer(p,random(seed),2027,basis);assert.equal(p.skills.contact-before,p.ovr-before);assert(p.potential>=p.ovr);total+=p.ovr-before;}
 return total/200;
}
assert(evolve(87,good)>evolve(62,good)+1);
assert(evolve(80,good)>evolve(80,poor)+.5);
assert(evolve(80,good,'futuresStats')>evolve(80,poor,'futuresStats')+.2);
assert(evolve(80,good,'stats',36)<-1);
assert.equal(seasonPerformance(base,basis).score,0);
assert(retentionValue({...base,potential:87})>retentionValue({...base,age:35,ovr:56,potential:56}));
const seed=Number(process.argv[3]||2027),l=createKboLeague(seed);l.humanManaged=false;
const old=structuredClone(l);delete old.developmentRevision;
for(const p of all(old)){delete p.kboDevelopmentRevision;if(p.age<=24)p.potential=Math.max(p.ovr,60);}
const record=k=>all(k).map(p=>[p.id,p.ovr,p.age,p.skills,p.stats,p.salary,p.years]);
const snapshot=structuredClone(record(old)),rng=old.rng;
upgradeKboLeague(old);assert.deepEqual(record(old),snapshot);assert.equal(old.rng,rng);assert(all(old).some(p=>p.age<=24&&p.potential>=85));
const saved=new Map(),storage={setItem:(k,v)=>saved.set(k,v),getItem:k=>saved.get(k)};
saveKbo(old,'development',storage);assert.deepEqual(loadKbo('development',storage),old);
const years=Number(process.argv[2]||5);let newElite=0,maxNewOvr=0,highestH=0,highestP=0,lowestH=99,lowestP=99;
for(let i=0;i<years;i++){
 const active=l.teams.flatMap(t=>t.roster),h=mean(active.filter(p=>!isArm(p))),p=mean(active.filter(isArm)),bench=mean(l.teams.flatMap(t=>t.roster.filter(p=>!isArm(p)&&!t.lineup.includes(p.id))));
 highestH=Math.max(highestH,h);highestP=Math.max(highestP,p);lowestH=Math.min(lowestH,h);lowestP=Math.min(lowestP,p);
 assert(h>=52&&h<63&&p>=53&&p<63&&bench<61.5,JSON.stringify({year:l.season,h,p,bench}));
 const rookies=all(l).filter(p=>p.draftYear&&p.quota==='domestic');maxNewOvr=Math.max(maxNewOvr,...rookies.map(p=>p.ovr));if(i>=10)newElite=Math.max(newElite,rookies.filter(p=>p.ovr>=75).length);
 const before=new Map(all(l).map(p=>[p.id,{ovr:p.ovr,age:p.age}]));
 advanceKbo(l,999);assert(l.teams.every(t=>t.W+t.L+t.T===144));assert(l.futures.teams.every(t=>t.W+t.L+t.T===121));completeKboPlayoffs(l);openKboDraft(l);autoKboDraft(l);
 const draft=l.draft.pending.map(x=>({id:x.player.id,age:x.player.age,ovr:x.player.ovr,pot:x.player.potential}));
 assert.equal(draft.length,110);nextKboSeason(l);
 const ids=all(l).map(p=>p.id);assert.equal(new Set([...ids,...l.freeAgents.map(p=>p.id)]).size,ids.length+l.freeAgents.length);
 for(const t of l.teams){const q=quota(t);assert(t.roster.length===27&&t.roster.some(p=>p.pos==='C')&&t.roster.length+t.reserve.length<=68&&q.foreign<=3&&q.foreignP<=2&&q.foreignH<=2&&q.asia<=1);}
 assert(draft.every(d=>all(l).some(p=>p.id===d.id&&p.age===d.age&&p.ovr===d.ovr&&p.potential===d.pot)));
 const retained=all(l).filter(p=>before.has(p.id)),history=retained.filter(p=>p.kboDevelopmentHistory?.at(-1)?.year===l.season-1);
 assert(history.length>200);
 assert(retained.some(p=>p.age<=25&&p.ovr>before.get(p.id).ovr));
 assert(retained.some(p=>p.age>=32&&p.ovr<before.get(p.id).ovr));
 for(const p of all(l))assert(p.ovr<=p.potential&&p.potential<=99);
 const profile=playerProfile({p:history[0],team:l.teams[0],logo:'',tab:'development',season:l.season});assert(profile.includes('SEASON HISTORY')&&profile.includes(String(l.season-1)));
 if(i%5===0||i===years-1)console.log(l.season,'H/P/bench OVR',h.toFixed(1),p.toFixed(1),bench.toFixed(1),'new talent max',maxNewOvr,'75+ peak',newElite);
}
if(years>=25){assert(maxNewOvr>=78);assert(newElite>=2);}
console.log('KBO development OK:',years,'seasons, seed',seed,'draft tiers',classCounts,'H',lowestH.toFixed(1)+'–'+highestH.toFixed(1),'P',lowestP.toFixed(1)+'–'+highestP.toFixed(1),'new max',maxNewOvr);
