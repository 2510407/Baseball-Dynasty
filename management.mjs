import {injuryLabel} from './franchise-life.mjs?v=0.10.1';
import {portraitAttrs} from './photo-cache.mjs?v=0.10.1';
import {affiliates,affiliateFor,minorPlayers,blankMinorStats,LEVELS} from './farm.mjs?v=0.10.1';
import {gamePicker} from './game-picker.mjs?v=0.10.1';
import {assignment} from './club-management.mjs?v=0.10.1';
import {isPitcher,battingAverage,ops,era,innings,pitchTypes} from './engine.mjs?v=0.10.1';
import {headshot,headshotFallback} from './mlb-roster.mjs?v=0.10.1';
import {visualImage} from './visual-pack.mjs?v=0.10.1';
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
function preview(t,p,extra='',season=2027,minor=false,location=''){
 if(!p)return '<aside class="mg-panel mg-preview"><p class="mg-empty">선수를 선택하세요.</p></aside>';
 const pit=isPitcher(p), photo=p.photoSource==='unavailable'?null:(p.photo||headshot(p.mlbId)), alt=p.photoFallback||headshotFallback(p.mlbId), s=p.stats, k=p.skills;
 const bars=pit?[['구위',k.stuff],['제구',k.command],['무브먼트',k.movement],['스태미나',k.stamina]]:[['컨택',k.contact],['파워',k.power],['선구안',k.discipline],['주력',k.speed],['수비',k.fielding]];
 const game=pit?[['ERA',gameStat(p)],['IP',innings(p)],['K',s.KA]]:[['AVG',gameStat(p)],['HR',s.HR],['OPS',s.PA?decimal(ops(p)):'—']];
 const pitches=pit?(p.pitchArsenal?.length?p.pitchArsenal.map(x=>[pitchTypes[x.type]?.name,Number(x.mph).toFixed(1)]):(p.repertoire||[]).map(i=>[pitchTypes[i]?.name,Math.round((k.velocity||0)+(pitchTypes[i]?.speed||0))])):[];
 return '<aside class="mg-panel mg-preview"><header class="mg-panel-head"><h2>PLAYER OVERVIEW</h2>'+act('프로필 ›','player:'+p.id,'profile')+'</header><div class="mg-preview-scroll" data-scroll-key="preview">'+
 '<div class="mg-player-hero"><div class="mg-portrait"'+portraitAttrs(p,'mg-photo')+'><span aria-hidden="true">'+esc(p.name.split(/\s+/).map(x=>x[0]).slice(0,2).join(''))+'</span>'+visualImage(photo,p.name,'mg-photo',alt!==photo?alt:'')+'</div><div class="mg-identity"><span class="mg-role">'+esc(minor?p.primaryPos||p.pos:assignment(t,p))+' · '+(minor?esc(location||'MiLB'):status(t,p))+'</span><h3>'+esc(p.name)+'</h3><small>'+esc(ag(p))+'세 · '+esc(p.hand)+(pit?' 투':' 타')+((p.jersey||p.number)?' · #'+esc(p.jersey||p.number):'')+'</small><div class="mg-overalls"><div><small>OVR</small>'+rate(p.ovr)+'</div><div><small>POT</small>'+rate(p.potential)+'</div></div></div></div>'+
 (extra||'')+'<div class="mg-preview-section"><h4>능력치</h4>'+bars.map(([l,v])=>meter(l,v)).join('')+(pit?meter('체력',energy(p),'energy'):'')+'</div>'+
 (pitches.length?'<div class="mg-preview-section"><h4>구종 <small>MPH</small></h4><div class="mg-pitches">'+pitches.map(([l,v])=>'<div><span>'+esc(l||'—')+'</span><b>'+esc(v)+'</b></div>').join('')+'</div></div>':'')+
 '<div class="mg-preview-section"><h4>'+season+' 시즌 기록</h4><div class="mg-stats">'+game.map(([l,v])=>stat(l,v)).join('')+'</div></div></div></aside>';
}
export const rosterPositions=['C','1B','2B','3B','SS','LF','CF','RF','SP','RP','CP'];
export const rosterLevels=[['MLB','MLB'],['11','AAA'],['12','AA'],['13','HIGH-A'],['14','SINGLE-A'],['16','ROOKIE']];
export const kboRosterPositions=[...rosterPositions,'IF','OF','DH'];
const fields=rosterPositions.slice(0,8);
export function rosterPosition(t,p,minor=!t.roster.some(x=>x.id===p.id)){
 if(isPitcher(p)||p.pos==='CP'){
  const role=minor?(p.primaryPos==='CP'?'CP':p.pos):assignment(t,p);
  return role==='SP'?'SP':role==='CP'?'CP':'RP';
 }
 // Position groups are natural fielding positions, not batting-order slots.
 // DH uses a known defensive position; pure DH is listed with first basemen
 // without changing the actual POS displayed or the player's assignments.
 if(t.league==='KBO'&&['IF','OF','DH'].includes(p.primaryPos||p.pos))return p.primaryPos||p.pos;
 const history=(p.history?.fielding||[]).slice().sort((a,b)=>(b.gamesPlayed||0)-(a.gamesPlayed||0)).map(x=>x.position);
 const candidates=[p.primaryPos,...(p.positions||[]),...history,p.pos,minor?null:assignment(t,p)];
 const field=candidates.find(pos=>fields.includes(pos));
 return field||(candidates.includes('OF')?'CF':candidates.some(x=>x==='IF'||x==='UTIL')?'2B':'1B');
}
export function rosterPool(t,level='ALL',affiliateId=null){
 if(level==='ALL')return {players:[...new Map([...minorPlayers(t),...t.roster].map(p=>[p.id,p])).values()],affiliate:null,clubs:affiliates(t)};
 if(level==='MLB')return {players:t.roster,affiliate:null,clubs:[]};
 const clubs=affiliates(t).filter(a=>String(a.level)===String(level)),affiliate=clubs.find(a=>a.id===affiliateId)||clubs[0]||null;
 return {players:affiliate?minorPlayers(t).filter(p=>affiliateFor(t,p)?.id===affiliate.id):[],affiliate,clubs};
}
export function rosterLocation(t,p){
 const major=t.roster.some(x=>x.id===p.id);if(t.league==='KBO')return {major,forty:major,affiliate:null,level:major?'KBO':'FUTURES',label:major?'KBO':'퓨처스'};const forty=major||!!t.reserve?.some(x=>x.id===p.id),a=major?null:affiliateFor(t,p);
 const level=major?'MLB':String(a?.level??p.minorLevel??'');
 return {major,forty,affiliate:a,level,label:major?'MLB':LEVELS[level]||'MiLB'};
}
const leagueOrder=loc=>loc.major?0:Number(loc.level)||99;
export function managementRoster({t,filter,sort,selected,mark,teamName,visual,affiliateId=null,mode='roster',userTeam,season=2027,destination=null,minorContent='',fortyOnly=false,dfaId=null}){
 const kb=t.league==='KBO', {players:org,clubs}=rosterPool(t),d=visual(t),own=t.id===userTeam,players=fortyOnly?org.filter(p=>rosterLocation(t,p).forty):org;
 const locations=new Map(players.map(p=>[p.id,rosterLocation(t,p)])),location=p=>locations.get(p.id);
 const group=p=>rosterPosition(t,p,!location(p).major);
 const positions=kb?kboRosterPositions.filter(k=>rosterPositions.includes(k)||players.some(p=>group(p)===k)):rosterPositions;
 const counts=Object.fromEntries(positions.map(k=>[k,players.filter(p=>group(p)===k).length]));
 const pos=positions.includes(filter)&&counts[filter]?filter:positions.find(k=>counts[k])||positions[0];
 const ps=players.filter(p=>group(p)===pos).slice().sort((a,b)=>sort==='league'?leagueOrder(location(a))-leagueOrder(location(b))||b.ovr-a.ovr||a.name.localeCompare(b.name):sort==='age'?agNum(a)-agNum(b)||b.ovr-a.ovr:sort==='pos'?(a.primaryPos||a.pos).localeCompare(b.primaryPos||b.pos)||b.ovr-a.ovr:sort==='pot'?b.potential-a.potential||b.ovr-a.ovr:sort==='name'?a.name.localeCompare(b.name):b.ovr-a.ovr||a.name.localeCompare(b.name));
 const p=select(ps,selected),loc=p?location(p):null;
 const sortChoices=[['ovr','OVR ↓'],['pot','POT ↓'],['league','리그 ↑'],['age','나이 ↑'],['pos','포지션'],['name','이름']];
 const controls='<button type="button" class="bd-team-switch" style="--wheel-club:'+esc(d.color)+'" data-team-hold data-action="roster-next-team" aria-label="'+esc(teamName(t)+' · 탭하여 다음 구단, 길게 눌러 구단 선택')+'" aria-haspopup="dialog">'+mark(t)+'<span><strong>'+esc(d.name)+'</strong><small>길게 눌러 구단 선택</small></span><i aria-hidden="true">›</i></button>'+gamePicker('rosterSort','선수 정렬',sortChoices,sort)+act(fortyOnly?(kb?'1군 ✓':'40-MAN ✓'):(kb?'1군':'40-MAN'),'roster-40-toggle',fortyOnly?'primary':'');
 const countsByLeague=(kb?[['KBO','1군'],['FUTURES','퓨처스']]:rosterLevels).map(([key,label])=>[label,players.filter(x=>location(x).level===key).length]);
 const extraCount=players.length-countsByLeague.reduce((sum,[,n])=>sum+n,0);if(extraCount)countsByLeague.push(['MiLB',extraCount]);
 const summary='<div class="bd-org-counts" aria-label="소속 리그별 선수 수">'+countsByLeague.map(([label,n])=>'<span><small>'+label+'</small><b>'+n+'</b></span>').join('')+'</div>';
 const filters='<div class="mg-filters bd-roster-positions" style="--position-count:'+positions.length+'" aria-label="포지션 선택">'+positions.map(k=>'<button class="mg-filter '+(k===pos?'active':'')+'" aria-pressed="'+(k===pos)+'" data-action="filter:'+k+'" '+(!counts[k]?'disabled':'')+'>'+k+' <b>'+counts[k]+'</b></button>').join('')+'</div>';
 const statsPlayer=x=>location(x).major?x:{...x,stats:(kb?x.futuresStats:x.mstats)||blankMinorStats()};
 const rows=ps.map(x=>{const a=location(x);return '<button '+selectAttrs(p,x,'roster-select')+'><span class="mg-pos">'+esc(isPitcher(x)?group(x):(x.primaryPos||x.pos))+'</span>'+rowName(x,x.injury?injuryLabel(x):a.major?status(t,x):(a.affiliate?.name||(kb?'퓨처스':'마이너 계약')))+'<span class="bd-org-league '+(a.major?'major':'')+'" title="'+esc(a.affiliate?.name||a.label)+'">'+esc(a.label)+'</span><span>'+esc(ag(x))+'</span>'+rate(x.ovr)+'<span>'+value(x.potential)+'</span><span class="bd-org-forty '+(a.forty?'yes':'')+'">'+(kb?({domestic:'국내',foreign:'외국',asia:'아시아'}[x.quota]||'—'):a.forty?'YES':'NO')+'</span></button>';}).join('')||'<p class="mg-empty">등록된 선수 없음</p>';
 const destinations=clubs.filter(a=>a.id!==loc?.affiliate?.id),target=destinations.find(a=>a.id===destination)||destinations[0];
 let actions='';
 if(kb&&p&&loc){actions=own?'<div class="bd-roster-actions">'+act(loc.major?'2군 이동':'1군 콜업','kbo-swap:'+p.id,'primary')+act('자동 최적화','kbo-auto')+act('방출','kb:release:'+p.id,'danger')+'</div>':'';}
 else if(p&&loc&&p.injury){actions='<div class="bd-roster-actions"><span>'+esc(injuryLabel(p))+'</span>'+(own?act('부상자 명단','nav:injury','primary'):'')+'</div>';}
 else if(p&&loc){
  if(!loc.major){actions='<div class="bd-roster-actions">'+(own?(target?gamePicker('rosterDestination','이동할 산하 구단',destinations.map(a=>[a.id,LEVELS[a.level]+' · '+a.name]),target.id)+act('이동','roster-move:'+p.id,'primary'):'')+act('MLB 콜업','roster-callup:'+p.id,'primary'):'')+(loc.affiliate?act('산하 구단 관리','roster-affiliate-manage:'+loc.affiliate.id):'')+'</div>';}
  else if(own&&clubs.length)actions='<div class="bd-roster-actions">'+act('마이너 옵션','roster-option:'+p.id,'primary')+'</div>';
  if(own)actions+='<div class="bd-roster-actions bd-roster-40-actions">'+(loc.forty?(dfaId===p.id?'<span>웨이버 등록 · 타 구단이 클레임할 수 있습니다.</span>'+act('DFA 확정','roster-dfa-confirm:'+p.id,'danger')+act('취소','roster-dfa-cancel'):act('40인 제외 (DFA)','roster-dfa:'+p.id,'danger')):act('40인 등록','roster-register:'+p.id,'primary'))+'</div>';
 }
 const affiliate=clubs.find(a=>a.id===affiliateId);
 const manage=affiliate&&mode!=='roster'&&minorContent;
 const minorbar=manage?'<div class="bd-roster-minorbar">'+act('‹ 전체 로스터','roster-mode:roster')+gamePicker('rosterAffiliate','산하 구단 선택',clubs.map(a=>[a.id,LEVELS[a.level]+' · '+a.name]),affiliate.id)+'<span>'+esc(affiliate.league)+' · '+affiliate.W+'W '+affiliate.L+'L</span>'+[['lineup','LINEUP'],['rotation','PITCHING'],['standings','STANDINGS']].map(([k,l])=>'<button class="fm-button '+(mode===k?'active':'')+'" data-action="roster-mode:'+k+'" aria-pressed="'+(mode===k)+'">'+l+'</button>').join('')+'</div>':'';
 const heading=header(t,()=>teamName(t),mark,kb?org.length+'명 · 1군 '+t.roster.length+'명 · 퓨처스 '+t.reserve.length+'명':org.length+'명 · MLB '+t.roster.length+'명 · 40-MAN '+(t.roster.length+t.reserve.length)+'/40',controls);
 return '<div class="bd-management bd-management-roster bd-roster-shell bd-org-roster">'+heading+(manage?minorbar+minorContent:summary+'<div class="mg-workspace">'+section('ORGANIZATION ROSTER',ps.length+'명',filters+'<div class="mg-list-head mg-roster-cols"><span>POS</span><span>PLAYER</span><span>LEAGUE</span><span>AGE</span><span>OVR</span><span>POT</span><span>'+ (kb?'QUOTA':'40-MAN')+'</span></div>',rows,'mg-primary mg-roster-panel','primary')+preview(t,p?statsPlayer(p):null,actions,season,loc?!loc.major:false,loc?.label)+'</div>')+'</div>';
}
const agNum=p=>p.ageKnown===false?Infinity:p.age;
