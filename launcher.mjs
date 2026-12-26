import {ensureManagerCareer,managerProfile} from './manager-career.mjs?v=0.11.0';
import {KBO_CLUBS,loadKbo} from './kbo-franchise.mjs?v=0.11.0';
import {ensureUniverse} from './universe.mjs?v=0.11.0';
import {playMenuSound} from './ui-sound.mjs?v=0.11.0';
import {freeAgentSnapshot} from './contracts-data.mjs?v=0.11.0';
import {loadFarmSnapshot,upgradeFarm} from './farm.mjs?v=0.11.0';
import {preloadPhotos} from './photo-cache.mjs?v=0.11.0';
import {upgradeTransactions,marketTick,finishSeason,startPostseason,enterOffseason} from './transactions.mjs?v=0.11.0';
import {loadMLBRoster} from './mlb-roster.mjs?v=0.11.0';
import {animatePanel,bindTabSwipe,nextTabIndex} from './console-motion.mjs?v=0.11.0';
import {isOrientationBlocked} from './orientation.mjs?v=0.11.0';
import {displayTeam,activeVisualPack,visualState,installVisualPack,toggleVisualPack,removeVisualPack,logoMarkup,portraitMarkup,bindVisualImages} from './visual-pack.mjs?v=0.11.0';
import {listSaves,createSave,careerOptions,deleteSave,savedActivePhotoIds,initCareerStorage,careerStoragePending,waitCareerStorage,isLegacyKboSlot,legacyKboKey} from './franchise-saves.mjs?v=0.11.0';
import {createDraft,pickPlayer,autoPick,autoComplete,availablePlayers,remainingSlots} from './fantasy-draft.mjs?v=0.11.0';
import {careerScreen,DRAFT_PAGE} from './franchise-start.mjs?v=0.11.0';
// Profile and franchise saves deliberately remain separate.
const root=document.querySelector('#launcher'), app=document.querySelector('#app');
const PROFILE='bd27-profile-v1';

let lastRenderKey='',pendingMotion=0;
let engine,franchise,profile=null,screen='loading',tab='play',chosen=0,leagueFilter='AL',returnScreen='title',selectedMode='franchise',dialog=null,storageFailed=false;
let managerSetup=managerProfile();
let careerStep='entry',careerTeam=0,careerLeague='AL',careerRules=careerOptions(),careerError='',rosterProgress=0,rosterMessage='',rosterRequest=0,draft=null,draftFilter='ALL',draftSort='OVR',draftPage=0,activeSlot=null;
const tabs=[['play','PLAY'],['vault','VAULT'],['settings','OPTIONS']];
const modes=[
{id:'franchise',name:'MANAGER CAREER',ko:'감독 커리어',desc:'감독으로 부임해 선수단을 운영하고 명성을 얻어 MLB·KBO 구단을 옮기세요.',art:'club',available:true},
{id:'exhibition',name:'EXHIBITION',ko:'친선 경기',desc:'두 구단을 선택하여 한 경기를 진행하는 모드입니다.',art:'field'},
{id:'sprint',name:'SEASON SPRINT',ko:'시즌 챌린지',desc:'시즌의 결정적인 순간에서 팀의 운명을 바꾸는 도전 모드입니다.',art:'season'},
{id:'career',name:'PLAYER CAREER',ko:'선수 커리어',desc:'신인 선수로 시작해 주전 경쟁과 커리어 기록에 도전하는 모드입니다.',art:'career'},
{id:'lab',name:'LEAGUE LAB',ko:'리그 실험실',desc:'리그 규칙과 전력을 조정하며 다양한 야구 세계를 시험하는 모드입니다.',art:'lab'},
{id:'rosters',name:'ROSTER VAULT',ko:'로스터 볼트',desc:'사용자 제작 로스터와 리그 데이터베이스를 공유하고 불러오는 공간입니다.',art:'lab'},
{id:'visuals',name:'CUSTOM VISUALS',ko:'사용자 지정 테마',desc:'MLB 구단 테마가 기본 적용됩니다. 원하는 경우 사용자 지정 테마를 추가하세요.',art:'lab',available:true},
{id:'editor',name:'TEAM EDITOR',ko:'팀 에디터',desc:'구단, 선수 이름, 능력치와 리그 구성을 편집하는 도구입니다.',art:'field'}
];
const mode=id=>modes.find(m=>m.id===id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function club(id=profile?.favoriteTeam??0){if(id>=30&&id<40)return displayTeam({...KBO_CLUBS[id-30],id,league:'KBO',division:'KBO'});const [city,name,abbr,color]=engine.clubs[id];return displayTeam({id,city,name,abbr,color,league:id<15?'AL':'NL',division:['East','Central','West'][Math.floor(id/5)%3]});}
const full=t=>[t.city,t.name].filter(Boolean).join(' ');
const badge=(t,cl='')=>`<span class="bd-badge ${cl} ${t.logo?'bd-patched-badge':''}" style="--club:${t.color}">${logoMarkup(t)}</span>`;
const art=t=>t.portrait?portraitMarkup(t,'bd-star-photo'):`<span class="bd-club-art" aria-hidden="true">${esc(t.abbr)}</span>`;
function cover(t,kind){
 if(!t.portrait)return `<div class="bd-cover bd-cover-${kind}" aria-hidden="true"></div>`;
 return `<div class="bd-cover bd-patch-cover bd-patch-${kind}"><span class="bd-patch-watermark">${logoMarkup(t)}</span>${portraitMarkup(t,'bd-patch-player')}</div>`;
}
const ambient=()=>'<div class="bd-ambient" aria-hidden="true"><div class="bd-field"></div><div class="bd-diamond"></div></div>';
const wordmark=(cl='')=>`<div class="bd-wordmark ${cl}"><span>BASEBALL</span><span>DYNASTY<span class="bd-edition">27</span></span></div>`;
const key=text=>`<kbd>${text}</kbd>`;
const action=(label,id,cl='',extra='')=>`<button class="bd-button ${cl}" type="button" data-bd-action="${id}" ${extra}>${label}</button>`;
function footer(left,right=''){return `<footer class="bd-footer"><div class="bd-controls">${left}</div><div class="bd-footer-meta">${right}</div></footer>`;}
function writeProfile(){try{localStorage.setItem(PROFILE,JSON.stringify(profile));storageFailed=false;}catch{storageFailed=true;}}
function readProfile(){try{const p=JSON.parse(localStorage.getItem(PROFILE)||'null');if(p?.version===1&&Number.isInteger(p.favoriteTeam)&&p.favoriteTeam>=0&&p.favoriteTeam<engine.clubs.length)return p;}catch{storageFailed=true;}return null;}
function setScreen(next,{focus=true}={}){
 screen=next;dialog=null;app.hidden=next!=='franchise';root.hidden=next==='franchise';document.documentElement?.classList.toggle('bd-locked',next!=='franchise');
 if(next==='franchise'){lastRenderKey='';franchise.openFranchise(activeSlot,profile?.favoriteTeam??0);window.scrollTo(0,0);return;}
 root.dataset.screen=next;root.style.setProperty('--club',club(next==='favorite'?chosen:next==='career-setup'?careerTeam:profile?.favoriteTeam??0).color);render(focus);
}
function chooseFavorite(back='title'){chosen=profile?.favoriteTeam??0;leagueFilter=chosen<15?'AL':'NL';returnScreen=back;setScreen('favorite');}
function title(){
 const t=club();
 return `<main class="bd-title-stage bd-title-photo">
  ${cover(t,'title')}
  <div class="bd-title-content"><div class="bd-title-lockup" aria-label="BASEBALL DYNASTY 27 · 2027 SEASON">${wordmark('bd-title-wordmark')}<div class="bd-title-season">2027 SEASON</div></div>
  ${action('PRESS ENTER / TAP TO START','start','bd-start-button','data-bd-default')}</div>
 </main>${footer('<span>v'+engine.VERSION+'</span>','')}`;
}
function favorite(){
 const t=club(chosen),ids=Array.from({length:30},(_,i)=>i).filter(i=>club(i).league===leagueFilter);
 return `<header class="bd-top bd-choice-top"><span class="bd-small-brand">BD<span>27</span></span><span class="bd-context">PROFILE SETUP</span>${profile?action('뒤로','cancel-favorite','bd-plain'):''}</header>
 <main class="bd-favorite"><section class="bd-favorite-list"><div class="bd-section-heading"><h1>FAVORITE CLUB</h1><p>가장 좋아하는 구단을 선택하세요.</p></div>
 <div class="bd-filter">${['AL','NL'].map(l=>action(l==='AL'?'AMERICAN LEAGUE':'NATIONAL LEAGUE','filter:'+l,leagueFilter===l?'bd-filter-active':'','aria-pressed="'+(leagueFilter===l)+'"')).join('')}</div>
 <div class="bd-division-list">${['East','Central','West'].map(d=>`<section><h2>${d.toUpperCase()}</h2><div class="bd-teamgrid">${ids.filter(i=>club(i).division===d).map(i=>{const c=club(i);return `<button type="button" class="bd-team-option ${i===chosen?'is-chosen':''}" style="--team:${c.color}" data-bd-action="choose:${i}" aria-pressed="${i===chosen}" ${i===chosen?'data-bd-default':''}>${badge(c)}<span>${esc(c.city)}<strong>${esc(c.name)}</strong></span><span class="bd-check">✓</span></button>`;}).join('')}</div></section>`).join('')}</div></section>
 <aside class="bd-favorite-preview" style="--club:${t.color}"><div class="bd-preview-art" aria-hidden="true"><span class="bd-angle"></span>${art(t)}</div><div class="bd-preview-info"><div class="bd-preview-kicker">YOUR CLUB · ${t.league} ${t.division.toUpperCase()}</div>${badge(t,'bd-badge-large')}<h2>${esc(t.city)}<br><strong>${esc(t.name)}</strong></h2><p>선택한 구단이 타이틀과 메인 메뉴 테마에 적용됩니다.</p>${action('선택 확정 <span>→</span>','confirm-favorite','bd-primary')}</div></aside></main>
 <div class="bd-mobile-confirm"><div>${badge(t)}<span><b>${esc(full(t))}</b><small>${t.league} · ${t.division}</small></span></div>${action('확정 →','confirm-favorite','bd-primary')}</div>
 ${footer('<span>'+key('↑ ↓ ← →')+' 이동</span><span>'+key('ENTER')+' 선택</span>','<span>브라우저에 선호 구단 저장</span>')}`;
}
function modeCard(m,t,status){
 const hero=m.id==='franchise',active=selectedMode===m.id;
 const record=hero?(status?esc(status.name)+' · '+status.W+'W '+status.L+'L':'NEW MANAGER'):'';
 const crop=({franchise:[43,254,435,305],exhibition:[499,260,302,145],sprint:[820,260,304,145],career:[499,478,302,155],lab:[820,478,304,155],rosters:[820,478,304,155],editor:[499,260,302,145],visuals:[820,478,304,155]})[m.id];
 const [x,y,w,h]=crop;
 const photo=t.portrait&&['franchise','career'].includes(m.id)?`<span class="bd-mode-photoframe bd-patch-card">${portraitMarkup(t,'bd-patch-card-player')}</span>`:`<span class="bd-mode-photoframe" aria-hidden="true"><span class="bd-mode-photocrop" style="--ratio:${w}/${h};--iw:${1536/w*100}%;--ix:${-x/w*100}%;--iy:${-y/h*100}%"><img src="./assets/home.webp" alt="" draggable="false"></span></span>`;
 return `<button type="button" class="bd-mode bd-mode-${m.id} ${hero?'bd-mode-hero':''} ${active?'is-selected':''}" data-bd-action="mode:${m.id}" data-mode="${m.id}" aria-pressed="${active}" ${active?'data-bd-default':''} aria-label="${esc(m.name+' '+m.ko+(m.available?'':' 잠김'))}">
 ${photo}<span class="bd-photo-stripe" aria-hidden="true"></span>
 <div class="bd-mode-main"><h2>${m.name}</h2>${hero?`<span class="bd-mode-ribbon">${status?'MANAGE CAREERS':'START CAREER'}</span><span class="bd-card-record">${record}</span>`:`<span class="bd-mode-ko">${m.available?(visualState().usingDefault?'기본 MLB 테마':'사용자 지정 테마'):'잠김'}</span>`}</div></button>`;
}
function detail(){
 const m=mode(selectedMode),status=franchise.franchiseStatus();if(!m)return '';
 return `<div class="bd-mode-detail-main"><span class="bd-detail-title">${esc(m.ko)}</span><p>${esc(m.desc)}</p></div><button class="bd-detail-action" data-bd-action="mode:${m.id}" type="button">${m.id==='visuals'?'관리하기':m.available?'프랜차이즈 선택':'자세히 보기'} <span>→</span></button>`;
}
function menu(){
 const t=club(),status=franchise.franchiseStatus();
 const tabButtons=tabs.map(([id,name])=>`<button type="button" class="bd-tab ${id===tab?'active':''}" data-bd-action="tab:${id}" aria-pressed="${id===tab}">${name}</button>`).join('');
 let content;
 if(tab==='play'){
 content=`<div class="bd-menu-heading"><div><h1>PLAY BALL.</h1><span class="bd-season-context">SEASON 2027</span></div></div><div class="bd-mode-grid">${modes.slice(0,5).map(m=>modeCard(m,t,status)).join('')}</div><div class="bd-mode-detail" id="bd-detail">${detail()}</div>`;
 }else if(tab==='vault'){
 content=`<div class="bd-menu-heading"><div><h1>THE VAULT.</h1></div></div><div class="bd-vault-grid">${modes.slice(5).map(m=>modeCard(m,t,status)).join('')}</div><div class="bd-mode-detail" id="bd-detail">${detail()}</div>`;
 }else{
 content=`<div class="bd-menu-heading"><div><h1>OPTIONS.</h1></div></div><div class="bd-option-grid">
 <button type="button" class="bd-option-card" data-bd-action="favorite:menu" data-bd-default>${badge(t,'bd-badge-large')}<div><h2>FAVORITE CLUB</h2><p>${esc(full(t))}</p></div><span>→</span></button>
 <button type="button" class="bd-option-card" data-bd-action="storage"><div class="bd-option-icon">▤</div><div><h2>LOCAL SAVE</h2><p>${status?'프랜차이즈 저장됨':'아직 저장된 프랜차이즈 없음'}</p></div><span>→</span></button>
 <button type="button" class="bd-option-card" data-bd-action="title"><div class="bd-option-icon">⌂</div><div><h2>TITLE SCREEN</h2><p>타이틀 화면으로 돌아가기</p></div><span>→</span></button></div>`;
 }
 return `<header class="bd-top bd-menu-top"><button class="bd-brand-button" data-bd-action="title" aria-label="타이틀 화면" type="button">${wordmark('bd-header-logo')}</button><nav class="bd-tabs" aria-label="메인 메뉴">${tabButtons}</nav><button class="bd-profile-button" type="button" data-bd-action="favorite:menu" aria-label="선호 구단 변경">${badge(t)}<span><small>FAVORITE CLUB</small><b>${esc(t.name)}</b></span><i>⌄</i></button></header>${cover(t,'menu')}<main class="bd-menu-main" data-tab="${tab}">${content}</main>${footer('<span>'+key('↑ ↓ ← →')+' 이동</span><span>'+key('ENTER')+' 선택</span><span class="bd-key-tab">'+key('Q')+' '+key('E')+' 탭</span><span class="bd-swipe-hint">‹ 스와이프 ›</span><span>'+key('ESC')+' 뒤로</span>', '<span>'+esc(t.abbr)+' / '+esc(t.league)+'</span>'+(visualState().usingDefault?'<span>MLB CLUBS</span>':'<span>CUSTOM VISUALS</span>')+'<span>V'+engine.VERSION+'</span>')}`;
}
function overlay(){
 if(!dialog)return '';
 if(dialog.kind==='delete-save'){
  const s=dialog.save,c=club(s.league==='KBO'?30+s.teamId:s.teamId);
  return `<div class="bd-dialog-shade bd-delete-shade"><section class="bd-dialog bd-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="bd-dialog-title" aria-describedby="bd-delete-warning"><div class="bd-dialog-inner"><div class="bd-context">MANAGER CAREER · DELETE SAVE</div><h2 id="bd-dialog-title">저장 데이터 삭제</h2><div class="bd-delete-slot">${badge(c)}<div><b>${esc(full(c))}</b><small>${s.season} · ${s.W}W ${s.L}L · ${esc(engine.dateAt(s.day,s.season))}</small><small>${s.updatedAt?esc(new Date(s.updatedAt).toLocaleString('ko-KR')):'이전 버전 저장'}</small></div></div><p id="bd-delete-warning">이 저장 데이터는 영구 삭제되며 복구할 수 없습니다. 계속하려면 <strong>삭제</strong>를 정확히 입력하세요.</p><label for="bd-delete-word" class="bd-delete-label">확인 문구</label><input id="bd-delete-word" class="bd-delete-input" type="text" value="${esc(dialog.confirmation)}" placeholder="삭제" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" aria-describedby="bd-delete-warning" data-bd-default><div class="bd-delete-actions">${action('취소','delete-cancel','bd-plain')}${action('영구 삭제','delete-confirm','bd-delete-confirm',dialog.confirmation==='삭제'&&!dialog.composing?'':'disabled')}</div>${dialog.notice?`<p role="alert" class="bd-delete-error">${esc(dialog.notice)}</p>`:''}</div></section></div>`;
 }
 if(dialog.kind==='visuals'){
  const {pack,enabled,storageError}=visualState();
  return `<div class="bd-dialog-shade"><section class="bd-dialog bd-visual-dialog" role="dialog" aria-modal="true" aria-labelledby="bd-dialog-title"><div class="bd-dialog-inner"><div class="bd-context">VAULT / CLUB THEMES</div><h2 id="bd-dialog-title">CUSTOM VISUALS</h2><p>${pack?esc(pack.name)+' · '+esc(pack.season)+'<br>'+ (enabled?'적용 중':'비활성화 · 기본 MLB 테마 적용'):'기본 MLB 30구단 테마 적용 중'}</p><p>MLB 30구단 로고와 대표 선수 사진이 기본 제공됩니다. 원한다면 권리를 확보한 사용자 지정 테마를 불러올 수 있습니다. 선수단과 세이브는 유지됩니다.</p><input id="bd-patch-file" type="file" accept=".json,application/json" hidden><div class="bd-patch-actions">${action('사용자 테마 불러오기','patch-import','bd-primary','data-bd-default')}${pack?action(enabled?'비활성화':'활성화','patch-toggle')+action('기본 MLB 테마로 복원','patch-remove'):''}${action('닫기','close-dialog','bd-plain')}</div>${storageError?'<p role="status">로컬 저장소에 기록하지 못했습니다.</p>':''}${dialog.notice?`<p role="status">${esc(dialog.notice)}</p>`:''}</div></section></div>`;
 }
 return `<div class="bd-dialog-shade"><section class="bd-dialog" role="dialog" aria-modal="true" aria-labelledby="bd-dialog-title"><div class="bd-dialog-inner"><div class="bd-context">${dialog.kicker}</div><h2 id="bd-dialog-title">${esc(dialog.title)}</h2><p>${esc(dialog.text)}</p>${action('확인','close-dialog','bd-primary','data-bd-default')}</div></section></div>`;
}
function render(focus=true){
 root.dataset.screen=screen;root.dataset.visual=activeVisualPack()?'on':'off';root.style.setProperty('--club',club(screen==='favorite'?chosen:screen==='career-setup'?careerTeam:profile?.favoriteTeam??0).color);
 const currentFocus=root.querySelector(':focus')?.dataset?.bdAction;
 const renderKey=screen+':'+(screen==='menu'?tab:screen==='career-setup'?careerStep:'');
 root.innerHTML=ambient()+(screen==='title'?title():screen==='favorite'?favorite():screen==='career-setup'?careerScreen({step:careerStep,teamId:careerTeam,leagueFilter:careerLeague,options:careerRules,manager:managerSetup,rosterProgress,rosterMessage,saves:listSaves(),draft,filter:draftFilter,sort:draftSort,page:draftPage,error:careerError,club,badge,action,wordmark,dateAt:engine.dateAt}):menu())+(storageFailed?'<div role="status" class="bd-storage-warning">브라우저 저장소 접근 불가 · 설정이 유지되지 않을 수 있습니다.</div>':'')+overlay();
 if(dialog?.kind==='delete-save'){
  resizeDeleteDialog();
  for(const el of root.querySelectorAll('.bd-career-top,.bd-career-main,.bd-career-footer'))el.inert=true;
 }
 if(renderKey!==lastRenderKey){animatePanel(root.querySelector('main'),pendingMotion);lastRenderKey=renderKey;pendingMotion=0;}
 if(focus){const all=[...root.querySelectorAll('[data-bd-action]')],prev=!dialog&&currentFocus&&all.find(el=>el.dataset.bdAction===currentFocus);const target=dialog?root.querySelector('.bd-dialog [data-bd-default]'):(prev||root.querySelector('[data-bd-default]')||all[0]);target?.focus({preventScroll:true});}
}
function updateMode(id){
 if(!mode(id)||selectedMode===id||dialog)return;
 selectedMode=id;for(const el of root.querySelectorAll('[data-mode]')){const active=el.dataset.mode===id;el.classList.toggle('is-selected',active);el.setAttribute('aria-pressed',String(active));}
 const d=root.querySelector('#bd-detail');if(d)d.innerHTML=detail();
}
function goTab(id,direction=0){const next=tabs.findIndex(t=>t[0]===id),current=tabs.findIndex(t=>t[0]===tab);if(next<0||next===current)return;pendingMotion=direction||Math.sign(next-current);tab=id;selectedMode=id==='vault'?'visuals':'franchise';render();}
function showDialog(kicker,title,text){dialog={kicker,title,text};render();}
function openCareerSetup(step='entry'){
 careerStep=step;careerTeam=profile?.favoriteTeam??0;careerLeague=careerTeam<15?'AL':'NL';careerRules=careerOptions();managerSetup=managerProfile();careerError='';draft=null;setScreen('career-setup');
}
function careerBack(){
 careerError='';
 if(careerStep==='loading-roster'){rosterRequest++;careerStep='options';render();return;}
 if(careerStep==='entry'){setScreen('menu');return;}
 if(careerStep==='draft'){
  if(draft&&!draft.finished&&draft.pick>0&&!globalThis.confirm?.('진행 중인 드래프트를 취소할까요? 완료 전 지명은 저장되지 않습니다.'))return;
  draft=null;careerStep='options';
 }else if(careerStep==='options')careerStep='teams';
 else careerStep='entry';
 render();
}
function enterCareer(id){
 activeSlot=id;
 try{setScreen('franchise');}catch(e){careerError=e.message||'저장 데이터를 읽을 수 없습니다.';setScreen('career-setup');}
}
function persistNewCareer(data){try{upgradeTransactions(data);upgradeFarm(data);ensureUniverse(data,{control:careerTeam>=30?{league:'KBO',teamId:careerTeam-30}:{league:'MLB',teamId:careerTeam}});ensureManagerCareer(data,managerSetup);const slot=createSave(data);if(careerStoragePending(slot)){waitCareerStorage(slot).then(ok=>{if(ok)enterCareer(slot);else{careerError='신규 커리어 저장 실패';render();}});}else enterCareer(slot);}catch(e){careerError='신규 커리어 저장 실패 · 브라우저 저장 공간을 확인하세요.';render();}}
function startCareer(dataset){
 if(!dataset)throw Error("MLB 로스터가 필요합니다.");
 const seed=Date.now()>>>0;
 if(careerRules.fantasyDraft){draft=createDraft(seed,careerTeam,careerRules,dataset);draftFilter='ALL';draftSort='OVR';draftPage=0;careerStep='draft';render();}
 else{const data=engine.createLeague(seed,careerTeam>=30?0:careerTeam,dataset);data.options=careerOptions(careerRules);persistNewCareer(data);}
}
async function beginRealCareer(){
 const token=++rosterRequest;careerStep='loading-roster';rosterProgress=0;rosterMessage='MLB 로스터 확인 중…';render();
 try{const data=await loadMLBRoster((message,progress)=>{if(token===rosterRequest&&careerStep==='loading-roster'){rosterMessage=message;rosterProgress=progress;render(false);}});
  if(token!==rosterRequest||careerStep!=='loading-roster')return;startCareer(data);
 }catch(e){if(token!==rosterRequest)return;careerStep='options';careerError='실제 MLB 로스터를 불러오지 못했습니다. '+(e?.message||'네트워크 오류')+' · 연결을 확인한 뒤 다시 시도하세요.';render();}
}
// Migrate into a new shared slot; the original KBO slot remains a recovery copy.
async function migrateOldKbo(id){
 const token=++rosterRequest;careerStep='loading-roster';rosterMessage='기존 KBO 세이브 통합 중…';rosterProgress=0;render();
 try{
  const key=legacyKboKey(id),old=loadKbo(key),dataset=await loadMLBRoster((msg,progress)=>{if(token===rosterRequest){rosterMessage=msg;rosterProgress=progress;render(false);}});if(token!==rosterRequest)return;
  const l=engine.createLeague(old.seed,0,dataset);l.season=old.season;l.options=careerOptions({unlimitedBudget:old.unlimited});upgradeTransactions(l);upgradeFarm(l);
  while(l.schedule.length<old.schedule.length)l.schedule.push([]);
  const end=old.phase==='season'?old.day:l.schedule.length;while(l.day<end){engine.advanceDay(l);marketTick(l);if(l.day%7===0){rosterProgress=Math.min(99,Math.round(l.day/Math.max(1,end)*100));render(false);await new Promise(r=>setTimeout(r,0));if(token!==rosterRequest)return;}}
  if(old.phase==='offseason'){finishSeason(l);enterOffseason(l);}
  ensureUniverse(l,{control:{league:'KBO',teamId:old.userTeam},existingKbo:old,legacyKboKey:key});
  if(old.phase==='playoffs')startPostseason(l);
  const slot=createSave(l);if(careerStoragePending(slot)&&!await waitCareerStorage(slot))throw Error('통합 슬롯을 저장할 수 없습니다.');enterCareer(slot);
 }catch(e){if(token!==rosterRequest)return;careerStep='saves';careerError='기존 KBO 세이브 통합 실패: '+e.message;render();}
}
function careerAction(a,b){
 careerError='';
 try{
  if(a==='career-back'){careerBack();return;}
  
  if(a==='career-continue'){if(listSaves().length)careerStep='saves';}
  else if(a==='career-new'){careerStep='teams';careerRules=careerOptions();managerSetup=managerProfile();draft=null;}
  else if(a==='career-load'&&careerStep==='saves'){if(isLegacyKboSlot(b))migrateOldKbo(b);else enterCareer(b);return;}
  else if(a==='career-delete'&&careerStep==='saves'){
   const save=listSaves().find(s=>s.id===b);if(!save)throw Error('삭제할 저장 데이터를 찾을 수 없습니다.');
   dialog={kind:'delete-save',save,confirmation:'',composing:false,notice:''};render();return;
  }
  else if(a==='career-league'&&careerStep==='teams'){if(['AL','NL','KBO'].includes(b)){careerLeague=b;if(club(careerTeam).league!==b)careerTeam=b==='AL'?0:b==='NL'?15:30;if(b==='KBO')careerRules={...careerRules,fantasyDraft:false};}}
  else if(a==='career-team'&&careerStep==='teams'){const id=Number(b);if(Number.isInteger(id)&&id>=0&&id<40&&club(id).league===careerLeague)careerTeam=id;}
  else if(a==='career-confirm-team'&&careerStep==='teams'){careerStep='options';}
  else if(a==='career-toggle'&&careerStep==='options'&&['fantasyDraft','unlimitedBudget'].includes(b)){careerRules={...careerRules,[b]:!careerRules[b]};}
  else if(a==='career-start'&&careerStep==='options'){
   managerSetup=managerProfile(managerSetup);beginRealCareer();return;
  }else if(careerStep==='draft'&&draft){
   if(a==='draft-filter'&&(b==='ALL'||remainingSlots(draft)[b]>0)){draftFilter=b;draftPage=0;}
   else if(a==='draft-sort'&&['OVR','POT'].includes(b)){draftSort=b;draftPage=0;}
   else if(a==='draft-page'){draftPage=Math.max(0,Math.min(Math.ceil(availablePlayers(draft,draftFilter,draftSort).length/DRAFT_PAGE)-1,draftPage+Number(b)));}
   else if(a==='draft-pick'||a==='draft-auto'||a==='draft-complete'){
    if(a==='draft-pick')pickPlayer(draft,Number(b));else if(a==='draft-auto')autoPick(draft);else autoComplete(draft);
    if(draft.finished){persistNewCareer(draft.league);return;}
    if(draftFilter!=='ALL'&&remainingSlots(draft)[draftFilter]===0)draftFilter='ALL';draftPage=0;
   }else if(a==='draft-save'&&draft.finished){persistNewCareer(draft.league);return;}
  }
 }catch(e){careerError=e.message||'처리할 수 없습니다.';}
 render();
}

function activate(id){
 const [a,b]=id.split(':');
 if(isOrientationBlocked()||screen==='loading'||screen==='franchise')return;playMenuSound();
 if(dialog?.kind==='delete-save'){
  if(a==='delete-cancel'){closeDeleteDialog();return;}
  if(a==='delete-confirm'&&!dialog.composing){
   try{const id=dialog.save.id,done=()=>{if(activeSlot===id)activeSlot=null;dialog=null;render();},result=deleteSave(id,dialog.confirmation);if(result?.then)result.then(done,e=>{if(dialog){dialog.notice=e.message;render();}});else done();}
   catch(e){dialog.notice=e.message||'삭제하지 못했습니다.';render();}
  }
  return;
 }
 if(dialog&&a!=='close-dialog'&&!(dialog.kind==='visuals'&&a.startsWith('patch-')))return;
 
 if(screen==='career-setup'){careerAction(a,b);return;}
 if(a==='start'){tab='play';selectedMode='franchise';setScreen('menu');}
 else if(a==='title'){setScreen('title');}
 else if(a==='favorite'){chooseFavorite(b);}
 else if(a==='cancel-favorite'){setScreen(returnScreen);}
 else if(a==='filter'){leagueFilter=b;render();}
 else if(a==='choose'){chosen=Number(b);render();}
 else if(a==='confirm-favorite'){profile={version:1,favoriteTeam:chosen};writeProfile();setScreen(returnScreen);}
 else if(a==='tab'){goTab(b);}
 else if(a==='mode'){const m=mode(b);if(!m)return;updateMode(b);if(m.id==='visuals'){dialog={kind:'visuals'};render();}else if(m.available)openCareerSetup();else showDialog('IN DEVELOPMENT',m.name,m.desc+' 현재 버전에서는 플레이할 수 없습니다.');}
 else if(a==='patch-import'){root.querySelector('#bd-patch-file')?.click();}
 else if(a==='patch-toggle'){toggleVisualPack();dialog.notice='사용자 테마 상태를 변경했습니다.';render();}
 else if(a==='patch-remove'){removeVisualPack();dialog.notice='기본 MLB 테마로 복원했습니다. 세이브는 그대로입니다.';render();}
 else if(a==='storage'){showDialog('LOCAL PROFILE','브라우저 저장',storageFailed?'현재 브라우저 저장소에 접근할 수 없습니다.':'선호 구단과 프랜차이즈 진행 상황은 이 브라우저에 각각 저장됩니다. 계정 연동은 아직 지원하지 않습니다.');}
 else if(a==='close-dialog'){dialog=null;render();}
}
function closeDeleteDialog(){
 const id=dialog?.save?.id;dialog=null;render();
 if(id)root.querySelector('[data-bd-action="career-delete:'+id+'"]')?.focus({preventScroll:true});
}
function back(){if(dialog?.kind==='delete-save'){closeDeleteDialog();return;}if(screen==='career-setup'){careerBack();return;}if(dialog){dialog=null;render();return;}if(screen==='menu')setScreen('title');else if(screen==='favorite'&&profile)setScreen(returnScreen);}
function focusables(){const scope=dialog?root.querySelector('.bd-dialog'):root;return [...(scope?.querySelectorAll('button[data-bd-action]:not([disabled])')||[])].filter(el=>el.getClientRects().length);}
function moveFocus(dx,dy){
 const els=focusables(),current=document.activeElement;if(!els.length)return;if(!els.includes(current)){els[0].focus();return;}
 const box=el=>{const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};};const origin=box(current);
 const opts=els.filter(el=>el!==current).map(el=>{const p=box(el),x=p.x-origin.x,y=p.y-origin.y;return {el,forward:x*dx+y*dy,side:Math.abs(x*dy-y*dx)};}).filter(o=>o.forward>3).sort((a,b)=>(a.forward+2.3*a.side)-(b.forward+2.3*b.side));if(opts.length)opts[0].el.focus();
}
function cycleTab(direction){if(screen==='menu'&&!dialog){const i=tabs.findIndex(x=>x[0]===tab);goTab(tabs[nextTabIndex(i,tabs.length,direction)][0],direction);root.querySelector('[data-bd-default]')?.focus();}}
function confirm(){if(dialog?.kind==='delete-save'&&document.activeElement?.id==='bd-delete-word')return;if(screen==='title')activate('start');else if(!document.activeElement?.dataset?.bdAction)root.querySelector('[data-bd-default]')?.click();else if(dialog&&!root.querySelector('.bd-dialog')?.contains(document.activeElement))root.querySelector('.bd-dialog [data-bd-default]')?.click();else document.activeElement.click();}
bindVisualImages(root);
const swipe=bindTabSwipe(root,{enabled:()=>screen==='menu'&&!dialog&&!isOrientationBlocked()&&!root.hidden,panel:()=>root.querySelector('.bd-menu-main'),onSwipe:cycleTab});
// Keep the confirmation scrollable above a mobile landscape software keyboard.
function resizeDeleteDialog(){
 const v=globalThis.window?.visualViewport;
 if(!v)return;
 root.style.setProperty('--bd-delete-height',v.height+'px');
 root.style.setProperty('--bd-delete-top',v.offsetTop+'px');
}
window.visualViewport?.addEventListener('resize',resizeDeleteDialog);
window.visualViewport?.addEventListener('scroll',resizeDeleteDialog);
function syncDeleteWord(e){
 if(dialog?.kind!=='delete-save'||e.target?.id!=='bd-delete-word')return;
 dialog.confirmation=e.target.value;
 if(e.type==='compositionstart')dialog.composing=true;
 else if(e.type==='compositionend')dialog.composing=false;
 else if(e.isComposing)dialog.composing=true;
 const btn=root.querySelector('[data-bd-action="delete-confirm"]');
 if(btn)btn.disabled=dialog.composing||dialog.confirmation!=='삭제';
}
root.addEventListener('input',e=>{syncDeleteWord(e);const key=e.target?.dataset?.managerField;if(key&&Object.hasOwn(managerSetup,key))managerSetup={...managerSetup,[key]:e.target.value};});
root.addEventListener('compositionstart',syncDeleteWord);
root.addEventListener('compositionend',syncDeleteWord);
root.addEventListener('change',async e=>{
 const key=e.target?.dataset?.managerField;if(key&&Object.hasOwn(managerSetup,key)){managerSetup={...managerSetup,[key]:e.target.value};return;}
 if(isOrientationBlocked()||e.target?.id!=='bd-patch-file')return;
 const file=e.target.files?.[0];if(!file)return;
 try{if(file.size>1500000)throw Error('패치 파일이 너무 큽니다.');const raw=await file.text();installVisualPack(raw);if(dialog?.kind==='visuals')dialog.notice='사용자 테마 적용 완료';}
 catch(err){if(dialog?.kind==='visuals')dialog.notice='테마 적용 실패: '+err.message;}
 if(screen==='menu')render();
});
root.addEventListener('click',e=>{if(swipe.consumeClick(e))return;const el=e.target.closest('[data-bd-action]');if(el&&!el.disabled)activate(el.dataset.bdAction);});
root.addEventListener('focusin',e=>{const el=e.target.closest('[data-mode]');if(el)updateMode(el.dataset.mode);});
root.addEventListener('pointerover',e=>{const el=e.target.closest('[data-mode]');if(el&&e.pointerType!=='touch')updateMode(el.dataset.mode);});
document.addEventListener('keydown',e=>{
 if(isOrientationBlocked()||screen==='loading'||screen==='franchise'||e.ctrlKey||e.metaKey||e.altKey)return;
 if(dialog?.kind==='delete-save'){
  // Let Korean IME composition, text selection and clipboard shortcuts work.
  if(e.isComposing||e.keyCode===229||dialog.composing)return;
  if(e.key==='Tab'){
   const controls=[...(root.querySelector('.bd-delete-dialog')?.querySelectorAll('input,button:not([disabled])')||[])];
   if(controls.length){const i=controls.indexOf(document.activeElement),next=e.shiftKey?(i<=0?controls.length-1:i-1):(i+1)%controls.length;e.preventDefault();controls[next].focus();}
   return;
  }
  if(e.key==='Escape'){e.preventDefault();closeDeleteDialog();return;}
  if(document.activeElement?.id==='bd-delete-word'||e.target?.id==='bd-delete-word'){
   if(e.key==='Enter'){e.preventDefault();document.activeElement?.blur();}
   return;
  }
 }
 if(e.target?.dataset?.managerField&&e.key!=='Escape')return;
 if(e.key==='Escape'){e.preventDefault();back();return;}
 if(['Enter',' '].includes(e.key)){if(document.activeElement?.id==='bd-fullscreen')return;e.preventDefault();if(!e.repeat)confirm();return;}
 const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
 if(directions[e.key]){e.preventDefault();moveFocus(...directions[e.key]);}
 else if(e.key.toLowerCase()==='q'){e.preventDefault();cycleTab(-1);}
 else if(e.key.toLowerCase()==='e'){e.preventDefault();cycleTab(1);}
});
window.addEventListener('bd27:menu',()=>{tab='play';selectedMode='franchise';setScreen('menu');});
window.addEventListener('bd27:new-franchise',()=>{openCareerSetup('teams');});
const pressed=new Set();
function gamepadLoop(){
 if(!isOrientationBlocked()&&screen!=='loading'&&screen!=='franchise'){
  const pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean);
  const keys=pad?[...pad.buttons.map((b,i)=>b.pressed?i:-1).filter(i=>i>=0),...(pad.axes[0]<-.6?[14]:pad.axes[0]>.6?[15]:[]),...(pad.axes[1]<-.6?[12]:pad.axes[1]>.6?[13]:[])]:[];
  for(const i of new Set(keys))if(!pressed.has(i)){if(i===0||i===9)confirm();else if(i===1)back();else if(i===4)cycleTab(-1);else if(i===5)cycleTab(1);else if(i===12)moveFocus(0,-1);else if(i===13)moveFocus(0,1);else if(i===14)moveFocus(-1,0);else if(i===15)moveFocus(1,0);}
  pressed.clear();keys.forEach(i=>pressed.add(i));
 }else pressed.clear();requestAnimationFrame(gamepadLoop);
}
function progress(value,text){const b=document.querySelector('#bd-progress'),l=document.querySelector('#bd-load-text'),p=document.querySelector('#bd-percent');if(b){b.style.width=value+'%';b.parentElement?.setAttribute('aria-valuenow',value);}if(l)l.textContent=text;if(p)p.textContent=value+'%';}
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function boot(){
 try{
 progress(12,'시뮬레이션 엔진 로드 중');engine=await import('./engine.mjs?v=0.11.0');if(!Array.isArray(engine.clubs))throw new Error('Engine module is outdated');await delay(130);
 progress(45,'로컬 프로필 확인 중');profile=readProfile();chosen=profile?.favoriteTeam??0;await Promise.all([delay(130),initCareerStorage()]);
 progress(70,'감독 커리어 모듈 로드 중');franchise=await import('./app.mjs?v=0.11.0.1');
 progress(74,'메이저 · 마이너리그 로스터 로드 중');
 const [major,farm]=await Promise.all([loadMLBRoster(),loadFarmSnapshot()]);
 // Prioritize active MLB players completely before even starting the farm queue.
 // The current favorite club is first inside the MLB group.
 const unique=ids=>[...new Set(ids.filter(id=>Number.isInteger(id)&&id>0))];
 const order=[...major.teams].sort((a,b)=>Number(b===major.teams[chosen])-Number(a===major.teams[chosen]));
 const mlbIds=unique([...(order[0]?.players||[]).map(p=>p.mlbId),...savedActivePhotoIds(),...order.flatMap(t=>t.players.map(p=>p.mlbId))]);
 const mlbSet=new Set(mlbIds);
 const nameKey=s=>String(s).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const faIds=freeAgentSnapshot.map(p=>farm.registry?.[nameKey(p[0])]?.[0]);
 const reserveIds=unique([...faIds,...Object.values(farm.registry||{}).map(p=>p[0])]).filter(id=>!mlbSet.has(id));
 const prioritySet=new Set([...mlbIds,...reserveIds]);
 const minorIds=unique(farm.teams.flatMap(t=>t.players.map(p=>p[0]))).filter(id=>!prioritySet.has(id));
 let showPhotoProgress=true;
 const status=(label,done,total,ok,from,to,detail={})=>{if(showPhotoProgress)progress(Math.min(to,from+Math.floor((to-from)*done/Math.max(1,total))),label+' · 준비 '+ok.toLocaleString()+' / '+total.toLocaleString()+(detail.missing?' · 미확보 '+detail.missing.toLocaleString():'')+(detail.deferred?' · 이용 시 로드 '+detail.deferred.toLocaleString():''));};
 const phase=(label,ids,from,to,opts={})=>{status(label,0,ids.length,0,from,to);return preloadPhotos(ids,(done,total,ok,detail)=>status(label,done,total,ok,from,to,detail),opts);};
 let majorResult=await phase('MLB 선수 사진',mlbIds,78,90,{priority:true,group:'mlb'});
 // Retry temporary failures once. Confirmed generic/404 photos do not force an endless loading screen.
 if(!majorResult.unavailable&&majorResult.retryable.length){
  const retried=new Set(majorResult.retryable),retry=await phase('MLB 사진 재시도',majorResult.retryable,90,90,{priority:true,group:'mlb',force:true});
  majorResult={...majorResult,ok:majorResult.ok+retry.ok,missing:[...majorResult.missing.filter(id=>!retried.has(id)),...retry.missing],retryable:retry.retryable};
 }
 // Load reserve and FA before the farm. Preload all verified farm bundles;
 // unbundled players will be fetched on view, not falsely marked missing.
 let restResult=null;
 const remaining=(async()=>{const reserve=await phase('MLB 40인 · FA 선수 사진',reserveIds,90,95,{group:'reserve'});const minor=await phase('마이너리그 사진 패키지',minorIds,95,99,{group:'farm',bundleOnly:true});restResult={ok:reserve.ok+minor.ok,total:reserve.total+minor.total,missing:reserve.missing.length+minor.missing.length,deferred:minor.deferred.length};})();
 if(typeof globalThis.caches!=='undefined'&&typeof document.createElement==='function'){
  const skip=document.createElement('button');skip.type='button';skip.className='bd-button bd-photo-skip';skip.textContent='나머지 사진은 백그라운드에서 준비';root.querySelector('.bd-loading')?.appendChild(skip);
  await Promise.race([remaining,new Promise(resolve=>skip.addEventListener('click',resolve,{once:true}))]);skip.remove();
 }else await remaining;
 showPhotoProgress=false;
 const mlbSummary=majorResult.unavailable?'':' · MLB 사진 '+majorResult.ok+'/'+majorResult.total+(majorResult.missing.length?' · 미확보 '+majorResult.missing.length:'');
 progress(100,'게임 데이터 준비 완료'+mlbSummary+(restResult?' · 기타 준비 '+restResult.ok+'/'+restResult.total+(restResult.deferred?' · 이용 시 로드 '+restResult.deferred:''):' · 기타 사진 백그라운드 로딩'));await delay(350);
 if(profile)setScreen('title');else chooseFavorite('title');
 if(typeof navigator!=='undefined'&&typeof requestAnimationFrame==='function')requestAnimationFrame(gamepadLoop);
 }catch(e){console.error(e);root.innerHTML=`<div class="bd-loading">${wordmark()}<p>게임을 불러오지 못했습니다.</p><button class="bd-button" onclick="location.reload()">다시 시도</button></div>`;}
}
export const ready=boot();

