// Mobile/tablet landscape-only policy. Desktop windows remain unrestricted.
const mql=query=>globalThis.matchMedia?.(query)??globalThis.window?.matchMedia?.(query);
export function mobileDevice(nav=globalThis.navigator,media=mql){
 const ua=nav?.userAgent||'';
 if(nav?.userAgentData?.mobile===true||/Android|iPhone|iPad|iPod|Windows Phone|Mobile|Silk/i.test(ua))return true;
 // iPadOS desktop-mode Safari identifies itself as a Mac.
 if(/Macintosh|MacIntel/i.test(ua+' '+(nav?.platform||''))&&(nav?.maxTouchPoints||0)>1)return true;
 if(/CrOS/i.test(ua))return false;
 return Boolean(media('(hover: none) and (pointer: coarse)')?.matches);
}
export function portraitDisplay(media=mql,display=globalThis.screen,win=globalThis.window){
 // A portrait window must never expose the UI. Physical orientation also
 // matters when a portrait phone's soft keyboard shrinks the viewport.
 const viewport=media('(orientation: portrait)')?.matches??Boolean(win&&win.innerHeight>win.innerWidth);
 const type=display?.orientation?.type;
 const physical=typeof type==='string'?type.startsWith('portrait'):typeof win?.orientation==='number'&&Math.abs(win.orientation)%180===0;
 return Boolean(viewport||physical);
}
export const isOrientationBlocked=()=>mobileDevice()&&portraitDisplay();
let initialized=false,blocked=false,previousFocus=null;
export function updateOrientation(){
 const doc=globalThis.document,html=doc?.documentElement;
 if(!html?.classList?.toggle)return;
 const next=isOrientationBlocked(),gate=doc.querySelector('#bd-rotate-gate');
 html.classList.toggle('bd-mobile-device',mobileDevice());
 html.classList.toggle('bd-portrait-blocked',next);
 html.setAttribute?.('data-bd-orientation-ready','true');
 if(gate)gate.setAttribute('aria-hidden',String(!next));
 for(const selector of ['#launcher','#app','#bd-fullscreen']){
  const el=doc.querySelector(selector);if(el)el.inert=next;
 }
 if(next&&!blocked){
  previousFocus=doc.activeElement;
  gate?.focus?.({preventScroll:true});
 }else if(!next&&blocked){
  if(previousFocus?.isConnected&&previousFocus.getClientRects?.().length)previousFocus.focus?.({preventScroll:true});
  else{
   const visible=doc.querySelector('#launcher:not([hidden]) [data-bd-default],#app:not([hidden]) [data-action="back"],#app:not([hidden]) .bd-hub-header button');
   visible?.focus?.({preventScroll:true});
  }
  previousFocus=null;
 }
 blocked=next;
}
export function initOrientation(){
 if(initialized)return;
 initialized=true;
 for(const query of ['(orientation: portrait)','(hover: none) and (pointer: coarse)']){
  const media=mql(query);
  if(media?.addEventListener)media.addEventListener('change',updateOrientation);
  else media?.addListener?.(updateOrientation);
 }
 globalThis.screen?.orientation?.addEventListener?.('change',updateOrientation);
 globalThis.window?.addEventListener?.('orientationchange',updateOrientation);
 globalThis.window?.addEventListener?.('resize',updateOrientation);
 globalThis.window?.addEventListener?.('pageshow',updateOrientation);
 updateOrientation();
}
