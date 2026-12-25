import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createKboLeague} from './kbo-franchise.mjs?v=0.10.4';
import {createKboUI} from './kbo-ui.mjs?v=0.10.4';

// Exercise real shared-panel markup, then check every intended palette pair.
// This dependency-free test checks declared colors, not browser-computed layout.
const l=createKboLeague(2027,7);l.phase='offseason';
l.office.ledger.push({year:2027,text:'32명 국내 FA 승인'});
const ui=createKboUI();ui.shared(l,{save(){}});
for(const kind of ['contracts','offers','log','fa','trades','draft','waivers','futures','development','history','offseason']){
 const html=ui.sharedPanel(kind);assert(html.includes('bd-kbo-shared'),kind);
 if(['contracts','offers','fa','waivers','futures','development'].includes(kind))assert(html.includes('kb-table'),kind);
 if(['contracts','offers','log','draft','futures','offseason'].includes(kind))assert(html.includes('kb-panel'),kind);
}
const css=readFileSync(new URL('./kbo.css',import.meta.url),'utf8');
const shared=css.slice(css.indexOf('/* Shared franchise:'));
const rule=selector=>{
 const i=shared.indexOf(selector+'{');assert(i>=0,selector);return shared.slice(i+selector.length+1,shared.indexOf('}',i));
};
const hex=(body,key)=>{const match=body.match(new RegExp('(?:^|[;\\s])'+key+':(#(?:[0-9a-f]{6}|[0-9a-f]{3}))(?=[;\\s}]|$)','i'));assert(match,key);const x=match[1].slice(1);return x.length===3?[...x].map(c=>c+c).join(''):x;};
const lum=x=>x.match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+[.2126,.7152,.0722][i]*v,0);
let min=Infinity;
const check=(a,b)=>{const p=lum(a),q=lum(b),ratio=(Math.max(p,q)+.05)/(Math.min(p,q)+.05);assert(ratio>=4.5,`#${a} on #${b}: ${ratio.toFixed(2)}`);min=Math.min(min,ratio);};
const light=rule('#app .bd-kbo-shared :is(.kb-panel,.kb-table-wrap,.kb-table)');
const dark=rule('#app .bd-kbo-shared');
const rowStates=['','#app .bd-kbo-shared .kb-table tbody tr:nth-child(even)','#app .bd-kbo-shared .kb-table tbody tr:hover','#app .bd-kbo-shared .kb-table tbody tr.kb-selected'];
for(const state of rowStates)for(const ink of ['--kb-ink','--kb-secondary','--kb-rating']){
 check(hex(light,ink),hex(state?rule(state):light,'background'));
}
for(const surface of [light,dark])check(hex(surface,'--kb-disabled-ink'),hex(surface,'--kb-disabled-bg'));
for(const sel of ['#app .bd-kbo-shared .kb-table th','#app .bd-kbo-shared .kb-btn:hover:not(:disabled),#app .bd-kbo-shared .kb-btn.active','#app .bd-kbo-shared .kb-btn.primary','#app .bd-kbo-shared .kb-btn.primary:hover:not(:disabled)','#app .bd-kbo-shared .kb-btn.kb-danger','#app .bd-kbo-shared .kb-btn.kb-danger:hover:not(:disabled)']){
 const body=rule(sel);check(hex(body,'color'),hex(body,'background'));
}
assert(rule('#app .bd-kbo-shared .kb-table .kb-name').includes('color:var(--kb-ink)'));
assert(rule('#app .mk-screen>.bd-kbo-shared,#app .bd-detail-content[data-view="development"] .bd-kbo-shared').includes('overflow:auto'));
assert(readFileSync(new URL('./index.html',import.meta.url),'utf8').includes('kbo.css?v=0.10.4.1'));
console.log('KBO contrast: 11 shared panels rendered; minimum declared contrast',min.toFixed(2)+':1');
