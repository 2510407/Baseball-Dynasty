import {isPitcher,battingAverage,era,innings,standings} from './engine.mjs?v=0.4.9';
import {assignment,fitsPosition} from './club-management.mjs?v=0.4.9';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const find=(t,id)=>t.roster.find(p=>p.id===id);
const valid=v=>typeof v==='number'&&Number.isFinite(v);
const num=v=>valid(v)?v:'—';
const dec=(v,d=3)=>valid(v)?v.toFixed(d).replace(/^0\./,d===3?'.':'0.'):'—';
const ratio=(a,b)=>b>0?a/b:null;
const average=(ps,key)=>{const values=ps.map(key).filter(valid);return values.length?values.reduce((a,b)=>a+b,0)/values.length:0;};
const pct=p=>p.stats.AB?dec(battingAverage(p)):'—';
const btn=(text,id,cl='',disabled=false,aria='')=>'<button type="button" class="sc-button '+cl+'" data-action="'+esc(id)+'" '+(disabled?'disabled ':'')+(aria?'aria-label="'+esc(aria)+'"':'')+'>'+text+'</button>';
const energy=p=>Math.max(0,Math.min(100,Math.round(100-(p.fatigue||0))));
const metric=(label,v)=>'<div class="sc-metric"><small>'+esc(label)+'</small><b>'+esc(v)+'</b></div>';
const polar=(i,n,r)=>{const a=-Math.PI/2+2*Math.PI*i/n;return [50+Math.cos(a)*r,50+Math.sin(a)*r];};
const polygon=(n,radius)=>Array.from({length:n},(_,i)=>polar(i,n,typeof radius==='function'?radius(i):radius).map(v=>v.toFixed(2)+'%').join(' ')).join(',');
function radar(metrics){
 const n=metrics.length,rad=i=>45*Math.max(0,Math.min(100,metrics[i][2]??metrics[i][1]??0))/100;
 const grid=polygon(n,45),shape=polygon(n,rad);
 return '<div class="sc-radar" aria-hidden="true" style="--grid:'+grid+';--shape:'+shape+'"><div class="sc-radar-grid"></div><div class="sc-radar-grid g2"></div><div class="sc-radar-grid g3"></div>'+metrics.map((_,i)=>{
  const [x,y]=polar(i,n,rad(i));const angle=360*i/n;
  return '<i class="sc-axis" style="--angle:'+angle+'deg"></i><i class="sc-dot" style="left:'+x+'%;top:'+y+'%"></i>';
 }).join('')+'<div class="sc-radar-shape"></div></div>';
}
function attributes(p){
 const s=p.skills;
 if(isPitcher(p)){
  const v=s.velocity,velocity=valid(v)?Math.round(v*10)/10:null;
  return [[s.h9===undefined?'STUFF':'H/9',s.h9??s.stuff],[s.k9===undefined?'K SKILL':'K/9',s.k9??s.stuff],[s.bb9===undefined?'CONTROL':'BB/9',s.bb9??s.command],[s.hr9===undefined?'MOVEMENT':'HR/9',s.hr9??s.movement],['STAMINA',s.stamina],['VELO MPH',velocity,valid(v)?Math.max(0,Math.min(100,(v-70)/35*100)):0],['CTRL',s.command],['BREAK',s.movement]];
 }
 return s.contactR===undefined?[['CONTACT',s.contact],['POWER',s.power],['DISC',s.discipline],['SPEED',s.speed],['FIELD',s.fielding]]:[['CON R',s.contactR],['CON L',s.contactL],['PWR R',s.powerR],['PWR L',s.powerL],['VISION',s.vision],['DISC',s.discipline],['SPEED',s.speed],['FIELD',s.fielding]];
}
function chart(metrics,rank=false){
 return '<div class="sc-chart">'+radar(metrics)+'<div class="sc-chart-legend">'+metrics.map(([l,v])=>'<div><small>'+esc(l)+'</small><b>'+esc(valid(v)?(rank?'#'+v:v):'—')+'</b></div>').join('')+'</div></div>';
}
function playerCard(t,p,caption,armed){
 if(!p)return '<section class="sc-player-card"><p>선수 없음</p></section>';
 const s=p.stats,pit=isPitcher(p),pos=assignment(t,p);
 const stats=pit?[['IP',innings(p)],['SO',s.KA],['ERA',s.IPouts?dec(era(p),2):'—'],['WHIP',s.IPouts?dec(3*(s.HA+s.BBA)/s.IPouts,2):'—'],['W–L', (s.W??0)+'–'+(s.L??0)],['체력',energy(p)+'%']]:[['AB',s.AB],['HR',s.HR],['RBI',s.RBI],['AVG',pct(p)],['POS',pos],['보조 포지션',[...new Set([p.primaryPos,...(p.positions||[])].filter(x=>x&&x!=='P'&&x!==pos))].join(', ')||'—']];
 return '<section class="sc-player-card '+(armed===p.id?'armed':'')+'"><header class="sc-player-header"><div class="sc-player-label"><small>'+esc(caption)+' · '+esc(pos)+' · '+esc(p.hand)+(pit?'HP':'')+'</small><h2 title="'+esc(p.name)+'">'+esc(p.name)+'</h2></div><span class="sc-ovr"><small>OVR</small><b>'+num(p.ovr)+'</b></span>'+btn('프로필','player:'+p.id,'sc-profile',false,p.name+' 상세 프로필')+'</header><div class="sc-player-data"><div class="sc-player-metrics">'+stats.map(([k,v])=>metric(k,v)).join('')+'</div>'+chart(attributes(p))+'</div></section>';
}
const colHead=labels=>'<div class="sc-column-head">'+labels.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>';
function table(title,count,labels,rows,kind){return '<section class="sc-table '+kind+'"><header class="sc-table-title"><h2>'+esc(title)+'</h2><span>'+esc(count)+'</span></header>'+colHead(labels)+'<div class="sc-rows" data-scroll-key="'+kind+'">'+rows+'</div></section>';}
function row(action,p,selected,cells,cl=''){
 return '<button type="button" data-action="'+action+':'+p.id+'" aria-pressed="'+(selected===p.id)+'" class="sc-row '+(selected===p.id?'armed ':'')+cl+'">'+cells.join('')+'</button>';
}
const cell=(v,cl='')=>'<span class="'+cl+'">'+esc(v)+'</span>';
const nameCell=p=>'<span class="sc-name" title="'+esc(p.name)+'">'+esc(p.name)+'</span>';
const positionCell=(t,p,starting=false)=>{const pos=assignment(t,p),bad=starting&&!fitsPosition(p,pos);return '<span class="sc-position '+(bad?'sc-out-of-position':'')+'" '+(bad?'title="등록 포지션 외 기용"':'')+'>'+esc(pos)+(bad?'*':'')+'</span>';};
function comparison(t,starters,bench,selected,compare){
 const p=find(t,selected),a=starters.find(x=>x.id===compare?.left)||starters[0],b=bench.find(x=>x.id===compare?.right)||bench[0];
 return [starters.includes(p)?p:a,bench.includes(p)?p:b];
}
function commands(selected,mode='swap',extra='',notice=''){
 const text=notice||(selected!==null?'교체할 선수를 선택하세요. 같은 선수를 다시 누르면 취소됩니다.':mode==='defense'?'수비 위치를 바꿀 선발 선수 2명을 선택하세요.':'선수 2명을 차례로 선택해 교체하세요.');
 return '<div class="sc-commands"><span class="sc-command-text" role="status" title="'+esc(text)+'">'+(selected!==null?'<b class="sc-lock">선택됨</b> ':'')+esc(text)+'</span><div class="sc-command-actions">'+extra+(selected!==null?btn('취소','swap-cancel','sc-cancel'):'')+'</div></div>';
}
export function dugoutLineup({t,selected,compare,defense=false,notice=''}){
 const starters=t.lineup.map(id=>find(t,id)).filter(Boolean),bench=t.roster.filter(p=>!isPitcher(p)&&!t.lineup.includes(p.id));
 const [a,b]=comparison(t,starters,bench,selected,compare);
 const left=starters.map((p,i)=>row('lineup-select',p,selected,[cell(i+1,'sc-index'),positionCell(t,p,true),cell(p.hand),nameCell(p),cell(p.ovr,'sc-rating')])).join('');
 const right=bench.map(p=>row('lineup-select',p,selected,[cell(p.primaryPos||p.pos,'sc-position'),cell(p.hand),nameCell(p),cell(p.ovr,'sc-rating')],defense?'sc-inactive':'')).join('');
 return '<div class="bd-management sc-screen sc-lineup"><div class="sc-compare">'+playerCard(t,a,'STARTING LINEUP',selected)+playerCard(t,b,'BENCH',selected)+'</div>'+commands(selected,defense?'defense':'swap',btn(defense?'수비 위치 교환 중':'수비 위치 교환','defense-mode',defense?'sc-mode active':'sc-mode'),notice)+'<div class="sc-tables">'+table('선발 타순','DH · ALL MATCHUPS',['#','POS','BATS','PLAYER','OVR'],left,'sc-starters sc-bat-start')+table('벤치',bench.length+'명',['POS','BATS','PLAYER','OVR'],right,'sc-bench sc-bat-bench')+'</div></div>';
}
export function dugoutRotation({t,selected,compare,notice=''}){
 const starters=t.rotation.map(id=>find(t,id)).filter(Boolean),bullpen=t.bullpen.map(slot=>find(t,slot.id)).filter(Boolean);
 const next=t.rotation[t.rotationIndex%t.rotation.length], [a,b]=comparison(t,starters,bullpen,selected,{left:compare?.left??next,right:compare?.right});
 const left=starters.map((p,i)=>row('rotation-select',p,selected,[cell(i+1,'sc-index'),cell(p.id===next?'NEXT':'—','sc-next-label'),cell(p.hand),nameCell(p),cell(p.ovr,'sc-rating'),cell(energy(p)+'%','sc-energy')],p.id===next?'next-starter':'')).join('');
 const right=t.bullpen.map(slot=>{const p=find(t,slot.id);return p?row('rotation-select',p,selected,[cell(slot.role,'sc-position sc-role-'+slot.role),cell(p.hand),nameCell(p),cell(p.ovr,'sc-rating'),cell(energy(p)+'%','sc-energy')]):'';}).join('');
 const target=selected!==null&&starters.some(p=>p.id===selected)?selected:a?.id;
 return '<div class="bd-management sc-screen sc-rotation"><div class="sc-compare">'+playerCard(t,a,'STARTING ROTATION',selected)+playerCard(t,b,'BULLPEN',selected)+'</div>'+commands(selected,'swap',btn('다음 선발 지정','starter:'+t.rotation.indexOf(target),'sc-mode',target===next||!starters.some(p=>p.id===target)),notice)+'<div class="sc-tables">'+table('5인 선발 로테이션','STARTERS',['#','NEXT','HAND','PLAYER','OVR','체력'],left,'sc-starters sc-pitch-start')+table('불펜','LRP · MRP · SU · CP',['ROLE','HAND','PLAYER','OVR','체력'],right,'sc-bench sc-pitch-bench')+'</div></div>';
}
const totals=(ps,keys)=>Object.fromEntries(keys.map(k=>[k,ps.reduce((n,p)=>n+(Number(p.stats?.[k])||0),0)]));
export function teamSummary(t){
 const bats=t.roster.filter(p=>!isPitcher(p)),arms=t.roster.filter(isPitcher);
 const h=totals(bats,['H','AB','D2','D3','HR','BB','HBP','PA']),p=totals(arms,['IPouts','ER']);
 const lineup=t.lineup.map(id=>find(t,id)).filter(Boolean);
 const glove=lineup.filter(p=>assignment(t,p)!=='DH');
 const contact=average(lineup,p=>p.skills.contact),power=average(lineup,p=>p.skills.power),speed=average(lineup,p=>p.skills.speed);
 const defense=average(glove,p=>Math.max(0,p.skills.fielding-(fitsPosition(p,assignment(t,p))?0:12)));
 const pitching=average(arms,p=>p.ovr);
 return {avg:ratio(h.H,h.AB),slg:ratio(h.H+h.D2+2*h.D3+3*h.HR,h.AB),obp:ratio(h.H+h.BB+h.HBP,h.PA),era:ratio(p.ER*27,p.IPouts),contact,power,speed,defense,pitching,overall:(contact+power+speed+defense+pitching)/5};
}
export const divisions=['AMERICAN LEAGUE EAST','AMERICAN LEAGUE CENTRAL','AMERICAN LEAGUE WEST','NATIONAL LEAGUE EAST','NATIONAL LEAGUE CENTRAL','NATIONAL LEAGUE WEST'];
export function divisionStandings({league,division,selected,mark,teamName,name}){
 const teams=standings(league).filter(t=>Math.floor(t.id/5)===division),lead=teams[0],t=teams.find(t=>t.id===selected)||lead;
 const summaries=league.teams.map(teamSummary),s=summaries[t.id];
 const rank=key=>1+summaries.filter(x=>x[key]>s[key]+1e-8).length;
 const attrs=[['CONTACT','contact'],['POWER','power'],['PITCHING','pitching'],['DEFENSE','defense'],['SPEED','speed']].map(([l,k])=>{const r=rank(k);return [l,r,(31-r)/30*100];});
 const stats=[['AVG',dec(s.avg)],['SLG',dec(s.slg)],['OBP',dec(s.obp)],['DEF OVR',Math.round(s.defense)],['ERA',dec(s.era,2)]];
 const summary='<section class="sc-team-summary"><div class="sc-team-identity">'+mark(t)+'<div><small>'+esc(divisions[division])+'</small><h2>'+esc(teamName(t))+'</h2><span>MLB 전력 <b>#'+rank('overall')+'</b> / 30</span></div></div><div class="sc-team-metrics">'+stats.map(([k,v])=>metric(k,v)).join('')+'</div>'+chart(attrs,true)+'</section>';
 const rows=teams.map((x,i)=>{const games=x.games.slice(-10),w=games.filter(g=>g.rs>g.ra).length,l=games.length-w,gb=(lead.W-x.W+x.L-lead.L)/2;return '<button class="sc-row '+(x.id===t.id?'armed ':'')+(x.id===league.userTeam?'sc-my-team':'')+'" data-action="standings-team:'+x.id+'" aria-pressed="'+(x.id===t.id)+'">'+cell(i+1,'sc-index')+'<span class="sc-team-name">'+mark(x)+'<b>'+esc(name(x))+'</b>'+(x.id===league.userTeam?'<i>MY</i>':'')+'</span>'+[x.W,x.L,dec(ratio(x.W,x.W+x.L)||0),i===0?'—':gb.toFixed(1),x.RS,x.RA,x.streak?(x.streak>0?'W ':'L ')+Math.abs(x.streak):'—',games.length?w+'–'+l:'—'].map(v=>cell(v)).join('')+'</button>';}).join('');
 return '<div class="bd-management sc-screen sc-standings">'+summary+'<div class="sc-division-nav">'+btn('‹','division:-1','sc-nav',false,'이전 지구')+'<nav aria-label="지구 선택">'+divisions.map((d,i)=>'<button type="button" class="'+(division===i?'active':'')+'" data-action="division-set:'+i+'" aria-pressed="'+(division===i)+'" title="'+d+'">'+(i<3?'AL ':'NL ')+d.split(' ').at(-1)+'</button>').join('')+'</nav>'+btn('›','division:1','sc-nav',false,'다음 지구')+'</div>'+table(divisions[division],'REGULAR SEASON',['#','TEAM','W','L','PCT','GB','RS','RA','STREAK','L10'],rows,'sc-standings-table')+'</div>';
}
