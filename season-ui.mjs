import {dateAt,isPitcher,battingAverage,ops,era} from './engine.mjs?v=0.11.3';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DAY=86400000;
const dayIndex=(d,year)=>Math.round((d.getTime()-Date.parse(dateAt(0,year)+'T00:00:00Z'))/DAY);
const iso=d=>d.toISOString().slice(0,10);
const fmt=(v,n=3)=>v.toFixed(n).replace(n===3?/^0\./:/^$/ ,'.');
export function projectedStarters(league,t,horizon=10){
 const picks=new Map();let cursor=t.rotationIndex;
 for(let d=league.day;d<=league.day+horizon&&d<league.schedule.length;d++){
  if(!league.schedule[d].some(g=>g.home===t.id||g.away===t.id))continue;
  const slot=((cursor%t.rotation.length)+t.rotation.length)%t.rotation.length;
  picks.set(d,{p:t.roster.find(p=>p.id===t.rotation[slot]),slot:slot+1});cursor++;
 }
 return picks;
}
export const monthForDay=(day,year=2027)=>dateAt(day,year).slice(0,7);
export function calendarView({league,t,month,mark,abbr}){
 const first=new Date(month+'-01T00:00:00Z'),year=first.getUTCFullYear(),m=first.getUTCMonth();
 const days=new Date(Date.UTC(year,m+1,0)).getUTCDate(),offset=first.getUTCDay(),weeks=Math.ceil((days+offset)/7);
 const now=monthForDay(league.day,league.season),start=monthForDay(0,league.season),end=monthForDay(league.schedule.length-1,league.season);
 const fixtures=new Map(),results=new Map(t.games.map(g=>[g.day,g]));
 league.schedule.forEach((games,d)=>{const g=games.find(g=>g.home===t.id||g.away===t.id);if(g)fixtures.set(d,g);});
 const forecast=projectedStarters(league,t),dateLabel=first.toLocaleDateString('en-US',{year:'numeric',month:'long',timeZone:'UTC'});
 const cells=Array.from({length:weeks*7},(_,i)=>{
  const date=i-offset+1,d=dayIndex(new Date(Date.UTC(year,m,date)),league.season);
  if(date<1||date>days)return '<div class="bd-cal-cell other"></div>';
  const g=fixtures.get(d),res=results.get(d),pr=forecast.get(d),today=d===league.day,valid=d>=0&&d<league.schedule.length;
  if(!g)return '<div class="bd-cal-cell '+(today?'today ':'')+'off"><span class="bd-cal-day">'+date+'</span>'+(valid?'<span class="bd-cal-off">OFF DAY</span>':'')+'</div>';
  const home=g.home===t.id,opp=league.teams[home?g.away:g.home];
  return '<div class="bd-cal-cell '+(today?'today ':'')+(res?(res.rs===res.ra?'tied':res.rs>res.ra?'won':'lost'):'')+'"><div class="bd-cal-date"><b>'+date+'</b><small>'+(home?'HOME':'AWAY')+'</small></div><div class="bd-cal-opp">'+mark(opp)+'<b>'+abbr(opp)+'</b>'+(res?'<strong class="bd-cal-result">'+(res.rs===res.ra?'T':res.rs>res.ra?'W':'L')+' '+res.rs+'–'+res.ra+'</strong>':'')+'</div>'+(pr?.p?'<span class="bd-cal-starter" title="'+esc(pr.p.name)+'"><i>SP'+pr.slot+'</i>'+esc(pr.p.name)+'</span>':'')+'</div>';
 }).join('');
 const next=Array.from(forecast,([d,{p,slot}])=>p?'<div class="bd-cal-pred"><b>'+dateAt(d,league.season).slice(5)+'</b><span>SP'+slot+'</span><strong title="'+esc(p.name)+'">'+esc(p.name)+'</strong></div>':'').join('');
 return '<section class="bd-season-calendar"><header class="bd-season-head"><div><small>REGULAR SEASON</small><h2>'+esc(dateLabel)+'</h2></div><nav><button data-action="calendar:-1" '+(month<=start?'disabled':'')+' aria-label="이전 달">‹</button><button data-action="calendar-now" '+(month===now?'disabled':'')+'>오늘</button><button data-action="calendar:1" '+(month>=end?'disabled':'')+' aria-label="다음 달">›</button></nav></header><div class="bd-cal-grid" style="--weeks:'+weeks+'">'+['SUN','MON','TUE','WED','THU','FRI','SAT'].map(d=>'<div class="bd-cal-weekday">'+d+'</div>').join('')+cells+'</div><footer class="bd-cal-forecast"><b>예정 선발 · '+dateAt(league.day,league.season).slice(5)+' – '+dateAt(league.day+10,league.season).slice(5)+'</b><div class="bd-cal-preds">'+(next||'<span>예정 경기 없음</span>')+'</div></footer></section>';
}
export const leaderCategories={bat:[['AVG','타율'],['HR','홈런'],['RBI','타점'],['SB','도루'],['OPS','OPS']],pit:[['W','승수'],['ERA','평균자책점'],['KA','탈삼진'],['SV','세이브'],['WHIP','WHIP']]};
export function leaders({league,filter,sort,group,mark,abbr}){
 const pit=filter==='pit',cats=leaderCategories[filter],selected=cats.find(([k])=>k===sort)||cats[0];sort=selected[0];
 const get=p=>sort==='AVG'?battingAverage(p):sort==='OPS'?ops(p):sort==='ERA'?era(p):sort==='WHIP'?3*(p.stats.HA+p.stats.BBA)/p.stats.IPouts:(p.stats[sort]||0);
 const qualified=p=>['AVG','OPS'].includes(sort)?p.stats.PA>=Math.max(1,Math.ceil(p.team.games.length*3.1)):['ERA','WHIP'].includes(sort)?p.stats.IPouts>=Math.max(3,p.team.games.length*3):get(p)>0;
 const rows=league.teams.filter(t=>group==='MLB'||t.league===group).flatMap(t=>t.roster.filter(p=>isPitcher(p)===pit).map(p=>({...p,team:t}))).filter(qualified).sort((a,b)=>(['ERA','WHIP'].includes(sort)?get(a)-get(b):get(b)-get(a))||a.name.localeCompare(b.name)).slice(0,100);
 let prev=null,rank=0;
 return '<section class="bd-leaders"><header class="bd-season-head"><div><small>LEAGUE LEADERS</small><h2>'+esc(selected[1])+' <span>'+ (sort==='KA'?'SO':sort)+'</span></h2></div><nav class="bd-leader-groups">'+[['American','AL'],['National','NL'],['MLB','MLB'],['KBO','KBO']].map(([k,v])=>'<button class="'+(group===k?'active':'')+'" data-action="stats-group:'+k+'">'+v+'</button>').join('')+'</nav></header><div class="bd-leader-tabs"><button data-action="stats-prev" aria-label="이전 기록">‹</button>'+cats.map(([k,v])=>'<button class="'+(k===sort?'active':'')+'" data-action="stats-metric:'+k+'">'+v+'</button>').join('')+'<button data-action="stats-next" aria-label="다음 기록">›</button><div class="bd-leader-type"><button data-action="stats:bat" class="'+(!pit?'active':'')+'">타자</button><button data-action="stats:pit" class="'+(pit?'active':'')+'">투수</button></div></div><div class="bd-leader-table"><div class="bd-leader-row bd-leader-col"><span>RANK</span><span>TEAM</span><span>POS</span><span>PLAYER</span><span>'+ (sort==='KA'?'SO':sort)+'</span></div><div class="bd-leader-scroll" data-scroll-key="leaders">'+(rows.map((p,i)=>{const v=get(p),val=['AVG','OPS'].includes(sort)?fmt(v):['ERA','WHIP'].includes(sort)?fmt(v,2):v;if(val!==prev)rank=i+1;prev=val;return '<button data-action="player:'+p.id+'" class="bd-leader-row '+(p.team.id===league.userTeam?'mine':'')+'"><b>'+rank+'</b><span>'+mark(p.team)+abbr(p.team)+'</span><span>'+esc(p.pos)+'</span><strong>'+esc(p.name)+'</strong><b>'+val+'</b></button>';}).join('')||'<div class="bd-leader-empty">기록 요건을 충족한 선수가 없습니다.</div>')+'</div></div><footer class="bd-leader-foot">'+(['AVG','OPS'].includes(sort)?'규정 타석: 팀 경기당 3.1타석':['ERA','WHIP'].includes(sort)?'규정 이닝: 팀 경기당 1이닝':'')+'</footer></section>';
}
