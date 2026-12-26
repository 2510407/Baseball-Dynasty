import {KBO_PITCH_DATA} from './kbo-pitch-data.mjs?v=0.11.0';
import {PITCH_DATA} from './pitch-data.mjs?v=0.11.0';
import {pitchTypes,gradeArsenal,buildPitchProfile} from './pitch-model.mjs?v=0.11.0';
export const KBO_PITCH_REVISION=1;
const codeIndex=Object.fromEntries(pitchTypes.map((p,i)=>[p.code,i]));
codeIndex.FA=0;
const hard=new Set(['FF','SI','FC','FA']);
const round=x=>Math.round(x*10)/10;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
export const kmhToMph=kmh=>round(kmh/1.609344);
const isArm=p=>p&&['SP','RP'].includes(p.pos);
function hash(key){
 let h=2166136261;for(const char of String(key)){h=Math.imul(h^char.charCodeAt(0),16777619)>>>0;}h=Math.imul(h^(h>>>16),0x85ebca6b)>>>0;h=Math.imul(h^(h>>>13),0xc2b2ae35)>>>0;return (h^(h>>>16))>>>0;
}
const unit=(key)=>hash(key)/4294967296;
function estimate(p){
 // Fit 2026 KBO roster primary hard-pitch distributions by role and handedness.
 // Deliberately independent of OVR. No real tracked values are implied.
 const key=p.kboId||p.photoKboId||p.fromKboId||p.id||p.name;
 const left=p.hand==='L',starter=p.pos==='SP';
 const mean=left?(starter?89.4:89.4):(starter?91.1:90.5);
 const sd=left?(starter?1.3:2.3):(starter?2.9:2.0);
 const z=Math.sqrt(-2*Math.log(Math.max(unit(key+':a'),1e-9)))*Math.cos(2*Math.PI*unit(key+':b'));
 const velo=round(clamp(mean+sd*z-Math.max(0,(p.age||27)-34)*.12,80,97.5));
 const main=unit(key+':main')<.22?1:0;
 const breaking=unit(key+':break')<.25?7:3;
 const offspeed=left||unit(key+':off')<.5?4:10;
 const fourth=unit(key+':fourth')<.55?5:2;
 const types=starter?[main,breaking,offspeed,fourth]:[main,breaking,offspeed];
 const usages=starter?[46,25,18,11]:[58,29,13];
 // Real KBO 2026 average speed differentials (mph), relative to four-seam.
 const diffs={0:0,1:-1.1,2:-4.3,3:-8.1,4:-10.3,5:-15.5,7:-10.8,10:-8.1};
 const arsenal=types.map((type,i)=>({type,mph:round(velo+(diffs[type]??pitchTypes[type].speed)-(diffs[main]||0)),usage:usages[i]}));
 return {velocity:velo,pitchArsenal:gradeArsenal(arsenal,p.skills),repertoire:types,pitchSource:{type:'kbo-estimated',season:null}};
}
export function applyKboPitchProfile(p){
 if(!isArm(p)||!p.skills)return false;
 const id=p.kboId||p.photoKboId,source=id&&KBO_PITCH_DATA[id];
 let result;
 if(source&&(p.realName||p.fromKboId!=null||p.kboId||p.photoKboId)){
  const rows=source.pitches.filter(([code,kmh,n])=>codeIndex[code]!==undefined&&Number.isFinite(kmh)&&n>0);
  const total=rows.reduce((s,r)=>s+r[2],0);
  if(total){
   // Most frequently used actual hard pitch, not the maximum recorded pitch.
   const main=rows.find(r=>hard.has(r[0]))||rows.reduce((a,b)=>a[1]>b[1]?a:b);
   const arsenal=rows.map(([code,kmh,n])=>({type:codeIndex[code],mph:kmhToMph(kmh),usage:round(n/total*100),pitchCount:n}));
   result={velocity:kmhToMph(main[1]),pitchArsenal:gradeArsenal(arsenal,p.skills),repertoire:arsenal.map(x=>x.type),pitchSource:{type:'kbo-pbp',season:source.year,pitchCount:source.n,represented:total}};
  }
 }
 if(!result&&p.pitchSource?.type==='statcast'&&p.pitchArsenal?.length)return false;
 const mlbId=p.mlbId||p.photoMlbId;
 if(!result&&mlbId&&PITCH_DATA[mlbId]?.pitches?.length)result=buildPitchProfile({...p,mlbId},p.pos,p.skills);
 if(!result)result=estimate(p);
 p.skills.velocity=result.velocity;p.pitchArsenal=result.pitchArsenal;p.repertoire=result.repertoire;p.pitchSource=result.pitchSource;
 return true;
}
export function upgradeKboPitchers(l){
 if(l.pitchRevision===KBO_PITCH_REVISION)return false;
 for(const p of [...l.teams.flatMap(t=>[...t.roster,...(t.reserve||[])]),...(l.freeAgents||[]),...(l.office?.abroad||[])])applyKboPitchProfile(p);
 l.pitchRevision=KBO_PITCH_REVISION;
 return true;
}
