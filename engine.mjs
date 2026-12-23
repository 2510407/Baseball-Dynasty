// BD27 — deterministic, dependency-free simulation core.
import {ensureClubManagement,chooseReliever,preferredReliefRole,assignment,fitsPosition} from './club-management.mjs?v=0.4.9';
import {extraStats,upgradeGameRecords,gameRecorder} from './game-records.mjs?v=0.4.9';
import {pitchTypes,pickPitch} from './pitch-model.mjs?v=3';
import {ratePlayer,validateRoster} from './mlb-roster.mjs?v=0.4.9';
export const VERSION = '0.4.9';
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
const emptyStats=()=>({PA:0,AB:0,H:0,D2:0,D3:0,HR:0,BB:0,K:0,HBP:0,R:0,RBI:0,IPouts:0,ER:0,HA:0,BBA:0,KA:0,HRA:0,Pitches:0,G:0,GS:0,...extraStats()});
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
  return {schema:SCHEMA,season:2027,seed:seed>>>0,rng:r.state(),userTeam,day:0,recordingSinceDay:0,teams,schedule,lastGame:null,...(mlbRoster?{rosterData:{type:"mlb",season:mlbRoster.season,asOf:mlbRoster.asOf,source:mlbRoster.source,ratingRevision:3}}:{})};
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
  const fatigue=Math.max(0,bp.pitches-(bp.starter?55+t.stamina*.42:12+t.stamina*.25))*0.004+bp.startFatigue*.0025;
  const platoon=s.contactL!==undefined&&s.contactR!==undefined?0:(b.hand==='S'||b.hand!==p.hand?.035:-.025);
  const zone=r()<clamp(.50+(command-65)*.003+(count.balls===3?.105:0)-(count.strikes===2?.04:0)-fatigue*.18,.31,.72);
  const swing=r()<clamp((zone?.69:.30)+(65-s.discipline)*.005+(count.strikes===2?.095:0)-(count.balls===3?.15:0),.08,.94);
  const velocity=clamp(mph+normal(r)*.8,45,106);
  const detail={pitch:pitch.name,velocity:p.pitchArsenal?.length?Math.round(velocity*10)/10:Math.round(velocity),zone};
  const velocityEffect=p.pitchArsenal?.length?clamp(mph-pitch.speed,83,104):t.velocity;
  if(!zone&&!swing)return {...detail,type:r()<.003?'HBP':'ball'};
  if(!swing)return {...detail,type:'strike'};
  const contact=clamp((zone?.86:.67)+(batContact-65)*.005-(stuff-65)*.0035+vision*.00065+clutch*.00065-(velocityEffect-92)*.009-(movement-65)*.0018-pitch.whiff+fatigue+platoon,.28,.96);
  if(r()>contact)return {...detail,type:'whiff'};
  if(r()<.47)return {...detail,type:'foul'};
  const hr=clamp(.046+(batPower-65)*.0017-(movement-65)*.0007-(t.hr9===undefined?(t.movement-65)*.0002:(t.hr9-65)*.0002)+fatigue*.08+platoon*.08,.009,.14);
  if(r()<hr)return {...detail,type:'HR'};
  const hit=clamp(.31+(batContact-65)*.003+clutch*.0006-(hSkill-65)*.0006+(s.speed-65)*.0011-(fielding-65)*.002-(movement-65)*.0011+fatigue*.09,.15,.46);
  if(r()<hit){const n=r();return {...detail,type:n<.018+(s.speed-65)*.00065?'3B':n<.23+(batPower-65)*.002?'2B':'1B'};}
  return {...detail,type:r()<.48?'groundout':'flyout'};
}
function activePitcher(team,starter){return {player:starter,starter:true,pitches:0,startFatigue:starter.fatigue,used:new Set([starter.id])};}
function changePitcher(team,bp,inning,lead){
  const p=bp.player,role=assignment(team,p);
  const limit=bp.starter?65+p.skills.stamina*.42:role==='LRP'?22+p.skills.stamina*.55:12+p.skills.stamina*.43;
  // A fresh closer can take over at the beginning of a save situation.
  const closer=team.bullpen.find(x=>x.role==='CP'),cp=closer&&player(team,closer.id);
  const saveChance=!bp.starter&&preferredReliefRole(inning,lead)==='CP'&&cp&&!bp.used.has(cp.id)&&cp.fatigue<45;
  if(!saveChance&&bp.pitches<limit&&!(bp.pitches>20&&bp.startFatigue>55))return;
  const next=saveChance?cp:chooseReliever(team,bp.used,inning,lead);
  if(!next)return;
  p.fatigue=clamp(p.fatigue+bp.pitches*(bp.starter?.66:1.45),0,100);
  bp.used.add(next.id);next.stats.G++;bp.player=next;bp.starter=false;bp.pitches=0;bp.startFatigue=next.fatigue;return next;
}
export function simulateGame(league,fixture,r,record=false){
  if(!Number.isInteger(league.recordingSinceDay))upgradeGameRecords(league);
  const away=league.teams[fixture.away],home=league.teams[fixture.home],teams=[away,home];
  const starts=teams.map(t=>{ensureClubManagement(t);const index=((Number.isInteger(t.rotationIndex)?t.rotationIndex:0)%t.rotation.length+t.rotation.length)%t.rotation.length;const p=player(t,t.rotation[index]);t.rotationIndex=(index+1)%t.rotation.length;p.stats.G++;p.stats.GS++;return p;});
  const now=teams.map((t,i)=>activePitcher(t,starts[i]));
  const order=[0,0],score=[0,0],hits=[0,0],line=[[],[]],log=[],playByPlay=[];
  const records=gameRecorder(teams,starts,score);
  const fielding=teams.map(t=>avg(t.lineup.map((id,i)=>({p:player(t,id),pos:t.lineupPositions[i]})).filter(x=>x.pos!=='DH').map(({p,pos})=>Math.max(0,p.skills.fielding-(fitsPosition(p,pos)?0:12)))));
  for(const t of teams)for(const id of t.lineup)player(t,id).stats.G++;
  let inn=1;
  function note(text){if(record)log.push(text);}
  for(;inn<=30;inn++){
    for(let side=0;side<2;side++){
      if(inn>=9&&side===1&&score[1]>score[0])break;
      const batTeam=teams[side],defTeam=teams[1-side],bp=now[1-side];
      const before=score[side];
      let outs=0,virtualOuts=0,bases=[null,null,null],pa=0;
      if(inn>=10){const prev=(order[side]+8)%9;bases[1]={p:player(batTeam,batTeam.lineup[prev]),pitcher:null,earned:false};}
      const run=(runner,batter,rbi=true,homeRun=false)=>{
        if(!runner||(!homeRun&&side===1&&inn>=9&&score[1]>score[0]))return;
        const responsible=runner.pitcher||bp.player,earned=runner.earned!==false&&virtualOuts<3;
        score[side]++;runner.p.stats.R++;responsible.stats.RA=(responsible.stats.RA||0)+1;
        if(earned)responsible.stats.ER++;if(rbi)batter.stats.RBI++;
        records.run(side,runner.p,batter,rbi,earned,responsible,now[side].player);
      };
      while(outs<3&&pa++<100){
        const replacement=changePitcher(defTeam,bp,inn,score[1-side]-score[side]);
        if(replacement)records.enter(1-side,replacement,false,bases.filter(Boolean).length);
        if(pa===1&&inn>=10&&bases[1]&&!bases[1].pitcher)bases[1].pitcher=bp.player;
        const batter=player(batTeam,batTeam.lineup[order[side]]),pitcher=bp.player;
        const bs=batter.stats,ps=pitcher.stats;
        const runner={p:batter,pitcher,earned:true};
        const row=records.bats.get(batter.id),pr=records.arms.get(pitcher.id);
        const count={balls:0,strikes:0};
        let result,pitches=0;
        do{
          result=platePitch(r,batter,pitcher,bp,count,fielding[1-side],Boolean(bases[1]||bases[2]));bp.pitches++;ps.Pitches++;pr.pitches++;pitches++;
          if(record)playByPlay.push({inning:inn,half:side===0?'Top':'Bot',batter:batter.name,pitcher:pitcher.name,count:count.balls+'-'+count.strikes,...result});
          if(result.type==='ball'){count.balls++;if(count.balls===4){result.type='BB';break;}}
          else if(result.type==='strike'||result.type==='whiff'){count.strikes++;if(count.strikes===3){result.type='K';break;}}
          else if(result.type==='foul'){if(count.strikes<2)count.strikes++;}
          else break;
          if(pitches>=40){result.type='groundout';break;}
        }while(true);
        let type=result.type;
        // A fielding misplay can turn a batted-ball out into a reach-on-error.
        // The virtual inning tracks outs that should have been made for earned runs.
        if(['groundout','flyout'].includes(type)&&r()<clamp(.017+(65-fielding[1-side])*.0006,.006,.045))type='ROE';
        if(record&&playByPlay.length)playByPlay.at(-1).type=type;
        bs.PA++;row.pa++;order[side]=(order[side]+1)%9;
        if(type==='BB'||type==='HBP'){
          if(type==='BB'){bs.BB++;ps.BBA++;row.bb++;pr.bb++;records.walks[side]++;}else bs.HBP++;
          if(bases[0]){if(bases[1]){if(bases[2])run(bases[2],batter);bases[2]=bases[1];}bases[1]=bases[0];}bases[0]=runner;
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
              bases[0]=null;outs++;virtualOuts++;ps.IPouts++;pr.ip++;
            }else if(type==='flyout'&&outs<3&&bases[2]&&r()<.22){
              bs.AB--;row.ab--;run(bases[2],batter);bases[2]=null;
            }
          }
          }
        note(inn+(side===0?'초':'말')+' · '+batter.name+' '+type+' · '+outs+' OUT · '+score[0]+'–'+score[1]);
        if(side===1&&inn>=9&&score[1]>score[0])break;
      }
      line[side].push(score[side]-before);
    }
    if(inn>=9&&score[0]!==score[1])break;
  }
  if(score[0]===score[1])throw new Error('Game exceeded 30 innings');
  const gameStats=records.finish();
  for(let i=0;i<2;i++){
    const t=teams[i],bp=now[i];bp.player.fatigue=clamp(bp.player.fatigue+bp.pitches*(bp.starter?.66:1.45),0,100);
    const won=score[i]>score[1-i];t[won?'W':'L']++;t.RS+=score[i];t.RA+=score[1-i];t.streak=won?Math.max(0,t.streak)+1:Math.min(0,t.streak)-1;
    t.games.push({day:league.day,opponent:teams[1-i].id,home:i===1,rs:score[i],ra:score[1-i]});
  }
  return {day:league.day,away:away.id,home:home.id,score,hits,line,log,playByPlay,box:gameStats.bats.flat(),...gameStats,starters:starts.map(p=>p.name)};
}
export function advanceDay(league){
  if(league.day>=league.schedule.length)return false;
  if(!Number.isInteger(league.recordingSinceDay))upgradeGameRecords(league);
  const r=random(league.rng);
  for(const t of league.teams)for(const p of t.roster)p.fatigue=Math.max(0,p.fatigue-(t.rotation.includes(p.id)?20:32));
  for(const fixture of league.schedule[league.day]){
    const watched=fixture.home===league.userTeam||fixture.away===league.userTeam;
    const game=simulateGame(league,fixture,r,watched);
    if(watched)league.lastGame=game;
  }
  league.day++;league.rng=r.state();return true;
}
export function advance(league,n=1){for(let i=0;i<n&&advanceDay(league);i++);return league;}
export function standings(league){return [...league.teams].sort((a,b)=>b.W/(b.W+b.L||1)-a.W/(a.W+a.L||1)||(b.RS-b.RA)-(a.RS-a.RA)||a.id-b.id);}
export function dateAt(day){const d=new Date(Date.UTC(2027,2,30+day));return d.toISOString().slice(0,10);}

