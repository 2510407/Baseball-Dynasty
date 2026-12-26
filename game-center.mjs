import {ipText} from './game-records.mjs?v=0.11.3';
const esc=v=>String(v??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number=v=>Number.isFinite(v)?v:'—';
const flags={W:'승리투수',L:'패전투수',H:'홀드',SV:'세이브'};
export const decisionBadge=tag=>flags[tag]?'<span class="gc-badge gc-'+tag.toLowerCase()+'" title="'+flags[tag]+'" aria-label="'+flags[tag]+'">'+tag+'</span>':'';
const tabs=(items,current,kind)=>items.map(([id,content])=>'<button type="button" data-action="'+kind+':'+id+'" class="'+(id===current?'active':'')+'" aria-pressed="'+(id===current)+'">'+content+'</button>').join('');
function recordTable(title,headers,rows,footer=''){
 return '<section class="gc-record-panel"><h3>'+title+'</h3><div class="gc-table-scroll" data-scroll-key="'+title+'"><table><thead><tr>'+headers.map(([h,desc])=>'<th title="'+esc(desc||h)+'">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table>'+(rows.length?'':'<div class="gc-empty">이 경기의 상세 기록이 저장되지 않았습니다.</div>')+'</div>'+footer+'</section>';
}
export function renderGameCenter({g,teams,side,tab,mark,name,abbr,date,playerLink}){
 const n=Math.max(9,...g.line.map(l=>l.length));
 const bat=g.bats||teams.map(t=>(g.box||[]).filter(p=>p.teamId===t.id||p.team===t.abbr));
 const walks=g.walks||bat.map(rows=>rows.reduce((sum,p)=>sum+(p.bb||0),0));
 const decisions=g.decisions,old=!g.arms;
 const decisionFor=i=>decisions?.win?.teamId===teams[i].id?['W',decisions.win]:decisions?.loss?.teamId===teams[i].id?['L',decisions.loss]:null;
 const club=i=>{const d=decisionFor(i),t=teams[i];return '<div class="gc-club '+(g.score[i]>g.score[1-i]?'winner':'')+'">'+mark(t)+'<div class="gc-club-name"><strong>'+name(t)+'</strong><small>'+ (i===0?'AWAY':'HOME')+'</small><div class="gc-pitch-decision">'+(d?decisionBadge(d[0])+' <b>'+esc(d[1].name)+'</b>':'<span>승패투수 기록 없음</span>')+'</div></div><b class="gc-final-number">'+g.score[i]+'</b></div>';};
 const board='<section class="gc-board" aria-label="스코어보드"><div class="gc-board-top">'+club(0)+'<div class="gc-final"><strong>FINAL</strong><small>'+esc(date)+'</small></div>'+club(1)+'</div><div class="gc-linescroll"><table class="gc-line"><thead><tr><th>TEAM</th>'+Array.from({length:n},(_,i)=>'<th>'+ (i+1)+'</th>').join('')+'<th class="gc-total gc-r">R</th><th class="gc-total">H</th><th class="gc-total">BB</th><th class="gc-total">E</th></tr></thead><tbody>'+teams.map((t,i)=>'<tr><th>'+abbr(t)+'</th>'+Array.from({length:n},(_,j)=>'<td>'+esc(g.line[i][j]??'X')+'</td>').join('')+'<td class="gc-total gc-r">'+g.score[i]+'</td><td class="gc-total">'+g.hits[i]+'</td><td class="gc-total">'+number(walks[i])+'</td><td class="gc-total">'+number(g.errors?.[i])+'</td></tr>').join('')+'</tbody></table></div></section>';
 const controls='<nav class="gc-tabs" aria-label="경기 기록 보기">'+tabs([['box','박스스코어'],['log','타석 중계'],['pitch','투구 추적']],tab,'game')+'</nav>';
 let records;
 if(tab==='box'){
  const b=bat[side]||[],p=g.arms?.[side]||[];
  const player=p=>playerLink?.(p)||esc(p.name);
  const batterRows=b.map(x=>[player(x)+(x.sub?' <small class="gc-sub">'+esc(x.subType||'PH')+'</small>':''),esc(x.pos),number(x.pa),number(x.ab),number(x.r),number(x.h),number(x.hr),number(x.rbi),number(x.bb),number(x.k)]);
  const pitcherRows=p.map(x=>[player(x)+(x.decision||[]).map(decisionBadge).join(''),ipText(x.ip),number(x.r),number(x.er),number(x.h),number(x.bb),number(x.k)]);
  const h=(...v)=>v.map(x=>x.split('|'));
  const teamTabs='<nav class="gc-team-tabs" aria-label="박스스코어 구단 선택">'+tabs(teams.map((t,i)=>[i,mark(t)+'<span>'+name(t)+'</span><small>'+(i===0?'AWAY':'HOME')+'</small>']),side,'game-team')+'</nav>';
  records=teamTabs+(old?'<div class="gc-legacy">이전 버전 경기: 미수집 항목은 — 표시됩니다.</div>':'')+'<div class="gc-record-grid">'+recordTable('타자 기록',h('PLAYER','POS','PA|타석','AB|타수','R|득점','H|안타','HR|홈런','RBI|타점','BB|볼넷','SO|삼진'),batterRows)+recordTable('투수 기록',h('PITCHER','IP|이닝','R|실점','ER|자책점','H|피안타','BB|볼넷','SO|삼진'),pitcherRows,'<div class="gc-legend">'+Object.entries(flags).map(([k,v])=>decisionBadge(k)+' '+v).join('<span class="gc-legend-sep"></span>')+'</div>')+'</div>';
 }else if(tab==='pitch')records=recordTable('투구 추적 · '+(g.playByPlay||[]).length+'구',[['이닝'],['타자'],['투수'],['카운트'],['구종'],['mph'],['결과']],(g.playByPlay||[]).map(p=>[p.inning+' '+esc(p.half),esc(p.batter),esc(p.pitcher),esc(p.count),esc(p.pitch),number(p.velocity),esc(p.type)]));
 else records='<section class="gc-record-panel"><h3>타석 결과</h3><div class="gc-table-scroll gc-log" data-scroll-key="gc-log">'+(g.log||[]).map(l=>'<div>'+esc(l)+'</div>').join('')+'</div></section>';
 return '<div class="gc-screen">'+board+controls+records+'</div>';
}
