// Independent foreign leagues. Club and league identifiers are stable across saves.
export const WORLD_RULES={
 KBO:{name:'KBO LEAGUE',games:144,groups:['KBO'],clubs:[
 ['KIA','KIA 타이거즈','광주','#a6192e'],['SAM','삼성 라이온즈','대구','#074ca1'],['LG','LG 트윈스','서울','#a50034'],['DOO','두산 베어스','서울','#182b49'],['KT','KT 위즈','수원','#252525'],['SSG','SSG 랜더스','인천','#ce0e2d'],['LOT','롯데 자이언츠','부산','#002955'],['HAN','한화 이글스','대전','#ed6c00'],['NC','NC 다이노스','창원','#315b8c'],['KIW','키움 히어로즈','서울','#570514']
 ]},
 NPB:{name:'NIPPON PROFESSIONAL BASEBALL',games:143,groups:['Central','Pacific'],clubs:[
 ['HAN','Hanshin Tigers','Nishinomiya','#e6b422'],['YOM','Yomiuri Giants','Tokyo','#e97910'],['YOK','Yokohama DeNA BayStars','Yokohama','#005ac5'],['HIR','Hiroshima Toyo Carp','Hiroshima','#dd1a22'],['CHU','Chunichi Dragons','Nagoya','#003b70'],['YAK','Tokyo Yakult Swallows','Tokyo','#26872a'],
 ['SOF','Fukuoka SoftBank Hawks','Fukuoka','#daa520'],['NIP','Hokkaido Nippon-Ham Fighters','Kitahiroshima','#1572bb'],['ORI','Orix Buffaloes','Osaka','#1f3157'],['RAK','Tohoku Rakuten Golden Eagles','Sendai','#81082b'],['SEI','Saitama Seibu Lions','Tokorozawa','#153b65'],['LOT','Chiba Lotte Marines','Chiba','#25282b']
 ]}
};
const rng=seed=>{let a=seed>>>0;return()=>{a=(a+0x6d2b79f5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};};
function roundRobin(ids){const a=ids.slice(),out=[];for(let i=0;i<a.length-1;i++){out.push(Array.from({length:a.length/2},(_,j)=>[a[j],a[a.length-1-j]]));a.splice(1,0,a.pop());}return out;}
export function worldSchedule(key){
 const rule=WORLD_RULES[key],ids=rule.clubs.map((_,i)=>i),out=[];
 if(key==='KBO'){const rounds=roundRobin(ids);for(let c=0;c<16;c++)for(const round of rounds)out.push(round.map(([a,b])=>c%2?[b,a]:[a,b]));}
 else{const a=roundRobin(ids.slice(0,6)),b=roundRobin(ids.slice(6)),inter=Array.from({length:6},(_,j)=>Array.from({length:6},(_,i)=>[i,6+(i+j)%6]));
  // 125 intraleague + 18 interleague games. Balance the odd additional game
  // in each pairing so each club plays exactly 71 or 72 home games.
  const balanced=([x,y])=>{const a=x%6,b=y%6,d=(b-a+6)%6;return d<3||d===3&&a<3?[x,y]:[y,x];};
  for(let c=0;c<25;c++){for(let k=0;k<5;k++)out.push([...a[k],...b[k]].map(pair=>{const [x,y]=balanced(pair);return c%2?[y,x]:[x,y];}));if(c===6||c===7||c===8)for(const round of inter)out.push(round.map(([x,y])=>c===7||c===8&&(x+y)%2===1?[y,x]:[x,y]));}}
 return out;
}
const schedules=Object.fromEntries(Object.keys(WORLD_RULES).map(k=>[k,worldSchedule(k)]));
function newLeague(l,key,old){const r=rng(l.seed^Math.imul(l.season,10709)^(key==='KBO'?0x7253:0x7433)),rule=WORLD_RULES[key];return {year:l.season,round:0,teams:rule.clubs.map((_,i)=>({strength:Math.max(47,Math.min(84,Math.round((old?.teams[i]?.strength??(59+r()*17))+(r()-.5)*7))),W:0,L:0,T:0,RS:0,RA:0})),history:old?.history||[],results:[],champion:null};}
export function ensureWorld(l){
 if(l.world?.version!==1||!l.world.leagues){l.world={version:1,leagues:{}};}
 let changed=false;for(const key of Object.keys(WORLD_RULES))if(!l.world.leagues[key]){l.world.leagues[key]=newLeague(l,key);changed=true;}return changed;
}
const chance=(a,b)=>1/(1+Math.exp((b-a)/16));
const poisson=(r,mean)=>{let n=0,x=r();const lim=Math.exp(-mean);while(x>lim&&n<20){n++;x*=r();}return n;};
function game(l,key,state,i,a,b,j){const A=state.teams[a],B=state.teams[b],r=rng(l.seed^Math.imul(state.year,104729)^Math.imul(i+1,98317)^Math.imul(j+1,39371)^(key==='KBO'?0x5123:0x7231));let x=poisson(r,3.9+(A.strength-B.strength)*.045),y=poisson(r,4.1+(B.strength-A.strength)*.045);if(x===y&&r()>.025){if(r()<chance(A.strength,B.strength+1))x++;else y++;}A.RS+=x;A.RA+=y;B.RS+=y;B.RA+=x;if(x===y){A.T++;B.T++;}else if(x>y){A.W++;B.L++;}else{A.L++;B.W++;}return [a,b,x,y];}
export function worldStandings(key,state,group=null){return state.teams.map((t,id)=>({...t,id,pct:t.W/(t.W+t.L||1),group:WORLD_RULES[key].groups[key==='NPB'&&id>=6?1:0]})).filter(t=>!group||t.group===group).sort((a,b)=>b.pct-a.pct||(b.RS-b.RA)-(a.RS-a.RA)||a.id-b.id);}
function playoff(l,key,state){const r=rng(l.seed^Math.imul(state.year,60209)^(key==='KBO'?0x1933:0x1223)),series=[];const run=(a,b,n,label)=>{let x=0,y=0;while(x<n&&y<n){if(r()<chance(state.teams[a].strength,state.teams[b].strength))x++;else y++;}series.push([label,a,b,x,y]);return x===n?a:b;};if(key==='KBO'){const s=worldStandings(key,state).map(t=>t.id),wild=run(s[3],s[4],1,'WILD CARD'),semi=run(s[2],wild,3,'준플레이오프'),po=run(s[1],semi,3,'플레이오프');state.champion=run(s[0],po,4,'한국시리즈');}else{const winners=WORLD_RULES[key].groups.map(g=>{const s=worldStandings(key,state,g).map(t=>t.id),first=run(s[1],s[2],2,g+' FIRST');return run(s[0],first,4,g+' FINAL');});state.champion=run(winners[0],winners[1],4,'日本シリーズ');}state.series=series;}
export function worldTick(l,force=false){ensureWorld(l);for(const [key,state] of Object.entries(l.world.leagues)){if(key==='KBO'&&l.kbo)continue;const rounds=schedules[key],target=force?rounds.length:Math.floor(l.day/l.schedule.length*rounds.length);while(state.round<target){const i=state.round;state.results.push(rounds[i].map(([a,b],j)=>game(l,key,state,i,a,b,j)));state.round++;}if(force&&state.champion===null)playoff(l,key,state);}}
export function rolloverWorld(l,next){ensureWorld(l);worldTick(l,true);for(const [key,state] of Object.entries(l.world.leagues)){if(key==='KBO'&&l.kbo)continue;const history=[...state.history,{year:state.year,champion:state.champion,teams:state.teams.map(t=>[t.W,t.L,t.T,t.RS,t.RA]),series:state.series}];l.world.leagues[key]=newLeague({...l,season:next},key,{...state,history});}}

// Fictional transfer candidates generated once per career year, separate from the
// public roster snapshot. MLB fee tiers are shared with the KBO front office.
export function postingFeeUSD(total){return Math.round(Math.min(total,25e6)*.2+Math.min(Math.max(0,total-25e6),25e6)*.175+Math.max(0,total-50e6)*.15);}
export function worldPostingCandidates(l,key){
 const rule=WORLD_RULES[key];if(!rule)return [];
 if(key==='KBO'&&l.kbo){const k=l.kbo;if(k.phase!=='offseason')return [];return k.teams.filter(t=>!k.office.postings.some(d=>d.year===k.season&&d.team===t.id)).flatMap(t=>[...t.roster,...t.reserve].filter(p=>p.quota==='domestic'&&p.service>=7&&p.ovr>=72&&[...t.roster,...t.reserve].filter(x=>['SP','RP'].includes(x.pos)===['SP','RP'].includes(p.pos)).length>(['SP','RP'].includes(p.pos)?13:14)&&!(p.pos==='C'&&[...t.roster,...t.reserve].filter(x=>x.pos==='C').length<=1)).sort((a,b)=>b.ovr-a.ovr).slice(0,1).map(p=>{const ovr=Math.max(48,p.ovr-7),years=Math.max(1,Math.min(4,Math.floor((ovr-58)/5))),annual=Math.max(800000,Math.round((ovr-60)*300000/50000)*50000);return {id:'KBO-real-'+k.season+'-'+p.id,kboPlayerId:p.id,key,name:p.name,pos:p.pos,age:p.age,ovr,potential:Math.max(ovr,p.potential-7),club:t.id,years,annual,fee:postingFeeUSD(annual*years),signed:false};}));}
 const r=rng(l.seed^Math.imul(l.season,37691)^(key==='KBO'?0x52193:0x72913)),first=key==='KBO'?['김','박','정','윤','오','강','임','한','신','이']:['나카노','타나카','시마다','하야카와','사쿠라이','모리타','오카다','하라','카토','우에노'],last=key==='KBO'?['도준','현서','재원','민석','준희','성현','우진','하민','태성','지후']:['렌','소타','하야토','아키라','유토','카이','유키','리쿠','켄토','타쿠미'],positions=['SP','RP','SS','CF','SP','1B'];
 return positions.map((pos,i)=>{const id=key+'-'+l.season+'-'+i,age=25+Math.floor(r()*7),ovr=65+Math.floor(r()*(key==='NPB'?19:16)),years=Math.max(1,Math.min(5,Math.round((ovr-60)/5-(age-27)*.3))),annual=Math.round((.8+Math.max(0,ovr-64)*.43)*(1+r()*.2)*1e6/50000)*50000,club=Math.floor(r()*rule.clubs.length),name=first[(i+Math.floor(r()*first.length))%first.length]+(key==='KBO'?'':' ')+last[(i+Math.floor(r()*last.length))%last.length];
  return {id,key,name,pos,age,ovr,potential:Math.min(92,ovr+Math.max(1,30-age)),club,years,annual,fee:postingFeeUSD(annual*years),signed:(l.market?.worldPosting||[]).some(x=>x.id===id)};
 });
}
