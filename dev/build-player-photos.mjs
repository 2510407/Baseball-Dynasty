import fs from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
const roster=JSON.parse(gunzipSync(await fs.readFile('data/mlb-roster-2026.json.gz')));
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'').replace(/(jr|iii|ii)$/,'');
const read=async url=>{const r=await fetch(url,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('HTTP '+r.status+' '+url);return r.json()};
const base='https://site.api.espn.com/apis/site/v2/sports/baseball/mlb/teams';
const ts=await read(base+'?limit=50');
const ids=ts.sports.flatMap(s=>s.leagues.flatMap(l=>l.teams.map(t=>t.team.id)));
const byName=new Map();
function add(a){if(!a||!a.id||!(a.fullName||a.displayName))return; const id=String(a.id);if(!/^\d+$/.test(id))return;for(const n of new Set([a.fullName,a.displayName].filter(Boolean).map(norm))){const list=byName.get(n)||[];if(!list.some(x=>x.id===id))list.push({id,birth:a.dateOfBirth?.slice(0,10)||''});byName.set(n,list);}}
function scan(x){if(!x||typeof x!=='object')return;if(Array.isArray(x)){for(const v of x)scan(v);return;}add(x);for(const [key,v] of Object.entries(x)){if(['athletes','items','athlete','players'].includes(key))scan(v);}}
for(const season of [2026,2025,2024]){
 for(let i=0;i<ids.length;i+=10){await Promise.all(ids.slice(i,i+10).map(async id=>{try{scan(await read(base+'/'+id+'/roster?season='+season));}catch(e){console.warn(id,season,e.message)}}));}
}

const out={};
for(const p of roster.teams.flatMap(t=>t.players)){let rows=byName.get(norm(p.name))||[];let match=rows.find(a=>a.birth&&a.birth===p.birthDate);if(!match&&rows.length===1&&(!rows[0].birth||rows[0].birth===p.birthDate))match=rows[0];if(match)out[p.mlbId]=Number(match.id);}
console.log('Matched ESPN roster photos:',Object.keys(out).length,'of 780');
if(Object.keys(out).length<400)throw Error('Insufficient unambiguous matches');
await fs.writeFile('player-photo-map.mjs','// ESPN IDs matched to MLB identities by normalized name and date of birth when available.\nexport const PLAYER_PHOTO_IDS='+JSON.stringify(out)+';\n');
