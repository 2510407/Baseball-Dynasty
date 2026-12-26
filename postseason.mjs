// Persisted postseason brackets. Regular-season totals are never changed.
import {emptyStats,random,simulateGame,simulateGameSteps,standings} from './engine.mjs?v=0.11.3';
const winpct=t=>t.W/(t.W+t.L||1);
const gamesPct=(t,predicate)=>{const g=t.games.filter(predicate);return g.length?g.filter(x=>x.rs>x.ra).length/g.length:0;};
function better(l,a,b){
 const x=l.teams[a],y=l.teams[b];return winpct(y)-winpct(x)
 ||gamesPct(y,g=>g.opponent===a)-gamesPct(x,g=>g.opponent===b)
 ||gamesPct(y,g=>l.teams[g.opponent]?.league===y.league&&l.teams[g.opponent]?.division===y.division)-gamesPct(x,g=>l.teams[g.opponent]?.league===x.league&&l.teams[g.opponent]?.division===x.division)
 ||gamesPct(y,g=>l.teams[g.opponent]?.league===y.league)-gamesPct(x,g=>l.teams[g.opponent]?.league===x.league)
 ||(y.RS-y.RA)-(x.RS-x.RA)||a-b;
}
const patterns={wc:[0,0,0],kwc:[0,0],five:[0,0,1,1,0],seven:[0,0,1,1,1,0,0]};
const series=(id,label,group,round,need,pattern,a=null,b=null,extra={})=>({id,label,group,round,need,pattern,a,b,wins:[0,0],wa:0,wb:0,adv:0,games:[],scores:[],nextDay:null,winner:null,replays:[],...extra});
function initial(l,kind,startDay){
 const p={version:1,kind,season:l.season,day:startDay,round:0,champion:null,series:[],seeds:{},results:[],stats:{},teamGames:{}};
 if(kind==='MLB'){
  for(const group of ['American','National']){
   const list=l.teams.filter(t=>t.league===group).map(t=>t.id).sort((a,b)=>better(l,a,b));
   const div=['East','Central','West'].map(d=>list.find(id=>l.teams[id].division===d)).sort((a,b)=>better(l,a,b));
   if(list.length!==15||div.some(x=>x==null))throw Error('MLB 포스트시즌 구단 정보 오류');
   const seed=[...div,...list.filter(id=>!div.includes(id)).slice(0,3)];seed.forEach((id,i)=>p.seeds[id]=i+1);
   const g=group==='American'?'AL':'NL';
   p.series.push(series(g+'-WC36','WILD CARD',g,0,2,'wc',seed[2],seed[5]),series(g+'-WC45','WILD CARD',g,0,2,'wc',seed[3],seed[4]),
     series(g+'-DS1','DIVISION SERIES',g,1,3,'five',seed[0],null,{fromB:g+'-WC45'}),
     series(g+'-DS2','DIVISION SERIES',g,1,3,'five',seed[1],null,{fromB:g+'-WC36'}),
     series(g+'-CS','CHAMPIONSHIP SERIES',g,2,4,'seven',null,null,{fromA:g+'-DS1',fromB:g+'-DS2'}));
  }
  p.series.push(series('WS','WORLD SERIES','MLB',3,4,'seven',null,null,{fromA:'AL-CS',fromB:'NL-CS'}));
 }else{
  const ranks=standings(l).slice(0,5).map(t=>t.id);ranks.forEach((id,i)=>p.seeds[id]=i+1);
  p.series=[series('K-WC','와일드카드','KBO',0,2,'kwc',ranks[3],ranks[4],{adv:1}),
   series('K-DS','준플레이오프','KBO',1,3,'five',ranks[2],null,{fromB:'K-WC'}),
   series('K-CS','플레이오프','KBO',2,3,'five',ranks[1],null,{fromB:'K-DS'}),
   series('KS','한국시리즈','KBO',3,4,'seven',ranks[0],null,{fromB:'K-CS'})];
 }
 for(const s of p.series.filter(s=>s.round===0))s.nextDay=startDay;
 return p;
}
export const createPostseason=(l,kind,startDay=l.schedule.length+1)=>initial(l,kind,startDay);
const active=p=>p.series.filter(s=>s.round===p.round&&s.winner==null&&s.a!=null&&s.b!=null);
function slot(s){
 const pattern=patterns[s.pattern],i=s.games.length;
 if(i<pattern.length)return {home:pattern[i]===0?s.a:s.b,number:i+1,replay:false};
 const q=s.replays[0];return q?{home:q.home,number:i+1,replay:true,original:q.number}:null;
}
export function nextPostseasonFixture(p,teamId){
 if(!p||p.champion!=null)return null;
 const s=active(p).filter(s=>s.a===teamId||s.b===teamId).sort((a,b)=>a.nextDay-b.nextDay)[0];
 if(!s)return null;const q=slot(s);return q&&{day:s.nextDay,away:q.home===s.a?s.b:s.a,home:q.home,label:s.label,group:s.group,number:q.number,seriesId:s.id,wins:[...s.wins],a:s.a,b:s.b,need:s.need,adv:s.adv};
}
function advanceRound(l,p,day){
 if(!p.series.filter(s=>s.round===p.round).every(s=>s.winner!=null))return;
 if(p.round===3){p.champion=p.series.find(s=>s.round===3).winner;p.finishedDay=day;return;}
 p.round++;
 for(const s of p.series.filter(s=>s.round===p.round)){
  if(s.fromA)s.a=p.series.find(t=>t.id===s.fromA).winner;
  if(s.fromB)s.b=p.series.find(t=>t.id===s.fromB).winner;
  if(p.kind==='MLB'&&p.round>=2&&(p.round===2?p.seeds[s.b]<p.seeds[s.a]:better(l,s.a,s.b)>0))[s.a,s.b]=[s.b,s.a];
  s.nextDay=day+2;
 }
}
// Series results are separate from regular-season W/L, stats, player awards and service.
function* playSteps(l,p,s,day,r,watched,interactive=false){
 const q=slot(s);if(!q)throw Error('포스트시즌 일정 오류');
 const away=q.home===s.a?s.b:s.a,home=q.home,teams=l.teams.slice();
 for(const id of [away,home]){
  const t=l.teams[id],games=p.teamGames[id]||[];
  teams[id]={...t,roster:t.roster.map(x=>({...x,stats:{...(p.stats[x.id]||emptyStats())}})),lineup:[...t.lineup],lineupPositions:[...t.lineupPositions],rotation:[...t.rotation],bullpen:structuredClone(t.bullpen||[]),W:0,L:0,T:0,RS:0,RA:0,streak:0,games:[...games]};
 }
 const ctx={teams,day,userTeam:l.userTeam,recordingSinceDay:0,recordVersion:2,rules:{...l.rules,ghostRunner:false,maxInnings:p.kind==='KBO'?15:100,allowTie:p.kind==='KBO'}};
 const g=interactive&&watched?yield* simulateGameSteps(ctx,{away,home},r,true,true):simulateGame(ctx,{away,home},r,watched);
 for(const id of [away,home]){
  const t=l.teams[id],clone=teams[id];t.rotationIndex=clone.rotationIndex;
  p.teamGames[id]=clone.games;for(const cp of clone.roster){p.stats[cp.id]=cp.stats;const x=t.roster.find(x=>x.id===cp.id);if(x)x.fatigue=cp.fatigue;}
 }
 const a=g.away===s.a?g.score[0]:g.score[1],b=g.away===s.b?g.score[0]:g.score[1];
 if(q.replay)s.replays.shift();
 if(a>b)s.wins[0]++;else if(b>a)s.wins[1]++;else if(s.pattern!=='kwc')s.replays.push({home,number:q.original||q.number});
 s.wa=s.wins[0]+s.adv;s.wb=s.wins[1];s.games.push([a,b]);s.scores.push([away,home,...g.score]);
 g.postseason={seriesId:s.id,label:s.label,group:s.group,number:q.number,replay:q.replay,wins:[...s.wins],a:s.a,b:s.b,adv:s.adv};
 p.results.push(g);if(watched)l.lastGame=g;
 // WC #4 advances on a win or a tie; #5 needs two outright wins.
 if(s.pattern==='kwc'){if(a>=b)s.winner=s.a;else if(s.wins[1]===2)s.winner=s.b;}
 else if(s.wins[0]>=s.need)s.winner=s.a;else if(s.wins[1]>=s.need)s.winner=s.b;
 if(s.winner!=null){s.nextDay=null;return;}
 const next=slot(s);if(!next)throw Error('시리즈 승부 처리 오류');
 // Rest day on travel; tied KBO games are replayed after the scheduled games.
 s.nextDay=day+(next.home!==home&&(!next.replay||q.replay||s.replays.length>1)?2:1);
}
export function* stepPostseasonSteps(l,p,day=p.day,watch=true,interactive=false){
 if(!p||p.champion!=null)return false;
 p.day=day;const r=random(l.rng);
 // Recover once per date, including travel/bye dates.
 for(const t of l.teams)for(const x of t.roster)x.fatigue=Math.max(0,(x.fatigue||0)-25);
 for(const s of active(p))if(s.nextDay<=day)yield* playSteps(l,p,s,day,r,watch&&(s.a===l.userTeam||s.b===l.userTeam),interactive);
 l.rng=r.state();advanceRound(l,p,day);p.day=day+1;return true;
}
export function stepPostseason(l,p,day=p.day,watch=true){return stepPostseasonSteps(l,p,day,watch).next().value;}
export function postseasonSummary(p){return p&&{champion:p.champion,series:p.series.map(({label,a,b,wins,wa,wb,adv,games,scores,winner,group})=>({label,a,b,wins,wa,wb,adv,games,scores,winner,group}))};}
