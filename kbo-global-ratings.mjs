// The OVR scale is shared with MLB. KBO statistics are translated *before*
// applying MLB-style tools/quality weights; league-local ranks are not OVRs.
import {KBO_VERIFIED,KBO_VERIFIED_ALIASES,KBO_HI_PORTRAITS} from './kbo-verified-data.mjs?v=0.10.1';
import {POSITION_OVERRIDES,KBO_DATA} from './kbo-data.mjs?v=0.10.1';
export const KBO_RATING_REVISION=2;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),round=(x,a=25,b=99)=>Math.round(clamp(x,a,b)),arm=p=>['SP','RP'].includes(p.pos);
const skills=x=>round(65+(x-65)*1.24),norm=x=>round(65+(x-65)*1.08);
const prior=(v,n,base,w)=>(v+base*w)/(n+w);
const weights={2023:.30,2024:.35,2025:.65,2026:1};
const weighted=d=>{const s={};for(const [y,row] of Object.entries(d?.history||{}))for(const [k,v] of Object.entries(row))s[k]=(s[k]||0)+(weights[y]||0)*v;return s;};
const code=(p,t)=>{if(p.kboId)return Number(p.kboId);const origin=p.id>=100000&&p.id<110000?Object.keys(KBO_DATA)[Math.floor((p.id-100000)/1000)]:null;return KBO_VERIFIED_ALIASES[(origin||t)+':'+p.name]||KBO_VERIFIED_ALIASES[t+':'+p.name];};
export function verifiedKboPlayer(p,t){const id=code(p,t),d=KBO_VERIFIED[id];if(!d||d.name!==p.name.replace(/\(\d{4}\)$/,''))return null;return {id,...d};}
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
 if(d.birth){p.birth=d.birth;if(initial&&p.ageEstimated){p.age=2027-Number(d.birth.slice(0,4));p.ageEstimated=false;}}
 if(d.registration){p.registrationPosition=d.registration;const hand=arm(p)?d.registration.match(/([우좌])투/):d.registration.match(/([우좌양])타/);if(hand)p.hand=hand[1]==='좌'?'L':hand[1]==='양'?'S':'R';}
 if(d.history[2026])p.real2026={...d.history[2026]};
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
 if(p.kboCalibration===2)return;
 const old=p.ovr,newOvr=aaOverall(old,arm(p));
 p.ovr=newOvr;p.skills=aaSkills(p.skills,arm(p));p.potential=round(newOvr+Math.max(0,p.potential-old,Math.min(18,(29-p.age)*1.8)),newOvr,Math.max(newOvr,90));
 p.ratingScale='global-mlb';p.kboCalibration=2;
}
export function applyGlobalKboRatings(l,{initial=false}={}){
 if(l.ratingRevision===KBO_RATING_REVISION)return false;
 const previous=l.ratingRevision||0,migrated=!initial&&(l.season!==2027||l.day>0),seen=new Set();
 const apply=(p,t)=>{
  if(seen.has(p.id))return;seen.add(p.id);
  // MLB arrivals are already measured on the same global scale.
  if(p.universeTransfer||p.fromMLBId||p.mlbSourceId)return;
  if(!p.realName){
   // Existing fictional domestic prospects were generated at a higher
   // baseline. Preserve their simulated growth and reduce the old baseline once.
   if(previous===1&&p.originLeague==='KBO'&&p.quota==='domestic'&&p.kboCalibration!==2){
    const delta=arm(p)?-3:-5;p.ovr=round(p.ovr+delta,35,99);p.potential=round(p.potential+delta,p.ovr,99);
    p.skills=Object.fromEntries(Object.entries(p.skills).map(([key,v])=>[key,['velocity','stamina'].includes(key)?v:round(v+delta)]));p.kboCalibration=2;
   }
   return;
  }
  const d=verifiedKboPlayer(p,t);
  if(p.originLeague==='MLB'&&!d)return;
  // v0.10.0 saves already contain translated tools and corrected positions.
  // Apply the new curve directly to current ratings, without rerunning legacy
  // estimates, replacing historical stats, or resetting development.
  if(previous===1&&p.ratingScale==='global-mlb'){rebaseKboAARating(p);return;}
  attach(p,d,!migrated);fieldPosition(p,d,t);
  const old=p.ovr,oldPot=p.potential,oldPos=p.pos,result=evaluate(p,d);if(migrated&&arm(p)){p.pos=oldPos;p.primaryPos=oldPos;p.positions=[oldPos];}
  if(migrated){
   const target=aaOverall(result.ovr,arm(p)),delta=clamp(target-old,-26,0);
   p.ovr=round(old+delta,35,99);p.skills=Object.fromEntries(Object.entries(p.skills).map(([key,v])=>[key,['velocity','stamina'].includes(key)?v:round(v+delta*(['speed','fielding'].includes(key)?.25:.65))]));
   p.potential=round(oldPot+delta,p.ovr,99);p.kboCalibration=2;
  }else{
   p.ovr=result.ovr;p.skills=result.skills;p.potential=round(p.ovr+clamp((29-p.age)*1.8,1,20),p.ovr,Math.max(p.ovr,90));rebaseKboAARating(p);
  }
  p.ratingSource=result.source;p.ratingScale='global-mlb';
  if(arm(p)){p.primaryPos=p.pos;p.positions=[p.pos];if(initial&&!p.pitchArsenal)p.repertoire=p.pos==='SP'?[0,1,3,4]:[0,1,3];}
 };
 for(const t of l.teams)for(const p of [...t.roster,...t.reserve])apply(p,t.abbr);
 for(const p of l.freeAgents||[])apply(p,l.teams[p.fa?.from]?.abbr||p.from);
 for(const p of l.office?.abroad||[])apply(p,l.teams[p.abroad?.from]?.abbr);
 for(const p of l.draft?.pool||[])apply(p,null);
 l.ratingRevision=KBO_RATING_REVISION;return true;
}
