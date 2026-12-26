// Official portraits: packaged MLB images first, persistent browser cache second,
// verified network/image fallback last. A response is ready only when it decodes.
import {PLAYER_PHOTO_IDS} from './player-photo-map.mjs?v=0.11.4';
const urls=new Map(),unavailable=new Set(),inflight=new Map(),missingKnown=new Set(),lastFailure=new Map(),groupById=new Map();
export const photoMissing=id=>unavailable.has(Number(id));
export const photoURL=id=>urls.get(Number(id))||'';
export const officialPhoto=id=>'https://img.mlbstatic.com/mlb-photos/image/upload/w_240,q_auto/v1/people/'+id+'/headshot/silo/current.png';
export const minorPhoto=id=>'https://img.mlbstatic.com/mlb-photos/image/upload/w_240,q_auto/v1/people/'+id+'/headshot/milb/current.png';
export const espnPhoto=id=>PLAYER_PHOTO_IDS[id]?'https://a.espncdn.com/i/headshots/mlb/players/full/'+PLAYER_PHOTO_IDS[id]+'.png':'';
const unique=ids=>[...new Set(ids.filter(x=>Number.isInteger(x)&&x>0))];
// The CDN can return 200 with the same generic home-plate artwork for
// unrelated players. Reject known placeholder payloads, not just HTTP errors.
const genericHashes=new Set([
 'fb7b1118697b14d4c57e3bccb2d5ca91efb79bada6c65297d53055e315428822',
 '55fb3a306583757a36a3e99c5290e101e7aecac19f1d83ae4699b9119ef0e43c',
 'ad52001a356633958b3bd904b97dbbec4726a090b7a1ee7baac5216053ccb753',
 '391fe9927c8202d88960db8bcf58c7cc4c81b7acbea68f226c55cfb884db52d7',
 '05036229a2260b32e48ee971ce66c4b6487778779ea9b70379a689a309f97e21'
]);
async function genericImage(blob){
 if(![5031,7970,7487,11820,13851].includes(blob.size))return false;
 if(!globalThis.crypto?.subtle)return true;
 const digest=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
 return genericHashes.has(Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join(''));
}
let metadataPromise=null,working=null;
const packed=new Map(),partJobs=new Map(),partDone=new Set(),partById=new Map(),base=new URL('./data/',import.meta.url);
async function timedFetch(url,options={},ms=8500){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ms);
 try{const r=await fetch(url,{...options,signal:controller.signal});if(!r.ok){const error=Error('HTTP '+r.status);error.status=r.status;throw error;}const blob=await r.blob();return {blob,type:r.headers.get('content-type')||blob.type};}
 finally{clearTimeout(timer);}
}
async function cacheOpen(name){try{return await globalThis.caches?.open(name);}catch{return null;}}
async function metadata(){
 if(!metadataPromise)metadataPromise=(async()=>{
 const read=async file=>{try{const {blob}=await timedFetch(new URL(file,base),{cache:'force-cache'});return JSON.parse(await blob.text());}catch{return {};}}
 const [old,extra]=await Promise.all([read('mlb-portraits-v1.json'),read('player-portraits-v2.json?v=0.7.5')]);
 const oldParts=Array.isArray(old.parts)?old.parts:[],newParts=Array.isArray(extra.parts)?extra.parts:[];
 for(const part of newParts)for(const id of part.ids||[])partById.set(id,part);
 for(const id of extra.unavailable||[])missingKnown.add(id);
 return {oldParts,newParts};
 })();
 return metadataPromise;
}
async function readPack(blob,part){
 const bytes=new Uint8Array(await blob.arrayBuffer()),v=new DataView(bytes.buffer);
 if(part.sha256&&globalThis.crypto?.subtle){const digest=await crypto.subtle.digest('SHA-256',bytes);if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')!==part.sha256)throw Error('portrait pack integrity failure');}
 if(bytes.length<6||String.fromCharCode(...bytes.slice(0,4))!=='BDP1')throw Error('invalid portrait pack');
 const count=v.getUint16(4,true),entries=[],seen=new Set();let offset=6;
 if(count!==part.count)throw Error('incorrect portrait count');
 for(let i=0;i<count;i++){if(offset+8>bytes.length)throw Error('truncated portrait pack');const id=v.getUint32(offset,true),len=v.getUint32(offset+4,true);offset+=8;if(!len||offset+len>bytes.length||seen.has(id)||part.ids&&part.ids[i]!==id)throw Error('invalid image entry');seen.add(id);entries.push([id,new Blob([bytes.subarray(offset,offset+len)],{type:'image/webp'})]);offset+=len;}
 if(offset!==bytes.length)throw Error('unexpected portrait data');return entries;
}
async function loadPart(part){
 if(partDone.has(part.file))return true;
 if(partJobs.has(part.file))return partJobs.get(part.file);
 const job=(async()=>{try{
 const cache=await cacheOpen('bd27-mlb-portrait-packs-v1'),url=new URL(part.file,base).href;let entries;
 let hit;try{hit=await cache?.match(url);}catch{}
 if(hit?.ok)try{entries=await readPack(await hit.blob(),part);}catch{try{await cache?.delete(url);}catch{}}
 if(!entries){const {blob}=await timedFetch(url,{cache:'force-cache'},18000);entries=await readPack(blob,part);try{await cache?.put(url,new Response(blob));}catch{}}
 for(const [id,b] of entries)packed.set(id,b);partDone.add(part.file);return true;
 }catch{return false;}})();
 partJobs.set(part.file,job);try{return await job;}finally{partJobs.delete(part.file);}
}
async function loadPacks(ids,priority){
 const {oldParts}=await metadata(),parts=new Set(priority?oldParts:[]);
 for(const id of ids){const p=partById.get(id);if(p)parts.add(p);}
 const list=[...parts];let i=0;
 await Promise.all(Array.from({length:Math.min(5,list.length)},async()=>{while(i<list.length)await loadPart(list[i++]);}));
}
async function imageReady(url,timeout=6500){
 // Browser decode verifies usable image data, not merely a 200 response.
 // Non-browser unit tests may not provide Image.
 if(typeof Image!=='function')return true;
 return new Promise(resolve=>{
  const img=new Image();let settled=false;
  const finish=ok=>{if(settled)return;settled=true;clearTimeout(timer);img.onload=img.onerror=null;resolve(ok);};
  const timer=setTimeout(()=>{finish(false);img.src='';},timeout);
  img.referrerPolicy='no-referrer';img.decoding='sync';
  img.onerror=()=>finish(false);
  img.onload=()=>{if(!img.naturalWidth||!img.naturalHeight){finish(false);return;}if(typeof img.decode==='function')img.decode().then(()=>finish(true),()=>finish(false));else finish(true);};
  img.src=url;
 });
}
function readyPhoto(id,url){urls.set(id,url);unavailable.delete(id);if(typeof window!=='undefined'&&typeof window.dispatchEvent==='function'&&typeof CustomEvent==='function')window.dispatchEvent(new CustomEvent('bd27:photo-ready',{detail:{id,url}}));}
async function acceptBlob(id,blob,verify){
 if(!blob||!blob.size||!blob.type.startsWith('image/')||await genericImage(blob))return false;
 const url=URL.createObjectURL(blob);
 if(verify&&!await imageReady(url)){URL.revokeObjectURL(url);return false;}
 readyPhoto(id,url);return true;
}
async function loadOne(id,{cache,priority=false,group='mlb',force=false,bundleOnly=false}){
 if(urls.has(id))return 'ready';
 // A manifest entry can be fetched independently when its player is opened.
 if(!packed.has(id)&&partById.has(id))await loadPart(partById.get(id));
 const pack=packed.get(id);if(pack&&await acceptBlob(id,pack,true))return 'ready';
 if(missingKnown.has(id)&&!force)return 'unavailable';
 // Never block play on a full farm scan. Unpack every bundled photo, then
 // fetch other portraits when that player is actually displayed.
 if(bundleOnly)return 'deferred';
 const last=lastFailure.get(id);if(!force&&last&&((last.result==='unavailable'?Date.now()-last.at<604800000:Date.now()-last.at<30000)))return last.result;
 const candidates=group==='farm'?[espnPhoto(id),minorPhoto(id)]:[espnPhoto(id),officialPhoto(id),minorPhoto(id)];
 let transient=false;
 for(const url of [...new Set(candidates.filter(Boolean))]){
  try{const cached=await cache?.match(url);if(cached?.ok){const blob=await cached.blob();if(await acceptBlob(id,blob,true))return 'ready';try{await cache?.delete(url);}catch{}}}catch{}
  try{const {blob,type}=await timedFetch(url,{mode:'cors',cache:'force-cache'},priority?6500:8500);if(type.startsWith('image/')&&await acceptBlob(id,blob,true)){try{await cache?.put(url,new Response(blob,{headers:{'Content-Type':blob.type}}));}catch{}return 'ready';}}catch(e){if(![404,410].includes(e.status))transient=true;}
  // An opaque image cannot be checked for generic placeholders; do not count it as ready.
 }
 return transient?'retry':'unavailable';
}
function one(id,options){
 if(urls.has(id))return Promise.resolve('ready');
 if(inflight.has(id))return inflight.get(id);
 const job=loadOne(id,options).catch(()=> 'retry').then(result=>{if(result==='unavailable'||result==='retry'){unavailable.add(id);lastFailure.set(id,{result,at:Date.now()});}else if(result==='ready')lastFailure.delete(id);return result;}).finally(()=>inflight.delete(id));
 inflight.set(id,job);return job;
}
export function preloadPhotos(ids,onProgress=()=>{},options={}){
 const list=unique(ids),priority=options.priority===true;for(const id of list)if(!groupById.has(id)||priority)groupById.set(id,options.group||'mlb');
 const job=async()=>{
  if(typeof window==='undefined'||typeof document?.createElement!=='function'||typeof URL.createObjectURL!=='function')return {done:0,ok:0,total:list.length,missing:list,retryable:[],deferred:[],unavailable:true};
  const cache=await cacheOpen('bd27-portraits-v2');await loadPacks(list,priority);
  let done=0,ok=0,index=0;const missing=[],retryable=[],deferred=[];
  async function worker(){while(index<list.length){const id=list[index++],result=await one(id,{cache,priority,group:options.group||'mlb',force:options.force===true,bundleOnly:options.bundleOnly===true});if(result==='ready')ok++;else if(result==='deferred')deferred.push(id);else{missing.push(id);if(result==='retry')retryable.push(id);}done++;if(done%10===0||done===list.length)onProgress(done,list.length,ok,{missing:missing.length,deferred:deferred.length});}}
  await Promise.all(Array.from({length:priority?8:8},worker));
  return {done,ok,total:list.length,missing,retryable,deferred};
 };
 const promise=(working||Promise.resolve()).catch(()=>{}).then(job);
 working=promise;promise.finally(()=>{if(working===promise)working=null;}).catch(()=>{});
 return promise;
}
// UI requests share the same per-player promise and decoded in-memory cache.
const visibleQueue=[],visiblePending=new Map();let visibleWorkers=0;
export function requestPhoto(id){
 id=Number(id);if(!Number.isInteger(id)||id<=0)return Promise.resolve('');
 if(urls.has(id))return Promise.resolve(urls.get(id));
 const failure=lastFailure.get(id);if(missingKnown.has(id)||failure&&(failure.result==='unavailable'||Date.now()-failure.at<30000))return Promise.resolve('');
 if(visiblePending.has(id))return visiblePending.get(id);
 const promise=new Promise(resolve=>visibleQueue.push({id,resolve}));visiblePending.set(id,promise);pumpVisible();return promise;
}
function pumpVisible(){while(visibleWorkers<4&&visibleQueue.length){const {id,resolve}=visibleQueue.shift();visibleWorkers++;
 (async()=>{await metadata();const cache=await cacheOpen('bd27-portraits-v2');let result=await one(id,{cache,priority:true,group:groupById.get(id)||'view'});if(result==='deferred')result=await one(id,{cache,priority:true,group:groupById.get(id)||'view'});return photoURL(id);})().catch(()=> '').then(resolve).finally(()=>{visibleWorkers--;visiblePending.delete(id);pumpVisible();});
}}
export function portraitAttrs(p,cl){
 const id=Number(p?.mlbId);if(p?.photoSource==='club'||p?.photoSource==='naver'||p?.photoSource==='mlb'||p?.photoSource==='unavailable'||!Number.isInteger(id)||id<=0)return '';
 const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 return ' data-photo-id="'+id+'" data-photo-class="'+escape(cl)+'" data-photo-name="'+escape(p.name)+'"';
}
const attached=new WeakSet();
export function bindPlayerPortraits(root){
 if(!root||attached.has(root)||typeof MutationObserver!=='function')return;attached.add(root);
 const update=(node,url)=>{if(!url||!node.isConnected)return;let img=node.querySelector('img[data-player-portrait],img[data-visual-image]');if(!img){img=document.createElement('img');img.className=node.dataset.photoClass||'';img.alt=node.dataset.photoName||'';img.setAttribute('data-player-portrait','');img.setAttribute('data-visual-image','');img.decoding='async';img.draggable=false;img.referrerPolicy='no-referrer';node.append(img);}if(img.src!==url)img.src=url;img.hidden=false;};
 let observer,queued=false;const visited=new WeakSet(),observed=new Set();
 const inspect=node=>{if(visited.has(node))return;visited.add(node);const id=Number(node.dataset.photoId),url=photoURL(id);if(url){update(node,url);return;}if(observer){observed.add(node);observer.observe(node);}else requestPhoto(id).then(u=>update(node,u));};
 if(typeof IntersectionObserver==='function')observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){observer.unobserve(e.target);observed.delete(e.target);requestPhoto(e.target.dataset.photoId).then(u=>update(e.target,u));}},{rootMargin:'80px'});
 const scan=()=>{queued=false;for(const node of observed)if(!node.isConnected){observer?.unobserve(node);observed.delete(node);}for(const node of root.querySelectorAll('[data-photo-id]'))inspect(node);};
 const schedule=()=>{if(!queued){queued=true;queueMicrotask(scan);}};
 new MutationObserver(schedule).observe(root,{childList:true,subtree:true});
 window.addEventListener('bd27:photo-ready',e=>{for(const node of root.querySelectorAll('[data-photo-id="'+e.detail.id+'"]'))update(node,e.detail.url);});
 scan();
}
