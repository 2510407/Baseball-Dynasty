import {allPlayers,count40,payroll,taxPayroll,taxEstimate,CBT,dollars,MIN,contractInfo,contractLabel,tradeOpen,assetValue,emptyTrade,evaluateTrade,offerDemand,signFA,extendPlayer,executeTrade,placeWaiver,claimWaiver,nonTender,moveRoster,finishSeason,enterOffseason,advanceMarket,nextSeason,startDraft,draftPick,autoDraft,qualifyingOffer,qualifyingAmount,decideOption,arbitrate,rule5Candidates,rule5Pick} from './transactions.mjs?v=0.6.0.1';
import {displayTeam} from './visual-pack.mjs?v=0.4.9';
import {dateAt,isPitcher} from './engine.mjs?v=0.6.0.1';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(label,action,cl='',disabled=false)=>'<button class="mk-button '+cl+'" data-action="mk:'+esc(action)+'" '+(disabled?'disabled':'')+'>'+esc(label)+'</button>';
const profile=(p,label=p.name)=>'<button class="mk-player-link" data-action="player:'+p.id+'">'+esc(label)+'</button>';
const tabs=[['trades','TRADES'],['fa','FREE AGENTS'],['contracts','CONTRACTS'],['waivers','WAIVERS'],['draft','DRAFT'],['rule5','RULE 5'],['offseason','SEASON'],['log','TRANSACTIONS']];
export const marketLabels=Object.fromEntries(tabs);
export const newMarketState=()=>({tab:'trades',trade:emptyTrade(),faId:null,contractId:null,years:1,salary:1,option:'',filter:'ALL',search:'',result:'',resultOK:false,confirmSeason:false});
const code=t=>displayTeam(t).abbr;
const teamOpt=(l,id,label)=>'<option value="'+id+'">'+esc(label(l.teams[id]))+'</option>';
const row=(p,t,selected,action,year)=>{const c=contractInfo(p,year),role=t?(t.roster.includes(p)?'26':t.reserve.includes(p)?'40':'MiLB'):'FA';return '<button class="mk-row '+(selected?'selected':'')+'" data-action="mk:'+esc(action)+'"><span>'+esc(p.pos)+'</span><strong>'+esc(p.name)+'<small>'+role+' · '+esc(c.status)+'</small></strong><b>'+p.ovr+'</b><span>'+esc(c.salary)+'</span><span>'+esc(c.fa)+'</span></button>';};
const columns='<div class="mk-row mk-table-head"><span>POS</span><strong>PLAYER</strong><b>OVR</b><span>SALARY</span><span>FA</span></div>';
const sorted=a=>a.slice().sort((a,b)=>b.ovr-a.ovr||a.name.localeCompare(b.name));
const match=(p,s)=> (s.filter==='ALL'||(s.filter==='P'?isPitcher(p):s.filter==='BAT'?!isPitcher(p):p.pos===s.filter))&&p.name.toLowerCase().includes(s.search.toLowerCase());
const field=(key,val,type='number',min=0,step=.25)=>'<input data-market-field="'+key+'" type="'+type+'" value="'+esc(val)+'" min="'+min+'" step="'+step+'" autocomplete="off">';
const controls=s=>'<div class="mk-filter"><label>포지션 <select data-market-field="filter">'+['ALL','P','BAT','SP','RP','C','1B','2B','3B','SS','LF','CF','RF','DH'].map(k=>'<option '+(s.filter===k?'selected':'')+'>'+k+'</option>').join('')+'</select></label><label>선수 검색 '+field('search',s.search,'search')+'</label>'+btn('적용','filter')+'</div>';
const status=(s)=>s.result?'<div class="mk-message '+(s.resultOK?'ok':'error')+'" role="status">'+esc(s.result)+'</div>':'';
const compact=(title,value,sub='')=>'<div class="mk-number"><small>'+esc(title)+'</small><strong>'+esc(value)+'</strong>'+(sub?'<span>'+esc(sub)+'</span>':'')+'</div>';
const board=(title,sub,body,footer='')=>'<section class="mk-board"><header><h2>'+esc(title)+'</h2><span>'+esc(sub)+'</span></header>'+body+(footer?'<footer>'+footer+'</footer>':'')+'</section>';
const section=(title,body)=>'<section class="mk-info"><h3>'+esc(title)+'</h3>'+body+'</section>';
function tradeSide(l,t,s,side){
 const chosen=s.trade[side],players=sorted(allPlayers(t)).filter(p=>match(p,s));
 const picks=l.market.phase!=='regular'?[]:l.market.picks.filter(p=>p.owner===t.id&&!p.used&&!p.traded);
 return board(code(t), count40(t)+'/40 · '+dollars(payroll(t)),columns+'<div class="mk-scroll" data-scroll-key="mk-'+side+'">'+players.map(p=>row(p,t,chosen.players.includes(p.id),'asset:'+side+':'+p.id,l.season)).join('')+'</div>',
 '<div class="mk-assets"><div>'+chosen.players.length+'명 선택'+(chosen.players.length?'<span>'+esc(chosen.players.map(id=>allPlayers(t).find(p=>p.id===id)?.name).join(', '))+'</span>':'')+'</div><div class="mk-money-fields"><label>현금 $M '+field(side+'Cash',chosen.cash/1e6)+'</label><label>국제계약금 $M '+field(side+'Intl',chosen.intl/1e6)+'</label></div><div class="mk-picks">'+(picks.map(p=>btn('CB '+p.round+' · '+p.year,'pick:'+side+':'+p.id,chosen.picks.includes(p.id)?'active':'')).join('')||'<small>거래 가능한 지명권 없음</small>')+'</div></div>');
}
function trade(l,s,label){
 const t=l.teams[l.userTeam],o=l.teams[s.trade.other],v=evaluateTrade(l,s.trade);
 return '<div class="mk-topbar"><strong>TRADE PROPOSAL</strong><label>상대 구단 <select data-market-field="other"><option value="">선택</option>'+l.teams.filter(x=>x.id!==t.id).map(x=>'<option value="'+x.id+'" '+(s.trade.other===x.id?'selected':'')+'>'+esc(label(x))+'</option>').join('')+'</select></label>'+controls(s)+'</div><div class="mk-dual">'+tradeSide(l,t,s,'give')+(o?tradeSide(l,o,s,'get'):board('상대 구단','', '<div class="mk-empty">구단을 선택하세요.</div>'))+'</div><div class="mk-trade-footer"><div>'+compact('보내는 자산',v.offered===undefined?'—':v.offered.toFixed(1))+compact('받는 자산',v.wanted===undefined?'—':v.wanted.toFixed(1))+'</div><span class="mk-trade-eval '+(v.ok?'ok':'')+'">'+esc(tradeOpen(l)?v.reason:'트레이드 마감 · 7월 31일')+'</span>'+btn('평가','preview-trade')+btn('초기화','clear-trade')+btn('제안하기','submit-trade','primary',!o||!tradeOpen(l))+'</div>';
}
const offerForm=(s,p,mode)=>'<div class="mk-offer"><label>계약 기간 (년) '+field('years',s.years,'number',1,1)+'</label><label>연봉 ($M) '+field('salary',s.salary,'number',.78,.05)+'</label><label>계약 옵션 <select data-market-field="option">'+[['','없음'],['Club option','구단 옵션'],['Player option','선수 옵션']].map(([v,n])=>'<option value="'+v+'" '+(s.option===v?'selected':'')+'>'+n+'</option>').join('')+'</select></label>'+compact('보장 총액',dollars(Math.round(s.years*s.salary*1e6)))+btn(mode==='fa'?'계약 제안':'연장 제안',mode==='fa'?'sign':'extend','primary')+'</div>';
function detail(p,l,s,mode,t){
 if(!p)return '<div class="mk-empty">선수를 선택하세요.</div>';
 const c=contractInfo(p,l.season),d=offerDemand(p),clubOption=p.contract.options?.find(x=>x.year===l.season+1&&x.type==='Club option');
 return '<div class="mk-detail"><div class="mk-identity"><span class="mk-ovr">'+p.ovr+'</span><div><small>'+esc(p.pos)+' · '+(p.ageKnown===false?'—':p.age)+'세</small><h2>'+esc(p.name)+'</h2></div>'+profile(p,'프로필')+'</div><div class="mk-metrics">'+compact('연봉',c.salary)+compact('FA 예정',c.fa)+compact('서비스 타임',c.service)+compact('신분',c.status)+'</div>'+section('계약 조건','<div class="mk-metrics">'+compact('희망 기간',d.years+'년')+compact('희망 연봉',dollars(d.salary))+compact('계약 만료',c.end)+compact('마이너 옵션',p.contract.optionYears??0)+'</div>')+(c.options.length?section('계약 옵션',c.options.map(x=>'<p>'+x.year+' · '+esc(x.type)+' · '+dollars(x.amount)+'</p>').join('')):'')+offerForm(s,p,mode)+(mode==='fa'&&p.qoEligible&&p.formerTeam===l.userTeam&&l.market.phase==='offseason'&&l.market.offseasonDay<=5?section('QUALIFYING OFFER',btn('1년 '+dollars(qualifyingAmount(l))+' 제안','qo','primary')):'')+(mode==='contracts'&&l.market.phase==='postseason'&&clubOption?section('CLUB OPTION',btn(p.contract.optionDecision===true?'행사 선택됨':'옵션 행사','exercise-option','primary')+btn(p.contract.optionDecision===false?'거절 선택됨':'옵션 거절','decline-option','danger')):'')+(mode==='contracts'&&p.contract.arbPending?section('SALARY ARBITRATION','<p>연봉조정 희망액 '+dollars(p.contract.salary)+'</p>'+btn('입력 연봉으로 조정 제안','arbitrate','primary')):'')+(mode==='contracts'?'<div class="mk-actions">'+btn('DFA / 웨이버','dfa','danger',p.contract.status==='minor')+btn('논텐더','non-tender','danger',l.market.phase!=='offseason'||!['arb','prearb','control'].includes(p.contract.status))+btn(t.roster.includes(p)?'마이너 옵션':'콜업',t.roster.includes(p)?'option-down':'callup','',t.roster.includes(p)&&(p.contract.rule5||p.contract.optionYears<=0&&p.optionUsedSeason!==l.season))+'</div>':'')+'<small class="mk-source">'+esc(c.source)+(p.contract.salaryEstimated?' · 연봉 추정':'')+'</small></div>';
}
function fa(l,s){const list=sorted(l.market.freeAgents).filter(p=>match(p,s)),p=l.market.freeAgents.find(p=>p.id===s.faId);
 return '<div class="mk-topbar"><strong>'+l.market.freeAgents.length+' FREE AGENTS</strong>'+controls(s)+'</div><div class="mk-dual">'+board('FA 시장',list.length+'명',columns+'<div class="mk-scroll" data-scroll-key="mk-fa">'+list.map(p=>row(p,null,p.id===s.faId,'fa-select:'+p.id,l.season)).join('')+'</div>')+board('NEGOTIATION','계약 제안',detail(p,l,s,'fa'))+'</div>';
}
function contracts(l,s){const t=l.teams[l.userTeam],list=sorted(allPlayers(t)).filter(p=>match(p,s)),p=allPlayers(t).find(p=>p.id===s.contractId);
 return '<div class="mk-finances">'+compact('PAYROLL',dollars(payroll(t)))+compact('구단 예산',l.options?.unlimitedBudget?'UNLIMITED':dollars(t.budget+(t.cashBalance||0)))+compact('CBT PAYROLL',dollars(taxPayroll(t)))+compact('예상 사치세',dollars(taxEstimate(t)))+compact('40인',count40(t)+'/40')+compact('활성',t.roster.length+'/26')+'</div><div class="mk-topbar">'+controls(s)+'</div><div class="mk-dual">'+board('구단 보유 선수',list.length+'명',columns+'<div class="mk-scroll" data-scroll-key="mk-contract">'+list.map(p=>row(p,t,p.id===s.contractId,'contract-select:'+p.id,l.season)).join('')+'</div>')+board('PLAYER CONTRACT','계약 / 로스터',detail(p,l,s,'contracts',t))+'</div>';
}
function waivers(l){return board('WAIVER WIRE',l.market.waivers.length+'명','<div class="mk-scroll">'+(l.market.waivers.map(w=>'<div class="mk-waiver"><span>'+esc(code(l.teams[w.owner]))+'</span>'+profile(w.p)+'<b>'+w.p.ovr+'</b><span>'+dollars(w.p.contract.salary)+'</span>'+btn(w.claims.includes(l.userTeam)?'신청 완료':'클레임','claim:'+w.p.id,'primary',w.owner===l.userTeam||w.claims.includes(l.userTeam))+'</div>').join('')||'<div class="mk-empty">등록된 웨이버 선수가 없습니다.</div>')+'</div>');}
function draft(l){const d=l.market.draft;if(!d)return board('RULE 4 DRAFT','20 ROUNDS','<div class="mk-draft-start"><h2>'+l.season+' 신인 드래프트</h2><p>7월부터 지명 가능 · 20라운드 및 경쟁균형 지명</p>'+btn('드래프트 시작','start-draft','primary',l.market.phase!=='regular'||dateAt(l.day,l.season).slice(5)<'07-01')+'</div>');
 const next=d.picks[d.index];return '<div class="mk-topbar"><strong>'+(next?'ROUND '+next.round+' · PICK '+(d.index+1):'DRAFT COMPLETE')+'</strong>'+btn('남은 지명 자동 진행','auto-draft','',!next)+'</div><div class="mk-dual">'+board('DRAFT BOARD',d.pool.length+'명','<div class="mk-scroll" data-scroll-key="mk-draft">'+d.pool.slice(0,160).map(p=>'<div class="mk-draft-row"><span>'+p.pos+'</span><strong>'+esc(p.name)+'</strong><span>'+p.age+'세</span><b>'+p.ovr+' / '+p.potential+'</b>'+btn('지명','draft-pick:'+p.id,'primary',!next)+'</div>').join('')+'</div>')+board('구단 지명',d.userPicks.length+'명','<div class="mk-scroll">'+d.userPicks.map(x=>'<div class="mk-waiver"><span>R '+x.round+'</span><strong>'+esc(x.name)+'</strong></div>').join('')+'</div>')+'</div>';
}
function season(l,s,label){const m=l.market,phase=m.phase,post=m.postseason;
 return '<div class="mk-season-panel">'+compact('SEASON',l.season)+compact('PHASE',phase.toUpperCase())+compact('정규 시즌',l.teams[l.userTeam].W+'–'+l.teams[l.userTeam].L)+(phase==='offseason'?compact('시장 진행',m.offseasonDay+'일'):'')+'</div><div class="mk-dual">'+board('SEASON CONTROL','', '<div class="mk-season-control">'+(phase==='regular'?btn('포스트시즌 진행','finish-season','primary',l.day<l.schedule.length):phase==='postseason'?btn('오프시즌 시작','enter-offseason','primary'):btn('1일 진행','market-day')+btn('7일 진행','market-week','primary')+btn(s.confirmSeason?'확정 · '+(l.season+1)+' 시즌 개막':(l.season+1)+' 시즌 시작',s.confirmSeason?'next-season':'confirm-next','primary'))+(phase==='offseason'?'<p>다음 시즌 개막 시 남은 로스터 정원은 자동으로 충원됩니다.</p>':'')+'</div>'+(post?'<div class="mk-champion"><small>WORLD SERIES CHAMPION</small><h2>'+esc(label(l.teams[post.champion]))+'</h2></div>':''))+board(phase==='regular'?'SEASON HISTORY':'POSTSEASON', '', '<div class="mk-scroll">'+(post?post.series.map(x=>'<div class="mk-series"><small>'+x.label+'</small><b>'+esc(code(l.teams[x.a]))+' '+x.wins[0]+' : '+x.wins[1]+' '+esc(code(l.teams[x.b]))+'</b></div>').join(''):m.history.slice().reverse().map(x=>'<div class="mk-series"><small>'+x.season+'</small><b>'+esc(label(l.teams[x.champion]))+'</b></div>').join('')||'<div class="mk-empty">시즌 기록 없음</div>')+'</div>')+'</div>';
}
function rule5(l){const entries=rule5Candidates(l),open=l.market.phase==='offseason'&&l.market.offseasonDay>=30&&l.market.rule5Done!==l.season;return board('RULE 5 DRAFT',entries.length+'명','<div class="mk-topbar"><span>오프시즌 30일 이후 · 지명 비용 $100K · 활성 로스터 유지</span></div><div class="mk-scroll" data-scroll-key="mk-rule5">'+(entries.map(({p,team})=>'<div class="mk-draft-row"><span>'+esc(code(team))+'</span><strong>'+esc(p.name)+' · '+esc(p.pos)+'</strong><span>'+p.age+'세</span><b>'+p.ovr+' / '+p.potential+'</b>'+btn('지명','rule5-pick:'+p.id,'primary',!open)+'</div>').join('')||'<div class="mk-empty">지명 자격을 갖춘 선수가 없습니다.</div>')+'</div>');}
function transactions(l){return board('TRANSACTIONS',l.market.log.length+'건','<div class="mk-scroll">'+(l.market.log.map(x=>'<div class="mk-log"><small>'+x.season+' · '+esc(x.phase)+'</small><b>'+esc(x.type)+'</b><span>'+esc(x.detail)+'</span></div>').join('')||'<div class="mk-empty">거래 기록 없음</div>')+'</div>');}
export function marketView(l,s,label){const body=({trades:()=>trade(l,s,label),fa:()=>fa(l,s),contracts:()=>contracts(l,s),waivers:()=>waivers(l),draft:()=>draft(l),rule5:()=>rule5(l),offseason:()=>season(l,s,label),log:()=>transactions(l)})[s.tab]();return '<div class="mk-screen"><nav class="mk-tabs">'+tabs.map(([id,n])=>btn(n,'tab:'+id,s.tab===id?'active':'')).join('')+'</nav>'+status(s)+body+'</div>';}
export function setMarketField(s,key,value){
 if(key==='other'){s.trade=emptyTrade();s.trade.other=value===''?null:Number(value);return true;}
 if(key==='filter'||key==='search'){s[key]=String(value);return false;}
 if(key==='option'){s.option=value;return false;}
 if(key==='salary'||key==='years'){s[key]=Number(value);return false;}
 const m=key.match(/^(give|get)(Cash|Intl)$/);if(m){s.trade[m[1]][m[2]==='Cash'?'cash':'intl']=Math.round(Number(value)*1e6);return false;}return false;
}
export function marketAction(l,s,a,b,c){
 const t=l.teams[l.userTeam];let v=null;
 if(a==='tab'&&marketLabels[b]){s.tab=b;s.result='';s.confirmSeason=false;return false;}
 if(a==='filter'||a==='preview-trade')return false;
 if(a==='clear-trade'){const o=s.trade.other;s.trade=emptyTrade();s.trade.other=o;s.result='';return false;}
 if(['asset','pick'].includes(a)&&['give','get'].includes(b)){const k=a==='asset'?'players':'picks',id=a==='asset'?Number(c):c,list=s.trade[b][k];s.trade[b][k]=list.includes(id)?list.filter(x=>x!==id):[...list,id];s.result='';return false;}
 if(['fa-select','contract-select'].includes(a)){const p=(a==='fa-select'?l.market.freeAgents:allPlayers(t)).find(p=>p.id===Number(b));if(p){s[a==='fa-select'?'faId':'contractId']=p.id;const d=offerDemand(p);s.years=d.years;s.salary=d.salary/1e6;s.option='';s.result='';}return false;}
 if(a==='submit-trade'){v=executeTrade(l,s.trade);if(v.ok){const o=s.trade.other;s.trade=emptyTrade();s.trade.other=o;}}
 if(a==='sign'){v=signFA(l,s.faId,s.years,Math.round(s.salary*1e6),s.option);if(v.ok)s.faId=null;}
 if(a==='qo')v=qualifyingOffer(l,s.faId);
 if(a==='exercise-option'||a==='decline-option')v=decideOption(l,s.contractId,a==='exercise-option');
 if(a==='arbitrate')v=arbitrate(l,s.contractId,Math.round(s.salary*1e6));
 if(a==='rule5-pick')v=rule5Pick(l,Number(b));
 if(a==='extend')v=extendPlayer(l,s.contractId,s.years,Math.round(s.salary*1e6),s.option);
 if(a==='dfa'){v=placeWaiver(l,s.contractId);if(v.ok)s.contractId=null;}
 if(a==='non-tender'){v=nonTender(l,s.contractId);if(v.ok)s.contractId=null;}
 if(a==='claim')v=claimWaiver(l,Number(b));
 if(a==='option-down'||a==='callup')v=moveRoster(l,s.contractId,a==='callup');
 if(a==='finish-season')v=finishSeason(l);
 if(a==='enter-offseason')v=enterOffseason(l);
 if(a==='market-day'||a==='market-week')v=advanceMarket(l,a==='market-day'?1:7);
 if(a==='confirm-next'){s.confirmSeason=true;return false;}
 if(a==='next-season'&&s.confirmSeason){v=nextSeason(l);s.confirmSeason=false;}
 if(a==='start-draft')v=startDraft(l);
 if(a==='auto-draft')v=autoDraft(l);
 if(a==='draft-pick')v=draftPick(l,Number(b));
 if(v){s.result=v.reason;s.resultOK=v.ok;return v.ok;}return false;
}
