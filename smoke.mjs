import assert from 'node:assert/strict';
const events={},app={innerHTML:'',addEventListener:(name,fn)=>events[name]=fn};
const storage=new Map();let saved;globalThis.document={querySelector:s=>app};globalThis.window={scrollTo(){}};
globalThis.localStorage={get length(){return storage.size},key:i=>[...storage.keys()][i]??null,getItem:k=>storage.get(k)??null,setItem:(k,v)=>{storage.set(k,v);saved=JSON.parse(v).league||JSON.parse(v)}};
const {openFranchise}=await import('./app.mjs?v=0.11.0');const {createLeague}=await import('./engine.mjs?v=0.11.0');const {createSave}=await import('./franchise-saves.mjs?v=0.11.0');const slot=createSave(createLeague(2027,12));openFranchise(slot,12);
const click=action=>events.click({target:{closest:()=>({dataset:{action}})}});
const standalone=(view)=>{assert(app.innerHTML.includes('class="bd-detail" data-view="'+view+'"'));assert(!app.innerHTML.includes('class="side"'));assert(!app.innerHTML.includes('bd-hub-tabs'));assert(app.innerHTML.includes('data-action="back"'));};
const until=async condition=>{for(let i=0;i<100&&!condition();i++)await new Promise(r=>setTimeout(r,15));assert(condition());};
assert.equal(saved.userTeam,12);
assert(app.innerHTML.includes('PLAY NEXT GAME'));assert(app.innerHTML.includes('bd-home-match-layout'));
assert(app.innerHTML.includes('bd-match-starter'));assert(app.innerHTML.includes('CALENDAR'));
const assertMatchup=()=>{assert.equal((app.innerHTML.match(/class="bd-match-team-info"/g)||[]).length,2);assert.equal((app.innerHTML.match(/class="bd-match-photo-frame bd-starter-portrait"/g)||[]).length,2);assert(app.innerHTML.includes('class="bd-match-divider"><span class="bd-match-vs">VS</span></div>'));assert(app.innerHTML.includes('data-location="away"'));assert(app.innerHTML.includes('data-location="home"'));};
assertMatchup();
click('section:manage');assert(app.innerHTML.includes('PITCHING ROTATION'));assert(app.innerHTML.includes('ROSTER'));assert(app.innerHTML.includes('data-hub-card="nav:roster" aria-pressed="true"'));
click('nav:rotation');standalone('rotation');assert(app.innerHTML.includes('5인 선발 로테이션'));assert(!app.innerHTML.includes('선발 타순'));
click('back');assert(app.innerHTML.includes('data-page="manage"'));assert(app.innerHTML.includes('data-hub-card="nav:rotation" aria-pressed="true"'));
click('nav:lineup');standalone('lineup');assert(app.innerHTML.includes('선발 타순'));assert(!app.innerHTML.includes('5인 선발 로테이션'));click('back');
click('planned:BUDGET');standalone('planned');assert(app.innerHTML.includes('무제한 예산 · OFF'));click('back');
click('section:home');click('nav:pregame');standalone('pregame');assert(app.innerHTML.includes('GAME PREVIEW'));assert(app.innerHTML.includes('quick-start')&&app.innerHTML.includes('play-next'));assertMatchup();
assert.equal(saved.day,0);click('play-next');await until(()=>saved.day===1&&app.innerHTML.includes('data-view="game"'));
standalone('game');assert(app.innerHTML.includes('스코어보드'));assert(saved.lastGame);assert(!app.innerHTML.includes('경기 진행 완료'));assert(app.innerHTML.includes('타자 기록'));assert(app.innerHTML.includes('투수 기록'));assert(app.innerHTML.includes('RBI'));assert(app.innerHTML.includes('game-team:0'));assert(app.innerHTML.includes('gc-w'));assert(app.innerHTML.includes('gc-l'));click('game-team:0');assert(app.innerHTML.includes('data-action="game-team:0" class="active"'));click('game-team:1');assert(app.innerHTML.includes('data-action="game-team:1" class="active"'));click('back');assert(app.innerHTML.includes('data-page="home"'));
for(const view of ['dashboard','roster','lineup','rotation','league','stats','schedule','game','settings']){click('nav:'+view);standalone(view);click('back');assert(app.innerHTML.includes('bd-franchise-hub'));}
click('nav:game');click('game:pitch');assert(app.innerHTML.includes('투구 추적'));click('back');
click('nav:roster');click('player:1200');assert(app.innerHTML.includes('선수 프로필'));click('close');click('back');
click('section:manage');click('nav:lineup');const first=saved.teams[12].lineup[0];click('lineup-select:'+first);const target=saved.teams[12].lineup[1];click('lineup-select:'+target);assert.equal(saved.teams[12].lineup[0],first);click('swap-confirm:'+target);assert.equal(saved.teams[12].lineup[1],first);click('back');
click('section:home');click('nav:dashboard');click('nav:league');click('back');standalone('dashboard');click('back');assert(app.innerHTML.includes('data-page="home"'));
// Next-game progression must skip a scheduled off day without skipping the user's next game.
const off=createLeague(2027,12);const nextDay=off.schedule.findIndex(d=>!d.some(g=>g.away===12||g.home===12));assert(nextDay>=0);off.day=nextDay;
const expected=off.schedule.findIndex((d,i)=>i>=nextDay&&d.some(g=>g.away===12||g.home===12));assert(expected>nextDay);openFranchise(createSave(off),12);
click('nav:pregame');click('play-next');await until(()=>saved.day===expected+1&&app.innerHTML.includes('data-view="game"'));assert.equal(saved.lastGame.day,expected);assert.equal(saved.teams[12].games.length,1);
// Both home and away results must say VS, with venue retained separately.
const display=createLeague(2027,11);
display.teams[11].games=[{day:0,opponent:13,home:false,rs:4,ra:2},{day:1,opponent:25,home:true,rs:3,ra:2}];
openFranchise(createSave(display),11);assertMatchup();
click('nav:dashboard');assert(app.innerHTML.includes('VS Athletics <small class="sub">· 원정</small>'));assert(app.innerHTML.includes('VS Dodgers <small class="sub">· 홈</small>'));assert(!app.innerHTML.includes('>@ '));
console.log('Independent franchise screens, navigation, next game, off-day progression, actions and both VS venues passed (mock DOM).');
