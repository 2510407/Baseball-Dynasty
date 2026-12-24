// Fetch small, transparent official MLB portraits once, retain compressed blobs in Cache Storage.
// Object URLs provide immediate profile rendering without a new network lookup.
const urls=new Map(),misses=new Set();
export const photoURL=id=>urls.get(Number(id))||'';
export const officialPhoto=id=>'https://img.mlbstatic.com/mlb-photos/image/upload/w_240,q_auto/v1/people/'+id+'/headshot/silo/current.png';
let working=null;
export function preloadPhotos(ids,onProgress=()=>{}){
 if(working)return working;
 const list=[...new Set(ids.filter(x=>Number.isInteger(x)&&x>0))];let done=0,ok=0,index=0;
 working=(async()=>{
  // Tests and restricted environments may not offer persistent cache or Blob URLs.
  if(typeof window==='undefined'||typeof document?.createElement!=='function'||typeof URL.createObjectURL!=='function')return {done:0,ok:0,total:list.length};
  let cache;try{cache=await globalThis.caches?.open('bd27-portraits-v1');}catch{}
  async function worker(){
   while(index<list.length){const id=list[index++];try{
    if(urls.has(id)){ok++;continue;}if(misses.has(id))continue;
    const url=officialPhoto(id);let resp=await cache?.match(url);
    if(resp?.status===404){if(Date.now()-Number(resp.headers.get('x-bd-missing-at'))<7*86400000){misses.add(id);continue;}resp=null;}
    if(!resp){const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),9000);try{resp=await fetch(url,{mode:'cors',cache:'force-cache',signal:controller.signal});if(!resp.ok||!resp.headers.get('content-type')?.startsWith('image/')){if(cache&&resp.status===404)try{await cache.put(url,new Response('',{status:404,headers:{'x-bd-missing-at':String(Date.now())}}));}catch{}misses.add(id);continue;}if(cache)try{await cache.put(url,resp.clone());}catch{} }finally{clearTimeout(timeout);}}
    const blob=await resp.blob();if(!blob.size)continue;urls.set(id,URL.createObjectURL(blob));ok++;
   }catch{misses.add(id);}finally{done++;if(done%25===0||done===list.length)onProgress(done,list.length,ok);}}
  }
  await Promise.all(Array.from({length:20},worker));return {done,ok,total:list.length};
 })().finally(()=>{working=null;});
 return working;
}
