// KBO's OVR uses the shared MLB scale. Potential is a scouting ceiling, not
// an automatic promotion to that rating. Keep initial OVR and stats untouched.
import {gradeArsenal} from './pitch-model.mjs?v=0.11.1';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const arm=p=>p.pos==='SP'||p.pos==='RP';
const all=t=>[...t.roster,...t.reserve];
export const KBO_DEVELOPMENT_REVISION=1;
function unit(key){
 let h=2166136261;for(const c of String(key))h=Math.imul(h^c.charCodeAt(0),16777619);
 h=Math.imul(h^(h>>>16),0x85ebca6b);return ((h^(h>>>13))>>>0)/4294967296;
}
export function draftTalent(r){
 const roll=r(),tier=roll<.60?[55,65]:roll<.90?[66,76]:roll<.99?[77,86]:[87,95];
 const potential=tier[0]+Math.floor(r()*(tier[1]-tier[0]+1));
 // Even the best prospects arrive well below established first-team stars.
 const ovr=Math.round(clamp(41+(potential-60)*.24+Math.max(0,potential-76)*.25+(r()+r()-1)*8,34,55));
 return {ovr,potential};
}
export function initializeKboPotential(p){
 if(p.kboDevelopmentRevision===KBO_DEVELOPMENT_REVISION)return false;
 p.kboDevelopmentRevision=KBO_DEVELOPMENT_REVISION;
 if(p.quota!=='domestic'||p.universeTransfer||p.mlbSourceId!=null)return true;
 const age=p.age,old=Math.max(p.ovr,p.potential||p.ovr);
 if(age<=27){
  const d=p.ratingEvidence||{},draft=d.draftRound||99;
  const pedigree=age<=24?(draft===1?5:draft===2?3:draft===3?1:0):0;
  const variance=(unit((p.kboId||p.id)+':kbo-pot')-.35)*10;
  const track=age<=24?clamp((p.ovr-53)*.35,-2,7):0;
  const target=p.ovr+Math.max(0,29-age)*1.65+pedigree+track+variance+2;
  // Veteran and established save ceilings are never lowered by migration.
  p.potential=Math.round(clamp(Math.max(old,target),p.ovr,Math.max(old,95)));
 }
 return true;
}
export function upgradeKboDevelopment(l){
 if(l.developmentRevision===KBO_DEVELOPMENT_REVISION)return false;
 const players=[...l.teams.flatMap(all),...(l.freeAgents||[]),...(l.office?.abroad||[]),...(l.draft?.pool||[]),...(l.draft?.pending||[]).map(x=>x.player)];
 for(const p of new Set(players))initializeKboPotential(p);
 l.developmentRevision=KBO_DEVELOPMENT_REVISION;return true;
}
function batting(s){return (s.H+s.BB+s.HBP)/Math.max(1,s.PA)+(s.H+s.D2+2*s.D3+3*s.HR)/Math.max(1,s.AB);}
function quality(s,pitch){return pitch?{era:27*s.ER/Math.max(1,s.IPouts),kbb:27*(s.KA-s.BBA)/Math.max(1,s.IPouts)}:{ops:batting(s)};}
const ZERO={PA:0,AB:0,H:0,BB:0,HBP:0,D2:0,D3:0,HR:0,IPouts:0,ER:0,KA:0,BBA:0};
export function developmentBenchmarks(players){
 const basis={};for(const key of ['stats','futuresStats']){
  const hitter={...ZERO},pitcher={...ZERO};
  for(const p of players){const s=p[key];if(!s)continue;const into=arm(p)?pitcher:hitter;for(const k of Object.keys(into))into[k]+=s[k]||0;}
  basis[key]={bat:hitter.PA>=500?quality(hitter,false):{ops:.710},arm:pitcher.IPouts>=300?quality(pitcher,true):{era:4.5,kbb:4.0}};
 }return basis;
}
function performance(p,basis,key){
 const pitch=arm(p),s=p[key]||ZERO,n=pitch?(s.IPouts||0)/3:s.PA||0;
 if(!n)return {score:0,weight:0};
 const q=quality({...ZERO,...s},pitch),ref=basis[key][pitch?'arm':'bat'];
 const raw=pitch?(ref.era-q.era)*.36+(q.kbb-ref.kbb)*.15:(q.ops-ref.ops)*5.5;
 return {score:clamp(raw,-1.4,1.4),weight:n/(n+(pitch?55:170))};
}
export function seasonPerformance(p,basis){
 const major=performance(p,basis,'stats'),minor=performance(p,basis,'futuresStats');
 return {score:major.score*major.weight+.55*minor.score*minor.weight*(1-major.weight),experience:clamp(major.weight+minor.weight*.7,0,1)};
}
// Annual development is evaluated BEFORE stats are archived. Stochastic
// rounding keeps small changes meaningful without an integer rounding trap.
export function developKboPlayer(p,r,year,basis){
 initializeKboPotential(p);const old=p.ovr,oldPot=p.potential,age=p.age;
 const {score,experience}=seasonPerformance(p,basis),gap=Math.max(0,oldPot-old);
 const youth=age<=22?1:age<=25?.82:age<=28?.46:0;
 let change;
 if(age<=28){
  const elite=Math.min(1.5,Math.max(0,(oldPot-74)*.075))*clamp(gap/14,0,1);
  const base=(Math.min(3.8,gap*.115)+elite)*youth*(.60+.40*experience);
  change=base+(r()-.52)*1.8+score*(.45+.20*youth)-(age>=26?.34:.25);
  if(age<=24&&oldPot>=77&&r()<.12)change+=1.1;
 }else if(age<=30)change=(r()-.55)*1.5+score*.55-.30;
 else change=-(.65+(age-31)*.25+r()*.95)+score*.40;
 // Exceptional seasons can revise a young player's scouting ceiling, but
 // most prospects keep their rating or lose it as their development window closes.
 let potChange=0;
 if(p.quota==='domestic'&&age<=26){
  const roll=r();
  if(score>.55&&experience>.40&&roll<.25)potChange=1+(score>.95?1:0);
  else if((score<-.45&&experience>.40&&roll<.28)||(age>=24&&gap>14&&roll<.16))potChange=-1;
 }else if(age>=31)potChange=age>=35?-2:-1;
 const whole=Math.floor(change),step=whole+(r()<change-whole?1:0);
 p.potential=Math.round(clamp(oldPot+potChange,old,Math.max(oldPot,95)));
 p.ovr=Math.round(clamp(old+step,35,Math.min(99,p.potential)));
 // Never make a healthy season lower OVR just by moving the scouting ceiling.
 p.potential=Math.round(clamp(oldPot+potChange,p.ovr,Math.max(oldPot,95)));
 const delta=p.ovr-old;
 if(delta){
  for(const [key,value] of Object.entries(p.skills||{}))if(Number.isFinite(value)&&key!=='velocity'&&key!=='stamina')p.skills[key]=clamp(value+delta,25,99);
  if(p.pitchArsenal?.length)p.pitchArsenal=gradeArsenal(p.pitchArsenal,p.skills);
 }
 p.kboDevelopmentHistory??=[];
 p.kboDevelopmentHistory.push({year,ovrFrom:old,ovr:p.ovr,potFrom:oldPot,potential:p.potential,major:arm(p)?Math.round((p.stats?.IPouts||0)/3):(p.stats?.PA||0),futures:arm(p)?Math.round((p.futuresStats?.IPouts||0)/3):(p.futuresStats?.PA||0)});
 p.kboDevelopmentHistory=p.kboDevelopmentHistory.slice(-12);
 return delta;
}
export function retentionValue(p){
 const upside=Math.max(0,p.potential-p.ovr),youth=clamp((29-p.age)/8,0,1);
 return p.ovr+upside*.38*youth+(p.age<=22?4:0)-Math.max(0,p.age-32)*.45;
}
