import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createLeague,advance,isPitcher,era,dateAt} from './engine.mjs?v=0.11.3';
import {projectedStarters,calendarView,leaders,leaderCategories} from './season-ui.mjs?v=0.11.3';
import {chooseReliever} from './club-management.mjs?v=0.11.3';
import {playerProfile} from './player-profile.mjs?v=0.11.3';
const data=JSON.parse(gunzipSync(readFileSync(new URL('./data/mlb-roster-2026.json.gz',import.meta.url))));
const l=createLeague(2027,0,data),t=l.teams[0],rotation=t.rotation.slice();
const marks=t=>'<span>'+t.abbr+'</span>', forecast=projectedStarters(l,t);
assert(forecast.size>=9&&forecast.size<=11);
let i=0;for(const [day,pr] of forecast){assert(day<=10);assert.equal(pr.p.id,rotation[i++%5]);}
assert.equal(t.rotationIndex,0);const cal=calendarView({league:l,t,month:'2027-04',mark:marks,abbr:t=>t.abbr});
for(const wd of ['SUN','MON','TUE','WED','THU','FRI','SAT'])assert(cal.includes(wd));
assert(cal.includes('April 2027'));assert(cal.includes('2027')&&cal.includes('SP1'));assert(cal.includes('calendar:-1'));
const same=structuredClone(t);for(const entry of same.bullpen){const p=same.roster.find(x=>x.id===entry.id);p.ovr=entry.role==='MRP'?58:entry.role==='CP'?91:82;p.fatigue=0;}
assert.equal(chooseReliever(same,new Set(),9,2).id,same.bullpen.find(x=>x.role==='CP').id);
assert(same.bullpen.filter(x=>x.role==='MRP').some(x=>x.id===chooseReliever(same,new Set(),8,-5).id));
advance(l,l.schedule.length);
const ps=l.teams.flatMap(t=>t.roster),sp=ps.filter(p=>p.stats.GS),rp=ps.filter(p=>isPitcher(p)&&!p.stats.GS),bench=l.teams.flatMap(t=>t.roster.filter(p=>!isPitcher(p)&&!t.lineup.includes(p.id)));
const sum=(a,k)=>a.reduce((a,p)=>a+(p.stats[k]||0),0),mean=(a,k)=>sum(a,k)/a.length;
const results={meanSPIP:mean(sp,'IPouts')/3,maxSPK:Math.max(...sp.map(p=>p.stats.KA)),ERA6_200:sp.filter(p=>era(p)>=6&&p.stats.IPouts>=600).length,minReliefG:Math.min(...rp.map(p=>p.stats.G)),maxReliefG:Math.max(...rp.map(p=>p.stats.G)),meanBenchPA:mean(bench,'PA'),minBenchPA:Math.min(...bench.map(p=>p.stats.PA)),SB:sum(ps,'SB')};
assert(results.meanSPIP>140&&results.meanSPIP<185);assert(results.maxSPK<280);assert.equal(results.ERA6_200,0);assert(results.minReliefG>15);assert(results.meanBenchPA>20&&results.meanBenchPA<120);assert(results.SB>200);
for(const [filter,cats] of Object.entries(leaderCategories))for(const [sort,ko] of cats){const html=leaders({league:l,filter,sort,group:'American',mark:marks,abbr:t=>t.abbr});assert(html.includes(ko));assert(html.includes('bd-leader-row'));assert(html.includes('stats-metric:'+sort));}
const p=sp.find(p=>p.name==='Jacob Misiorowski'),html=playerProfile({p,team:l.teams.find(t=>t.roster.includes(p)),logo:'',tab:'attributes'});
assert(html.includes('PITCH VELOCITY'));assert(html.includes('bd-card-tier tier-'));assert(!html.includes('자체 산정'));assert(!html.includes('스플릿 추정'));
console.log('Season balance, actual rotations, leaderboard qualification, speed panel and tier cards:',results);
