// Affiliate rosters, development and independent minor-league season.
export const FARM_VERSION=1;
export const MLB_IDS=[111,147,110,139,141,145,114,116,118,142,117,140,136,133,108,143,121,144,146,120,112,138,158,134,113,119,135,137,115,109];
export const LEVELS={11:'AAA',12:'AA',13:'HIGH-A',14:'SINGLE-A',16:'ROOKIE'};
const cap=(n,a,b)=>Math.min(b,Math.max(a,n)),pit=p=>['SP','RP'].includes(p.pos),avg=(a)=>a.length?a.reduce((s,n)=>s+n,0)/a.length:55;
const key=s=>String(s||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const rng=seed=>{let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};};
export const blankMinorStats=()=>({G:0,GS:0,PA:0,AB:0,H:0,D2:0,D3:0,HR:0,BB:0,K:0,HBP:0,R:0,RBI:0,SB:0,IPouts:0,ER:0,HA:0,BBA:0,KA:0,HRA:0,Pitches:0,W:0,L:0,SV:0,HLD:0});
let snapshot=null,rowsById=new Map();
export function farmSnapshot(){return snapshot;}
export function setFarmSnapshot(d){if(d?.teams?.length!==201||!d.teams.every(t=>MLB_IDS.includes(t.parent)&&LEVELS[t.level]&&Array.isArray(t.players)))throw Error('산하 구단 로스터 파일이 올바르지 않습니다.');snapshot=d;rowsById=new Map(d.teams.flatMap(a=>a.players.map(row=>[row[0],{row,level:a.level,teamId:a.id}])));return d;}
export async function loadFarmSnapshot(){
 if(snapshot)return snapshot;
 const manifest=await fetch(new URL('./data/farm-2026.json?v=1',import.meta.url)).then(r=>{if(!r.ok)throw Error('마이너리그 데이터 로드 실패');return r.json();});
 const chunks=await Promise.all(manifest.parts.map(async part=>{
  const response=await fetch(new URL('./data/'+part,import.meta.url),{cache:'force-cache'});if(!response.ok)throw Error('산하 구단 데이터 로드 실패');
  const b=await response.arrayBuffer();return new Uint8Array(b)[0]===31?new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(new TextDecoder().decode(b));
 }));
 const registry=await fetch(new URL("./data/reserve-photo-ids.json?v=1",import.meta.url),{cache:"force-cache"}).then(r=>r.ok?r.json():{}).catch(()=>({}));
 return setFarmSnapshot({...manifest,teams:chunks.flat(),registry});
}
export function minorPlayers(t){return [...(t.reserve||[]),...(t.farm||[])];}
export function affiliates(t){return t.affiliates||[];}
export function affiliateFor(t,p){
 const a=affiliates(t);return a.find(x=>x.id===p.minorTeamId)||a.find(x=>x.level===(p.minorLevel|| (t.reserve?.includes(p)?11:p.draftYear?16:14)))||a[0];
}
export function ensureMinorAssignments(t){for(const p of minorPlayers(t)){const a=affiliateFor(t,p);if(a){p.minorTeamId=a.id;p.minorLevel=a.level;}}}
function rate(row,level,season){
 const [id,name,rawPos,birth,bats,throws,height,weight,place,number,stat]=row;
 const r=rng(id),age=birth?Math.max(16,season-Number(birth.slice(0,4))):22;
 const baseline={11:61,12:55,13:49,14:44,16:37}[level],isP=rawPos==='P'||rawPos==='SP'||rawPos==='RP';
 const pos=isP?((stat?.[0]==='p'?stat[2]>=3&&stat[2]/Math.max(1,stat[1])>=.45:r()<.30)?'SP':'RP'):['C','1B','2B','3B','SS','LF','CF','RF','OF','DH','IF','UTIL'].includes(rawPos)?rawPos:'UTIL';
 const noise=()=>Math.round((r()-.5)*9),grade=x=>cap(Math.round(x+noise()),25,85);
 let skills;
 if(isP){
  const [,g=0,gs=0,ip=0,era=4.6,k9=8,bb9=4,hr9=1]=stat?.[0]==='p'?stat:[];
  const w=cap(ip/80,0,.8),k=(k9-8)*3.5*w,cmd=(4-bb9)*4*w,mov=(4.6-era)*2.8*w+(1-hr9)*4*w;
  skills={stuff:grade(baseline+k),command:grade(baseline+cmd),movement:grade(baseline+mov),stamina:grade(pos==='SP'?65+cap(ip/16,0,12):32),velocity:Math.round(88+r()*9)};
 }else{
  const [,pa=0,ba=.245,slg=.36,bb=.08,k=.24,sb=0]=stat?.[0]==='h'?stat:[];
  const w=cap(pa/250,0,.8);
  skills={contact:grade(baseline+(ba-.245)*130*w),power:grade(baseline+(slg-.36)*68*w),discipline:grade(baseline+((bb-.08)*95+(.24-k)*40)*w),speed:grade(49+Math.min(24,sb/1.6)*w),fielding:grade(baseline+3)};
 }
 const ovr=cap(Math.round(avg(isP?[skills.stuff,skills.command,skills.movement]:[skills.contact,skills.power,skills.discipline,skills.fielding,skills.speed*.7+baseline*.3])),30,83);
 const potential=cap(ovr+Math.round(Math.max(0,27-age)*1.8+r()*13),ovr,99);
 return {id,mlbId:id,name,pos,primaryPos:rawPos==='P'?pos:rawPos,age,ageKnown:!!birth,birthDate:birth,bats,throws,height,weight,birthPlace:place,number,hand:(isP?throws:bats)||'R',ovr,potential,skills,repertoire:isP?[0,1,3]:[],stats:blankMinorStats(),fatigue:0,contract:{status:'minor',salary:0,aav:0,cbt:0,service:0,faYear:null,endYear:null,source:'game',options:[],optionYears:3},serviceThisSeason:0};
}
export function upgradeFarm(l,d=snapshot){
 if(l.farmVersion===FARM_VERSION||!d||l.rosterData?.type!=='mlb')return false;
 const known=new Map(),names=new Map();
 const remember=(p,t)=>{if(p.mlbId)known.set(p.mlbId,{p,t});const k=key(p.name);if(!names.has(k))names.set(k,{p,t});else if(names.get(k)?.p!==p)names.set(k,null);};
 for(const t of l.teams)for(const p of [...t.roster,...minorPlayers(t)])remember(p,t);
 for(const p of l.market?.freeAgents||[])remember(p,null);
 for(const w of l.market?.waivers||[])remember(w.p,null);
 for(const t of l.teams){t.affiliates=d.teams.filter(a=>a.parent===MLB_IDS[t.id]).map(({players,...a})=>({...a,W:0,L:0,RS:0,RA:0,last:null,rotationIndex:0,lineup:[],rotation:[]})).sort((a,b)=>a.level-b.level||a.id-b.id);t.farm??=[];t.reserve??=[];}
 // Resolve real 40-man and FA identities before importing affiliate players.
 for(const {p,t} of [...names.values()].filter(Boolean)){const row=d.registry?.[key(p.name)];if(!p.realReserve||p.mlbId||!row||known.has(row[0]))continue;
  const [id,birth,bats,throws,height,weight,place]=row;Object.assign(p,{mlbId:id,birthDate:birth,bats,throws,height,weight,birthPlace:place});if(birth){p.age=l.season-Number(birth.slice(0,4));p.ageKnown=true;}known.set(id,{p,t});
 }
 for(const a of [...d.teams].sort((x,y)=>x.level-y.level||x.id-y.id)){
  const t=l.teams[MLB_IDS.indexOf(a.parent)];
  for(const row of a.players){
   const [id,name]=row,match=known.get(id)||names.get(key(name));
   if(match){const {p,t:owner}=match;if(!p.mlbId&&p.realReserve){p.mlbId=id;p.birthDate=row[3];p.bats=row[4];p.throws=row[5];p.height=row[6];p.weight=row[7];p.birthPlace=row[8];p.number=row[9];if(row[3]){p.age=l.season-Number(row[3].slice(0,4));p.ageKnown=true;}known.set(id,match);}
    if(owner===t&&!owner.roster.includes(p)&&!p.minorTeamId){p.minorTeamId=a.id;p.minorLevel=a.level;}continue;}
   const p=rate(row,a.level,l.season);p.minorTeamId=a.id;p.minorLevel=a.level;t.farm.push(p);remember(p,t);
  }
 }
 for(const t of l.teams)ensureMinorAssignments(t);
 l.farmVersion=FARM_VERSION;l.farmData={season:d.season,source:d.source,asOf:d.asOf,startDay:l.day};
 return true;
}
export function moveAffiliate(l,id,destination){
 const t=l.teams[l.userTeam],p=minorPlayers(t).find(p=>p.id===id),a=affiliates(t).find(x=>x.id===destination);
 if(!p||!a)return {ok:false,reason:'산하 팀 또는 선수를 확인하세요.'};
 if(p.injury)return {ok:false,reason:'부상 또는 재활 중인 선수는 이동할 수 없습니다.'};
 if(p.minorTeamId===a.id)return {ok:false,reason:'이미 해당 산하 팀에 소속되어 있습니다.'};
 p.minorTeamId=a.id;p.minorLevel=a.level;
 for(const club of affiliates(t)){club.lineup=club.lineup.filter(x=>x!==id);club.rotation=club.rotation.filter(x=>x!==id);}
 return {ok:true,reason:p.name+' → '+a.name};
}
export function minorDepth(t,a){
 const roster=minorPlayers(t).filter(p=>affiliateFor(t,p)?.id===a.id&&(!p.injury||p.injury.rehab>0&&p.injury.remaining===0)),bat=roster.filter(p=>!pit(p)).sort((x,y)=>y.ovr-x.ovr),arms=roster.filter(pit).sort((x,y)=>Number(y.pos==='SP')-Number(x.pos==='SP')||y.ovr-x.ovr);
 const order=(players,ids,n)=>[...ids.map(id=>players.find(p=>p.id===id)).filter(Boolean),...players.filter(p=>!ids.includes(p.id))].slice(0,n);
 const lineup=order(bat,a.lineup||[],9),rotation=order(arms,a.rotation||[],5);
 return {roster,lineup,rotation,bench:bat.filter(p=>!lineup.includes(p)),bullpen:arms.filter(p=>!rotation.includes(p))};
}
export function minorSwap(l,aid,id,target){
 const t=l.teams[l.userTeam],a=affiliates(t).find(x=>x.id===aid);if(!a)return false;const d=minorDepth(t,a),p=d.roster.find(p=>p.id===id),q=d.roster.find(p=>p.id===target);if(!p||!q||p===q||pit(p)!==pit(q))return false;
 const field=pit(p)?'rotation':'lineup',order=d[field].map(x=>x.id),i=order.indexOf(id),j=order.indexOf(target);if(i<0&&j<0)return false;if(i>=0&&j>=0)[order[i],order[j]]=[order[j],order[i]];else order[Math.max(i,j)]=i>=0?target:id;a[field]=order;return true;
}
function stat(p){return p.mstats??=blankMinorStats();}
function gameOffense(d,opp,r){
 const bat=d.lineup.slice();if(d.bench.length&&r()<.65&&bat.length)bat[Math.floor(r()*bat.length)]=d.bench[Math.floor(r()*d.bench.length)];
 const offense=avg(bat.map(p=>p.ovr)),defense=avg(opp.rotation.map(p=>p.ovr));let runs=0,hits=0,walks=0,ks=0,hrs=0;
 for(const p of bat){const s=stat(p);s.G++;const n=3+Math.floor(r()*3);for(let i=0;i<n;i++){s.PA++;if(r()<cap(.08+(p.skills.discipline-defense)*.001,.035,.15)){s.BB++;walks++;continue;}s.AB++;if(r()<cap(.225+(p.skills.contact-defense)*.003,.13,.37)){s.H++;hits++;if(r()<cap(.075+(p.skills.power-defense)*.002,.025,.17)){s.HR++;hrs++;s.R++;s.RBI++;runs++;}else if(r()<.24)s.D2++;else if(r()<.035)s.D3++;}else if(r()<cap(.30+(defense-p.skills.contact)*.004,.14,.55)){s.K++;ks++;}}}
 const extra=Math.max(0,Math.round((hits-hrs)*.36+walks*.28+(offense-defense)*.025+(r()-.5)*3));runs+=extra;
 for(let i=0;i<extra&&bat.length;i++){stat(bat[Math.floor(r()*bat.length)]).R++;stat(bat[Math.floor(r()*bat.length)]).RBI++;}
 return {runs,hits,walks,ks,hrs};
}
function pitchGame(a,d,off,won,r){
 if(!d.rotation.length)return;
 const starter=d.rotation[(a.rotationIndex||0)%d.rotation.length];a.rotationIndex=((a.rotationIndex||0)+1)%d.rotation.length;
 const pen=d.bullpen.map(p=>({p,score:(p.mstats?.IPouts||0)+r()*18})).sort((x,y)=>x.score-y.score).map(x=>x.p);
 const use=[starter,...pen.slice(0,Math.min(3,pen.length))],starterOuts=pen.length?cap(Math.round(14+(starter.skills.stamina-65)*.12+(r()-.5)*6-off.runs*.5),6,21):27;
 let left=27,remaining={ER:off.runs,HA:off.hits,BBA:off.walks,KA:off.ks,HRA:off.hrs};
 use.forEach((p,i)=>{const s=stat(p),outs=i===use.length-1?left:i===0?starterOuts:Math.max(1,Math.floor(left/(use.length-i)));if(!outs)return;s.G++;if(i===0)s.GS++;s.IPouts+=outs;s.Pitches+=outs*5;for(const k of Object.keys(remaining)){const v=i===use.length-1?remaining[k]:Math.min(remaining[k],Math.round(remaining[k]*outs/left));s[k]+=v;remaining[k]-=v;}left-=outs;});
 stat(starter)[won?'W':'L']++;
 if(won&&use.length>1&&off.runs<=3)stat(use.at(-1)).SV++;
}
export function advanceMinorDay(l){
 if(!l.farmVersion)return;
 const day=l.day,byLeague=new Map();
 for(const t of l.teams){ensureMinorAssignments(t);for(const a of affiliates(t)){const start=a.level===16?65:5,end=a.level===16?137:a.level===11?181:165;if(day<start||day>=end||(day-start)%7===0)continue;const arr=byLeague.get(a.leagueId)||[];arr.push({a,t,d:minorDepth(t,a)});byLeague.set(a.leagueId,arr);}}
 for(const [id,group] of byLeague){
  const r=rng((l.seed^l.season^Math.imul(day+1,1234567)^id)>>>0);group.sort((a,b)=>a.a.id-b.a.id);if(group.length%2)group.splice(day%group.length,1);
  if(group.length<2)continue;const fixed=group.shift(),offset=day%group.length,shifted=group.slice(offset).concat(group.slice(0,offset)),ordered=[fixed,...shifted];
  for(let i=0;i<ordered.length/2;i++){const x=ordered[i],y=ordered[ordered.length-1-i];if(!x.d.lineup.length||!y.d.lineup.length||!x.d.rotation.length||!y.d.rotation.length)continue;
   const xo=gameOffense(x.d,y.d,r),yo=gameOffense(y.d,x.d,r);if(xo.runs===yo.runs){const w=r()<.5?xo:yo;w.runs++;}
   const win=xo.runs>yo.runs;for(const [q,o,other,won] of [[x,xo,yo,win],[y,yo,xo,!win]]){q.a[won?'W':'L']++;q.a.RS+=o.runs;q.a.RA+=other.runs;q.a.last={day,other:q===x?y.a.id:x.a.id,score:[o.runs,other.runs]};pitchGame(q.a,q.d,other,won,r);}
  }
 }
}
export function resetMinorSeason(l){for(const t of l.teams){for(const a of affiliates(t)){a.W=a.L=a.RS=a.RA=0;a.last=null;a.rotationIndex=0;}for(const p of [...t.roster,...minorPlayers(t)]){if(p.mstats?.G){p.minorCareer??=[];p.minorCareer.push({year:l.season,team:t.id,affiliateId:p.minorTeamId,stats:p.mstats});if(p.minorCareer.length>5){const oldest=p.minorCareer.shift();p.minorCareerTotals??={};for(const [k,v] of Object.entries(oldest.stats))p.minorCareerTotals[k]=(p.minorCareerTotals[k]||0)+v;}}delete p.mstats;}ensureMinorAssignments(t);}if(l.farmData)l.farmData.startDay=0;}

// Delta-packed farm entries retain every changed field and derive immutable bios/initial ratings
// from the versioned bundled snapshot. Full JSON remains available for the exported backup.
export function compactFarmSave(l){
 if(!l.farmVersion||!snapshot)return l;
 const teams=l.teams.map(t=>({...t,farm:t.farm.map(p=>{
  const baseRow=rowsById.get(p.mlbId);if(!baseRow||p.id!==p.mlbId)return p;
  const base=rate(baseRow.row,baseRow.level,2027);base.minorTeamId=baseRow.teamId;base.minorLevel=baseRow.level;
  const delta={};for(const k of Object.keys(p))if(JSON.stringify(p[k])!==JSON.stringify(base[k]))delta[k]=p[k];
  const removed=Object.keys(base).filter(k=>!(k in p));return [p.mlbId,delta,removed];
 })}));return {...l,teams,farmPacked:1};
}
export function expandFarmSave(l){
 if(!l.farmPacked)return l;
 if(!snapshot)throw Error('산하 로스터 데이터가 준비되지 않았습니다.');
 for(const t of l.teams)t.farm=t.farm.map(p=>{
  if(!Array.isArray(p))return p;const [id,delta,removed]=p,b=rowsById.get(id);if(!b)throw Error('산하 선수 원본 데이터를 찾을 수 없습니다: '+id);
  const q=rate(b.row,b.level,2027);q.minorTeamId=b.teamId;q.minorLevel=b.level;for(const k of removed||[])delete q[k];return Object.assign(q,delta);
 });
 delete l.farmPacked;return l;
}
