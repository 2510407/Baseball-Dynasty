// A live game runs on a private copy. The saved career is committed only after
// the complete shared MLB/KBO date. Persist the commands, not a generator stack.
import {advanceDaySteps} from './engine.mjs?v=0.11.3';
import {advancePostseasonSteps,marketTick} from './transactions.mjs?v=0.11.3';
import {controlledLeague,isKboControl} from './universe.mjs?v=0.11.3';
import {nextPostseasonFixture} from './postseason.mjs?v=0.11.3';
export function quickFixture(root){
 const l=controlledLeague(root),kind=isKboControl(root)?'KBO':'MLB',post=root.market.phase==='playoffs';
 if(post){const f=nextPostseasonFixture(kind==='KBO'?l.postseason:root.market.postseason,l.userTeam);return f&&{...f,kind,post,teamId:l.userTeam};}
 if(root.market.phase!=='regular')return null;
 for(let day=l.day;day<l.schedule.length;day++){const f=l.schedule[day].find(g=>g.away===l.userTeam||g.home===l.userTeam);if(f)return {...f,day,kind,post,teamId:l.userTeam};}
 return null;
}
const dayOf=l=>l.market.phase==='playoffs'?l.market.playoffDay:l.day;
export function validateQuickCommand(s,c){
 if(!s||!c)return false;
 const q=s.choices;
 switch(c.type){
 case 'next':case 'auto':return true;
 case 'steal':case 'bunt':case 'ibb':return Boolean(q[c.type]);
 case 'pitcher':return q.pitchers.some(p=>p.id===c.id);
 case 'pinch':return q.bench.some(p=>p.id===c.id);
 case 'runner':return Number.isInteger(c.base)&&q.runners[c.base]?.some(p=>p.id===c.id);
 default:return false;
 }
}
function build(root,meta,commands){
 const work=structuredClone(root);delete work.quickManage;
 const iterator=meta.post?advancePostseasonSteps(work,1,true,true):advanceDaySteps(work,meta.kind);
 const first=iterator.next();
 if(first.done||first.value.away!==meta.away||first.value.home!==meta.home||first.value.day!==meta.day)throw Error('진행할 경기와 저장된 일정이 다릅니다.');
 const s={work,meta,state:first.value,done:false,step(c){
  if(this.done||!validateQuickCommand(this.state,c))return false;
  let next=iterator.next(c);
  if(!next.done&&next.value.gameComplete){this.finalState=next.value;next=iterator.next();if(!next.done)throw Error("경기 종료 상태 오류");}
  this.meta.commands.push({...c});this.done=next.done;this.state=next.done?null:next.value;
  if(this.done&&!meta.post)marketTick(work);
  return true;
 }};
 for(const c of commands){if(!s.step(c))throw Error('저장된 경기 명령을 복원할 수 없습니다.');}
 root.quickManage=meta;return s;
}
export function startQuickManage(root){
 if(root.quickManage)return resumeQuickManage(root);
 const f=quickFixture(root);if(!f||f.day!==dayOf(root))throw Error('경기 날짜를 먼저 진행하세요.');
 return build(root,{version:1,season:root.season,day:f.day,kind:f.kind,teamId:f.teamId,post:f.post,away:f.away,home:f.home,commands:[]},[]);
}
export function resumeQuickManage(root){
 const m=root.quickManage,f=quickFixture(root);
 if(!m||m.version!==1||!f||m.season!==root.season||m.day!==dayOf(root)||['day','kind','teamId','post','away','home'].some(k=>m[k]!==f[k])||!Array.isArray(m.commands)||m.commands.length>20000)throw Error('저장된 경기 정보가 현재 일정과 다릅니다.');
 return build(root,{...m,commands:[]},m.commands);
}
