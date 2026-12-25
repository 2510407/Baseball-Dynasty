import assert from 'node:assert/strict';
import {createLeague,advance,standings,isPitcher} from './engine.mjs?v=0.10.4';
const l=createLeague(2027,0);
assert.equal(l.teams.length,30);assert.equal(l.teams.flatMap(t=>t.roster).length,780);
const home=Array(30).fill(0),away=Array(30).fill(0),pairs=Array.from({length:30},()=>Array(30).fill(0));
for(const day of l.schedule){const used=new Set();for(const g of day){assert(!used.has(g.home)&&!used.has(g.away));used.add(g.home);used.add(g.away);home[g.home]++;away[g.away]++;pairs[g.home][g.away]++;pairs[g.away][g.home]++;}}
assert(home.every(n=>n===81));assert(away.every(n=>n===81));assert.equal(l.schedule.flat().length,2430);
for(let a=0;a<30;a++)for(let b=a+1;b<30;b++){const n=pairs[a][b];assert(Math.floor(a/5)===Math.floor(b/5)?n===13:Math.floor(a/15)===Math.floor(b/15)?n===6:n===3||n===4);}
const twin=structuredClone(l);advance(l,2);advance(twin,2);assert.deepEqual(l,twin);
advance(l,l.schedule.length);
assert(l.teams.every(t=>t.W+t.L===162));assert.equal(l.teams.reduce((s,t)=>s+t.W,0),2430);assert.equal(l.teams.reduce((s,t)=>s+t.RS-t.RA,0),0);
const sum=(ps,k)=>ps.reduce((s,p)=>s+p.stats[k],0);
const bat=l.teams.flatMap(t=>t.roster).filter(p=>!isPitcher(p)),pitch=l.teams.flatMap(t=>t.roster).filter(isPitcher);
assert.equal(sum(bat,'H'),sum(pitch,'HA'));assert.equal(sum(bat,'K'),sum(pitch,'KA'));assert.equal(sum(bat,'BB'),sum(pitch,'BBA'));assert.equal(sum(bat,'HR'),sum(pitch,'HRA'));assert.equal(sum(bat,'R'),l.teams.reduce((s,t)=>s+t.RS,0));
assert.equal(sum(pitch,'W'),2430);assert.equal(sum(pitch,'L'),2430);assert.equal(sum(pitch,'RA'),sum(bat,'R'));assert(l.teams.every(t=>sum(t.roster.filter(isPitcher),'W')===t.W&&sum(t.roster.filter(isPitcher),'L')===t.L));
const report={days:l.day,games:2430,runsPerTeamGame:sum(bat,'R')/4860,BA:sum(bat,'H')/sum(bat,'AB'),KRate:sum(bat,'K')/sum(bat,'PA'),BBRate:sum(bat,'BB')/sum(bat,'PA'),hrPerTeamGame:sum(bat,'HR')/4860,pitchesPerTeamGame:sum(pitch,'Pitches')/4860,best:standings(l)[0].W};
assert(report.BA>.20&&report.BA<.30);assert(report.runsPerTeamGame>3&&report.runsPerTeamGame<6);assert(report.KRate>.15&&report.KRate<.31);
console.log(JSON.stringify(report,null,2));console.log('All engine tests passed.');
