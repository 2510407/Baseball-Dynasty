import {nextPostseasonFixture} from './postseason.mjs?v=0.11.4';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(label,action,style='',disabled=false)=>'<button class="btn '+style+'" data-action="'+action+'" '+(disabled?'disabled':'')+'>'+esc(label)+'</button>';
export function postseasonView({root,group,mark,teamName,date,busy,canOperate}){
 const l=group==='KBO'?root.kbo:root,p=group==='KBO'?l.postseason:l.market.postseason,live=root.market.phase==='playoffs',own=root.universe.control.league===group,t=l.teams[l.userTeam],f=nextPostseasonFixture(p,t.id);
 const top='<div class="ps-header"><div><small>'+root.season+' POSTSEASON</small><h1>'+group+' · '+(p?.champion!=null?'FINAL RESULTS':'PLAYOFF BRACKET')+'</h1></div><div class="ps-tabs">'+btn('MLB','post-league:MLB',group==='MLB'?'primary':'')+btn('KBO','post-league:KBO',group==='KBO'?'primary':'')+'</div></div>';
 if(!p)return top+'<div class="ps-card">포스트시즌 일정이 아직 확정되지 않았습니다.</div>';
 const teams=l.teams,club=id=>id==null?null:teams[id],teamRow=(id,w,win,seed)=>'<div class="ps-club '+(win?'ps-winner':'')+'">'+(club(id)?mark(club(id)):'<span class="ps-tbd">—</span>')+'<span><small>'+(seed?'#'+seed:'')+'</small><b>'+esc(club(id)?teamName(club(id)):'진출팀 미정')+'</b></span><strong>'+w+'</strong></div>';
 const controls=live&&canOperate?'<div class="ps-controls">'+(own&&f?btn('다음 경기 준비','nav:pregame','primary',busy):'')+btn('1일 진행','sim:1',own&&f?'':'primary',busy)+btn('7일 진행','sim:7','ghost',busy)+'</div>':'';
 const banner=p.champion!=null?'<div class="ps-banner">'+mark(club(p.champion))+'<div><small>CHAMPION</small><strong>'+esc(teamName(club(p.champion)))+'</strong></div></div>':own?'<div class="ps-banner">'+mark(t)+'<div><small>'+(!p.seeds?'POSTSEASON':p.seeds[t.id]?'#'+p.seeds[t.id]+' SEED':'정규시즌 종료')+'</small><strong>'+esc(f?f.label+' · GAME '+f.number:p.seeds?.[t.id]?p.series.some(s=>s.winner!=null&&(s.a===t.id||s.b===t.id)&&s.winner!==t.id)?'포스트시즌 탈락':'다음 라운드 대기':'포스트시즌 진출 실패')+'</strong>'+(f?'<span>'+date(f.day)+' · '+(f.home===t.id?'HOME':'AWAY')+'</span>':'')+'</div></div>':'';
 const rounds=[...new Set(p.series.map(s=>s.round??0))];
 const showSeries=s=>{
  const winner=s.winner??(p.version?null:(s.wins?.[0]>s.wins?.[1]?s.a:s.b)),current=winner==null&&s.nextDay!=null,records=(p.results||[]).map((g,i)=>({g,i})).filter(({g})=>g.postseason?.seriesId===s.id);
  const next=current?nextPostseasonFixture(p,s.a):null;
  const note=s.pattern==='kwc'?'4위: 1승 또는 무승부 / 5위: 2승':s.need?s.need+'선승제':'';
  const games=records.length?records.map(({g,i})=>'<button class="ps-game" data-action="post-game:'+group+':'+i+'"><small>G'+g.postseason.number+' · '+date(g.day)+'</small><b>'+esc(teams[g.away].abbr||teams[g.away].name)+' '+g.score[0]+' : '+g.score[1]+' '+esc(teams[g.home].abbr||teams[g.home].name)+'</b><span>›</span></button>').join(''):(s.games||[]).map((g,i)=>'<div class="ps-game"><small>G'+(i+1)+'</small><b>'+g[0]+' : '+g[1]+'</b></div>').join('');
  return '<article class="ps-series '+(current?'ps-current':'')+'"><div class="ps-series-title"><span>'+esc(s.group||group)+'</span><b>'+esc(s.label)+'</b><small>'+(winner!=null?'FINAL':current?'진행 중':'대기')+'</small></div>'+teamRow(s.a,s.wins?.[0]??s.wa??0,winner===s.a&&winner!=null,p.seeds?.[s.a])+teamRow(s.b,s.wins?.[1]??s.wb??0,winner===s.b&&winner!=null,p.seeds?.[s.b])+'<div class="ps-series-note">'+esc(note)+(current?' · 다음 경기 '+date(s.nextDay)+(next?' · '+esc(teams[next.away].abbr)+' @ '+esc(teams[next.home].abbr):''):'')+'</div>'+games+'</article>';
 };
 return '<div class="ps-screen">'+top+banner+controls+'<div class="ps-rounds">'+rounds.map(r=>'<section class="ps-round"><h2>'+esc(p.series.find(s=>(s.round??0)===r).label)+'</h2>'+p.series.filter(s=>(s.round??0)===r).map(showSeries).join('')+'</section>').join('')+'</div></div>';
}
