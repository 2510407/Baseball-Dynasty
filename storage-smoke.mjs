import assert from 'node:assert/strict';
import {createLeague} from './engine.mjs?v=0.10.5';
const local=new Map(),disk=new Map();
globalThis.localStorage={get length(){return local.size;},key:i=>[...local.keys()][i]??null,getItem:k=>local.get(k)??null,setItem:(k,v)=>{if(v.length>5000)throw Error('QuotaExceededError');local.set(k,v);},removeItem:k=>local.delete(k)};
let failWrite=false;
const db={objectStoreNames:{contains:()=>true},close(){},transaction(name,mode){const tx={objectStore(){return {getAll(){const req={};queueMicrotask(()=>{req.result=[...disk.values()];req.onsuccess?.();});return req;},put(row){queueMicrotask(()=>{if(failWrite){tx.onerror?.();return;}disk.set(row.id,structuredClone(row));tx.oncomplete?.();});},delete(id){queueMicrotask(()=>{disk.delete(id);tx.oncomplete?.();});}};}};return tx;}};
globalThis.indexedDB={open(){const r={};queueMicrotask(()=>{r.result=db;r.onsuccess?.();});return r;}};
const s=await import('./franchise-saves.mjs?v=0.10.5');assert(await s.initCareerStorage());const l=createLeague(42,1),id=s.createSave(l);assert(s.careerStoragePending(id));assert(await s.waitCareerStorage(id));assert(disk.has(id));assert.equal(local.size,0);assert.equal(s.listSaves().length,1);l.day=1;s.saveCareer(id,l);assert(await s.waitCareerStorage(id));assert.equal(s.loadSave(id).day,1);
const r=await import('./franchise-saves.mjs?storage-reopen');assert(await r.initCareerStorage());assert.equal(r.loadSave(id).day,1);assert.equal(r.listSaves()[0].id,id);
failWrite=true;l.day=2;s.saveCareer(id,l);assert.equal(await s.waitCareerStorage(id),false);assert.equal(s.loadSave(id).day,1);// Simultaneous failed autosaves must not restore an uncommitted intermediate snapshot.
l.day=3;s.saveCareer(id,l);l.day=4;s.saveCareer(id,l);assert.equal(await s.waitCareerStorage(id),false);assert.equal(s.loadSave(id).day,1);failWrite=false;
assert.throws(()=>r.deleteSave(id,'no'));assert(await r.deleteSave(id,'삭제'));assert(!disk.has(id));assert.equal(r.listSaves().length,0);
// Existing pre-IndexedDB legacy slots remain readable and survive migration failure.
const old=createLeague(43,2);old.day=5;local.set('bd27-save-v1',JSON.stringify(old));assert.equal(s.loadSave('legacy').day,5);assert(s.listSaves().some(x=>x.id==='legacy'));
old.day=6;failWrite=true;s.saveCareer('legacy',old);assert.equal(await s.waitCareerStorage('legacy'),false);assert(local.has('bd27-save-v1'));assert.equal(s.loadSave('legacy').day,5);failWrite=false;
s.saveCareer('legacy',old);assert(await s.waitCareerStorage('legacy'));assert(!local.has('bd27-save-v1'));assert.equal(s.loadSave('legacy').day,6);assert(disk.has('legacy'));
console.log('STORAGE SMOKE OK: quota fallback, asynchronous commit, reload, concurrent failure rollback, legacy migration and confirmed deletion');
