import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash,webcrypto} from 'node:crypto';
const read=path=>fs.readFileSync(new URL(path,import.meta.url));
const manifest=JSON.parse(read('./data/mlb-portraits-v1.json'));
const extra=JSON.parse(read('./data/player-portraits-v2.json'));
const roster=JSON.parse(gunzipSync(read('./data/mlb-roster-2026.json.gz')));
const ids=roster.teams.flatMap(t=>t.players.map(p=>p.mlbId));
const reserve=[...new Set(Object.values(JSON.parse(read('./data/reserve-photo-ids.json'))).map(p=>p[0]))].filter(id=>!ids.includes(id));
const farm=[...new Set(JSON.parse(read('./data/farm-2026.json')).parts.flatMap(p=>JSON.parse(gunzipSync(read('./data/'+p))).flatMap(t=>t.players.map(p=>p[0]))))].filter(id=>!ids.includes(id)&&!reserve.includes(id));
const known=new Set(),digests=new Set();let oldCount=0;
for(const part of [...manifest.parts,...extra.parts]){
 const b=read('./data/'+part.file);
 assert.equal(createHash('sha256').update(b).digest('hex'),part.sha256);
 assert.equal(b.toString('ascii',0,4),'BDP1');assert.equal(b.readUInt16LE(4),part.count);
 let off=6;
 for(let i=0;i<part.count;i++){
  const id=b.readUInt32LE(off),len=b.readUInt32LE(off+4);off+=8;
  const image=b.subarray(off,off+len);off+=len;
  assert(ids.includes(id)||reserve.includes(id)||farm.includes(id));assert(!known.has(id));known.add(id);
  if(part.ids)assert.equal(part.ids[i],id);else oldCount++;
  assert.equal(image.toString('ascii',0,4),'RIFF');assert.equal(image.toString('ascii',8,12),'WEBP');
  const hash=createHash('sha256').update(image).digest('hex');assert(!digests.has(hash));digests.add(hash);
 }
 assert.equal(off,b.length);
}
assert.equal(oldCount,manifest.count);assert.equal(known.size,manifest.count+extra.count);assert.equal(ids.length,manifest.total);
assert(extra.coverage.reserve>0&&extra.coverage.farm>0);assert(extra.unavailable.every(id=>!known.has(id)));
globalThis.window={};globalThis.document={createElement(){}};
if(!globalThis.crypto)globalThis.crypto=webcrypto;
let cdnRequests=[];
globalThis.fetch=async url=>{
 const u=new URL(url);
 if(u.protocol==='file:')return new Response(fs.readFileSync(u));
 cdnRequests.push(String(url));return new Response(null,{status:404});
};
const {preloadPhotos,photoURL,photoMissing,requestPhoto,minorPhoto}=await import('./photo-cache.mjs?v=0.10.2');
const m=await preloadPhotos(ids,()=>{},{priority:true,group:'mlb'});assert.equal(m.ok,ids.filter(id=>known.has(id)).length);assert.equal(m.missing.length,ids.length-m.ok);
const r=await preloadPhotos(reserve,()=>{},{group:'reserve'});assert.equal(r.ok,reserve.filter(id=>known.has(id)).length);
cdnRequests=[];
const f=await preloadPhotos(farm,()=>{},{group:'farm',bundleOnly:true});assert.equal(f.ok,farm.filter(id=>known.has(id)).length);assert.equal(f.ok+f.deferred.length+f.missing.length,farm.length);assert.equal(cdnRequests.length,0);
for(const id of known)assert(photoURL(id));
for(const id of f.deferred)assert(!photoMissing(id));
const unknown=f.deferred[0];assert(unknown);await requestPhoto(unknown);assert(cdnRequests.includes(minorPhoto(unknown)));assert(photoMissing(unknown));
const requests=cdnRequests.length;await requestPhoto(unknown);assert.equal(cdnRequests.length,requests);
console.log('Verified',known.size,'unique portraits:',m.ok,'MLB',r.ok,'reserve/FA',f.ok,'MiLB;',f.deferred.length,'unbundled minor portraits loaded on view, not falsely marked missing.');
