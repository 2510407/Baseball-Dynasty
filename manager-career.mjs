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
export const MANAGER_MARKET_REVISION=2;
export const MANAGER_JOB_TIERS={rebuild:'리빌딩',middle:'중위권',contender:'우승 경쟁'};
const REPUTATION_MIN={KBO:{rebuild:22,middle:40,contender:60},MLB:{rebuild:38,middle:55,contender:75}};
function leagueOrder(l,lg){return (lg==='KBO'?l.kbo:l).teams.slice().sort((a,b)=>pct(b)-pct(a)||b.W-a.W||b.RS-b.RA-(a.RS-a.RA)||a.id-b.id);}
function clubTier(l,lg,t){
 const peers=leagueOrder(l,lg),rank=peers.findIndex(x=>x.id===t.id)+1,
  expectation=(l.managerCareer?.clubs[key(lg,t.id)]?.targetWins??target(l,lg,t))/length(lg),played=t.W+t.L+(t.T||0),win=played?pct(t):expectation;
 if(expectation>=.55||win>=.56)return 'contender';
 if((rank>Math.floor(peers.length*.60)&&expectation<.53)||(win<.44&&expectation<.54))return 'rebuild';
 return 'middle';
}
// Only substantially completed seasons count toward international credentials.
// The fact that a manager is already employed in MLB is not revoked on upgrade.
export function managerMarketProfile(c,season=c.reviewedYear||c.startYear){
 const full=(c.history||[]).filter(x=>!x.partial&&(x.W+x.L+(x.T||0))>=length(x.league)*.9);
 const kbo=full.filter(x=>x.league==='KBO'),mlb=full.filter(x=>x.league==='MLB');
 const titles=kbo.filter(x=>x.champion).length,awards=kbo.filter(x=>x.award).length,recentPlayoffs=kbo.slice(-3).filter(x=>x.playoffs||x.champion).length;
 const recentMlbPlayoffs=mlb.slice(-3).filter(x=>x.playoffs||x.champion).length;
 const hasMLB=(c.contract?.league==='MLB'&&c.contract.start<=season)||mlb.length>0;
 const directMLB=c.reputation>=80&&kbo.length>=5&&(titles>=2||titles>=1&&awards>=2)&&recentPlayoffs>=2;
 return {kboSeasons:kbo.length,mlbSeasons:mlb.length,kboTitles:titles,kboAwards:awards,recentKboPlayoffs:recentPlayoffs,recentMlbPlayoffs,hasMLB,directMLB};
}
function jobQualification(l,lg,t,{tier=clubTier(l,lg,t),recovery=false,credentials=managerMarketProfile(l.managerCareer,l.season)}={}){
 const c=l.managerCareer,rep=c.reputation;
 // Emergency placement prevents an unemployed career from being stuck forever.
 // It is never an international promotion or a contender job.
 if(recovery)return {ok:c.status==='seeking'&&c.contract.league===lg&&tier!=='contender',tier,minRep:0};
 if(lg==='MLB'&&!credentials.hasMLB)return {ok:credentials.directMLB&&tier==='rebuild',tier,minRep:80};
 const minRep=REPUTATION_MIN[lg][tier]+(lg==='MLB'&&c.contract.league!=='MLB'?5:0);
 const experienced=tier!=='contender'||(lg==='MLB'?(credentials.mlbSeasons>=3&&credentials.recentMlbPlayoffs>=1):((credentials.kboSeasons>=2&&credentials.recentKboPlayoffs>=1)||credentials.mlbSeasons>=1));
 return {ok:rep>=minRep&&experienced,tier,minRep};
}
function reputationChange(row){
 const performance=row.parts.results*.65+row.parts.goals*.35;
 let change=clamp((performance-65)/5+(row.score-65)/20,-11,9);
 const wins=row.W+(row.T||0)*.5,games=row.W+row.L+(row.T||0);
 // Strong finances/management alone cannot turn a losing, missed-playoff
 // season into international prestige. A clear overachievement can earn +1.
 if(!row.playoffs&&!row.champion&&wins/Math.max(1,games)<.5)change=Math.min(change,wins-row.target>=4?1:0);
 if(change>0&&row.league==='KBO')change*=.85;
 change+=(row.champion?(row.league==='MLB'?8:6):0)+(row.award?(row.league==='MLB'?4:3):0);
 return Math.round(change*(row.partial?.55:1));
}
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
 if(!l.universe||!l.kbo)return false;
 if(l.managerCareer?.version===1){
  const c=l.managerCareer;if(c.marketRevision===MANAGER_MARKET_REVISION)return false;
  c.marketRevision=MANAGER_MARKET_REVISION;
  // Reissue open hire offers under the new rules. Existing accepted contracts,
  // renewals, history, reputation and club assignments are never rewritten.
  for(const o of c.offers)if(o.status==='open'&&o.kind==='hire'){o.status='withdrawn';o.reason='감독 시장 채용 기준 개편';}
  if(!['regular','playoffs'].includes(l.market.phase)&&c.status!=='retired')marketOffers(l);
  return true;
 }
 const {league:lg,teamId:id}=l.universe.control,t=managerClub(l,lg,id),profile=managerProfile(input),skills={tactics:55,development:55,leadership:55,business:55};
 if(profile.style!=='balanced')skills[profile.style]=65;
 const c=l.managerCareer={version:1,marketRevision:MANAGER_MARKET_REVISION,profile,startYear:l.season,status:'employed',reputation:30,trust:65,skills,contract:contract(l,lg,t,l.season),baseline:baseline(l,lg,t),history:[],events:[],offers:[],clubs:{},formerManagers:[],awards:[],hallOfFame:false,reviewedYear:0,nextOfferId:1,searchRound:0};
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
 return {season:l.season,league:lg,teamId:t.id,W:t.W-b.startW,L:t.L-b.startL,T:(t.T||0)-b.startT,target:Math.round(expected),rank:leagueOrder(l,lg).findIndex(x=>x.id===t.id)+1,score,parts,champion:p.champion,playoffs:p.playoffs,award:false,salary:c.contract.salary,partial:b.startedDay>0};
}
function addOffer(l,lg,t,kind,{tier=clubTier(l,lg,t),recovery=false}={}){
 const c=l.managerCareer;
 if(c.offers.some(o=>o.league===lg&&o.teamId===t.id&&o.status==='open'))return;
 const years=recovery?1:c.reputation>=70?3:2,terms=contract(l,lg,t,l.season+1,recovery?Math.min(30,c.reputation):c.reputation,years);
 c.offers.push({...terms,id:c.nextOfferId++,kind,status:'open',marketTier:tier,recovery,marketRevision:MANAGER_MARKET_REVISION});
}
export function managerContractLocked(l){const c=l.managerCareer;return !!(c?.status==='employed'&&c.contract.start===l.season+1&&c.offers.some(o=>o.status==='accepted'&&o.start===l.season+1));}
function marketOffers(l){
 if(managerContractLocked(l))return;
 const c=l.managerCareer,credentials=managerMarketProfile(c,l.season),oldKey=key(c.contract.league,c.contract.teamId);
 const available=clubs(l).filter(({league,team})=>{const ai=c.clubs[key(league,team.id)];return !ai.user&&key(league,team.id)!==oldKey;});
 // Keep vacancies and performance gates separate. Repeated searches never
 // lower the league or reputation requirements and cannot stockpile offers.
 for(const o of c.offers){
  if(o.status!=='open'||o.kind!=='hire')continue;
  const t=managerClub(l,o.league,o.teamId),q=t&&jobQualification(l,o.league,t,{tier:o.marketTier||clubTier(l,o.league,t),recovery:!!o.recovery,credentials});
  if(o.start!==l.season+1||!q?.ok||!c.clubs[key(o.league,o.teamId)]?.vacant){o.status='withdrawn';o.reason='채용 자격 또는 공석 조건 미충족';}
 }
 const qualified=available.filter(x=>c.clubs[key(x.league,x.team.id)].vacant).map(x=>({...x,...jobQualification(l,x.league,x.team,{credentials})})).filter(x=>x.ok);
 // Better-qualified managers attract better jobs; within a tier prioritize
 // clubs that most underperformed their previous season goal.
 const tierScore={rebuild:0,middle:1,contender:2};
 qualified.sort((a,b)=>tierScore[b.tier]-tierScore[a.tier]||
  (c.clubs[key(a.league,a.team.id)].score-c.clubs[key(b.league,b.team.id)].score)||
  pct(a.team)-pct(b.team)||a.team.id-b.team.id);
 for(const lg of ['MLB','KBO']){
  const limit=lg==='MLB'&&!credentials.hasMLB?1:c.reputation<40?1:c.reputation<65?2:3;
  const current=c.offers.filter(o=>o.league===lg&&o.kind==='hire'&&o.status==='open').length;
  const choices=qualified.filter(x=>x.league===lg&&!c.offers.some(o=>o.status==='open'&&o.league===lg&&o.teamId===x.team.id));
  for(const x of choices.slice(0,Math.max(0,limit-current)))addOffer(l,lg,x.team,'hire',{tier:x.tier});
 }
 // There is no playable unemployed season yet. Guarantee a one-year
 // recovery contract in the last employed league, never in the other league.
 if(c.status==='seeking'&&!c.offers.some(o=>o.status==='open')){
  const candidates=available.filter(x=>x.league===c.contract.league).map(x=>({...x,tier:clubTier(l,x.league,x.team)}))
    .filter(x=>jobQualification(l,x.league,x.team,{tier:x.tier,recovery:true,credentials}).ok)
    .sort((a,b)=>tierScore[a.tier]-tierScore[b.tier]||pct(a.team)-pct(b.team)||a.team.id-b.team.id);
  const x=candidates[0];if(x){c.clubs[key(x.league,x.team.id)].vacant=true;addOffer(l,x.league,x.team,'hire',{tier:x.tier,recovery:true});}
 }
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
 const lastTrust=c.trust;c.trust=round(lastTrust*.38+row.score*.62);const previousRep=c.reputation;c.reputation=round(c.reputation+reputationChange(row));row.reputationChange=c.reputation-previousRep;for(const [skill,metric] of [['tactics','results'],['development','development'],['leadership','management'],['business','finance']])c.skills[skill]=round(c.skills[skill]+clamp((row.parts[metric]-65)/12,-2,3));
 if(!c.hallOfFame&&((c.history.filter(x=>x.champion).length>=3&&c.history.reduce((n,x)=>n+x.W,0)>=750)||c.history.reduce((n,x)=>n+x.W,0)>=1800)){c.hallOfFame=true;event(c,l,'HALL','감독 명예의 전당 헌액',row.league,row.teamId);}
 c.offers=[];c.searchRound=0;const club=managerClub(l,row.league,row.teamId);
 if(c.trust<39||row.score<32||c.contract.end<=l.season&&c.trust<50){c.status='seeking';c.clubs[ownKey].user=false;c.clubs[ownKey].vacant=true;restoreStaff(l,row.league,row.teamId);event(c,l,'FIRED','구단주 평가 '+c.trust+' · '+(c.contract.end<=l.season?'계약 만료 / 재계약 불가':'경질'),row.league,row.teamId);}
 else if(c.contract.end<=l.season){addOffer(l,row.league,club,'renew');c.status='renewal';event(c,l,'RENEWAL','계약 만료 · 재계약 제안',row.league,row.teamId);}
 else if(row.score>=75){addOffer(l,row.league,club,'renew');}
 if(row.award)event(c,l,'AWARD','올해의 감독상',row.league,row.teamId);event(c,l,'REVIEW','시즌 평가 '+row.score+' / 100',row.league,row.teamId);marketOffers(l);if(c.status==='employed')installStaff(l);return true;
}
export function managerCanOperate(l){return !l.managerCareer||['employed','renewal'].includes(l.managerCareer.status);}
export function managerCanAdvance(l){const c=l.managerCareer;return !c||c.status==='employed'&&c.contract.end>=l.season+1;}
export function searchManagerJobs(l){const c=l.managerCareer;if(!c||['regular','playoffs'].includes(l.market.phase)||c.status==='retired')return {ok:false,reason:'감독 시장은 시즌 종료 후 열립니다.'};if(managerContractLocked(l))return {ok:false,reason:'이미 다음 시즌 감독 계약을 확정했습니다.'};c.searchRound++;marketOffers(l);return {ok:true,reason:'구단 감독 시장을 확인했습니다.'};}
export function resignManager(l){const c=l.managerCareer;if(!c||['regular','playoffs'].includes(l.market.phase)||!managerCanOperate(l))return {ok:false,reason:'시즌 종료 후에만 사임할 수 있습니다.'};if(managerContractLocked(l))return {ok:false,reason:'이미 다음 시즌 감독 계약을 확정했습니다.'};const {league,teamId}=c.contract;c.status='seeking';const ai=c.clubs[key(league,teamId)];ai.user=false;ai.vacant=true;restoreStaff(l,league,teamId);c.offers=c.offers.filter(o=>o.kind!=='renew');event(c,l,'RESIGNED','감독직 사임',league,teamId);marketOffers(l);return {ok:true,reason:'사임 완료 · 감독 시장에서 새 구단을 선택하세요.'};}
export function acceptManagerOffer(l,id){
 const c=l.managerCareer,o=c?.offers.find(x=>x.id===id&&x.status==='open');
 if(!c||!o||managerContractLocked(l)||c.status==='retired'||['regular','playoffs'].includes(l.market.phase)||o.start!==l.season+1)return {ok:false,reason:'유효한 감독 계약 제안이 아닙니다.'};
 if(o.kind==='hire'){
  const t=managerClub(l,o.league,o.teamId);
  if(!t||!c.clubs[key(o.league,o.teamId)]?.vacant||!jobQualification(l,o.league,t,{tier:o.marketTier||clubTier(l,o.league,t),recovery:!!o.recovery}).ok){
   o.status='withdrawn';o.reason='채용 자격 또는 공석 조건 미충족';return {ok:false,reason:'현재 감독 채용 기준을 충족하지 못한 제안입니다.'};
  }
 }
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
