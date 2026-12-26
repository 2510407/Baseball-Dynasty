// Full-field broadcast-style Quick Manage. The live simulation state is read-only here.
import {portraitAttrs} from './photo-cache.mjs?v=0.11.4';
import {headshot} from './mlb-roster.mjs?v=0.11.4';
import {visualImage,displayTeam} from './visual-pack.mjs?v=0.11.4';
import {runnerAnchor} from './quick-motion.mjs?v=0.11.4';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={K:'삼진',BB:'볼넷',IBB:'고의4구',HBP:'몸에 맞는 공','1B':'안타','2B':'2루타','3B':'3루타',HR:'홈런',groundout:'땅볼 아웃',flyout:'뜬공 아웃',ROE:'실책 출루',DP:'병살타',SF:'희생플라이',SH:'희생번트',SB:'도루 성공',CS:'도루 실패',PH:'대타',PR:'대주자',PITCH:'투수 교체'};
const eventText=x=>esc(x).replace(/\b(groundout|flyout|IBB|HBP|ROE|BB|HR|[123]B|DP|SF|SH|K)\b/g,k=>labels[k]);
const button=(label,act,disabled=false,cls='',title='')=>`<button type="button" class="qm-button ${cls}" data-action="qm:${act}" ${title?'title="'+esc(title)+'"':''} ${disabled?'disabled':''}>${label}</button>`;
const hitterLine=p=>`${p.stats?.h||0}-${p.stats?.ab||0}`;
const initials=p=>(p.name||'').split(/\s+/).map(x=>x[0]).slice(0,2).join('');
function portrait(p,cl=''){
 const photo=p.photoSource!=='unavailable'&&(p.photo||headshot(p.mlbId));
 return `<span class="qm-portrait ${cl}"${portraitAttrs(p,'qm-photo')}><span class="qm-initials" aria-hidden="true">${esc(initials(p))}</span>${photo?visualImage(photo,p.name,'qm-photo',p.photoFallback||''):''}</span>`;
}
const clubColor=t=>{const c=displayTeam(t||{}).color||t?.color;return /^#[0-9a-f]{6}$/i.test(c||'')?c:'#6798b8';};
const ratingTier=p=>p.ovr>=90?'diamond':p.ovr>=80?'gold':p.ovr>=70?'silver':'base';
function playerCard(p,{role,sub='',detail='',cls='',action='',energy=null,color='#6798b8',extra='',style='',hide=false}){
 if(!p)return '';
 const tag=action?'button':'div',attrs=action?` type="button" data-action="qm:${action}" title="${esc(role+' · '+p.name+' · 교체')}"`:'';
 return `<${tag} class="qm-player-card ${cls} qm-tier-${ratingTier(p)} ${action?'interactive':''} ${hide?'qm-arriving':''}"${attrs} ${extra} style="--qm-club:${color};${style}">
 ${portrait(p)}<span class="qm-card-info"><span class="qm-card-role"><b>${esc(role)}</b><em>${esc(sub)}</em></span><strong title="${esc(p.name)}">${esc(p.name)}</strong><span class="qm-card-detail">${esc(detail)}</span>${energy!==null?`<span class="qm-energy" aria-label="투수 체력 ${energy}%"><i style="width:${energy}%"></i></span>`:''}</span><span class="qm-rating"><b>${esc(p.ovr)}</b><small>OVR</small></span></${tag}>`;
}
const fieldPositions=['LF','CF','RF','3B','SS','2B','1B','C'];
function fielderMarks(lineup,color){
 return fieldPositions.map(pos=>{const p=lineup.find(x=>x.pos===pos);return p?`<div class="qm-fielder qm-fielder-${pos}" style="--qm-club:${color}" title="${esc(p.name)}"><span>${pos}</span><b>${esc(p.name)}</b></div>`:'';}).join('');
}
function bases(s,color,motion){
 const markers=s.bases.map((p,i)=>`<div class="qm-base qm-base-${i} ${p?'occupied':''}" aria-label="${i+1}루 ${p?esc(p.name):'비어 있음'}"><i aria-hidden="true"></i></div>`).join('');
 const cards=s.bases.map((p,i)=>{
  if(!p)return '';
  const {x,y}=runnerAnchor(i+1),trackIndex=motion?.tracks.findIndex(t=>t.arrived&&t.side===s.side&&t.player.id===p.id)??-1;
  const track=trackIndex>=0?motion.tracks[trackIndex]:null;
  return playerCard(p,{role:(i+1)+'루 주자',sub:p.pos||'',cls:'qm-runner qm-runner-base-'+(i+1)+(track?' qm-runner-travel':''),action:s.choices.runners[i]?.length?'panel:runner':'',color,
   style:`left:${x}%;top:${y}%;`+(track?motionStyle(trackIndex,motion.duration):''),extra:`data-runner-id="${p.id}" data-base="${i+1}"`+(track?motionAttrs(track):'')});
 }).join('');
 return markers+cards;
}
const motionStyle=(i,duration)=>`animation:qm-run-path-${i} ${duration}ms linear both;`;
const motionAttrs=t=>` data-moving-id="${t.player.id}" data-from="${t.from}" data-to="${t.to}" data-out="${t.out}" data-run="${t.run}"`;
function motionLayer(motion,teams){
 if(!motion?.duration)return '';
 const keys=motion.tracks.map((t,i)=>`@keyframes qm-run-path-${i}{${t.points.map(k=>{const {x,y}=runnerAnchor(k.base);return `${(k.time/motion.duration*100).toFixed(3)}%{left:${x}%;top:${y}%;opacity:${k.opacity}}`;}).join('')}}`).join('');
 return `<div class="qm-motion-layer" aria-hidden="true"><style>${keys}</style>${motion.tracks.map((t,i)=>t.arrived?'':playerCard(t.player,{role:t.out?'OUT':t.run?'득점':'진루',sub:t.out?'아웃':t.run?'HOME':t.to+'B',cls:'qm-runner qm-moving '+(t.out?'qm-moving-out':t.run?'qm-moving-score':''),color:clubColor(teams[t.side]),extra:motionAttrs(t),style:motionStyle(i,motion.duration)})).join('')}</div>`;
}
function orderRows(s,side,abbr,teams){
 return `<h4>${abbr(teams[side])} ${side===s.side?'공격 타순':'수비 타순'}</h4>${s.lineups[side].map((p,i)=>`<div class="qm-order-row ${i===s.order[side]&&side===s.side?'current':''}"><span>${i+1}</span><span>${esc(p.pos)}</span><b>${esc(p.name)}</b><small>${p.stats?.h||0}-${p.stats?.ab||0}</small><strong>${esc(p.ovr)}</strong></div>`).join('')}`;
}
function choiceRows(players,action){
 return players.length?players.map(p=>`<button type="button" class="qm-choice" data-action="qm:${action}:${p.id}">${portrait(p,'qm-choice-photo')}<span class="qm-choice-name"><small>${esc(p.pos)}</small><b>${esc(p.name)}</b></span><span class="qm-choice-rating"><b>${esc(p.ovr)} OVR</b><small>체력 ${Math.max(0,Math.round(100-(p.fatigue||0)))}%</small></span></button>`).join(''):'<div class="qm-empty">교체 가능한 선수가 없습니다.</div>';
}
function tactics(q){
 return `<div class="qm-tactics">${button('투수 교체','panel:pitcher',!q.pitchers.length)}${button('대타','panel:pinch',!q.bench.length)}${button('대주자','panel:runner',!q.runners.some(a=>a.length))}${button('도루','steal',!q.steal)}${button('희생번트','bunt',!q.bunt)}${button('고의4구','ibb',!q.ibb)}</div>${q.pitchLocked?'<p class="qm-hint">MLB 최소 3타자 상대 규정으로 현재 투수를 교체할 수 없습니다.</p>':'<p class="qm-hint">현재 공격·수비 상황에서 가능한 작전만 선택할 수 있습니다.</p>'}`;
}
function drawer(s,teams,abbr,panel){
 if(panel==='field')return '';
 const q=s.choices,headings={intervene:'경기 개입',pitcher:'투수 교체',pinch:'대타 선택',runner:'대주자 선택',lineup:'라인업',log:'경기 기록',advance:'진행 옵션'};
 const content=panel==='intervene'?tactics(q):panel==='pitcher'?choiceRows(q.pitchers,'pitcher'):panel==='pinch'?choiceRows(q.bench,'pinch'):panel==='runner'?q.runners.map((x,i)=>x.length?`<h4>${i+1}루 · ${esc(s.bases[i].name)}</h4>${choiceRows(x,'runner:'+i)}`:'').join('')||'<div class="qm-empty">교체 가능한 주자가 없습니다.</div>':panel==='lineup'?orderRows(s,s.side,abbr,teams)+orderRows(s,1-s.side,abbr,teams):panel==='advance'?`<div class="qm-advance-options">${button('현재 이닝 종료까지','inning')}${button('경기 종료까지','finish')}</div><p class="qm-hint">선택한 구간은 자동으로 진행합니다.</p>`:s.log.length?s.log.slice().reverse().map((x,i)=>`<div class="qm-log-row ${i===0?'latest':''}">${eventText(x)}</div>`).join(''):'<div class="qm-empty">첫 타석을 진행하세요.</div>';
 return `<button type="button" class="qm-drawer-shade" data-action="qm:panel:field" aria-label="패널 닫기"></button><aside class="qm-drawer" aria-label="${headings[panel]}"><div class="qm-drawer-head"><b>${headings[panel]}</b><div>${['pitcher','pinch','runner'].includes(panel)?button('‹ 작전','panel:intervene'):''}${button('닫기 ×','panel:field')}</div></div><div class="qm-drawer-scroll" data-scroll-key="qm-${panel}">${content}</div></aside>`;
}
export function renderQuickManage(s,teams,{mark,abbr,name=abbr,auto=false,panel='field',series='',saveStatus='',date='',motion=null}){
 if(!s)return '<div class="qm-empty">경기를 준비하고 있습니다.</div>';
 const attack=teams[s.side],defense=teams[1-s.side],attackColor=clubColor(attack),defenseColor=clubColor(defense),finished=!!s.gameComplete,offense=s.side===s.userSide,q=s.choices,n=Math.max(9,s.inning),half=s.inning+(s.side===0?'회 초':'회 말');
 const columns=Array.from({length:n},(_,i)=>i+1),onDeck=s.lineups[s.side][(s.order[s.side]+1)%9];
 const identity=(t,i)=>`<div class="qm-club qm-club-${i} ${i===s.side?'at-bat':''}">${mark(t)}<div class="qm-team-text"><small>${i===0?'AWAY':'HOME'}${i===s.userSide?' · MY CLUB':''}</small><strong>${name(t)}</strong></div><span class="qm-team-score">${s.score[i]}</span></div>`;
 const log=s.log.slice(-3).reverse();
 return `<section class="qm-screen" aria-label="퀵 매니지" style="--qm-motion-duration:${motion?.duration||0}ms">
 <header class="qm-scoreboard">
  ${identity(teams[0],0)}
  <div class="qm-score-table" data-scroll-key="qm-score" data-innings="${n}"><table aria-label="이닝별 득점"><thead><tr><th scope="col">${series?esc(series):'INN'}</th>${columns.map(i=>`<th scope="col" class="${i===s.inning?'qm-current-inning':''}">${i}</th>`).join('')}<th scope="col">R</th><th scope="col">H</th><th scope="col">E</th></tr></thead><tbody>${teams.map((t,i)=>`<tr><th scope="row">${abbr(t)} ${s.side===i?'▸':''}</th>${columns.map(j=>`<td class="${j===s.inning&&i===s.side?'qm-current-inning':''}">${s.line[i][j-1]??'–'}</td>`).join('')}<td class="qm-r">${s.score[i]}</td><td>${s.hits[i]}</td><td>${s.errors[i]}</td></tr>`).join('')}</tbody></table></div>
  ${identity(teams[1],1)}
 </header>
 <div class="qm-field" aria-label="현재 경기 상황">
  <div class="qm-pitch" aria-hidden="true"></div>
  <div class="qm-field-status">
   <div class="qm-half"><b>${half}</b><span>${offense?'우리 팀 공격':'우리 팀 수비'}</span></div>
   <div class="qm-outs"><span>OUT</span>${[0,1,2].map(i=>`<i class="${i<s.outs?'filled':''}"></i>`).join('')}<b>${s.outs}</b></div>
  </div>
  <div class="qm-field-label"><b>${finished?'경기 종료':auto?'자동 진행 중':'QUICK MANAGE'}</b><span>${esc(date)}${series?' · '+esc(series):''}</span></div>
  <div class="qm-field-players">
   ${fielderMarks(s.lineups[1-s.side],defenseColor)}
   ${bases(s,attackColor,motion)}
   ${playerCard(s.pitcher,{role:'투수',sub:abbr(defense),detail:s.pitchCount+'구 · 체력 '+s.pitcherEnergy+'%',cls:'qm-pitcher',action:q.pitchers.length?'panel:pitcher':'',energy:s.pitcherEnergy,color:defenseColor})}
   ${playerCard(s.batter,{role:'타자',sub:(s.order[s.side]+1)+'번 · '+s.batter.pos,detail:'오늘 '+hitterLine(s.batter),cls:'qm-batter',action:q.bench.length?'panel:pinch':'',color:attackColor,hide:!!motion?.batter})}
   ${playerCard(onDeck,{role:'대기 타석',sub:abbr(attack),detail:onDeck?.pos||'',cls:'qm-ondeck',color:attackColor})}
   ${motionLayer(motion,teams)}
  </div>
  <button type="button" class="qm-feed" data-action="qm:panel:log" aria-label="경기 기록 전체 보기"><div class="qm-feed-head"><b>최근 플레이</b><span>전체 기록 ›</span></div>${log.length?log.map((x,i)=>`<div class="qm-feed-row ${i===0?'latest':''}">${eventText(x)}</div>`).join(''):'<div class="qm-feed-row">첫 타석 대기 중</div>'}</button>
  ${drawer(s,teams,abbr,panel)}
 </div>
 <footer class="qm-toolbar"><div class="qm-tools"><button type="button" class="qm-button qm-exit" data-action="back" title="저장하고 나가기">‹ 나가기</button>${button('타순','panel:lineup',finished,panel==='lineup'?'selected':'')}${button('진행 옵션','panel:advance',finished,panel==='advance'?'selected':'')}</div><div class="qm-main-actions">${button('다음 타석 ›','next',finished,'primary')}${button(auto?'Ⅱ 일시정지':'▶ 자동 진행','auto',finished,auto?'active':'')}${button('경기 개입','panel:intervene',finished,'manage')}</div><span class="qm-save" role="status">${esc(saveStatus)}</span></footer>
 </section>`;
}
