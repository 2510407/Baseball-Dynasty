import {kboPortraitById} from './kbo-cutouts.mjs?v=0.10.5';
// The default MLB visual theme and optional custom themes are display-only.
import {KBO_LOGOS,KBO_LOGO_FALLBACKS,KBO_OFFICIAL_RECORDS} from './kbo-official.mjs?v=0.10.5';
import {MLB_VISUALS} from './mlb-visuals.mjs?v=0.10.5';
// Earlier versions stored the manually installed MLB package as a custom theme.
// Start the new optional-override namespace empty; leave the old data untouched.
const KEY='bd27-custom-visuals-v2';
const MAX=1500000;
const string=(v,n)=>typeof v==='string'&&v.length<=n&&!/[\u0000-\u001f]/.test(v)?v:null;
const safeURL=v=>{
 if(!v||typeof v!=='string'||v.length>2048)return '';
 try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}
};
export function validateVisualPack(raw){
 if(typeof raw==='string'){if(raw.length>MAX)throw Error('패치 파일이 너무 큽니다.');raw=JSON.parse(raw);}
 if(!raw||raw.type!=='bd27-visual-pack'||raw.version!==1||!Array.isArray(raw.teams)||raw.teams.length!==30)throw Error('BD27 시각 패치 v1 · 30구단 형식이 필요합니다.');
 const name=string(raw.name,100),season=string(raw.season,100);if(!name||!season)throw Error('패치 이름과 기준 시즌을 확인하세요.');
 const seen=new Set();
 const teams=raw.teams.map(t=>{
  if(!t||!Number.isInteger(t.id)||t.id<0||t.id>=30||seen.has(t.id))throw Error('구단 ID가 누락되거나 중복되었습니다.');
  seen.add(t.id);
  const city=string(t.city,64),name=string(t.name,64),abbr=string(t.abbr,8),playerName=string(t.playerName,80);
  const color=typeof t.color==='string'&&/^#[0-9a-f]{6}$/i.test(t.color)?t.color:null;
  const logo=safeURL(t.logo),portrait=safeURL(t.portrait),portraitFallback=safeURL(t.portraitFallback);
  if(city===null||!name||!abbr||!playerName||!color||!logo||!portrait)throw Error('구단 '+t.id+'의 필수 항목 또는 이미지 URL이 잘못되었습니다.');
  const portraitType=t.portraitType==='action'?'action':'portrait';
  return {id:t.id,city,name,abbr,playerName,color,logo,portrait,portraitFallback,portraitType};
 }).sort((a,b)=>a.id-b.id);
 return {type:'bd27-visual-pack',version:1,name,season,teams};
}
const defaultPack=validateVisualPack(MLB_VISUALS);
for(const t of defaultPack.teams)Object.freeze(t);
Object.freeze(defaultPack.teams);Object.freeze(defaultPack);
let state={pack:null,enabled:false},storageError=false;
try{const raw=JSON.parse(globalThis.localStorage?.getItem(KEY)||'null');if(raw?.pack){const pack=validateVisualPack(raw.pack);state={pack,enabled:raw.enabled===true};}}catch{storageError=true;}
function persist(){try{globalThis.localStorage.setItem(KEY,JSON.stringify(state));storageError=false;}catch{storageError=true;}}
export function visualState(){return {...state,usingDefault:!(state.enabled&&state.pack),storageError};}
export function activeVisualPack(){return state.enabled&&state.pack?state.pack:defaultPack;}
export function displayTeam(t){
 if(t.league==='KBO'){const top=KBO_OFFICIAL_RECORDS.find(p=>p.team===t.abbr&&p.photo);const pic=kboPortraitById(top?.id);return {...t,logo:KBO_LOGOS[t.abbr],logoFallback:KBO_LOGO_FALLBACKS[t.abbr],portrait:pic?.photo||top?.photo,portraitFallback:pic?.photoFallback||top?.photo,playerName:top?.name,portraitType:'portrait'};}
 return {...t,...(activeVisualPack()?.teams[t.id]||{})};
}
export function installVisualPack(raw){const pack=validateVisualPack(raw);state={pack,enabled:true};persist();return visualState();}
export function toggleVisualPack(){if(state.pack){state={...state,enabled:!state.enabled};persist();}return visualState();}
export function removeVisualPack(){state={pack:null,enabled:false};persist();return visualState();}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function visualImage(src,alt='',cl='',fallback='',priority='auto'){
 return src?`<img class="bd-visual-img ${cl}" src="${esc(src)}" alt="${esc(alt)}" data-visual-image data-fallback="${esc(fallback)}" fetchpriority="${priority}" decoding="async" referrerpolicy="no-referrer" draggable="false">`:'';
}
export function logoMarkup(t){return t.logo?`<span class="bd-logo-fallback" aria-hidden="true">${esc(t.abbr)}</span>${visualImage(t.logo,t.abbr,'bd-visual-logo',t.logoFallback)}`:esc(t.abbr);}
export function portraitMarkup(t,cl=''){return visualImage(t.portrait,t.playerName,cl+(t.portraitType==='action'?' bd-action-photo':''),t.portraitFallback);}
export function bindVisualImages(root){
 root.addEventListener('error',e=>{
  const img=e.target;if(!img?.hasAttribute?.('data-visual-image'))return;
  if(img.dataset.fallback){const [next,...rest]=img.dataset.fallback.split('|');img.dataset.fallback=rest.join('|');img.classList?.remove('bd-action-photo');img.src=next;return;}
  img.hidden=true;
 },true);
}
