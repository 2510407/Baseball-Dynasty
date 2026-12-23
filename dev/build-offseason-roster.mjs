// A dated, current 40-man roster snapshot with affiliated depth for short teams.
// Seasonal statistics remain 2026; historical season membership is NEVER used
// to fill a vacancy after free agency.
import {fetchMLBRoster,MLB_TEAMS,validateRoster,MLB_DATE} from '../mlb-roster.mjs';
import {gzipSync,gunzipSync} from 'node:zlib';
import fs from 'node:fs/promises';
const old=JSON.parse(gunzipSync(await fs.readFile('data/mlb-roster-2026.json.gz')));
const oldTeams=new Map(old.teams.flatMap(t=>t.players.map(p=>[p.mlbId,t.teamId])));
const DATE='2026-12-23',API='https://statsapi.mlb.com/api/v1/';
async function get(path,params={}){
 const r=await fetch(API+path+'?'+new URLSearchParams(params),{signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw Error(path+' HTTP '+r.status);return r.json();
}
async function batch(items,fn,n=6){let i=0;const result=[];await Promise.all(Array.from({length:n},async()=>{while(i<items.length){const x=i++;result[x]=await fn(items[x]);}}));return result;}
const checks={'Tarik Skubal':121,'Jazz Chisholm Jr.':141,'Jarren Duran':135,'Luis Arraez':147,'Freddy Peralta':110,'Seiya Suzuki':135,'Gleyber Torres':143,'Bryce Miller':118,'Maikel Garcia':136,'Shota Imanaga':140,'Kevin Gausman':116,'Ha-Seong Kim':116,'Sonny Gray':142,'Royce Lewis':119,'Alec Bohm':118,'Luis Castillo':115};
const names=rows=>new Map(rows.flatMap((r,i)=>(r.roster||[]).map(x=>[x.person.fullName,MLB_TEAMS[i]])));
let rows,variant,verified;
for(const season of ['2026','2027',null]){
 try{
  const d=await batch(MLB_TEAMS,id=>get('teams/'+id+'/roster',{rosterType:'40Man',date:DATE,hydrate:'person',...(season?{season}:{})}));
  const mapped=names(d),matches=Object.entries(checks).filter(([name,id])=>mapped.get(name)===id);
  console.log('Roster query',season||'no season','sizes',d.map(x=>x.roster?.length||0).join(','),'verified acquisitions',matches.length,'/',Object.keys(checks).length);
  if(d.every(x=>x.roster?.length>=20)&&matches.length>(verified??-1)){rows=d;variant=season;verified=matches.length;}
  if(matches.length===Object.keys(checks).length)break;
 }catch(e){console.warn('Roster query',season,e.message);}
}
if(!rows||verified<14)throw Error('Current roster date could not be verified. Refusing stale rosters.');
const mapped=names(rows);
for(const [name,id] of Object.entries(checks))if(mapped.get(name)!==id)throw Error('Unexpected major acquisition '+name+' expected '+id+' got '+mapped.get(name));
const ids=new Map();
for(let i=0;i<rows.length;i++)for(const entry of rows[i].roster){
 const id=Number(entry.person.id);
 if(ids.has(id))throw Error('Duplicate current affiliation '+entry.person.fullName);
 ids.set(id,MLB_TEAMS[i]);
}
const arm=x=>['P','SP','RP','CP'].includes(x.position?.abbreviation);
const shortages=rows.flatMap((r,i)=>r.roster.filter(arm).length<13||r.roster.filter(x=>!arm(x)).length<13?[i]:[]);
console.log('Teams requiring current affiliated depth',shortages.map(i=>MLB_TEAMS[i]));
const extraRows=new Map();
for(const i of shortages){
 const id=MLB_TEAMS[i],affiliate=await get('teams/'+id+'/affiliates',{season:2026});
 const aaa=(affiliate.teams||affiliate.affiliates||[]).filter(t=>[11,12].includes(t.sport?.id)||/Triple-A|Double-A/.test(t.sport?.name||'')).sort((a,b)=>(a.sport?.id||11)-(b.sport?.id||11));
 const result=[];
 for(const team of aaa){
  let data;try{data=await get('teams/'+team.id+'/roster',{rosterType:'active',date:DATE,hydrate:'person'});}catch(e){console.warn(team.id,e.message);continue}
  for(const x of data.roster||[]){const pid=Number(x.person.id);if(ids.has(pid)||result.some(y=>y.person.id===pid))continue;result.push(x);}
  if(result.filter(arm).length+rows[i].roster.filter(arm).length>=13&&result.filter(x=>!arm(x)).length+rows[i].roster.filter(x=>!arm(x)).length>=13)break;
 }
 for(const x of result)ids.set(Number(x.person.id),id);
 extraRows.set(id,result);
 console.log('Affiliated depth',id,result.length);
}
// Inject ONLY the verified date-specific current club memberships into the
// existing roster selector. All season-stat/bio requests still go to MLB.
const fetcher=async(url,init)=>{
 const u=new URL(url),m=u.pathname.match(/\/teams\/(\d+)\/roster$/);
 if(m){const id=Number(m[1]),idx=MLB_TEAMS.indexOf(id);
  if(u.searchParams.get('rosterType')==='40Man')return new Response(JSON.stringify(rows[idx]));
  if(u.searchParams.get('rosterType')==='fullSeason')return new Response(JSON.stringify({roster:extraRows.get(id)||[]}));
 }
 return fetch(url,init);
};
const priorityIds=new Set();
// All players who were on the old active rosters and now have a different
// verified MLB club, plus prominent incoming MLB/NPB signings.
const priorityNames=new Set([...Object.keys(checks),'Adrian Morejon','Kaima Taira','Teruaki Sato','Hiromi Itoh','Kona Takahashi','Trevor Rogers','Michael King','Clay Holmes','Nick Pivetta','Jake Bauers','Bryan Abreu','Shane Bieber','Paul Goldschmidt','Dustin May','Evan Phillips','Alex Vesia','Cedric Mullins','Kris Bubic','Joey Bart','A.J. Puk','Daulton Varsho','Jordan Montgomery','Ryan Weiss','JoJo Romero','Jose A. Ferrer','Kenley Jansen','Pete Fairbanks','Nick Martinez','Matthew Boyd','Jeffrey Springs','Jonathan Loáisiga','José A. Ferrer','José Caballero','Michael Soroka','Aaron Civale','Emilio Pagán']);
for(let i=0;i<rows.length;i++)for(const x of rows[i].roster){
 const id=Number(x.person.id);
 if(priorityNames.has(x.person.fullName)||(oldTeams.has(id)&&oldTeams.get(id)!==MLB_TEAMS[i]))priorityIds.add(id);
}
let data=await fetchMLBRoster({fetcher,priorityIds,onProgress:(msg,p)=>console.log(p+'% '+msg)});
data={...data,asOf:DATE,source:'MLB Stats API · offseason 40-man and affiliated depth'};
const chosen=new Map(data.teams.flatMap(t=>t.players.map(p=>[p.name,t.teamId])));
for(const t of data.teams)for(const p of t.players)if(ids.get(p.mlbId)!==t.teamId)throw Error('Invalid affiliation '+p.name);
for(const [name,id] of Object.entries(checks))if(chosen.get(name)!==id)throw Error('Major acquisition omitted from projected 26-man roster '+name);
validateRoster(data);
await fs.mkdir('data',{recursive:true});
await fs.writeFile('data/mlb-roster-2026.json.gz',gzipSync(JSON.stringify(data),{level:9}));

const moves=data.teams.flatMap(t=>t.players.filter(p=>oldTeams.has(p.mlbId)&&oldTeams.get(p.mlbId)!==t.teamId).map(p=>[p.name,oldTeams.get(p.mlbId),t.teamId]));
const incoming=data.teams.flatMap(t=>t.players.filter(p=>!oldTeams.has(p.mlbId)).map(p=>[p.name,t.teamId]));
const audit={asOf:DATE,verifiedAcquisitions:checks,querySeason:variant,shortages,moveCount:moves.length,moves,incomingCount:incoming.length,incoming};
await fs.writeFile('data/offseason-audit.json',JSON.stringify(audit,null,2));
console.log('Priority verified',priorityIds.size);
console.log('Completed',moves.length,'transfers,',incoming.length,'new selected players',JSON.stringify(moves));
