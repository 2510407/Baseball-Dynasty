import assert from 'node:assert/strict';
import {createKboLeague,upgradeKboLeague,saveKbo,loadKbo} from './kbo-franchise.mjs?v=0.11.2';
import {KBO_MAJOR_UPDATES,KBO_FUTURES_HISTORY,KBO_PROFILE_UPDATES} from './kbo-rating-evidence.mjs?v=0.11.2';
import {migrateKboEvidencePlayer} from './kbo-global-ratings.mjs?v=0.11.2';
const all=l=>l.teams.flatMap(t=>[...t.roster,...t.reserve]),pitch=p=>['SP','RP'].includes(p.pos);
const l=createKboLeague(2510407),players=all(l),next=all(createKboLeague(2027));
assert.equal(players.length,521);
assert.equal(Object.keys(KBO_MAJOR_UPDATES).length,73);
assert.equal(Object.keys(KBO_FUTURES_HISTORY).length,276);
assert(Object.keys(KBO_PROFILE_UPDATES).length>=284);
assert.equal(new Set(players.filter(p=>p.kboId).map(p=>p.kboId)).size,players.filter(p=>p.kboId).length);
for(const p of players){
 assert.match(p.birth,/^\d{4}-\d{2}-\d{2}$/);assert.equal(p.age,2027-Number(p.birth.slice(0,4))-(p.birth.slice(5)>'03-30'?1:0),p.name);
 assert.equal(p.ageEstimated,false);assert.equal(p.ageKnown,true);assert(p.potential>=p.ovr);
 if(p.quota==='domestic'){assert(p.kboId);assert(p.ratingEvidence);assert.equal(p.ovr,next.find(x=>x.id===p.id).ovr,p.name);if(p.ratingEvidence.firstTeam)assert(p.ovr>=(pitch(p)?49:48),p.name);}
}
const targets={'오재원':['2007-01-21',20,52,78,167], '한지윤':['2006-04-10',20,50,69,119], '유민':['2003-01-20',24,51,63], '강건우':['2007-07-19',19,49,70]};
for(const [name,[birth,age,ovr,pot,pa]] of Object.entries(targets)){
 const p=players.find(p=>p.name===name);assert.equal(p.birth,birth);assert.equal(p.age,age);assert.equal(p.ovr,ovr);assert.equal(p.potential,pot);assert(p.ratingEvidence.firstTeam);assert(p.ratingEvidence.futures>0);if(pa)assert.equal(p.real2026.PA,pa);
}
function legacy(){const k=structuredClone(l);k.ratingRevision=2;delete k.developmentRevision;k.day=30;for(const p of all(k))delete p.kboDevelopmentRevision;for(const p of all(k))if(targets[p.name]){p.kboCalibration=2;p.age=28;delete p.birth;delete p.birthDate;delete p.birthYear;p.ovr=37;p.potential=53;p.stats.G=4;p.salary=330;}return k;}
const saved=legacy(),metadata=k=>k.teams.map(t=>({roster:t.roster.map(p=>[p.id,p.stats,p.salary,p.years,p.pitchArsenal]),reserve:t.reserve.map(p=>[p.id,p.stats,p.salary,p.years,p.pitchArsenal]),lineup:t.lineup,rotation:t.rotation,W:t.W,RS:t.RS}));
const before=structuredClone(metadata(saved));upgradeKboLeague(saved);assert.equal(saved.ratingRevision,3);assert.deepEqual(metadata(saved),before);
for(const p of all(saved))if(targets[p.name]){assert.equal(p.ovr,targets[p.name][2]);assert.equal(p.age,targets[p.name][1]);}
const snapshot=JSON.stringify(saved);upgradeKboLeague(saved);assert.equal(JSON.stringify(saved),snapshot);
// Season progression is not reset to a 2027 age; preserve development rather than reapply repeatedly.
const later=legacy();later.season=2030;const rookie=all(later).find(p=>p.name==='오재원');rookie.ovr=50;upgradeKboLeague(later);assert.equal(rookie.age,23);assert(rookie.ovr>52);assert(rookie.potential>=rookie.ovr);
const fake={id:999999,fromKboId:99999,name:'가상 선수',originLeague:'KBO',age:23,ovr:57,potential:71,skills:{contact:57}};const copy=structuredClone(fake);assert.equal(migrateKboEvidencePlayer(fake,null,2027),false);assert.deepEqual(fake,copy);
const storage=new Map(),adapter={setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)};saveKbo(saved,'rating-check',adapter);const restored=loadKbo('rating-check',adapter);assert.deepEqual(metadata(restored),before);
console.log('KBO evidence: 521 verified DOBs, 73 major updates, 276 Futures checks, independent seed, save migration, age progression and generated player checks passed');
