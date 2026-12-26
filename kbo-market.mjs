import {quoteKbo,quoteKboRenewal,signKbo,renewKbo,reconcileKboRoster,kboDate,kboTradeRights,isArm,payroll,quota} from './kbo-franchise.mjs?v=0.11.4';
import {recordOffice} from './kbo-office.mjs?v=0.11.4';
import {renewalDemand} from './kbo-contracts.mjs?v=0.11.4';
import {refreshKboMLBMarket,settleKboMLBSignings} from './universe.mjs?v=0.11.4';
const all=t=>[...t.roster,...t.reserve],fail=reason=>({ok:false,reason}),ok=reason=>({ok:true,reason});
export function ensureKboMarket(k){const o=k.office;o.offers??=[];o.offerClock??=0;o.nextOfferId??=1;return o;}
export const kboClubOffers=k=>ensureKboMarket(k).offers.filter(o=>o.team===k.userTeam||o.kind==='trade'&&o.trade.other===k.userTeam);
export const kboPending=k=>ensureKboMarket(k).offers.filter(o=>o.status==='pending');
export const kboBids=(k,id,kind='fa')=>kboPending(k).filter(o=>o.kind===kind&&o.playerId===id);
export function kboTradeOpen(k){return k.phase==='offseason'||k.phase==='season'&&kboDate(k).slice(5)<='07-31';}
const value=p=>Math.max(2,Math.pow(Math.max(0,p.ovr-35),1.35)/4+Math.max(0,p.potential-p.ovr)*.6-Math.max(0,p.age-30)*1.5);
const pickValue=x=>Math.max(1,24/Math.pow(x.round,.8));
export function evaluateKboTrade(k,trade,team=k.userTeam,judge=true){
 const t=k.teams[team],u=k.teams[trade.other];if(!t||!u||t===u)return fail('상대 구단을 선택하세요.');
 if(!kboTradeOpen(k))return fail('트레이드 기간 종료 · 7월 31일 이후 오프시즌까지 대기');
 if(!trade.give||!trade.get)return fail('자산 선택 필요');
 const rights=kboTradeRights(k),get=(side,club)=>{
  const a=trade[side];if(!Array.isArray(a.players)||!Array.isArray(a.picks)||!Number.isSafeInteger(a.cash)||a.cash<0||a.intl||new Set(a.players).size!==a.players.length||new Set(a.picks).size!==a.picks.length)return null;
  const players=a.players.map(id=>all(club).find(p=>p.id===id&&p.quota==='domestic')),picks=a.picks.map(id=>rights.find(x=>x.id===id&&x.owner===club.id&&!x.used));
  if(players.some(x=>!x)||picks.some(x=>!x)||a.cash>Math.max(0,club.cash)||!players.length&&!picks.length&&!a.cash)return null;
  return {players,picks,cash:a.cash,val:players.reduce((n,p)=>n+value(p),0)+picks.reduce((n,x)=>n+pickValue(x),0)+a.cash/35};
 };
 const a=get('give',t),b=get('get',u);if(!a||!b)return fail('유효한 양쪽 거래 자산이 필요합니다. (국내 선수·지명권·현금)');
 const viable=(club,out,inc)=>{const roster=all(club).filter(p=>!out.players.includes(p)).concat(inc.players);return roster.length<=68&&roster.filter(isArm).length>=13&&roster.filter(p=>!isArm(p)).length>=14&&roster.some(p=>p.pos==='C')&&(k.unlimited&&club.id===k.userTeam||roster.reduce((n,p)=>n+p.salary,0)<=club.budget);};
 if(!viable(t,a,b)||!viable(u,b,a))return fail('선수단 필수 인원·68명 한도 또는 연봉 예산을 확인하세요.');
 const result={offered:a.val,wanted:b.val,a,b};
 if(judge&&a.val<b.val*.93)return {...fail('상대 구단이 요구하는 가치에 못 미칩니다.'),...result};
 return {...ok('거래 조건 협상 가능'),...result};
}
function applyTrade(k,trade,team,judge=true){
 const v=evaluateKboTrade(k,trade,team,judge);if(!v.ok)return v;const t=k.teams[team],u=k.teams[trade.other],{a,b}=v;
 for(const [club,out,inc] of [[t,a,b],[u,b,a]]){club.roster=club.roster.filter(p=>!out.players.includes(p));club.reserve=club.reserve.filter(p=>!out.players.includes(p)).concat(inc.players);club.cash+=inc.cash-out.cash;for(const x of inc.picks)x.owner=club.id;reconcileKboRoster(k,club);}
 recordOffice(k,t.name+' ↔ '+u.name+' · '+[...a.players.map(p=>p.name),...a.picks.map(p=>'R'+p.round),a.cash?'현금 '+a.cash/100+'억':''].filter(Boolean).join(' + ')+' / '+[...b.players.map(p=>p.name),...b.picks.map(p=>'R'+p.round),b.cash?'현금 '+b.cash/100+'억':''].filter(Boolean).join(' + '),'trade');
 return ok('트레이드 성사');
}
const date=(k,o)=>k.phase==='offseason'?k.season+' 오프시즌 · '+o.offerClock+'일차':kboDate(k);
function create(k,fields,min,max){const o=ensureKboMarket(k),id=o.nextOfferId++,record={id,...fields,status:'pending',submittedDate:date(k,o),due:o.offerClock+min+(id% (max-min+1))};o.offers.unshift(record);o.offers=o.offers.filter((x,i)=>i<300||x.status==='pending');return record;}
export function submitKboContract(k,id,terms,team=k.userTeam,kind='fa'){
 const pending=kboBids(k,id,kind);if(pending.some(x=>x.team===team))return fail('이미 답변 대기 중인 제안이 있습니다.');
 const q=(kind==='renew'?quoteKboRenewal:quoteKbo)(k,id,team,{...terms,preview:true});if(q.error)return fail(q.error);
 const p=kind==='renew'?all(k.teams[team]).find(p=>p.id===id):k.freeAgents.find(p=>p.id===id);
 create(k,{kind,team,playerId:id,playerName:p.name,terms:{...terms,years:q.years,annual:q.annual}},2,7);
 // When a human bids for an attractive FA, eligible CPU clubs can join the auction.
 if(kind==='fa'&&team===k.userTeam&&k.humanManaged!==false&&p.ovr>=52){
  const cap=p.quota==='foreign'?1400:p.quota==='asia'?280:99999,n=ensureKboMarket(k).offerClock;
  const candidates=k.teams.filter(t=>t.id!==team).sort((a,b)=>((a.id+n)%10)-((b.id+n)%10));
  for(const t of candidates){if(kboBids(k,id).length>=3)break;const annual=Math.min(cap,Math.max(30,Math.round(p.salary*(1.01+(t.id%4)*.045))));submitKboContract(k,id,{years:p.quota==='domestic'?2:1,annual},t.id,'fa');}
 }
 return ok('계약 제안 접수 · 2–7일 내 답변');
}
export function submitKboTrade(k,trade,team=k.userTeam,incoming=false){
 const v=evaluateKboTrade(k,trade,team,false);if(!v.ok)return v;
 if(kboPending(k).some(o=>o.kind==='trade'&&o.team===team&&o.trade.other===trade.other))return fail('이 구단에 이미 진행 중인 트레이드가 있습니다.');
 const names=x=>[...x.players.map(p=>p.name),...x.picks.map(x=>'R'+x.round+' '+k.teams[x.original].abbr),...(x.cash?['현금 '+(x.cash/100).toFixed(2)+'억원']:[])];
 create(k,{kind:'trade',team,trade:structuredClone(trade),incoming,giveNames:names(v.a),getNames:names(v.b)},1,4);return ok('트레이드 제안 접수 · 1–4일 내 답변');
}
function resolve(k,o,status,reason){o.status=status;o.reason=reason;o.resolvedDate=date(k,ensureKboMarket(k));}
export function withdrawKboOffer(k,id){const o=kboPending(k).find(o=>o.id===id&&o.team===k.userTeam);if(!o)return fail('철회 가능한 제안 없음');resolve(k,o,'withdrawn','제안 철회');return ok('제안 철회 완료');}
export function respondKboTrade(k,id,accept){const o=kboPending(k).find(o=>o.id===id&&o.kind==='trade'&&o.incoming&&o.trade.other===k.userTeam);if(!o)return fail('유효한 수신 제안 없음');const r=accept?applyTrade(k,o.trade,o.team,false):fail('감독이 제안을 거절했습니다.');resolve(k,o,r.ok?'accepted':'rejected',r.reason);return accept?r:ok(r.reason);}
const strength=o=>o.terms.annual+(o.terms.bonus||0)+(o.terms.optionCost||0)*.8+Math.min(5,o.terms.years)*10;
function resolveOffers(k){
 const office=ensureKboMarket(k),pending=kboPending(k);
 for(const o of pending.filter(o=>o.kind==='trade'&&o.due<=office.offerClock)){
  if(o.incoming&&k.humanManaged!==false&&o.trade.other===k.userTeam){if(office.offerClock>=o.due+7)resolve(k,o,'rejected','응답 기한 만료');continue;}
  const v=applyTrade(k,o.trade,o.team,true);resolve(k,o,v.ok?'accepted':'rejected',v.reason);
 }
 for(const o of pending.filter(o=>o.kind==='renew'&&o.due<=office.offerClock)){try{renewKbo(k,o.playerId,o.team,o.terms);resolve(k,o,'accepted','재계약 성사');}catch(e){resolve(k,o,'rejected',e.message);}}
 const ids=new Set(pending.filter(o=>o.kind==='fa'&&o.due<=office.offerClock).map(o=>o.playerId));
 for(const id of ids){
  const bids=kboBids(k,id).sort((a,b)=>strength(b)-strength(a)||a.id-b.id);
  if(!k.freeAgents.some(p=>p.id===id)){for(const o of bids)resolve(k,o,'lost','다른 구단과 계약 또는 시장 이탈');continue;}
  // Allow the strongest live bid to finish its review before deciding the auction.
  if(bids[0]?.due>office.offerClock)continue;
  let winner=false;for(const o of bids){if(winner){resolve(k,o,'lost','다른 구단 제안 선택');continue;}if(o.due>office.offerClock)continue;try{signKbo(k,id,o.team,o.terms);resolve(k,o,'accepted','계약 성사');winner=true;}catch(e){resolve(k,o,'rejected',e.message);}}
 }
}
function cpuBids(k){
 const o=ensureKboMarket(k),clubs=k.teams.filter(t=>k.humanManaged===false||t.id!==k.userTeam),team=clubs[o.offerClock%clubs.length];if(!team)return;
 if(k.phase==='offseason'){const p=all(team).filter(p=>p.quota!=='domestic'&&p.years<=1&&p.signedSeason!==k.season+1&&p.age<37&&p.ovr>=55&&!kboBids(k,p.id,'renew').length).sort((a,b)=>b.ovr-a.ovr)[0];if(p){submitKboContract(k,p.id,{years:1,annual:renewalDemand(p)},team.id,'renew');return;}}
 const items=k.freeAgents.filter(p=>p.quota==='domestic'?k.phase==='offseason'&&p.ovr>=53:p.quota==='foreign'?quota(team).foreign<3:quota(team).asia<1).sort((a,b)=>b.ovr-a.ovr);
 for(const p of items){const terms={years:p.quota==='domestic'?2:1,annual:Math.min(p.salary,p.quota==='foreign'?1400:p.quota==='asia'?280:99999)};if(submitKboContract(k,p.id,terms,team.id).ok)break;}
}
function cpuTrade(k){
 if(!kboTradeOpen(k))return;const o=ensureKboMarket(k),human=k.humanManaged!==false,round=Math.floor(o.offerClock/14),incoming=human&&round%2===1&&!kboPending(k).some(x=>x.incoming);
 const cpu=k.teams.filter(t=>!human||t.id!==k.userTeam),t=incoming?k.teams[k.userTeam]:cpu[round%cpu.length],other=cpu.find((x,i)=>x!==t&&i>round%cpu.length)||cpu.find(x=>x!==t);if(!t||!other)return;
 const busy=new Set(kboPending(k).filter(x=>x.kind==='trade').flatMap(x=>[...x.trade.give.players,...x.trade.get.players]));
 const target=all(t).filter(p=>p.quota==='domestic'&&!t.roster.includes(p)&&p.age<30&&!busy.has(p.id)).sort((a,b)=>b.ovr-a.ovr)[0];if(!target)return;
 const list=all(other).filter(p=>p.quota==='domestic'&&!busy.has(p.id)&&Math.abs(value(p)-value(target))<5).sort((a,b)=>Math.abs(value(a)-value(target))-Math.abs(value(b)-value(target)));
 for(const p of list){const trade={other:t.id,give:{players:[p.id],picks:[],cash:0,intl:0},get:{players:[target.id],picks:[],cash:0,intl:0}};if(evaluateKboTrade(k,trade,other.id,true).ok&&submitKboTrade(k,trade,other.id,incoming).ok)break;}
}
export function kboMarketTick(root,{newBids=true}={}){
 const k=root.kbo;if(!k)return;const o=ensureKboMarket(k),stamp=root.season+':'+root.market.phase+':'+(root.market.phase==='offseason'?root.market.offseasonDay:root.day);if(o.offerStamp===stamp)return;o.offerStamp=stamp;o.offerClock++;
 if(kboPending(k).some(x=>x.kind==='fa')||newBids&&o.offerClock%3===0)refreshKboMLBMarket(root);
 resolveOffers(k);settleKboMLBSignings(root);
 if(newBids&&['offseason','season'].includes(k.phase)&&o.offerClock%3===0)cpuBids(k);
 if(newBids&&o.offerClock%14===0)cpuTrade(k);
}
