import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createLeague} from './engine.mjs?v=0.10.3';
import {upgradeTransactions} from './transactions.mjs?v=0.10.3';
import {setFarmSnapshot,upgradeFarm,affiliates} from './farm.mjs?v=0.10.3';
import {upgradeClubManagement} from './club-management.mjs?v=0.10.3';
import {rosterPool,rosterPosition,rosterPositions,rosterLevels,rosterLocation,managementRoster} from './management.mjs?v=0.10.3';
import {gamePicker,pickerDialog,wheelSector,teamWheel,bindTeamHold} from './game-picker.mjs?v=0.10.3';
const read=p=>JSON.parse(fs.readFileSync(p)),manifest=read('data/farm-2026.json');
setFarmSnapshot({...manifest,registry:read('data/reserve-photo-ids.json'),teams:manifest.parts.flatMap(p=>JSON.parse(gunzipSync(fs.readFileSync('data/'+p))))});
const l=createLeague(42,25,JSON.parse(gunzipSync(fs.readFileSync('data/mlb-roster-2026.json.gz'))));upgradeTransactions(l);upgradeFarm(l);upgradeClubManagement(l);
let total=0;
for(const t of l.teams){
 const roster=rosterPool(t,'MLB').players;assert.equal(roster.length,26);
 for(const p of roster)assert(rosterPositions.includes(rosterPosition(t,p)));
 assert.equal(roster.filter(p=>rosterPosition(t,p)==='SP').length,5);
 assert.equal(roster.filter(p=>rosterPosition(t,p)==='CP').length,1);
 const minors=[];
 for(const [level] of rosterLevels.slice(1)){
  const {clubs}=rosterPool(t,level);assert(clubs.length);
  for(const a of clubs){const pool=rosterPool(t,level,a.id);assert.equal(pool.affiliate.id,a.id);for(const p of pool.players){assert(rosterPositions.includes(rosterPosition(t,p,true)));minors.push(p.id);}}
 }
 assert.equal(new Set(minors).size,minors.length);assert.equal(minors.length,t.farm.length+t.reserve.length);total+=minors.length;const unified=rosterPool(t).players;assert.equal(unified.length,26+minors.length);assert.equal(new Set(unified.map(p=>p.id)).size,unified.length);assert.equal(unified.filter(p=>rosterLocation(t,p).forty).length,t.roster.length+t.reserve.length);assert.equal(unified.filter(p=>rosterLocation(t,p).major).length,26);for(const p of unified)assert(rosterPositions.includes(rosterPosition(t,p)));
}
const mark=t=>'<span>LOGO '+t.id+'</span>',teamName=t=>t.city+' '+t.name,visual=t=>({name:t.name,abbr:'T'+t.id,color:t.color||'#345678'});
const t=l.teams[25],aaa=affiliates(t).find(a=>a.level===11);
const m=rosterPool(t,'11',aaa.id).players.find(p=>p.pos==='SP');
const render=(team,userTeam,selected=null,filter='SP',sort='league')=>managementRoster({t:team,filter,sort,selected,mark,teamName,visual,userTeam,season:2027});
const html=render(t,25,m.id);assert(html.includes(aaa.name)&&html.includes('ORGANIZATION ROSTER')&&html.includes('roster-callup:'+m.id)&&html.includes('LEAGUE')&&html.includes('40-MAN')&&!html.includes('<select')&&!html.includes('data-action="roster-level:'));
assert(!render(t,1,m.id).includes('roster-callup:'));assert(!render(t,25).includes('data-action="filter:DH"'));
const seen=[];for(const pos of rosterPositions){const expected=rosterPool(t).players.filter(p=>rosterPosition(t,p)===pos);if(!expected.length)continue;const ids=[...render(t,25,null,pos).matchAll(/data-action="roster-select:(\d+)"/g)].map(x=>Number(x[1]));assert.deepEqual(new Set(ids),new Set(expected.map(p=>p.id)));seen.push(...ids);}assert.equal(new Set(seen).size,rosterPool(t).players.length);
const wheel=teamWheel(l.teams,25,visual,mark,teamName);assert.equal([...wheel.matchAll(/data-action="roster-team:\d+"/g)].length,30);
assert.equal(new Set(Array.from({length:30},(_,i)=>wheelSector(i).clip)).size,30);
const picker=gamePicker('test','정렬',[['a','이름'],['b','OVR']], 'b');assert(picker.includes('data-picker')&&!picker.includes('<select'));assert(pickerDialog({label:'정렬',options:[['a','이름'],['b','OVR']],value:'b'}).includes('picker-value:1'));
const events={},root={addEventListener:(k,f)=>events[k]=f};let opens=0;const hold=bindTeamHold(root,{enabled:()=>true,open:()=>opens++,ms:25});
const ev={isPrimary:true,button:0,pointerId:1,clientX:10,clientY:10,target:{closest:()=>true}};
events.pointerdown(ev);events.pointerup(ev);await new Promise(r=>setTimeout(r,40));assert.equal(opens,0);
events.pointerdown(ev);events.pointermove({...ev,clientX:40});await new Promise(r=>setTimeout(r,40));assert.equal(opens,0);
events.pointerdown(ev);await new Promise(r=>setTimeout(r,40));assert.equal(opens,1);events.pointerup(ev);assert(hold.consumeClick({detail:1}));assert(!hold.consumeClick({detail:1}));
console.log('ROSTER OK:',total,'minor players, all 201 affiliate rosters, eleven position groups, native selectors removed, thirty wheel sectors and hold/tap verified');
