import {PITCH_DATA} from './pitch-data.mjs?v=0.10.6';
// Keep the original seven indexes stable for old and fictional careers.
export const pitchTypes=[
 {code:'FF',name:'4-Seam',speed:0,move:-4,whiff:.015},
 {code:'SI',name:'Sinker',speed:-1,move:5,whiff:-.025},
 {code:'FC',name:'Cutter',speed:-4,move:3,whiff:.005},
 {code:'SL',name:'Slider',speed:-8,move:12,whiff:.055},
 {code:'CH',name:'Changeup',speed:-10,move:9,whiff:.045},
 {code:'CU',name:'Curveball',speed:-13,move:14,whiff:.04},
 {code:'FS',name:'Splitter',speed:-8,move:12,whiff:.065},
 {code:'ST',name:'Sweeper',speed:-10,move:15,whiff:.055},
 {code:'SV',name:'Slurve',speed:-11,move:14,whiff:.045},
 {code:'KN',name:'Knuckleball',speed:-18,move:20,whiff:.055},
 {code:'FO',name:'Forkball',speed:-11,move:13,whiff:.06},
 {code:'SC',name:'Screwball',speed:-12,move:14,whiff:.035},
 {code:'KC',name:'Knuckle Curve',speed:-13,move:15,whiff:.045},
 {code:'EP',name:'Eephus',speed:-28,move:18,whiff:-.035}
];
const codeIndex=Object.fromEntries(pitchTypes.map((p,i)=>[p.code,i]));
codeIndex.FA=0;
const hard=new Set(['FF','SI','FC','FA']);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const round=v=>Math.round(v*10)/10;
// Pitch-level command and break are conservative estimates using whole-player
// ratings, usage and pitch type, not falsely presented as tracked measurements.
export function gradeArsenal(arsenal,ratings){
 const baseControl=ratings?.command??65,baseBreak=ratings?.movement??65;
 return arsenal.map(x=>({...x,
  control:Math.round(clamp(baseControl+clamp((x.usage-25)*.12,-6,6),35,99)),
  breakRating:Math.round(clamp(baseBreak+clamp(pitchTypes[x.type].move*.55-3,-5,8),35,99))
 }));
}
export function buildPitchProfile(p,role,ratings){
 const source=PITCH_DATA[p.mlbId],rows=source?.pitches||[],types=new Map();
 for(const [code,mph,usage] of rows){const type=codeIndex[code];if(type===undefined||!Number.isFinite(mph)||mph<45||mph>108||!Number.isFinite(usage)||usage<=0)continue;
  const old=types.get(type);if(!old)types.set(type,{type,mph,usage,hard:hard.has(code)});
  else {old.mph=round((old.mph*old.usage+mph*usage)/(old.usage+usage));old.usage+=usage;old.hard=old.hard||hard.has(code);}
 }
 if(types.size){
  const data=[...types.values()].sort((a,b)=>b.usage-a.usage),total=data.reduce((s,x)=>s+x.usage,0);
  const velocity=round(Math.max(...(data.some(x=>x.hard)?data.filter(x=>x.hard):data).map(x=>x.mph)));
  const pitchArsenal=gradeArsenal(data.map(({type,mph,usage})=>({type,mph,usage:round(usage/total*100)})),ratings);
  return {velocity,pitchArsenal,repertoire:pitchArsenal.map(x=>x.type),pitchSource:{type:'statcast',season:source.season}};
 }
 // No verified pitch-tracking record: deterministic role/hand archetype, visibly labelled estimated.
 const id=Number(p.mlbId)||1,h=(Math.imul(id,2654435761)>>>0),left=(p.throws||p.hand)==='L';
 const velocity=round(clamp((role==='RP'?94.8:93.3)+(h%37-18)/10-(left?.6:0)-Math.max(0,(p.age||27)-32)*.15,87,99));
 const main=h%3===0?1:0,secondary=h%5===0?7:3,change=h%4===0?6:4,breaking=h%2===0?5:2;
 const indices=role==='SP'?[main,secondary,change,breaking]:[main,secondary,change];
 const usage=role==='SP'?[47,25,18,10]:[57,31,12];
 const pitchArsenal=gradeArsenal(indices.map((type,i)=>({type,mph:round(velocity+pitchTypes[type].speed-pitchTypes[main].speed),usage:usage[i]})),ratings);
 return {velocity,pitchArsenal,repertoire:indices,pitchSource:{type:'estimated',season:null}};
}
export function pickPitch(p,random){
 if(p.pitchArsenal?.length){
  const entries=p.pitchArsenal.filter(x=>pitchTypes[x.type]&&Number.isFinite(x.mph)&&x.usage>0);
  if(entries.length){let value=random()*entries.reduce((sum,x)=>sum+x.usage,0);for(const x of entries){value-=x.usage;if(value<=0)return {pitch:pitchTypes[x.type],mph:x.mph,control:x.control,breakRating:x.breakRating};}const x=entries.at(-1);return {pitch:pitchTypes[x.type],mph:x.mph,control:x.control,breakRating:x.breakRating};}
 }
 const list=p.repertoire?.length?p.repertoire:[0];const pitch=pitchTypes[list[Math.floor(random()*list.length)]]||pitchTypes[0];return {pitch,mph:p.skills.velocity+pitch.speed};
}
