import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {PLAYER_PHOTO_IDS} from './player-photo-map.mjs?v=0.10.6';
const reverseESPN=new Map(Object.entries(PLAYER_PHOTO_IDS).map(([mlb,espn])=>[espn,Number(mlb)]));
const snapshot=readFileSync(new URL('./data/mlb-roster-2026.json.gz',import.meta.url));
const photoRequests=[];
const activeIDs=new Set(JSON.parse(gunzipSync(snapshot)).teams.flatMap(t=>t.players.map(p=>p.mlbId)));
const reserveIDs=new Set(Object.values(JSON.parse(readFileSync(new URL('./data/reserve-photo-ids.json',import.meta.url)))).map(p=>p[0]).filter(id=>!activeIDs.has(id)));
globalThis.fetch=async url=>{const portrait=String(url).match(/people\/(\d+)\/headshot/),espn=String(url).match(/headshots\/mlb\/players\/full\/(\d+)\.png/);if(portrait||espn){photoRequests.push(portrait?Number(portrait[1]):reverseESPN.get(Number(espn[1])));return new Response(new Uint8Array([1]),{headers:{'content-type':'image/png'}});}if(String(url).includes('mlb-roster-2026.json.gz'))return new Response(snapshot);const path=String(url).match(/data\/([^?]+)(?:\?|$)/)?.[1];if(path&&/^(farm-2026|reserve-photo-ids)/.test(path))return new Response(readFileSync(new URL('./data/'+path,import.meta.url)));throw Error('Unexpected URL '+url);};
const until=async test=>{for(let i=0;i<200&&!test();i++)await new Promise(r=>setTimeout(r,10));assert(test());};

const launchEvents={},appEvents={},docEvents={},winEvents={},storage=new Map();
const theme={launcher:{},app:{}};
const launcher={innerHTML:'',hidden:false,dataset:{},style:{setProperty(k,v){theme.launcher[k]=v;}},querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(name,fn)=>launchEvents[name]=fn};
const app={innerHTML:'',hidden:true,style:{setProperty(k,v){theme.app[k]=v;}},addEventListener:(name,fn)=>appEvents[name]=fn};
globalThis.document={createElement:()=>({}),querySelector:s=>s==='#launcher'?launcher:s==='#app'?app:null,addEventListener:(name,fn)=>docEvents[name]=fn};
globalThis.window={scrollTo(){},addEventListener:(name,fn)=>winEvents[name]=fn,dispatchEvent:e=>winEvents[e.type]?.(e)};
globalThis.localStorage={get length(){return storage.size},key:i=>[...storage.keys()][i]??null,getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
const click=id=>launchEvents.click({target:{closest:()=>({dataset:{bdAction:id}})}});
const franchiseClick=id=>appEvents.click({target:{closest:()=>({dataset:{action:id}})}});
const press=key=>docEvents.keydown({key,preventDefault(){}});
const swipe=(events,dx,dy=0)=>{
 const e={pointerType:'touch',isPrimary:true,button:0,pointerId:1,clientX:300,clientY:100,target:{closest:()=>null}};
 events.pointerdown(e);events.pointermove({...e,clientX:300+dx,clientY:100+dy});events.pointerup({...e,clientX:300+dx,clientY:100+dy});
 // A browser can synthesize a click after a swipe: it must not activate a card.
 events.click({detail:1,target:{closest:()=>{throw new Error('Ghost click was not blocked')}}});
};
const {ready}=await import('./launcher.mjs?v=0.10.6.1');await ready;
assert.equal(new Set(photoRequests).size,photoRequests.length);
assert.deepEqual(new Set(photoRequests.slice(0,activeIDs.size)),activeIDs);
assert.deepEqual(new Set(photoRequests.slice(activeIDs.size,activeIDs.size+reserveIDs.size)),reserveIDs);
assert.equal(photoRequests.length,activeIDs.size+reserveIDs.size);
console.log('Verified actual portrait request order: MLB active',activeIDs.size,'40-man/FA',reserveIDs.size,'farm network during boot',photoRequests.length-activeIDs.size-reserveIDs.size);
assert.equal(launcher.dataset.screen,'favorite');
assert(launcher.innerHTML.includes('FAVORITE CLUB'));
assert(launcher.innerHTML.includes('Red Sox'));
assert(launcher.innerHTML.includes('Roman Anthony'));
assert(launcher.innerHTML.includes('bd-action-photo'));
assert(!storage.has('bd27-visual-pack-v1'));
click('filter:NL');click('choose:28');click('confirm-favorite');
assert.equal(launcher.dataset.screen,'title');assert(launcher.innerHTML.includes('Hunter Goodman'));assert(!launcher.innerHTML.includes('bd-title-profile'));assert(!launcher.innerHTML.includes('bd-patch-credit'));assert(launcher.innerHTML.includes('bd-title-wordmark'));
assert.equal(JSON.parse(storage.get('bd27-profile-v1')).favoriteTeam,28);assert.equal(theme.launcher['--club'],'#33006F');
assert(!storage.has('bd27-save-v1'));
// Mobile portrait blocks activation/keyboard; rotating restores the exact title.
Object.defineProperty(globalThis,'navigator',{value:{userAgent:'Android Mobile'},configurable:true});
let portrait=true;globalThis.matchMedia=q=>({matches:q==='(orientation: portrait)'?portrait:true});
press('Enter');click('start');assert.equal(launcher.dataset.screen,'title');
portrait=false;
press('Enter');assert.equal(launcher.dataset.screen,'menu');
assert(launcher.innerHTML.includes('MANAGER CAREER'));assert(launcher.innerHTML.includes('data-mode="franchise" aria-pressed="true"'));
click('mode:career');assert(launcher.innerHTML.includes('role="dialog"'));press('Escape');assert(!launcher.innerHTML.includes('role="dialog"'));
swipe(launchEvents,-180);assert(launcher.innerHTML.includes('ROSTER VAULT'));
swipe(launchEvents,-180);assert(launcher.innerHTML.includes('LOCAL SAVE'));
swipe(launchEvents,180);assert(launcher.innerHTML.includes('ROSTER VAULT'));
press('e');assert(launcher.innerHTML.includes('LOCAL SAVE'));
click('favorite:menu');click('filter:AL');click('choose:12');click('confirm-favorite');
assert.equal(launcher.dataset.screen,'menu');assert.equal(JSON.parse(storage.get('bd27-profile-v1')).favoriteTeam,12);assert.equal(theme.launcher['--club'],'#005C5C');
const saves=await import('./franchise-saves.mjs?v=0.10.6');
const engine=await import('./engine.mjs?v=0.10.6');
const legacy=engine.createLeague(42,0);storage.set('bd27-save-v1',JSON.stringify(legacy));
click('tab:play');click('mode:franchise');assert.equal(launcher.dataset.screen,'career-setup');assert(launcher.innerHTML.includes('계속하기'));assert(launcher.innerHTML.includes('새로 시작하기'));
click('career-continue');assert(launcher.innerHTML.includes('Boston Red Sox'));assert(launcher.innerHTML.includes('career-load:legacy'));
click('career-back');click('career-new');assert(launcher.innerHTML.includes('SELECT CLUB'));
click('career-team:1');click('career-confirm-team');assert(launcher.innerHTML.includes('MANAGER SETUP'));
launchEvents.input({target:{dataset:{managerField:'name'},value:'테스트 감독'}});click('career-toggle:unlimitedBudget');assert(launcher.innerHTML.includes('aria-label="예산 무제한" aria-checked="true"'));
assert(!launcher.innerHTML.includes('career-roster:'));click('career-start');await until(()=>launcher.hidden&&!app.hidden);assert(app.innerHTML.includes('New York Yankees'));assert.equal(theme.app['--club'],'#005C5C');
portrait=true;franchiseClick('sim:1');assert(app.innerHTML.includes('bd-franchise-hub'));assert(!app.innerHTML.includes('경기 시뮬레이션 중'));
portrait=false;franchiseClick('sim:1');await new Promise(r=>setTimeout(r,15));
const normal=saves.listSaves().find(s=>s.id!=='legacy');assert.equal(normal.teamId,1);assert.equal(saves.loadSave(normal.id).managerCareer.profile.name,'테스트 감독');assert.equal(normal.day,1);assert.equal(normal.options.unlimitedBudget,true);assert.equal(saves.loadSave(normal.id).rosterData.type,'mlb');assert(saves.loadSave(normal.id).teams.every(t=>t.roster.every(p=>p.mlbId||p.realReserve)&&t.roster.every(p=>!p.injury)));
assert.equal(saves.loadSave('legacy').day,0);
franchiseClick('mainmenu');assert(!launcher.hidden&&app.hidden);
assert(launcher.innerHTML.includes('MANAGE CAREERS'));assert(launcher.innerHTML.includes('New York Yankees'));
click('mode:franchise');click('career-new');click('career-league:NL');click('career-team:25');click('career-confirm-team');click('career-toggle:fantasyDraft');click('career-toggle:unlimitedBudget');click('career-start');await until(()=>launcher.innerHTML.includes('draft-pick:'));
assert(launcher.innerHTML.includes('FANTASY DRAFT'));const playerId=launcher.innerHTML.match(/draft-pick:(\d+)/)[1];click('draft-pick:'+playerId);assert(launcher.innerHTML.includes('1/26'));click('draft-complete');
assert(launcher.hidden&&!app.hidden);const all=saves.listSaves();assert.equal(all.length,3);
const drafted=all.find(s=>s.options.fantasyDraft);assert.equal(drafted.teamId,25);assert.equal(drafted.options.unlimitedBudget,true);assert.equal(saves.loadSave(drafted.id).rosterData.type,'mlb');assert(saves.loadSave(drafted.id).teams[25].roster.some(p=>p.id===Number(playerId)));
franchiseClick('mainmenu');click('mode:franchise');click('career-continue');click('career-load:'+normal.id);assert(app.innerHTML.includes('New York Yankees'));assert.equal(saves.loadSave(normal.id).day,1);
swipe(appEvents,-180);assert(app.innerHTML.includes('data-page="career"'));franchiseClick('manager-open:profile');assert(app.innerHTML.includes('감독 연봉'));franchiseClick('manager:tab:jobs');assert(app.innerHTML.includes('감독 시장 공석'));franchiseClick('back');swipe(appEvents,180);assert(app.innerHTML.includes('data-page="home"'));franchiseClick('section:manage');assert(app.innerHTML.includes('dy-hub-grid'));assert(!app.innerHTML.includes('FARM SYSTEM'));franchiseClick('nav:operations');assert(app.innerHTML.includes('CLUB OPERATIONS'));franchiseClick('dy-ops:training');assert(app.innerHTML.includes('PLAYER TRAINING'));franchiseClick('dy-ops:scouting');assert(app.innerHTML.includes('SCOUTING REPORTS'));franchiseClick('back');franchiseClick('section:league');franchiseClick('nav:world');assert(app.innerHTML.includes('KBO LEAGUE'));franchiseClick('dy-world:NPB');assert(app.innerHTML.includes('NIPPON PROFESSIONAL BASEBALL'));franchiseClick('back');franchiseClick('nav:legacy');assert(app.innerHTML.includes('LEAGUE ARCHIVE'));franchiseClick('dy-tab:awards');assert(app.innerHTML.includes('정규 시즌 종료 후'));franchiseClick('back');franchiseClick('section:manage');franchiseClick('nav:development');assert(app.innerHTML.includes('PLAYER DEVELOPMENT'));franchiseClick('life-scope:MLB');assert(app.innerHTML.includes('Δ OVR'));franchiseClick('back');franchiseClick('nav:injury');assert(app.innerHTML.includes('INJURED LIST'));franchiseClick('back');franchiseClick('nav:roster');assert(app.innerHTML.includes('ROOKIE')&&app.innerHTML.includes('ORGANIZATION ROSTER'));assert(!app.innerHTML.includes('data-action="roster-level:'));const org=saves.loadSave(normal.id).teams[1],{rosterPosition}=await import('./management.mjs?v=0.10.6');const prospect=org.farm.find(p=>p.minorTeamId&&p.pos==='SP');franchiseClick('filter:'+rosterPosition(org,prospect));franchiseClick('roster-select:'+prospect.id);assert(app.innerHTML.includes('roster-affiliate-manage:'+prospect.minorTeamId));franchiseClick('roster-affiliate-manage:'+prospect.minorTeamId);assert(app.innerHTML.includes('STARTING LINEUP'));franchiseClick('roster-mode:roster');assert(app.innerHTML.includes('ORGANIZATION ROSTER'));franchiseClick('back');
franchiseClick('mainmenu');assert.equal(JSON.parse(storage.get('bd27-profile-v1')).favoriteTeam,12);
// The delete button is separate from load and cannot erase a save without the
// exact Korean confirmation. Cancel, ESC and IME composition preserve up to
// that instant. Test both modern slots and the legacy single-slot save.
click('mode:franchise');click('career-continue');
assert(launcher.innerHTML.includes('career-delete:'+normal.id));
const unaffected=storage.get('bd27-franchise-slot-v2:'+drafted.id),profileBefore=storage.get('bd27-profile-v1');
const textEntry=(value,type='input',isComposing=false)=>launchEvents[type]({type,isComposing,target:{id:'bd-delete-word',value}});
click('career-delete:'+normal.id);assert(launcher.innerHTML.includes('저장 데이터 삭제'));assert(launcher.innerHTML.includes('data-bd-action="delete-confirm" disabled'));
click('delete-confirm');assert(saves.loadSave(normal.id));
textEntry('삭제 ');click('delete-confirm');assert(saves.loadSave(normal.id));
textEntry('삭제');click('delete-cancel');assert(saves.loadSave(normal.id));
click('career-delete:'+normal.id);textEntry('삭제');press('Escape');assert(saves.loadSave(normal.id));assert(!launcher.innerHTML.includes('bd-delete-dialog'));
click('career-delete:'+normal.id);textEntry('삭','compositionstart',true);textEntry('삭제','input',true);click('delete-confirm');assert(saves.loadSave(normal.id));
textEntry('삭제','compositionend');click('delete-confirm');assert.throws(()=>saves.loadSave(normal.id));assert(!storage.has('bd27-franchise-slot-v2:'+normal.id));
assert.equal(storage.get('bd27-franchise-slot-v2:'+drafted.id),unaffected);assert.equal(storage.get('bd27-profile-v1'),profileBefore);assert(saves.loadSave('legacy'));
assert.throws(()=>saves.saveCareer(normal.id,legacy),/삭제/);
click('career-delete:legacy');textEntry('삭제');click('delete-confirm');assert(!storage.has('bd27-save-v1'));assert.equal(saves.listSaves().length,1);
click('career-delete:'+drafted.id);textEntry('삭제');click('delete-confirm');assert.equal(saves.listSaves().length,0);assert(launcher.innerHTML.includes('저장된 데이터가 없습니다.'));
click('career-back');assert(launcher.innerHTML.includes('저장된 감독 커리어 없음'));click('career-back');

// Unified KBO career uses the same launcher and detail views.
click('tab:play');click('mode:franchise');click('career-new');click('career-league:KBO');click('career-team:37');click('career-confirm-team');click('career-start');await until(()=>launcher.hidden&&!app.hidden);
const kb=saves.listSaves().find(x=>x.league==='KBO');assert(kb);assert.equal(kb.teamId,7);assert(app.innerHTML.includes('한화 이글스'));
for(const id of ['nav:roster','nav:lineup','nav:rotation','nav:schedule','nav:league','nav:stats','market:fa','market:trades','market:contracts','nav:operations']){
 franchiseClick(id);assert(app.innerHTML.includes('bd-detail'));franchiseClick('back');
}
franchiseClick('nav:roster');franchiseClick('roster-league:MLB');assert(app.innerHTML.includes('40-MAN'));franchiseClick('roster-league:KBO');assert(app.innerHTML.includes('퓨처스'));franchiseClick('back');franchiseClick('play-next');await new Promise(r=>setTimeout(r,100));assert(saves.loadSave(kb.id).day>=1);assert(app.innerHTML.includes('GAME CENTER'));franchiseClick('mainmenu');
const returning=await import('./launcher.mjs?returning');await returning.ready;assert.equal(launcher.dataset.screen,'title');assert(launcher.innerHTML.includes('Julio Rodríguez'));assert(!launcher.innerHTML.includes('bd-title-profile'));assert(!launcher.innerHTML.includes('bd-patch-credit'));
press('Enter');press('Escape');assert.equal(launcher.dataset.screen,'title');
console.log('Launcher smoke tests passed: first visit, team choice, title, keyboard tabs, planned mode, franchise save, returning visit.');

