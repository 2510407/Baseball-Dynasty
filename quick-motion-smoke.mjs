import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runnerMoves,planRunnerMotion,runnerAnchor} from './quick-motion.mjs?v=0.11.4';
import {renderQuickManage} from './quick-manage-ui.mjs?v=0.11.4';
import {createLeague,advanceDay} from './engine.mjs?v=0.11.4';
import {ensureUniverse,controlledLeague} from './universe.mjs?v=0.11.4';
import {upgradeTransactions,marketTick} from './transactions.mjs?v=0.11.4';
import {quickFixture,startQuickManage} from './quick-manage.mjs?v=0.11.4';
const p=id=>({id,name:'Player '+id,ovr:82,pos:'CF'}),a=p(1),b=p(2),c=p(3),d=p(4),empty=[null,null,null];
const runs=(...ids)=>new Set(ids),compact=m=>m.map(x=>[x.player.id,x.from,x.to,x.out,x.run]);
assert.deepEqual(compact(runnerMoves([a,b,c],empty,d,runs(1,2,3,4),'HR')),[[1,1,4,false,true],[2,2,4,false,true],[3,3,4,false,true],[4,0,4,false,true]]);
assert.deepEqual(compact(runnerMoves([a,b,c],[d,a,b],d,runs(3),'BB')),[[1,1,2,false,false],[2,2,3,false,false],[3,3,4,false,true],[4,0,1,false,false]]);
assert.deepEqual(compact(runnerMoves([a,null,null],empty,null,runs(),'CS')),[[1,1,2,true,false]]);
assert.deepEqual(compact(runnerMoves([a,b,null],[null,b,null],d,runs(),'DP')),[[1,1,2,true,false]]);
assert.deepEqual(runnerMoves([a,b,c],empty,d,runs(),'K'),[]);
const events=[{side:0,moves:runnerMoves([a,null,null],[null,a,null],null,runs(),'SB')},{side:0,moves:runnerMoves([null,a,null],[null,d,null],d,runs(1),'2B')}];
const plan=planRunnerMotion(events,{side:0,bases:[null,d,null]});
assert(plan.duration>650);assert.equal(plan.tracks.length,2);assert.deepEqual(plan.arrivals,[4]);
assert.equal(plan.tracks[1].arrived,true);assert.equal(plan.tracks[1].points.at(-1).opacity,1);assert.equal(plan.tracks[0].points.at(-1).opacity,0);
assert.deepEqual(plan.tracks[0].points.filter((k,i,x)=>!i||k.base!==x[i-1].base).map(k=>k.base),[1,2,3,4]);
assert.deepEqual(plan.tracks[1].points.filter((k,i,x)=>!i||k.base!==x[i-1].base).map(k=>k.base),[0,1,2]);
assert.deepEqual(runnerAnchor(0),runnerAnchor(4));
assert.equal(planRunnerMotion([],null).duration,0);
for(const kind of ['MLB','KBO']){
 const l=createLeague(631,0);upgradeTransactions(l);ensureUniverse(l,{control:{league:kind,teamId:0}});
 const f=quickFixture(l);while(l.day<f.day){advanceDay(l);marketTick(l);}
 const session=startQuickManage(l),cl=controlledLeague(l),teams=[cl.teams[f.away],cl.teams[f.home]],opts={abbr:t=>t.abbr,mark:t=>'<span class="teammark">'+t.abbr+'</span>',name:t=>t.name};
 let moves=0,runs=0,manualSteal=false;
 while(!session.done){
  const old=session.state,command=!manualSteal&&old.choices.steal?{type:'steal'}:{type:'auto'};
  if(command.type==='steal')manualSteal=true;
  assert(session.step(command));
  const frame=session.state||session.finalState,trace=frame?.runnerEvents||[];
  if(!frame)continue;
  const actual=trace.flatMap(e=>e.moves),runCount=actual.filter(m=>m.run).length;
  assert.equal(runCount,frame.score[0]+frame.score[1]-old.score[0]-old.score[1]);
  for(const m of actual){assert(m.to>m.from&&m.to<=4);assert(!m.run||m.to===4);assert(!(m.run&&m.out));}
  if(!actual.length)continue;
  moves+=actual.length;runs+=runCount;
  const motion=planRunnerMotion(trace,frame),html=renderQuickManage(frame,teams,{...opts,motion});
  assert(html.includes('qm-motion-layer')&&html.includes('@keyframes qm-run-path-0'));
  assert.equal((html.match(/data-moving-id=/g)||[]).length,motion.tracks.length);
  assert.equal((html.match(/data-runner-id=/g)||[]).length,frame.bases.filter(Boolean).length);
  for(const t of motion.tracks){
   const movingTags=html.match(new RegExp('<(?:button|div)[^>]*data-moving-id="'+t.player.id+'"[^>]*>','g'))||[];
   assert.equal(movingTags.length,1);
   if(t.arrived){
    assert(movingTags[0].includes('data-runner-id="'+t.player.id+'"'));
    assert(movingTags[0].includes('qm-runner-travel')&&!movingTags[0].includes('qm-arriving'));
    assert.equal(t.points.at(-1).opacity,1);
    assert.equal(t.points.at(-1).time,motion.duration);
   }else{
    assert(!movingTags[0].includes('data-runner-id='));
    assert.equal(t.points.at(-1).opacity,0);
   }
  }
  assert(html.includes('qm-rating'));assert(!html.includes('NaN'));
 }
 assert(moves>4&&manualSteal);
 console.log(kind,'trace moves',moves,'actual runs',runs,'manual steal, animation HTML and exact score reconciliation OK');
}
assert(readFileSync('quick-manage.css','utf8').includes('prefers-reduced-motion'));

assert.equal(runnerAnchor(2).y,43);
assert(readFileSync('quick-manage.css','utf8').includes('.qm-fielder-CF{left:50%;top:31.5%}'));
