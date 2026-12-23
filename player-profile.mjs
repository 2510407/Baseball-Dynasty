import {estimatedWAR} from './game-records.mjs?v=0.4.9';
import {headshot,mlbHeadshot} from './mlb-roster.mjs?v=0.4.9';
import {isPitcher,battingAverage,ops,era,innings,pitchTypes} from './engine.mjs?v=0.4.9';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const show=v=>v===null||v===undefined||v===''?'—':esc(v);
const decimal=(v,n=3)=>Number(v).toFixed(n).replace(/^0\./,'.');
const grade=v=>v>=90?'A+':v>=80?'A':v>=70?'B':v>=60?'C':v>=50?'D':'F';
export const profileTabs=[['attributes','ATTRIBUTES','능력치'],['statistics','STATISTICS','기록'],['contract','CONTRACT','계약'],['morale','MORALE','컨디션'],['quirks','QUIRKS','특성']];
const abilityLabels={contact:['CONTACT','컨택'],power:['POWER','파워'],contactL:['CON L','좌투수 컨택'],contactR:['CON R','우투수 컨택'],powerL:['PWR L','좌투수 파워'],powerR:['PWR R','우투수 파워'],vision:['VISION','배트 컨트롤'],clutch:['CLUTCH','득점권 타격'],h9:['H/9','피안타 억제'],h9L:['H/9 L','좌타자 피안타 억제'],h9R:['H/9 R','우타자 피안타 억제'],k9:['K/9','탈삼진'],k9L:['K/9 L','좌타자 탈삼진'],k9R:['K/9 R','우타자 탈삼진'],bb9:['BB/9','볼넷 억제'],hr9:['HR/9','피홈런 억제'],pitchClutch:['CLUTCH','득점권 투구'],discipline:['DISCIPLINE','선구안'],speed:['SPEED','주력'],fielding:['FIELDING','수비'],stuff:['STUFF','구위'],command:['CONTROL','제구'],movement:['MOVEMENT','무브먼트'],stamina:['STAMINA','스태미나'],velocity:['VELOCITY','구속']};
const bioCell=(label,value)=>`<div class="bd-player-bio-cell"><small>${label}</small><b>${show(value)}</b></div>`;
const metric=(name,val)=>`<div class="bd-player-metric"><span>${name}</span><b>${show(val)}</b></div>`;
function statLine(title,items){return `<section class="bd-player-stat-section"><h3>${title}</h3><div class="bd-player-stat-grid">${items.map(([name,val])=>metric(name,val)).join('')}</div></section>`;}
function statistical(p,recordingSince){
 const pit=isPitcher(p),s=p.stats,war=estimatedWAR(p).toFixed(1);
 const simulated=pit?[['W',s.W??0],['L',s.L??0],['WAR*',war],['SV',s.SV??0],['HLD',s.HLD??0],['G',s.G],['GS',s.GS],['IP',innings(p)],['ERA',s.IPouts?decimal(era(p),2):'—'],['ER',s.ER],['H',s.HA],['K',s.KA],['BB',s.BBA],['HR',s.HRA]]:[['G',s.G],['PA',s.PA],['AVG',s.AB?decimal(battingAverage(p)):'—'],['OPS',s.PA?decimal(ops(p)):'—'],['HR',s.HR],['RBI',s.RBI],['BB',s.BB],['SO',s.K],['WAR*',war]];
 return statLine('2027 FRANCHISE · 게임 기록',simulated)+'<p class="bd-player-note">* WAR: BD27의 대체선수 대비 승리 기여도 추정치. 실제 MLB 기록이 아닙니다.'+(pit&&recordingSince?' · W/L/SV/HLD는 '+esc(recordingSince)+' 이후 기록입니다.':'')+'</p>';
}

function attributes(p){
 const detailed=p.skills.contactL!==undefined||p.skills.h9!==undefined;
 const order=isPitcher(p)?['h9','k9','bb9','hr9','h9L','h9R','k9L','k9R','pitchClutch','command','movement','stamina','velocity']:['contactR','contactL','powerR','powerL','vision','discipline','clutch','speed','fielding'];
 const pairs=detailed?order.filter(k=>p.skills[k]!==undefined).map(k=>[k,p.skills[k]]):Object.entries(p.skills);
 const rows=pairs.map(([key,val])=>{const [en,ko]=abilityLabels[key]||[key,key];return `<div class="bd-player-attribute"><div><strong>${en}</strong><small>${ko}</small></div><div class="bd-player-rating-track" role="meter" aria-label="${ko}" aria-valuenow="${val}" aria-valuemin="0" aria-valuemax="${key==='velocity'?105:99}"><i style="width:${Math.max(0,Math.min(100,val/(key==='velocity'?105:99)*100))}%"></i></div><b>${val}${key==='velocity'?'<small>mph</small>':''}</b></div>`;}).join('');
 const arsenal=p.pitchArsenal?.length?p.pitchArsenal.map(x=>'<div class="bd-pitch-chip"><strong>'+esc(pitchTypes[x.type]?.name||'—')+'</strong><b>'+Number(x.mph).toFixed(1)+' <small>mph</small></b><span>'+Number(x.usage).toFixed(1)+'%</span>'+(x.control!==undefined?'<small class="bd-pitch-ratings">CTRL '+x.control+' · BRK '+x.breakRating+'</small>':'')+'</div>' ).join(''):isPitcher(p)?(p.repertoire||[]).map(i=>'<div class="bd-pitch-chip"><strong>'+esc(pitchTypes[i]?.name||'—')+'</strong><b>'+((p.skills.velocity||92)+(pitchTypes[i]?.speed||0))+' <small>mph</small></b></div>').join(''):'';
 return `<div class="bd-player-attribute-grid ${detailed?'bd-detailed-attributes':''}">${rows}</div>${arsenal?`<section class="bd-player-repertoire"><span>PITCH ARSENAL ${p.pitchSource?.type==='estimated'?'· 추정':p.originalPos==='TWP'&&!isPitcher(p)?'· 투구 프로필 (겸업 미지원)':''}</span><div class="bd-pitch-grid">${arsenal}</div></section>`:''}<p class="bd-player-note">${p.mlbId?'BD27 자체 산정 · '+(p.splitSource==='mlb'?'실제 스플릿 반영':'스플릿 추정')+(arsenal?' · 구종 제구/움직임 추정':''): '가상 선수 능력치 · BD27 시뮬레이션'}</p>`;

}
export function playerProfile({p,team,logo,tab='attributes',role=p.pos,recordingSince=''}){
 const isReal=Number.isInteger(p.mlbId),pit=isPitcher(p),photo=headshot(p.mlbId),photoHtml=photo?`<img class="bd-player-photo" data-visual-image data-fallback="${esc(photo!==mlbHeadshot(p.mlbId)?mlbHeadshot(p.mlbId):'')}" src="${esc(photo)}" alt="${esc(p.name)}" decoding="async" referrerpolicy="no-referrer">`:'';
 const displayPos=p.originalPos==='TWP'?'TWP':p.primaryPos==='P'?p.pos:p.primaryPos||p.pos;
 const secondary=(p.positions||[]).filter(x=>x!==p.primaryPos&&x!=='P').join(', ');
 let body;
 if(tab==='statistics')body=statistical(p,recordingSince);
 else if(tab==='contract')body=statLine('ROSTER STATUS',[['구단',team.name],['활성 로스터','YES'],['계약','미구현'],['연봉','—']])+'<p class="bd-player-note">실제 계약 금액은 불러오지 않습니다. 계약·연봉 시스템은 개발 예정입니다.</p>';
 else if(tab==='morale')body=statLine('CONDITION',[['피로도',Math.round(p.fatigue)+'%'],['게임 출장',p.stats.G],['사기','미구현']])+'<p class="bd-player-note">피로도는 게임 진행 상태입니다.</p>';
 else if(tab==='quirks')body='<p class="bd-player-note">선수 고유 특성 시스템은 아직 개발 예정입니다. 실제 정보나 더쇼 특성을 임의로 부여하지 않습니다.</p>';
 else body=attributes(p);
 return `<section class="bd-player-screen" role="dialog" aria-modal="true" aria-label="선수 프로필" style="--player-team:${esc(team.color)}">
 <header class="bd-player-top"><button data-action="close" class="bd-player-back">‹ 뒤로</button><strong>PLAYER PROFILE</strong><div>${logo}<b>${esc(team.abbr)}</b></div></header>
 <div class="bd-player-hero">
 <aside class="bd-player-art"><div class="bd-player-art-brand">${logo}<span>${esc(team.abbr)}</span></div><div class="bd-player-portrait"><div class="bd-player-initials" aria-hidden="true">${esc(p.name.split(/\s+/).map(v=>v[0]).slice(0,2).join(''))}</div>${photoHtml}</div><div class="bd-player-art-footer"><span>${displayPos}</span><b>${show(p.number?('#'+p.number):'')}</b></div></aside>
 <div class="bd-player-overview"><div class="bd-player-name-row"><span class="bd-player-role">${esc(displayPos)}</span><div><span class="bd-player-team-name">${esc([team.city,team.name].filter(Boolean).join(' '))}</span><h1 id="bd-player-name">${esc(p.name)}</h1></div></div>
 <div class="bd-player-ratings"><div><span>OVERALL</span><b>${p.ovr}</b></div><div><span>POTENTIAL</span><b>${grade(p.potential)} <small>${p.potential}</small></b></div><div><span>GAME ROLE</span><b>${esc(role)}</b></div></div>
 <div class="bd-player-bio">${bioCell('AGE',p.ageKnown===false?'—':p.age)}${bioCell('BATS',p.bats||(!pit?p.hand:''))}${bioCell('THROWS',p.throws||(pit?p.hand:''))}${bioCell('HEIGHT',p.height)}${bioCell('WEIGHT',p.weight?p.weight+' lbs':'')}${bioCell('SECONDARY',secondary)}${bioCell('BORN',p.birthPlace||p.birthDate)}${bioCell('MLB DEBUT',p.debut)}</div></div>
 </div>
 <nav class="bd-player-tabs" aria-label="선수 프로필 메뉴">${profileTabs.map(([id,en,ko])=>`<button data-action="profile-tab:${id}" type="button" aria-pressed="${id===tab}" class="${tab===id?'active':''}"><strong>${en}</strong><small>${ko}</small></button>`).join('')}</nav>
 <main class="bd-player-body" data-profile-tab="${tab}">${body}</main>
 <footer class="bd-player-footer"><span>${isReal?'MLB 선수단 · BD27 RATINGS':'가상 로스터 · BD27 ratings'}</span><span>Q / E · 탭 이동　ESC · 뒤로</span></footer></section>`;
}
