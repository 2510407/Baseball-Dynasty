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
function preview(t,p,extra=''){
 if(!p)return '<aside class="mg-panel mg-preview"><p class="mg-empty">선수를 선택하세요.</p></aside>';
 const pit=isPitcher(p), photo=headshot(p.mlbId), alt=headshotFallback(p.mlbId), s=p.stats, k=p.skills;
 const bars=pit?[['구위',k.stuff],['제구',k.command],['무브먼트',k.movement],['스태미나',k.stamina]]:[['컨택',k.contact],['파워',k.power],['선구안',k.discipline],['주력',k.speed],['수비',k.fielding]];
 const game=pit?[['ERA',gameStat(p)],['IP',innings(p)],['K',s.KA]]:[['AVG',gameStat(p)],['HR',s.HR],['OPS',s.PA?decimal(ops(p)):'—']];
 const pitches=pit?(p.pitchArsenal?.length?p.pitchArsenal.map(x=>[pitchTypes[x.type]?.name,Number(x.mph).toFixed(1)]):(p.repertoire||[]).map(i=>[pitchTypes[i]?.name,Math.round((k.velocity||0)+(pitchTypes[i]?.speed||0))])):[];
 return '<aside class="mg-panel mg-preview"><header class="mg-panel-head"><h2>PLAYER OVERVIEW</h2>'+act('프로필 ›','player:'+p.id,'profile')+'</header><div class="mg-preview-scroll" data-scroll-key="preview">'+
 '<div class="mg-player-hero"><div class="mg-portrait"><span aria-hidden="true">'+esc(p.name.split(/\s+/).map(x=>x[0]).slice(0,2).join(''))+'</span>'+visualImage(photo,p.name,'mg-photo',alt!==photo?alt:'')+'</div><div class="mg-identity"><span class="mg-role">'+esc(assignment(t,p))+' · '+status(t,p)+'</span><h3>'+esc(p.name)+'</h3><small>'+esc(ag(p))+'세 · '+esc(p.hand)+(pit?' 투':' 타')+(p.number?' · #'+esc(p.number):'')+'</small><div class="mg-overalls"><div><small>OVR</small>'+rate(p.ovr)+'</div><div><small>POT</small>'+rate(p.potential)+'</div></div></div></div>'+
 (extra?'<div class="mg-preview-action">'+extra+'</div>':'')+'<div class="mg-preview-section"><h4>능력치</h4>'+bars.map(([l,v])=>meter(l,v)).join('')+(pit?meter('체력',energy(p),'energy'):'')+'</div>'+
 (pitches.length?'<div class="mg-preview-section"><h4>구종 <small>MPH</small></h4><div class="mg-pitches">'+pitches.map(([l,v])=>'<div><span>'+esc(l||'—')+'</span><b>'+esc(v)+'</b></div>').join('')+'</div></div>':'')+
 '<div class="mg-preview-section"><h4>2027 시즌 · 게임 기록</h4><div class="mg-stats">'+game.map(([l,v])=>stat(l,v)).join('')+'</div></div></div></aside>';
}
export function managementRoster({t,teams,filter,sort,selected,mark,teamName}){
 const bats=t.roster.filter(p=>!isPitcher(p)),pitch=t.roster.filter(isPitcher);
 const ps=(filter==='all'?t.roster:filter==='pit'?pitch:bats).slice().sort((a,b)=>sort==='age'?agNum(a)-agNum(b)||b.ovr-a.ovr:sort==='pos'?assignment(t,a).localeCompare(assignment(t,b))||b.ovr-a.ovr:sort==='pot'?b.potential-a.potential||b.ovr-a.ovr:sort==='name'?a.name.localeCompare(b.name):b.ovr-a.ovr||a.name.localeCompare(b.name));
 const p=select(ps,selected);
 const controls='<select id="rosterTeam" aria-label="구단 선택">'+teams.map(x=>'<option value="'+x.id+'" '+(x.id===t.id?'selected':'')+'>'+esc(teamName(x))+'</option>').join('')+'</select><select id="rosterSort" aria-label="선수 정렬">'+[['ovr','OVR ↓'],['pot','POT ↓'],['age','나이 ↑'],['pos','포지션'],['name','이름']].map(([k,l])=>'<option value="'+k+'" '+(sort===k?'selected':'')+'>'+l+'</option>').join('')+'</select>';
 const filters='<div class="mg-filters">'+[['all','전체',t.roster.length],['bat','타자',bats.length],['pit','투수',pitch.length]].map(([k,l,n])=>'<button class="mg-filter '+(k===filter?'active':'')+'" aria-pressed="'+(k===filter)+'" data-action="filter:'+k+'">'+l+' <b>'+n+'</b></button>').join('')+'</div>';
 const rows=ps.map(x=>'<button '+selectAttrs(p,x,'roster-select')+'>'+rowName(x,status(t,x))+'<span class="mg-pos">'+esc(assignment(t,x))+'</span><span>'+esc(ag(x))+'</span>'+rate(x.ovr)+'<span>'+value(x.potential)+'</span><span>'+gameStat(x)+'</span></button>').join('');
 return '<div class="bd-management bd-management-roster">'+header(t,teamName,mark,'활성 로스터 '+t.roster.length+'명 · 팀 OVR '+average(t.roster),controls)+'<div class="mg-workspace">'+section('ACTIVE ROSTER',ps.length+'명',filters+'<div class="mg-list-head mg-roster-cols"><span>선수</span><span>POS</span><span>AGE</span><span>OVR</span><span>POT</span><span>'+(filter==='pit'?'ERA':filter==='bat'?'AVG':'AVG/ERA')+'</span></div>',rows,'mg-primary mg-roster-panel','primary')+preview(t,p)+'</div></div>';
}
const agNum=p=>p.ageKnown===false?Infinity:p.age;
