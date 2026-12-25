import {random,emptyStats,simulateGame,battingAverage,ops,era} from './engine.mjs?v=0.9.1';
import {ensureClubManagement,fieldPositions,fitsPosition,swapBatters,swapPitchers} from './club-management.mjs?v=0.9.1';
import {WORLD_RULES} from './world-leagues.mjs?v=0.9.1';
import {freeAgentSnapshot} from './contracts-data.mjs?v=0.9.1';
import {KBO_DATA,KNOWN_BIRTH,POSITION_OVERRIDES} from './kbo-data.mjs?v=0.9.1';
import {encodeSave,decodeSave} from './save-codec.mjs?v=0.9.1';
export const KBO_RULES=Object.freeze({maxInnings:11,ghostRunner:false,allowTie:true,active:29,gameRoster:27,organization:68,foreign:3,asia:1,minSalary:30,usdToKrw:1400}); // salary unit: million KRW
export const KBO_CLUBS=WORLD_RULES.KBO.clubs.map(([abbr,name,city,color],id)=>({id,abbr,name,city,color}));
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),pick=(a,r)=>a[Math.floor(r()*a.length)],split=s=>s.trim().split(/\s+/).filter(Boolean);
export const isArm=p=>p&&['SP','RP'].includes(p.pos);
const valueSort=(a,b)=>b.ovr-a.ovr||a.id-b.id,all=t=>[...t.roster,...t.reserve];
const salary=(ovr)=>Math.round(Math.max(30,30+Math.pow(Math.max(0,ovr-52),2)*.69)/5)*5;
export const payroll=t=>all(t).reduce((n,p)=>n+p.salary,0);
export const quota=t=>{const f=all(t).filter(p=>p.quota==='foreign');return {foreign:f.length,foreignP:f.filter(isArm).length,foreignH:f.filter(p=>!isArm(p)).length,asia:all(t).filter(p=>p.quota==='asia').length};};
function playerProfile(id,name,pos,age,ovr,potential,quota,r,extra={}){
 const rate=(d=0)=>Math.round(clamp(ovr+d+(r()-.5)*12,25,99)),pitch=['SP','RP'].includes(pos);
 const skills=pitch?{stuff:rate(),command:rate(),movement:rate(),stamina:pos==='SP'?rate(8):Math.round(31+r()*13),velocity:Math.round(clamp(87+(ovr-55)*.22+r()*5,84,99))}:{contact:rate(2),power:rate(pos==='1B'||pos==='DH'?5:-2),discipline:rate(),speed:rate(pos==='CF'||pos==='SS'?6:-5),fielding:rate()};
 const actual=Math.round((pitch?skills.stuff+skills.command+skills.movement:skills.contact+skills.power+skills.discipline+skills.speed+skills.fielding)/(pitch?3:5));
 return {id,name,pos,positions:pos==='IF'?['1B','2B','3B','SS']:pos==='OF'?['LF','CF','RF']:[],age,ageEstimated:true,ovr:actual,potential:Math.round(Math.max(actual,potential)),quota,hand:r()<.25?'L':'R',skills,repertoire:pitch?[0,1,3,...(pos==='SP'?[4]:[])]:[],stats:emptyStats(),fatigue:0,salary:quota==='asia'?200:quota==='foreign'?Math.min(1400,Math.max(450,salary(ovr))):salary(ovr),years:quota==='domestic'?1+Math.floor(r()*3):1,service:Math.max(0,age-22),career:emptyStats(),originLeague:'KBO',...extra};
}
const byGroup=(g,n,i)=>POSITION_OVERRIDES[n]|| (g==='IF'?['SS','2B','3B','1B'][i%4]:g==='OF'?['CF','LF','RF'][i%3]:g);
export function autoKboRoster(t){
 const list=all(t).sort(valueSort),chosen=[],ids=new Set();
 function add(p){if(p&&!ids.has(p.id)){chosen.push(p);ids.add(p.id);return true;}return false;}
 const bats=list.filter(p=>!isArm(p)),arms=list.filter(isArm);
 const order=fieldPositions.map(pos=>{let p=bats.find(p=>!ids.has(p.id)&&fitsPosition(p,pos));if(!p)p=bats.find(p=>!ids.has(p.id));if(!add(p))throw Error('타자 부족');return p.id;});
 const rotation=[];for(const p of [...arms.filter(p=>p.pos==='SP'),...arms.filter(p=>p.pos==='RP')])if(rotation.length<5&&add(p))rotation.push(p.id);
 if(rotation.length<5)throw Error('투수 부족');
 // 27 eligible players: 5 starters, 8 relievers, 9 starters, 5 bench.
 for(const p of arms)if(chosen.filter(isArm).length<13)add(p);
 for(const p of bats)if(chosen.filter(p=>!isArm(p)).length<14)add(p);
 const defensive=new Map(order.map((id,i)=>[id,fieldPositions[i]]));
 t.roster=chosen;t.reserve=list.filter(p=>!ids.has(p.id));t.lineup=order.slice().sort((a,b)=>{const x=chosen.find(p=>p.id===a),y=chosen.find(p=>p.id===b);return y.skills.contact+.5*y.skills.power-x.skills.contact-.5*x.skills.power;});
 t.lineupPositions=t.lineup.map(id=>defensive.get(id));
 t.rotation=rotation;t.rotationIndex=(t.rotationIndex||0)%5;delete t.bullpen;ensureClubManagement(t);
}
export function kboSchedule(){
 const list=Array.from({length:10},(_,i)=>i),rounds=[];
 for(let k=0;k<9;k++){rounds.push(Array.from({length:5},(_,i)=>[list[i],list[9-i]]));list.splice(1,0,list.pop());}
 // four cycles of four-game pairings (two 2-game series at each park per cycle).
 const days=[];let games=0;
 for(let c=0;c<8;c++)for(const pairs of rounds)for(let j=0;j<2;j++){
  days.push(pairs.map(([a,b])=>c%2?{away:b,home:a}:{away:a,home:b}));if(++games%6===0&&games<144)days.push([]);
 }
 return days;
}
export function createKboLeague(seed=Date.now(),userTeam=0,unlimited=false){
 const r=random(seed),teams=KBO_CLUBS.map(c=>{
  const data=KBO_DATA[c.abbr],stars=Object.fromEntries(split(data.stars).map(x=>x.split(':'))),foreign=split(data.F),t={...c,league:'KBO',division:'KBO',roster:[],reserve:[],W:0,L:0,T:0,RS:0,RA:0,streak:0,games:[],rotationIndex:0,budget:0};
  let idx=1;
  for(const g of ['SP','RP','C','IF','OF'])split(data[g]).forEach((name,i)=>{
   const birth=KNOWN_BIRTH[name]||Number(name.match(/\((\d{4})\)/)?.[1])||null,q=foreign.includes(name)?'foreign':'domestic',age=birth?2027-birth:Math.floor(q==='foreign'?28+r()*7:20+r()*14),ovr=Number(stars[name])||(q==='foreign'?78+Math.floor(r()*7):Math.round(53+r()*20+(i<3?4:0))),pos=byGroup(g,name,i);
   t.reserve.push(playerProfile(100000+c.id*1000+idx++,name,pos,age,ovr,clamp(ovr+Math.max(0,27-age)*1.6+r()*5,ovr,96),q,r,{ageEstimated:!birth,realName:true}));
  });
  const [name,pos]=data.AS.split(':');t.reserve.push(playerProfile(100000+c.id*1000+idx++,name,pos,27,72,78,'asia',r,{realName:true}));
  autoKboRoster(t);t.budget=Math.ceil((payroll(t)+2500)/500)*500;return t;
 });
 const l={schema:'bd27-kbo-1',season:2027,userTeam,seed:seed>>>0,rng:r.state(),day:0,recordVersion:2,recordingSinceDay:0,teams,schedule:kboSchedule(),rules:{...KBO_RULES},unlimited,phase:'season',history:[],news:[],freeAgents:[],nextId:200000,retired:[],lastGame:null};
 importMarket(l);return l;
}
function importMarket(l){
 const r=random(l.rng),existing=new Set([...l.teams.flatMap(all),...l.freeAgents].map(p=>p.name));
 // Reuse the existing game's projected MLB free agents; independent career, not live MLB movement.
 for(const [name,positions,age,war,ask,,origin] of freeAgentSnapshot.filter(x=>x[4]<=1500000&&x[6]!=='KBO'&&x[6]!=='NPB').slice(0,65)){
  if(existing.has(name))continue;
  const ovr=Math.round(clamp(72+(war||0)*4+r()*8,65,88)),pos=positions.split('/')[0];
  l.freeAgents.push(playerProfile(l.nextId++,name,pos,age,ovr,ovr,'foreign',r,{originLeague:'MLB',realName:true,ageEstimated:false,salary:Math.min(1400,Math.round(ask/1000000*1000)),years:1}));existing.add(name);
 }
 for(let i=0;i<12;i++){const name=['사토','나카무라','모리','야마모토','이시카와','왕','린','천','장','리','앤더슨','밀러'][i]+' '+['하루','렌','소타','유키','카이','웨이','하오','쥔','위','밍','루크','잭'][i];if(existing.has(name))continue;const pos=i%3===0?'SP':i%3===1?'RP':'OF';l.freeAgents.push(playerProfile(l.nextId++,name,pos,24+Math.floor(r()*8),66+Math.floor(r()*10),78,'asia',r,{realName:false,originLeague:'국제 스카우팅',salary:200,years:1}));}
 l.rng=r.state();
}
export function kboStandings(l){return [...l.teams].sort((a,b)=>b.W/(b.W+b.L||1)-a.W/(a.W+a.L||1)||(b.RS-b.RA)-(a.RS-a.RA)||a.id-b.id);}
export function kboDate(l,day=l.day){return new Date(Date.UTC(l.season,2,27+day)).toISOString().slice(0,10);}
const compact=g=>{const {playByPlay,log,...rest}=g;return rest;};
export function advanceKbo(l,n=1){
 if(l.phase!=='season')return false;
 const r=random(l.rng);
 for(let i=0;i<n&&l.day<l.schedule.length;i++){
  for(const t of l.teams)for(const p of t.roster)p.fatigue=Math.max(0,p.fatigue-25);
  for(const f of l.schedule[l.day]){
   const g=simulateGame(l,f,r,false);if(f.away===l.userTeam||f.home===l.userTeam)l.lastGame=compact(g);
  }
  l.day++;
 }
 l.rng=r.state();
 if(l.day===l.schedule.length)l.phase='playoffs';return true;
}
function news(l,s){l.news.unshift({year:l.season,day:l.day,text:s});l.news=l.news.slice(0,100);}
function eligible(t,p){const q=quota(t);if(all(t).length>=KBO_RULES.organization)return '보유 선수 68명 한도';if(p.quota==='asia'&&q.asia>=1)return '아시아쿼터 1명 한도';if(p.quota==='foreign'&&(q.foreign>=3||(isArm(p)?q.foreignP:q.foreignH)>=2))return '외국인 3명 / 투타 각 2명 한도';return '';}
export function signKbo(l,id,teamId=l.userTeam){const t=l.teams[teamId],p=l.freeAgents.find(p=>p.id===id);if(!p)throw Error('선수를 찾을 수 없습니다.');const limit=eligible(t,p);if(limit)throw Error(limit);if(!l.unlimited&&payroll(t)+p.salary>t.budget)throw Error('구단 연봉 예산 초과');p.years=p.quota==='domestic'?2:1;p.salary=Math.max(30,Math.min(p.quota==='asia'?280:p.quota==='foreign'?1400:99999,p.salary));t.reserve.push(p);l.freeAgents=l.freeAgents.filter(x=>x.id!==id);news(l,t.name+' · '+p.name+' 영입');return p;}
export function releaseKbo(l,id){const t=l.teams[l.userTeam],p=all(t).find(x=>x.id===id);if(!p)throw Error('선수가 없습니다.');const rest=all(t).filter(x=>x.id!==id);if(rest.filter(isArm).length<13||rest.filter(x=>!isArm(x)).length<14||!rest.some(x=>x.pos==='C'))throw Error('필수 선수단 인원이 부족합니다.');t.roster=t.roster.filter(x=>x.id!==id);t.reserve=t.reserve.filter(x=>x.id!==id);l.freeAgents.push(p);autoKboRoster(t);news(l,t.name+' · '+p.name+' 방출');}
export function swapKbo(l,a,b){const t=l.teams[l.userTeam],p=all(t).find(x=>x.id===a),q=all(t).find(x=>x.id===b);if(!p||!q||a===b||isArm(p)!==isArm(q))return false;const inA=t.roster.includes(p),inB=t.roster.includes(q);
 if(inA&&inB)return isArm(p)?swapPitchers(t,a,b):swapBatters(t,a,b);
 if(inA===inB)return false;const out=inA?p:q,inc=inA?q:p;if(out.pos==='C'&&inc.pos!=='C'&&t.roster.filter(x=>x.pos==='C').length===1)return false;const at=t.roster.indexOf(out),rt=t.reserve.indexOf(inc);t.roster[at]=inc;t.reserve[rt]=out;t.lineup=t.lineup.map(id=>id===out.id?inc.id:id);t.rotation=t.rotation.map(id=>id===out.id?inc.id:id);for(const x of t.bullpen)if(x.id===out.id)x.id=inc.id;return true;}
export function tradeKbo(l,otherId,send,receive){const t=l.teams[l.userTeam],o=l.teams[otherId];if(!o||o===t)throw Error('상대 구단 선택');const p=all(t).find(x=>x.id===send),q=all(o).find(x=>x.id===receive);if(!p||!q||p.quota!=='domestic'||q.quota!=='domestic')throw Error('국내 선수끼리만 트레이드할 수 있습니다.');
 if(isArm(p)!==isArm(q))throw Error('투수/야수 구분을 맞춰주세요.');if(p.pos==='C'&&q.pos!=='C'&&all(t).filter(x=>x.pos==='C').length===1||q.pos==='C'&&p.pos!=='C'&&all(o).filter(x=>x.pos==='C').length===1)throw Error('포수 필수 인원 부족');const val=p=>p.ovr+(p.potential-p.ovr)*.42-Math.max(0,p.age-30)*.8;if(val(p)+3<val(q))throw Error('상대 구단이 제안을 거절했습니다.');if((!l.unlimited&&payroll(t)-p.salary+q.salary>t.budget)||payroll(o)-q.salary+p.salary>o.budget)throw Error('연봉 예산 초과');for(const [a,src,dst] of [[t,p,q],[o,q,p]]){a.roster=a.roster.filter(x=>x.id!==src.id);a.reserve=a.reserve.filter(x=>x.id!==src.id);a.reserve.push(dst);autoKboRoster(a);}news(l,t.name+' ↔ '+o.name+' · '+p.name+' / '+q.name);}
export function completeKboPlayoffs(l){
 if(l.phase!=='playoffs')throw Error('정규시즌 종료 후 가능합니다.');
 const r=random(l.rng),rank=kboStandings(l).map(t=>t.id),series=[],copy=structuredClone(l.teams);
 for(const t of copy){t.games=[];t.W=t.L=t.T=0;for(const p of t.roster){p.stats=emptyStats();p.fatigue=0;}}
 const post={...l,teams:copy,rules:{...l.rules,maxInnings:15,allowTie:true}};
 const play=(a,b,need,label,adv=0)=>{let wa=adv,wb=0,k=0;const games=[];while(wa<need&&wb<need&&k<40){for(const t of [copy[a],copy[b]])for(const p of t.roster)p.fatigue=Math.max(0,p.fatigue-40);const g=simulateGame(post,k%2?{away:a,home:b}:{away:b,home:a},r,false);const sa=g.away===a?g.score[0]:g.score[1],sb=g.away===b?g.score[0]:g.score[1];if(sa>sb||sa===sb&&adv)wa++;if(sb>sa)wb++;games.push([sa,sb]);k++;}const winner=wa>=need?a:wb>=need?b:wa>=wb?a:b;series.push({label,a,b,wa,wb,adv,games,winner});return winner;};
 const w=play(rank[3],rank[4],2,'와일드카드',1),semi=play(rank[2],w,3,'준플레이오프'),p=play(rank[1],semi,3,'플레이오프'),champion=play(rank[0],p,4,'한국시리즈');
 const players=l.teams.flatMap(all),hitters=players.filter(x=>!isArm(x)&&x.stats.PA>=250),arms=players.filter(x=>isArm(x)&&x.stats.IPouts>=240);
 const bat=hitters.sort((a,b)=>(ops(b)*b.stats.PA)-(ops(a)*a.stats.PA))[0],pitch=arms.sort((a,b)=>(b.stats.IPouts/3*(5-era(b)))-(a.stats.IPouts/3*(5-era(a))))[0];
 l.history.push({season:l.season,champion,series,standings:kboStandings(l).map(t=>[t.id,t.W,t.L,t.T]),mvp:bat?.name||'—',pitcher:pitch?.name||'—'});
 l.phase='offseason';l.rng=r.state();news(l,KBO_CLUBS[champion].name+' 한국시리즈 우승');
}
const surnames=['김','이','박','최','정','강','조','윤','장','임','한','오','서','신','권','황','안','송','전','홍'];
const given1=['민','준','현','지','태','성','도','유','재','우','하','건','승','영','진','동','시'],given2=['수','훈','호','민','우','혁','빈','진','성','원','현','영','준','찬','율','석'];
function prospect(l,r,year,i){const pos=pick(['SP','SP','RP','RP','C','1B','2B','3B','SS','LF','CF','RF'],r),name=pick(surnames,r)+pick(given1,r)+pick(given2,r),ovr=44+Math.floor(r()*17);return playerProfile(l.nextId++,name,pos,18+Math.floor(r()*3),ovr,clamp(ovr+12+r()*21,ovr,92),'domestic',r,{realName:false,ageEstimated:false,service:0,salary:30,years:3,draftYear:year,draftRank:i});}
export function openKboDraft(l){
 if(l.phase!=='offseason')throw Error('오프시즌에만 가능합니다.');if(l.draft)return;
 const r=random(l.rng);l.draft={order:kboStandings(l).reverse().map(t=>t.id),round:0,pick:0,pool:Array.from({length:135},(_,i)=>prospect(l,r,l.season+1,i)).sort((a,b)=>b.potential+b.ovr*.6-a.potential-a.ovr*.6),picks:[],done:false};l.rng=r.state();autoDraftUntilUser(l);
}
function draftOne(l,p){const d=l.draft,id=d.order[d.pick%10],t=l.teams[id];d.pool=d.pool.filter(x=>x.id!==p.id);if(all(t).length<KBO_RULES.organization){t.reserve.push(p);d.picks.push({team:id,name:p.name,pos:p.pos,round:Math.floor(d.pick/10)+1,ovr:p.ovr});}d.pick++;d.round=Math.floor(d.pick/10);if(d.pick>=110)d.done=true;}
function autoDraftUntilUser(l){const d=l.draft;while(!d.done&&d.order[d.pick%10]!==l.userTeam)draftOne(l,d.pool[0]);}
export function pickKboDraft(l,id){const d=l.draft;if(!d||d.done||d.order[d.pick%10]!==l.userTeam)throw Error('지명 순서가 아닙니다.');const p=d.pool.find(p=>p.id===id);if(!p)throw Error('지명 가능한 선수가 아닙니다.');draftOne(l,p);autoDraftUntilUser(l);}
export function autoKboDraft(l){openKboDraft(l);while(!l.draft.done)draftOne(l,l.draft.pool[0]);}
// A new fictional international scouting class keeps foreign quotas viable
// after the 2026 player generation retires. It is not a real-world transfer feed.
function refreshInternational(l,r){
 const first=['Evan','Luis','Mateo','Jayden','Derek','Rafael','Cameron','Nolan','Julian','Andre','Marco','Cole','Miles','Diego','Caleb','Adrian'];
 const last=['Hollis','Montiel','Sutter','Valera','Baxter','Rosales','Vega','Hawthorne','Mercer','Avery','Cortez','Sierra','Hale','Fenn','Duarte','Silva'];
 const af=['사사키','나카무라','히라노','스즈키','마츠다','모리','천','린','왕','장','리','우','이시카와'];
 const al=['하루','렌','소타','유키','카이','료','웨이','하오','쥔','밍','위','젠','타쿠'];
 const seen=new Set([...l.teams.flatMap(all),...l.freeAgents].map(p=>p.name));
 for(const q of ['foreign','asia']){
  const count=q==='foreign'?26:12;
  for(let i=0;i<count;i++){
   let name,tries=0;do{name=q==='foreign'?pick(first,r)+' '+pick(last,r):pick(af,r)+' '+pick(al,r);}while(seen.has(name)&&++tries<80);
   if(seen.has(name))continue;seen.add(name);
   const pos=pick(['SP','SP','RP','1B','CF','RF','3B'],r),ovr=(q==='foreign'?72:64)+Math.floor(r()*14),age=24+Math.floor(r()*8);
   l.freeAgents.push(playerProfile(l.nextId++,name,pos,age,ovr,Math.min(91,ovr+5),q,r,{realName:false,originLeague:'국제 스카우팅',ageEstimated:false,salary:q==='asia'?200:Math.min(1400,460+Math.round((ovr-65)*36))}));
  }
 }
}
function aiKboMarket(l){
 for(const t of l.teams){if(t.id===l.userTeam)continue;
  for(const kind of ['foreign','asia','domestic']){
   const limit=kind==='foreign'?3:1;
   for(let i=0;i<limit;i++){
    if(kind==='foreign'&&quota(t).foreign>=3||kind==='asia'&&quota(t).asia>=1)break;
    const p=l.freeAgents.filter(p=>p.quota===kind&&!eligible(t,p)&&payroll(t)+p.salary<=t.budget&&(kind!=='domestic'||p.ovr>=73)).sort(valueSort)[0];
    if(!p)break;signKbo(l,p.id,t.id);
   }
  }autoKboRoster(t);
 }
}
export function nextKboSeason(l){
 if(l.phase!=='offseason')throw Error('오프시즌에만 가능합니다.');autoKboDraft(l);const r=random(l.rng);
 for(const p of l.freeAgents){for(const k of Object.keys(p.stats))if(typeof p.stats[k]==='number')p.career[k]=(p.career[k]||0)+p.stats[k];p.stats=emptyStats();p.age++;p.fatigue=0;}
 for(const t of l.teams){
  const roster=all(t);t.roster=[];t.reserve=[];
  for(const p of roster){
   for(const k of Object.keys(p.stats))if(typeof p.stats[k]==='number')p.career[k]=(p.career[k]||0)+p.stats[k];
   p.age++;p.service+=(p.stats.G>0?1:0);p.stats=emptyStats();p.fatigue=0;
   if(p.age>=43||(p.age>=36&&p.ovr<62&&r()<.4)){l.retired.push({id:p.id,name:p.name,age:p.age,year:l.season,career:p.career});continue;}
   const change=p.age<=25?Math.min(3,(p.potential-p.ovr)*.17)*(r()*.8+.4):p.age>=32?-(.7+(p.age-32)*.28+r()*1.2):(r()-.5)*2;
   const old=p.ovr;p.ovr=Math.round(clamp(p.ovr+change,35,Math.min(97,p.potential)));for(const k of Object.keys(p.skills))if(k!=='velocity'&&k!=='stamina')p.skills[k]=clamp(p.skills[k]+p.ovr-old,25,99);
   if(p.draftYear===l.season+1){p.age--;p.years=3;t.reserve.push(p);continue;}
   p.years--;if(p.years<=0&&p.quota==='domestic'&&p.service>=8&&r()<.18){p.salary=salary(p.ovr);l.freeAgents.push(p);continue;}
   if(p.years<=0&&p.quota!=='domestic'&&(p.age>=36&&p.ovr<74||r()<.08)){l.freeAgents.push(p);continue;}
   if(p.years<=0){p.years=p.quota==='domestic'?2:1;if(p.quota==='domestic')p.salary=salary(p.ovr);}
   t.reserve.push(p);
  }
  // Keep balanced viable organizations after retirement/FA, and respect 68 cap.
  for(const [arm,min] of [[true,15],[false,17]])while(t.reserve.filter(p=>isArm(p)===arm).length<min){const p=prospect(l,r,l.season+1,0);if(isArm(p)===arm)t.reserve.push(p);}
  if(!t.reserve.some(p=>p.pos==='C')){const p=prospect(l,r,l.season+1,0);p.pos='C';p.positions=[];t.reserve.push(p);}
  t.reserve.sort(valueSort);while(t.reserve.length>60){const counts=t.reserve.reduce((a,p)=>(a[isArm(p)?'arm':'bat']++,a.c+=p.pos==='C'?1:0,a),{arm:0,bat:0,c:0});const index=t.reserve.findLastIndex(p=>p.quota==='domestic'&&(isArm(p)?counts.arm>15:counts.bat>17)&&(p.pos!=='C'||counts.c>2));if(index<0)break;l.freeAgents.push(...t.reserve.splice(index,1));}
  autoKboRoster(t);t.W=t.L=t.T=t.RS=t.RA=t.streak=0;t.games=[];t.rotationIndex=0;t.budget=Math.max(t.budget,Math.ceil((payroll(t)+1200)/500)*500);
 }
 l.freeAgents=l.freeAgents.filter(p=>p.age<42);refreshInternational(l,r);aiKboMarket(l);l.freeAgents=['domestic','foreign','asia'].flatMap(q=>l.freeAgents.filter(p=>p.quota===q).sort(valueSort).slice(0,q==='domestic'?100:q==='foreign'?60:30));l.season++;l.phase='season';l.day=0;l.lastGame=null;l.draft=null;l.rng=r.state();news(l,l.season+' 시즌 개막');
}
const PREFIX='bd27-kbo-save-v1:';
export function kboSaves(storage=localStorage){const list=[];for(let i=0;i<storage.length;i++){const key=storage.key(i);if(!key?.startsWith(PREFIX))continue;try{const x=JSON.parse(decodeSave(storage.getItem(key)));if(x.schema==='bd27-kbo-1')list.push({key:key.slice(PREFIX.length),team:x.userTeam,season:x.season,day:x.day,phase:x.phase,W:x.teams[x.userTeam].W,L:x.teams[x.userTeam].L,T:x.teams[x.userTeam].T});}catch{}}return list;}
export function saveKbo(l,key,storage=localStorage){storage.setItem(PREFIX+key,encodeSave(JSON.stringify(l)));return key;}
export function loadKbo(key,storage=localStorage){const raw=storage.getItem(PREFIX+key);if(!raw)throw Error('세이브 없음');const l=JSON.parse(decodeSave(raw));if(l.schema!=='bd27-kbo-1'||l.teams?.length!==10||!l.teams[l.userTeam])throw Error('KBO 세이브 형식 오류');return l;}
export function deleteKbo(key,confirm,storage=localStorage){if(confirm!=='삭제')throw Error('삭제를 입력해 주세요.');storage.removeItem(PREFIX+key);}
export {battingAverage,ops,era};
