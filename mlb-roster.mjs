import {photoURL} from './photo-cache.mjs?v=0.7.0';
import {RATING_HISTORY} from './rating-history.mjs?v=2';
import {buildPitchProfile} from './pitch-model.mjs?v=3';
import {MATCHUP_DATA} from './matchup-data.mjs?v=2';
import {PLAYER_PHOTO_IDS} from './player-photo-map.mjs?v=2';
// Official MLB public player identities and season statistics; BD27 ratings are original estimates.
export const MLB_SEASON=2026,MLB_DATE='2026-12-23';
export const MLB_TEAMS=[111,147,110,139,141,145,114,116,118,142,117,140,136,133,108,143,121,144,146,120,112,138,158,134,113,119,135,137,115,109];
const API='https://statsapi.mlb.com/api/v1/';
const CACHE='bd27-roster-2026-12-23-v2';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const number=(x)=>x!==null&&x!==''&&Number.isFinite(Number(x))?Number(x):null;
const get=(o,k,d=0)=>number(o?.[k])??d;
const compact=(o,keys)=>Object.fromEntries(keys.flatMap(k=>o?.[k]!==undefined&&o[k]!==null?[[k,o[k]]]:[]));
const batch=async(items,fn,n=5,onDone=()=>{})=>{const output=new Array(items.length);let cursor=0,done=0;await Promise.all(Array.from({length:Math.min(n,items.length)},async()=>{while(cursor<items.length){const i=cursor++;output[i]=await fn(items[i],i);onDone(++done,items.length);}}));return output;};
function url(path,params){return API+path+'?'+new URLSearchParams(params);}
async function json(path,params,fetcher=globalThis.fetch){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),18000);
 try{const r=await fetcher(url(path,params),{signal:controller.signal,credentials:'omit'});if(!r.ok)throw Error('MLB 데이터 HTTP '+r.status);return await r.json();}finally{clearTimeout(timer);}
}
const hittingKeys=['gamesPlayed','plateAppearances','atBats','hits','doubles','triples','homeRuns','rbi','runs','baseOnBalls','strikeOuts','stolenBases','caughtStealing','avg','obp','slg','ops'];
const pitchingKeys=['gamesPlayed','gamesStarted','inningsPitched','wins','losses','saves','era','whip','strikeOuts','baseOnBalls','hits','homeRuns','earnedRuns','strikeoutsPer9Inn','walksPer9Inn','homeRunsPer9'];
const fieldingKeys=['gamesPlayed','gamesStarted','position','assists','putOuts','errors','fielding'];
const statVolume=(s,group)=>group==='hitting'?get(s,'plateAppearances'):group==='pitching'?get(s,'inningsPitched'):get(s,'gamesPlayed');
async function statMap(group,fetcher){
 const out=new Map();
 const data=await json('stats',{stats:'season',group,season:MLB_SEASON,sportIds:1,gameType:'R',playerPool:'ALL',limit:5000},fetcher);
 const rows=data.stats?.flatMap(x=>x.splits??[])||[];
 if(rows.length<100)throw Error('MLB '+group+' 시즌 기록이 충분하지 않습니다.');
 for(const row of rows){const id=Number(row.player?.id),stat=row.stat;if(!Number.isInteger(id)||!stat)continue;
  if(group==='fielding'){const list=out.get(id)||[];list.push(compact({...stat,position:row.position?.abbreviation||stat.position?.abbreviation||''},fieldingKeys));out.set(id,list);}
  else if(!out.has(id)||statVolume(stat,group)>statVolume(out.get(id),group))out.set(id,compact(stat,group==='hitting'?hittingKeys:pitchingKeys));
 }
 return out;
}
function rosterRows(data){return (data.roster||[]).filter(x=>Number.isInteger(Number(x.person?.id))&&x.person?.fullName&&x.position?.abbreviation);}
const posNorm=p=>({'P':'P','SP':'P','RP':'P','CP':'P','TWP':'DH','TWO-WAY PLAYER':'DH','PH':'DH','PR':'DH'}[String(p).toUpperCase()]||String(p||'').toUpperCase());
const ageAt=birth=>{if(!birth)return null;const date=new Date(birth+'T00:00:00Z');if(!Number.isFinite(date.valueOf()))return null;return 2027-date.getUTCFullYear()-((date.getUTCMonth()>2||date.getUTCMonth()===2&&date.getUTCDate()>30)?1:0);};
const rawPlayer=(row,bio,stats)=>{const p={...row.person,...bio},id=Number(p.id),h=stats.hitting.get(id)||null,pit=stats.pitching.get(id)||null,field=stats.fielding.get(id)||[];
 const primary=posNorm(row.position?.abbreviation||p.primaryPosition?.abbreviation);
 return {mlbId:id,name:p.fullName,primaryPos:primary||'UTIL',originalPos:row.position?.abbreviation||p.primaryPosition?.abbreviation||primary,
  number:String(row.jerseyNumber??p.primaryNumber??''),age:ageAt(p.birthDate),birthDate:p.birthDate||'',birthPlace:[p.birthCity,p.birthStateProvince,p.birthCountry].filter(Boolean).join(', '),
  height:p.height||'',weight:number(p.weight),bats:p.batSide?.code||'',throws:p.pitchHand?.code||'',debut:p.mlbDebutDate||'',
  history:{season:MLB_SEASON,hitting:h,pitching:pit,fielding:field},
  positions:[...new Set([primary,...field.filter(f=>get(f,'gamesPlayed')>=3).map(f=>posNorm(f.position))].filter(Boolean))]
 };
};
function outs(ip){const [a,b]=String(ip??'0').split('.');return Math.max(0,(Number(a)||0)*3+clamp(Number(b)||0,0,2));}
const rate=(x,n,prior,weight)=>(x+prior*weight)/(n+weight);
const r=x=>Math.round(clamp(Number.isFinite(x)?x:60,25,99));
// Recent seasons are volume-weighted (2026/25/24 = 1/.65/.35) to avoid
// overrating a hot week or underrating a proven player after an injury.
function weighted(p,group,keys){
 const prior=RATING_HISTORY[p.mlbId]?.[group]||{},parts=[[p.history?.[group],1],[prior[2025],.65],[prior[2024],.35]],tot={};
 for(const [rec,weight] of parts){if(!rec)continue;for(const k of keys)tot[k]=(tot[k]||0)+weight*(k==='inningsPitched'?outs(rec[k])/3:get(rec,k));}
 return tot;
}
const batKeys=['atBats','plateAppearances','hits','doubles','triples','homeRuns','baseOnBalls','strikeOuts','stolenBases'];
const armKeys=['inningsPitched','gamesStarted','gamesPlayed','strikeOuts','baseOnBalls','homeRuns','earnedRuns'];
const gameSkill=x=>r(65+(x-65)*1.24);
// Broad scouting tiers informed by public 2026 franchise ratings, not copied values.
// The rest of the roster is evaluated by our own volume-weighted model.
const scoutingTiers=[
 [97,99,['Aaron Judge','Shohei Ohtani','Bobby Witt Jr.','Paul Skenes','Tarik Skubal']],
 [94,98,['Juan Soto','Mason Miller']],
 [91,97,['Yordan Alvarez','Byron Buxton','Yoshinobu Yamamoto','Jacob Misiorowski','Blake Snell','José Ramírez','Francisco Lindor','Ketel Marte','Ronald Acuña Jr.']],
 [87,94,['Gunnar Henderson','Junior Caminero','Pete Crow-Armstrong','Vladimir Guerrero Jr.','Jeremy Peña','Julio Rodríguez','Matt Olson','Bryce Harper']],
 [87,93,['Cade Smith']],
 [78,84,['Roman Anthony','Cal Raleigh']],
 [75,82,['Roki Sasaki']],
 [74,82,['Spencer Strider']]
];
const tierMap=new Map(scoutingTiers.flatMap(([lo,hi,names])=>names.map(name=>[name,[lo,hi]])));
const skillLimit=x=>Math.round(clamp(Number.isFinite(x)?x:65,35,99));
const normalSkill=x=>skillLimit(65+(x-65)*1.08);
function tierOVR(p,value,role,experience){
 const tier=tierMap.get(p.name);
 const history=RATING_HISTORY[p.mlbId],pit=role==='RP'||role==='SP';
 const past=pit?outs(history?.pitching?.[2025]?.inningsPitched)/3+outs(history?.pitching?.[2024]?.inningsPitched)/3:get(history?.hitting?.[2025],'plateAppearances')+get(history?.hitting?.[2024],'plateAppearances');
 const min=experience>=.35?60:58,max=role==='RP'?95:past<(pit?100:400)?94:96;
 // Explicit anchor bands can include the exceptional 99 tier.
 return Math.round(tier?clamp(value,tier[0],tier[1]):clamp(value,min,max));
}
function pitchingRatings(p,role){
 const h=weighted(p,'pitching',armKeys),ip=h.inningsPitched||0,k9=9*rate(h.strikeOuts||0,ip,8.4/9,38),
 bb9=9*rate(h.baseOnBalls||0,ip,3.3/9,38),hr9=9*rate(h.homeRuns||0,ip,1.1/9,45),era=9*rate(h.earnedRuns||0,ip,4.25/9,50);
 const rec=p.history?.pitching;
 const realIP=rec?.hits!==undefined?outs(rec.inningsPitched)/3:0;
 const h9=9*rate(realIP?get(rec,'hits'):0,realIP,8.5/9,65);
 const stuff=66+(k9-8.4)*5.8+(4.25-era)*2.2,
 command=66+(3.3-bb9)*10,movement=65+(1.1-hr9)*23+(4.25-era)*3.5;
 const stamina=r(role==='SP'?73+clamp(ip/Math.max(1,h.gamesStarted||0)-4,-4,3)*6:38+clamp(ip/Math.max(1,h.gamesPlayed||0)-1,-1,2)*11);
 const input=MATCHUP_DATA[p.mlbId]?.p||{},rawH=65+(8.5-h9)*10,rawK=65+(k9-8.4)*7,rawBB=65+(3.3-bb9)*10,rawHR=65+(1.1-hr9)*25;
 const hand=p.throws||p.hand||'R', split=(side)=>{
  const row=input[side],same=side===hand;
  if(!row?.[0]||!row[1])return {h9:normalSkill(rawH+(same?3:-2)),k9:normalSkill(rawK+(same?3:-2))};
  const [bf,ab,hits,ks]=row;
  // Rates by plate appearance/at bat are regressed toward the pitcher's overall rate.
  return {h9:normalSkill(rawH+clamp((.248-rate(hits,ab,clamp(.248+(h9-8.5)*.024,.14,.36),110))*155-(8.5-h9)*3.72,-14,14)),
          k9:normalSkill(rawK+clamp((rate(ks,bf,clamp(k9/37.8,.10,.45),110)-k9/37.8)*175,-14,14))};
 };
 const l=split('L'),right=split('R'),c=input.C;
 const pcl=c?.[1]?normalSkill(65+clamp((clamp(.248+(h9-8.5)*.024,.14,.36)-rate(c[2],c[1],clamp(.248+(h9-8.5)*.024,.14,.36),130))*300,-20,20)):65;
 const profile=buildPitchProfile(p,role,{command:gameSkill(command),movement:gameSkill(movement)});
 const raw=stuff*.31+command*.26+movement*.28+rawH*.15;
 // Relievers are not evaluated on starter workloads, but their short samples
 // cannot send every high-strikeout bullpen arm to a maximum overall.
 const workload=clamp(ip/(role==='SP'?240:110),0,1);
 const quality=(role==='SP'?74:72)+(raw-65)*(role==='SP'?1.46:1.32)+(workload-.42)*4+(role==='SP'?clamp((stamina-76)*.14,-3,3):0);
 return {skills:{stuff:gameSkill(stuff),command:gameSkill(command),movement:gameSkill(movement),h9:normalSkill(rawH),h9L:l.h9,h9R:right.h9,k9:normalSkill(rawK),k9L:l.k9,k9R:right.k9,bb9:normalSkill(rawBB),hr9:normalSkill(rawHR),pitchClutch:pcl,stamina,velocity:profile.velocity},quality,ip,profile,splitSource:input.L&&input.R?'mlb':'estimated'};
}
export function ratePlayer(p,role){
 const h=weighted(p,'hitting',batKeys),field=p.history?.fielding||[],age=p.age??27;
 let skills,ovr,profile,experience,splitSource;
 if(role==='SP'||role==='RP'){
  const pitching=pitchingRatings(p,role);skills=pitching.skills;ovr=pitching.quality;profile=pitching.profile;experience=pitching.ip/90;splitSource=pitching.splitSource;
 }else{
  const ab=h.atBats||0,pa=h.plateAppearances||ab+(h.baseOnBalls||0),avg=rate(h.hits||0,ab,.248,145),iso=rate((h.doubles||0)+2*(h.triples||0)+3*(h.homeRuns||0),ab,.160,145),bb=rate(h.baseOnBalls||0,pa,.083,145),k=rate(h.strikeOuts||0,pa,.225,145),sb=rate(h.stolenBases||0,pa,.022,150);
  const fg=field.reduce((a,x)=>a+get(x,'assists')+get(x,'putOuts')+get(x,'errors'),0),err=field.reduce((a,x)=>a+get(x,'errors'),0),fieldRate=rate(err,fg,.018,140);
  const contact=66+(avg-.248)*350+(.225-k)*65,power=65+(iso-.160)*205,discipline=65+(bb-.083)*260+(.225-k)*65,speed=61+(sb-.022)*380+(['CF','SS','2B'].includes(p.primaryPos)?5:0),fielding=65+(.018-fieldRate)*650+(['C','CF','SS'].includes(p.primaryPos)?2:0);
  const vision=65+(.225-k)*230;
  const input=MATCHUP_DATA[p.mlbId]?.h||{},hand=p.bats||p.hand||'R';
  const split=(side)=>{
   const row=input[side],same=hand===side&&hand!=='S';
   if(!row?.[0]||!row[1])return {contact:gameSkill(contact+(same?-3:hand==='S'?0:2)),power:gameSkill(power+(same?-4:hand==='S'?0:2))};
   const [sPA,sAB,hits,d,t,hr,,ks]=row;
   const a=rate(hits,sAB,avg,120),i=rate(d+2*t+3*hr,sAB,iso,140),sk=rate(ks,sPA,k,120);
   return {contact:gameSkill(contact+clamp((a-avg)*350+(k-sk)*65,-18,18)),power:gameSkill(power+clamp((i-iso)*205,-18,18))};
  };
  const l=split('L'),right=split('R'),c=input.C;
  const clutch=c?.[1]?normalSkill(65+clamp((rate(c[2],c[1],avg,160)-avg)*360,-20,20)):65;
  skills={contact:gameSkill(contact),power:gameSkill(power),contactL:l.contact,contactR:right.contact,powerL:l.power,powerR:right.power,vision:normalSkill(vision),discipline:gameSkill(discipline),clutch,speed:gameSkill(speed),fielding:gameSkill(fielding)};
  splitSource=input.L&&input.R?'mlb':'estimated';
  const raw=contact*.29+power*.32+discipline*.19+speed*.08+fielding*.12;
  ovr=74+(raw-65)*1.56+(clamp(pa/750,0,1)-.42)*5;
  experience=pa/450;
  if(p.originalPos==='TWP'){
   const arm=pitchingRatings(p,'SP');
   if(arm.ip>=25){ovr+=clamp((arm.quality-65)*.24,0,6);profile=arm.profile;}
  }
 }
 if(experience<.35)ovr-=4*(1-experience/.35);
 const calibrated=tierOVR(p,ovr,role,experience);
 // Use the broad tier as a weak scouting prior in gameplay as well as OVR.
 // Keep measured speed, movement profile, stamina and situational variance intact.
 const delta=tierMap.has(p.name)?clamp((calibrated-ovr)*.30,-5,5):0;
 if(delta)for(const key of (role==='SP'||role==='RP'?['stuff','command','movement','h9','h9L','h9R','k9','k9L','k9R','bb9','hr9']:['contact','power','contactL','contactR','powerL','powerR','vision','discipline']))skills[key]=skillLimit(skills[key]+delta);
 ovr=calibrated;
 const potential=clamp(ovr+Math.round(clamp((29-age)*1.8,1,20)),ovr,99);
 const extra=profile?{pitchArsenal:profile.pitchArsenal,pitchSource:profile.pitchSource,repertoire:profile.repertoire}: {};
 return {skills,ovr,potential,splitSource,...extra};
}

const pitchers=p=>p.primaryPos==='P'||(p.originalPos!=='TWP'&&p.primaryPos!=='DH'&&p.history.pitching&&get(p.history.pitching,'gamesPlayed')>0&&!p.history.hitting);
const infield=['1B','2B','3B','SS','IF'],outfield=['LF','CF','RF','OF'];
const fit=(p,slot)=>p.primaryPos===slot?1:p.positions.includes(slot)?.94:slot==='DH'?.86:slot==='UTIL'?.83:slot==='IF'&&infield.includes(p.primaryPos)?.95:slot==='OF'&&outfield.includes(p.primaryPos)?.95:infield.includes(slot)&&infield.includes(p.primaryPos)?.62:outfield.includes(slot)&&outfield.includes(p.primaryPos)?.69:slot==='C'?-.5:.14;
const spScore=p=>get(p.history.pitching,'gamesStarted')*10+outs(p.history.pitching?.inningsPitched)/9+ratePlayer(p,'SP').ovr*.5;
const hitterScore=(p,slot)=>fit(p,slot)*200+ratePlayer(p,slot).ovr+Math.min(24,get(p.history.hitting,'plateAppearances')/25);
export const HITTER_SLOTS=['C','1B','2B','3B','SS','LF','CF','RF','DH','C','IF','OF','UTIL'];
function selectTeam(players,teamIndex,priorityIds=new Set()){
 const bats=players.filter(p=>!pitchers(p)),arms=players.filter(p=>pitchers(p));
 if(bats.length<13||arms.length<13)throw Error('구단 '+MLB_TEAMS[teamIndex]+' 실명 선수 수 부족 ('+bats.length+'명 야수, '+arms.length+'명 투수)');
 const available=bats.slice(),selected=[];
 // Assign the scarce defensive roles before DH and flexible bench positions.
 for(const slot of HITTER_SLOTS){available.sort((a,b)=>hitterScore(b,slot)-hitterScore(a,slot)||a.mlbId-b.mlbId);selected.push({...available.shift(),role:slot});}
 const starters=arms.slice().sort((a,b)=>spScore(b)-spScore(a)||a.mlbId-b.mlbId).slice(0,5);
 const used=new Set(starters.map(p=>p.mlbId));const relievers=arms.filter(p=>!used.has(p.mlbId)).sort((a,b)=>ratePlayer(b,'RP').ovr-ratePlayer(a,'RP').ovr||get(b.history.pitching,'gamesPlayed')-get(a.history.pitching,'gamesPlayed')).slice(0,8);
 const squad=[...selected,...starters.map(p=>({...p,role:'SP'})),...relievers.map(p=>({...p,role:'RP'}))];
 // Include verified incoming major-league players in the projected 26 even
 // when the position-first heuristic would otherwise drop them. Keep roster
 // roles valid, using bench/like-position replacements wherever possible.
 for(const incoming of players.filter(p=>priorityIds.has(p.mlbId)&&!squad.some(x=>x.mlbId===p.mlbId))){
  const pit=pitchers(incoming),preferred=get(incoming.history.pitching,'gamesStarted')>=Math.max(3,get(incoming.history.pitching,'gamesPlayed')*.45)?'SP':'RP';
  const choices=squad.map((p,i)=>({p,i})).filter(({p})=>!priorityIds.has(p.mlbId)&&pitchers(p)===pit);
  if(!choices.length)throw Error('Acquisition exceeds roster capacity: '+incoming.name);
  const score=({p,i})=>pit?(p.role===preferred?100:0)-ratePlayer(p,p.role).ovr:
    (i>=9?48:0)+fit(incoming,p.role)*55-ratePlayer(p,p.role).ovr*.5;
  choices.sort((a,b)=>score(b)-score(a)||b.i-a.i);
  const {p,i}=choices[0];squad[i]={...incoming,role:p.role};
 }
 return squad;
}
export function validateRoster(data){
 if(data?.version!==1||data.season!==MLB_SEASON||!Array.isArray(data.teams)||data.teams.length!==30)throw Error('올바른 MLB 로스터가 아닙니다.');
 const ids=new Set();for(let i=0;i<30;i++){const team=data.teams[i];if(team.teamId!==MLB_TEAMS[i]||!Array.isArray(team.players)||team.players.length!==26)throw Error('MLB 26인 로스터 구성 오류');
  const roles=[...HITTER_SLOTS,...Array(5).fill('SP'),...Array(8).fill('RP')].sort().join(',');
  if(team.players.map(p=>p.role).sort().join(',')!==roles)throw Error('MLB 포지션 구성 오류');
  for(const p of team.players){if(!Number.isInteger(p.mlbId)||p.mlbId<=0||ids.has(p.mlbId)||typeof p.name!=='string'||!p.name||!p.history)throw Error('MLB 선수 데이터 오류');ids.add(p.mlbId);}
 }
 return data;
}
export async function fetchMLBRoster({fetcher=globalThis.fetch,onProgress=()=>{},priorityIds=new Set()}={}){
 onProgress('2026 MLB 시즌 기록 불러오는 중…',0);
 const statsPromise=Promise.all([statMap('hitting',fetcher),statMap('pitching',fetcher),statMap('fielding',fetcher).catch(()=>new Map())]);
 // Catch immediately so a parallel failure cannot become an unhandled rejection.
 statsPromise.catch(()=>{});
 let rows=await batch(MLB_TEAMS,id=>json('teams/'+id+'/roster',{rosterType:'40Man',season:MLB_SEASON,date:MLB_DATE,hydrate:'person'},fetcher).then(rosterRows),5,(n,len)=>onProgress('30구단 로스터 · '+n+'/'+len,Math.round(n/len*45)));
 if(rows.some(a=>a.length===0))throw Error('최신 40인 로스터를 받지 못했습니다.');
 const [hitting,pitching,fielding]=await statsPromise;
 const stats={hitting,pitching,fielding},assigned=new Set();
 // If a club has a short roster, its full-season list can supply real players not on any other 40-man roster.
 let provisional=rows.map(a=>a.map(x=>rawPlayer(x,null,stats)));
 const reserved=new Set(provisional.flatMap(a=>a.map(p=>p.mlbId)));
 const shortage=provisional.map((a,i)=>({i,needs:a.filter(p=>!pitchers(p)).length<13||a.filter(p=>pitchers(p)).length<13})).filter(x=>x.needs);
 for(const {i} of shortage){const extra=rosterRows(await json('teams/'+MLB_TEAMS[i]+'/roster',{rosterType:'fullSeason',season:MLB_SEASON,hydrate:'person'},fetcher));for(const x of extra)if(!reserved.has(Number(x.person.id))){rows[i].push(x);reserved.add(Number(x.person.id));}}
 const missing=[...new Set(rows.flatMap(a=>a.filter(x=>!x.person.birthDate||!x.person.batSide||!x.person.pitchHand).map(x=>Number(x.person.id))))];
 const chunks=Array.from({length:Math.ceil(missing.length/70)},(_,i)=>missing.slice(i*70,(i+1)*70));
 const bios=new Map();
 await batch(chunks,ids=>json('people',{personIds:ids.join(',')},fetcher).then(d=>{for(const p of d.people||[])bios.set(p.id,p);}),4,(n,len)=>onProgress('선수 상세 정보 · '+n+'/'+len,45+Math.round(n/len*35)));
 const teams=rows.map((a,i)=>{const players=a.map(x=>rawPlayer(x,bios.get(Number(x.person.id)),stats)).filter(p=>!assigned.has(p.mlbId));const selected=selectTeam(players,i,priorityIds);selected.forEach(p=>assigned.add(p.mlbId));return {teamId:MLB_TEAMS[i],players:selected};});
 const dataset=validateRoster({version:1,season:MLB_SEASON,asOf:MLB_DATE,source:'MLB Stats API',teams});onProgress('780명 로스터 준비 완료',100);return dataset;
}
function idb(){return new Promise((resolve,reject)=>{if(!globalThis.indexedDB){resolve(null);return;}const req=indexedDB.open('bd27-roster-cache',1);req.onupgradeneeded=()=>req.result.createObjectStore('rosters');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
async function cacheGet(){let db;try{db=await idb();if(!db)return null;return await new Promise((res,rej)=>{const r=db.transaction('rosters').objectStore('rosters').get(CACHE);r.onsuccess=()=>res(r.result||null);r.onerror=()=>rej(r.error);});}catch{return null;}finally{db?.close();}}
async function cachePut(data){let db;try{db=await idb();if(!db)return;await new Promise((res,rej)=>{const t=db.transaction('rosters','readwrite');t.objectStore('rosters').put(data,CACHE);t.oncomplete=res;t.onerror=rej;});}catch{}finally{db?.close();}}
function validateCurrentSnapshot(data){
 validateRoster(data);
 if(data.asOf!==MLB_DATE)throw Error('최신 오프시즌 선수단이 아닙니다.');
 return data;
}
let memory=null;
export async function loadMLBRoster(onProgress=()=>{}){
 if(memory)return memory;
 try{
  const r=await fetch('./data/mlb-roster-2026.json.gz?v=2',{cache:'force-cache'});
  if(r.ok){const buffer=await r.arrayBuffer();const bytes=new Uint8Array(buffer);
   const payload=bytes[0]===0x1f&&bytes[1]===0x8b?await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(new TextDecoder().decode(buffer));
   memory=validateCurrentSnapshot(payload);await cachePut(memory);onProgress('기본 MLB 로스터 준비 완료',100);return memory;}
 }catch{}
 try{const r=await fetch('./data/mlb-roster-2026.json?v=2',{cache:'force-cache'});if(r.ok){memory=validateCurrentSnapshot(await r.json());await cachePut(memory);onProgress('기본 MLB 로스터 준비 완료',100);return memory;}}catch{}
 try{const cached=await cacheGet();if(cached){memory=validateCurrentSnapshot(cached);onProgress('저장된 MLB 로스터 준비 완료',100);return memory;}}catch{}
 throw Error('최신 MLB 선수단 파일을 불러오지 못했습니다. 연결을 확인한 후 다시 시도해 주세요.');
}
export function mlbHeadshot(mlbId){return Number.isInteger(mlbId)&&mlbId>0?'https://img.mlbstatic.com/mlb-photos/image/upload/w_426,q_auto:best/v1/people/'+mlbId+'/headshot/silo/current.png':'';}
export function headshot(mlbId){const preloaded=photoURL(mlbId);if(preloaded)return preloaded;const espn=PLAYER_PHOTO_IDS[mlbId];return espn?'https://a.espncdn.com/i/headshots/mlb/players/full/'+espn+'.png':mlbHeadshot(mlbId);}
