import {individualDevelopment} from './life-ui.mjs?v=0.11.3';
import {injuryLabel} from './franchise-life.mjs?v=0.11.3';
import {portraitAttrs} from './photo-cache.mjs?v=0.11.3';
import {contractInfo,dollars} from './transactions.mjs?v=0.11.3';
import {estimatedWAR} from './game-records.mjs?v=0.11.3';
import {headshot,headshotFallback} from './mlb-roster.mjs?v=0.11.3';
import {isPitcher,battingAverage,ops,era,innings,pitchTypes} from './engine.mjs?v=0.11.3';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const show=v=>v===null||v===undefined||v===''?'—':esc(v);
const decimal=(v,n=3)=>Number(v).toFixed(n).replace(/^0\./,'.');
const grade=v=>v>=90?'A+':v>=80?'A':v>=70?'B':v>=60?'C':v>=50?'D':'F';
export const profileTabs=[['attributes','ATTRIBUTES','능력치'],['statistics','STATISTICS','기록'],['development','DEVELOPMENT','성장'],['contract','CONTRACT','계약'],['morale','MORALE','컨디션'],['quirks','QUIRKS','특성']];
const abilityLabels={contact:['CONTACT','컨택'],power:['POWER','파워'],contactL:['CON L','좌투수 컨택'],contactR:['CON R','우투수 컨택'],powerL:['PWR L','좌투수 파워'],powerR:['PWR R','우투수 파워'],vision:['VISION','배트 컨트롤'],clutch:['CLUTCH','득점권 타격'],h9:['H/9','피안타 억제'],h9L:['H/9 L','좌타자 피안타 억제'],h9R:['H/9 R','우타자 피안타 억제'],k9:['K/9','탈삼진'],k9L:['K/9 L','좌타자 탈삼진'],k9R:['K/9 R','우타자 탈삼진'],bb9:['BB/9','볼넷 억제'],hr9:['HR/9','피홈런 억제'],pitchClutch:['CLUTCH','득점권 투구'],discipline:['DISCIPLINE','선구안'],speed:['SPEED','주력'],fielding:['FIELDING','수비'],stuff:['STUFF','구위'],command:['CONTROL','제구'],movement:['MOVEMENT','무브먼트'],stamina:['STAMINA','스태미나'],velocity:['VELOCITY','구속']};
const bioCell=(label,value)=>`<div class="bd-player-bio-cell"><small>${label}</small><b>${show(value)}</b></div>`;
const metric=(name,val)=>`<div class="bd-player-metric"><span>${name}</span><b>${show(val)}</b></div>`;
function statLine(title,items){return `<section class="bd-player-stat-section"><h3>${title}</h3><div class="bd-player-stat-grid">${items.map(([name,val])=>metric(name,val)).join('')}</div></section>`;}
function kboDevelopment(p,season){
 const history=(p.kboDevelopmentHistory||[]).slice().reverse(),latest=history[0];
 const delta=n=>n>0?'+'+n:String(n);
 return statLine('DEVELOPMENT',[['OVR',p.ovr],['POTENTIAL',p.potential],['AGE',p.age],['최근 OVR 변화',latest?delta(latest.ovr-latest.ovrFrom):'—'],['최근 POT 변화',latest?delta(latest.potential-latest.potFrom):'—']])+
 '<section class="bd-player-stat-section bd-career-history"><h3>SEASON HISTORY · '+(isPitcher(p)?'IP':'PA')+'</h3>'+
 (history.length?'<table><thead><tr>'+['YEAR','OVR','Δ','POT','1군','퓨처스'].map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>'+history.map(x=>'<tr>'+[x.year,x.ovrFrom+' → '+x.ovr,delta(x.ovr-x.ovrFrom),x.potFrom+' → '+x.potential,x.major,x.futures].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>':'<p>시즌 종료 후 성장 기록이 표시됩니다.</p>')+'</section>';
}
function statistical(p,recordingSince,season){
 const pit=isPitcher(p),s=p.stats,war=estimatedWAR(p).toFixed(1);
 const simulated=pit?[['W',s.W??0],['L',s.L??0],['WAR',war],['SV',s.SV??0],['HLD',s.HLD??0],['G',s.G],['GS',s.GS],['IP',innings(p)],['ERA',s.IPouts?decimal(era(p),2):'—'],['WHIP',s.IPouts?(3*(s.HA+s.BBA)/s.IPouts).toFixed(2):'—'],['ER',s.ER],['H',s.HA],['K',s.KA],['BB',s.BBA],['HR',s.HRA]]:[['G',s.G],['PA',s.PA],['AVG',s.AB?decimal(battingAverage(p)):'—'],['OPS',s.PA?decimal(ops(p)):'—'],['HR',s.HR],['RBI',s.RBI],['SB',s.SB??0],['BB',s.BB],['SO',s.K],['WAR',war]];
 if(p.quota){const cs=p.career||{},fs=p.futuresStats||{},real=p.real2026;return statLine(season+' SEASON',simulated)+statLine('CAREER TOTAL',pit?[['W',cs.W||0],['IP',Math.floor((cs.IPouts||0)/3)+'.'+(cs.IPouts||0)%3],['K',cs.KA||0]]:[['G',cs.G||0],['H',cs.H||0],['HR',cs.HR||0],['RBI',cs.RBI||0]])+statLine('FUTURES',[['G',fs.G||0],['HR',fs.HR||0],['K',fs.KA||0]])+(real?statLine('2026 OFFICIAL',Object.entries(real)):'' );}const past=(p.career||[]).slice().reverse();return statLine(season+' SEASON',simulated)+(past.length?'<section class="bd-player-stat-section bd-career-history"><h3>SEASON HISTORY</h3><table><thead><tr>'+['YEAR','TEAM',...(pit?['W','L','IP','ERA','K','SV','WAR']:['G','PA','AVG','HR','RBI','OPS','WAR'])].map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+past.map(x=>{const q={...p,stats:x.stats},s=x.stats,abbr=['BOS','NYY','BAL','TB','TOR','CWS','CLE','DET','KC','MIN','HOU','TEX','SEA','ATH','LAA','PHI','NYM','ATL','MIA','WSH','CHC','STL','MIL','PIT','CIN','LAD','SD','SF','COL','AZ'][x.team]||'FA';return '<tr>'+[x.year,abbr,...(pit?[s.W||0,s.L||0,innings(q),s.IPouts?decimal(era(q),2):'—',s.KA,s.SV||0,estimatedWAR(q).toFixed(1)]:[s.G,s.PA,s.AB?decimal(battingAverage(q)):'—',s.HR,s.RBI,s.PA?decimal(ops(q)):'—',estimatedWAR(q).toFixed(1)])].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>';}).join('')+'</tbody></table></section>':'');
}

function attributes(p){
 const detailed=p.skills.contactL!==undefined||p.skills.h9!==undefined;
 const order=isPitcher(p)?['h9','k9','bb9','hr9','h9L','h9R','k9L','k9R','pitchClutch','command','movement','stamina','velocity']:['contactR','contactL','powerR','powerL','vision','discipline','clutch','speed','fielding'];
 const pairs=detailed?order.filter(k=>p.skills[k]!==undefined).map(k=>[k,p.skills[k]]):Object.entries(p.skills);
 const rows=pairs.map(([key,val])=>{const [en,ko]=abilityLabels[key]||[key,key];return `<div class="bd-player-attribute"><div><strong>${en}</strong><small>${ko}</small></div><div class="bd-player-rating-track" role="meter" aria-label="${ko}" aria-valuenow="${val}" aria-valuemin="0" aria-valuemax="${key==='velocity'?105:99}"><i style="width:${Math.max(0,Math.min(100,val/(key==='velocity'?105:99)*100))}%"></i></div><b>${val}${key==='velocity'?'<small>mph</small>':''}</b></div>`;}).join('');
 return `<div class="bd-player-attribute-grid ${detailed?'bd-detailed-attributes':''}">${rows}</div>`;
}
function velocityPanel(p){
 const arsenal=p.pitchArsenal?.length?p.pitchArsenal:(p.repertoire||[]).map(type=>({type,mph:(p.skills.velocity||92)+(pitchTypes[type]?.speed||0)}));
 if(!arsenal.length)return '';
 const source=p.pitchSource?.type==='kbo-pbp'?p.pitchSource.season+' KBO 실제 평속 · '+p.pitchSource.pitchCount.toLocaleString()+'구':p.pitchSource?.type==='statcast'?p.pitchSource.season+' MLB Statcast 평균':p.pitchSource?.type==='kbo-estimated'?'추정 평속 · 실제 투구 데이터 없음':'';
 return '<aside class="bd-velocity-panel"><h2>PITCH VELOCITY</h2>'+(source?'<p class="bd-pitch-source">'+esc(source)+'</p>':'')+arsenal.map(x=>{const mph=Number(x.mph),width=Math.max(0,Math.min(100,(mph-55)/50*100));return '<div class="bd-velocity-row"><strong>'+esc(pitchTypes[x.type]?.name||'—')+(x.usage!==undefined?' <small>'+Number(x.usage).toFixed(1).replace(/\.0$/,'')+'%</small>':'')+'</strong><span class="bd-velocity-track"><i style="width:'+width+'%"></i></span><b>'+mph.toFixed(1).replace(/\.0$/,'')+' <small>mph</small></b></div>';}).join('')+'</aside>';
}

export function playerProfile({p,team,logo,tab='attributes',role=p.pos,recordingSince='',season=2027}){
 const isReal=Number.isInteger(p.mlbId),pit=isPitcher(p),photo=p.photoSource==='unavailable'?null:(p.photo||headshot(p.mlbId)),photoHtml=photo?`<img class="bd-player-photo ${p.photoQuality==='official'?'bd-photo-original-small':''}" data-visual-image data-fallback="${esc(p.photoFallback||headshotFallback(p.mlbId))}" src="${esc(photo)}" alt="${esc(p.name)}" decoding="sync" fetchpriority="high" referrerpolicy="no-referrer">`:'';
 const displayPos=p.originalPos==='TWP'?'TWP':p.primaryPos==='P'?p.pos:p.primaryPos||p.pos;
 const tier=p.ovr>=90?'diamond':p.ovr>=80?'gold':p.ovr>=70?'silver':p.ovr>=60?'bronze':'black';
 const secondary=(p.positions||[]).filter(x=>x!==p.primaryPos&&x!=='P').join(', ');
 let body;
 if(tab==='statistics')body=statistical(p,recordingSince,season);
 else if(tab==='development')body=p.quota?kboDevelopment(p,season):individualDevelopment(p,season);
 else if(tab==='contract'&&p.quota)body=statLine('CONTRACT',[['구단',team.name],['연봉',(p.salary/100).toFixed(2)+'억'],['계약 잔여',p.years+'년'],['등록 서비스',p.service+'년'+(p.serviceEstimated?' (추정)':'')],['쿼터',p.quota]]);
 else if(tab==='contract'){const c=contractInfo(p,season);body=statLine('CONTRACT',[['구단',team.name],['계약',c.status],['연봉',c.salary],['평균 연봉',c.aav],['FA',c.fa],['만료',c.end],['서비스 타임',c.service],['자료 기준',c.source],...((c.options||[]).map(o=>[o.year+' '+o.type,dollars(o.amount)]))]);}
 else if(tab==='morale')body=statLine('CONDITION',[['피로도',Math.round(p.fatigue)+'%'],['게임 출장',p.stats.G],...(p.gameMorale!==undefined?[['사기',p.gameMorale],['계약 만족도',p.contractMood]]:[]),['건강 상태',p.injury?injuryLabel(p):'정상'],...(p.injury?[['부상',p.injury.type]]:[])]);
 else if(tab==='quirks')body='<div class="bd-player-note">등록된 특성 없음</div>';
 else body=attributes(p);
 return `<section class="bd-player-screen" role="dialog" aria-modal="true" aria-label="선수 프로필" style="--player-team:${esc(team.color)}">
 <header class="bd-player-top"><button data-action="close" class="bd-player-back">‹ 뒤로</button><strong>PLAYER PROFILE</strong><div>${logo}<b>${esc(team.abbr)}</b></div></header>
 <div class="bd-player-hero ${(pit||p.pitchArsenal?.length)?'pitcher-hero':''}">
 <aside class="bd-player-art tier-${tier}"><div class="bd-card-tier tier-${tier}" aria-label="Overall ${p.ovr}"><b>${p.ovr}</b></div><div class="bd-player-art-brand">${logo}<span>${esc(team.abbr)}</span></div><div class="bd-player-portrait"${portraitAttrs(p,'bd-player-photo')}><div class="bd-player-initials" aria-hidden="true">${esc(p.name.split(/\s+/).map(v=>v[0]).slice(0,2).join(''))}</div>${photoHtml}</div><div class="bd-player-art-footer"><span>${displayPos}</span><b>${show((p.jersey||p.number)?('#'+(p.jersey||p.number)):'')}</b></div></aside>
 <div class="bd-player-overview"><div class="bd-player-name-row"><span class="bd-player-role">${esc(displayPos)}</span><div><span class="bd-player-team-name">${esc([team.city,team.name].filter(Boolean).join(' '))}</span><h1 id="bd-player-name">${esc(p.name)}</h1></div></div>
 <div class="bd-player-ratings"><div><span>OVERALL</span><b>${p.ovr}</b></div><div><span>POTENTIAL</span><b>${grade(p.potential)} <small>${p.potential}</small></b></div><div><span>GAME ROLE</span><b>${esc(role)}</b></div></div>
 <div class="bd-player-bio">${bioCell('AGE',p.ageKnown===false?'—':p.age)}${bioCell('BATS',p.bats||(!pit?p.hand:''))}${bioCell('THROWS',p.throws||(pit?p.hand:''))}${bioCell('HEIGHT',p.height)}${bioCell('WEIGHT',p.weight?p.weight+(p.quota?' kg':' lbs'):'')}${bioCell('SECONDARY',secondary)}${bioCell('BORN',p.birthPlace||p.birthDate||p.birth)}${bioCell(p.quota?'KBO ID':'MLB DEBUT',p.quota?p.kboId:p.debut)}</div></div>
 ${(pit||p.pitchArsenal?.length)?velocityPanel(p):''}
 </div>
 <nav class="bd-player-tabs" aria-label="선수 프로필 메뉴">${profileTabs.map(([id,en,ko])=>`<button data-action="profile-tab:${id}" type="button" aria-pressed="${id===tab}" class="${tab===id?'active':''}"><strong>${en}</strong><small>${ko}</small></button>`).join('')}</nav>
 <main class="bd-player-body" data-profile-tab="${tab}">${body}</main>
 <footer class="bd-player-footer"><span>${season} SEASON</span><span>Q / E · 탭 이동　ESC · 뒤로</span></footer></section>`;
}
