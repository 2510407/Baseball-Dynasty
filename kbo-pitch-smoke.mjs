import assert from 'node:assert/strict';
import {createKboLeague,upgradeKboLeague,advanceKbo} from './kbo-franchise.mjs?v=0.10.6';
import {KBO_PITCH_DATA,KBO_PITCH_INPUT} from './kbo-pitch-data.mjs?v=0.10.6';
import {applyKboPitchProfile,kmhToMph,KBO_PITCH_REVISION} from './kbo-pitch-model.mjs?v=0.10.6';
import {pickPitch,pitchTypes} from './pitch-model.mjs?v=0.10.6';
const arms=l=>l.teams.flatMap(t=>[...t.roster,...t.reserve]).filter(p=>['SP','RP'].includes(p.pos));
const l=createKboLeague(2027),ps=arms(l);
assert.equal(Object.values(KBO_PITCH_INPUT).reduce((s,x)=>s+x.rows,0),882837);
assert.equal(Object.keys(KBO_PITCH_DATA).length,498);assert.equal(ps.length,264);
const count=type=>ps.filter(p=>p.pitchSource.type===type).length;
assert.equal(count('kbo-pbp'),248);assert.equal(count('statcast'),1);assert.equal(count('kbo-estimated'),15);
assert.equal(l.pitchRevision,KBO_PITCH_REVISION);assert.equal(kmhToMph(150),93.2);
const get=n=>ps.find(p=>p.name===n);
assert.equal(get('고영표').skills.velocity,84.4);assert.equal(get('류현진').skills.velocity,89.1);assert.equal(get('곽빈').skills.velocity,95.5);assert.equal(get('문동주').skills.velocity,93.8);assert.equal(get('안우진').skills.velocity,95.4);
assert.equal(get('곽빈').pitchSource.pitchCount,2664);
assert.equal(get('고영표').pitchArsenal[0].type,4);
for(const p of ps){
 assert(p.pitchArsenal.length);assert(Math.abs(p.pitchArsenal.reduce((s,x)=>s+x.usage,0)-100)<.7);
 for(const x of p.pitchArsenal){assert(x.mph>=43&&x.mph<=106);assert(pitchTypes[x.type]);}
 assert.equal(pickPitch(p,()=>0).mph,p.pitchArsenal[0].mph);
}
const old=structuredClone(l);delete old.pitchRevision;old.day=37;
const p=arms(old).find(p=>p.name==='류현진');p.skills.velocity=99;p.repertoire=[0,1,3];delete p.pitchArsenal;delete p.pitchSource;p.salary=450;p.stats.G=8;
const {velocity,...beforeSkills}=p.skills;const before={ovr:p.ovr,pot:p.potential,salary:p.salary,stats:structuredClone(p.stats)};
upgradeKboLeague(old);const {velocity:after,...afterSkills}=p.skills;
assert.equal(after,89.1);assert.deepEqual(afterSkills,beforeSkills);assert.deepEqual({ovr:p.ovr,pot:p.potential,salary:p.salary,stats:p.stats},before);assert.equal(old.day,37);
const saved=JSON.stringify(old);upgradeKboLeague(old);assert.equal(JSON.stringify(old),saved);
const generated={id:123456789,name:'가상투수',pos:'RP',hand:'R',age:24,ovr:50,skills:{command:60,movement:60}};
applyKboPitchProfile(generated);const v=generated.skills.velocity;generated.ovr=95;applyKboPitchProfile(generated);assert.equal(generated.skills.velocity,v);assert.equal(generated.pitchSource.type,'kbo-estimated');
l.humanManaged=true;advanceKbo(l,1);assert(l.lastGame?.playByPlay?.length>0);assert(l.lastGame.playByPlay.every(p=>Number.isFinite(p.velocity)&&p.velocity>=43&&p.velocity<=106));
console.log('KBO tracked pitches / usage / save migration / actual in-game pitches OK',ps.length);
