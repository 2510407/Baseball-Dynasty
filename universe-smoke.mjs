import assert from 'node:assert/strict';
import {createLeague,advanceDay,dateAt} from './engine.mjs?v=0.10.6';
import {ensureUniverse,controlledLeague,signUniverseKbo} from './universe.mjs?v=0.10.6';
import {upgradeTransactions,finishSeason,enterOffseason,nextSeason,signWorldPosting,count40,placeWaiver} from './transactions.mjs?v=0.10.6';
import {kboDate} from './kbo-franchise.mjs?v=0.10.6';
import {worldPostingCandidates} from './world-leagues.mjs?v=0.10.6';
import {managementRoster} from './management.mjs?v=0.10.6';
const l=createLeague(2510407,0);upgradeTransactions(l);ensureUniverse(l,{control:{league:'KBO',teamId:7}});
assert.equal(controlledLeague(l).teams.length,10);assert.equal(l.teams.length,30);assert.equal(l.kbo.userTeam,7);
const photos=l.kbo.teams.flatMap(t=>[...t.roster,...t.reserve]);assert(photos.filter(p=>p.photo).length>=430);
const t=l.kbo.teams[7];assert(managementRoster({t,filter:'SP',sort:'ovr',mark:()=>'',teamName:x=>x.name,visual:x=>x,userTeam:7}).includes('퓨처스'));
for(let i=0;i<5;i++)advanceDay(l);assert.equal(l.day,l.kbo.day);assert.equal(dateAt(l.day,l.season),kboDate(l.kbo));assert(l.kbo.lastGame);
while(advanceDay(l)){}
assert(l.teams.every(t=>t.games.length===162));assert(l.kbo.teams.every(t=>t.games.length===144));assert(finishSeason(l).ok);assert.equal(l.kbo.phase,'offseason');assert(enterOffseason(l).ok);
const p=worldPostingCandidates(l,'KBO')[0];if(p){const t=l.teams[l.userTeam];t.budget=1e10;if(count40(t)>=40)placeWaiver(l,t.reserve[0].id,'outright');if(count40(t)<40){let r=signWorldPosting(l,'KBO',p.id);assert(r.ok,r.reason);assert(!l.kbo.teams[p.club].roster.concat(l.kbo.teams[p.club].reserve).some(x=>x.id===p.kboPlayerId));assert(l.kbo.office.abroad.some(x=>x.id===p.kboPlayerId));}}
assert(nextSeason(l).ok);assert.equal(l.season,2028);assert.equal(l.kbo.season,2028);assert.equal(l.day,0);assert.equal(l.kbo.day,0);assert(l.kbo.history.length===1);assert(l.kbo.teams.every(t=>t.games.length===0));
const roundtrip=JSON.parse(JSON.stringify(l));assert(!ensureUniverse(roundtrip));assert.equal(controlledLeague(roundtrip).userTeam,7);
console.log('UNIVERSE OK — 40 teams, synced day/date, 162/144 fixtures, playoffs, rollover, save roundtrip, photo links '+photos.filter(p=>p.photo).length);
