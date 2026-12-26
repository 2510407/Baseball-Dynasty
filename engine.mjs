import {runnerMoves} from './quick-motion.mjs?v=0.11.2';
import {syncKboDay,syncKboDaySteps} from './universe.mjs?v=0.11.2';
import {dynastyTick} from './dynasty.mjs?v=0.11.2';
import {upgradeLife,recoverHealth,gameInjuries,minorInjuries,developmentTick} from './franchise-life.mjs?v=0.11.2';
import {advanceMinorDay} from './farm.mjs?v=0.11.2';
// BD27 — deterministic, dependency-free simulation core.
import {ensureClubManagement,chooseReliever,preferredReliefRole,assignment,fitsPosition} from './club-management.mjs?v=0.11.2';
import {extraStats,upgradeGameRecords,gameRecorder} from './game-records.mjs?v=0.11.2';
import {pitchTypes,pickPitch} from './pitch-model.mjs?v=0.11.2';
import {ratePlayer,validateRoster} from './mlb-roster.mjs?v=0.11.2';
export const VERSION = '0.11.2';
export const SCHEMA = 1;
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const avg=a=>a.reduce((s,v)=>s+v,0)/a.length;
const pick=(a,r)=>a[Math.floor(r()*a.length)];
export function random(seed) {
  let state=seed>>>0;
  const r=()=>{state=(state+0x6D2B79F5)>>>0;let t=state;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
  r.state=()=>state;return r;
}
const normal=r=>Math.sqrt(-2*Math.log(Math.max(1e-9,r())))*Math.cos(2*Math.PI*r());
const rating=(r,m,s=8)=>Math.round(clamp(m+normal(r)*s,20,99));
export const clubs=[
['Boston','Harbor','BOS','#e8a45a'],['New York','Sentinels','NYK','#8b9fed'],['Baltimore','Monuments','BAL','#c78049'],['Tampa Bay','Tides','TBY','#60c8c3'],['Toronto','Voyagers','TOR','#65a6e8'],
['Chicago','Forge','CHG','#b0b8c6'],['Cleveland','Aviators','CLE','#f88a86'],['Detroit','Motors','DET','#f5aa63'],['Kansas City','Royalsmiths','KSC','#8b9fed'],['Minneapolis','Northstars','MIN','#b2d3ef'],
['Houston','Orbits','HOU','#f59a58'],['Dallas','Wranglers','DAL','#93a9e7'],['Seattle','Sound','SEA','#67c7c1'],['Oakland','Oaks','OAK','#c3d871'],['Anaheim','Sol','ANA','#f59688'],
['Philadelphia','Founders','PHL','#e98e9f'],['New York','Gotham','NYG','#f4a16d'],['Atlanta','Phoenix','ATL','#ed8287'],['Miami','Corals','MIA','#60d4d2'],['Washington','Capitalsmiths','WDC','#c999e7'],
['Chicago','Lakefront','CHI','#82adf1'],['St. Louis','Archers','STL','#f38e83'],['Milwaukee','Makers','MIL','#f2d16e'],['Pittsburgh','Steel','PIT','#e2b75c'],['Cincinnati','Riverhawks','CIN','#f48b86'],
['Los Angeles','Comets','LAC','#7eaef2'],['San Diego','Sunbirds','SDG','#f0ba66'],['San Francisco','Fog','SFO','#ef9c71'],['Denver','Summit','DEN','#b5a0df'],['Phoenix','Scorpions','PHX','#70d0b0']];
const first=['Adrian','Mason','Elliot','Theo','Jasper','Dante','Nolan','Silas','Elias','Marcus','Jonah','Rowan','Mateo','Felix','Oscar','Rafael','Julian','Caleb','Isaac','Miles','Zane','Andre','Luca','Emmett','Tristan','Ronan','Hugo','Leon','Ezra','Seth','Clay','Joel','Tobias','Dorian','Ivan','Cole','Asher','Troy','Gavin','Reid'];
const last=['Wexler','Hollis','Merrick','Sutter','Everhart','Kessler','Barlow','Delmar','Bishop','Serrano','Montiel','Solis','Varela','Rosales','Rivas','Huxley','Winslow','Keaton','Bennett','Blaine','Callahan','Frost','Sterling','Cortez','Marlow','Weston','Mercer','Hale','Fenn','Corwin','Briar','Conway','Sinclair','Hawthorne','Dalton','Hendrix','Carmichael','Lennox','Pierce','Vale'];
export const positions=['C','1B','2B','3B','SS','LF','CF','RF','DH','C','IF','OF','UTIL','SP','SP','SP','SP','SP','RP','RP','RP','RP','RP','RP','RP','RP'];
export const emptyStats=()=>({PA:0,AB:0,H:0,D2:0,D3:0,HR:0,BB:0,K:0,HBP:0,R:0,RBI:0,IPouts:0,ER:0,HA:0,BBA:0,KA:0,HRA:0,Pitches:0,G:0,GS:0,...extraStats()});
const isPitcher=p=>['SP','RP'].includes(p.pos);
export function generateSchedule(r) {
  // 13 x 4 div, 6 x 10 league, 3 x 15 cross-league + 5 cross-league games.
  const edges=[],adj=Array.from({length:30},()=>[]);
  for(let a=0;a<30;a++)for(let b=a+1;b<30;b++){
    const n=Math.floor(a/5)===Math.floor(b/5)?13:Math.floor(a/15)===Math.floor(b/15)?6:3+(((b-15-a+15)%15)<5?1:0);
    for(let i=0;i<n;i++){const id=edges.length;edges.push({a,b});adj[a].push(id);adj[b].push(id);}
  }
  // Euler orientation: all teams have equal home and away degree.
  const used=new Set();
  const path=[0];
  while(path.length){
    const a=path[path.length-1];let id;
    while(adj[a].length){const next=adj[a].pop();if(!used.has(next)){id=next;break;}}
    if(id===undefined){path.pop();continue;}
    used.add(id);const e=edges[id],b=e.a===a?e.b:e.a;e.home=a;e.away=b;path.push(b);
  }
  const pairs=Array.from({length:30},()=>Array.from({length:30},()=>[]));
  for(const e of edges){pairs[e.a][e.b].push(e);pairs[e.b][e.a]=pairs[e.a][e.b];}
  const left=Array(30).fill(162),days=[];
  while(left.some(x=>x>0)){
    const available=new Set(Array.from({length:30},(_,i)=>i).filter(i=>left[i]>0));
    const games=[];
    while(available.size){
      const a=[...available].map(i=>({i,s:left[i]+r()*.7})).sort((x,y)=>y.s-x.s)[0].i;available.delete(a);
      const options=[...available].filter(b=>pairs[a][b].length).map(b=>({b,s:left[b]+pairs[a][b].length*.1+r()*1.5})).sort((x,y)=>y.s-x.s);
      if(!options.length)continue;
      const b=options[0].b;available.delete(b);
      const pool=pairs[a][b],e=pool.splice(Math.floor(r()*pool.length),1)[0];
      games.push({away:e.away,home:e.home});left[a]--;left[b]--;
    }
    if(!games.length)throw new Error('Schedule construction stalled');
    days.push(games);
  }
  return days;
}
export function createLeague(seed=Date.now(), userTeam=0, mlbRoster=null){
  if(mlbRoster)validateRoster(mlbRoster);
  const r=random(seed), names=new Set();
  const teams=clubs.map(([city,name,abbr,color],id)=>{
    const quality=normal(r)*1.8;
    const roster=mlbRoster?mlbRoster.teams[id].players.map(p=>{
      const {role,age,...bio}=p,ratings=ratePlayer(p,role),pitcher=['SP','RP'].includes(role);
      // MLB biographical fields and historical stats are never mixed with the simulation counters.
      return {...bio,id:p.mlbId,pos:role,age:age??27,ageKnown:age!==null,hand:(pitcher?p.throws:p.bats)||'R',...ratings,
       repertoire:ratings.repertoire||[],stats:emptyStats(),fatigue:0};
    }):positions.map((pos,i)=>{
      let name;do{name=pick(first,r)+' '+pick(last,r);}while(names.has(name));names.add(name);
      const age=20+Math.floor(r()*17);
      const m=rating(r,62+quality+(i<9?5:i<13?-5:i<18?5:0),9);
      const pitcher=['SP','RP'].includes(pos);
      const skills=pitcher?{stuff:rating(r,m),command:rating(r,m),movement:rating(r,m),stamina:rating(r,pos==='SP'?76:37),velocity:Math.round(clamp(92+normal(r)*2.5+(pos==='RP'?1:0),84,102))}:{contact:rating(r,m),power:rating(r,m),discipline:rating(r,m),speed:rating(r,m),fielding:rating(r,m)};
      const ovr=Math.round(pitcher?avg([skills.stuff,skills.command,skills.movement]):avg([skills.contact,skills.power,skills.discipline,skills.speed,skills.fielding]));
      const repertoire=pitcher?[0,...Array.from({length:6},(_,j)=>({j:j+1,s:r()})).sort((a,b)=>a.s-b.s).slice(0,pos==='SP'?3:2).map(x=>x.j)]:[];
      return {id:id*100+i,name,pos,age,hand:r()<.27?'L':'R',ovr,potential:clamp(ovr+Math.round(Math.max(0,27-age)*1.8+r()*10),ovr,99),skills,repertoire,stats:emptyStats(),fatigue:0};
    });
    const lineup=roster.slice(0,9).sort((a,b)=>(b.skills.contact+b.skills.power*.7+b.skills.discipline*.5)-(a.skills.contact+a.skills.power*.7+a.skills.discipline*.5)).map(p=>p.id);
    const team={id,city,name,abbr,color,league:id<15?'American':'National',division:['East','Central','West'][Math.floor(id/5)%3],roster,lineup,rotation:roster.filter(p=>p.pos==='SP').map(p=>p.id),rotationIndex:0,W:0,L:0,RS:0,RA:0,streak:0,games:[]};
    ensureClubManagement(team);return team;
  });
  const schedule=generateSchedule(r);
  return {schema:SCHEMA,season:2027,seed:seed>>>0,rng:r.state(),userTeam,day:0,recordingSinceDay:0,recordVersion:2,teams,schedule,lastGame:null,...(mlbRoster?{rosterData:{type:"mlb",season:mlbRoster.season,asOf:mlbRoster.asOf,source:mlbRoster.source,ratingRevision:3}}:{})};
}
// Migrate only real-player ratings in a loaded career. Stats, team state, lineup,
 // rotation, draft assignments and schedule are deliberately untouched.
export function upgradeMLBLeague(league){
 if(league?.rosterData?.type!=='mlb'||league.rosterData.ratingRevision>=3)return false;
 for(const team of league.teams)for(const p of team.roster){
  if(!Number.isInteger(p.mlbId)||!p.history)continue;
  Object.assign(p,ratePlayer(p,p.pos));
 }
 league.rosterData.ratingRevision=3;
 return true;
}
export function teamName(t){return t.city+' '+t.name;}
export function player(team,id){return team.roster.find(p=>p.id===id);}
export function battingAverage(p){return p.stats.AB?p.stats.H/p.stats.AB:0;}
export function ops(p){const s=p.stats;return (s.PA?(s.H+s.BB+s.HBP)/s.PA:0)+(s.AB?(s.H+s.D2+2*s.D3+3*s.HR)/s.AB:0);}
export function era(p){return p.stats.IPouts?27*p.stats.ER/p.stats.IPouts:0;}
export const innings=p=>Math.floor(p.stats.IPouts/3)+'.'+p.stats.IPouts%3;
export {isPitcher,pitchTypes};
// Outcomes generated from pitch selection, location, swing, contact, then batted-ball model.
// Count effects, handedness, velocity, pitch movement and in-game fatigue affect every pitch.
function platePitch(r,b,p,bp,count,fielding,risp=false){
  const s=b.skills,t=p.skills;
  const {pitch,mph,control,breakRating}=pickPitch(p,r);
  const side=p.hand==='L'?'L':'R',batSide=b.hand==='S'?(side==='L'?'R':'L'):b.hand==='L'?'L':'R';
  const batContact=s['contact'+side]??s.contact,batPower=s['power'+side]??s.power;
  const kSkill=t['k9'+batSide]??t.stuff,hSkill=t['h9'+batSide]??65;
  const command=(control===undefined?t.command:.7*t.command+.3*control)+(t.bb9===undefined?0:(t.bb9-t.command)*.15);
  const movement=breakRating===undefined?t.movement:.75*t.movement+.25*breakRating;
  const stuff=t.k9===undefined?t.stuff:.78*t.stuff+.22*kSkill;
  const clutch=risp?((s.clutch??65)-(t.pitchClutch??65)):0;
  const vision=(s.vision??65)-65;
  const fatigue=Math.max(0,bp.pitches-(bp.starter?42+t.stamina*.36:9+t.stamina*.22))*0.005+bp.startFatigue*.0025;
  const platoon=s.contactL!==undefined&&s.contactR!==undefined?0:(b.hand==='S'||b.hand!==p.hand?.035:-.025);
  const zone=r()<clamp(.50+(command-65)*.003+(count.balls===3?.105:0)-(count.strikes===2?.04:0)-fatigue*.18,.31,.72);
  const swing=r()<clamp((zone?.69:.30)+(65-s.discipline)*.005+(count.strikes===2?.095:0)-(count.balls===3?.15:0),.08,.94);
  const velocity=clamp(mph+normal(r)*.8,45,106);
  const detail={pitch:pitch.name,velocity:p.pitchArsenal?.length?Math.round(velocity*10)/10:Math.round(velocity),zone};
  const velocityEffect=p.pitchArsenal?.length?clamp(mph-pitch.speed,83,104):t.velocity;
  if(!zone&&!swing)return {...detail,type:r()<.003?'HBP':'ball'};
  if(!swing)return {...detail,type:'strike'};
  const contact=clamp((zone?.88:.70)+(batContact-65)*.005-(stuff-65)*.0030+vision*.00065+clutch*.00065-(velocityEffect-92)*.0065-(movement-65)*.0018-pitch.whiff+fatigue+platoon,.28,.96);
  if(r()>contact)return {...detail,type:'whiff'};
  if(r()<.47)return {...detail,type:'foul'};
  const hr=clamp(.046+(batPower-65)*.0017-(movement-65)*.0007-(t.hr9===undefined?(t.movement-65)*.0002:(t.hr9-65)*.0002)+fatigue*.08+platoon*.08,.009,.14);
  if(r()<hr)return {...detail,type:'HR'};
  const hit=clamp(.31+(batContact-65)*.003+clutch*.0006-(hSkill-65)*.0006+(s.speed-65)*.0011-(fielding-65)*.002-(movement-65)*.0011+fatigue*.09,.15,.46);
  if(r()<hit){const n=r();return {...detail,type:n<.018+(s.speed-65)*.00065?'3B':n<.23+(batPower-65)*.002?'2B':'1B'};}
  return {...detail,type:r()<.48?'groundout':'flyout'};
}
function activePitcher(team,starter){return {player:starter,starter:true,pitches:0,outs:0,batters:0,runs:0,startFatigue:starter.fatigue,used:new Set([starter.id])};}
function changePitcher(team,bp,inning,lead,r,baseCount,inningOuts){
 const p=bp.player,role=assignment(team,p),stamina=p.skills.stamina||65;
 const limit=bp.starter?Math.max(60,68+stamina*.28-bp.startFatigue*.22):role==='LRP'?31+stamina*.33:22+stamina*.28;
 const closer=team.bullpen.find(x=>x.role==='CP'),cp=closer&&player(team,closer.id);
 const saveChance=inningOuts===0&&!bp.starter&&preferredReliefRole(inning,lead)==='CP'&&cp&&!bp.used.has(cp.id)&&cp.fatigue<48&&(cp.stats.G-cp.stats.GS)<Math.max(10,team.games.length*.53);
 // Quick hook when struggling, third-time-through protection, and role-based workload.
 const trouble=bp.starter&&(bp.runs>=5&&bp.pitches>=43||bp.runs>=4&&bp.pitches>=60||bp.runs>=3&&baseCount>=2&&bp.pitches>=68);
 const longStart=bp.starter&&bp.outs>=(p.ovr>=88&&bp.runs<=1?21:18)&&bp.batters>=22;
 const reliefDone=!bp.starter&&bp.batters>=3&&(role==='LRP'?bp.outs>=7:role==='MRP'?bp.outs>=4&&inningOuts===0:bp.outs>=3&&inningOuts===0);
 const tiring=bp.pitches>=limit||(bp.startFatigue>58&&bp.pitches>=18);
 if(!saveChance&&!trouble&&!longStart&&!reliefDone&&!tiring)return;
 if(!bp.starter&&bp.batters<3&&inningOuts!==0)return; // three-batter minimum, unless the prior half ended
 const next=saveChance?cp:chooseReliever(team,bp.used,inning,lead,r);
 if(!next)return;
 return putPitcher(bp,next);
}
function putPitcher(bp,next){
 const p=bp.player;p.fatigue=clamp(p.fatigue+bp.pitches*(bp.starter?.84:1.85),0,100);
 bp.used.add(next.id);next.stats.G++;bp.player=next;bp.starter=false;bp.pitches=0;bp.outs=0;bp.batters=0;bp.runs=0;bp.startFatigue=next.fatigue;return next;
}
function pinchHit(team,order,slot,used,inning,lead,pitcher,r){
 if(inning<6||used.size>=2)return null;
 const current=player(team,order[slot]);if(!team.lineup.includes(current.id))return null;
 const pos=team.lineupPositions[slot],side=pitcher.hand==='L'?'L':'R';
 const ability=p=>.65*(p.skills['contact'+side]??p.skills.contact)+.35*(p.skills['power'+side]??p.skills.power);
 const pool=team.roster.filter(p=>!isPitcher(p)&&!team.lineup.includes(p.id)&&!used.has(p.id)&&fitsPosition(p,pos));
 if(!pool.length)return null;
 const close=Math.abs(lead)<=3;
 const underuse=p=>clamp((team.games.length*.24-(p.stats.PA||0))*.8,0,22);
 const candidates=pool.map(p=>({p,delta:ability(p)-ability(current),value:(ability(p)-ability(current))*(close?1:.55)+Math.max(-12,12-(p.stats.PA||0)*.14)+underuse(p)*(close?.2:1)+r()*18})).sort((a,b)=>b.value-a.value);
 const best=candidates[0];
 if(close&&best.delta<-5)return null;
 const chance=close?clamp(.035+best.delta*.009,.015,.21):clamp(.15+best.delta*.003+underuse(best.p)*.005,.07,.29);
 return r()<chance?best.p:null;
}
export function* simulateGameSteps(league,fixture,r,record=false,interactive=false){
  if(!Number.isInteger(league.recordingSinceDay)||league.recordVersion!==2)upgradeGameRecords(league);
  const away=league.teams[fixture.away],home=league.teams[fixture.home],teams=[away,home];
  const starts=teams.map(t=>{ensureClubManagement(t);const index=((Number.isInteger(t.rotationIndex)?t.rotationIndex:0)%t.rotation.length+t.rotation.length)%t.rotation.length;const p=player(t,t.rotation[index]);t.rotationIndex=(index+1)%t.rotation.length;p.stats.G++;p.stats.GS++;return p;});
  const now=teams.map((t,i)=>({...activePitcher(t,starts[i]),enteredHalf:'1:'+(1-i)}));
  const order=[0,0],score=[0,0],hits=[0,0],line=[[],[]],log=[],playByPlay=[];
  const records=gameRecorder(teams,starts,score);
  const battingOrders=teams.map(t=>t.lineup.slice()),subs=[new Set(),new Set()];
  const fielding=teams.map(t=>avg(t.lineup.map((id,i)=>({p:player(t,id),pos:t.lineupPositions[i]})).filter(x=>x.pos!=='DH').map(({p,pos})=>Math.max(0,p.skills.fielding-(fitsPosition(p,pos)?0:12)))));
  for(const t of teams)for(const id of t.lineup)player(t,id).stats.G++;
  let inn=1,lastEvent=null,lastLive=null,lastHalf=null;const runnerEvents=[];const userSide=teams.findIndex(t=>t.id===league.userTeam),mlbRules=league.rules?.allowTie!==true;
  const maxInnings=league.rules?.maxInnings??30, ghostRunner=league.rules?.ghostRunner!==false;
  function note(text){if(record)log.push(text);}
  const updateFielding=side=>fielding[side]=avg(battingOrders[side].map((id,i)=>({p:player(teams[side],id),pos:teams[side].lineupPositions[i]})).filter(x=>x.pos!=='DH').map(({p,pos})=>Math.max(0,p.skills.fielding-(fitsPosition(p,pos)?0:12))));
  function replaceBatter(side,slot,sub,kind='PH'){
   battingOrders[side][slot]=sub.id;subs[side].add(sub.id);sub.stats.G++;records.enterBatter(side,sub,teams[side].lineupPositions[slot],slot,kind);updateFielding(side);
   const text=(kind==='PR'?'대주자':'대타')+' · '+sub.name;note(text);lastEvent={kind,text,inning:inn,side};
  }
  function attemptSteal(side,bases,bp){
   const oldBases=interactive?bases.map(x=>x?livePlayer(x.p):null):null;
   const runner=bases[0],speed=runner.p.skills.speed||50,defTeam=teams[1-side],catcher=player(defTeam,battingOrders[1-side][defTeam.lineupPositions.indexOf('C')]);
   const success=r()<clamp(.75+(speed-65)*.003-(catcher?.skills.fielding-65||0)*.0015,.51,.91);
   const text=(success?'도루 · ':'도루 실패 · ')+runner.p.name;
   if(success){bases[1]=runner;bases[0]=null;runner.p.stats.SB=(runner.p.stats.SB||0)+1;}
   else{bases[0]=null;runner.p.stats.CS=(runner.p.stats.CS||0)+1;bp.player.stats.IPouts++;records.arms.get(bp.player.id).ip++;bp.outs++;}
   note(text);lastEvent={kind:success?'SB':'CS',text,inning:inn,side};if(interactive)runnerEvents.push({kind:lastEvent.kind,inning:inn,side,moves:runnerMoves(oldBases,bases.map(x=>x?livePlayer(x.p):null),null,new Set(),lastEvent.kind)});return success;
  }
  const livePlayer=(p,pos,stats)=>p?{id:p.id,name:p.name,pos:pos||p.pos,ovr:p.ovr,hand:p.hand,fatigue:p.fatigue,mlbId:p.mlbId,photo:p.photo,photoSmall:p.photoSmall,photoFallback:p.photoFallback,photoSource:p.photoSource,stats:stats?{...stats}:null}:null;

  for(;inn<=maxInnings;inn++){
    for(let side=0;side<2;side++){
      if(inn>=9&&side===1&&score[1]>score[0])break;
      const batTeam=teams[side],defTeam=teams[1-side],bp=now[1-side];
      const before=score[side];
      let outs=0,virtualOuts=0,bases=[null,null,null],pa=0;
      if(ghostRunner&&inn>=10){const prev=(order[side]+8)%9;bases[1]={p:player(batTeam,battingOrders[side][prev]),pitcher:null,earned:false};}
      const scored=new Set();
      const run=(runner,batter,rbi=true,homeRun=false)=>{
        if(!runner||(!homeRun&&side===1&&inn>=9&&score[1]>score[0]))return;
        const responsible=runner.pitcher||bp.player,earned=runner.earned!==false&&virtualOuts<3;
        if(interactive)scored.add(runner.p.id);score[side]++;if(responsible.id===bp.player.id)bp.runs++;runner.p.stats.R++;responsible.stats.RA=(responsible.stats.RA||0)+1;
        if(earned)responsible.stats.ER++;if(rbi)batter.stats.RBI++;
        records.run(side,runner.p,batter,rbi,earned,responsible,now[side].player);
      };
      while(outs<3&&pa++<100){
        let command={type:'auto'};
        const halfKey=inn+':'+side;
        if(interactive){
         // Yield before the next real plate appearance. Substitutions and baserunning
         // decisions are applied to this live game, never to a pre-generated result.
         for(;;){
          const offense=userSide===side,defense=userSide===1-side,slot=order[side],current=player(batTeam,battingOrders[side][slot]);
          const benchFor=i=>batTeam.roster.filter(p=>!isPitcher(p)&&!p.injury&&!batTeam.lineup.includes(p.id)&&!subs[side].has(p.id)&&fitsPosition(p,batTeam.lineupPositions[i]));
          const canPitch=defense&&(!mlbRules||bp.batters>=3||bp.enteredHalf!==halfKey);
          const pitcherChoices=canPitch?defTeam.roster.filter(p=>isPitcher(p)&&!p.injury&&!bp.used.has(p.id)).sort((a,b)=>(a.pos==='RP'?0:1)-(b.pos==='RP'?0:1)||a.fatigue-b.fatigue||b.ovr-a.ovr):[];
          const runnerChoices=offense?bases.map((base,index)=>{const i=base?battingOrders[side].indexOf(base.p.id):-1;return i>=0?benchFor(i).map(p=>livePlayer(p,batTeam.lineupPositions[i])):[];}):[[],[],[]];
          const liveLines=line.map(x=>[...x]);liveLines[side][inn-1]=score[side]-before;
          lastLive={inning:inn,side,outs,userSide,day:league.day,away:away.id,home:home.id,score:[...score],hits:[...hits],errors:[...records.errors],line:liveLines,bases:bases.map(x=>x?livePlayer(x.p):null),
            batter:livePlayer(current,batTeam.lineupPositions[slot],records.bats.get(current.id)),pitcher:livePlayer(bp.player,bp.starter?'SP':'RP',records.arms.get(bp.player.id)),pitchCount:bp.pitches,
            pitcherEnergy:Math.max(0,Math.round(100-bp.startFatigue-bp.pitches*(bp.starter?.84:1.85))),
            order:[...order],lineups:teams.map((t,j)=>battingOrders[j].map((id,i)=>livePlayer(player(t,id),t.lineupPositions[i],records.bats.get(id)))),
            lastEvent,runnerEvents:runnerEvents.splice(0),log:log.slice(-24),choices:{pitchers:pitcherChoices.map(p=>livePlayer(p)),bench:offense?benchFor(slot).map(p=>livePlayer(p,batTeam.lineupPositions[slot])):[],runners:runnerChoices,steal:offense&&!!bases[0]&&!bases[1],bunt:offense&&outs<2&&bases.some(Boolean),ibb:defense,pitchLocked:defense&&!canPitch}};command=(yield lastLive)||{type:'next'};
          if(command.type==='pitcher'){
           const next=pitcherChoices.find(p=>p.id===command.id);if(!next)continue;
           putPitcher(bp,next);bp.enteredHalf=halfKey;records.enter(1-side,next,false,bases.filter(Boolean).length);
           const text='투수 교체 · '+next.name;note(text);lastEvent={kind:'PITCH',text,inning:inn,side};continue;
          }
          if(command.type==='pinch'){
           const sub=offense&&benchFor(slot).find(p=>p.id===command.id);if(!sub)continue;replaceBatter(side,slot,sub);continue;
          }
          if(command.type==='runner'){
           const base=bases[command.base],i=base?battingOrders[side].indexOf(base.p.id):-1,sub=offense&&i>=0&&benchFor(i).find(p=>p.id===command.id);
           if(!sub)continue;replaceBatter(side,i,sub,'PR');base.p=sub;continue;
          }
          if(command.type==='steal'){
           if(!offense||!bases[0]||bases[1])continue;
           if(!attemptSteal(side,bases,bp)){outs++;virtualOuts++;}
           if(outs>=3)break;continue;
          }
          if(command.type==='bunt'&&!(offense&&outs<2&&bases.some(Boolean)))continue;
          if(command.type==='ibb'&&!defense)continue;
          if(!['next','auto','bunt','ibb'].includes(command.type))continue;
          break;
         }
         if(outs>=3)break;
        }
        const auto=command.type==='auto';
        const replacement=(!interactive||auto||userSide!==1-side)&&changePitcher(defTeam,bp,inn,score[1-side]-score[side],r,bases.filter(Boolean).length,outs);
        if(replacement){bp.enteredHalf=halfKey;records.enter(1-side,replacement,false,bases.filter(Boolean).length);if(interactive){const text='투수 교체 · '+replacement.name;note(text);lastEvent={kind:'PITCH',text,inning:inn,side};}}
        if(pa===1&&inn>=10&&bases[1]&&!bases[1].pitcher)bases[1].pitcher=bp.player;
        const pitcher=bp.player;
        const sub=(!interactive||auto||userSide!==side)&&pinchHit(batTeam,battingOrders[side],order[side],subs[side],inn,score[side]-score[1-side],pitcher,r);
        if(sub)replaceBatter(side,order[side],sub);
        const batter=player(batTeam,battingOrders[side][order[side]]);
        // CPU baserunning uses the original probability; a manual steal is an explicit command.
        if((!interactive||auto||userSide!==side)&&bases[0]&&!bases[1]&&outs<3){
          const speed=bases[0].p.skills.speed||50;
          if(r()<clamp(.048+(speed-60)*.003,.005,.16)){
            if(!attemptSteal(side,bases,bp)){outs++;virtualOuts++;if(outs===3)break;}
          }
        }
        const oldBases=interactive?bases.map(x=>x?livePlayer(x.p):null):null;scored.clear();
        const outsBefore=outs;bp.batters++;
        const bs=batter.stats,ps=pitcher.stats;
        const runner={p:batter,pitcher,earned:true};
        const row=records.bats.get(batter.id),pr=records.arms.get(pitcher.id);
        const count={balls:0,strikes:0};
        let result,pitches=0;
        if(command.type==='ibb'){
         result={type:'BB'};if(record)playByPlay.push({inning:inn,half:side===0?'Top':'Bot',batter:batter.name,pitcher:pitcher.name,count:'0-0',pitch:'IBB',velocity:null,type:'BB'});
        }else if(command.type==='bunt'){
         const detail=platePitch(r,batter,pitcher,bp,count,fielding[1-side],Boolean(bases[1]||bases[2]));
         const success=r()<clamp(.64+((batter.skills.bunt??batter.skills.contact??60)-60)*.004+(batter.skills.speed-60)*.0015,.36,.86);
         result={...detail,type:success?'SH':r()<.7?'groundout':'flyout'};bp.pitches++;ps.Pitches++;pr.pitches++;pitches++;
         if(record)playByPlay.push({inning:inn,half:side===0?'Top':'Bot',batter:batter.name,pitcher:pitcher.name,count:'0-0',...result});
        }else do{
          result=platePitch(r,batter,pitcher,bp,count,fielding[1-side],Boolean(bases[1]||bases[2]));bp.pitches++;ps.Pitches++;pr.pitches++;pitches++;
          if(record)playByPlay.push({inning:inn,half:side===0?'Top':'Bot',batter:batter.name,pitcher:pitcher.name,count:count.balls+'-'+count.strikes,...result});
          if(result.type==='ball'){count.balls++;if(count.balls===4){result.type='BB';break;}}
          else if(result.type==='strike'||result.type==='whiff'){count.strikes++;if(count.strikes===3){result.type='K';break;}}
          else if(result.type==='foul'){if(count.strikes<2)count.strikes++;}
          else break;
          if(pitches>=40){result.type='groundout';break;}
        }while(true);
        let type=result.type,displayType=command.type==='ibb'?'IBB':null;const fieldType=type;
        // A fielding misplay can turn a batted-ball out into a reach-on-error.
        // The virtual inning tracks outs that should have been made for earned runs.
        if(['groundout','flyout'].includes(type)&&r()<clamp(.017+(65-fielding[1-side])*.0006,.006,.045))type='ROE';
        if(['groundout','flyout'].includes(fieldType)){
          const def=teams[1-side],roles=fieldType==='groundout'?['1B','2B','3B','SS']:['LF','CF','RF'],slots=def.lineupPositions.map((pos,i)=>roles.includes(pos)?i:-1).filter(i=>i>=0);
          if(slots.length){const index=(((league.day+1)*13+inn*7+order[side]*3+outs*5+bs.PA*11+score[side])>>>0)%slots.length,f=player(def,battingOrders[1-side][slots[index]]);if(f){f.stats.FC=(f.stats.FC||0)+1;if(type==='ROE')f.stats.FE=(f.stats.FE||0)+1;}}
        }
        if(record&&playByPlay.length)playByPlay.at(-1).type=type;
        bs.PA++;row.pa++;order[side]=(order[side]+1)%9;
        if(type==='BB'||type==='HBP'){
          if(type==='BB'){bs.BB++;ps.BBA++;row.bb++;pr.bb++;records.walks[side]++;}else bs.HBP++;
          if(bases[0]){if(bases[1]){if(bases[2])run(bases[2],batter);bases[2]=bases[1];}bases[1]=bases[0];}bases[0]=runner;
        }else if(type==='SH'){
          outs++;virtualOuts++;ps.IPouts++;pr.ip++;
          if(bases[2])run(bases[2],batter);bases=[null,bases[0],bases[1]];
        }else{
          bs.AB++;row.ab++;
          if(type==='K'){bs.K++;ps.KA++;row.k++;pr.k++;outs++;virtualOuts++;ps.IPouts++;pr.ip++;}
          else if(type==='HR'){
            bs.H++;bs.HR++;ps.HA++;pr.h++;ps.HRA++;hits[side]++;row.h++;row.hr++;for(const base of bases)run(base,batter,true,true);run(runner,batter,true,true);bases=[null,null,null];
          }else if(['1B','2B','3B'].includes(type)){
            bs.H++;ps.HA++;pr.h++;hits[side]++;row.h++;const n=Number(type[0]);if(n===2)bs.D2++;if(n===3)bs.D3++;
            const next=[null,null,null];
            for(let i=2;i>=0;i--)if(bases[i]){
              let dest=i+n;
              const speed=bases[i].p.skills.speed;
              if(dest<3&&r()<clamp((n===1?.21:.39)+(speed-65)*.004+(outs===2?.15:0),.06,.75)&&!next[dest+1])dest++;
              if(dest>=3)run(bases[i],batter);else next[dest]=bases[i];
            }
            next[n-1]=runner;bases=next;
          }else if(type==='ROE'){
            records.errors[1-side]++;virtualOuts++;runner.earned=false;
            if(bases[0]){if(bases[1]){if(bases[2])run(bases[2],batter,false);bases[2]=bases[1];}bases[1]=bases[0];}bases[0]=runner;
          }else{
            outs++;virtualOuts++;ps.IPouts++;pr.ip++;
            // Double play on a ground ball with a runner at first and fewer than 2 outs.
            if(type==='groundout'&&outs<3&&bases[0]&&r()<clamp(.19+(fielding[1-side]-65)*.003-(batter.skills.speed-65)*.003,.05,.42)){
              bases[0]=null;outs++;virtualOuts++;ps.IPouts++;pr.ip++;displayType='DP';
            }else if(type==='flyout'&&outs<3&&bases[2]&&r()<.22){
              bs.AB--;row.ab--;run(bases[2],batter);bases[2]=null;displayType='SF';
            }
          }
          }
        bp.outs+=outs-outsBefore;
        if(record||interactive){const text=inn+(side===0?'초':'말')+' · '+batter.name+' '+(interactive?(displayType||type):type)+' · '+outs+' OUT · '+score[0]+'–'+score[1];note(text);lastEvent={kind:displayType||type,text,inning:inn,side,batter:batter.name,pitches};}
        if(interactive){const kind=displayType||type,moves=runnerMoves(oldBases,bases.map(x=>x?livePlayer(x.p):null),livePlayer(batter),scored,kind);if(moves.length)runnerEvents.push({kind,inning:inn,side,moves});}
        if(side===1&&inn>=9&&score[1]>score[0])break;
      }
      line[side].push(score[side]-before);if(interactive)lastHalf={inning:inn,side,outs,bases:bases.map(x=>x?livePlayer(x.p):null)};
    }
    if(inn>=9&&score[0]!==score[1])break;
  }
  if(score[0]===score[1]&&!league.rules?.allowTie)throw new Error('Game exceeded inning limit');
  // Final scoring play is a transient presentation yield. Quick Manage consumes
  // it internally without storing an extra command or changing the box score.
  if(interactive&&lastLive&&runnerEvents.some(e=>e.moves.length)){yield {...lastLive,...lastHalf,gameComplete:true,score:[...score],hits:[...hits],errors:[...records.errors],line:line.map(x=>[...x]),lastEvent,log:log.slice(-24),runnerEvents:runnerEvents.splice(0),choices:{pitchers:[],bench:[],runners:[[],[],[]],steal:false,bunt:false,ibb:false}};}
  const gameStats=records.finish();
  for(let i=0;i<2;i++){
    const t=teams[i],bp=now[i];bp.player.fatigue=clamp(bp.player.fatigue+bp.pitches*(bp.starter?.84:1.85),0,100);
    const tied=score[0]===score[1],won=score[i]>score[1-i];if(tied)t.T=(t.T||0)+1;else t[won?'W':'L']++;t.RS+=score[i];t.RA+=score[1-i];t.streak=tied?0:won?Math.max(0,t.streak)+1:Math.min(0,t.streak)-1;
    t.games.push({day:league.day,opponent:teams[1-i].id,home:i===1,rs:score[i],ra:score[1-i]});
  }
  return {day:league.day,away:away.id,home:home.id,score,hits,line,log,playByPlay,box:gameStats.bats.flat(),...gameStats,starters:starts.map(p=>p.name)};
}
export function simulateGame(league,fixture,r,record=false){return simulateGameSteps(league,fixture,r,record,false).next().value;}
export function* advanceDaySteps(league,interactiveLeague=null){
  if(league.day>=league.schedule.length)return false;
  if(!Number.isInteger(league.recordingSinceDay)||league.recordVersion!==2)upgradeGameRecords(league);
  const r=random(league.rng);
  if(league.market){upgradeLife(league);recoverHealth(league);}
  for(const t of league.teams)for(const p of t.roster){p.fatigue=Math.max(0,p.fatigue-(t.rotation.includes(p.id)?22:24));if(league.market){const span=Math.max(187,league.schedule.length),elapsed=Math.floor((league.day+1)*span/league.schedule.length)-Math.floor(league.day*span/league.schedule.length);p.serviceThisSeason=Math.min(172,(p.serviceThisSeason||0)+elapsed);}}
  if(league.market)for(const t of league.teams)for(const p of t.reserve||[]){if(p.injury?.mlbIL){const span=Math.max(187,league.schedule.length),elapsed=Math.floor((league.day+1)*span/league.schedule.length)-Math.floor(league.day*span/league.schedule.length);p.serviceThisSeason=Math.min(172,(p.serviceThisSeason||0)+elapsed);}else if(p.optionAssignment?.year===league.season){p.optionAssignment.days=(p.optionAssignment.days||0)+1;p.optionDays=(p.optionDays||0)+1;if(p.optionDays>=20&&p.optionUsedSeason!==league.season){p.contract.optionYears=Math.max(0,p.contract.optionYears-1);p.optionUsedSeason=league.season;}}}
  for(const fixture of league.schedule[league.day]){
    const watched=fixture.home===league.userTeam||fixture.away===league.userTeam;
    const game=interactiveLeague==='MLB'&&watched?yield* simulateGameSteps(league,fixture,r,true,true):simulateGame(league,fixture,r,watched);
    gameInjuries(league,[league.teams[fixture.away],league.teams[fixture.home]],game);
    if(watched)league.lastGame=game;
  }
  advanceMinorDay(league);minorInjuries(league);league.day++;league.rng=r.state();if(league.kbo)yield* syncKboDaySteps(league,interactiveLeague==='KBO');if(league.market){developmentTick(league);dynastyTick(league,simulateGame,random);}return true;
}
export function advanceDay(league){return advanceDaySteps(league).next().value;}
export function advance(league,n=1){for(let i=0;i<n&&advanceDay(league);i++);return league;}
export function standings(league){return [...league.teams].sort((a,b)=>b.W/(b.W+b.L||1)-a.W/(a.W+a.L||1)||(b.RS-b.RA)-(a.RS-a.RA)||a.id-b.id);}
export function dateAt(day,season=2027){const d=new Date(Date.UTC(season,2,30+day));return d.toISOString().slice(0,10);}

