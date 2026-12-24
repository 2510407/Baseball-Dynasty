import {affiliates,affiliateFor,minorPlayers,blankMinorStats,LEVELS} from './farm.mjs?v=0.7.0';
import {gamePicker} from './game-picker.mjs?v=0.7.1';
import {assignment} from './club-management.mjs?v=0.7.0.3';
import {isPitcher,battingAverage,ops,era,innings,pitchTypes} from './engine.mjs?v=0.7.0';
import {headshot,headshotFallback} from './mlb-roster.mjs?v=0.7.0.3';
import {visualImage} from './visual-pack.mjs?v=0.4.9';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const average=ps=>ps.length?Math.round(ps.reduce((n,p)=>n+p.ovr,0)/ps.length):0;
const value=v=>Number.isFinite(v)?v:'—';
const rate=v=>'<b class="mg-rating '+(v>=85?'elite':v>=70?'solid':'')+'">'+value(v)+'</b>';
const decimal=n=>Number(n).toFixed(3).replace(/^0\./,'.');
const ag=p=>p.ageKnown===false?'—':value(p.age);
const energy=p=>Math.max(0,Math.min(100,Math.round(100-(p.fatigue||0))));
const find=(t,id)=>t.roster.find(p=>p.id===id);
const select=(ps,id)=>ps.find(p=>p.id===id)||ps[0];
const act=(label,action,cl='',disabled=false,aria=label)=>'<button type="button" class="mg-btn '+cl+'" data-action="'+action+'" aria-label="'+esc(aria)+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
const stat=(k,v)=>'<div class="mg-stat"><small>'+k+'</small><strong>'+esc(v)+'</strong></div>';
const meter=(label,v,cl='')=>'<div class="mg-meter '+cl+'"><span>'+label+'</span><i><em style="width:'+Math.max(0,Math.min(100,Number(v)||0))+'%"></em></i><b>'+value(v)+'</b></div>';
const status=(t,p)=>isPitcher(p)?(t.rotation.includes(p.id)?'선발 투수':assignment(t,p)):(t.lineup.includes(p.id)?'선발 타자':'벤치');
const gameStat=p=>isPitcher(p)?(p.stats.IPouts?era(p).toFixed(2):'—'):(p.stats.AB?decimal(battingAverage(p)):'—');
const rowName=(p,sub)=>'<span class="mg-player-name"><b>'+esc(p.name)+'</b><small>'+esc(sub)+'</small></span>';
const picked=(p,x)=>p?.id===x.id;
const selectAttrs=(p,x,action)=>'data-action="'+action+':'+x.id+'" aria-pressed="'+picked(p,x)+'" class="mg-select-row '+(picked(p,x)?'selected':'')+'"';
const nextIndex=t=>((t.rotationIndex%t.rotation.length)+t.rotation.length)%t.rotation.length;
function section(title,count,head,body,cl,key){return '<section class="mg-panel '+cl+'"><header class="mg-panel-head"><h2>'+title+'</h2><span>'+count+'</span></header>'+head+'<div class="mg-list" data-scroll-key="'+key+'">'+body+'</div></section>';}
function header(t,teamName,mark,info,controls=''){return '<header class="mg-heading"><div class="mg-club">'+mark(t)+'<div><h1>'+esc(teamName(t))+'</h1><small>'+info+'</small></div></div><div class="mg-tools">'+controls+'</div></header>';}
function preview(t,p,extra='',season=2027,minor=false){
 if(!p)return '<aside class="mg-panel mg-preview"><p class="mg-empty">선수를 선택하세요.</p></aside>';
 const pit=isPitcher(p), photo=headshot(p.mlbId), alt=headshotFallback(p.mlbId), s=p.stats, k=p.skills;
 const bars=pit?[['구위',k.stuff],['제구',k.command],['무브먼트',k.movement],['스태미나',k.stamina]]:[['컨택',k.contact],['파워',k.power],['선구안',k.discipline],['주력',k.speed],['수비',k.fielding]];
 const game=pit?[['ERA',gameStat(p)],['IP',innings(p)],['K',s.KA]]:[['AVG',gameStat(p)],['HR',s.HR],['OPS',s.PA?decimal(ops(p)):'—']];
 const pitches=pit?(p.pitchArsenal?.length?p.pitchArsenal.map(x=>[pitchTypes[x.type]?.name,Number(x.mph).toFixed(1)]):(p.repertoire||[]).map(i=>[pitchTypes[i]?.name,Math.round((k.velocity||0)+(pitchTypes[i]?.speed||0))])):[];
 return '<aside class="mg-panel mg-preview"><header class="mg-panel-head"><h2>PLAYER OVERVIEW</h2>'+act('프로필 ›','player:'+p.id,'profile')+'</header><div class="mg-preview-scroll" data-scroll-key="preview">'+
 '<div class="mg-player-hero"><div class="mg-portrait"><span aria-hidden="true">'+esc(p.name.split(/\s+/).map(x=>x[0]).slice(0,2).join(''))+'</span>'+visualImage(photo,p.name,'mg-photo',alt!==photo?alt:'')+'</div><div class="mg-identity"><span class="mg-role">'+esc(minor?p.primaryPos||p.pos:assignment(t,p))+' · '+(minor?'산하 로스터':status(t,p))+'</span><h3>'+esc(p.name)+'</h3><small>'+esc(ag(p))+'세 · '+esc(p.hand)+(pit?' 투':' 타')+(p.number?' · #'+esc(p.number):'')+'</small><div class="mg-overalls"><div><small>OVR</small>'+rate(p.ovr)+'</div><div><small>POT</small>'+rate(p.potential)+'</div></div></div></div>'+
 (extra||'')+'<div class="mg-preview-section"><h4>능력치</h4>'+bars.map(([l,v])=>meter(l,v)).join('')+(pit?meter('체력',energy(p),'energy'):'')+'</div>'+
 (pitches.length?'<div class="mg-preview-section"><h4>구종 <small>MPH</small></h4><div class="mg-pitches">'+pitches.map(([l,v])=>'<div><span>'+esc(l||'—')+'</span><b>'+esc(v)+'</b></div>').join('')+'</div></div>':'')+
 '<div class="mg-preview-section"><h4>'+season+' 시즌 기록</h4><div class="mg-stats">'+game.map(([l,v])=>stat(l,v)).join('')+'</div></div></div></aside>';
}
export const rosterPositions=['C','1B','2B','3B','SS','LF','CF','RF','SP','RP','CP'];
export const rosterLevels=[['MLB','MLB'],['11','AAA'],['12','AA'],['13','HIGH-A'],['14','SINGLE-A'],['16','ROOKIE']];
const fields=rosterPositions.slice(0,8);
export function rosterPosition(t,p,minor=false){
 if(isPitcher(p)||p.pos==='CP'){
  const role=minor?(p.primaryPos==='CP'?'CP':p.pos):assignment(t,p);
  return role==='SP'?'SP':role==='CP'?'CP':'RP';
 }
 // Position groups are natural fielding positions, not batting-order slots.
 // DH uses a known defensive position; pure DH is listed with first basemen
 // without changing the actual POS displayed or the player's assignments.
 const candidates=[p.primaryPos,...(p.positions||[]),p.pos,minor?null:assignment(t,p)];
 const field=candidates.find(pos=>fields.includes(pos));
 return field||(candidates.includes('OF')?'CF':candidates.some(x=>x==='IF'||x==='UTIL')?'2B':'1B');
}
export function rosterPool(t,level='MLB',affiliateId=null){
 if(level==='MLB')return {players:t.roster,affiliate:null,clubs:[]};
 const clubs=affiliates(t).filter(a=>String(a.level)===String(level)),affiliate=clubs.find(a=>a.id===affiliateId)||clubs[0]||null;
 return {players:affiliate?minorPlayers(t).filter(p=>affiliateFor(t,p)?.id===affiliate.id):[],affiliate,clubs};
}
export function managementRoster({t,teams,filter,sort,selected,mark,teamName,visual,level='MLB',affiliateId=null,mode='roster',userTeam,season=2027,destination=null,minorContent=''}){
 const {players,affiliate,clubs}=rosterPool(t,level,affiliateId),minor=!!affiliate,d=visual(t),own=t.id===userTeam;
 const group=p=>rosterPosition(t,p,minor);
 const counts=Object.fromEntries(rosterPositions.map(k=>[k,players.filter(p=>group(p)===k).length]));
 const pos=rosterPositions.includes(filter)&&counts[filter]?filter:rosterPositions.find(k=>counts[k])||rosterPositions[0];
 const ps=players.filter(p=>group(p)===pos).slice().sort((a,b)=>sort==='age'?agNum(a)-agNum(b)||b.ovr-a.ovr:sort==='pos'?(a.primaryPos||a.pos).localeCompare(b.primaryPos||b.pos)||b.ovr-a.ovr:sort==='pot'?b.potential-a.potential||b.ovr-a.ovr:sort==='name'?a.name.localeCompare(b.name):b.ovr-a.ovr||a.name.localeCompare(b.name));
 const p=select(ps,selected);
 const sortChoices=[['ovr','OVR ↓'],['pot','POT ↓'],['age','나이 ↑'],['pos','포지션'],['name','이름']];
 const controls='<button type="button" class="bd-team-switch" style="--wheel-club:'+esc(d.color)+'" data-team-hold data-action="roster-next-team" aria-label="'+esc(teamName(t)+' · 탭하여 다음 구단, 길게 눌러 구단 선택')+'" aria-haspopup="dialog">'+mark(t)+'<span><strong>'+esc(d.name)+'</strong><small>길게 눌러 구단 선택</small></span><i aria-hidden="true">›</i></button>'+gamePicker('rosterSort','선수 정렬',sortChoices,sort);
 const levels='<nav class="bd-roster-levels" aria-label="리그 선택">'+rosterLevels.map(([k,l])=>'<button type="button" data-action="roster-level:'+k+'" class="'+(level===k?'active':'')+'" aria-pressed="'+(level===k)+'" '+(k!=='MLB'&&!affiliates(t).some(a=>String(a.level)===k)?'disabled':'')+'>'+l+'</button>').join('')+'</nav>';
 const minorbar=minor?'<div class="bd-roster-minorbar">'+(clubs.length>1?gamePicker('rosterAffiliate','산하 구단 선택',clubs.map(a=>[a.id,a.name]),affiliate.id):'')+'<span>'+esc(affiliate.league)+' · '+affiliate.W+'W '+affiliate.L+'L</span>'+[['roster','ROSTER'],['lineup','LINEUP'],['rotation','PITCHING'],['standings','STANDINGS']].map(([k,l])=>'<button class="fm-button '+(mode===k?'active':'')+'" data-action="roster-mode:'+k+'" aria-pressed="'+(mode===k)+'">'+l+'</button>').join('')+'</div>':'';
 const filters='<div class="mg-filters bd-roster-positions" aria-label="포지션 선택">'+rosterPositions.map(k=>'<button class="mg-filter '+(k===pos?'active':'')+'" aria-pressed="'+(k===pos)+'" data-action="filter:'+k+'" '+(!counts[k]?'disabled':'')+'>'+k+' <b>'+counts[k]+'</b></button>').join('')+'</div>';
 const statsPlayer=x=>minor?{...x,stats:x.mstats||blankMinorStats()}:x;
 const rows=ps.map(x=>'<button '+selectAttrs(p,x,'roster-select')+'>'+rowName(x,minor?(t.reserve?.includes(x)?'40인 로스터':'마이너 계약'):status(t,x))+'<span class="mg-pos">'+esc(isPitcher(x)?group(x):(x.primaryPos||x.pos))+'</span><span>'+esc(ag(x))+'</span>'+rate(x.ovr)+'<span>'+value(x.potential)+'</span><span>'+gameStat(statsPlayer(x))+'</span></button>').join('')||'<p class="mg-empty">등록된 선수 없음</p>';
 const destinations=affiliates(t).filter(a=>a!==affiliate),target=destinations.find(a=>a.id===destination)||destinations[0];
 const actions=own&&p?(minor?'<div class="bd-roster-actions">'+(target?gamePicker('rosterDestination','이동할 산하 구단',destinations.map(a=>[a.id,LEVELS[a.level]+' · '+a.name]),target.id)+act('이동','roster-move:'+p.id,'primary'):'')+act('MLB 콜업','roster-callup:'+p.id,'primary')+'</div>':affiliates(t).length?'<div class="bd-roster-actions">'+act('마이너 옵션','roster-option:'+p.id,'primary')+'</div>':''):'';
 const title=minor?affiliate.name:teamName(t);
 const clubMark=minor?()=>'<span class="teammark bd-patched-badge" style="--team:'+esc(d.color)+'"><span class="bd-logo-fallback" aria-hidden="true">'+esc(affiliate.abbr||affiliate.name.split(/\s+/).map(x=>x[0]).join('').slice(0,4))+'</span>'+visualImage('https://www.mlbstatic.com/team-logos/'+affiliate.id+'.svg',affiliate.name,'bd-visual-logo')+'</span>':mark;
 const heading=header(t,()=>title,clubMark,(minor?LEVELS[affiliate.level]:'활성 로스터')+' '+players.length+'명 · 팀 OVR '+average(players),controls);
 return '<div class="bd-management bd-management-roster bd-roster-shell">'+heading+levels+minorbar+(minor&&mode!=='roster'?minorContent:'<div class="mg-workspace">'+section(minor?'AFFILIATE ROSTER':'ACTIVE ROSTER',ps.length+'명',filters+'<div class="mg-list-head mg-roster-cols"><span>선수</span><span>POS</span><span>AGE</span><span>OVR</span><span>POT</span><span>'+(['SP','RP','CP'].includes(pos)?'ERA':'AVG')+'</span></div>',rows,'mg-primary mg-roster-panel','primary')+preview(t,p?statsPlayer(p):null,actions,season,minor)+'</div>')+'</div>';
}
const agNum=p=>p.ageKnown===false?Infinity:p.age;
