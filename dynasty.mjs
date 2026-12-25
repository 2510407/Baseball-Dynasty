// Long-running franchise state; only simulated seasons count toward awards and records.
import {estimatedWAR} from './game-records.mjs?v=0.10.1';
import {fieldPositions,fitsPosition,ensureClubManagement} from './club-management.mjs?v=0.10.1';
import {ensureWorld,worldTick,rolloverWorld} from './world-leagues.mjs?v=0.10.1';
const pit=p=>['SP','RP'].includes(p.pos),cap=(n,a,b)=>Math.max(a,Math.min(b,n));
const members=t=>[...t.roster,...(t.reserve||[]),...(t.farm||[])];
const rng=seed=>{let a=seed>>>0;return()=>{a=(a+0x6d2b79f5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};};
const rand=(l,id,salt)=>rng((l.seed^Math.imul(l.season,104729)^Math.imul(id,2654435761)^salt)>>>0);
const war=p=>estimatedWAR(p),stat=(p,k)=>Number(p.stats?.[k])||0;
export const STAFF_ROLES=['Manager','Hitting Coach','Pitching Coach','Scout'];
const first=['Alex','Daniel','Rafael','Mateo','Ken','Marcus','Sam','Jordan','Luis','Theo','Evan','Tomas'];
const last=['Hayes','Parker','Lee','Vega','Mendez','Reyes','Brooks','Morgan','Cole','Wells','Bennett','Diaz','Ross'];
function coach(l,team,role,index){const i=STAFF_ROLES.indexOf(role),r=rand(l,team*341+i*31+index,0x331),rating=Math.round(55+r()*34);return {id:`${l.season}-${team}-${i}-${index}`,name:first[Math.floor(r()*first.length)]+' '+last[Math.floor(r()*last.length)],role,rating,salary:Math.round((180000+Math.pow(rating-45,1.7)*2300)/10000)*10000,end:l.season+2};}
export function ensureDynasty(l){
 let changed=false;
 if(!l.dynasty?.version){l.dynasty={version:1,awards:[],allStars:[],retired:[],hall:[],records:{},news:[],tradeBlock:[],startYear:l.season};changed=true;}
 for(const t of l.teams){if(!t.staff){t.staff=STAFF_ROLES.map(role=>coach(l,t.id,role,0));changed=true;}if(!t.retiredNumbers){t.retiredNumbers=[];changed=true;}}
 return ensureWorld(l)||changed;
}
export const staffCost=t=>(t.staff||[]).reduce((n,s)=>n+s.salary,0);
export function staffCandidates(l,role){ensureDynasty(l);return (role!=='Manager'||!l.managerCareer)&&STAFF_ROLES.includes(role)?Array.from({length:4},(_,i)=>coach(l,l.userTeam,role,i+1)):[];}
export function hireStaff(l,role,id,currentPayroll){
 ensureDynasty(l);if(role==='Manager'&&l.managerCareer)return {ok:false,reason:'현재 감독은 플레이어입니다.'};const t=l.teams[l.userTeam],old=t.staff.find(s=>s.role===role),candidate=staffCandidates(l,role).find(s=>s.id===id);
 if(!old||!candidate||old.id===id)return {ok:false,reason:'코치 후보를 선택하세요.'};
 if(!l.options?.unlimitedBudget&&currentPayroll+candidate.salary-old.salary>t.budget+(t.cashBalance||0))return {ok:false,reason:'구단 예산이 부족합니다.'};
 t.staff=t.staff.map(s=>s.role===role?candidate:s);news(l,'STAFF',candidate.name+' · '+role+' 부임',t.id);return {ok:true,reason:candidate.name+' 영입 완료'};
}
export function coachBonus(t,p){const s=(t.staff||[]).find(x=>x.role===(pit(p)?'Pitching Coach':'Hitting Coach'));return ((s?.rating||65)-65)*.009;}
export const TRAINING={balanced:'균형',contact:'컨택',power:'파워',discipline:'선구안',speed:'주력',fielding:'수비',stuff:'구위',command:'제구',movement:'무브먼트',stamina:'스태미나'};
export function contractMood(p){const c=p.contract;if(!c||!['guaranteed','arb','control'].includes(c.status)||(c.service||0)<516)return '안정';const expected=Math.max(780000,Math.min(55000000,780000+Math.pow(Math.max(0,p.ovr-56),2)*21000*(p.pos==='RP'?.64:1)));const ratio=(c.salary||0)/expected;return ratio<.53&&p.ovr>=72?'계약 불만':ratio>1.05?'만족':'안정';}
export function morale(p,t){const s=p.stats||{},games=t.W+t.L,roster=t.roster.includes(p);let v=72;if(p.injury)v-=12;const contract=contractMood(p);if(contract==='계약 불만')v-=14;else if(contract==='만족')v+=4;if(roster&&games>25){const expected=pit(p)?(p.pos==='SP'?games*.17:games*.26):games*2.1,actual=pit(p)?s.G||0:s.PA||0;v+=cap((actual-expected)/Math.max(1,expected)*19,-20,12);}if(games>20)v+=Math.round((t.W/games-.5)*24);if(roster)v+=cap(war(p)*2,-8,12);if(t.staff?.length)v+=Math.round(((t.staff.find(s=>s.role==='Manager')?.rating||65)-65)*.20);return cap(Math.round(v),25,100);}
export function setTraining(l,id,focus){ensureDynasty(l);const p=members(l.teams[l.userTeam]).find(p=>p.id===id);if(!p||!Object.hasOwn(TRAINING,focus)||focus!=='balanced'&&!(pit(p)?['stuff','command','movement','stamina']:['contact','power','discipline','speed','fielding']).includes(focus))return false;if(focus==='balanced')delete p.trainingFocus;else p.trainingFocus=focus;return true;}
export function scoutReport(l,p){const s=l.teams[l.userTeam].staff.find(s=>s.role==='Scout'),r=rand(l,p.id,0x491),error=Math.max(2,Math.round((100-(s?.rating||65))*.18)),center=cap(p.potential+Math.round((r()-.5)*error),p.ovr,99);return {low:Math.max(p.ovr,center-error),high:Math.min(99,center+error),confidence:Math.round(100-error*6),rating:s?.rating||65};}
export function toggleTradeBlock(l,id){ensureDynasty(l);const p=members(l.teams[l.userTeam]).find(p=>p.id===id);if(!p)return false;const arr=l.dynasty.tradeBlock;if(arr.includes(id))l.dynasty.tradeBlock=arr.filter(x=>x!==id);else{if(arr.length>=12)return false;arr.push(id);}return true;}
export function news(l,kind,title,team=null){l.dynasty.news.unshift({year:l.season,day:l.day,kind,title,team});if(l.dynasty.news.length>100)l.dynasty.news.length=100;}
const summary=(p,team,value,label)=>[p.id,p.name,team,p.primaryPos||p.pos,Math.round(value*1000)/1000||0,label];
const row=(p,t)=>({p,t});
function leaguePool(l,group){const own=l.teams.filter(t=>t.league===group).flatMap(t=>members(t).filter(p=>stat(p,'PA')||stat(p,'IPouts')).map(p=>row(p,t.id)));return own.concat(l.market.freeAgents.filter(p=>l.teams[p.formerTeam]?.league===group&&(stat(p,'PA')||stat(p,'IPouts'))).map(p=>row(p,p.formerTeam)));}
const rank=(xs,f)=>xs.slice().sort((a,b)=>f(b.p)-f(a.p)||b.p.ovr-a.p.ovr||a.p.id-b.p.id);
function awardGroup(l,group){
 const list=leaguePool(l,group),bats=list.filter(x=>!pit(x.p)),arms=list.filter(x=>pit(x.p)),pitch=arms.filter(x=>stat(x.p,'IPouts')>=270),rook=list.filter(x=>(x.p.contract?.service||0)<172&&!(x.p.career||[]).some(y=>y.stats.PA>=130||y.stats.IPouts>=150)),aw=[];
 const award=(type,arr,score,label,f=score)=>{const x=rank(arr,score)[0];if(x)aw.push([type,...summary(x.p,x.t,f(x.p),label)]);};
 award('MVP',list,war,'WAR');award('CY YOUNG',pitch.length?pitch:arms,p=>war(p)+stat(p,'IPouts')/900,'WAR',war);award('ROOKIE OF THE YEAR',rook,war,'WAR');
 award('RELIEVER OF THE YEAR',arms.filter(x=>stat(x.p,'GS')<=5&&stat(x.p,'IPouts')>=75),p=>war(p)+stat(p,'SV')*.045+stat(p,'HLD')*.018,'SV',p=>stat(p,'SV'));
 for(const pos of fieldPositions.filter(p=>p!=='DH')){const at=bats.filter(x=>stat(x.p,'PA')>=280&&(x.p.primaryPos||x.p.pos)===pos);award('GOLD GLOVE · '+pos,at,p=>(stat(p,'FC')?100*(1-stat(p,'FE')/stat(p,'FC')):90)+Math.min(4,stat(p,'FC')/160)+(p.skills?.fielding||50)*.045,'FLD%',p=>stat(p,'FC')?100*(1-stat(p,'FE')/stat(p,'FC')):0);}
 return aw;
}
export function recordAwards(l){ensureDynasty(l);if(l.dynasty.awards.some(x=>x.year===l.season))return;const groups=['American','National'].map(g=>({league:g,awards:awardGroup(l,g)}));l.dynasty.awards.push({year:l.season,groups});for(const g of groups){const m=g.awards.find(a=>a[0]==='MVP');if(m)news(l,'AWARD',g.league+' MVP · '+m[2],m[3]);}
 const list=l.teams.flatMap(t=>members(t).map(p=>row(p,t.id))).concat(l.market.freeAgents.filter(p=>l.teams[p.formerTeam]).map(p=>row(p,p.formerTeam)));
 const items=[['HR',p=>stat(p,'HR')],['H',p=>stat(p,'H')],['RBI',p=>stat(p,'RBI')],['SB',p=>stat(p,'SB')],['K',p=>stat(p,'KA')],['W',p=>stat(p,'W')],['SV',p=>stat(p,'SV')],['WAR',war]];
 for(const [key,score] of items){const x=rank(list,score)[0];if(x&&score(x.p)>0&&(!l.dynasty.records[key]||score(x.p)>l.dynasty.records[key][0]))l.dynasty.records[key]=[Math.round(score(x.p)*100)/100,x.p.name,x.t,l.season];}
}
function allStarRoster(l,group){
 const candidates=l.teams.filter(t=>t.league===group).flatMap(t=>t.roster.filter(p=>!p.injury).map(p=>row(p,t.id))),bats=rank(candidates.filter(x=>!pit(x.p)),p=>war(p)+p.ovr*.015),arms=rank(candidates.filter(x=>pit(x.p)),p=>war(p)+p.ovr*.015),used=new Set(),lineup=[];
 for(const pos of fieldPositions){const x=bats.find(x=>!used.has(x.p.id)&&fitsPosition(x.p,pos))||bats.find(x=>!used.has(x.p.id));if(!x)return null;used.add(x.p.id);lineup.push(x);}
 const bench=bats.filter(x=>!used.has(x.p.id)).slice(0,4),sp=arms.filter(x=>x.p.pos==='SP').slice(0,5),relief=arms.filter(x=>!sp.includes(x)).slice(0,8);
 if(sp.length<5||relief.length<8||bench.length<4)return null;
 return {lineup,bench,sp,relief,all:[...lineup,...bench,...sp,...relief]};
}
export function runAllStar(l,simulateGame,random,force=false){
 ensureDynasty(l);if(!force&&l.day<Math.round(l.schedule.length*.55)||l.dynasty.allStars.some(a=>a.year===l.season))return false;
 const rosters=['American','National'].map(g=>allStarRoster(l,g));if(rosters.some(x=>!x))return false;
 const r=random(l.seed^Math.imul(l.season,76211)^0x6332),teams=rosters.map((v,id)=>{const t={id,abbr:id?'NL':'AL',name:id?'National League':'American League',roster:v.all.map(x=>structuredClone(x.p)),lineup:v.lineup.map(x=>x.p.id),lineupPositions:fieldPositions.slice(),rotation:v.sp.map(x=>x.p.id),rotationIndex:0,W:0,L:0,RS:0,RA:0,streak:0,games:[]};for(const p of t.roster){p.fatigue=0;}ensureClubManagement(t);return t;});
 const g=simulateGame({teams,day:l.day,userTeam:0,recordVersion:2,recordingSinceDay:0},{away:0,home:1},r,false);
 const entries=rosters.map((v,i)=>({league:i?'NL':'AL',players:v.all.map(x=>summary(x.p,x.t,war(x.p),'WAR'))}));
 const derby=rank(rosters.flatMap(v=>v.all.filter(x=>!pit(x.p))),p=>stat(p,'HR')+(p.skills.power||50)*.08).slice(0,8);
 const hr=p=>{let n=0;for(let i=0;i<36;i++)if(r()<cap(.20+(p.skills.power||50)*.0042,.25,.68))n++;return n;};let contestants=derby.map(x=>({name:x.p.name,id:x.p.id,team:x.t,rounds:[]})),current=contestants.slice();
 while(current.length>1){let next=[];for(let i=0;i<current.length;i+=2){const a=current[i],b=current[i+1];if(!b){next.push(a);continue;}let x=hr(derby.find(d=>d.p.id===a.id).p),y=hr(derby.find(d=>d.p.id===b.id).p);if(x===y){if(r()<.5)x++;else y++;}a.rounds.push(x);b.rounds.push(y);next.push(x>y?a:b);}current=next;}
 const winner=g.score[0]>g.score[1]?0:1,top=g.bats[winner].slice().sort((a,b)=>(b.hr*3+b.rbi+b.h+b.r)-(a.hr*3+a.rbi+a.h+a.r))[0];
 l.dynasty.allStars.push({year:l.season,day:l.day,score:g.score,line:g.line,hits:g.hits,mvp:top?.name||'—',rosters:entries,derby:contestants,derbyWinner:current[0]?.name||'—'});
 news(l,'ALL-STAR',(winner===0?'AL':'NL')+' '+g.score[winner]+'–'+g.score[1-winner]+' 올스타전 승리 · MVP '+(top?.name||'—'));return true;
}
export function careerTotals(p){
 const totals={G:0,PA:0,H:0,HR:0,RBI:0,SB:0,IPouts:0,KA:0,W:0,SV:0,WAR:0};
 for(const y of p.career||[]){for(const k of Object.keys(totals))if(k!=='WAR')totals[k]+=Number(y.stats?.[k])||0;totals.WAR+=war({...p,stats:y.stats});}
 totals.WAR=Math.round(totals.WAR*10)/10||0;return totals;
}
const statKeys=['G','PA','H','HR','RBI','SB','IPouts','KA','W','SV','WAR'];
const archive=(p,l,t)=>{const total=careerTotals(p);if(!total.G&&!total.IPouts&&!total.PA)return;const yrs=(p.career||[]).map(x=>x.year),team=t?.id??p.formerTeam??p.career?.at(-1)?.team??null,awardCount=l.dynasty.awards.reduce((s,y)=>s+y.groups.reduce((x,g)=>x+g.awards.filter(a=>a[1]===p.id&&['MVP','CY YOUNG'].includes(a[0])).length,0),0);l.dynasty.retired.push([p.id,p.name,p.primaryPos||p.pos,p.age,l.season,yrs[0]||l.season,team,statKeys.map(k=>total[k]),awardCount]);if(total.WAR>=18||awardCount||t?.id===l.userTeam)news(l,'RETIREMENT',p.name+' 은퇴 · WAR '+total.WAR,team);};
export const retiredTotals=entry=>Object.fromEntries(statKeys.map((k,i)=>[k,entry[7][i]||0]));
function considerNumber(l,p,t){const club=t||l.teams[p.formerTeam];if(!club||!Number.isInteger(Number(p.number))||Number(p.number)<0||Number(p.number)>99||p.number==null||p.number==='')return;const number=Number(p.number),seasons=(p.career||[]).filter(y=>y.team===club.id),total=seasons.reduce((n,y)=>n+war({...p,stats:y.stats}),0);if(seasons.length<5||total<25||club.retiredNumbers.some(x=>x[0]===number))return;club.retiredNumbers.push([number,p.name,l.season,p.id]);news(l,'RETIRED NUMBER',club.abbr+' · #'+number+' '+p.name+' 영구결번',club.id);}
function enforceRetiredNumbers(l){for(const t of l.teams){if(!t.retiredNumbers?.length)continue;const blocked=new Set(t.retiredNumbers.map(x=>x[0])),used=new Set(t.roster.map(p=>Number(p.number)));for(const p of t.roster)if(p.number!=null&&blocked.has(Number(p.number))){let n=1;while(n<=99&&(used.has(n)||blocked.has(n)))n++;if(n<=99){p.number=n;used.add(n);}}}}
export function retirePlayers(l){
 ensureDynasty(l);const seen=new Set(l.dynasty.retired.map(x=>x[0]));let count=0;
 const should=(p,active)=>{const age=p.age||27,gap=p.potential-p.ovr,r=rand(l,p.id,0x6001)();if(age>=45)return true;if(p.contract?.status==='minor')return age>=32&&p.ovr<64||age>=28&&p.ovr<51&&gap<10&&r<.45;if(age<34)return false;if(p.contract?.status==='guaranteed'&&p.contract.endYear>=l.season+1&&age<42)return false;const chance=age>=42?.75:age>=39?.45:age>=36?.18:.045;return r<cap(chance+(p.ovr<62?.24:0)+(!active?.13:0)+(p.injury?.remaining>100?.13:0),.02,.97);};
 const take=(p,t,active)=>{if(!should(p,active))return false;if(!seen.has(p.id)){archive(p,l,t);considerNumber(l,p,t);seen.add(p.id);}count++;return true;};
 for(const t of l.teams){t.roster=t.roster.filter(p=>!take(p,t,true));t.reserve=t.reserve.filter(p=>!take(p,t,false));t.farm=t.farm.filter(p=>!take(p,t,false));}
 l.market.freeAgents=l.market.freeAgents.filter(p=>!take(p,null,false));
 // Only actual major-league careers are archived. The record is compact.
 for(const x of l.dynasty.retired){if(l.season+1-x[4]<5||l.dynasty.hall.some(v=>v[0]===x[0]))continue;const a=retiredTotals(x);if(a.WAR>=46||a.HR>=450||a.H>=2500||a.KA>=2500||a.W>=220||a.SV>=380||a.WAR>=35&&x[8]>=3){l.dynasty.hall.push([x[0],l.season+1]);news(l,'HALL OF FAME',x[1]+' 명예의 전당 헌액',x[6]);}}
 l.dynasty.tradeBlock=l.dynasty.tradeBlock.filter(id=>members(l.teams[l.userTeam]).some(p=>p.id===id));enforceRetiredNumbers(l);return count;
}
export function rolloverStaff(l,next){for(const t of l.teams)t.staff=t.staff.map(s=>s.end>=next?s:{...s,end:next+2});rolloverWorld(l,next);}
export function dynastyTick(l,simulateGame,random){ensureDynasty(l);worldTick(l);runAllStar(l,simulateGame,random);if(l.day%7===0)enforceRetiredNumbers(l);}
