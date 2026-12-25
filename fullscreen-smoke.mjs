import assert from 'node:assert/strict';
const callbacks={},button={classList:{toggle(){}},setAttribute(k,v){this[k]=v;},addEventListener:(name,fn)=>callbacks[name]=fn},label={},status={hidden:true};
const doc={fullscreenElement:null,fullscreenEnabled:true,documentElement:{requestFullscreen(){doc.fullscreenElement=this;callbacks.fullscreenchange();return Promise.resolve();}},exitFullscreen(){this.fullscreenElement=null;callbacks.fullscreenchange();return Promise.resolve();},querySelector(id){return {'#bd-fullscreen':button,'#bd-fullscreen-label':label,'#bd-display-status':status}[id];},addEventListener:(n,f)=>callbacks[n]=f};
globalThis.document=doc;
const {toggleFullscreen}=await import('./fullscreen.mjs?v=0.10.2');assert.equal(label.textContent,'전체화면');assert.equal(await toggleFullscreen(),true);assert.equal(button['aria-pressed'],'true');assert.equal(label.textContent,'전체화면 종료');assert.equal(await toggleFullscreen(),true);assert.equal(button['aria-pressed'],'false');assert.equal(label.textContent,'전체화면');console.log('Fullscreen toggle test passed.');

