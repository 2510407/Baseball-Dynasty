// Official MLB situational inputs. No proprietary game ratings are downloaded.
import fs from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
const roster=JSON.parse(gunzipSync(await fs.readFile('data/mlb-roster-2026.json.gz')));
const wanted=new Set(roster.teams.flatMap(t=>t.players.map(p=>p.mlbId)));
const hkeys=['plateAppearances','atBats','hits','doubles','triples','homeRuns','baseOnBalls','strikeOuts'];
const pkeys=['battersFaced','atBats','hits','strikeOuts','baseOnBalls','homeRuns'];
const tables=await Promise.all([2026,2025].flatMap(year=>['hitting','pitching'].flatMap(group=>['vl','vr','risp'].map(async split=>{
 const req='https://statsapi.mlb.com/api/v1/stats?'+new URLSearchParams({stats:'statSplits',group,season:year,sportIds:1,gameType:'R',playerPool:'ALL',sitCodes:split,limit:5000});
 try{
  const r=await fetch(req,{signal:AbortSignal.timeout(45000)});
  if(!r.ok)throw Error('HTTP '+r.status);
  const d=await r.json(),byId=new Map();
  for(const row of (d.stats||[]).flatMap(s=>s.splits||[])){
   const id=Number(row.player?.id),s=row.stat;if(!wanted.has(id)||!s||row.split?.code!==split)continue;
   const keys=group==='hitting'?hkeys:pkeys;
   const counts=keys.map(k=>Number(s[k]??0));
   if(group==='pitching'&&!counts[0])counts[0]=counts[1]+counts[4]+Number(s.hitBatsmen??0)+Number(s.sacFlies??0)+Number(s.sacBunts??0);
   if(!counts.every(Number.isFinite)||counts[0]<=0||counts[1]<=0||counts[2]>counts[1])continue;
   if(!byId.has(id)||byId.get(id)[0]<counts[0])byId.set(id,counts);
  }
  console.log(year,group,split,byId.size);return {year,group,split,byId};
 }catch(e){console.warn(year,group,split,e.message);return null;}
}))));
const out={};
for(const row of tables.filter(Boolean)){
 const {year,group,split,byId}=row,weight=year===2026?1:.65;
 for(const [id,counts] of byId){const rec=out[id]??={},slots=rec[group==='hitting'?'h':'p']??={},key={vl:'L',vr:'R',risp:'C'}[split],old=slots[key]||Array(counts.length).fill(0);slots[key]=old.map((v,i)=>Math.round((v+counts[i]*weight)*10)/10);}
}
await fs.writeFile('matchup-data.mjs','// MLB Stats API verified 2025–26 situational inputs; missing splits are estimated by BD27.\nexport const MATCHUP_DATA='+JSON.stringify(out)+';\n');
console.log('Matched situational players:',Object.keys(out).length);
