// Game-native selection dialog and 30-club radial picker.
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function gamePicker(key,label,options,value,cl=''){
 const normalized=options.map(([v,text])=>[String(v),String(text)]),data={key,label,options:normalized,value:String(value??'')};
 const text=normalized.find(([v])=>v===data.value)?.[1]||label;
 return '<button type="button" class="bd-picker-trigger '+esc(cl)+'" data-action="picker-open" data-picker="'+esc(JSON.stringify(data))+'" aria-label="'+esc(label+' · '+text)+'" aria-haspopup="dialog"><span>'+esc(text)+'</span><i aria-hidden="true">⌄</i></button>';
}
export function pickerDialog(data){
 return '<div class="bd-picker-shade" data-action="picker-close"><section class="bd-picker-dialog" role="dialog" aria-modal="true" aria-label="'+esc(data.label)+'"><header><h2>'+esc(data.label)+'</h2><button data-action="picker-close" aria-label="닫기">×</button></header><div class="bd-picker-options">'+data.options.map(([v,label],i)=>'<button type="button" data-action="picker-value:'+i+'" class="'+(v===data.value?'active':'')+'" aria-pressed="'+(v===data.value)+'"><span>'+esc(label)+'</span>'+(v===data.value?'<strong>✓</strong>':'')+'</button>').join('')+'</div></section></div>';
}
const point=(a,r)=>[50+Math.sin(a)*r,50-Math.cos(a)*r];
const coords=([x,y])=>x.toFixed(4)+'% '+y.toFixed(4)+'%';
export function wheelSector(i,n=30){
 const step=2*Math.PI/n,a=i*step,lo=a-step/2+.012,hi=a+step/2-.012;
 const outer=Array.from({length:7},(_,j)=>point(lo+(hi-lo)*j/6,49.2));
 const inner=Array.from({length:7},(_,j)=>point(hi-(hi-lo)*j/6,23.2));
 const [lx,ly]=point(a,43.2),[tx,ty]=point(a,32.5);
 const deg=i*360/n,rotation=deg<=180?deg-90:deg+90;
 return {clip:'polygon('+[...outer,...inner].map(coords).join(',')+')',lx,ly,tx,ty,rotation};
}
export function teamWheel(teams,current,visual,mark,teamName,exclude=null){
 const selected=teams.find(t=>t.id===current)||teams[0],d=visual(selected);
 return '<div class="bd-wheel-shade" data-action="wheel-close"><section class="bd-wheel-dialog" role="dialog" aria-modal="true" aria-label="MLB 구단 선택"><button type="button" class="bd-wheel-close" data-action="wheel-close" aria-label="닫기">×</button><div class="bd-wheel-ring">'+teams.map((t,i)=>{
  const v=visual(t),s=wheelSector(i,teams.length),active=t.id===current;
  return '<button type="button" class="bd-wheel-sector '+(active?'active':'')+'" data-action="roster-team:'+t.id+'" '+(t.id===exclude?'disabled':'')+' aria-label="'+esc(teamName(t))+'" aria-pressed="'+active+'" title="'+esc(teamName(t))+'" style="--wheel-club:'+esc(v.color)+';clip-path:'+s.clip+'"><span class="bd-wheel-logo" style="left:'+s.lx+'%;top:'+s.ly+'%">'+mark(t)+'</span><span class="bd-wheel-name" style="left:'+s.tx+'%;top:'+s.ty+'%;--wheel-rotate:'+s.rotation+'deg"><span class="bd-wheel-full">'+esc(v.name)+'</span><span class="bd-wheel-abbr">'+esc(v.abbr)+'</span></span></button>';
 }).join('')+'<div class="bd-wheel-center" style="--wheel-club:'+esc(d.color)+'">'+mark(selected)+'<strong>'+esc(teamName(selected))+'</strong><span>구단 선택</span></div></div></section></div>';
}
// Short pointer click is left to normal dispatch. Long hold opens once; cancel
// if the pointer moves or is interrupted, and consume the release's ghost click.
export function bindTeamHold(root,{enabled,open,ms=480}){
 let g=null,suppress=false;
 const cancel=()=>{if(g)clearTimeout(g.timer);g=null;};
 root.addEventListener('pointerdown',e=>{
  suppress=false;cancel();
  if(!enabled()||e.isPrimary===false||e.button>0||!e.target?.closest?.('[data-team-hold]'))return;
  const id=e.pointerId,x=e.clientX,y=e.clientY;
  g={id,x,y,timer:setTimeout(()=>{if(!enabled()||g?.id!==id)return;g=null;suppress=true;open();},ms)};
 });
 root.addEventListener('pointermove',e=>{if(g?.id===e.pointerId&&Math.hypot(e.clientX-g.x,e.clientY-g.y)>12)cancel();});
 root.addEventListener('pointerup',cancel);root.addEventListener('pointercancel',cancel);
 root.addEventListener('contextmenu',e=>{if(e.target?.closest?.('[data-team-hold]')||suppress)e.preventDefault();});
 return {consumeClick(e){if(suppress&&e.detail!==0){suppress=false;e.preventDefault?.();e.stopImmediatePropagation?.();return true;}return false;},cancel};
}
