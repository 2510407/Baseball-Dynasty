// The OVR scale is shared with MLB. KBO statistics are translated *before*
// applying MLB-style tools/quality weights; league-local ranks are not OVRs.
import {KBO_VERIFIED,KBO_VERIFIED_ALIASES,KBO_HI_PORTRAITS} from './kbo-verified-data.mjs?v=0.10.4';
import {POSITION_OVERRIDES,KBO_DATA} from './kbo-data.mjs?v=0.10.4';
import {KBO_PROFILE_UPDATES,KBO_MAJOR_UPDATES,KBO_FUTURES_HISTORY,KBO_EXTRA_ALIASES,KBO_FOREIGN_BIRTH} from './kbo-rating-evidence.mjs?v=0.10.4';
import {FOREIGN_DEALS} from './kbo-winter-data.mjs?v=0.10.4';
export const KBO_RATING_REVISION=3;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),round=(x,a=25,b=99)=>Math.round(clamp(x,a,b)),arm=p=>['SP','RP'].includes(p.pos);
const skills=x=>round(65+(x-65)*1.24),norm=x=>round(65+(x-65)*1.08);
const prior=(v,n,base,w)=>(v+base*w)/(n+w);
const weights={2023:.30,2024:.35,2025:.65,2026:1};
const weighted=d=>{const s={};for(const [y,row] of Object.entries(d?.history||{}))for(const [k,v] of Object.entries(row))s[k]=(s[k]||0)+(weights[y]||0)*v;return s;};
const baseName=n=>String(n||'').replace(/\(\d{4}\)$/,'');
const originalClub=p=>{const id=p.fromKboId??p.id;return id>=100000&&id<110000?Object.keys(KBO_DATA)[Math.floor((id-100000)/1000)]:null;};
const known=(id)=>{const d=KBO_VERIFIED[id],profile=KBO_PROFILE_UPDATES[id],history=KBO_MAJOR_UPDATES[id];return d||profile?{...(d||{fielding:[],history:{}}),...profile,history:{...(d?.history||{}),...(history||{})},futuresHistory:KBO_FUTURES_HISTORY[id]||{},id:Number(id)}:null;};
export function verifiedKboPlayer(p,t){
 const origin=originalClub(p),expectedYear=p.name?.match(/\((\d{4})\)$/)?.[1];
 const alias=key=>KBO_EXTRA_ALIASES[key]||KBO_VERIFIED_ALIASES[key];
 for(const id of [alias((origin||t)+':'+p.name),p.kboId,alias(t+':'+p.name)]){
  if(!id)continue;const d=known(id);if(!d||d.name!==baseName(p.name)||expectedYear&&d.birth&&d.birth.slice(0,4)!==expectedYear)continue;return d;
 }return null;
}
const winterYears=new Map(Object.entries(FOREIGN_DEALS).flatMap(([team,rows])=>rows.map(([name,,,,,,birth])=>[team+':'+name,birth])));
const uniqueWinterYears=new Map();for(const [key,y] of winterYears){const name=key.split(':')[1];if(!uniqueWinterYears.has(name))uniqueWinterYears.set(name,y);else if(uniqueWinterYears.get(name)!==y)uniqueWinterYears.set(name,null);}
export function correctKboAge(p,d,season,t){
 if(!p.realName&&p.fromKboId==null||p.universeTransfer||p.mlbSourceId)return false;
 let source=null,year=null,fullBirth=false;
 const foreign=p.quota&&p.quota!=='domestic'?KBO_FOREIGN_BIRTH[p.name]:null;
 const birth=d?.birth||foreign?.birth||p.birth||p.birthDate;
 if(/^\d{4}-\d{2}-\d{2}$/.test(birth||'')){year=Number(birth.slice(0,4));source=d?.birth?'KBO official birth date':foreign?.birth?(foreign.source||'MLB Stats API')+' official birth date':p.ageSource||'recorded birth date';p.birth=birth;p.birthDate=birth;fullBirth=true;}
 else if(p.quota&&p.quota!=='domestic'&&(year=winterYears.get(t+':'+p.name)||uniqueWinterYears.get(p.name))){source='2027 winter roster birth year';}
 else {const suffix=p.name?.match(/\((\d{4})\)$/)?.[1];if(suffix){year=Number(suffix);source='verified roster birth year';}}
 if(!Number.isInteger(year)||year<1970||year>season-16)return false;
 p.birthYear=year;p.age=season-year-(fullBirth&&birth.slice(5)>'03-30'?1:0);p.ageEstimated=!fullBirth;p.ageKnown=true;p.ageSource=source;
 if(d?.entryYear&&p.quota==='domestic'){p.debutYear??=d.entryYear;if(p.serviceEstimated&&season===2027&&p.faCount===0&&!p.fa){p.service=Math.min(p.service??0,Math.max(0,season-d.entryYear));}}
 if(d?.height&&p.quota){p.height=d.height;p.weight=d.weight;}
 return true;
}
const registered=d=>d?.registration?.startsWith('내야수')?'IF':d?.registration?.startsWith('외야수')?'OF':d?.registration?.startsWith('포수')?'C':null;
function fieldPosition(p,d,t){
 if(arm(p))return;
 let pos=registered(d),field=d?.fielding||[],votes={},actual={};
 for(const [year,slot,g,gs,outs] of field){if(slot==='P'||!outs)continue;votes[slot]=(votes[slot]||0)+outs*(weights[year]||0);actual[slot]=(actual[slot]||0)+outs;}
 const ordered=Object.keys(votes).sort((a,b)=>votes[b]-votes[a]);
 const override=p.name==='정은원'?'2B':null;
 if(override&&d?.id===68743)pos=override;
 else if(ordered.length)pos=ordered[0];
 else if(POSITION_OVERRIDES[p.name])pos=POSITION_OVERRIDES[p.name];
 else if(!pos){const origin=p.id>=100000&&p.id<110000?Object.keys(KBO_DATA)[Math.floor((p.id-100000)/1000)]:null;const entry=KBO_DATA[origin||t];const name=p.name;if(entry?.IF.split(/\s+/).includes(name))pos='IF';else if(entry?.OF.split(/\s+/).includes(name))pos='OF';else pos=p.pos;}
 p.pos=p.primaryPos=pos||p.pos;
 p.positions=[...new Set([p.pos,...ordered.filter(k=>actual[k]>=Math.max(30,(actual[ordered[0]]||0)*.10))])];
 p.positionSource=ordered.length?'KBO fielding 2023–2026':p.pos==='IF'||p.pos==='OF'?'KBO registration / detail unverified':POSITION_OVERRIDES[p.name]?'scouting position':'registration / estimated';
}
function attach(p,d,initial){
 if(!d)return;
 p.kboId=d.id;
 if(d.birth)p.birth=d.birth;
 if(d.registration){p.registrationPosition=d.registration;const hand=arm(p)?d.registration.match(/([우좌])투/):d.registration.match(/([우좌양])타/);if(hand)p.hand=hand[1]==='좌'?'L':hand[1]==='양'?'S':'R';}
 if(d.history[2026])p.real2026={...d.history[2026]};
 if(d.entryYear)p.debutYear??=d.entryYear;
 if(p.photoSource==='club'||p.photoSource==='naver')return;
 const hi=KBO_HI_PORTRAITS[d.id],official='https://6ptotvmi5753.edge.naverncp.com/KBO_IMAGE/person/middle/';
 const low=[2026,2025,2024].map(y=>official+y+'/'+d.id+'.jpg');
 if(hi){p.photo=hi;p.photoFallback=low.join('|');p.photoQuality='high';}
 else if(!p.photo){p.photo=low[0];p.photoFallback=low.slice(1).join('|');p.photoQuality='official';}
 else if(!p.photoQuality)p.photoQuality=p.photo?.includes('/mlb-photos/')?'high':'official';
}
function evaluate(p,d){
 const s=weighted(d),pitch=arm(p),n=pitch?(s.IPouts||0)/3:s.PA||0;
 // Measured MLB-equivalent translation, a conservative scouting model rather
 // than an asserted empirical conversion. Regress small samples toward the
 // below-MLB replacement prior before the identical rating weights.
 if(pitch&&n>=8){
  const ip=n,k9=prior((s.K||0)*9*.88,ip,6.6,38),bb9=prior((s.BB||0)*9+ip*.48,ip,3.85,38),hr9=prior((s.HR||0)*9+ip*.36,ip,1.42,45),
    er=prior((s.ER||0)*9+ip*.9,ip,5.1,50),h9=prior((s.H||0)*9+ip*.68,ip,9.45,50);
  const stuff=66+(k9-8.4)*5.8+(4.25-er)*2.2,command=66+(3.3-bb9)*10,movement=65+(1.1-hr9)*23+(4.25-er)*3.5,h=65+(8.5-h9)*10,k=65+(k9-8.4)*7;
  const actualIP=s.IPouts/3,avgIP=actualIP/Math.max(1,s.G);
  if(avgIP>=3.2&&s.G>=6&&!(s.SV>=8||s.HLD>=10))p.pos='SP';else if(avgIP<2.6||s.SV>=8||s.HLD>=10)p.pos='RP';
  p.primaryPos=p.pos;p.positions=[p.pos];
  const stamina=round(p.pos==='SP'?73+clamp(avgIP-4,-4,3)*6:38+clamp(avgIP-1,-1,2)*11);
  const raw=stuff*.31+command*.26+movement*.28+h*.15,quality=(p.pos==='SP'?74:72)+(raw-65)*(p.pos==='SP'?1.46:1.32)+(clamp(ip/(p.pos==='SP'?240:110),0,1)-.42)*4+(p.pos==='SP'?clamp((stamina-76)*.14,-3,3):0);
  const same=p.hand==='L'?'L':'R';
  return {ovr:round(quality,43,88),skills:{...p.skills,stuff:skills(stuff),command:skills(command),movement:skills(movement),h9:norm(h),h9L:norm(h+(same==='L'?3:-2)),h9R:norm(h+(same==='R'?3:-2)),k9:norm(k),k9L:norm(k+(same==='L'?3:-2)),k9R:norm(k+(same==='R'?3:-2)),bb9:norm(command),hr9:norm(65+(1.1-hr9)*25),pitchClutch:65,stamina},source:'KBO 2024–26 translated'};
 }
 if(!pitch&&n>=20){
  const ab=s.AB||0,pa=n,avg=prior((s.H||0)-ab*.033,ab,.222,110),iso=prior(((s.D2||0)+2*(s.D3||0)+3*(s.HR||0))*.80,ab,.103,110),
    bb=prior((s.BB||0)*.88,pa,.071,125),k=prior((s.K||0)+pa*.045,pa,.245,125),sb=prior(s.SB||0,pa,.018,125);
  let f=0,e=0;for(const [y,pos,g,gs,outs,err,po,a] of d?.fielding||[]){if(pos==='P')continue;const w=weights[y]||0;f+=w*(err+po+a);e+=w*err;}
  const fieldRate=prior(e,f,.022,140),contact=66+(avg-.248)*350+(.225-k)*65,power=65+(iso-.160)*205,discipline=65+(bb-.083)*260+(.225-k)*65,speed=61+(sb-.022)*380+(['CF','SS','2B'].includes(p.pos)?5:0),fielding=65+(.018-fieldRate)*650+(['C','CF','SS'].includes(p.pos)?2:0)-3;
  const raw=contact*.29+power*.32+discipline*.19+speed*.08+fielding*.12,quality=74+(raw-65)*1.56+(clamp(pa/750,0,1)-.42)*5;
  const split=side=>p.hand===side?-3:p.hand==='S'?0:2;
  return {ovr:round(quality,43,88),skills:{contact:skills(contact),power:skills(power),discipline:skills(discipline),speed:skills(speed),fielding:skills(fielding),contactL:skills(contact+split('L')),contactR:skills(contact+split('R')),powerL:skills(power+split('L')),powerR:skills(power+split('R')),vision:norm(65+(.225-k)*230),clutch:62},source:'KBO 2024–26 translated'};
 }
 const delta=p.quota==='foreign'?8:p.quota==='asia'?13:12,ovr=round(p.ovr-delta,43,p.quota==='foreign'?77:70);
 return {ovr,skills:Object.fromEntries(Object.entries(p.skills).map(([k,v])=>[k,k==='velocity'||k==='stamina'?v:round(v-(p.ovr-ovr))])),source:'scouting estimate / limited record'};
}
// Re-anchor to the actual in-game farm grade distributions. AA averages about
// 56 OVR, AAA about 60. KBO's established starters can exceed AA, but the
// ordinary bench is below that level and only elite talent reaches the 70s.
const aaOverall=(ovr,pitch)=>pitch?round(56+(ovr-60)*.85,35,84):round(52+(ovr-61)*.83,35,84);
const hitterAdjustment={contact:6,contactL:6,contactR:6,power:3,powerL:3,powerR:3,discipline:6,vision:5,clutch:5,fielding:3,speed:2};
const pitcherAdjustment={stuff:2,command:3,movement:3,h9:2,h9L:2,h9R:2,k9:2,k9L:2,k9R:2,bb9:3,hr9:3,pitchClutch:3};
function aaSkills(s,pitch){const adjustments=pitch?pitcherAdjustment:hitterAdjustment;return Object.fromEntries(Object.entries(s).map(([key,v])=>{const compress=key==='speed'||key==='fielding'?0:pitch?.12:.28;return [key,typeof v==='number'&&adjustments[key]?round(v-adjustments[key]-Math.max(0,v-60)*compress):v];}));}
export function rebaseKboAARating(p){
 if(p.kboCalibration>=2)return;
 const old=p.ovr,newOvr=aaOverall(old,arm(p));
 p.ovr=newOvr;p.skills=aaSkills(p.skills,arm(p));p.potential=round(newOvr+Math.max(0,p.potential-old,Math.min(18,(29-p.age)*1.8)),newOvr,Math.max(newOvr,90));
 p.ratingScale='global-mlb';p.kboCalibration=2;
}
// First-team and Futures evidence are kept on separate levels. Avoid double
// penalizing players with only a handful of major-league opportunities.
const sample=(d,pitch)=>{const s=weighted(d);return pitch?(s.IPouts||0)/3:s.PA||0;};
function futuresSignal(d,pitch){
 const s=weighted({history:d?.futuresHistory}),n=pitch?(s.IPouts||0)/3:s.PA||0;
 if(!n)return {n:0,delta:0};
 if(pitch){const era=(s.ER||0)*9/n,kbb=((s.K||0)-(s.BB||0))*9/n;
  return {n,delta:clamp((4.8-era)*.9+(kbb-3)*.55,-4,4)*n/(n+45)};}
 const obp=((s.H||0)+(s.BB||0)+(s.HBP||0))/n,slg=(s.TB||((s.H||0)+(s.D2||0)+2*(s.D3||0)+3*(s.HR||0)))/Math.max(1,s.AB||0);
 return {n,delta:clamp((obp+slg-.715)*18,-4,4)*n/(n+140)};
}
function scoutingTools(p,ovr){
 const s={...p.skills},pit=arm(p),pos=p.pos;
 const bias=pit?{stuff:2,command:-1,movement:0,h9:0,h9L:0,h9R:0,k9:2,k9L:2,k9R:2,bb9:-1,hr9:0,pitchClutch:0}:
 {contact:1,contactL:0,contactR:1,power:['1B','DH'].includes(pos)?3:-1,powerL:0,powerR:0,discipline:0,vision:0,clutch:0,speed:['CF','SS','2B','OF'].includes(pos)?7:['C','1B'].includes(pos)?-6:0,fielding:['C','CF','SS','2B'].includes(pos)?4:0};
 for(const [k,v] of Object.entries(bias))s[k]=round(ovr+v);
 if(!pit){s.contactL=round(s.contact+(p.hand==='L'?-2:1));s.contactR=round(s.contact+(p.hand==='R'?-2:1));s.powerL=round(s.power+(p.hand==='L'?-2:1));s.powerR=round(s.power+(p.hand==='R'?-2:1));}
 if(pit&&!Number.isFinite(s.stamina))s.stamina=pos==='SP'?67:39;
 return s;
}
function rateEvidence(p,d,season){
 const pitch=arm(p),n=sample(d,pitch),played=Object.values(d?.history||{}).some(x=>(x.G||0)>0)||(d?.fielding||[]).some(x=>x[2]>0);
 const future=futuresSignal(d,pitch),age=p.age-(season-2027),draft=d?.draftRound||99,early=age<=23&&draft<=3?(draft===1?2.7:draft===2?1.7:1):0;
 // 1군 경험은 별도의 증거다. 퓨처스 성적은 낮은 레벨의 사전평가에만 반영한다.
 const priorRating=(played?(pitch?52.5:51.8):(pitch?47:46))+(played?.65:1)*future.delta+early-(age>=35?1.5:0);
 const base=round(priorRating,played?48:42,played?58:pitch?52:51);
 const measured=pitch?n>=8:n>=20;
 const evalPlayer={...p,skills:{...p.skills}};
 const result=measured?evaluate(evalPlayer,d):null;
 // For substantial samples preserve the calibrated AA/AAA anchor of v2;
 // for small samples shrink toward a scouting prior instead of imposing a
 // second league penalty and a random missing-record penalty.
 const reliability=measured?clamp(n/(n+(pitch?43:130))*1.35,0,1):0;
 const target=result?aaOverall(result.ovr,pitch):base;
 const floor=played?(pitch?49:48):(pitch?42:41),ceiling=played?84:pitch?52:51;
 const ovr=round(base*(1-reliability)+target*reliability,floor,ceiling);
 const priorTools=scoutingTools(p,base),measuredTools=result?aaSkills(result.skills,pitch):priorTools;
 const skills={...priorTools};
 for(const [key,v] of Object.entries(measuredTools))if(typeof v==='number'&&!['velocity','stamina'].includes(key)&&Number.isFinite(priorTools[key]))skills[key]=round(priorTools[key]*(1-reliability)+v*reliability);
 if(pitch&&result&&Number.isFinite(result.skills.stamina))skills.stamina=result.skills.stamina;
 // Correct overly-low headline grade and underlying ability together.
 const shift=ovr-Math.round(base*(1-reliability)+target*reliability);
 for(const key of Object.keys(skills))if(typeof skills[key]==='number'&&!['velocity','stamina'].includes(key))skills[key]=round(skills[key]+shift);
 const youth=clamp((29-age)*1.7,1,19),bonus=age<=23?(draft===1?7:draft===2?4:draft===3?2:0):0;
 const potential=round(ovr+youth+bonus,ovr,Math.max(ovr,90));
 return {ovr,skills,potential,position:evalPlayer.pos,source:played?'KBO 1군 translated · 표본 보정':future.n?'KBO Futures translated · scouting':'KBO scouting · 미확인 기록',evidence:{major:pitch?Math.round(n*3)/3:Math.round(n),futures:pitch?Math.round(future.n*3)/3:Math.round(future.n),unit:pitch?'IP':'PA',firstTeam:played,reliability:Math.round(reliability*100),draftRound:d?.draftRound??null}};
}
// Update a real player's starting grade once. Preserve the season progression
// relative to the former measured baseline when that baseline is calculable.
export function migrateKboEvidencePlayer(p,t,season,{initial=false,previous=2}={}){
 const d=verifiedKboPlayer(p,t),originalAge=p.age,oldOvr=p.ovr,oldPot=p.potential;
 if(p.universeTransfer||p.fromMLBId||p.mlbSourceId||(!p.realName&&p.fromKboId==null))return false;
 if((p.originLeague==='MLB'||p.fromKboId!=null)&&!d)return false;
 if(p.kboCalibration===3){return correctKboAge(p,d,season,t);}
 correctKboAge(p,d,season,t);
 const existed=p.kboId,oldData=KBO_VERIFIED[existed||d?.id];
 if(d)attach(p,d,initial);if(initial||previous<1)fieldPosition(p,d,t);
 const local=p.quota==='domestic'||p.fromKboId!=null&&p.originLeague==='KBO';
 if(!local&&!d){
  if(previous<2){const result=evaluate(p,null);p.ovr=result.ovr;p.skills=result.skills;rebaseKboAARating(p);}
  p.kboCalibration=3;return true;
 }
 const years=Math.max(0,season-2027),measuredOld=oldData&&sample(oldData,arm(p))>=(arm(p)?8:20);
 let growth=0;
 if(years>0||p.fromKboId!=null){
  let baseline;
  if(measuredOld){const tmp={...p,skills:{...p.skills}};const old=evaluate(tmp,oldData);baseline=aaOverall(old.ovr,arm(tmp));}
  else baseline=arm(p)?50:45;
  const limit=Math.max(2,years*3+2);growth=clamp(oldOvr-baseline,-limit,limit);
 }
 if(!local){
  // International veterans with existing 1군 records keep the global AA scale.
  // Only newly recovered records are recalculated; no second compression.
  if(initial||previous<2||!measuredOld&&d){const tmp={...p,skills:{...p.skills}},result=evaluate(tmp,d);p.ovr=round(aaOverall(result.ovr,arm(tmp))+growth,43,84);p.skills=aaSkills(result.skills,arm(tmp));p.potential=round(p.ovr+clamp((29-p.age)*1.8,1,20),p.ovr,Math.max(p.ovr,90));if(initial&&arm(p)){p.pos=tmp.pos;p.primaryPos=p.pos;p.positions=[p.pos];}}
  p.kboCalibration=3;return true;
 }
 const next=rateEvidence(p,d,season);
 if(initial&&arm(p)&&next.position){p.pos=next.position;p.primaryPos=p.pos;p.positions=[p.pos];if(!p.pitchArsenal)p.repertoire=p.pos==='SP'?[0,1,3,4]:[0,1,3];}
 const delta=next.ovr+growth; p.ovr=round(delta,35,97);
 let newPot=next.potential;
 if(years>0){const ageAdjustment=(originalAge-p.age);newPot=clamp(Math.max(next.ovr,oldPot+next.ovr-(oldOvr-growth)+clamp(ageAdjustment*.7,-8,8)),next.ovr,Math.max(next.ovr,90));}
 p.potential=round(Math.max(p.ovr,newPot),p.ovr,99);
 for(const [key,value] of Object.entries(next.skills))if(typeof value==='number'&&!['velocity','stamina'].includes(key))p.skills[key]=round(value+growth);
 if(initial&&arm(p)&&Number.isFinite(next.skills.stamina))p.skills.stamina=next.skills.stamina;
 p.ratingSource=next.source;p.ratingEvidence=next.evidence;p.ratingScale='global-mlb';p.kboBaseOvr=next.ovr;p.kboCalibration=3;return true;
}
export function applyGlobalKboRatings(l,{initial=false}={}){
 if(l.ratingRevision===KBO_RATING_REVISION)return false;
 const previous=l.ratingRevision||0,seen=new Set();
 const apply=(p,t)=>{
  if(seen.has(p.id))return;seen.add(p.id);
  if(!p.realName&&p.fromKboId==null){
   if(previous===1&&p.originLeague==='KBO'&&p.quota==='domestic'&&p.kboCalibration!==2){const delta=arm(p)?-3:-5;p.ovr=round(p.ovr+delta,35,99);p.potential=round(p.potential+delta,p.ovr,99);p.skills=Object.fromEntries(Object.entries(p.skills).map(([key,v])=>[key,['velocity','stamina'].includes(key)?v:round(v+delta)]));p.kboCalibration=2;}return;
  }
  // v0.10.0 legacy saves first receive the already-established v2 global scale.
  if(previous===1&&p.ratingScale==='global-mlb'&&p.kboCalibration!==2)rebaseKboAARating(p);
  migrateKboEvidencePlayer(p,t,l.season,{initial,previous});
 };
 for(const t of l.teams)for(const p of [...t.roster,...t.reserve])apply(p,t.abbr);
 for(const p of l.freeAgents||[])apply(p,l.teams[p.fa?.from]?.abbr||p.from);
 for(const p of l.office?.abroad||[])apply(p,l.teams[p.abroad?.from]?.abbr);
 for(const p of l.draft?.pool||[])apply(p,null);
 l.ratingRevision=KBO_RATING_REVISION;return true;
}
