// Official portraits: packaged MLB images first, persistent browser cache second,
// verified network/image fallback last. A response is ready only when it decodes.
import {PLAYER_PHOTO_IDS} from './player-photo-map.mjs?v=3';
const urls=new Map(),unavailable=new Set();
export const photoMissing=id=>unavailable.has(Number(id));
export const photoURL=id=>urls.get(Number(id))||'';
export const officialPhoto=id=>'https://img.mlbstatic.com/mlb-photos/image/upload/w_240,q_auto/v1/people/'+id+'/headshot/silo/current.png';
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
let packsPromise=null,working=null;
async function timedFetch(url,options={},ms=8500){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ms);
 try{const response=await fetch(url,{...options,signal:controller.signal});if(!response.ok)throw Error('HTTP '+response.status);const blob=await response.blob();return {blob,type:response.headers.get('content-type')||blob.type};}
 finally{clearTimeout(timer);}
}
async function cacheOpen(name){try{return await globalThis.caches?.open(name);}catch{return null;}}
async function loadPacks(){
 // If the optional bundle is unavailable, fall back to the verified CDN path.
 if(!packsPromise)packsPromise=(async()=>{
  const images=new Map(),base=new URL('./data/',import.meta.url);let manifest;
  try{const {blob}=await timedFetch(new URL('mlb-portraits-v1.json',base),{cache:'force-cache'});manifest=JSON.parse(await blob.text());if(!Array.isArray(manifest.parts))return images;}catch{return images;}
  const cache=await cacheOpen('bd27-mlb-portrait-packs-v1');let next=0;
  async function worker(){
   while(next<manifest.parts.length){const part=manifest.parts[next++];try{
    const url=new URL(part.file,base).href;let response=await cache?.match(url),blob;
    async function readPack(blob){
     const bytes=new Uint8Array(await blob.arrayBuffer()),v=new DataView(bytes.buffer);
     if(part.sha256&&globalThis.crypto?.subtle){const digest=await crypto.subtle.digest('SHA-256',bytes);if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')!==part.sha256)throw Error('portrait pack integrity failure');}
     if(bytes.length<6||String.fromCharCode(...bytes.slice(0,4))!=='BDP1')throw Error('invalid portrait pack');
     const count=v.getUint16(4,true),entries=[];let offset=6;
     if(count!==part.count)throw Error('incorrect portrait count');
     for(let i=0;i<count;i++){if(offset+8>bytes.length)throw Error('truncated portrait pack');const id=v.getUint32(offset,true),len=v.getUint32(offset+4,true);offset+=8;if(!len||offset+len>bytes.length)throw Error('truncated image');entries.push([id,new Blob([bytes.subarray(offset,offset+len)],{type:'image/webp'})]);offset+=len;}
     if(offset!==bytes.length)throw Error('unexpected portrait data');
     return entries;
    }
    let entries;
    if(response?.ok){try{entries=await readPack(await response.blob());}catch{try{await cache?.delete(url);}catch{}}}
    if(!entries){({blob}=await timedFetch(url,{cache:'force-cache'},18000));entries=await readPack(blob);try{await cache?.put(url,new Response(blob));}catch{}}
    for(const [id,photo] of entries)images.set(id,photo);
   }catch{/* network fallback covers each missing or invalid pack member */}}
  }
  await Promise.all(Array.from({length:5},worker));return images;
 })();
 return packsPromise;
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
async function acceptBlob(id,blob,verify){
 if(!blob||!blob.size||!blob.type.startsWith('image/')||await genericImage(blob))return false;
 const url=URL.createObjectURL(blob);
 if(verify&&!await imageReady(url)){URL.revokeObjectURL(url);return false;}
 urls.set(id,url);unavailable.delete(id);return true;
}
async function loadOne(id,{cache,bundled,priority}){
 if(urls.has(id))return true;
 const pack=bundled?.get(id);
 if(pack&&await acceptBlob(id,pack,true))return true;
 // If a CORS fetch is unavailable, a real <img> request is also valid. Cache the
 // exact successful URL so player profiles request the same image.
 const candidates=[espnPhoto(id),officialPhoto(id)].filter(Boolean);
 for(const url of candidates){
  try{const cached=await cache?.match(url);if(cached?.ok){const blob=await cached.blob();if(await acceptBlob(id,blob,true))return true;try{await cache?.delete(url);}catch{}}}catch{}
  let fetchFailed=false;try{const {blob,type}=await timedFetch(url,{mode:'cors',cache:'force-cache'},priority?6500:9000);if(type.startsWith('image/')&&await acceptBlob(id,blob,true)){try{await cache?.put(url,new Response(blob,{headers:{'Content-Type':blob.type}}));}catch{}return true;}}catch{fetchFailed=true;}
  // No permanent miss state for transient failures. Only MLB priority tries
  // the alternative image-loading route so the large farm queue stays bounded.
  if(priority&&fetchFailed&&url===espnPhoto(id)&&typeof Image==='function'&&await imageReady(url,5500)){urls.set(id,url);unavailable.delete(id);return true;}
 }
 return false;
}
export function preloadPhotos(ids,onProgress=()=>{},options={}){
 // Keep groups sequential. Never return a different group's existing promise.
 const list=unique(ids),priority=options.priority===true;
 const job=async()=>{
  if(typeof window==='undefined'||typeof document?.createElement!=='function'||typeof URL.createObjectURL!=='function')return {done:0,ok:0,total:list.length,missing:list,unavailable:true};
  const cache=await cacheOpen('bd27-portraits-v2'),bundled=priority?await loadPacks():null;
 if(priority)try{await globalThis.caches?.delete('bd27-portraits-v1');}catch{}
  let done=0,ok=0,index=0;const missing=[];
  async function worker(){while(index<list.length){const id=list[index++];let success=false;try{success=await loadOne(id,{cache,bundled,priority});}catch{}if(success)ok++;else{unavailable.add(id);missing.push(id);}done++;if(done%10===0||done===list.length)onProgress(done,list.length,ok,{missing:done-ok});}}
  await Promise.all(Array.from({length:priority?8:12},worker));
  return {done,ok,total:list.length,missing};
 };
 const promise=(working||Promise.resolve()).catch(()=>{}).then(job);
 working=promise;promise.finally(()=>{if(working===promise)working=null;}).catch(()=>{});
 return promise;
}
