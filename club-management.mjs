// Assignments are separate from natural positions and player ratings.
// Existing careers keep their batting order, rotation, players and game records.
export const fieldPositions=['C','1B','2B','3B','SS','LF','CF','RF','DH'];
export const bullpenRoles=['LRP','MRP','MRP','MRP','MRP','SU','SU','CP'];
const pitcher=p=>p&&['SP','RP'].includes(p.pos);
const find=(t,id)=>t.roster.find(p=>p.id===id);
export function fitsPosition(p,pos){
 if(!p||pitcher(p))return false;
 return pos==='DH'||p.pos===pos||p.primaryPos===pos||(p.positions||[]).includes(pos)||p.pos==='UTIL'&&pos!=='C'||p.pos==='IF'&&['1B','2B','3B','SS'].includes(pos)||p.pos==='OF'&&['LF','CF','RF'].includes(pos);
}
function initialFields(t){
 const used=new Set(), ps=t.lineup.map(id=>find(t,id));
 // Reserve naturally assigned roles first, then secondary positions, then vacancies
 // (old saves could have utility players in a starting slot with no assignment).
 const slots=ps.map(p=>{const pos=p?.pos;if(fieldPositions.includes(pos)&&!used.has(pos)){used.add(pos);return pos;}return null;});
 for(let i=0;i<slots.length;i++)if(!slots[i]){
  const available=fieldPositions.filter(x=>!used.has(x));
  const pos=available.find(x=>x!=='DH'&&fitsPosition(ps[i],x))||available.find(x=>fitsPosition(ps[i],x))||available[0];
  slots[i]=pos;used.add(pos);
 }
 return slots;
}
function initialBullpen(t){
 const arms=t.roster.filter(p=>pitcher(p)&&!t.rotation.includes(p.id));
 // Best available relievers in leverage roles; the most durable remaining arm
 // gets long relief. Role assignments are then persistent, not auto-sorted.
 const saves=p=>Number(p.history?.pitching?.saves)||0;
 const starts=p=>Number(p.history?.pitching?.gamesStarted)||0;
 const byValue=arms.slice().sort((a,b)=>(b.ovr+Math.min(25,saves(b))*1.4)-(a.ovr+Math.min(25,saves(a))*1.4)||a.id-b.id);
 const closer=byValue.shift();
 byValue.sort((a,b)=>(b.skills.stamina??0)+Math.min(25,starts(b))*1.5-((a.skills.stamina??0)+Math.min(25,starts(a))*1.5)||b.ovr-a.ovr||a.id-b.id);
 const long=byValue.shift();
 byValue.sort((a,b)=>(b.ovr+Math.min(10,saves(b)))-(a.ovr+Math.min(10,saves(a)))||a.id-b.id);
 const setup=byValue.splice(0,2);
 byValue.sort((a,b)=>b.ovr-a.ovr||a.id-b.id);
 return [long,...byValue,...setup,closer].filter(Boolean).map((p,i)=>({role:bullpenRoles[i]||'MRP',id:p.id}));
}
// A roster transaction can invalidate one assignment. Repair only that slot,
// without ranking or shifting the other players. Used for human-managed clubs.
export function preserveClubAssignments(t){
 const bats=t.roster.filter(p=>!pitcher(p)),arms=t.roster.filter(pitcher),byGrade=(a,b)=>b.ovr-a.ovr||a.id-b.id;
 const keep=(old,pool,n,used)=>Array.from({length:n},(_,i)=>{
  const id=old?.[i];if(pool.some(p=>p.id===id)&&!used.has(id)){used.add(id);return id;}return null;
 });
 const used=new Set(),usedFields=new Set(),n=Math.min(9,bats.length);
 const fields=Array.from({length:n},(_,i)=>{
  const pos=t.lineupPositions?.[i];if(fieldPositions.includes(pos)&&!usedFields.has(pos)){usedFields.add(pos);return pos;}return null;
 });
 for(let i=0;i<n;i++)if(!fields[i]){fields[i]=fieldPositions.find(pos=>!usedFields.has(pos));usedFields.add(fields[i]);}
 const lineup=keep(t.lineup,bats,n,used);
 for(let i=0;i<n;i++)if(lineup[i]===null){
  const p=bats.filter(p=>!used.has(p.id)).sort((a,b)=>Number(fitsPosition(b,fields[i]))-Number(fitsPosition(a,fields[i]))||byGrade(a,b))[0];
  if(p){lineup[i]=p.id;used.add(p.id);}
 }
 t.lineup=lineup;t.lineupPositions=fields;
 const taken=new Set(),rotCount=Math.min(5,arms.length),relCount=arms.length-rotCount;
 const rotation=keep(t.rotation,arms,rotCount,taken),relief=keep(t.bullpen?.map(x=>x.id),arms,relCount,taken);
 for(let i=0;i<rotation.length;i++)if(rotation[i]===null){
  // First take an unassigned arm; do not move an existing reliever if avoidable.
  let p=arms.filter(p=>!taken.has(p.id)).sort((a,b)=>Number(b.pos==='SP')-Number(a.pos==='SP')||(b.skills.stamina||0)-(a.skills.stamina||0)||byGrade(a,b))[0];
  if(!p){const j=relief.findIndex(id=>id!==null);if(j>=0){p=arms.find(p=>p.id===relief[j]);relief[j]=null;}}
  if(p){rotation[i]=p.id;taken.add(p.id);}
 }
 for(let i=0;i<relief.length;i++)if(relief[i]===null){
  const p=arms.filter(p=>!taken.has(p.id)).sort(byGrade)[0];if(p){relief[i]=p.id;taken.add(p.id);}
 }
 t.rotation=rotation;t.bullpen=relief.map((id,i)=>({id,role:bullpenRoles[i]||'MRP'}));
 t.rotationIndex=((Number.isInteger(t.rotationIndex)?t.rotationIndex:0)%Math.max(1,rotation.length)+Math.max(1,rotation.length))%Math.max(1,rotation.length);
}
export function ensureClubManagement(t){
 let changed=false;
 if(!Array.isArray(t.lineupPositions)||t.lineupPositions.length!==t.lineup.length||new Set(t.lineupPositions).size!==t.lineup.length||!t.lineupPositions.every(x=>fieldPositions.includes(x))){
  t.lineupPositions=initialFields(t);changed=true;
 }
 const relief=t.roster.filter(p=>pitcher(p)&&!t.rotation.includes(p.id)).map(p=>p.id);
 if(!Array.isArray(t.bullpen)||t.bullpen.length!==relief.length||new Set(t.bullpen.map(x=>x.id)).size!==relief.length||!t.bullpen.every((x,i)=>x.role===(bullpenRoles[i]||'MRP')&&relief.includes(x.id))){
  if(Array.isArray(t.bullpen)&&t.bullpen.length&&t.rotation.length===Math.min(5,t.roster.filter(pitcher).length)){
   preserveClubAssignments(t);
  }else t.bullpen=initialBullpen(t);changed=true;
 }
 return changed;
}
export function upgradeClubManagement(league){let changed=false;for(const t of league.teams)if(ensureClubManagement(t))changed=true;return changed;}
export function assignment(t,p){
 if(!p)return '—';
 if(pitcher(p))return t.rotation.includes(p.id)?'SP':t.bullpen?.find(x=>x.id===p.id)?.role||'RP';
 const i=t.lineup.indexOf(p.id);return i>=0?t.lineupPositions?.[i]||p.pos:p.primaryPos||p.pos;
}
export function swapBatters(t,a,b){
 const p=find(t,a),q=find(t,b),i=t.lineup.indexOf(a),j=t.lineup.indexOf(b);
 if(a===b||!p||!q||pitcher(p)||pitcher(q)||(i<0&&j<0))return false;
 ensureClubManagement(t);
 if(i>=0&&j>=0){
  // Move players and positions together when editing batting order.
  [t.lineup[i],t.lineup[j]]=[t.lineup[j],t.lineup[i]];
  [t.lineupPositions[i],t.lineupPositions[j]]=[t.lineupPositions[j],t.lineupPositions[i]];
 }else if(i>=0)t.lineup[i]=b;else t.lineup[j]=a;
 return true;
}
export function swapDefensivePositions(t,a,b){
 const i=t.lineup.indexOf(a),j=t.lineup.indexOf(b);
 if(i<0||j<0||i===j)return false;
 ensureClubManagement(t);
 [t.lineupPositions[i],t.lineupPositions[j]]=[t.lineupPositions[j],t.lineupPositions[i]];return true;
}
export function swapPitchers(t,a,b){
 if(a===b||!pitcher(find(t,a))||!pitcher(find(t,b)))return false;
 ensureClubManagement(t);
 const i=t.rotation.indexOf(a),j=t.rotation.indexOf(b),u=t.bullpen.findIndex(x=>x.id===a),v=t.bullpen.findIndex(x=>x.id===b);
 if(i>=0&&j>=0){[t.rotation[i],t.rotation[j]]=[t.rotation[j],t.rotation[i]]; /* Preserve the next scheduled SLOT, not the previously scheduled player. */}
 else if(u>=0&&v>=0){[t.bullpen[u].id,t.bullpen[v].id]=[t.bullpen[v].id,t.bullpen[u].id];}
 else if(i>=0&&v>=0){t.rotation[i]=b;t.bullpen[v].id=a;}
 else if(j>=0&&u>=0){t.rotation[j]=a;t.bullpen[u].id=b;}
 else return false;
 return true;
}
export function preferredReliefRole(inning,lead){return inning>=9&&lead>=1&&lead<=3?'CP':inning>=7&&Math.abs(lead)<=3?'SU':inning<=5?'LRP':'MRP';}
export function chooseReliever(t,used,inning,lead,r=()=>.5){
 const preferred=preferredReliefRole(inning,lead),tight=Math.abs(lead)<=3,low=lead<=-4||lead>=5;
 const pool=t.bullpen.map(slot=>({role:slot.role,p:find(t,slot.id)})).filter(x=>x.p&&!used.has(x.p.id));
 const avgG=pool.length?pool.reduce((n,x)=>n+Math.max(0,x.p.stats.G-x.p.stats.GS),0)/pool.length:0;
 const score=x=>{
  const fatigue=x.p.fatigue||0,appearances=Math.max(0,x.p.stats.G-x.p.stats.GS);
  const balance=Math.max(-12,Math.min(14,(avgG-appearances)*.85));
  const heavy=Math.max(0,appearances-Math.max(10,t.games.length*.47))*1.45;
  return (x.p.ovr-70)*(low?-.30:tight?.85:.30)-fatigue*.90+(x.role===preferred?(preferred==='CP'?32:16):0)
  -(x.role==='CP'&&preferred!=='CP'?25:0)-(x.role==='SU'&&(!tight||inning<7)?16:0)
  +(x.role==='LRP'&&inning<=5?(x.p.skills.stamina||0)*.10:0)+(low&&x.role==='MRP'?8:0)+balance*(low?1.4:tight?.45:1)-Math.min(30,heavy)+r()*13;
 };
 return pool.map(x=>({...x,value:score(x)})).sort((a,b)=>b.value-a.value||a.p.id-b.p.id)[0]?.p;
}
