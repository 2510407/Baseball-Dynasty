// Presentation-only baserunning trace. No random draws, roster writes or save fields.
const bases=[{x:50,y:79},{x:73,y:64},{x:50,y:43},{x:27,y:64},{x:50,y:79}];
export const runnerAnchor=base=>bases[base];
export function runnerMoves(previous,next,batter,scored,kind){
 const moves=[],after=new Map(next.flatMap((p,i)=>p?[[p.id,i+1]]:[]));
 const candidates=previous.flatMap((p,i)=>p?[{p,from:i+1}]:[]);
 if(batter)candidates.push({p:batter,from:0});
 for(const {p,from} of candidates){
  let to=after.get(p.id),out=false,run=scored.has(p.id);
  if(run)to=4;
  else if(to==null&&from>0&&(kind==='CS'||kind==='DP')&&from===1){to=2;out=true;}
  // Stranded runners, substitutions, and inning/extra-inning resets are NOT runs.
  if(to==null||to===from||to<from)continue;
  moves.push({player:p,from,to,out,run});
 }
 return moves;
}
// A command may include an automatic steal followed by a plate appearance.
// Use separate phases and a single continuous path per player.
export function planRunnerMotion(events=[],state=null){
 const phases=events.filter(e=>e.moves?.length),tracks=new Map();let clock=0;
 for(const event of phases){
  const longest=Math.max(...event.moves.map(m=>m.to-m.from));
  const travel=220+longest*150,duration=travel+130;
  for(const m of event.moves){
   const id=event.side+':'+m.player.id,existing=tracks.get(id),start=clock,finish=start+travel;
   const track=existing||{id,side:event.side,player:m.player,from:m.from,first:start,points:[{time:0,base:m.from,opacity:m.from===0&&start>0?0:1}],out:false,run:false};
   if(!existing&&start>0&&m.from===0)track.points.push({time:Math.max(0,start-1),base:m.from,opacity:0});
   track.points.push({time:start,base:m.from,opacity:1});
   for(let b=m.from+1;b<=m.to;b++)track.points.push({time:start+(finish-start)*(b-m.from)/(m.to-m.from),base:b,opacity:1});
   track.to=m.to;track.out=m.out;track.run=m.run;track.end=finish;
   if(m.out||m.run)track.points.push({time:finish+130,base:m.to,opacity:0});
   tracks.set(id,track);
  }
  clock+=duration;
 }
 if(!clock)return {duration:0,tracks:[],arrivals:[],batter:false};
 const arrivals=[];let batter=false;
 for(const t of tracks.values()){
  if(t.from===0)batter=true;
  if(!t.run&&!t.out){
   const sameHalf=state&&state.side===t.side&&state.bases?.[t.to-1]?.id===t.player.id;
   t.arrived=Boolean(sameHalf);
   if(t.arrived){
    // The destination card itself travels and stays visible. No ghost handoff.
    arrivals.push(t.player.id);
    t.points.push({time:clock,base:t.to,opacity:1});
   }else{
    t.points.push({time:Math.max(t.end,clock-130),base:t.to,opacity:1},{time:clock,base:t.to,opacity:0});
   }
  }else if(t.points.at(-1).time<clock)t.points.push({time:clock,base:t.to,opacity:0});
 }
 return {duration:clock,tracks:[...tracks.values()],arrivals,batter};
}
