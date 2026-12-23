// Touch gestures and directional screen transitions, shared by menu and franchise.
const reduced=()=>Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
export function nextTabIndex(index,length,step){return (index+step+length)%length;}
export function swipeDirection(dx,dy,width=800){
 const threshold=Math.max(44,Math.min(96,width*.075));
 return Math.abs(dx)>=threshold&&Math.abs(dx)>Math.abs(dy)*1.45?(dx<0?1:-1):0;
}
export function animatePanel(panel,direction=0){
 if(!panel?.animate||reduced())return;
 const x=direction===0?0:direction*35;
 panel.animate([{opacity:0.34,transform:`translate3d(${x}px,${direction===0?7:0}px,0)`},{opacity:1,transform:'translate3d(0,0,0)'}],{duration:direction?260:230,easing:'cubic-bezier(.2,.72,.23,1)',fill:'none'});
}
export function bindTabSwipe(root,{enabled,panel,onSwipe}){
 let gesture=null,suppressUntil=0;
 function reset(restore=true){
  if(restore&&gesture?.panel?.style){gesture.panel.style.transform='';gesture.panel.style.willChange='';}
  gesture=null;
 }
 root.addEventListener('pointerdown',e=>{
  // A fresh touch is a genuine new interaction, not the preceding swipe's click.
  suppressUntil=0;reset();
  if(!enabled()||!['touch','pen'].includes(e.pointerType)||e.isPrimary===false||e.button>0||e.target?.closest?.('input,select,textarea,[contenteditable],.tablewrap,[role="dialog"]'))return;
  gesture={id:e.pointerId,x:e.clientX,y:e.clientY,panel:panel(),axis:null};
 });
 root.addEventListener('pointermove',e=>{
  if(!gesture||gesture.id!==e.pointerId)return;
  if(!enabled()){reset();return;}
  const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
  if(!gesture.axis&&Math.hypot(dx,dy)>11)gesture.axis=Math.abs(dx)>Math.abs(dy)*1.3?'x':'y';
  if(gesture.axis==='x'&&gesture.panel?.style&&!reduced()){
   gesture.panel.style.willChange='transform';
   gesture.panel.style.transform=`translate3d(${Math.max(-48,Math.min(48,dx*.19))}px,0,0)`;
  }
 });
 root.addEventListener('pointerup',e=>{
  if(!gesture||gesture.id!==e.pointerId)return;
  const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y,axis=gesture.axis;
  const dir=axis==='y'?0:swipeDirection(dx,dy,root.clientWidth||globalThis.innerWidth||800);
  const p=gesture.panel;reset();
  if(dir&&enabled()){suppressUntil=Date.now()+420;onSwipe(dir);}
  else if(axis==='x'){suppressUntil=Date.now()+300;if(p?.animate&&!reduced())p.animate([{transform:`translateX(${Math.max(-48,Math.min(48,dx*.19))}px)`},{transform:'translateX(0)'}],{duration:160,easing:'ease-out'});}
 });
 root.addEventListener('pointercancel',()=>reset());
 return {consumeClick(e){
  if(Date.now()<suppressUntil&&e.detail!==0){suppressUntil=0;e.preventDefault?.();e.stopImmediatePropagation?.();return true;}
  return false;
 }};
}
