// The display control is outside the launcher/franchise mounts, so it survives screen changes.
const control=document.querySelector('#bd-fullscreen');
const label=document.querySelector('#bd-fullscreen-label');
const status=document.querySelector('#bd-display-status');
let dismissTimer;
const active=()=>Boolean(document.fullscreenElement||document.webkitFullscreenElement);
function sync(){
 if(!control||!label)return;
 const on=active();label.textContent=on?'전체화면 종료':'전체화면';
 control.setAttribute('aria-label',label.textContent);
 control.setAttribute('aria-pressed',String(on));
 control.classList.toggle('is-fullscreen',on);
}
function notify(message){
 if(!status)return;
 status.textContent=message;status.hidden=false;clearTimeout(dismissTimer);
 dismissTimer=setTimeout(()=>{status.hidden=true;},4500);
}
export async function toggleFullscreen(){
 const target=document.documentElement;
 try{
  if(active()){
   const exit=document.exitFullscreen||document.webkitExitFullscreen;
   if(!exit){notify('현재 브라우저에서 전체화면 종료를 지원하지 않습니다.');return false;}
   await exit.call(document);
  }else{
   const enter=target?.requestFullscreen||target?.webkitRequestFullscreen;
   if(!enter||(document.fullscreenEnabled===false&&!target?.webkitRequestFullscreen)){
    notify('이 브라우저는 전체화면 전환을 지원하지 않습니다. 지원 브라우저 또는 홈 화면에 추가한 앱을 이용해 주세요.');return false;
   }
   await enter.call(target);
  }
  sync();return true;
 }catch(error){
  console.warn('BD27 fullscreen:',error);notify('브라우저에서 전체화면 요청을 거부했습니다. Chrome 또는 삼성 인터넷에서 직접 열고 다시 시도해 주세요.');sync();return false;
 }
}
control?.addEventListener('click',toggleFullscreen);
document.addEventListener('fullscreenchange',sync);document.addEventListener('webkitfullscreenchange',sync);
document.addEventListener('fullscreenerror',()=>notify('브라우저에서 전체화면 요청을 거부했습니다. Chrome 또는 삼성 인터넷에서 직접 열고 다시 시도해 주세요.'));
sync();
