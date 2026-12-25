// Persistent display controls, with optional mobile landscape lock.
import {mobileDevice,initOrientation,updateOrientation,isOrientationBlocked} from './orientation.mjs?v=0.10.1';
const control=document.querySelector('#bd-fullscreen');
const label=document.querySelector('#bd-fullscreen-label');
const status=document.querySelector('#bd-display-status');
const rotateEnter=document.querySelector('#bd-rotate-fullscreen');
const rotateExit=document.querySelector('#bd-rotate-exit');
const rotateStatus=document.querySelector('#bd-rotate-status');
let dismissTimer,ownsLock=false,displayBusy=false;
const active=()=>Boolean(document.fullscreenElement||document.webkitFullscreenElement);
function releaseLock(){
 if(!ownsLock)return;
 ownsLock=false;
 try{globalThis.screen?.orientation?.unlock?.();}catch{}
}
function sync(){
 const on=active();
 if(control&&label){
  label.textContent=on?'전체화면 종료':'전체화면';
  control.setAttribute('aria-label',label.textContent);control.setAttribute('aria-pressed',String(on));control.classList.toggle('is-fullscreen',on);
 }
 if(rotateExit)rotateExit.hidden=!on;
 if(!on)releaseLock();
 if(rotateStatus&&!isOrientationBlocked())rotateStatus.textContent='';
 updateOrientation();
}
function notify(message){
 if(rotateStatus&&isOrientationBlocked())rotateStatus.textContent=message;
 if(!status)return;
 status.textContent=message;status.hidden=false;clearTimeout(dismissTimer);
 dismissTimer=setTimeout(()=>{status.hidden=true;},4500);
}
async function lockLandscape(){
 if(!mobileDevice()||!active())return false;
 if(ownsLock)return true;
 const orientation=globalThis.screen?.orientation;
 if(typeof orientation?.lock!=='function')return false;
 try{
  await orientation.lock('landscape');
  ownsLock=true;
  if(!active()){releaseLock();return false;}
  return true;
 }catch{return false;}
}
async function enterFullscreen(){
 if(!active()){
  const target=document.documentElement;
  const enter=target?.requestFullscreen||target?.webkitRequestFullscreen;
  if(!enter||(document.fullscreenEnabled===false&&!target?.webkitRequestFullscreen)){
   notify('전체화면을 지원하지 않는 브라우저입니다. 기기를 직접 가로로 돌려주세요.');return false;
  }
  await enter.call(target);
 }
 const locked=await lockLandscape();
 if(!locked&&isOrientationBlocked())notify('자동 가로 전환이 지원되지 않습니다. 화면 자동 회전을 켜고 기기를 돌려주세요.');
 sync();return true;
}
async function exitFullscreen(){
 if(!active())return true;
 const exit=document.exitFullscreen||document.webkitExitFullscreen;
 if(!exit){notify('현재 브라우저에서 전체화면 종료를 지원하지 않습니다.');return false;}
 await exit.call(document);releaseLock();sync();return true;
}
async function perform(action){
 if(displayBusy)return false;
 displayBusy=true;
 try{return await action();}
 catch(error){console.warn('BD27 fullscreen:',error);notify('전체화면 요청이 거부되었습니다. 기기를 직접 가로로 돌리거나 브라우저에서 다시 시도하세요.');sync();return false;}
 finally{displayBusy=false;}
}
export async function toggleFullscreen(){return perform(active()?exitFullscreen:enterFullscreen);}
control?.addEventListener('click',toggleFullscreen);
rotateEnter?.addEventListener('click',()=>perform(enterFullscreen));
rotateExit?.addEventListener('click',()=>perform(exitFullscreen));
document.addEventListener('fullscreenchange',sync);
document.addEventListener('webkitfullscreenchange',sync);
document.addEventListener('fullscreenerror',()=>notify('브라우저가 전체화면 요청을 거부했습니다. 기기를 직접 가로로 돌려주세요.'));
initOrientation();sync();
