// Compact real MLB historical inputs, used only for game ratings.
import fs from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
const roster=JSON.parse(gunzipSync(await fs.readFile('data/mlb-roster-2026.json.gz')));
const players=roster.teams.flatMap(t=>t.players);
const wanted={hitting:new Set(players.filter(p=>!['SP','RP'].includes(p.role)).map(p=>p.mlbId)),pitching:new Set(players.filter(p=>['SP','RP'].includes(p.role)||p.originalPos==='TWP').map(p=>p.mlbId))};
const fields={hitting:['plateAppearances','atBats','hits','doubles','triples','homeRuns','baseOnBalls','strikeOuts','stolenBases'],pitching:['inningsPitched','gamesPlayed','gamesStarted','strikeOuts','baseOnBalls','homeRuns','earnedRuns']};
const out={};
await Promise.all([2025,2024].flatMap(year=>['hitting','pitching'].map(async group=>{
 const url='https://statsapi.mlb.com/api/v1/stats?'+new URLSearchParams({stats:'season',group,season:year,sportIds:1,gameType:'R',playerPool:'ALL',limit:5000});
 const r=await fetch(url,{signal:AbortSignal.timeout(45000)});if(!r.ok)throw Error('HTTP '+r.status);const d=await r.json();
 const rows=d.stats.flatMap(x=>x.splits||[]);if(rows.length<100)throw Error('Insufficient '+year+' '+group+' source rows');
 const key=fields[group][0],byId=new Map();for(const row of rows){const id=Number(row.player?.id),s=row.stat;if(!wanted[group].has(id)||!s||!(Number(s[key])>0))continue;const prev=byId.get(id);if(!prev||Number(s[key])>Number(prev[key]))byId.set(id,s);}
 for(const [id,s] of byId){const p=out[id]??={};const years=p[group]??={};years[year]=Object.fromEntries(fields[group].filter(k=>s[k]!==undefined).map(k=>[k,s[k]]));}
 console.log(year,group,byId.size,'matched');
})));
if(Object.keys(out).length<400)throw Error('Insufficient history matches');
await fs.writeFile('rating-history.mjs','// MLB Stats API 2024–2025 regular season inputs (not shown in UI).\nexport const RATING_HISTORY='+JSON.stringify(out)+';\n');
