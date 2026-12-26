// Game-only counting stats, decisions, and a transparent BD27 replacement-level value estimate.
const pit=p=>['SP','RP'].includes(p.pos);
const num=n=>Number.isFinite(n)?n:0;
export const extraStats=()=>({W:0,L:0,SV:0,HLD:0,RA:0,SB:0,CS:0,FC:0,FE:0});
export function upgradeGameRecords(league){
 let changed=league.recordVersion!==2;league.recordVersion=2;
 if(!Number.isInteger(league.recordingSinceDay)){league.recordingSinceDay=league.day;changed=true;}
 for(const t of league.teams)for(const p of t.roster){
  for(const [key,v] of Object.entries(extraStats()))if(!Number.isFinite(p.stats[key])){p.stats[key]=v;changed=true;}
 }
 return changed;
}
// Existing season totals can support a value estimate without claiming an official WAR result.
// Runs above a fixed replacement batting baseline or replacement RA/9, scaled by 10 runs/win.
// Pitching uses earned runs because earlier saves lack total runs allowed.
export function estimatedWAR(p){
 const s=p.stats;
 if(pit(p))return (5.7*num(s.IPouts)/27-num(s.ER))/10;
 const singles=num(s.H)-num(s.D2)-num(s.D3)-num(s.HR);
 const value=.70*num(s.BB)+.72*num(s.HBP)+.88*singles+1.24*num(s.D2)+1.56*num(s.D3)+2.01*num(s.HR);
 return (value-.285*num(s.PA))/10 + ({C:0.45,SS:0.25,CF:0.12,'2B':0.12,'3B':0.12,DH:-0.6,'1B':-0.35,LF:-0.2,RF:-0.2}[p.primaryPos||p.pos]||0)*num(s.PA)/600;
}
export const ipText=outs=>Number.isFinite(outs)?Math.floor(outs/3)+'.'+outs%3:'—';
export function gameRecorder(teams,starts,score){
 const batting=teams.map(t=>t.lineup.map(id=>{const p=t.roster.find(x=>x.id===id);return {id,name:p.name,teamId:t.id,team:t.abbr,pos:t.lineupPositions[t.lineup.indexOf(id)],pa:0,ab:0,r:0,h:0,hr:0,rbi:0,bb:0,k:0};}));
 const bats=new Map(batting.flat().map(p=>[p.id,p]));
 const enterBatter=(side,p,pos,slot,subType='PH')=>{
  const row={id:p.id,name:p.name,teamId:teams[side].id,team:teams[side].abbr,pos,slot,sub:true,subType,pa:0,ab:0,r:0,h:0,hr:0,rbi:0,bb:0,k:0};
  batting[side].push(row);bats.set(p.id,row);
 };
 const pitching=[[],[]],arms=new Map(),walks=[0,0],errors=[0,0];
 let goAhead=null;
 const enter=(side,p,starter=false,baseCount=0)=>{
  if(!p)return;
  const old=pitching[side].at(-1);if(old)old.exitLead=score[side]-score[1-side];
  const lead=score[side]-score[1-side];
  const row={id:p.id,name:p.name,teamId:teams[side].id,starter,ip:0,r:0,er:0,h:0,bb:0,k:0,pitches:0,entryLead:lead,entryTyingRun:lead>0&&lead<=baseCount+2,lostLead:false,exitLead:null,decision:[]};
  pitching[side].push(row);arms.set(p.id,row);
 };
 starts.forEach((p,i)=>enter(i,p,true));
 const run=(side,runner,batter,rbi,earned,responsible,currentOffenseArm)=>{
  const row=bats.get(runner.id);if(row)row.r++;
  if(rbi){const b=bats.get(batter.id);if(b)b.rbi++;}
  const charge=arms.get(responsible.id);if(charge){charge.r++;if(earned)charge.er++;}
  // score is already incremented. Only record a newly acquired lead.
  if(score[side]===score[1-side]+1)goAhead={side,winner:currentOffenseArm.id,loser:responsible.id};
  if(score[1-side]<=score[side]){const active=pitching[1-side].at(-1);if(active&&active.entryLead>0)active.lostLead=true;}
 };
 const finish=()=>{
  if(score[0]===score[1]){for(const rows of pitching)rows.at(-1).exitLead=0;return {bats:batting,arms:pitching,walks,errors,decisions:{win:null,loss:null,save:null}};}
  const winner=score[0]>score[1]?0:1,loser=1-winner,winArms=pitching[winner],loseArms=pitching[loser];
  const fin=winArms.at(-1),loseFin=loseArms.at(-1);
  fin.exitLead=score[winner]-score[loser];loseFin.exitLead=-fin.exitLead;
  let w=winArms.find(x=>x.id===goAhead?.winner)||winArms[0];
  // A starter must complete five innings; choose the most effective eligible relief stint otherwise.
  if(w.starter&&w.ip<15&&winArms.length>1)w=winArms.filter(x=>!x.starter).sort((a,b)=>(b.ip-3*b.er-b.r)-(a.ip-3*a.er-a.r)||b.ip-a.ip)[0];
  const l=loseArms.find(x=>x.id===goAhead?.loser)||loseArms[0];
  const flag=(row,tag,key)=>{row.decision.push(tag);const t=teams.find(x=>x.id===row.teamId),p=t.roster.find(x=>x.id===row.id);p.stats[key]=num(p.stats[key])+1;};
  flag(w,'W','W');flag(l,'L','L');
  const situation=x=>x.entryLead>0&&(x.entryLead<=3||x.entryTyingRun);
  if(fin!==w&&!fin.starter&&fin.ip>0&&!fin.lostLead&&fin.entryLead>0&&((fin.entryLead<=3&&fin.ip>=3)||fin.entryTyingRun||fin.ip>=9))flag(fin,'SV','SV');
  for(const rows of pitching)for(const a of rows.slice(0,-1)){
   if(a!==w&&!a.starter&&a.ip>0&&situation(a)&&a.exitLead>0&&!a.lostLead)flag(a,'H','HLD');
  }
  return {bats:batting,arms:pitching,walks,errors,decisions:{win:{id:w.id,name:w.name,teamId:w.teamId},loss:{id:l.id,name:l.name,teamId:l.teamId},save:fin.decision.includes('SV')?{id:fin.id,name:fin.name,teamId:fin.teamId}:null}};
 };
 return {bats,arms,walks,errors,enter,enterBatter,run,finish};
}
