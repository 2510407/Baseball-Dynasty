import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const attrs={},classes=new Set(),events={},mediaEvents={},controls={};
let portrait=true,coarse=true,lockAttempts=0,unlocks=0,lockFails=false;
const matchMedia=query=>({
 get matches(){return query==='(orientation: portrait)'?portrait:coarse;},
 addEventListener:(event,callback)=>mediaEvents[query]=callback,
});
const makeEl=id=>({id,hidden:false,inert:false,attrs:{},isConnected:true,focused:false,
 classList:{toggle(){}},setAttribute(k,v){this.attrs[k]=v;},
 addEventListener(name,fn){this[name]=fn;},
 getClientRects(){return [1];},focus(){doc.activeElement=this;this.focused=true;},
});
for(const id of ['#launcher','#app','#bd-fullscreen','#bd-fullscreen-label','#bd-display-status','#bd-rotate-gate','#bd-rotate-fullscreen','#bd-rotate-exit','#bd-rotate-status'])controls[id]=makeEl(id);
const html={classList:{toggle(k,v){v?classes.add(k):classes.delete(k);}},setAttribute(k,v){attrs[k]=v;},requestFullscreen(){doc.fullscreenElement=html;events.fullscreenchange();return Promise.resolve();}};
const doc={fullscreenElement:null,fullscreenEnabled:true,documentElement:html,
 activeElement:controls['#launcher'],
 querySelector:s=>controls[s]??null,
 addEventListener:(s,cb)=>events[s]=cb,
 exitFullscreen(){this.fullscreenElement=null;events.fullscreenchange();return Promise.resolve();}
};
const orientation={type:'portrait-primary',addEventListener(){},async lock(mode){lockAttempts++;assert.equal(mode,'landscape');if(lockFails)throw Error('NotSupported');portrait=false;orientation.type='landscape-primary';mediaEvents['(orientation: portrait)']();},unlock(){unlocks++;}};
Object.defineProperty(globalThis,'navigator',{value:{userAgent:'Mozilla Android Mobile',maxTouchPoints:5},configurable:true});
globalThis.document=doc;globalThis.window={addEventListener(){}};globalThis.matchMedia=matchMedia;globalThis.screen={orientation};
const policy=await import('./orientation.mjs?v=0.11.3');
assert(policy.mobileDevice({userAgent:'iPad'}));assert(policy.mobileDevice({userAgent:'Macintosh',platform:'MacIntel',maxTouchPoints:5}));
assert(!policy.mobileDevice({userAgent:'CrOS'},matchMedia));assert(!policy.mobileDevice({userAgent:'Windows NT'},()=>({matches:false})));
const {toggleFullscreen}=await import('./fullscreen.mjs?v=0.11.3');
assert(policy.isOrientationBlocked());assert(classes.has('bd-portrait-blocked'));assert.equal(attrs['data-bd-orientation-ready'],'true');
assert(controls['#launcher'].inert&&controls['#app'].inert&&controls['#bd-fullscreen'].inert);assert.equal(controls['#bd-rotate-gate'].attrs['aria-hidden'],'false');
assert.equal(doc.activeElement,controls['#bd-rotate-gate']);
portrait=false;orientation.type='landscape-primary';mediaEvents['(orientation: portrait)']();
assert(!classes.has('bd-portrait-blocked'));assert(!controls['#app'].inert);assert.equal(doc.activeElement,controls['#launcher']);
portrait=true;orientation.type='portrait-primary';mediaEvents['(orientation: portrait)']();assert(classes.has('bd-portrait-blocked'));
await controls['#bd-rotate-fullscreen'].click();assert.equal(lockAttempts,1);assert.equal(doc.fullscreenElement,html);assert(!policy.isOrientationBlocked());assert(!controls['#launcher'].inert);
assert.equal(await toggleFullscreen(),true);assert.equal(unlocks,1);assert.equal(doc.fullscreenElement,null);
portrait=true;orientation.type='portrait-primary';mediaEvents['(orientation: portrait)']();
lockFails=true;await controls['#bd-rotate-fullscreen'].click();assert(classes.has('bd-portrait-blocked'));assert(controls['#app'].inert);assert.match(controls['#bd-rotate-status'].textContent,/직접|자동 회전/);assert(!controls['#bd-rotate-exit'].hidden);
await controls['#bd-rotate-exit'].click();assert.equal(doc.fullscreenElement,null);assert(classes.has('bd-portrait-blocked'));
portrait=false;orientation.type='portrait-primary';assert(policy.isOrientationBlocked(),'physical portrait guard must still block a shrunk viewport');
orientation.type='landscape-primary';mediaEvents['(orientation: portrait)']();assert(!policy.isOrientationBlocked());
Object.defineProperty(globalThis,'navigator',{value:{userAgent:'Desktop Chrome',maxTouchPoints:0},configurable:true});
portrait=true;coarse=false;orientation.type='portrait-primary';policy.updateOrientation();assert(!policy.isOrientationBlocked());assert(!classes.has('bd-portrait-blocked'));assert(!controls['#app'].inert);
assert.match(readFileSync('orientation.css','utf8'),/html\.bd-portrait-blocked #bd-rotate-gate\{display:grid\}/);
assert.match(readFileSync('index.html','utf8'),/id="bd-rotate-gate"/);
console.log('Landscape gate tests passed: Android, iPadOS, desktop, rotation, inert roots, focus restore, orientation lock success/rejection, exit.');
