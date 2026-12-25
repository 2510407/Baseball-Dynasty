// The manager owns a career, not a team. Club IDs are always league-qualified.
// The MLB root and the full KBO universe keep advancing in the same save.
const clamp=(x,a=0,b=100)=>Math.max(a,Math.min(b,x));
const round=x=>Math.round(clamp(x));
export const MANAGER_STYLES={balanced:'균형형',tactics:'전술형',development:'육성형',leadership:'선수 관리형',business:'단장형'};
const defaultProfile={name:'새 감독',age:38,nationality:'대한민국',style:'balanced'};
export function managerProfile(input={}){return {name:String(input.name||defaultProfile.name).trim().slice(0,32)||defaultProfile.name,age:clamp(Math.round(Number(input.age)||38),25,75),nationality:String(input.nationality||defaultProfile.nationality).trim().slice(0,24)||defaultProfile.nationality,style:Object.hasOwn(MANAGER_STYLES,input.style)?input.style:'balanced'};}
const key=(league,id)=>league+':'+id;
export const managerClub=(l,league,id)=>(league==='KBO'?l.kbo:l)?.teams?.[id];
const clubs=l=>[...l.teams.map(t=>({league:'MLB',team:t})),...(l.kbo?.teams||[]).map(t=>({league:'KBO',team:t}))];
const members=t=>[...t.roster,...(t.reserve||[]),...(t.farm||[])];
const pct=t=>(t.W+(t.T||0)*.5)/Math.max(1,t.W+t.L+(t.T||0));
const strength=t=>t.roster.reduce((s,p)=>s+p.ovr,0)/Math.max(1,t.roster.length);
const salaryTotal=(t,lg)=>lg==='KBO'?members(t).reduce((s,p)=>s+(p.salary||0),0):[...t.roster,...(t.reserve||[])].reduce((s,p)=>s+(p.contract?.salary||0),t.deadMoney||0)+(t.staff||[]).reduce((s,p)=>s+(p.salary||0),0);
const length=lg=>lg==='KBO'?144:162;
function target(l,lg,t){const peers=(lg==='KBO'?l.kbo:l).teams,avg=peers.reduce((s,c)=>s+strength(c),0)/peers.length;return Math.round(clamp(.5+(strength(t)-avg)*.012,.36,.64)*length(lg));}
function baseline(l,lg,t){const goal=target(l,lg,t);return {season:l.season,league:lg,teamId:t.id,targetWins:goal,startW:t.W,startL:t.L,startT:t.T||0,startedDay:l.day,payroll:salaryTotal(t,lg),young:Object.fromEntries(members(t).filter(p=>p.age<=26).map(p=>[p.id,p.ovr])),budget:t.budget};}
const fn=['민준','성훈','정우','현수','태민','도현','승재','준호','재원','건우'],sn=['김','박','이','최','정','강','한','서','장','윤'];
function aiName(l,lg,id,offset=0){if(lg==='MLB')return ['Alex','Daniel','Marcus','Jordan','Sam','Evan','Luis','Rafael'][(id+offset)%8]+' '+['Hayes','Parker','Wells','Mendez','Diaz','Cole','Reyes','Vega','Ross'][(id*3+offset)%9];return sn[(id+offset)%10]+fn[(id*3+offset)%10];}
const newAI=(l,lg,t,year=l.season)=>({id:key(lg,t.id)+':'+year,name:year===l.season&&lg==='MLB'?t.staff?.find(s=>s.role==='Manager')?.name||aiName(l,lg,t.id,year):aiName(l,lg,t.id,year),league:lg,teamId:t.id,start:year,end:year+1+(t.id%3===0?1:0),W:0,L:0,T:0,seasons:0,titles:0,awards:0,score:0,targetWins:target(l,lg,t)});
function contract(l,lg,t,start,rep=30,years=2){return {league:lg,teamId:t.id,start,end:start+years-1,years,salary:lg==='MLB'?Math.round((600000+rep*42000)/50000)*50000:Math.round((180+rep*8)/10)*10,targetWins:target(l,lg,t)};}
export function managerRank(c){return c.hallOfFame?'전설':c.reputation>=85?'명장':c.reputation>=60?'검증된 감독':c.reputation>=40?'유망 감독':'초보 감독';}
function rating(c){return Math.round(Object.values(c.skills).reduce((s,v)=>s+v,0)/4);}
function installStaff(l){const c=l.managerCareer;if(c.status!=='employed'||c.contract.league!=='MLB')return;const t=l.teams[c.contract.teamId];if(!t?.staff)return;const old=t.staff.find(x=>x.role==='Manager');const manager={id:'user-manager',name:c.profile.name,role:'Manager',rating:rating(c),salary:c.contract.salary,end:c.contract.end};if(old)t.staff=t.staff.map(x=>x.role==='Manager'?manager:x);else t.staff.push(manager);}
function restoreStaff(l,lg,id){if(lg!=='MLB')return;const t=l.teams[id],ai=l.managerCareer.clubs[key(lg,id)];if(!t?.staff)return;const old=t.staff.find(x=>x.role==='Manager');if(old?.id==='user-manager'){const replacement={id:'ai-manager-'+ai.id,name:ai.name,role:'Manager',rating:65,salary:1200000,end:ai.end};t.staff=t.staff.map(s=>s.role==='Manager'?replacement:s);}}
function event(c,l,type,detail,lg=null,id=null){c.events.unshift({season:l.season,day:l.day,type,detail,league:lg,teamId:id});c.events=c.events.slice(0,100);}
export function ensureManagerCareer(l,input){
 if(l.managerCareer?.version===1)return false;if(!l.universe||!l.kbo)return false;
 const {league:lg,teamId:id}=l.universe.control,t=managerClub(l,lg,id),profile=managerProfile(input),skills={tactics:55,development:55,leadership:55,business:55};
 if(profile.style!=='balanced')skills[profile.style]=65;
 const c=l.managerCareer={version:1,profile,startYear:l.season,status:'employed',reputation:30,trust:65,skills,contract:contract(l,lg,t,l.season),baseline:baseline(l,lg,t),history:[],events:[],offers:[],clubs:{},formerManagers:[],awards:[],hallOfFame:false,reviewedYear:0,nextOfferId:1,searchRound:0};
 for(const {league,team} of clubs(l))c.clubs[key(league,team.id)]=newAI(l,league,team);
 c.clubs[key(lg,id)].user=true;installStaff(l);event(c,l,'HIRED',profile.name+' 감독 부임',lg,id);
 // Existing offseason saves start their manager career in the next season, not retrospectively.
 if(!['regular','playoffs'].includes(l.market?.phase)){c.reviewedYear=l.season;c.baseline=null;c.contract.start=l.season+1;c.contract.end=l.season+2;}
 return true;
}
export function updateManagerProfile(l,input){const c=l.managerCareer;if(!c||c.status==='retired')return false;const p=managerProfile({...c.profile,...input,age:c.profile.age,style:c.profile.style});p.age=c.profile.age;c.profile=p;installStaff(l);return true;}
function playoff(l,lg,id){const h=lg==='KBO'?l.kbo.history.findLast(x=>x.season===l.season):l.market.postseason||l.market.history.findLast(x=>x.season===l.season);return {champion:h?.champion===id,playoffs:!!h?.series?.some(x=>x.a===id||x.b===id),finalist:!!h?.series?.some(x=>(x.label==='WORLD SERIES'||x.label==='한국시리즈')&&(x.a===id||x.b===id))};}
function review(l,c){const b=c.baseline,t=managerClub(l,b.league,b.teamId),lg=b.league,games=t.W-b.startW+t.L-b.startL+(t.T||0)-b.startT,win=t.W-b.startW+(t.T-b.startT||0)*.5,expected=b.targetWins/length(lg)*games,p=playoff(l,lg,t.id),y=members(t).filter(p=>Object.hasOwn(b.young,p.id)),growth=y.reduce((s,p)=>s+p.ovr-b.young[p.id],0)/Math.max(1,y.length),playing=t.roster.filter(p=>p.age<=26).reduce((s,p)=>s+(p.stats?.PA||0)+(p.stats?.IPouts||0),0),util=t.roster.filter(p=>(p.stats?.G||0)>=Math.max(1,games*.045)).length/Math.max(1,t.roster.length),cost=salaryTotal(t,lg),budget=t.budget||b.budget||1;
 const parts={results:round(65+(win-expected)*2.7+(p.playoffs?8:0)+(p.champion?14:0)),goals:round(65+(win-expected)*3.5+(p.finalist?10:0)+(p.champion?12:0)),development:round(57+growth*8+Math.min(18,playing/Math.max(1,games)*1.5)),management:round(45+util*32+(pct(t)-.5)*28),finance:round(86-Math.max(0,cost/budget-1)*125-Math.max(0,b.payroll?cost/b.payroll-1.16:0)*25)};
 const score=round(parts.results*.35+parts.goals*.25+parts.development*.15+parts.management*.15+parts.finance*.10);
 return {season:l.season,league:lg,teamId:t.id,W:t.W-b.startW,L:t.L-b.startL,T:(t.T||0)-b.startT,target:Math.round(expected),score,parts,champion:p.champion,playoffs:p.playoffs,award:false,salary:c.contract.salary,partial:b.startedDay>0};
}
function addOffer(l,lg,t,kind){const c=l.managerCareer;if(c.offers.some(o=>o.league===lg&&o.teamId===t.id&&o.status==='open'))return;const years=c.reputation>=70?3:2,terms=contract(l,lg,t,l.season+1,c.reputation,years);c.offers.push({...terms,id:c.nextOfferId++,kind,status:'open'});}
function marketOffers(l){const c=l.managerCareer,open=clubs(l).filter(({league,team})=>{const ai=c.clubs[key(league,team.id)];return !ai.user&&ai.vacant&&!(c.status==='seeking'&&key(league,team.id)===key(c.contract.league,c.contract.teamId));}).map(x=>({...x,power:strength(x.team),need:target(l,x.league,x.team)}));
 const qualified=open.filter(x=>{const n=x.need/length(x.league);return n<=.50+c.reputation*.0015||c.status==='seeking'&&c.searchRound>=2;});
 qualified.sort((a,b)=>Math.abs(a.need/length(a.league)-(.43+c.reputation*.0014))-Math.abs(b.need/length(b.league)-(.43+c.reputation*.0014))||a.team.id-b.team.id);
 for(const lg of ['MLB','KBO'])for(const x of qualified.filter(x=>x.league===lg).slice(0,c.reputation>=65?3:2))addOffer(l,lg,x.team,'hire');
 // Always a viable path back to work. A struggling club can dismiss its AI manager
 // after the user requests another round; no fabricated identical save or season reset.
 if(c.status==='seeking'&&!c.offers.some(o=>o.status==='open')){let candidates=clubs(l).filter(x=>!c.clubs[key(x.league,x.team.id)].user&&key(x.league,x.team.id)!==key(c.contract.league,c.contract.teamId)).sort((a,b)=>pct(a.team)-pct(b.team));const x=candidates[0];if(x){c.clubs[key(x.league,x.team.id)].vacant=true;addOffer(l,x.league,x.team,'hire');}}
}
export function recordManagerSeason(l){
 const c=l.managerCareer;if(!c||c.reviewedYear===l.season||c.status==='retired'||!c.baseline)return false;
 const row=review(l,c),ownKey=key(row.league,row.teamId);c.history.push(row);c.reviewedYear=l.season;
 for(const {league,team} of clubs(l)){
  const k=key(league,team.id),ai=c.clubs[k];if(k===ownKey)continue;const p=playoff(l,league,team.id),expected=ai.targetWins??target(l,league,team),score=round(65+(team.W-expected)*2.8+(p.playoffs?6:0)+(p.champion?16:0));
  ai.W+=team.W;ai.L+=team.L;ai.T+=team.T||0;ai.seasons++;ai.titles+=Number(p.champion);ai.score=score;ai.vacant=score<44||ai.end<=l.season&&score<65;if(!ai.vacant&&ai.end<=l.season)ai.end=l.season+2;
 }
 // One award per league, determined by outperformance, postseason achievement and team record.
 for(const lg of ['MLB','KBO']){const list=clubs(l).filter(x=>x.league===lg).map(({team})=>{const k=key(lg,team.id),a=c.clubs[k],p=playoff(l,lg,team.id);return {k,team,score:k===ownKey?row.parts.results*.75+row.parts.goals*.25:a.score,champion:p.champion};}).filter(x=>!(row.partial&&x.k===ownKey)).sort((a,b)=>b.score-a.score||b.team.W-a.team.W||a.team.id-b.team.id);const w=list[0];if(w){const mine=w.k===ownKey&&!row.partial;if(mine)row.award=true;else if(w.k!==ownKey)c.clubs[w.k].awards++;c.awards.push({season:l.season,league:lg,teamId:w.team.id,name:mine?c.profile.name:w.k===ownKey?'기존 감독 / 새 감독':c.clubs[w.k].name,user:mine});}}
 const lastTrust=c.trust;c.trust=round(lastTrust*.38+row.score*.62);c.reputation=round(c.reputation+clamp((row.score-62)/5,-9,10)+(row.champion?7:0)+(row.award?4:0));for(const [skill,metric] of [['tactics','results'],['development','development'],['leadership','management'],['business','finance']])c.skills[skill]=round(c.skills[skill]+clamp((row.parts[metric]-65)/12,-2,3));
 if(!c.hallOfFame&&((c.history.filter(x=>x.champion).length>=3&&c.history.reduce((n,x)=>n+x.W,0)>=750)||c.history.reduce((n,x)=>n+x.W,0)>=1800)){c.hallOfFame=true;event(c,l,'HALL','감독 명예의 전당 헌액',row.league,row.teamId);}
 c.offers=[];c.searchRound=0;const club=managerClub(l,row.league,row.teamId);
 if(c.trust<39||row.score<32||c.contract.end<=l.season&&c.trust<50){c.status='seeking';c.clubs[ownKey].user=false;c.clubs[ownKey].vacant=true;restoreStaff(l,row.league,row.teamId);event(c,l,'FIRED','구단주 평가 '+c.trust+' · '+(c.contract.end<=l.season?'계약 만료 / 재계약 불가':'경질'),row.league,row.teamId);}
 else if(c.contract.end<=l.season){addOffer(l,row.league,club,'renew');c.status='renewal';event(c,l,'RENEWAL','계약 만료 · 재계약 제안',row.league,row.teamId);}
 else if(row.score>=75){addOffer(l,row.league,club,'renew');}
 if(row.award)event(c,l,'AWARD','올해의 감독상',row.league,row.teamId);event(c,l,'REVIEW','시즌 평가 '+row.score+' / 100',row.league,row.teamId);marketOffers(l);if(c.status==='employed')installStaff(l);return true;
}
export function managerCanOperate(l){return !l.managerCareer||['employed','renewal'].includes(l.managerCareer.status);}
export function managerCanAdvance(l){const c=l.managerCareer;return !c||c.status==='employed'&&c.contract.end>=l.season+1;}
export function searchManagerJobs(l){const c=l.managerCareer;if(!c||['regular','playoffs'].includes(l.market.phase)||c.status==='retired')return {ok:false,reason:'감독 시장은 시즌 종료 후 열립니다.'};c.searchRound++;marketOffers(l);return {ok:true,reason:'구단 감독 시장을 확인했습니다.'};}
export function resignManager(l){const c=l.managerCareer;if(!c||['regular','playoffs'].includes(l.market.phase)||!managerCanOperate(l))return {ok:false,reason:'시즌 종료 후에만 사임할 수 있습니다.'};const {league,teamId}=c.contract;c.status='seeking';const ai=c.clubs[key(league,teamId)];ai.user=false;ai.vacant=true;restoreStaff(l,league,teamId);c.offers=c.offers.filter(o=>o.kind!=='renew');event(c,l,'RESIGNED','감독직 사임',league,teamId);marketOffers(l);return {ok:true,reason:'사임 완료 · 감독 시장에서 새 구단을 선택하세요.'};}
export function acceptManagerOffer(l,id){
 const c=l.managerCareer,o=c?.offers.find(x=>x.id===id&&x.status==='open');
 if(!c||!o||c.status==='retired'||['regular','playoffs'].includes(l.market.phase)||o.start!==l.season+1)return {ok:false,reason:'유효한 감독 계약 제안이 아닙니다.'};
 const old=c.contract,changed=old.league!==o.league||old.teamId!==o.teamId,oldK=key(old.league,old.teamId),newK=key(o.league,o.teamId);
 if(changed){c.clubs[oldK].user=false;c.clubs[oldK].vacant=true;restoreStaff(l,old.league,old.teamId);const incoming=c.clubs[newK];if(incoming.seasons)c.formerManagers.push({...incoming,end:l.season});c.clubs[newK]=newAI(l,o.league,managerClub(l,o.league,o.teamId),l.season+1);c.trust=65;}
 c.clubs[newK].user=true;c.clubs[newK].vacant=false;c.contract={league:o.league,teamId:o.teamId,start:o.start,end:o.end,years:o.years,salary:o.salary,targetWins:o.targetWins};c.status='employed';
 // Persistent IDs stay numeric in each league, while active control is league-qualified.
 l.universe.control={league:o.league,teamId:o.teamId};if(o.league==='MLB')l.userTeam=o.teamId;else l.kbo.userTeam=o.teamId;l.kbo.humanManaged=o.league==='KBO';l.kbo.unlimited=l.kbo.humanManaged&&!!l.options?.unlimitedBudget;
 if(changed){l.lastGame=null;l.kbo.lastGame=null;if(l.dynasty)l.dynasty.tradeBlock=[];if(l.market?.offers)for(const bid of l.market.offers)if(bid.status==='pending'&&bid.kind==='trade'&&(old.league==='MLB'&&(bid.team===old.teamId||bid.trade?.other===old.teamId)||o.league==='MLB'&&(bid.team===o.teamId||bid.trade?.other===o.teamId))){bid.status='withdrawn';bid.reason='감독 교체로 트레이드 제안 종료';}}
 for(const x of c.offers)if(x.status==='open')x.status=x.id===o.id?'accepted':'declined';installStaff(l);event(c,l,changed?'TRANSFER':'EXTENSION',changed?'새 구단 감독 계약':'기존 구단 재계약',o.league,o.teamId);return {ok:true,reason:changed?'새 구단 부임 · 기존 리그 기록은 유지됩니다.':'재계약 완료'};
}
export function beginManagerSeason(l){const c=l.managerCareer;if(!c||c.status!=='employed')return;for(const {league,team} of clubs(l)){const k=key(league,team.id),ai=c.clubs[k];if(!ai.user&&ai.vacant){if(ai.seasons)c.formerManagers.push({...ai,end:l.season-1});c.clubs[k]=newAI(l,league,team,l.season);if(league==='MLB'&&team.staff){const replacement=c.clubs[k];team.staff=team.staff.map(s=>s.role==='Manager'?{id:'ai-manager-'+replacement.id,name:replacement.name,role:'Manager',rating:65,salary:1200000,end:replacement.end}:s);}}c.clubs[k].targetWins=target(l,league,team);}
 c.profile.age=Math.min(99,c.profile.age+1);c.baseline=baseline(l,c.contract.league,managerClub(l,c.contract.league,c.contract.teamId));c.contract.targetWins=c.baseline.targetWins;c.offers=[];installStaff(l);
}
export function retireManager(l){const c=l.managerCareer;if(!c||['regular','playoffs'].includes(l.market.phase)||c.status==='retired')return {ok:false,reason:'시즌 종료 이후 은퇴할 수 있습니다.'};const {league,teamId}=c.contract;c.status='retired';c.clubs[key(league,teamId)].user=false;restoreStaff(l,league,teamId);c.offers=[];event(c,l,'RETIRED','감독 은퇴',league,teamId);return {ok:true,reason:'감독 커리어가 종료되었습니다. 기록은 보존됩니다.'};}
export function managerTotals(c){return c.history.reduce((a,x)=>({W:a.W+x.W,L:a.L+x.L,T:a.T+x.T,seasons:a.seasons+1,titles:a.titles+Number(x.champion),awards:a.awards+Number(x.award)}),{W:0,L:0,T:0,seasons:0,titles:0,awards:0});}
export function managerLeaderboard(c){const own={...managerTotals(c),name:c.profile.name,id:'user',user:true},ais=[...Object.values(c.clubs).filter(x=>!x.user),...c.formerManagers].filter(x=>x.seasons);return [own,...ais].sort((a,b)=>b.titles-a.titles||b.W-a.W||b.awards-a.awards);}
