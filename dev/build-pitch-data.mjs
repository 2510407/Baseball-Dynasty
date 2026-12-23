// Build a compact pitcher repertoire snapshot from MLB Statcast's pitch movement CSV.
import fs from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
const roster=JSON.parse(gunzipSync(await fs.readFile('data/mlb-roster-2026.json.gz')));
const wanted=new Set(roster.teams.flatMap(t=>t.players).filter(p=>['SP','RP'].includes(p.role)||p.originalPos==='TWP').map(p=>p.mlbId));
function parseCSV(text){
 const lines=[];let row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}else if(!quoted&&c===','){row.push(cell);cell='';}else if(!quoted&&c==='\n'){row.push(cell.replace(/\r$/,''));lines.push(row);row=[];cell='';}else cell+=c;}
 if(cell||row.length){row.push(cell.replace(/\r$/,''));lines.push(row);}const headers=lines.shift().map(s=>s.replace(/^\uFEFF/,'').trim());return {headers,rows:lines.filter(r=>r.length===headers.length).map(r=>Object.fromEntries(headers.map((k,i)=>[k,r[i]])))};
}
const endpoint=(year)=>'https://baseballsavant.mlb.com/leaderboard/pitch-movement?year='+year+'&pitch_type=ALL&min=1&csv=true';
const codes=new Set(['FF','SI','FC','SL','CH','CU','FS','ST','SV','KN','FO','SC','KC','FA','EP']);
const out={};
for(const year of [2026,2025,2024]){
 try{
  const r=await fetch(endpoint(year),{signal:AbortSignal.timeout(45000)});if(!r.ok)throw Error('HTTP '+r.status);
  const {headers,rows}=parseCSV(await r.text());console.log(year,'rows',rows.length,'headers',headers.join('|'));
  const map=new Map();
  for(const row of rows){const id=Number(row.pitcher_id||row.player_id),code=row.pitch_type;const mph=Number(row.avg_speed),usage=Number(row.pitch_per),n=Number(row.pitches_thrown);if(!wanted.has(id)||out[id]||!codes.has(code)||!Number.isFinite(mph)||mph<45||mph>108||!Number.isFinite(n)||n<1)continue;
   const a=map.get(id)||[];a.push({code,mph,usage:Number.isFinite(usage)?usage:0,n});map.set(id,a);}
  for(const [id,pitches] of map){const uniq=new Map();for(const p of pitches){const old=uniq.get(p.code);if(!old||old.n<p.n)uniq.set(p.code,p);}
   const valid=[...uniq.values()].sort((a,b)=>b.n-a.n);const count=valid.reduce((a,b)=>a+b.n,0);
   if(!count)continue;
   const major=valid.filter((p,i)=>i===0||p.n/count>=.01).slice(0,9);
   const total=major.reduce((a,p)=>a+p.n,0);
   out[id]={season:year,pitches:major.map(p=>[p.code,Math.round(p.mph*10)/10,Math.round(p.n/total*1000)/10])};}
  console.log('Covered',Object.keys(out).length,'/',wanted.size,'after',year);
 }catch(e){console.warn(year,e.message);}
}
if(Object.keys(out).length<Math.min(150,wanted.size))throw Error('Too few Statcast pitcher matches');
await fs.writeFile('pitch-data.mjs','// Baseball Savant pitch movement leaderboard; most recent available season 2026–2024.\nexport const PITCH_DATA='+JSON.stringify(out)+';\n');
console.log('Missing IDs:',[...wanted].filter(id=>!out[id]).join(','));
