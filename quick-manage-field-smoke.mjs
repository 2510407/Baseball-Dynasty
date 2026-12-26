import assert from 'node:assert/strict';
import {renderQuickManage} from './quick-manage-ui.mjs?v=0.11.0.1';
import {createLeague,advanceDay} from './engine.mjs?v=0.11.0';
import {ensureUniverse,controlledLeague} from './universe.mjs?v=0.11.0';
import {upgradeTransactions,marketTick} from './transactions.mjs?v=0.11.0';
import {quickFixture,startQuickManage} from './quick-manage.mjs?v=0.11.0';
for(const kind of ['MLB','KBO']){
 const l=createLeague(631,0);upgradeTransactions(l);ensureUniverse(l,{control:{league:kind,teamId:0}});
 const f=quickFixture(l);while(l.day<f.day){advanceDay(l);marketTick(l);}
 const session=startQuickManage(l),active=controlledLeague(l),teams=[active.teams[f.away],active.teams[f.home]];
 const opts={abbr:t=>t.abbr,mark:t=>'<span class="teammark">'+t.abbr+'</span>',name:t=>t.name,date:'2027-03-30'};
 let occupied=false,offense=false,defense=false;
 for(let i=0;!session.done&&i<120;i++){
  const s=session.state,html=renderQuickManage(s,teams,opts);
  assert(html.includes('qm-scoreboard')&&html.includes('qm-field-players')&&html.includes('qm-main-actions')&&html.includes('qm-feed'));
  assert(!html.includes('class="qm-drawer"'));assert(!html.includes('NaN'));
  assert.equal((html.match(/class="qm-fielder qm-fielder-/g)||[]).length,8);
  assert.equal((html.match(/class="qm-base qm-base-\d occupied"/g)||[]).length,s.bases.filter(Boolean).length);
  assert.equal((html.match(/class="qm-player-card qm-runner/g)||[]).length,s.bases.filter(Boolean).length);
  if(s.bases.some(Boolean))occupied=true;
  if(s.userSide===s.side){offense=true;assert(html.includes('우리 팀 공격'));}
  else{defense=true;assert(html.includes('우리 팀 수비'));}
  const tactics=renderQuickManage(s,teams,{...opts,panel:'intervene'});
  for(const key of ['steal','bunt','ibb']){
   const tag=tactics.match(new RegExp('<button[^>]*data-action="qm:'+key+'"[^>]*>'))?.[0];assert(tag);assert.equal(tag.includes('disabled'),!s.choices[key]);
  }
  assert(session.step({type:'auto'}));
 }
 assert(occupied&&offense&&defense);
 console.log(kind,'field labels, pitcher/batter/on-deck, occupied base markers and context-sensitive tactics passed');
}
