import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createLeague,upgradeMLBLeague,advanceDay} from './engine.mjs?v=0.10.0';
import {validateRoster,MLB_DATE,MLB_TEAMS} from './mlb-roster.mjs?v=0.10.0';
import {MLB_VISUALS} from './mlb-visuals.mjs?v=0.10.0';
const roster=validateRoster(JSON.parse(gunzipSync(fs.readFileSync('data/mlb-roster-2026.json.gz'))));
assert.equal(roster.asOf,'2026-12-23');assert.equal(MLB_DATE,roster.asOf);
const audit=JSON.parse(fs.readFileSync('data/offseason-audit.json'));
assert.equal(audit.moveCount,66);
const affiliation=new Map(roster.teams.flatMap(t=>t.players.map(p=>[p.name,t.teamId])));
for(const [name,id] of Object.entries(audit.verifiedAcquisitions))assert.equal(affiliation.get(name),id,name);
for(const [name,from,to] of audit.moves){assert.notEqual(from,to);assert.equal(affiliation.get(name),to,name);}
for(const [name,id] of Object.entries({'Kaima Taira':141,'Teruaki Sato':112,'Hiromi Itoh':112,'Kona Takahashi':109}))assert.equal(affiliation.get(name),id,name);
for(const name of ['Randy Arozarena','Zac Gallen','George Springer','Ian Happ','Brandon Lowe'])assert(!affiliation.has(name),name);
assert.equal(new Set(roster.teams.flatMap(t=>t.players.map(p=>p.mlbId))).size,780);
for(let i=0;i<30;i++)assert.equal(affiliation.get(MLB_VISUALS.teams[i].playerName),MLB_TEAMS[i]);
const league=createLeague(42,20,roster);assert.equal(league.rosterData.asOf,roster.asOf);
// Existing save: user-created trades and progress must survive the release.
const a=league.teams.find(t=>t.roster.some(p=>p.name==='Tarik Skubal')),b=league.teams.find(t=>t.id!==a.id);
const ai=a.roster.findIndex(p=>p.name==='Tarik Skubal'),bi=b.roster.findIndex(p=>p.pos===a.roster[ai].pos);
[a.roster[ai],b.roster[bi]]=[b.roster[bi],a.roster[ai]];
const before=JSON.stringify(league);assert.equal(upgradeMLBLeague(league),false);assert.equal(JSON.stringify(league),before);
console.log('Verified 30 clubs, 780 unique players, 66 transfers, 16 headline acquisitions and old save preservation.');
