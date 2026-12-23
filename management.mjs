import {isPitcher,battingAverage,ops,era,innings,pitchTypes} from './engine.mjs?v=0.4.7';
import {headshot,mlbHeadshot} from './mlb-roster.mjs?v=0.4.7';
import {visualImage} from './visual-pack.mjs?v=0.4.7';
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
const status=(t,p)=>isPitcher(p)?(t.rotation.includes(p.id)?'선발 투수':'불펜'):(t.lineup.includes(p.id)?'선발 타자':'벤치');
const gameStat=p=>isPitcher(p)?(p.stats.IPouts?era(p).toFixed(2):'—'):(p.stats.AB?decimal(battingAverage(p)):'—');
const rowName=(p,sub)=>'<span class="mg-player-name"><b>'+esc(p.name)+'</b><small>'+esc(sub)+'</small></span>';
const picked=(p,x)=>p?.id===x.id;
const selectAttrs=(p,x,action)=>'data-action="'+action+':'+x.id+'" aria-pressed="'+picked(p,x)+'" class="mg-select-row '+(picked(p,x)?'selected':'')+'"';
const nextIndex=t=>((t.rotationIndex%t.rotation.length)+t.rotation.length)%t.rotation.length;
function section(title,count,head,body,cl,key){return '<section class="mg-panel '+cl+'"><header class="mg-panel-head"><h2>'+title+'</h2><span>'+count+'</span></header>'+head+'<div class="mg-list" data-scroll-key="'+key+'">'+body+'</div></section>';}
function header(t,teamName,mark,info,controls=''){return '<header class="mg-heading"><div class="mg-club">'+mark(t)+'<div><h1>'+esc(teamName(t))+'</h1><small>'+info+'</small></div></div><div class="mg-tools">'+controls+'</div></header>';}
function preview(t,p,extra=''){
 if(!p)return '<aside class="mg-panel mg-preview"><p class="mg-empty">선수를 선택하세요.</p></aside>';
 const pit=isPitcher(p), photo=headshot(p.mlbId), alt=mlbHeadshot(p.mlbId), s=p.stats, k=p.skills;
 const bars=pit?[['구위',k.stuff],['제구',k.command],['무브먼트',k.movement],['스태미나',k.stamina]]:[['컨택',k.contact],['파워',k.power],['선구안',k.discipline],['주력',k.speed],['수비',k.fielding]];
 const game=pit?[['ERA',gameStat(p)],['IP',innings(p)],['K',s.KA]]:[['AVG',gameStat(p)],['HR',s.HR],['OPS',s.PA?decimal(ops(p)):'—']];
 const pitches=pit?(p.pitchArsenal?.length?p.pitchArsenal.map(x=>[pitchTypes[x.type]?.name,Number(x.mph).toFixed(1)]):(p.repertoire||[]).map(i=>[pitchTypes[i]?.name,Math.round((k.velocity||0)+(pitchTypes[i]?.speed||0))])):[];
 return '<aside class="mg-panel mg-preview"><header class="mg-panel-head"><h2>PLAYER OVERVIEW</h2>'+act('프로필 ›','player:'+p.id,'profile')+'</header><div class="mg-preview-scroll" data-scroll-key="preview">'+
 '<div class="mg-player-hero"><div class="mg-portrait"><span aria-hidden="true">'+esc(p.name.split(/\s+/).map(x=>x[0]).slice(0,2).join(''))+'</span>'+visualImage(photo,p.name,'mg-photo',alt!==photo?alt:'')+'</div><div class="mg-identity"><span class="mg-role">'+esc(p.pos)+' · '+status(t,p)+'</span><h3>'+esc(p.name)+'</h3><small>'+esc(ag(p))+'세 · '+esc(p.hand)+(pit?' 투':' 타')+(p.number?' · #'+esc(p.number):'')+'</small><div class="mg-overalls"><div><small>OVR</small>'+rate(p.ovr)+'</div><div><small>POT</small>'+rate(p.potential)+'</div></div></div></div>'+
 (extra?'<div class="mg-preview-action">'+extra+'</div>':'')+'<div class="mg-preview-section"><h4>능력치</h4>'+bars.map(([l,v])=>meter(l,v)).join('')+(pit?meter('체력',energy(p),'energy'):'')+'</div>'+
 (pitches.length?'<div class="mg-preview-section"><h4>구종 <small>MPH</small></h4><div class="mg-pitches">'+pitches.map(([l,v])=>'<div><span>'+esc(l||'—')+'</span><b>'+esc(v)+'</b></div>').join('')+'</div></div>':'')+
 '<div class="mg-preview-section"><h4>2027 시즌 · 게임 기록</h4><div class="mg-stats">'+game.map(([l,v])=>stat(l,v)).join('')+'</div></div></div></aside>';
}
export function managementRoster({t,teams,filter,sort,selected,mark,teamName}){
 const bats=t.roster.filter(p=>!isPitcher(p)),pitch=t.roster.filter(isPitcher);
 const ps=(filter==='all'?t.roster:filter==='pit'?pitch:bats).slice().sort((a,b)=>sort==='age'?agNum(a)-agNum(b)||b.ovr-a.ovr:sort==='pos'?a.pos.localeCompare(b.pos)||b.ovr-a.ovr:sort==='pot'?b.potential-a.potential||b.ovr-a.ovr:sort==='name'?a.name.localeCompare(b.name):b.ovr-a.ovr||a.name.localeCompare(b.name));
 const p=select(ps,selected);
 const controls='<select id="rosterTeam" aria-label="구단 선택">'+teams.map(x=>'<option value="'+x.id+'" '+(x.id===t.id?'selected':'')+'>'+esc(teamName(x))+'</option>').join('')+'</select><select id="rosterSort" aria-label="선수 정렬">'+[['ovr','OVR ↓'],['pot','POT ↓'],['age','나이 ↑'],['pos','포지션'],['name','이름']].map(([k,l])=>'<option value="'+k+'" '+(sort===k?'selected':'')+'>'+l+'</option>').join('')+'</select>';
 const filters='<div class="mg-filters">'+[['all','전체',t.roster.length],['bat','타자',bats.length],['pit','투수',pitch.length]].map(([k,l,n])=>'<button class="mg-filter '+(k===filter?'active':'')+'" aria-pressed="'+(k===filter)+'" data-action="filter:'+k+'">'+l+' <b>'+n+'</b></button>').join('')+'</div>';
 const rows=ps.map(x=>'<button '+selectAttrs(p,x,'roster-select')+'>'+rowName(x,status(t,x))+'<span class="mg-pos">'+esc(x.pos)+'</span><span>'+esc(ag(x))+'</span>'+rate(x.ovr)+'<span>'+value(x.potential)+'</span><span>'+gameStat(x)+'</span></button>').join('');
 return '<div class="bd-management bd-management-roster">'+header(t,teamName,mark,'활성 로스터 '+t.roster.length+'명 · 팀 OVR '+average(t.roster),controls)+'<div class="mg-workspace">'+section('ACTIVE ROSTER',ps.length+'명',filters+'<div class="mg-list-head mg-roster-cols"><span>선수</span><span>POS</span><span>AGE</span><span>OVR</span><span>POT</span><span>'+(filter==='pit'?'ERA':filter==='bat'?'AVG':'AVG/ERA')+'</span></div>',rows,'mg-primary mg-roster-panel','primary')+preview(t,p)+'</div></div>';
}
const agNum=p=>p.ageKnown===false?Infinity:p.age;
export function canReplaceBatter(t,p,q){
 if(!p||!q||isPitcher(p)||isPitcher(q)||t.lineup.includes(p.id)||!t.roster.includes(p))return false;
 // Retain valid game-role replacements even for legacy saves without real positions.
 return p.pos===q.pos||q.pos==='DH'||p.pos==='UTIL'&&q.pos!=='C'||p.pos==='IF'&&['1B','2B','3B','SS'].includes(q.pos)||p.pos==='OF'&&['LF','CF','RF'].includes(q.pos)||(p.positions||[]).includes(q.pos);
}
export function managementLineup({t,selected,mark,teamName}){
 const starters=t.lineup.map(id=>find(t,id)).filter(Boolean),bench=t.roster.filter(p=>!isPitcher(p)&&!t.lineup.includes(p.id)),p=select([...starters,...bench],selected);
 const list=starters.map((x,i)=>'<div class="mg-order-row"><button '+selectAttrs(p,x,'lineup-select')+'><span class="mg-order">'+(i+1)+'</span>'+rowName(x,x.pos+' · '+x.hand)+rate(x.ovr)+'<span>'+value(x.skills.contact)+'</span><span>'+value(x.skills.power)+'</span></button><div class="mg-order-ctrl">'+act('↑','order:'+i+':-1','arrow',i===0,x.name+' 타순 올리기')+act('↓','order:'+i+':1','arrow',i===starters.length-1,x.name+' 타순 내리기')+'</div></div>').join('');
 const subs=bench.map(x=>'<div class="mg-bench-row"><button '+selectAttrs(p,x,'lineup-select')+'>'+rowName(x,x.pos+' · '+x.hand)+rate(x.ovr)+'</button>'+act('기용','sub:'+x.id,'use',!starters.some(q=>canReplaceBatter(t,x,q)),x.name+' 선발 기용')+'</div>').join('');
 return '<div class="bd-management bd-management-lineup">'+header(t,teamName,mark,'선발 9명 · 벤치 '+bench.length+'명','<div class="mg-summary">'+stat('선발 OVR',average(starters))+stat('벤치 OVR',average(bench))+'</div>')+'<div class="mg-workspace">'+section('선발 타순','STARTING IX','<div class="mg-list-head mg-lineup-cols"><span>#</span><span>선수</span><span>OVR</span><span>CON</span><span>POW</span><span>타순</span></div>',list,'mg-primary mg-lineup-panel','primary')+section('벤치',bench.length+'명','',subs,'mg-secondary','secondary')+preview(t,p,p&&bench.includes(p)?act('선발 기용 ›','sub:'+p.id,'primary',!starters.some(q=>canReplaceBatter(t,p,q))):'')+'</div></div>';
}
export function managementRotation({t,selected,mark,teamName}){
 const starters=t.rotation.map(id=>find(t,id)).filter(Boolean),bullpen=t.roster.filter(p=>p.pos==='RP'),next=nextIndex(t),p=select([...starters,...bullpen],selected??starters[next]?.id);
 const list=starters.map((x,i)=>'<div class="mg-order-row '+(i===next?'mg-next':'')+'"><button '+selectAttrs(p,x,'rotation-select')+'><span class="mg-order">'+(i+1)+'</span>'+rowName(x,(i===next?'NEXT · ':'')+x.hand+'HP · '+value(x.skills.velocity)+' mph')+rate(x.ovr)+'<span class="mg-energy">'+energy(x)+'%</span></button><div class="mg-order-ctrl">'+act(i===next?'NEXT':'선발','starter:'+i,'starter',i===next,x.name+' 다음 선발 지정')+act('↑','rotation-order:'+i+':-1','arrow',i===0,x.name+' 로테이션 올리기')+act('↓','rotation-order:'+i+':1','arrow',i===starters.length-1,x.name+' 로테이션 내리기')+'</div></div>').join('');
 const relief=bullpen.map(x=>'<button '+selectAttrs(p,x,'rotation-select')+'>'+rowName(x,x.hand+'HP · '+value(x.skills.velocity)+' mph')+rate(x.ovr)+'<span class="mg-energy">'+energy(x)+'%</span></button>').join('');
 return '<div class="bd-management bd-management-rotation">'+header(t,teamName,mark,'선발 '+starters.length+'명 · 불펜 '+bullpen.length+'명','<div class="mg-summary">'+stat('선발 OVR',average(starters))+stat('불펜 OVR',average(bullpen))+'</div>')+'<div class="mg-workspace">'+section('5인 선발 로테이션','STARTERS','<div class="mg-list-head mg-rotation-cols"><span>#</span><span>투수</span><span>OVR</span><span>체력</span><span>순서</span></div>',list,'mg-primary mg-rotation-panel','primary')+section('불펜',bullpen.length+'명','<div class="mg-list-head mg-bullpen-cols"><span>투수</span><span>OVR</span><span>체력</span></div>',relief,'mg-secondary mg-bullpen','secondary')+preview(t,p)+'</div></div>';
}
