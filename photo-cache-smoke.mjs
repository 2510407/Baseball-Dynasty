import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash,webcrypto} from 'node:crypto';
const read=path=>fs.readFileSync(new URL(path,import.meta.url));
const manifest=JSON.parse(read('./data/mlb-portraits-v1.json'));
const roster=JSON.parse(read('./data/mlb-roster-2026.json'));
const ids=roster.teams.flatMap(t=>t.players.map(p=>p.mlbId));
const known=new Set(),digests=new Set();
for(const part of manifest.parts){
 const b=read('./data/'+part.file);
 assert.equal(createHash('sha256').update(b).digest('hex'),part.sha256);
 assert.equal(b.toString('ascii',0,4),'BDP1');
 assert.equal(b.readUInt16LE(4),part.count);
 let off=6;
 for(let i=0;i<part.count;i++){
  const id=b.readUInt32LE(off),len=b.readUInt32LE(off+4);off+=8;
  const image=b.subarray(off,off+len);off+=len;
  assert(ids.includes(id));assert(!known.has(id));known.add(id);
  assert.equal(image.toString('ascii',0,4),'RIFF');assert.equal(image.toString('ascii',8,12),'WEBP');
  const hash=createHash('sha256').update(image).digest('hex');assert(!digests.has(hash));digests.add(hash);
 }
 assert.equal(off,b.length);
}
assert.equal(known.size,manifest.count);assert.equal(ids.length,manifest.total);
globalThis.window={};globalThis.document={createElement(){}};
if(!globalThis.crypto)globalThis.crypto=webcrypto;
globalThis.fetch=async url=>{
 const u=new URL(url);
 if(u.protocol==='file:')return new Response(fs.readFileSync(u));
 return new Response(null,{status:404});
};
const {preloadPhotos,photoURL,photoMissing}=await import('./photo-cache.mjs');
let last;
const result=await preloadPhotos(ids,(done,total,ok)=>{last={done,total,ok};},{priority:true});
assert.equal(result.ok,known.size);
assert.equal(result.missing.length,ids.length-known.size);
assert.equal(last.ok,known.size);
for(const id of ids){assert.equal(Boolean(photoURL(id)),known.has(id));assert.equal(photoMissing(id),!known.has(id));}
console.log('Verified',result.ok,'unique bundled MLB portraits,',result.missing.length,'unavailable; missing images are never counted as ready.');
