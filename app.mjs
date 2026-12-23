import {animatePanel,bindTabSwipe,nextTabIndex} from './console-motion.mjs?v=0.3.1';
import {isOrientationBlocked} from './orientation.mjs?v=0.3.1';
import {displayTeam,activeVisualPack,visualState,logoMarkup,portraitMarkup,bindVisualImages} from './visual-pack.mjs?v=0.3.1';
import {VERSION,SCHEMA,clubs,createLeague,advanceDay,standings,player,battingAverage,ops,era,innings,isPitcher,pitchTypes,dateAt} from './engine.mjs?v=0.3.1';
import {listSaves,loadSave,saveCareer,careerOptions} from './franchise-saves.mjs?v=0.3.1';
const $=s=>document.querySelector(s), root=$('#app');
let lastRenderKey='',pendingMotion=0;
let league,slotId=null,view='hub',rosterFilter='all',statsFilter='bat',statsSort='OPS',rosterTeam=0,modal=null,message='',busy=false,saveStatus='자동 저장',gameTab='box',hubTab='home',hubSelected=null,plannedView='',viewHistory=[];
export function openFranchise(id,preferredTeam=0){
  league=loadSave(id);slotId=id;
  root.style?.setProperty('--club',displayTeam({id:preferredTeam,color:clubs[preferredTeam]?.[3]||'#7eaef2'}).color);
  rosterTeam=league.userTeam;rosterFilter='all';statsFilter='bat';statsSort='OPS';gameTab='box';modal=null;message='';saveStatus='자동 저장';busy=false;
  view='hub';hubTab='home';hubSelected=null;plannedView='';viewHistory=[];lastRenderKey='';render();
}
export function franchiseStatus(){
  const saves=listSaves(),s=saves[0];if(!s)return null;const [city,name]=clubs[s.teamId];return {...s,name:teamName({id:s.teamId,city,name}),count:saves.length};
}
const user=()=>league.teams[league.userTeam],team=id=>league.teams[id];
const ownerOf=id=>league.teams.find(t=>t.roster.some(p=>p.id===id));
const fmt=n=>Number(n).toFixed(3).replace(/^0/,'');
const money=n=>n.toLocaleString('ko-KR');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const teamName=t=>{const d=displayTeam(t);return [d.city,d.name].filter(Boolean).join(' ');};
const abbr=t=>esc(displayTeam(t).abbr);
const name=t=>esc(displayTeam(t).name);
const city=t=>esc(displayTeam(t).city);
const record=t=>t.W+'승 '+t.L+'패';
const pct=t=>fmt(t.W/(t.W+t.L||1));
const mark=t=>{const d=displayTeam(t);return `<span class="teammark ${d.logo?'bd-patched-badge':''}" style="--team:${d.color}">${logoMarkup(d)}</span>`;};
const teamCell=t=>`<div class="namecell">${mark(t)}<div><b>${name(t)}</b><small>${city(t)}</small></div></div>`;
const label=(s)=>`<span class="muted">${esc(s)}</span>`;
const ovr=s=>`<span class="rating ${s>=80?'high':s<58?'low':''}">${s}</span>`;
const btn=(text,action,cl='',disabled=false)=>`<button class="btn ${cl}" data-action="${action}" ${disabled?'disabled':''}>${text}</button>`;
const chip=(text,action,active)=>`<button class="chip ${active?'active':''}" data-action="${action}">${text}</button>`;
function panel(title,content,right=''){return `<section class="panel"><div class="panel-head"><h2>${title}</h2>${right}</div>${content}</section>`;}
function table(headers,rows){return `<div class="tablewrap"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr class="${r.mine?'mine':''}">${r.cells.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;}
function heading(kicker,title,desc,right=''){return `<header class="heading"><div><div class="eyebrow">${kicker}</div><h1>${title}</h1><p>${desc}</p></div>${right}</header>`;}
function save(){try{saveCareer(slotId,league);saveStatus='자동 저장 완료';return true;}catch(e){saveStatus='저장 실패 — 브라우저 공간을 확인하세요.';message=saveStatus;return false;}}
function nextFixture(t=user()){
  for(let i=league.day;i<league.schedule.length;i++){
    const f=league.schedule[i].find(x=>x.home===t.id||x.away===t.id);
    if(f)return {day:i,away:team(f.away),home:team(f.home)};
  }return null;
}
function stat(title,value,small){return `<div class="stat"><div class="label">${title}</div><strong>${value}</strong><small>${small}</small></div>`;}
function matchup(a,h,score=null){
  return `<div class="matchrow"><div class="matchclub">${mark(a)}<b>${name(a)}</b><small>${city(a)} · AWAY</small></div><div class="center">${score?`<div class="score">${score[0]} : ${score[1]}</div><div class="sub">FINAL</div>`:'<div class="versus">VS</div>'}</div><div class="matchclub">${mark(h)}<b>${name(h)}</b><small>${city(h)} · HOME</small></div></div>`;
}
function divisionTable(t){
  const list=standings(league).filter(x=>x.league===t.league&&x.division===t.division),lead=list[0];
  return table(['#','구단','W','L','PCT','GB'],list.map((x,i)=>({mine:x.id===user().id,cells:[i+1,teamCell(x),x.W,x.L,pct(x),i?((lead.W-x.W+x.L-lead.L)/2).toFixed(1):'—']})));
}
function dashboard(){
  const t=user(),next=nextFixture(),last=league.lastGame,rank=standings(league).filter(x=>x.league===t.league&&x.division===t.division).findIndex(x=>x.id===t.id)+1;
  const p=player(t,t.rotation[t.rotationIndex%5]);
  const records=t.games.slice(-7).reverse();
  return heading('CLUBHOUSE',esc(teamName(t)), '2027 시즌 · '+t.league+' '+t.division)+
  `<div class="cards">${stat('정규 시즌',t.W+'–'+t.L,(t.W+t.L)+' / 162경기')}${stat('승률',pct(t),'지구 '+rank+'위')}${stat('득실차',(t.RS-t.RA>0?'+':'')+(t.RS-t.RA),t.RS+'득점 · '+t.RA+'실점')}${stat('팀 전력',Math.round(t.roster.reduce((s,p)=>s+p.ovr,0)/26),'26인 로스터')}</div>
  <div class="grid split">
  ${panel('다음 경기',next?`<div class="match"><div class="sub center">${dateAt(next.day)} · 정규 시즌</div>${matchup(next.away,next.home)}<div class="center sub">예정 선발 · ${esc(p.name)} <span class="rating">${p.ovr}</span></div></div>`:'<div class="empty">정규 시즌이 끝났습니다.</div>',btn('다음 경기','nav:pregame','sm primary',!next||busy))}
  ${panel('시즌 진행',`<div class="bodypad"><div class="sub">정규 시즌</div><div class="score" style="font-size:34px;margin:12px 0">${t.W+t.L}<span class="muted" style="font-size:18px"> / 162</span></div><div class="progress"><span style="width:${(t.W+t.L)/162*100}%"></span></div><div class="sub" style="margin-top:12px">${t.streak===0?'개막 준비':Math.abs(t.streak)+(t.streak>0?'연승':'연패')} · 리그 전체 일정 ${league.day}/${league.schedule.length}일</div></div>`)}
  ${panel('지구 순위',divisionTable(t),btn('전체','nav:league','ghost sm'))}
  ${panel('최근 경기',records.length?`<div class="bodypad">${records.map(g=>`<div class="fixture"><span class="sub">${dateAt(g.day).slice(5)}</span>${mark(team(g.opponent))}<span>VS ${name(team(g.opponent))} <small class="sub">· ${g.home?'홈':'원정'}</small></span><span class="result ${g.rs>g.ra?'win':'loss'}">${g.rs>g.ra?'W':'L'} ${g.rs}–${g.ra}</span></div>`).join('')}</div>`:'<div class="empty">아직 진행된 경기가 없습니다.</div>',btn('경기 센터','nav:game','ghost sm'))}
  </div>`;
}
function playerClick(p){return `<button class="btn ghost sm" data-action="player:${p.id}" style="border:0;text-align:left;padding:3px 0">${esc(p.name)}</button>`;}
function roster(){
 let t=team(rosterTeam),ps=t.roster.filter(p=>rosterFilter==='all'||(rosterFilter==='pit')===isPitcher(p));
 return heading('DEPTH CHART','선수단',esc(teamName(t))+' · 26명',`<select class="select" id="rosterTeam">${league.teams.map(x=>`<option value="${x.id}" ${x.id===t.id?'selected':''}>${esc(teamName(x))}</option>`).join('')}</select>`)+
 `<div class="toolbar section">${chip('전체','filter:all',rosterFilter==='all')}${chip('타자','filter:bat',rosterFilter==='bat')}${chip('투수','filter:pit',rosterFilter==='pit')}</div>`+
 panel('활성 로스터',table(['선수','POS','AGE','HAND','OVR','POT','G',rosterFilter==='pit'?'ERA':'AVG','피로'],ps.map(p=>({cells:[playerClick(p),p.pos,p.age,p.hand,ovr(p.ovr),p.potential,p.stats.G,p.stats.G?(isPitcher(p)?era(p).toFixed(2):fmt(battingAverage(p))):'—',isPitcher(p)?`${Math.round(p.fatigue)}% <span class="fatigue"><span style="width:${p.fatigue}%"></span></span>`:'—']}))),`<span class="sub">선수 이름 클릭 → 프로필</span>`);
}
function lineup(){
 const t=user();
 return heading('LINEUPS','라인업','타순과 야수 교체는 다음 경기부터 반영됩니다.')+
 '<div class="grid bd-detail-pair">'+
 panel('선발 타순',`<div class="bodypad">${t.lineup.map((id,i)=>{const p=player(t,id);return `<div class="lineup-row"><span class="n">${i+1}</span><div class="pl"><b>${playerClick(p)}</b><div class="sub">${p.pos} · ${p.hand} · CON ${p.skills.contact} / POW ${p.skills.power}</div></div>${ovr(p.ovr)}${btn('↑','order:'+i+':-1','sm ghost',i===0)}${btn('↓','order:'+i+':1','sm ghost',i===8)}</div>`;}).join('')}</div>`)+
 panel('벤치',table(['선수','포지션','OVR','교체'],t.roster.filter(p=>!isPitcher(p)&&!t.lineup.includes(p.id)).map(p=>({cells:[playerClick(p),p.pos,ovr(p.ovr),btn('기용','sub:'+p.id,'sm ghost')]}))))+'</div>';
}
function rotation(){
 const t=user();
 return heading('PITCHING ROTATION','투수 로테이션','다음 선발과 불펜의 현재 상태')+
 '<div class="grid bd-detail-pair">'+
 panel('5인 선발 로테이션',`<div class="bodypad">${t.rotation.map((id,i)=>{const p=player(t,id);return `<div class="lineup-row"><span class="n">${i+1}</span><div class="pl"><b>${playerClick(p)}</b><div class="sub">${p.hand}HP · ${p.skills.velocity} mph · 피로 ${Math.round(p.fatigue)}%</div></div>${ovr(p.ovr)}${i===t.rotationIndex?'<span class="win" style="font-size:11px">NEXT</span>':btn('다음 선발','starter:'+i,'sm ghost')}</div>`;}).join('')}</div>`)+
 panel('불펜',table(['선수','OVR','피로','ERA'],t.roster.filter(p=>p.pos==='RP').map(p=>({cells:[playerClick(p),ovr(p.ovr),Math.round(p.fatigue)+'%',p.stats.IPouts?era(p).toFixed(2):'—']}))))+'</div>';
}
function leagueView(){
 return heading('STANDINGS','리그 순위','30구단 · 2개 리그 · 6개 지구')+`<div class="grid">${[0,5,10,15,20,25].map(i=>panel(team(i).league+' · '+team(i).division,divisionTable(team(i)))).join('')}</div>`;
}
function stats(){
 const pit=statsFilter==='pit',ps=league.teams.flatMap(t=>t.roster.map(p=>({...p,team:t}))).filter(p=>isPitcher(p)===pit);
 const get=(p,k)=>k==='AVG'?battingAverage(p):k==='OPS'?ops(p):k==='ERA'?era(p):k==='IP'?p.stats.IPouts:p.stats[k];
 const cols=pit?['ERA','IP','KA','BBA','Pitches']:['AVG','OPS','HR','RBI','H','BB','K','PA'];
 const eligible=p=>['AVG','OPS'].includes(statsSort)?p.stats.PA>=Math.max(1,Math.floor(p.team.games.length*2.5)):statsSort==='ERA'?p.stats.IPouts>=Math.max(1,p.team.games.length*2):true;
 const rows=ps.filter(p=>eligible(p)).sort((a,b)=>statsSort==='ERA'?get(a,statsSort)-get(b,statsSort):get(b,statsSort)-get(a,statsSort)).slice(0,100);
 return heading('LEADERBOARD','리그 기록','전체 선수 기록 · 선택한 지표 상위 100명')+`<div class="toolbar section">${chip('타자','stats:bat',!pit)}${chip('투수','stats:pit',pit)}<select class="select" id="statSort">${cols.map(k=>`<option ${k===statsSort?'selected':''}>${k}</option>`).join('')}</select></div>`+
 panel('리더보드',rows.length?table(['#','선수','팀','POS',...cols],rows.map((p,i)=>({mine:p.team.id===user().id,cells:[i+1,playerClick(p),abbr(p.team),p.pos,...cols.map(k=>k==='AVG'||k==='OPS'?fmt(get(p,k)):k==='ERA'?era(p).toFixed(2):k==='IP'?innings(p):get(p,k))]}))):'<div class="empty">기록 요건을 충족한 선수가 없습니다. 시즌을 진행하세요.</div>');
}
function scheduleView(){
 const t=user(),fixtures=league.schedule.flatMap((day,i)=>day.filter(g=>g.home===t.id||g.away===t.id).map(g=>({...g,day:i})));
 const games=new Map(t.games.map(g=>[g.day,g]));
 return heading('CALENDAR','경기 일정','정규 시즌 162경기 · 홈 81 / 원정 81')+
 panel('시즌 일정',table(['#','날짜','상대','장소','결과'],fixtures.map((g,i)=>{const old=games.get(g.day);return {mine:g.day===nextFixture(t)?.day,cells:[i+1,dateAt(g.day),teamCell(team(g.home===t.id?g.away:g.home)),g.home===t.id?'홈':'원정',old?`<b class="${old.rs>old.ra?'win':'loss'}">${old.rs>old.ra?'W':'L'} ${old.rs}–${old.ra}</b>`:'예정']};})));
}
function game(){
 const g=league.lastGame;if(!g)return heading('GAME CENTER','경기 센터','가장 최근 우리 구단 경기')+panel('경기 결과','<div class="empty">경기를 진행하면 투구 기록과 박스스코어를 확인할 수 있습니다.</div>');
 const a=team(g.away),h=team(g.home),n=Math.max(...g.line.map(l=>l.length));
 const board=table(['팀',...Array.from({length:n},(_,i)=>i+1),'R','H'],[a,h].map((t,i)=>({mine:t.id===user().id,cells:[abbr(t),...Array.from({length:n},(_,j)=>g.line[i][j]??'X'),g.score[i],g.hits[i]]})));
 const box=table(['팀','선수','PA','H','HR','BB','K'],g.box.map(p=>({cells:[esc(activeVisualPack()?.teams[clubs.findIndex(c=>c[2]===p.team)]?.abbr||p.team),esc(p.name),p.pa,p.h,p.hr,p.bb,p.k]})));
 const events=gameTab==='pitch'?table(['이닝','타자','투수','카운트','구종','mph','결과'],g.playByPlay.map(p=>({cells:[p.inning+' '+p.half,esc(p.batter),esc(p.pitcher),p.count,p.pitch,p.velocity,p.type]}))):gameTab==='log'?`<div class="log">${g.log.map(l=>`<div>${esc(l)}</div>`).join('')}</div>`:box;
 return heading('GAME CENTER','경기 센터',dateAt(g.day)+' · 최종 결과')+`<div class="section">${panel('스코어보드',`<div class="match">${matchup(a,h,g.score)}<div class="center sub">선발 ${esc(g.starters[0])} / ${esc(g.starters[1])}</div></div>${board}`)}</div><div class="toolbar section">${chip('박스스코어','game:box',gameTab==='box')}${chip('타석 중계','game:log',gameTab==='log')}${chip('투구 추적','game:pitch',gameTab==='pitch')}</div>${panel(gameTab==='pitch'?'투구 추적 · '+g.playByPlay.length+'구':gameTab==='log'?'타석 결과':'타자 기록',events)}`;
}
function settings(){
 return heading('FRANCHISE','게임 관리','로컬 저장 및 신규 커리어')+`<div class="grid">${panel('저장 데이터',`<div class="bodypad"><p>현재 커리어는 이 브라우저에 자동 저장됩니다.</p><p class="sub">${esc(saveStatus)} · 시드 ${league.seed} · 스키마 ${SCHEMA}</p><p class="sub">판타지 드래프트 ${careerOptions(league.options).fantasyDraft?'ON':'OFF'} · 무제한 예산 ${careerOptions(league.options).unlimitedBudget?'ON':'OFF'}</p><div class="toolbar">${btn('지금 저장','save','primary')}${btn('JSON 백업','export','ghost')}</div></div>`)}${panel('새 커리어',`<div class="bodypad"><p>새 구단과 옵션으로 별도의 커리어를 시작합니다. 현재 저장 데이터는 유지됩니다.</p>${btn('새 게임','reset','ghost')}</div>`)}${panel('개발 정보',`<div class="bodypad"><b>Baseball Dynasty 27 · v${VERSION}</b><p class="sub">MLB 구단 외형 · 가상 선수단 · 독자적인 투구 단위 경기 엔진</p><p class="sub">현 버전은 정규 시즌과 경기 기록까지 지원합니다. 포스트시즌, 계약, 트레이드, 마이너리그, 외부 로스터 볼트는 개발 예정입니다.</p><a href="https://github.com/2510407/Baseball-Dynasty" target="_blank" rel="noopener">GitHub 저장소</a></div>`)}</div>`;
}
function playerModal(p){
 const t=ownerOf(p.id),pit=isPitcher(p);
 const skills=Object.entries(p.skills);
 return `<div class="modal"><section class="dialog"><div class="panel-head"><h2>선수 프로필</h2>${btn('닫기','close','ghost sm')}</div><div class="bodypad"><div class="namecell">${mark(t)}<div><h1 style="margin:0">${esc(p.name)}</h1><div class="sub">${esc(teamName(t))} · ${p.pos} · ${p.age}세 · ${p.hand}</div></div></div><div class="cards" style="margin-top:20px">${stat('OVR',p.ovr,'현재 능력')}${stat('POT',p.potential,'잠재력')}${stat('G',p.stats.G,'출장 경기')}${stat(pit?'ERA':'OPS',p.stats.G?(pit?era(p).toFixed(2):fmt(ops(p))):'—','2027 시즌')}</div>${skills.map(([k,v])=>`<div style="display:grid;grid-template-columns:120px 1fr 55px;align-items:center;gap:10px;margin:12px 0"><span>${esc(({stuff:'구위',command:'제구',movement:'무브먼트',stamina:'스태미나',velocity:'구속',contact:'컨택',power:'파워',discipline:'선구안',speed:'주력',fielding:'수비'})[k]||k)}</span><div class="progress"><span style="width:${Math.min(100,v)}%"></span></div><b>${v}${k==='velocity'?' mph':''}</b></div>`).join('')}${pit?`<p class="sub">구종 · ${p.repertoire.map(i=>pitchTypes[i].name).join(' / ')}</p>`:''}</div></section></div>`;
}
function overlay(){
 if(typeof modal==='object'&&modal?.player){return playerModal(modal.player);}
 if(typeof modal==='object'&&modal?.sub){const t=user(),p=modal.sub;const valid=q=>p.pos===q.pos||p.pos==='UTIL'&&q.pos!=='C'||p.pos==='IF'&&['1B','2B','3B','SS','DH'].includes(q.pos)||p.pos==='OF'&&['LF','CF','RF','DH'].includes(q.pos);return `<div class="modal"><section class="dialog"><div class="panel-head"><h2>${esc(p.name)} 기용</h2>${btn('닫기','close','ghost sm')}</div><div class="bodypad">${t.lineup.map((id,i)=>{const q=player(t,id);return `<div class="lineup-row"><span class="n">${i+1}</span><span class="pl">${esc(q.name)} · ${q.pos}</span>${btn('교체','replace:'+i+':'+p.id,'sm ghost',!valid(q))}</div>`;}).join('')}</div></section></div>`;}
 return '';
}
const plannedLabels={'GM GOALS':'구단 운영 목표','BUDGET':'예산 관리','MORALE':'선수단 사기','TRAINING':'선수 육성','UNLOCKABLES':'업적 및 보상','FREE AGENTS':'자유계약 선수','TRADES':'선수 트레이드','DRAFT':'신인 드래프트','CONTRACTS':'선수 계약'};
function planned(){
 const title=plannedLabels[plannedView]||plannedView;
 return heading(esc(plannedView),esc(title),'')+panel(esc(title),plannedView==='BUDGET'?`<div class="bodypad"><p><b>무제한 예산 · ${careerOptions(league.options).unlimitedBudget?'ON':'OFF'}</b></p><p class="sub">신규 커리어에서 선택한 예산 규칙입니다. 계약·연봉 및 트레이드는 개발 예정입니다.</p></div>`:'<div class="empty">이 기능은 아직 개발 예정입니다.</div>');
}
function matchupSide(t,location){
 const d=displayTeam(t),starter=player(t,t.rotation[t.rotationIndex%5]);
 return `<div class="bd-match-side" data-location="${location.toLowerCase()}" style="--match-color:${esc(d.color)}"><div class="bd-match-identity"><div class="bd-match-team-info"><span class="bd-match-location">${location}</span>${mark(t)}<strong>${name(t)}</strong><span class="bd-match-record">${t.W}W · ${t.L}L</span></div>${d.portrait?`<span class="bd-match-photo-frame">${portraitMarkup(d,"bd-match-photo")}<span class="bd-match-photo-credit">${esc(d.playerName)} · 구단 대표 이미지</span></span>`:""}</div><div class="bd-match-starter"><span>예정 선발</span><b>${esc(starter?.name||'—')}</b><small>${starter?starter.hand+'HP · '+starter.ovr+' OVR · '+(starter.stats.IPouts?era(starter).toFixed(2)+' ERA':'— ERA'):''}</small></div></div>`;
}
function matchupHero(next,preview=false){
 if(!next)return `<section class="bd-match-hero bd-match-complete"><div class="bd-match-top"><h2>SEASON COMPLETE</h2></div><div class="bd-match-finished"><strong>${user().W}W – ${user().L}L</strong><span>정규 시즌 종료</span>${btn('최종 순위','nav:league','primary')}</div></section>`;
 return `<section class="bd-match-hero" aria-label="다음 경기"><div class="bd-match-top"><div><h2>${preview?'GAME PREVIEW':'PLAY NEXT GAME'}</h2><span>${dateAt(next.day)} · 정규 시즌</span></div></div><div class="bd-match-stage">${matchupSide(next.away,'AWAY')}<div class="bd-match-divider"><span class="bd-match-vs">VS</span></div>${matchupSide(next.home,'HOME')}</div><div class="bd-match-bottom">${btn(preview?'경기 시뮬레이션 시작':'다음 경기 열기  ›',preview?'play-next':'nav:pregame','primary',busy)}${preview?'':btn('1일 진행','sim:1','ghost',busy)}</div></section>`;
}
function pregame(){
 const next=nextFixture();
 return matchupHero(next,true);
}
const views={dashboard,roster,lineup,rotation,league:leagueView,stats,schedule:scheduleView,game,settings,planned,pregame};
const viewNames={dashboard:'CLUBHOUSE',roster:'ROSTER',lineup:'LINEUPS',rotation:'PITCHING ROTATION',league:'STANDINGS',stats:'PLAYER STATS',schedule:'CALENDAR',game:'GAME CENTER',settings:'GAME SETTINGS',pregame:'PLAY NEXT GAME'};
function goView(id,plannedName=''){
 if(view!==id||plannedView!==plannedName) viewHistory.push({view,plannedView});
 view=id;plannedView=plannedName;message='';modal=null;
}
function backView(){
 const previous=viewHistory.pop();view=previous?.view||'hub';plannedView=previous?.plannedView||'';message='';modal=null;
}

const hubTabs=[['home','HOME'],['manage','MANAGE'],['acquisitions','ACQUISITIONS'],['league','LEAGUE'],['options','OPTIONS']];
function changeHubTab(id,direction=0){const current=hubTabs.findIndex(t=>t[0]===hubTab),next=hubTabs.findIndex(t=>t[0]===id);if(next<0||next===current)return false;pendingMotion=direction||Math.sign(next-current);hubTab=id;hubSelected=null;view='hub';message='';return true;}
function cycleHubTab(step){if(view!=='hub'||busy||modal||isOrientationBlocked())return;const current=hubTabs.findIndex(t=>t[0]===hubTab);if(changeHubTab(hubTabs[nextTabIndex(current,hubTabs.length,step)][0],step))render();}
const hubPages={
 home:[['PLAY NEXT GAME','다음 경기','nav:pregame','club'],['CALENDAR','시즌 일정','nav:schedule','calendar'],['CLUBHOUSE','클럽 하우스','nav:dashboard','club'],['GAME CENTER','최근 경기 결과','nav:game','field']],
 manage:[['ROSTER','선수단 · 26인 로스터','nav:roster','club'],['LINEUPS','선발 타순 · 벤치','nav:lineup','field'],['PITCHING ROTATION','5인 선발 · 불펜','nav:rotation','pitch'],['GM GOALS','구단 운영 목표','planned:GM GOALS','simple'],['BUDGET','예산 · 연봉 관리','planned:BUDGET','simple'],['MORALE','선수단 사기','planned:MORALE','simple'],['TRAINING','선수 육성','planned:TRAINING','simple'],['UNLOCKABLES','업적 및 보상','planned:UNLOCKABLES','simple']],
 acquisitions:[['FREE AGENTS','자유계약 선수','planned:FREE AGENTS','club'],['TRADES','선수 트레이드','planned:TRADES','field'],['DRAFT','신인 지명','planned:DRAFT','pitch'],['CONTRACTS','선수 계약 · 연봉','planned:CONTRACTS','simple']],
 league:[['STANDINGS','30구단 리그 순위','nav:league','stats'],['PLAYER STATS','타자 · 투수 리더보드','nav:stats','club'],['CALENDAR','정규 시즌 경기 일정','nav:schedule','calendar'],['GAME CENTER','경기 결과','nav:game','field']],
 options:[['SAVE GAME','현재 커리어 저장','save','simple'],['GAME SETTINGS','새 커리어 · 저장 관리','nav:settings','stats'],['EXPORT SAVE','JSON 백업','export','simple'],['MAIN MENU','메인 메뉴로 돌아가기','mainmenu','field']]
};
function hubCard([title,desc,action,art],i){
 const planned=action.startsWith('planned:');
 const selected=(hubSelected??hubPages[hubTab][0][2])===action;
 const crop=({club:[43,254,435,305],field:[499,260,302,145],pitch:[499,478,302,155],calendar:[820,260,304,145],stats:[820,478,304,155]})[art];
 const d=displayTeam(user());
 const photo=d.portrait&&['club','pitch'].includes(art)?`<span class="bd-mode-photoframe bd-patch-card">${portraitMarkup(d,'bd-patch-card-player')}</span>`:crop?(()=>{const [x,y,w,h]=crop;return `<span class="bd-mode-photoframe" aria-hidden="true"><span class="bd-mode-photocrop" style="--ratio:${w}/${h};--iw:${1536/w*100}%;--ix:${-x/w*100}%;--iy:${-y/h*100}%"><img src="./assets/home.webp" alt="" draggable="false"></span></span>`;})():'';
 return `<button type="button" class="bd-hub-card bd-hub-card-${art} ${i===0?'bd-hub-feature':''} ${selected?'is-selected':''}" data-hub-card="${action}" aria-pressed="${selected}" data-action="${action}" ${busy?'disabled':''}>${photo}<span class="bd-hub-card-content"><h2>${title}</h2><span>${esc(desc)}</span>${planned?'<small>개발 예정</small>':''}</span><span class="bd-hub-arrow" aria-hidden="true">›</span></button>`;
}
function hubHome(next){
 const t=user(),date=dateAt(Math.min(league.day,league.schedule.length-1)),[year,month,day]=date.split('-');
 const games=t.W+t.L,done=!next,rank=standings(league).filter(x=>x.league===t.league&&x.division===t.division).findIndex(x=>x.id===t.id)+1;
 return `<div class="bd-home-match-layout">${matchupHero(next)}
 <div class="bd-home-match-side">
 <button class="bd-home-calendar" data-action="nav:schedule"><div><strong>CALENDAR</strong><span>경기 일정  ›</span></div><div class="bd-calendar-date"><small>${year}. ${month}</small><b>${day}</b><span>${new Date(date+'T00:00:00Z').toLocaleDateString('en-US',{weekday:'long',timeZone:'UTC'})}</span></div></button>
 <section class="bd-home-season"><div class="bd-season-head"><h2>${done?'SEASON COMPLETE':'REGULAR SEASON'}</h2><b>${games}/162</b></div><div class="bd-season-data"><strong>${t.W}–${t.L}</strong><span>지구 ${rank}위 · 승률 ${pct(t)}</span></div><div class="progress"><span style="width:${games/162*100}%"></span></div><div class="bd-season-controls">${btn('7일 진행','sim:7','',busy||done)}${btn('시즌 완료','sim:all','ghost',busy||done)}</div></section>
 </div></div>
 <div class="bd-home-links"><button data-action="nav:dashboard"><strong>CLUBHOUSE</strong><span>구단 현황</span><b>›</b></button><button data-action="nav:game"><strong>GAME CENTER</strong><span>${league.lastGame?'최근 경기 결과':'경기 결과 및 기록'}</span><b>›</b></button><button data-action="nav:league"><strong>STANDINGS</strong><span>리그 순위</span><b>›</b></button></div>`;
}
function hub(){
 const t=user(),next=nextFixture(),done=league.day>=league.schedule.length;
 return `<section class="bd-franchise-hub" data-page="${hubTab}">
 <header class="bd-hub-header"><button class="bd-hub-brand" data-action="mainmenu" aria-label="메인 메뉴">BASEBALL<br>DYNASTY <em>27</em></button><nav class="bd-hub-tabs" aria-label="프랜차이즈 메뉴">${hubTabs.map(([id,title])=>`<button type="button" data-action="section:${id}" aria-pressed="${hubTab===id}" class="${hubTab===id?'active':''}">${title}</button>`).join('')}</nav><div class="bd-hub-club">${mark(t)}<span><b>${name(t)}</b><small>${t.W}W · ${t.L}L</small></span></div></header>
 <main class="bd-hub-body"><div class="bd-hub-heading"><div><p>2027 FRANCHISE MODE</p><h1>${hubTabs.find(x=>x[0]===hubTab)[1]}</h1></div><div class="bd-hub-date">${done?'REGULAR SEASON COMPLETE':dateAt(league.day)}<span>${esc(saveStatus)}</span></div></div>
 ${hubTab==='home'?hubHome(next):`<div class="bd-hub-grid">${hubPages[hubTab].map(hubCard).join('')}</div>`}
 ${message?`<p class="bd-hub-message" role="status">${esc(message)}</p>`:''}</main>
 <footer class="bd-hub-footer"><button data-action="mainmenu" ${busy?'disabled':''}>‹ 메인 메뉴</button><span class="bd-hub-context">${esc(teamName(t))} · ${t.league} ${t.division}</span><span class="bd-swipe-hint">‹ 스와이프 ›</span><span>${visualState().usingDefault?'MLB CLUBS · 가상 로스터':'CUSTOM VISUALS · 가상 로스터'}</span></footer></section>`;
}
function render(){
 const t=user(),done=league.day>=league.schedule.length;
 const oldContent=root.querySelector?.('.bd-detail-content');
 const renderKey=view+':'+(view==='hub'?hubTab:view==='planned'?plannedView:'');
 const transition=renderKey!==lastRenderKey;
 const scroll=oldContent&&oldContent.dataset.view===view?oldContent.scrollTop:0;
 document.documentElement?.classList.toggle('bd-locked',!root.hidden);
 if(view==='hub'){root.innerHTML=hub()+overlay();if(transition)animatePanel(root.querySelector?.('.bd-hub-body'),pendingMotion);lastRenderKey=renderKey;pendingMotion=0;return;}
 const page=view==='planned'?plannedView:viewNames[view];
 root.innerHTML=`<section class="bd-detail" data-view="${esc(view)}">
 <header class="bd-detail-top"><button class="bd-detail-back" data-action="back" ${busy?'disabled':''}>‹ 뒤로</button><div class="bd-detail-section">${esc(page)}</div><div class="bd-detail-club">${mark(t)}<div><b>${abbr(t)}</b><small>${t.W}W · ${t.L}L</small></div></div></header>
 <main class="bd-detail-content" data-view="${esc(view)}"><div class="content">${message?`<div class="message" role="status">${esc(message)}</div>`:''}${views[view]()}</div></main>
 <footer class="bd-detail-footer"><span>${done?'정규 시즌 종료':dateAt(league.day)}</span><span>${esc(saveStatus)}</span><span>ESC · 뒤로</span></footer>
 </section>${overlay()}`;
 const newContent=root.querySelector?.('.bd-detail-content');if(newContent)newContent.scrollTop=scroll;if(transition)animatePanel(newContent,pendingMotion);lastRenderKey=renderKey;pendingMotion=0;
}
async function runSim(n,showResult=false){
 if(busy)return;const startDay=league.day;busy=true;message='경기 시뮬레이션 중…';render();
 try{
  await new Promise(r=>setTimeout(r,0));
  let remaining=n==='all'?league.schedule.length-league.day:Number(n);
  while(remaining>0){let step=Math.min(remaining,7);for(let i=0;i<step;i++)if(!advanceDay(league)){remaining=0;break;}remaining-=step;if(remaining>0)await new Promise(r=>setTimeout(r,0));}
  if(save())message=league.day>=league.schedule.length?'정규 시즌 종료 · 최종 순위를 확인하세요.':'경기 진행 완료';
 }catch(e){console.error(e);message='시뮬레이션 오류: '+e.message;}
 if(showResult&&league.lastGame&&league.lastGame.day>=startDay){view='game';gameTab='box';}
 busy=false;render();
}
bindVisualImages(root);
const swipe=bindTabSwipe(root,{enabled:()=>view==='hub'&&!root.hidden&&!busy&&!modal&&!isOrientationBlocked(),panel:()=>root.querySelector?.('.bd-hub-body'),onSwipe:cycleHubTab});
root.addEventListener('click',e=>{
 if(swipe.consumeClick(e)||isOrientationBlocked())return;
 const el=e.target.closest('[data-action]');if(!el||el.disabled)return;
 const [a,b,c]=el.dataset.action.split(':');
 if(busy)return;
 if(view==='hub'&&!modal&&hubPages[hubTab]?.some(card=>card[2]===el.dataset.action))hubSelected=el.dataset.action;
 if(a==='sim'){runSim(b);return;}
 if(a==='play-next'){const next=nextFixture();if(next)runSim(next.day-league.day+1,true);return;}
 if(a==='mainmenu'){if(save())window.dispatchEvent(new Event('bd27:menu'));else render();return;}
 if(a==='hub'){view='hub';viewHistory=[];message='';window.scrollTo(0,0);}
 else if(a==='back'){backView();}
 else if(a==='section'){changeHubTab(b);}
 else if(a==='planned'&&plannedLabels[b]){goView('planned',b);}
 else if(a==='nav'&&views[b]){goView(b);}
 else if(a==='close'){modal=null;save();}
 else if(a==='filter'){rosterFilter=b;}
 else if(a==='stats'){statsFilter=b;statsSort=b==='pit'?'ERA':'OPS';}
 else if(a==='game'){gameTab=b;}
 else if(a==='player'){const t=ownerOf(Number(b)),p=t&&player(t,Number(b));if(p)modal={player:p};}
 else if(a==='order'){const i=Number(b),j=i+Number(c),l=user().lineup;if(j>=0&&j<9){[l[i],l[j]]=[l[j],l[i]];save();}}
 else if(a==='starter'){user().rotationIndex=Number(b);save();}
 else if(a==='sub'){const p=player(user(),Number(b));if(p)modal={sub:p};}
 else if(a==='replace'){user().lineup[Number(b)]=Number(c);modal=null;save();}
 else if(a==='save'){save();message=saveStatus;}
 else if(a==='reset'){if(save()){window.dispatchEvent(new Event('bd27:new-franchise'));return;}}
 else if(a==='export'){const url=URL.createObjectURL(new Blob([JSON.stringify(league)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='BD27-'+league.season+'-save.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message='백업 다운로드를 요청했습니다.';}
 render();
});
root.addEventListener('change',e=>{if(isOrientationBlocked())return;if(e.target.id==='rosterTeam'){rosterTeam=Number(e.target.value);render();}else if(e.target.id==='statSort'){statsSort=e.target.value;render();}});


root.addEventListener('keydown',e=>{
 if(isOrientationBlocked()||root.hidden||busy)return;
 if(e.key==='Escape'){e.preventDefault();if(modal){modal=null;save();render();}else if(view!=='hub'){backView();render();}else{if(save())window.dispatchEvent(new Event('bd27:menu'));else render();}return;}
 if(view!=='hub'||modal)return;
 if(e.key.toLowerCase()==='q'||e.key.toLowerCase()==='e'){e.preventDefault();cycleHubTab(e.key.toLowerCase()==='q'?-1:1);return;}
 const dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
 if(!dirs[e.key])return;
 const buttons=[...root.querySelectorAll('.bd-hub-header button,.bd-hub-body button,.bd-hub-footer button')].filter(b=>!b.disabled);
 const current=document.activeElement;if(!buttons.includes(current)){buttons[0]?.focus();return;}
 const [dx,dy]=dirs[e.key],r=current.getBoundingClientRect(),x0=r.x+r.width/2,y0=r.y+r.height/2;
 const options=buttons.filter(b=>b!==current).map(b=>{const r=b.getBoundingClientRect(),x=r.x+r.width/2-x0,y=r.y+r.height/2-y0;return {b,forward:x*dx+y*dy,side:Math.abs(x*dy-y*dx)}}).filter(o=>o.forward>2).sort((a,b)=>a.forward+2*a.side-b.forward-2*b.side);
 if(options.length){e.preventDefault();options[0].b.focus({preventScroll:true});}
});

// The selected tile is independent of the career club: it always follows the favorite-team theme.
function selectHubCard(id){
 if(isOrientationBlocked()||view!=='hub'||modal||busy||!hubPages[hubTab].some(card=>card[2]===id))return;
 hubSelected=id;
 for(const card of root.querySelectorAll('[data-hub-card]')){
  const active=card.dataset.hubCard===id;
  card.classList.toggle('is-selected',active);card.setAttribute('aria-pressed',String(active));
 }
}
root.addEventListener('focusin',e=>{const card=e.target.closest('[data-hub-card]');if(card)selectHubCard(card.dataset.hubCard);});
root.addEventListener('pointerover',e=>{const card=e.target.closest('[data-hub-card]');if(card&&e.pointerType!=='touch')selectHubCard(card.dataset.hubCard);});
