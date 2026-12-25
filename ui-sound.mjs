// Original generated non-musical selection effect. No background music.
let enabled=true;try{enabled=localStorage.getItem('bd27-menu-sound')!=='off';}catch{}
let player=null,last=0;
export const menuSoundEnabled=()=>enabled;
export function toggleMenuSound(){enabled=!enabled;try{localStorage.setItem('bd27-menu-sound',enabled?'on':'off');}catch{}return enabled;}
export function playMenuSound(){if(!enabled||typeof Audio==='undefined'||Date.now()-last<65)return;last=Date.now();try{player??=new Audio(new URL('./assets/audio/menu-click.ogg?v=0.10.6',import.meta.url));player.preload='auto';player.volume=.24;player.currentTime=0;player.play()?.catch(()=>{});}catch{}}
