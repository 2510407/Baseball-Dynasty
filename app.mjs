import {kboMarketView,kboMarketAction,setKboMarketField,refreshKboNegotiation} from './kbo-market-ui.mjs?v=0.11.3';
import {kboClubOffers} from './kbo-market.mjs?v=0.11.3';
import {ensureManagerCareer,managerCanOperate,managerRank,acceptManagerOffer,searchManagerJobs,resignManager,retireManager,updateManagerProfile} from './manager-career.mjs?v=0.11.3';
import {managerView} from './manager-ui.mjs?v=0.11.3';
import {legacyView,operationsView,worldView} from './dynasty-ui.mjs?v=0.11.3';
import {WORLD_RULES} from './world-leagues.mjs?v=0.11.3';
import {setTraining,hireStaff,toggleTradeBlock,ensureDynasty,morale,contractMood} from './dynasty.mjs?v=0.11.3';
import {payroll,signWorldPosting} from './transactions.mjs?v=0.11.3';
import {playMenuSound,menuSoundEnabled,toggleMenuSound} from './ui-sound.mjs?v=0.11.3';
import {developmentView,injuryView} from './life-ui.mjs?v=0.11.3';
import {activateFromIL,startRehab} from './franchise-life.mjs?v=0.11.3';
import {portraitAttrs,bindPlayerPortraits,preloadPhotos} from './photo-cache.mjs?v=0.11.3';
import {upgradeFarm,farmSnapshot,affiliates,affiliateFor,moveAffiliate,minorSwap,blankMinorStats} from './farm.mjs?v=0.11.3';
import {farmView,newFarmState} from './farm-ui.mjs?v=0.11.3';
import {pickerDialog,teamWheel,bindTeamHold} from './game-picker.mjs?v=0.11.3';
import {moveRoster,register40,placeWaiver} from './transactions.mjs?v=0.11.3';
import {upgradeTransactions,allPlayers,marketTick,tradeOpen,clubOffers} from './transactions.mjs?v=0.11.3';
import {marketView,marketAction,newMarketState,setMarketField,marketLabels,refreshNegotiation,changeTradeOpponent,nextTradeOpponent} from './market-ui.mjs?v=0.11.3';
import {calendarView,monthForDay,leaders,leaderCategories} from './season-ui.mjs?v=0.11.3';
import {renderGameCenter} from './game-center.mjs?v=0.11.3';
import {upgradeGameRecords,estimatedWAR} from './game-records.mjs?v=0.11.3';
import {headshot,headshotFallback} from './mlb-roster.mjs?v=0.11.3';
import {managementRoster,rosterPool,rosterPosition,rosterPositions,kboRosterPositions} from './management.mjs?v=0.11.3';
import {dugoutLineup,dugoutRotation,divisionStandings,divisions,animateLineupFocus} from './dugout.mjs?v=0.11.3';
import {upgradeClubManagement,swapBatters,swapPitchers,swapDefensivePositions,assignment,fitsPosition} from './club-management.mjs?v=0.11.3';
import {playerProfile,profileTabs} from './player-profile.mjs?v=0.11.3';
import {animatePanel,bindTabSwipe,nextTabIndex} from './console-motion.mjs?v=0.11.3';
import {isOrientationBlocked} from './orientation.mjs?v=0.11.3';
import {displayTeam,activeVisualPack,visualState,logoMarkup,portraitMarkup,visualImage,bindVisualImages} from './visual-pack.mjs?v=0.11.3';
import {VERSION,SCHEMA,clubs,createLeague,advanceDay,standings,player,battingAverage,ops,era,innings,isPitcher,pitchTypes,dateAt,upgradeMLBLeague} from './engine.mjs?v=0.11.3';
import {listSaves,loadSave,saveCareer,careerOptions,careerStoragePending} from './franchise-saves.mjs?v=0.11.3';
import {ensureUniverse,controlledLeague,isKboControl,signUniverseKbo,finishKboYear,refreshKboMLBMarket} from './universe.mjs?v=0.11.3';
import {KBO_CLUBS,swapKbo,autoKboRoster} from './kbo-franchise.mjs?v=0.11.3';
import {createKboUI} from './kbo-ui.mjs?v=0.11.3';
import {startPostseason,advancePostseason,enterOffseason,nextSeason,acceptUniversePosting} from './transactions.mjs?v=0.11.3';
import {nextPostseasonFixture} from "./postseason.mjs?v=0.11.3";
import {postseasonView} from "./postseason-ui.mjs?v=0.11.3";
import {startQuickManage,resumeQuickManage} from './quick-manage.mjs?v=0.11.3';
import {renderQuickManage} from './quick-manage-ui.mjs?v=0.11.3';
import {planRunnerMotion} from './quick-motion.mjs?v=0.11.3';
let quickSession=null,quickTimer=null,quickAuto=false,quickPanel='field',quickPending=0,quickMotion=null,quickFinishTimer=null;
let postBrowse="MLB",viewedPostGame=null,calendarPost=true;
const kbUI=createKboUI();let rosterBrowse='MLB',standingLeague='MLB';
const $=s=>document.querySelector(s), root=$('#app');
let managerTab='profile';
let dyState={tab:'news',ops:'staff',world:'KBO'};
let lifeScope='ALL',lifeSort='change';
let marketState=newMarketState(),farmState=newFarmState();
let roster40Only=false,rosterDfaId=null;
let rosterAffiliate=null,rosterMode='roster',rosterDestination=null,chooser=null,lineupFocus='starter';
let lastRenderKey='',pendingMotion=0;
let league,slotId=null,view='hub',rosterFilter='C',rosterSort='ovr',rosterSelected=null,lineupSelected=null,rotationSelected=null,lineupCompare=null,rotationCompare=null,lineupTarget=null,rotationTarget=null,calendarMonth='',statsGroup='MLB',swapNotice='',divisionIndex=0,standingsSelected=null,statsFilter='bat',statsSort='AVG',rosterTeam=0,modal=null,message='',busy=false,saveStatus='자동 저장',gameTab='box',gameTeam=0,hubTab='home',hubSelected=null,plannedView='',viewHistory=[];
function repairFreeAgentIds(l){
 const reg=farmSnapshot()?.registry;if(!reg)return false;
 const active=[...l.teams.flatMap(allPlayers),...(l.market.waivers||[]).map(w=>w.p),...l.market.freeAgents],used=new Set(active.map(p=>p.mlbId).filter(Boolean));let changed=false;
 for(const p of l.market.freeAgents){if(p.mlbId||!p.realReserve)continue;const k=p.name.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,''),row=reg[k];if(!row||used.has(row[0]))continue;
 const [id,birth,bats,throws,height,weight,birthPlace]=row;Object.assign(p,{mlbId:id,birthDate:birth,bats,throws,height,weight,birthPlace});used.add(id);changed=true;}
 return changed;
}
function bindKboCareerUI(){kbUI.shared(league.kbo,{save,sign:(id,offer)=>signUniverseKbo(league,id,offer),posting:(id,index)=>acceptUniversePosting(league,id,index),profile:p=>{modal={player:p,tab:'attributes'};},finish:()=>{if(league.market.phase==='regular'){let r=startPostseason(league);if(!r.ok)throw Error(r.reason);}if(league.market.phase==='playoffs'){postBrowse=kbo()?'KBO':'MLB';goView('postseason');}else if(league.market.phase==='postseason'){enterOffseason(league);}},next:()=>{let r=nextSeason(league);if(!r.ok)throw Error(r.reason);view='hub';hubTab='home';viewHistory=[];}});}
export function openFranchise(id,preferredTeam=0){
  stopQuickAuto();clearTimeout(quickFinishTimer);quickFinishTimer=null;quickMotion=null;quickSession=null;quickPanel="field";quickPending=0;league=loadSave(id);slotId=id;
  const ratingsChanged=upgradeMLBLeague(league),assignmentsChanged=upgradeClubManagement(league),recordsChanged=upgradeGameRecords(league);
  const marketChanged=upgradeTransactions(league),farmChanged=upgradeFarm(league),faChanged=repairFreeAgentIds(league);marketState=newMarketState();farmState=newFarmState();dyState={tab:'news',ops:'staff',world:'KBO'};
  const universeChanged=ensureUniverse(league),managerChanged=ensureManagerCareer(league);managerTab='profile';postBrowse=rosterBrowse=standingLeague=isKboControl(league)?'KBO':'MLB';viewedPostGame=null;bindKboCareerUI();
  let migrationSaved=true;if(managerChanged||universeChanged||ratingsChanged||assignmentsChanged||recordsChanged||marketChanged||farmChanged||faChanged){try{saveCareer(id,league);}catch{migrationSaved=false;}}
  root.style?.setProperty('--club',(kbo()?displayTeam(user()).color:displayTeam({id:preferredTeam,color:clubs[preferredTeam]?.[3]||'#7eaef2'}).color));
  rosterTeam=active().userTeam;roster40Only=false;rosterDfaId=null;lineupFocus='starter';rosterAffiliate=rosterDestination=null;rosterMode='roster';chooser=null;rosterFilter='C';rosterSort='ovr';rosterSelected=lineupSelected=rotationSelected=null;lineupCompare=rotationCompare=null;lineupTarget=rotationTarget=null;calendarMonth=currentMonth(league.day);statsGroup=user().league;swapNotice='';divisionIndex=Math.floor((kbo()?0:league.userTeam)/5);standingsSelected=active().userTeam;statsFilter='bat';statsSort='AVG';gameTab='box';gameTeam=active().lastGame?.home===active().userTeam?1:0;modal=null;message=migrationSaved?'':'변환된 세이브 저장 공간이 부족합니다. 게임 관리에서 백업을 사용할 수 있습니다.';saveStatus=migrationSaved?(careerStoragePending(slotId)?'자동 저장 중…':'자동 저장'):'저장 공간 부족';busy=false;
  view=managerCanOperate(league)?'hub':'manager';hubTab='home';managerTab=managerCanOperate(league)?'profile':'jobs';hubSelected=null;plannedView='';viewHistory=[];lastRenderKey='';
  if(league.quickManage){try{quickSession=resumeQuickManage(league);view='quick';if(quickSession.done){commitQuick();return;}}catch(e){console.error(e);delete league.quickManage;message='진행 중 경기 복원 실패 · 경기 시작 전 상태로 복구했습니다.';save();}}
  render();
  // Warm the selected franchise's affiliates off the critical loading path.
  if(typeof MutationObserver==='function'){preloadPhotos(league.market.freeAgents.map(p=>p.mlbId),()=>{},{group:'reserve',bundleOnly:true}).catch(()=>{});preloadPhotos((user().farm||[]).map(p=>p.mlbId),()=>{},{group:'farm'}).catch(()=>{});}
}
export function franchiseStatus(){
  const saves=listSaves(),s=saves[0];if(!s)return null;const c=s.league==='KBO'?{...KBO_CLUBS[s.teamId],league:'KBO'}:{id:s.teamId,city:clubs[s.teamId]?.[0],name:clubs[s.teamId]?.[1]};return {...s,name:teamName(c),count:saves.length};
}
const active=()=>controlledLeague(league),kbo=()=>isKboControl(league),user=()=>active().teams[active().userTeam],team=id=>active().teams[id];
const postActive=()=>league.market.phase==='playoffs',activePost=()=>kbo()?league.kbo.postseason:league.market.postseason,displayDay=()=>postActive()?league.market.playoffDay:league.day;
const rosterLeague=()=>rosterBrowse==='KBO'?league.kbo:league,browseTeam=id=>rosterLeague().teams[id];
const sourceLeague=()=>view==='roster'?rosterLeague():view==='stats'?(statsGroup==='KBO'?league.kbo:league):active();
const ownerOf=id=>[...sourceLeague().teams,...(sourceLeague()===league?league.kbo.teams:league.teams)].find(t=>allPlayers(t).some(p=>p.id===id));
const findAny=id=>ownerOf(id)?allPlayers(ownerOf(id)).find(p=>p.id===id):[...(sourceLeague()===league?league.market.freeAgents:league.kbo.freeAgents),...league.market.freeAgents,...league.kbo.freeAgents].find(p=>p.id===id)||league.market.waivers.find(w=>w.p.id===id)?.p;
const currentDate=day=>dateAt(day,league.season);
const currentMonth=day=>monthForDay(day,league.season);
const fmt=n=>Number(n).toFixed(3).replace(/^0/,'');
const money=n=>n.toLocaleString('ko-KR');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const teamName=t=>{const d=displayTeam(t);return [d.city,d.name].filter(Boolean).join(' ');};
const abbr=t=>esc(displayTeam(t).abbr);
const name=t=>esc(displayTeam(t).name);
const city=t=>esc(displayTeam(t).city);
const record=t=>t.W+'승 '+t.L+'패'+(t.T?' '+t.T+'무':'');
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
function save(){try{saveCareer(slotId,league);saveStatus=careerStoragePending(slotId)?'자동 저장 중…':'자동 저장 완료';return true;}catch(e){saveStatus='저장 실패 — 브라우저 공간을 확인하세요.';message=saveStatus;return false;}}
function nextFixture(t=user()){
  if(postActive()){const f=nextPostseasonFixture(activePost(),t.id);return f?{...f,away:team(f.away),home:team(f.home)}:null;}
  if(league.market.phase!=='regular')return null;
  const a=active();for(let i=a.day;i<a.schedule.length;i++){
    const f=a.schedule[i].find(x=>x.home===t.id||x.away===t.id);
    if(f)return {day:i,away:team(f.away),home:team(f.home)};
  }return null;
}
function stat(title,value,small){return `<div class="stat"><div class="label">${title}</div><strong>${value}</strong><small>${small}</small></div>`;}
function matchup(a,h,score=null){
  return `<div class="matchrow"><div class="matchclub">${mark(a)}<b>${name(a)}</b><small>${city(a)} · AWAY</small></div><div class="center">${score?`<div class="score">${score[0]} : ${score[1]}</div><div class="sub">FINAL</div>`:'<div class="versus">VS</div>'}</div><div class="matchclub">${mark(h)}<b>${name(h)}</b><small>${city(h)} · HOME</small></div></div>`;
}
function divisionTable(t){
  const list=standings(t.league==='KBO'?league.kbo:league).filter(x=>x.league===t.league&&x.division===t.division),lead=list[0];
  return table(['#','구단','W','L','PCT','GB'],list.map((x,i)=>({mine:x.id===user().id,cells:[i+1,teamCell(x),x.W,x.L,pct(x),i?((lead.W-x.W+x.L-lead.L)/2).toFixed(1):'—']})));
}
function dashboard(){
  const t=user(),next=nextFixture(),last=active().lastGame,rank=standings(active()).filter(x=>x.league===t.league&&x.division===t.division).findIndex(x=>x.id===t.id)+1;
  const p=player(t,t.rotation[t.rotationIndex%5]);
  const records=t.games.slice(-7).reverse();
  return heading('CLUBHOUSE',esc(teamName(t)), league.season+' 시즌 · '+t.league+' '+t.division)+
  `<div class="cards">${stat('정규 시즌',t.W+'–'+t.L,(t.W+t.L+(t.T||0))+' / '+(kbo()?144:162)+'경기')}${stat('승률',pct(t),'지구 '+rank+'위')}${stat('득실차',(t.RS-t.RA>0?'+':'')+(t.RS-t.RA),t.RS+'득점 · '+t.RA+'실점')}${stat('팀 전력',Math.round(t.roster.reduce((s,p)=>s+p.ovr,0)/Math.max(1,t.roster.length)),'26인 로스터')}</div>
  <div class="grid split">
  ${panel('다음 경기',next?`<div class="match"><div class="sub center">${currentDate(next.day)} · ${next.label?esc(next.label)+' · GAME '+next.number+' · '+abbr(team(next.a))+' '+next.wins[0]+'–'+next.wins[1]+' '+abbr(team(next.b)):'정규 시즌'}</div>${matchup(next.away,next.home)}<div class="center sub">예정 선발 · ${esc(p.name)} <span class="rating">${p.ovr}</span></div></div>`:'<div class="empty">'+(postActive()?'현재 예정된 포스트시즌 경기가 없습니다.':'정규 시즌이 끝났습니다.')+'</div>',btn('다음 경기','nav:pregame','sm primary',!next||busy))}
  ${panel('시즌 진행',`<div class="bodypad"><div class="sub">정규 시즌</div><div class="score" style="font-size:34px;margin:12px 0">${t.W+t.L+(t.T||0)}<span class="muted" style="font-size:18px"> / ${kbo()?144:162}</span></div><div class="progress"><span style="width:${(t.W+t.L+(t.T||0))/(kbo()?144:162)*100}%"></span></div><div class="sub" style="margin-top:12px">${t.streak===0?'개막 준비':Math.abs(t.streak)+(t.streak>0?'연승':'연패')} · 리그 전체 일정 ${league.day}/${league.schedule.length}일</div></div>`)}
  ${panel('지구 순위',divisionTable(t),btn('전체','nav:league','ghost sm'))}
  ${panel('최근 경기',records.length?`<div class="bodypad">${records.map(g=>`<div class="fixture"><span class="sub">${currentDate(g.day).slice(5)}</span>${mark(team(g.opponent))}<span>VS ${name(team(g.opponent))} <small class="sub">· ${g.home?'홈':'원정'}</small></span><span class="result ${g.rs>g.ra?'win':'loss'}">${g.rs===g.ra?'T':g.rs>g.ra?'W':'L'} ${g.rs}–${g.ra}</span></div>`).join('')}</div>`:'<div class="empty">아직 진행된 경기가 없습니다.</div>',btn('경기 센터','nav:game','ghost sm'))}
  </div>`;
}
function playerClick(p){return `<button class="btn ghost sm" data-action="player:${p.id}" style="border:0;text-align:left;padding:3px 0">${esc(p.name)}</button>`;}
function resetRosterSelection(){rosterDfaId=null;rosterSelected=null;rosterDestination=null;farmState=newFarmState();message='';}
function changeRosterTeam(id){if(!browseTeam(id))return;rosterTeam=id;rosterAffiliate=null;rosterMode='roster';resetRosterSelection();}
function roster(){
 const t=browseTeam(rosterTeam),{players}=rosterPool(t);
 const groups=players.filter(p=>!roster40Only||t.roster.includes(p)||t.reserve.includes(p)).map(p=>rosterPosition(t,p));
 if(!groups.includes(rosterFilter))rosterFilter=kboRosterPositions.find(k=>groups.includes(k))||'C';
 const affiliate=affiliates(t).find(a=>a.id===rosterAffiliate);
 if(!affiliate){rosterAffiliate=null;rosterMode='roster';}
 farmState.affiliate=rosterAffiliate;farmState.tab=rosterMode;
 const minorContent=affiliate&&rosterMode!=='roster'?farmView(league,farmState,{team:t,integrated:true}):'';
 return leagueSwitch(rosterBrowse,'roster-league')+managementRoster({t,filter:rosterFilter,sort:rosterSort,selected:rosterSelected,mark,teamName,visual:displayTeam,affiliateId:rosterAffiliate,mode:rosterMode,userTeam:rosterLeague()===active()?active().userTeam:-1,season:league.season,destination:rosterDestination,minorContent,fortyOnly:roster40Only,dfaId:rosterDfaId});
}
function applyPicker(key,value){
 if(key==='rosterSort'&&view==='roster'&&['ovr','pot','league','age','pos','name'].includes(value)){rosterSort=value;return;}
 if(key==='rosterAffiliate'&&view==='roster'&&rosterMode!=='roster'&&affiliates(browseTeam(rosterTeam)).some(a=>a.id===Number(value))){rosterAffiliate=Number(value);resetRosterSelection();return;}
 if(key==='rosterDestination'&&view==='roster'&&!kbo()&&rosterBrowse==='MLB'&&rosterTeam===league.userTeam&&affiliates(user()).some(a=>a.id===Number(value))){rosterDestination=Number(value);return;}
 if(key==='farmDestination'&&view==='roster'&&!kbo()&&rosterBrowse==='MLB'&&rosterTeam===league.userTeam){farmState.destination=Number(value);return;}
 if(key.startsWith('market:')&&view==='market'){(kbo()?setKboMarketField:setMarketField)(marketState,key.slice(7),value);}
}
function lineup(){return dugoutLineup({t:user(),selected:lineupSelected,compare:lineupCompare,target:lineupTarget,focus:lineupFocus});}
function rotation(){return dugoutRotation({t:user(),selected:rotationSelected,compare:rotationCompare,target:rotationTarget,notice:swapNotice});}
function leagueSwitch(value,action){return '<nav class="mk-tabs bd-league-switch">'+['MLB','KBO'].map(x=>btn(x,action+':'+x,x===value?'primary':'' )).join('')+'</nav>';}
function leagueView(){return leagueSwitch(standingLeague,'standings-league')+(standingLeague==='KBO'?panel('KBO STANDINGS',table(['#','구단','G','W','L','T','PCT','GB'],standings(league.kbo).map((t,i,a)=>({mine:kbo()&&t.id===user().id,cells:[i+1,teamCell(t),t.games.length,t.W,t.L,t.T,pct(t),i?((a[0].W-t.W+t.L-a[0].L)/2).toFixed(1):'—']})))):divisionStandings({league,division:divisionIndex,selected:standingsSelected,mark,teamName,name:x=>displayTeam(x).name}));}
function changeDivision(index,direction=0){
 if(!Number.isInteger(index)||index<0||index>=divisions.length||index===divisionIndex)return;
 pendingMotion=direction||Math.sign(index-divisionIndex);divisionIndex=index;
 const list=standings(league).filter(t=>Math.floor(t.id/5)===index);
 standingsSelected=list.find(t=>t.id===league.userTeam)?.id??list[0]?.id;
}
function cycleDivision(step){if(standingLeague==='KBO'){standingLeague='MLB';render();return;}changeDivision(nextTabIndex(divisionIndex,divisions.length,step),step);render();}
function clearSwap(){lineupSelected=rotationSelected=lineupTarget=rotationTarget=null;swapNotice='';}
function pickLineup(id){
 const t=user(),p=player(t,id);if(!p||isPitcher(p))return;
 const starting=t.lineup.includes(id);
 lineupFocus=starting?'starter':'bench';
 lineupCompare={...lineupCompare,[starting?'left':'right']:id};
 if(lineupSelected===id){clearSwap();return;}
 if(lineupSelected===null){lineupSelected=id;lineupTarget=null;}
 else if(!starting&&!t.lineup.includes(lineupSelected)){lineupSelected=id;lineupTarget=null;}
 else lineupTarget=lineupTarget===id?null:id;
 swapNotice='';
}
function pickRotation(id){
 const t=user(),p=player(t,id);if(!p||!isPitcher(p))return;
 rotationCompare={...rotationCompare,[t.rotation.includes(id)?'left':'right']:id};
 if(rotationSelected===id){clearSwap();return;}
 if(rotationSelected===null){rotationSelected=id;rotationTarget=null;}
 else rotationTarget=rotationTarget===id?null:id;
 swapNotice='';
}
function confirmSwap(id,defense=false){
 const t=user(),lineup=view==='lineup',from=lineup?lineupSelected:rotationSelected,target=lineup?lineupTarget:rotationTarget;
 if(id!==target||from===null||target===null)return;
 const a=player(t,from),b=player(t,target);
 const ok=lineup?(defense?swapDefensivePositions(t,from,target):swapBatters(t,from,target)):swapPitchers(t,from,target);
 if(!ok)return;
 clearSwap();swapNotice=a.name+' ↔ '+b.name+(defense?' · 수비 위치 변경':' · 교체 완료');save();
}
function stats(){return leaders({league:statsGroup==='KBO'?league.kbo:league,filter:statsFilter,sort:statsSort,group:statsGroup,mark,abbr});}
function cycleStats(step){const cats=leaderCategories[statsFilter];const i=cats.findIndex(x=>x[0]===statsSort);statsSort=cats[nextTabIndex(Math.max(0,i),cats.length,step)][0];pendingMotion=step;render();}
function postseasonPage(){return postseasonView({root:league,group:postBrowse,mark,teamName,date:currentDate,busy,canOperate:managerCanOperate(league)});}
function scheduleView(){const past=league.market.phase!=='regular';return (past?'<div class="ps-controls">'+btn('정규시즌 일정','calendar-mode:regular',calendarPost?'':'primary')+btn('포스트시즌 일정','calendar-mode:post',calendarPost?'primary':'')+'</div>':'')+(past&&calendarPost?postseasonPage():calendarView({league:active(),t:user(),month:calendarMonth,mark,abbr}));}
function game(){
 const g=viewedPostGame?.g||active().lastGame,clubs=viewedPostGame?.clubs||active().teams;if(!g)return heading('GAME CENTER','경기 센터','가장 최근 우리 구단 경기')+panel('경기 결과','<div class="empty">경기를 진행하면 투구 기록과 박스스코어를 확인할 수 있습니다.</div>');
 return (g.postseason?'<div class="ps-banner"><div><small>'+esc(g.postseason.label)+' · GAME '+g.postseason.number+'</small><strong>시리즈 '+abbr(clubs[g.postseason.a])+' '+g.postseason.wins.join(' – ')+' '+abbr(clubs[g.postseason.b])+'</strong></div>'+btn('대진표','nav:postseason','ghost')+'</div>':'')+renderGameCenter({g,teams:[clubs[g.away],clubs[g.home]],side:gameTeam,tab:gameTab,mark,name,abbr,date:currentDate(g.day),playerLink:row=>row.id!==undefined&&ownerOf(row.id)?playerClick(row):esc(row.name)});
}
function settings(){
 return heading('MANAGER CAREER','게임 관리','로컬 저장 및 신규 커리어')+`<div class="grid">${panel('저장 데이터',`<div class="bodypad"><p>현재 커리어는 이 브라우저에 자동 저장됩니다.</p><p class="sub">${esc(saveStatus)} · 시드 ${league.seed} · 스키마 ${SCHEMA}</p><p class="sub">판타지 드래프트 ${careerOptions(league.options).fantasyDraft?'ON':'OFF'} · 무제한 예산 ${careerOptions(league.options).unlimitedBudget?'ON':'OFF'}</p><div class="toolbar">${btn('지금 저장','save','primary')}${btn('JSON 백업','export','ghost')}</div></div>`)}${panel('새 커리어',`<div class="bodypad"><p>새 구단과 옵션으로 별도의 커리어를 시작합니다. 현재 저장 데이터는 유지됩니다.</p>${btn('새 게임','reset','ghost')}</div>`)}${panel('게임 정보',`<div class="bodypad"><b>Baseball Dynasty 27 · v${VERSION}</b><p class="sub">${league.season} MANAGER CAREER</p>${btn('메뉴 효과음 '+(menuSoundEnabled()?'ON':'OFF'),'sound-toggle','ghost')}<a href="https://github.com/2510407/Baseball-Dynasty" target="_blank" rel="noopener">GitHub 저장소</a></div>`)}</div>`;
}
function playerModal(p){
 const t=ownerOf(p.id);if(p.quota)return playerProfile({p,team:t?displayTeam(t):{name:'Free Agent',abbr:'FA',color:'#839db4'},logo:t?mark(t):'',tab:modal?.tab||'attributes',role:t&&t.roster.includes(p)?assignment(t,p):p.pos,season:league.season});const a=t&&!t.roster.includes(p)?affiliateFor(t,p):null;if(t)p={...p,gameMorale:morale(p,t),contractMood:contractMood(p)};
 if(a&&modal?.minor)return playerProfile({p:{...p,stats:p.mstats||blankMinorStats(),career:p.minorCareer||[]},team:{name:a.name,city:'',abbr:a.abbr||'MiLB',color:displayTeam(t).color},logo:mark(t),tab:modal.tab||'attributes',role:p.pos,season:league.season});
 return playerProfile({p,team:t?displayTeam(t):{name:'Free Agent',abbr:'FA',city:'',color:'#839db4'},logo:t?mark(t):'',tab:modal?.tab||'attributes',role:t?assignment(t,p):p.pos,season:league.season,recordingSince:league.recordingSinceDay?currentDate(league.recordingSinceDay):''});
}
function overlay(){
 if(chooser?.type==='wheel')return teamWheel(chooser.trade?active().teams:rosterLeague().teams,chooser.trade?marketState.trade.other:rosterTeam,displayTeam,mark,teamName,chooser.trade?active().userTeam:null);
 if(chooser?.type==='picker')return pickerDialog(chooser.data);
 if(typeof modal==='object'&&modal?.player){return playerModal(modal.player);}
 return '';
}
const plannedLabels={'GM GOALS':'구단 운영 목표','BUDGET':'예산 관리','MORALE':'선수단 사기','TRAINING':'선수 육성','UNLOCKABLES':'업적 및 보상','FREE AGENTS':'자유계약 선수','TRADES':'선수 트레이드','DRAFT':'신인 드래프트','CONTRACTS':'선수 계약'};
function refreshTradePreview(){
 const holder=document.createElement('template');
 holder.innerHTML=market();
 if(!holder.content?.querySelectorAll||!root.querySelector)return;
 for(const sel of ['.mk-trade-feedback','[data-trade-extra-summary="give"]','[data-trade-extra-summary="get"]']){
  const target=root.querySelector(sel),fresh=holder.content.querySelector(sel);
  if(target&&fresh)target.innerHTML=fresh.innerHTML;
 }
}
function market(){if(!kbo())return marketView(league,marketState,teamName);if(marketState.tab==='fa')refreshKboMLBMarket(league);return kboMarketView(league,marketState,()=>kbUI.sharedPanel('offers'));}
function planned(){
 const title=plannedLabels[plannedView]||plannedView;
 return heading(esc(plannedView),esc(title),'')+panel(esc(title),plannedView==='BUDGET'?`<div class="bodypad"><p><b>무제한 예산 · ${careerOptions(league.options).unlimitedBudget?'ON':'OFF'}</b></p></div>`:'<div class="empty">현재 이용할 수 없습니다.</div>');
}
function matchupSide(t,location){
 const d=displayTeam(t),starter=player(t,t.rotation[t.rotationIndex%t.rotation.length]);
 const photo=starter&&starter.photoSource!=='unavailable'&&(starter.photo||headshot(starter.mlbId)),fallback=starter?.photoFallback||headshotFallback(starter?.mlbId);
 return `<div class="bd-match-side" data-location="${location.toLowerCase()}" style="--match-color:${esc(d.color)}"><div class="bd-match-identity"><div class="bd-match-team-info"><span class="bd-match-location">${location}</span>${mark(t)}<strong>${name(t)}</strong><span class="bd-match-record">${t.W}W · ${t.L}L${t.T?' · '+t.T+'T':''}</span></div><span class="bd-match-photo-frame bd-starter-portrait"${portraitAttrs(starter,'bd-match-photo bd-starting-pitcher')}>${photo?visualImage(photo,starter.name,'bd-match-photo bd-starting-pitcher',fallback!==photo?fallback:''):''}<span class="bd-starter-initials" aria-hidden="true">${esc(starter?.name?.split(/\s+/).map(x=>x[0]).slice(0,2).join('')||'')}</span></span></div><div class="bd-match-starter"><span>예정 선발</span><b>${esc(starter?.name||'—')}</b><small>${starter?starter.hand+'HP · '+starter.ovr+' OVR · '+(starter.stats.IPouts?era(starter).toFixed(2)+' ERA':'— ERA'):''}</small></div></div>`;
}
function matchupHero(next,preview=false){
 if(!next&&postActive()){const p=activePost(),id=user().id,eliminated=p?.series.some(s=>s.winner!=null&&(s.a===id||s.b===id)&&s.winner!==id),status=p?.champion===id?'우승':!p?.seeds?.[id]?'포스트시즌 진출 실패':eliminated?'포스트시즌 탈락':'다음 라운드 대기';return '<section class="bd-match-hero bd-match-complete"><div class="bd-match-top"><h2>POSTSEASON</h2></div><div class="bd-match-finished"><strong>'+status+'</strong><span>두 리그 포스트시즌 진행 중</span>'+btn('1일 진행','sim:1','primary',busy)+btn('대진표','nav:postseason','ghost')+'</div></section>';}
 if(!next)return `<section class="bd-match-hero bd-match-complete"><div class="bd-match-top"><h2>SEASON COMPLETE</h2></div><div class="bd-match-finished"><strong>${user().W}W – ${user().L}L</strong><span>정규 시즌 종료</span>${btn('최종 순위','nav:league','ghost')}${league.day<league.schedule.length?btn('전체 리그 시즌 완료','sim:all','primary'):(league.market.phase==='regular'?btn('포스트시즌 개막','post:start','primary'):btn('포스트시즌 결과','nav:postseason','ghost')+btn('오프시즌 관리','market:offseason','primary'))}</div></section>`;
 return `<section class="bd-match-hero" aria-label="다음 경기"><div class="bd-match-top"><div><h2>${preview?'GAME PREVIEW':'PLAY NEXT GAME'}</h2><span>${currentDate(next.day)} · ${next.label?esc(next.label)+' · GAME '+next.number+' · '+abbr(team(next.a))+' '+next.wins[0]+'–'+next.wins[1]+' '+abbr(team(next.b)):'정규 시즌'}</span></div></div><div class="bd-match-stage">${matchupSide(next.away,'AWAY')}<div class="bd-match-divider"><span class="bd-match-vs">VS</span></div>${matchupSide(next.home,'HOME')}</div><div class="bd-match-bottom">${preview?btn('QUICK MANAGE · 감독 진행','quick-start','primary',busy)+btn('전체 시뮬레이션 · 스킵','play-next','ghost',busy):btn('다음 경기 열기  ›','nav:pregame','primary',busy)+btn('1일 진행','sim:1','ghost',busy)}</div></section>`;
}
function pregame(){
 const next=nextFixture();
 return matchupHero(next,true);
}
const views={quick:()=>renderQuickManage(quickSession?.state||quickSession?.finalState,[team(quickSession?.meta.away),team(quickSession?.meta.home)],{mark,abbr,name,auto:quickAuto,panel:quickPanel,series:nextFixture()?.label,date:currentDate(displayDay()),saveStatus,motion:quickMotion}),manager:()=>managerView(league,managerTab,mark,teamName),dashboard,roster,lineup,rotation,league:leagueView,stats,schedule:scheduleView,postseason:postseasonPage,game,settings,planned,pregame,market,development:()=>kbo()?kbUI.sharedPanel('development'):developmentView(league,lifeScope,lifeSort),injury:()=>kbo()?panel('INJURED LIST','<div class="empty">KBO 부상자 시스템은 준비 중입니다.</div>'):injuryView(league),legacy:()=>kbo()?kbUI.sharedPanel('history'):legacyView(league,dyState),operations:()=>kbo()?kbUI.sharedPanel('futures'):operationsView(league,dyState),world:()=>worldView(league,dyState)};
const viewNames={quick:'QUICK MANAGE',manager:'MANAGER CAREER',dashboard:'CLUBHOUSE',roster:'ROSTER',lineup:'LINEUPS',rotation:'PITCHING ROTATION',league:'STANDINGS',stats:'PLAYER STATS',schedule:'CALENDAR',postseason:'POSTSEASON',game:'GAME CENTER',settings:'GAME SETTINGS',pregame:'PLAY NEXT GAME',market:'FRONT OFFICE',development:'DEVELOPMENT',injury:'INJURED LIST',legacy:'LEAGUE ARCHIVE',operations:'CLUB OPERATIONS',world:'WORLD LEAGUES'};
function goView(id,plannedName=''){
 chooser=null;if(id==='farm')id='roster';
 if(view!==id&&id==='roster'){rosterBrowse=kbo()?'KBO':'MLB';rosterTeam=active().userTeam;roster40Only=false;rosterMode='roster';rosterAffiliate=null;resetRosterSelection();}
 if(view!==id&&id==='lineup')lineupFocus='starter';
 if(view!==id||plannedView!==plannedName) viewHistory.push({view,plannedView});
 if(view!==id){clearSwap();if(id==='schedule'){calendarMonth=currentMonth(league.day);calendarPost=true;postBrowse=kbo()?'KBO':'MLB';}if(id==='game')viewedPostGame=null;}view=id;plannedView=plannedName;message='';modal=null;
}
function backView(){
 chooser=null;if(view==='market'&&marketState.tab==='trades'&&marketState.tradeExtra){marketState.tradeExtra=null;return;}if(kbo()&&view==='market'&&kbUI.closeOffer())return;if(view==='market'&&marketState.tab==='contracts'&&marketState.kboNegotiating){marketState.kboNegotiating=false;marketState.result='';return;}
 if(view==='market'&&marketState.tab==='fa'&&marketState.faId!==null){marketState.faId=null;marketState.result='';return;}if(view==='roster'&&rosterMode!=='roster'){rosterMode='roster';rosterAffiliate=null;resetRosterSelection();return;}clearSwap();const previous=viewHistory.pop();view=previous?.view||'hub';plannedView=previous?.plannedView||'';message='';modal=null;
}

const hubTabs=[['home','HOME'],['career','CAREER'],['manage','MANAGE'],['acquisitions','ACQUISITIONS'],['league','LEAGUE'],['options','OPTIONS']];
function changeHubTab(id,direction=0){const current=hubTabs.findIndex(t=>t[0]===hubTab),next=hubTabs.findIndex(t=>t[0]===id);if(next<0||next===current)return false;pendingMotion=direction||Math.sign(next-current);hubTab=id;hubSelected=null;view='hub';message='';return true;}
function cycleHubTab(step){if(view!=='hub'||busy||modal||isOrientationBlocked())return;const current=hubTabs.findIndex(t=>t[0]===hubTab);if(changeHubTab(hubTabs[nextTabIndex(current,hubTabs.length,step)][0],step))render();}
const hubPages={
 career:[['MANAGER PROFILE','감독 계약 · 명성 · 평가','manager-open:profile','simple'],['JOB MARKET','MLB · KBO 감독 시장','manager-open:jobs','club'],['CAREER HISTORY','감독 통산 기록 · 커리어 연대표','manager-open:history','stats'],['MANAGER RANKINGS','감독 순위 · 올해의 감독상 · 명예의 전당','manager-open:rank','simple']],
 home:[['PLAY NEXT GAME','다음 경기','nav:pregame','club'],['CALENDAR','시즌 일정','nav:schedule','calendar'],['CLUBHOUSE','클럽 하우스','nav:dashboard','club'],['GAME CENTER','최근 경기 결과','nav:game','field']],
 manage:[['ROSTER','MLB · 산하 전 구단 선수단','nav:roster','club'],['LINEUPS','선발 타순 · 벤치','nav:lineup','field'],['PITCHING ROTATION','5인 선발 · 불펜','nav:rotation','pitch'],['BUDGET','예산 · 연봉 관리','market:contracts','simple'],['INJURED LIST','부상자 · 재활 관리','nav:injury','simple'],['DEVELOPMENT','선수 성장 · 노쇠화','nav:development','stats'],['CLUB OPERATIONS','코치 · 훈련 · 스카우팅','nav:operations','simple']],
 acquisitions:[['FREE AGENTS','자유계약 선수','market:fa','club'],['TRADES','선수 트레이드','market:trades','field'],['DRAFT','신인 지명','market:draft','pitch'],['CONTRACTS','선수 계약 · 연봉','market:contracts','simple'],['WAIVERS','웨이버 · DFA','market:waivers','simple'],['OFFERS','제안 및 답변','market:offers','simple'],['TRANSACTIONS','선수 거래 내역','market:log','stats']],
 league:[['STANDINGS','30구단 리그 순위','nav:league','stats'],['PLAYER STATS','타자 · 투수 리더보드','nav:stats','club'],['LEAGUE ARCHIVE','시상 · 올스타 · 리그 역사','nav:legacy','field'],['WORLD LEAGUES','KBO · NPB','nav:world','calendar'],['POSTSEASON','MLB · KBO 대진표','nav:postseason','stats']],
 options:[['SAVE GAME','현재 커리어 저장','save','simple'],['GAME SETTINGS','새 커리어 · 저장 관리','nav:settings','stats'],['EXPORT SAVE','JSON 백업','export','simple'],['MAIN MENU','메인 메뉴로 돌아가기','mainmenu','field']]
};
function hubCard([title,desc,action,art],i){
 const planned=action.startsWith('planned:');if(kbo()){if(action==='nav:roster')desc='KBO · 퓨처스 선수단';if(action==='nav:operations')desc='퓨처스 리그 운영';if(action==='market:waivers'){title='RELEASE';desc='선수 방출';}if(action==='market:offers')desc='계약 · 트레이드 · 해외 포스팅';if(action==='nav:injury')desc='부상자 관리 (준비 중)';}if(!kbo()&&action==='nav:injury')desc=allPlayers(user()).filter(p=>p.injury?.mlbIL).length+'명 MLB IL · 재활 관리';if(!kbo()&&action==='market:offers'){const os=clubOffers(league),n=os.filter(o=>o.status==='pending').length,done=os.filter(o=>o.status!=='pending').length;desc=n+'건 대기 · '+done+'건 답변';}
 const selected=(hubSelected??hubPages[hubTab][0][2])===action;
 const crop=({club:[43,254,435,305],field:[499,260,302,145],pitch:[499,478,302,155],calendar:[820,260,304,145],stats:[820,478,304,155]})[art];
 const d=displayTeam(user());
 const photo=d.portrait&&['club','pitch'].includes(art)?`<span class="bd-mode-photoframe bd-patch-card">${portraitMarkup(d,'bd-patch-card-player')}</span>`:crop?(()=>{const [x,y,w,h]=crop;return `<span class="bd-mode-photoframe" aria-hidden="true"><span class="bd-mode-photocrop" style="--ratio:${w}/${h};--iw:${1536/w*100}%;--ix:${-x/w*100}%;--iy:${-y/h*100}%"><img src="./assets/home.webp" alt="" draggable="false"></span></span>`;})():'';
 return `<button type="button" class="bd-hub-card bd-hub-card-${art} ${i===0?'bd-hub-feature':''} ${selected?'is-selected':''}" data-hub-card="${action}" aria-pressed="${selected}" data-action="${action}" ${busy?'disabled':''}>${photo}<span class="bd-hub-card-content"><h2>${title}</h2><span>${esc(desc)}</span>${planned?'<small>잠김</small>':''}</span><span class="bd-hub-arrow" aria-hidden="true">›</span></button>`;
}
function hubHome(next){
 const t=user(),date=currentDate(postActive()?displayDay():Math.min(league.day,league.schedule.length-1)),[year,month,day]=date.split('-');
 const total=kbo()?144:162,games=t.W+t.L+(t.T||0),done=league.day>=league.schedule.length,rank=standings(active()).filter(x=>x.league===t.league&&x.division===t.division).findIndex(x=>x.id===t.id)+1;
 return `<div class="bd-home-match-layout">${matchupHero(next)}
 <div class="bd-home-match-side">
 <button class="bd-home-calendar" data-action="nav:schedule"><div><strong>CALENDAR</strong><span>경기 일정  ›</span></div><div class="bd-calendar-date"><small>${year}. ${month}</small><b>${day}</b><span>${new Date(date+'T00:00:00Z').toLocaleDateString('en-US',{weekday:'long',timeZone:'UTC'})}</span></div></button>
 ${postActive()?'<section class="bd-home-season"><div class="bd-season-head"><h2>POSTSEASON</h2></div><div class="bd-season-data"><strong>'+esc(next?.label||'PLAYOFFS')+'</strong><span>'+esc(next?'GAME '+next.number+' · '+abbr(team(next.a))+' '+next.wins[0]+'–'+next.wins[1]+' '+abbr(team(next.b)):'리그 진행 중')+'</span></div><div class="bd-season-controls">'+btn('대진표','nav:postseason','primary')+btn('1일 진행','sim:1','ghost',busy)+'</div></section>':`<section class="bd-home-season"><div class="bd-season-head"><h2>${done?'SEASON COMPLETE':'REGULAR SEASON'}</h2><b>${games}/${total}</b></div><div class="bd-season-data"><strong>${t.W}–${t.L}</strong><span>지구 ${rank}위 · 승률 ${pct(t)}</span></div><div class="progress"><span style="width:${games/total*100}%"></span></div><div class="bd-season-controls">${btn('7일 진행','sim:7','',busy||done)}${btn('시즌 완료','sim:all','ghost',busy||done)}</div></section>`}
 </div></div>
 <div class="bd-home-links"><button data-action="nav:dashboard"><strong>CLUBHOUSE</strong><span>구단 현황</span><b>›</b></button><button data-action="nav:game"><strong>GAME CENTER</strong><span>${active().lastGame?'최근 경기 결과':'경기 결과 및 기록'}</span><b>›</b></button><button data-action="nav:league"><strong>STANDINGS</strong><span>리그 순위</span><b>›</b></button></div>`;
}
function hub(){
 const t=user(),next=nextFixture(),done=league.day>=league.schedule.length,proposals=kbo()?kboClubOffers(league.kbo):clubOffers(league),waiting=proposals.filter(o=>o.status==='pending').length;
 return `<section class="bd-franchise-hub" data-page="${hubTab}">
 <header class="bd-hub-header"><button class="bd-hub-brand" data-action="mainmenu" aria-label="메인 메뉴">BASEBALL<br>DYNASTY <em>27</em></button><nav class="bd-hub-tabs" aria-label="감독 커리어 메뉴">${hubTabs.map(([id,title])=>`<button type="button" data-action="section:${id}" aria-pressed="${hubTab===id}" class="${hubTab===id?'active':''}">${title}</button>`).join('')}</nav><div class="bd-hub-club">${mark(t)}<span><b>${name(t)}</b><small>${t.W}W · ${t.L}L${t.T?' · '+t.T+'T':''}</small></span></div></header>
 <main class="bd-hub-body"><div class="bd-hub-heading"><div><p>${league.season} MANAGER CAREER</p><h1>${hubTabs.find(x=>x[0]===hubTab)[1]}</h1></div><button class="mk-button bd-hub-offer-btn" data-action="manager-open:profile">${esc(league.managerCareer.profile.name)} · ${esc(managerRank(league.managerCareer))} · 명성 ${league.managerCareer.reputation}</button>${proposals.length?`<button class="mk-button bd-hub-offer-btn" data-action="market:offers">제안함 · ${waiting} 대기 / ${proposals.length-waiting} 완료</button>`:''}<div class="bd-hub-date">${postActive()?currentDate(displayDay())+' · POSTSEASON':done?'REGULAR SEASON COMPLETE':currentDate(league.day)}<span>${esc(saveStatus)}</span></div></div>
 ${hubTab==='home'?hubHome(next):`<div class="bd-hub-grid${hubPages[hubTab].length>4?' dy-hub-grid':''}">${hubPages[hubTab].map(hubCard).join('')}</div>`}
 ${message?`<p class="bd-hub-message" role="status">${esc(message)}</p>`:''}</main>
 <footer class="bd-hub-footer"><button data-action="mainmenu" ${busy?'disabled':''}>‹ 메인 메뉴</button><span class="bd-hub-context">${esc(teamName(t))} · ${t.league} ${t.division}</span><span class="bd-swipe-hint">‹ 스와이프 ›</span><span>${'MLB + KBO · SHARED WORLD'}</span></footer></section>`;
}
function render(){
 if(!managerCanOperate(league)&&!['manager','settings','league','stats','legacy','world','postseason','schedule','game'].includes(view)){view='manager';managerTab='jobs';}
 const t=user(),done=league.day>=league.schedule.length;
 const oldContent=root.querySelector?.('.bd-detail-content');
 const previousLineupFocus=root.querySelector?.('.sc-lineup')?.dataset?.focus;
 const previousQuickInnings=root.querySelector?.('.qm-score-table')?.dataset?.innings;
 const renderKey=view+':'+(view==='manager'?managerTab:view==='hub'?hubTab:view==='planned'?plannedView:view==='market'?marketState.tab+':'+(marketState.tab==='fa'?marketState.faId:''):view==='league'?divisionIndex:view==='stats'?statsFilter+statsSort+statsGroup:view==='schedule'?calendarMonth:view==='legacy'?dyState.tab+':'+(dyState.year??league.season):view==='operations'?dyState.ops:view==='world'?dyState.world+':'+(dyState.worldTab||'standings')+':'+(dyState.worldGroup||''):view==='roster'?rosterBrowse+':'+rosterTeam+':'+rosterAffiliate+':'+rosterFilter+':'+rosterMode+':'+roster40Only:'');
 const transition=renderKey!==lastRenderKey;
 const paneScroll=transition?new Map():new Map(Array.from(root.querySelectorAll?.('[data-scroll-key]')||[],el=>[el.dataset.scrollKey,{top:el.scrollTop,left:el.scrollLeft}]));
 const focusAction=!transition&&document.activeElement?.closest?.('.bd-management')?document.activeElement.dataset.action:null;
 const scroll=oldContent&&oldContent.dataset.view===view?oldContent.scrollTop:0;
 document.documentElement?.classList.toggle('bd-locked',!root.hidden);
 if(view==='hub'){root.innerHTML=hub()+overlay();if(transition)animatePanel(root.querySelector?.('.bd-hub-body'),pendingMotion);lastRenderKey=renderKey;pendingMotion=0;return;}
 const page=view==='market'?(marketState.tab==='fa'&&marketState.faId!==null?'CONTRACT NEGOTIATION':kbo()&&marketState.tab==='waivers'?'RELEASE':marketLabels[marketState.tab]):view==='planned'?plannedView:viewNames[view];
 root.innerHTML=`<section class="bd-detail" data-view="${esc(view)}">
 <header class="bd-detail-top">${['lineup','rotation'].includes(view)?`<div class="bd-detail-left"><button class="bd-detail-back" data-action="back" ${busy?'disabled':''}>‹ 뒤로</button><button type="button" class="bd-detail-back sc-header-cancel" data-action="swap-cancel" aria-hidden="${(view==='lineup'?lineupSelected:rotationSelected)===null}" ${(view==='lineup'?lineupSelected:rotationSelected)===null?'disabled tabindex="-1"':''}>취소</button></div>`:`<button class="bd-detail-back" data-action="back" ${busy?'disabled':''}>${view==='quick'?'저장하고 나가기':'‹ 뒤로'}</button>`}<div class="bd-detail-section">${esc(page)}</div><div class="bd-detail-club">${mark(t)}<div><b>${abbr(t)}</b><small>${t.W}W · ${t.L}L${t.T?' · '+t.T+'T':''}</small></div></div></header>
 <main class="bd-detail-content" data-view="${esc(view)}"><div class="content">${message?`<div class="message" role="status">${esc(message)}</div>`:''}${views[view]()}</div></main>
 <footer class="bd-detail-footer"><span>${postActive()?currentDate(displayDay())+' · 포스트시즌':done?'정규 시즌 종료':currentDate(league.day)}</span><span class="sc-footer-notice" role="status">${esc(['lineup','rotation'].includes(view)&&swapNotice?swapNotice:saveStatus)}</span><span>ESC · 뒤로</span></footer>
 </section>${overlay()}`;
 if(view==='quick')quickMotion=null;
 const newContent=root.querySelector?.('.bd-detail-content');if(newContent)newContent.scrollTop=scroll;
 for(const el of root.querySelectorAll?.('[data-scroll-key]')||[])if(paneScroll.has(el.dataset.scrollKey)){const pos=paneScroll.get(el.dataset.scrollKey);el.scrollTop=pos.top;el.scrollLeft=pos.left;}
 if(view==='quick'&&quickSession?.state?.inning>9){const scoreTable=root.querySelector?.('.qm-score-table');if(scoreTable&&previousQuickInnings!==scoreTable.dataset.innings)scoreTable.scrollLeft=scoreTable.scrollWidth;}
 if(focusAction&&!modal)Array.from(root.querySelectorAll?.('.bd-management button')||[]).find(el=>el.dataset.action===focusAction&&!el.disabled)?.focus({preventScroll:true});
 if(transition)animatePanel(newContent,pendingMotion);else if(view==='lineup')animateLineupFocus(root,previousLineupFocus);if(chooser)root.querySelector?.(chooser.type==='wheel'?'.bd-wheel-sector.active':'.bd-picker-options button.active')?.focus({preventScroll:true});lastRenderKey=renderKey;pendingMotion=0;
}
async function runSim(n,showResult=false){
 if(busy||quickSession||!managerCanOperate(league)||!['regular','playoffs'].includes(league.market.phase))return;if(view==='market')marketState.result='';const startDay=displayDay(),inPost=postActive();viewedPostGame=null;busy=true;message='경기 시뮬레이션 중…';render();
 try{
  await new Promise(r=>setTimeout(r,0));
  if(inPost){let remaining=n==='all'?999:Number(n);while(remaining-->0&&postActive()){advancePostseason(league,1,true);if(remaining%5===0)await new Promise(r=>setTimeout(r,0));}if(save())message=postActive()?'':'MLB · KBO 포스트시즌 종료 · 감독 평가 및 오프시즌 준비';}
  else{let remaining=n==='all'?league.schedule.length-league.day:Number(n);
  while(remaining>0){let step=Math.min(remaining,7);for(let i=0;i<step;i++)if(!advanceDay(league)){remaining=0;break;}else marketTick(league);remaining-=step;if(remaining>0)await new Promise(r=>setTimeout(r,0));}
  if(save())message=league.day>=league.schedule.length&&!showResult?'정규 시즌 종료 · 포스트시즌을 진행하세요.':'';}
 }catch(e){console.error(e);message='시뮬레이션 오류: '+e.message;}
 if(showResult&&active().lastGame&&active().lastGame.day>=startDay){goView('game');if(viewHistory.at(-1)?.view==='pregame')viewHistory.pop();gameTab='box';gameTeam=active().lastGame.home===active().userTeam?1:0;}
 busy=false;render();
}
function stopQuickAuto(){quickAuto=false;if(quickTimer!==null){clearTimeout(quickTimer);quickTimer=null;}}
function commitQuick(){
 stopQuickAuto();clearTimeout(quickFinishTimer);quickFinishTimer=null;quickMotion=null;league=quickSession.work;quickSession=null;quickPanel='field';quickPending=0;bindKboCareerUI();
 viewedPostGame=null;view='game';plannedView='';if(viewHistory.at(-1)?.view==='pregame')viewHistory.pop();gameTab='box';gameTeam=active().lastGame?.home===active().userTeam?1:0;
 busy=false;message='';save();render();
}
async function runQuick(){
 if(busy||quickSession||!managerCanOperate(league))return;
 const next=nextFixture();if(!next)return;
 busy=true;message='퀵 매니지 준비 중…';render();
 try{
  await new Promise(r=>setTimeout(r,0));
  while(displayDay()<next.day){if(postActive()){if(!advancePostseason(league,1,true))throw Error('일정을 진행할 수 없습니다.');}else{if(!advanceDay(league))throw Error('일정을 진행할 수 없습니다.');marketTick(league);}}
  quickSession=startQuickManage(league);quickPanel='field';quickPending=0;quickMotion=null;goView('quick');save();
 }catch(e){console.error(e);message='퀵 매니지 시작 오류: '+e.message;if(!quickSession)save();}
 busy=false;render();
}
function persistQuick(){quickPending=0;return save();}
function quickStep(command,{batch=false}={}){
 if(!quickSession)return false;
 if(!quickSession.step(command))return false;
 quickPending++;
 const frame=quickSession.state||quickSession.finalState;
 quickMotion=!batch&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?planRunnerMotion(frame?.runnerEvents,frame):null;
 if(quickSession.done){
  if(quickMotion?.duration){const duration=quickMotion.duration;stopQuickAuto();quickPanel='field';persistQuick();render();quickFinishTimer=setTimeout(()=>{if(quickSession?.done)commitQuick();},duration+180);}
  else commitQuick();
  return true;
 }
 if(!batch&&(!quickAuto||quickPending>=6))persistQuick();
 return true;
}
function quickLoop(){
 if(!quickAuto||!quickSession||view!=='quick')return;
 try{if(!quickStep({type:'auto'})){stopQuickAuto();persistQuick();render();return;}if(quickSession&&!quickSession.done){const delay=Math.max(650,(quickMotion?.duration||0)+110);render();quickTimer=setTimeout(quickLoop,delay);}}
 catch(e){stopQuickAuto();console.error(e);message='경기 진행 오류: '+e.message;render();}
}
function quickExit(){
 if(quickSession?.done){commitQuick();return;}
 stopQuickAuto();
 if(persistQuick()){quickSession=null;window.dispatchEvent(new Event('bd27:menu'));}
 else render();
}
function quickAction(action,arg,extra){
 if(!quickSession||quickSession.done)return;
 if(action==='exit')return quickExit();
 if(action==='auto'){
  if(quickAuto){stopQuickAuto();persistQuick();render();}
  else{quickAuto=true;quickPanel='field';render();quickTimer=setTimeout(quickLoop,300);}
  return;
 }
 stopQuickAuto();message='';
 try{
  if(action==='panel'){if(!['field','intervene','pitcher','pinch','runner','lineup','log','advance'].includes(arg))return;quickPanel=quickPanel===arg?'field':arg;persistQuick();}
  else if(action==='inning'||action==='finish'){
   const inning=quickSession.state.inning;
   let steps=0;while(quickSession&&(action==='finish'||quickSession.state.inning===inning)&&steps++<3000){if(!quickStep({type:'auto'},{batch:true}))break;}
   if(quickSession)persistQuick();quickPanel='field';
  }else{
   const command={type:action};
   if(action==='pitcher'||action==='pinch')command.id=Number(arg);
   if(action==='runner'){command.base=Number(arg);command.id=Number(extra);}
   if(quickStep(command))quickPanel='field';else message='현재 상황에서는 선택할 수 없습니다.';
  }
 }catch(e){console.error(e);message='경기 진행 오류: '+e.message;}
 if(quickSession&&!quickSession.done)render();
}
bindVisualImages(root);bindPlayerPortraits(root);
function cycleDynasty(step){const key=view==='legacy'?'tab':view==='operations'?'ops':'worldTab',choices=view==='legacy'?['news','allstar','awards','history','career','retired','hall']:view==='operations'?['staff','training','scouting','trade']:['standings','calendar','history','posting'],current=Math.max(0,choices.indexOf(dyState[key]));dyState[key]=choices[nextTabIndex(current,choices.length,step)];pendingMotion=step;render();}
const swipe=bindTabSwipe(root,{enabled:()=>['hub','league','stats','legacy','operations','world'].includes(view)&&!root.hidden&&!busy&&!modal&&!chooser&&!isOrientationBlocked(),panel:()=>root.querySelector?.(view==='league'?'.sc-standings':view==='stats'?'.bd-leaders':['legacy','operations','world'].includes(view)?'.dy-screen':'.bd-hub-body'),onSwipe:step=>view==='league'?cycleDivision(step):view==='stats'?cycleStats(step):['legacy','operations','world'].includes(view)?cycleDynasty(step):cycleHubTab(step)});
const tradeView=()=>view==='market'&&marketState.tab==='trades';
const openTeamWheel=()=>{if((view==='roster'||tradeView())&&!modal&&!busy&&!chooser){chooser={type:'wheel',trade:tradeView()};render();}};
const teamHold=root.nodeType===1?bindTeamHold(root,{enabled:()=>(view==='roster'||tradeView())&&!root.hidden&&!busy&&!modal&&!chooser&&!isOrientationBlocked(),open:openTeamWheel}):null;
root.addEventListener('click',e=>{
 if(teamHold?.consumeClick(e)||swipe.consumeClick(e)||isOrientationBlocked())return;
 const el=e.target.closest('[data-action]');if(!el||el.disabled)return;
 const [a,b,c,d]=el.dataset.action.split(':');
 if(busy)return;playMenuSound();
 if(view==='quick'){if(a==='qm')quickAction(b,c,d);else if(a==='back')quickExit();return;}
 if(chooser&&!['picker-close','picker-value','wheel-close','roster-team'].includes(a))return;
 if(a==='picker-open'&&!modal){try{const data=JSON.parse(el.dataset.picker);if(Array.isArray(data.options)&&data.options.length){chooser={type:'picker',data};render();}}catch{}return;}
 if(a==='picker-close'||a==='wheel-close'){
  if((el.classList?.contains('bd-picker-shade')&&e.target.closest('.bd-picker-dialog'))||(el.classList?.contains('bd-wheel-shade')&&e.target.closest('.bd-wheel-dialog')))return;
  chooser=null;render();return;
 }
 if(a==='picker-value'&&chooser?.type==='picker'){const {key,options}=chooser.data,value=options[Number(b)]?.[0];chooser=null;if(value!==undefined)applyPicker(key,value);render();return;}
 if(view==='hub'&&!modal&&hubPages[hubTab]?.some(card=>card[2]===el.dataset.action))hubSelected=el.dataset.action;
 if(a==='manager-open'){managerTab=['profile','jobs','history','rank'].includes(b)?b:'profile';goView('manager');render();return;}
 if(a==='manager'&&view==='manager'){
  if(b==='tab'){managerTab=c;message='';render();return;}
  let result=null;try{
   if(b==='profile-save'){result=updateManagerProfile(league,{name:root.querySelector?.('#mc-name')?.value,nationality:root.querySelector?.('#mc-country')?.value})?{ok:true,reason:'감독 프로필 저장'}:{ok:false,reason:'변경할 수 없습니다.'};}
   else if(b==='finish'){result=startPostseason(league);if(result.ok){postBrowse=kbo()?'KBO':'MLB';goView('postseason');}}
   else if(b==='offseason')result=enterOffseason(league);
   else if(b==='next'){if(globalThis.confirm?.((league.season+1)+' 시즌을 시작할까요? 남은 선수단 관리는 자동 진행됩니다.')){result=nextSeason(league);if(result.ok){view='hub';hubTab='home';viewHistory=[];calendarMonth=currentMonth(0);}}}
   else if(b==='search')result=searchManagerJobs(league);
   else if(b==='resign'&&globalThis.confirm?.('현재 구단 감독직을 사임할까요? 새 감독 계약이 필요합니다.'))result=resignManager(league);
   else if(b==='retire'&&globalThis.confirm?.('감독 커리어를 은퇴 상태로 종료할까요? 이 세이브의 기록은 보관됩니다.'))result=retireManager(league);
   else if(b==='accept'&&globalThis.confirm?.('이 감독 계약을 체결할까요? 다른 구단 제안은 종료됩니다.')){result=acceptManagerOffer(league,Number(c));if(result.ok){bindKboCareerUI();marketState=newMarketState();farmState=newFarmState();clearSwap();rosterBrowse=standingLeague=kbo()?'KBO':'MLB';rosterTeam=active().userTeam;statsGroup=kbo()?'KBO':'MLB';divisionIndex=kbo()?0:Math.floor(league.userTeam/5);standingsSelected=active().userTeam;rosterAffiliate=rosterDestination=null;rosterMode='roster';chooser=null;modal=null;resetRosterSelection();hubSelected=null;viewHistory=[];managerTab='profile';root.style?.setProperty('--club',displayTeam(user()).color);}}
   if(result){message=result.reason;if(result.ok)save();}
  }catch(err){message=err.message;}
  render();return;
 }
 if(!managerCanOperate(league)&&!(['mainmenu','save','export','reset','sound-toggle','back','hub'].includes(a)||a==='nav'&&['manager','settings','league','stats','legacy','world','postseason','schedule','game'].includes(b)||['standings-league','division','division-set','division-team','standings-team','stats','stats-metric','stats-group','stats-prev','stats-next','dy-tab','dy-year','dy-world','dy-world-tab','dy-world-group','dy-round','player','profile-tab','close','post-league','post-game','game','game-team','calendar-mode','cal-month'].includes(a))){view='manager';managerTab='jobs';message='현재 구단 운영 권한이 없습니다.';render();return;}
 if(a==='market'&&b==='offseason'){managerTab='profile';goView('manager');render();return;}
 if(a==='kb'&&kbo()){if(postActive()&&['sign','posting','posting-accept','release','trade','draft-open','draft-pick','draft-auto','next'].includes(b)){message='두 리그의 포스트시즌 종료 후 선수 시장을 이용할 수 있습니다.';render();return;}kbUI.action([b,c,d].filter(x=>x!==undefined).join(':'),render,()=>{},root);return;}
 if(a==='post'&&b==='start'){const r=startPostseason(league);if(r.ok){postBrowse=kbo()?'KBO':'MLB';goView('postseason');save();}message=r.reason;render();return;}
 if(a==='calendar-mode'){calendarPost=b==='post';render();return;}
 if(a==='post-league'){postBrowse=b==='KBO'?'KBO':'MLB';render();return;}
 if(a==='post-game'){const l=b==='KBO'?league.kbo:league,p=b==='KBO'?l.postseason:l.market.postseason,g=p?.results?.[Number(c)];if(g){goView('game');viewedPostGame={g,clubs:l.teams};gameTab='box';gameTeam=g.home===l.userTeam?1:0;render();}return;}
 if(a==='sim'){runSim(b);return;}
 if(a==='quick-start'){runQuick();return;}
 if(a==='play-next'){const next=nextFixture();if(next)runSim(next.day-displayDay()+1,true);return;}
 if(a==='mainmenu'){if(save())window.dispatchEvent(new Event('bd27:menu'));else render();return;}
 if(a==='hub'){view='hub';viewHistory=[];message='';window.scrollTo(0,0);}
 else if(a==='back'){backView();}
 else if(a==='section'){changeHubTab(b);}
 else if(a==='market'&&marketLabels[b]){marketState.tradeExtra=null;marketState.tab=b==='rule5'?'draft':b;if(b==='rule5')marketState.draftMode='rule5';marketState.faId=null;marketState.contractId=null;marketState.kboNegotiating=false;marketState.result='';if(b==='offers')marketState.offerTab=(kbo()?kboClubOffers(league.kbo):clubOffers(league)).some(o=>o.status==='pending')?'pending':'done';goView('market');}
 else if(a==='mk'&&view==='market'&&!modal){const yr=league.season;try{if((kbo()?kboMarketAction:marketAction)(league,marketState,b,c,d))save();}catch(e){marketState.result=e.message;marketState.resultOK=false;}if(b==='finish-season'&&league.market.phase==='playoffs'){postBrowse=kbo()?'KBO':'MLB';goView('postseason');}if(league.season!==yr){calendarMonth=currentMonth(0);clearSwap();rosterSelected=null;view='hub';hubTab='home';viewHistory=[];}}
 else if(a==='farm-club'&&view==='roster'&&!kbo()&&rosterBrowse==='MLB'&&rosterTeam===league.userTeam){farmState.affiliate=Number(b);farmState.selected=farmState.target=null;message='';}
 else if(a==='farm-tab'&&view==='roster'&&!kbo()&&rosterBrowse==='MLB'&&rosterTeam===league.userTeam){farmState.tab=b;farmState.selected=farmState.target=null;message='';}
 else if(a==='farm-filter'&&view==='roster'&&!kbo()&&rosterBrowse==='MLB'&&rosterTeam===league.userTeam){farmState.filter=b;farmState.selected=farmState.target=null;}
 else if(a==='farm-select'&&view==='roster'&&!kbo()&&rosterBrowse==='MLB'&&rosterTeam===league.userTeam){const id=Number(b);if(['lineup','rotation'].includes(farmState.tab)&&farmState.selected!==null&&farmState.selected!==id){farmState.target=id;}else{farmState.selected=farmState.selected===id?null:id;farmState.target=null;}message='';}
 else if(a==='farm-profile'&&view==='roster'){const p=findAny(Number(b));if(p)modal={player:p,tab:'attributes',minor:true};}
 else if(a==='farm-move'&&view==='roster'&&!kbo()&&rosterBrowse==='MLB'&&rosterTeam===league.userTeam){const result=moveAffiliate(league,farmState.selected,farmState.destination);message=result.reason;if(result.ok){farmState.selected=farmState.target=null;save();}}
 else if(a==='farm-callup'&&view==='roster'&&!kbo()&&rosterBrowse==='MLB'&&rosterTeam===league.userTeam){const result=moveRoster(league,farmState.selected,true);message=result.reason;if(result.ok){farmState.selected=farmState.target=null;save();}}
 else if(a==='farm-cancel'&&view==='roster'&&!kbo()&&rosterBrowse==='MLB'&&rosterTeam===league.userTeam){farmState.selected=farmState.target=null;message='';}
 else if(a==='farm-swap'&&view==='roster'&&!kbo()&&rosterBrowse==='MLB'&&rosterTeam===league.userTeam){if(minorSwap(league,farmState.affiliate,farmState.selected,farmState.target)){message='선수 교체 완료';farmState.selected=farmState.target=null;save();}else message='같은 유형의 선수 중 한 명은 선발 명단에 있어야 합니다.';}
 else if(a==='dy-tab'&&view==='legacy'){dyState.tab=b;dyState.year=league.season;}
 else if(a==='dy-year'&&view==='legacy'){dyState.year=Math.max(2027,Math.min(league.season,(dyState.year??league.season)+(b==='prev'?-1:1)));}
 else if(a==='dy-ops'&&view==='operations'){dyState.ops=b;}
 else if(a==='dy-role'&&view==='operations'){dyState.role=b;}
 else if(a==='dy-hire'&&view==='operations'){const r=hireStaff(league,b,c,payroll(user()));message=r.reason;if(r.ok)save();}
 else if(a==='dy-player'&&view==='operations'){dyState.player=Number(b);}
 else if(a==='dy-focus'&&view==='operations'){if(setTraining(league,Number(b),c)){message='훈련 방향 변경';save();}}
 else if(a==='dy-block'&&view==='operations'){if(toggleTradeBlock(league,Number(b))){message='트레이드 블록 갱신';save();}}
 else if(a==='dy-world'&&view==='world'&&Object.hasOwn(WORLD_RULES,b)){dyState.world=b;dyState.worldRound=null;dyState.worldGroup=null;}
 else if(a==='dy-world-tab'&&view==='world'){dyState.worldTab=b;}
 else if(a==='dy-posting'&&view==='world'){const r=signWorldPosting(league,b,c);message=r.reason;if(r.ok)save();}
 else if(a==='dy-world-group'&&view==='world'){dyState.worldGroup=b;}
 else if(a==='dy-round'&&view==='world'){const w=league.world.leagues[dyState.world];dyState.worldRound=Math.max(0,Math.min(WORLD_RULES[dyState.world].games-1,(dyState.worldRound??Math.min(dyState.world==='KBO'?league.kbo.teams[0].games.length:w.round,WORLD_RULES[dyState.world].games-1))+(b==='prev'?-1:1)));}
 else if(a==='sound-toggle'){toggleMenuSound();}
 else if(a==='life-scope'&&view==='development'&&['ALL','MLB','FARM'].includes(b)){lifeScope=b;}
 else if(a==='life-sort'&&view==='development'&&['change','decline','ovr','potential'].includes(b)){lifeSort=b;}
 else if(['life-activate','life-rehab'].includes(a)&&view==='injury'){const result=(a==='life-activate'?activateFromIL:startRehab)(league,user(),Number(b));message=result.reason;if(result.ok)save();}
 else if(a==='planned'&&plannedLabels[b]){goView('planned',b);}
 else if(a==='nav'&&(views[b]||b==='farm')){if(b==='postseason'&&!['schedule','postseason','game'].includes(view))postBrowse=kbo()?'KBO':'MLB';goView(b);}
 else if(a==='close'){modal=null;}
 else if(a==='profile-tab'&&modal?.player&&profileTabs.some(t=>t[0]===b)){modal.tab=b;}
 else if(a==='roster-league'&&view==='roster'){rosterBrowse=b;changeRosterTeam(rosterLeague()===active()?active().userTeam:0);roster40Only=false;}
 else if(a==='standings-league'&&view==='league'){standingLeague=b;}
 else if(a==='kbo-auto'&&kbo()&&rosterBrowse==='KBO'&&rosterTeam===user().id){autoKboRoster(user());save();}
 else if(a==='kbo-swap'&&kbo()&&rosterBrowse==='KBO'&&rosterTeam===user().id){const id=Number(b),t=user(),p=allPlayers(t).find(x=>x.id===id);if(p){const major=t.roster.includes(p),pool=(major?t.reserve:t.roster).filter(x=>isPitcher(x)===isPitcher(p)).sort((x,y)=>major?y.ovr-x.ovr:x.ovr-y.ovr);let ok=false;for(const q of pool)if(swapKbo(league.kbo,id,q.id)){ok=true;break;}message=ok?'선수 교체 완료':'교체 가능 선수가 없습니다.';if(ok)save();}}
 else if(a==='roster-next-team'&&view==='roster'){changeRosterTeam((rosterTeam+1)%rosterLeague().teams.length);}
 else if(a==='roster-team'&&tradeView()&&chooser?.trade){chooser=null;changeTradeOpponent(active(),marketState,Number(b));}
 else if(a==='trade-next-team'&&tradeView()){nextTradeOpponent(active(),marketState);}
 else if(a==='roster-team'&&view==='roster'){chooser=null;changeRosterTeam(Number(b));}
 else if(a==='roster-40'){goView('roster');changeRosterTeam(active().userTeam);roster40Only=true;}
 else if(a==='roster-40-toggle'&&view==='roster'){roster40Only=!roster40Only;resetRosterSelection();}
 else if(a==='roster-dfa-cancel'&&view==='roster'){rosterDfaId=null;}
 else if(a==='roster-dfa'&&view==='roster'&&!kbo()&&rosterBrowse==='MLB'&&rosterTeam===league.userTeam){rosterDfaId=Number(b);}
 else if((a==='roster-register'||a==='roster-dfa-confirm')&&view==='roster'&&!kbo()&&rosterBrowse==='MLB'&&rosterTeam===league.userTeam){
  const id=Number(b);if(a==='roster-dfa-confirm'&&rosterDfaId!==id)return;
  const result=a==='roster-register'?register40(league,id):placeWaiver(league,id,'outright');rosterDfaId=null;message=result.reason;if(result.ok){rosterSelected=null;save();}
 }
 else if(a==='roster-affiliate-manage'&&view==='roster'&&affiliates(browseTeam(rosterTeam)).some(x=>x.id===Number(b))){rosterAffiliate=Number(b);rosterMode='lineup';resetRosterSelection();}
 else if(a==='roster-mode'&&view==='roster'&&['roster','lineup','rotation','standings'].includes(b)){rosterMode=b;if(b==='roster')rosterAffiliate=null;resetRosterSelection();}
 else if(a==='filter'&&view==='roster'&&kboRosterPositions.includes(b)){rosterFilter=b;rosterSelected=null;message='';}
 else if(a==='roster-select'&&view==='roster'){if(rosterPool(browseTeam(rosterTeam)).players.some(p=>p.id===Number(b))){rosterSelected=Number(b);rosterDestination=null;rosterDfaId=null;}}
 else if(['roster-move','roster-callup','roster-option'].includes(a)&&view==='roster'&&!kbo()&&rosterBrowse==='MLB'&&rosterTeam===league.userTeam){
  const id=Number(b),p=rosterPool(user()).players.find(x=>x.id===id);
  if(p){
   const current=affiliateFor(user(),p),destinations=affiliates(user()).filter(x=>x.id!==current?.id),dest=destinations.find(x=>x.id===rosterDestination)||destinations[0];
   const result=a==='roster-move'?moveAffiliate(league,id,dest?.id):moveRoster(league,id,a==='roster-callup');
   message=result.reason;if(result.ok){rosterSelected=id;rosterDestination=null;farmState.selected=farmState.target=null;save();}
  }
 }
 else if(a==='lineup-focus'&&view==='lineup'&&!modal&&['starter','bench'].includes(b)){lineupFocus=b;}
 else if(a==='lineup-select'&&view==='lineup'&&!modal){pickLineup(Number(b));}
 else if(a==='rotation-select'&&view==='rotation'&&!modal){pickRotation(Number(b));}
 else if(a==='swap-cancel'&&['lineup','rotation'].includes(view)){clearSwap();}
 else if(a==='swap-confirm'&&['lineup','rotation'].includes(view)){confirmSwap(Number(b));}
 else if(a==='defense-confirm'&&view==='lineup'){confirmSwap(Number(b),true);}
 else if(a==='division'&&view==='league'&&[-1,1].includes(Number(b))){changeDivision(nextTabIndex(divisionIndex,divisions.length,Number(b)),Number(b));}
 else if(a==='division-set'&&view==='league'){changeDivision(Number(b));}
 else if(a==='standings-team'&&view==='league'&&team(Number(b))&&Math.floor(Number(b)/5)===divisionIndex){standingsSelected=Number(b);}
 else if(a==='stats'&&['bat','pit'].includes(b)){statsFilter=b;statsSort=b==='pit'?'W':'AVG';}
 else if(a==='stats-metric'&&leaderCategories[statsFilter].some(x=>x[0]===b)){statsSort=b;}
 else if(a==='stats-group'&&['American','National','MLB','KBO'].includes(b)){statsGroup=b;}
 else if(a==='stats-prev'||a==='stats-next'){cycleStats(a==='stats-prev'?-1:1);return;}
 else if(a==='calendar-now'){calendarMonth=currentMonth(league.day);}
 else if(a==='calendar'&&[-1,1].includes(Number(b))){const d=new Date(calendarMonth+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+Number(b));const m=d.toISOString().slice(0,7);if(m>=currentMonth(0)&&m<=currentMonth(league.schedule.length-1))calendarMonth=m;}
 else if(a==='game'&&['box','log','pitch'].includes(b)){gameTab=b;}
 else if(a==='game-team'&&view==='game'&&['0','1'].includes(b)){gameTeam=Number(b);}
 else if(a==='player'){const p=findAny(Number(b));if(p){const owner=ownerOf(p.id);modal={player:p,tab:'attributes',minor:!!owner&&!owner.roster.includes(p)&&!p.injury?.mlbIL};}}
 else if(a==='starter'&&view==='rotation'){const t=user(),i=Number(b);if(Number.isInteger(i)&&i>=0&&i<t.rotation.length){t.rotationIndex=i;rotationSelected=rotationTarget=null;rotationCompare={...rotationCompare,left:t.rotation[i]};swapNotice=player(t,t.rotation[i]).name+' · 다음 선발 지정';save();}}
 else if(a==='save'){save();message=saveStatus;}
 else if(a==='reset'){if(save()){window.dispatchEvent(new Event('bd27:new-franchise'));return;}}
 else if(a==='export'){const url=URL.createObjectURL(new Blob([JSON.stringify(league)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='BD27-'+league.season+'-save.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message='백업 다운로드를 요청했습니다.';}
 render();
});
root.addEventListener('change',e=>{if(isOrientationBlocked())return;if(e.target.dataset?.marketField&&view==='market'){if(marketState.tab==='trades'&&/^(give|get)(Cash|Intl)$/.test(e.target.dataset.marketField)){(kbo()?setKboMarketField:setMarketField)(marketState,e.target.dataset.marketField,e.target.value);refreshTradePreview();return;}if(kbo()){const key=e.target.dataset.marketField;setKboMarketField(marketState,key,e.target.value);if(['search','filter'].includes(key))render();else refreshKboNegotiation(league,marketState,root);}else if(setMarketField(marketState,e.target.dataset.marketField,e.target.value)||marketState.tab==='trades')render();return;}});


root.addEventListener('keydown',e=>{
 if(isOrientationBlocked()||root.hidden||busy)return;
 if(view==='quick'&&e.key==='Escape'){e.preventDefault();if(quickPanel!=='field')quickAction('panel','field');else quickExit();return;}
 if(chooser){
  if(e.key==='Escape'){e.preventDefault();chooser=null;render();return;}
  const keys=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Tab'];
  if(keys.includes(e.key)){
   const buttons=Array.from(root.querySelectorAll?.(chooser.type==='wheel'?'.bd-wheel-sector,.bd-wheel-close':'.bd-picker-dialog button')||[]);
   if(buttons.length){e.preventDefault();const current=buttons.indexOf(document.activeElement),step=e.key==='ArrowLeft'||e.key==='ArrowUp'||(e.key==='Tab'&&e.shiftKey)?-1:1;buttons[(current+step+buttons.length)%buttons.length]?.focus({preventScroll:true});}
  }return;
 }
 if((view==='roster'||tradeView())&&e.target?.closest?.('[data-team-hold]')&&e.key==='ArrowDown'){e.preventDefault();openTeamWheel();return;}
 if(e.key==='Escape'){e.preventDefault();if(modal){modal=null;render();}else if((view==='lineup'&&lineupSelected!==null)||(view==='rotation'&&rotationSelected!==null)){clearSwap();render();}else if(view!=='hub'){backView();render();}else{if(save())window.dispatchEvent(new Event('bd27:menu'));else render();}return;}
 if(modal?.player&&['q','e'].includes(e.key.toLowerCase())){e.preventDefault();const i=profileTabs.findIndex(t=>t[0]===(modal.tab||'attributes'));modal.tab=profileTabs[nextTabIndex(i,profileTabs.length,e.key.toLowerCase()==='q'?-1:1)][0];render();return;}
 if(view==='league'&&!modal&&['q','e','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();cycleDivision(['q','ArrowLeft'].includes(e.key)?-1:1);return;}
 if(view==='stats'&&!modal&&['q','e','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();cycleStats(['q','ArrowLeft'].includes(e.key)?-1:1);return;}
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

root.addEventListener('input',e=>{if(isOrientationBlocked()||view!=='market')return;const k=e.target.dataset?.marketField;if(marketState.tab==='trades'&&/^(give|get)(Cash|Intl)$/.test(k||'')){(kbo()?setKboMarketField:setMarketField)(marketState,k,e.target.value);return;}if(kbo()){if(['salary','years','bonus','optionCost','transferFee','salaryUSD','bonusUSD','optionCostUSD','transferFeeUSD','giveCash','getCash'].includes(k)){setKboMarketField(marketState,k,e.target.value);refreshKboNegotiation(league,marketState,root);}return;}if(marketState.tab!=='fa'||marketState.faId===null)return;if(k==='salary'||k==='years'){setMarketField(marketState,k,e.target.value);refreshNegotiation(league,marketState,root);}});

window.addEventListener?.('bd27:storage-commit',e=>{if(e.detail?.id!==slotId)return;saveStatus=e.detail.ok?'자동 저장 완료':'저장 실패 — JSON 백업 권장';if(!e.detail.ok)message=saveStatus;if(root.hidden||busy)return;
 // A successful asynchronous save only changes the status label. Rebuilding
 // the live field would interrupt movement and flash player portraits.
 if(view==='quick'&&e.detail.ok){const label=root.querySelector?.('.qm-save');if(label)label.textContent=saveStatus;return;}
 render();});
