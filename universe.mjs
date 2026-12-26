// One coordinated franchise: MLB is the root state for existing save compatibility;
// KBO is a full player-level league in the same object, not a second career slot.
import {createKboLeague,upgradeKboLeague,advanceKbo,advanceKboSteps,startKboPlayoffs,completeKboPlayoffs,nextKboSeason,KBO_CLUBS,signKbo} from './kbo-franchise.mjs?v=0.11.4';
import {applyKboPitchProfile} from './kbo-pitch-model.mjs?v=0.11.4';
import {applyKboCutout} from './kbo-cutouts.mjs?v=0.11.4';
import {rebaseKboAARating,migrateKboEvidencePlayer} from './kbo-global-ratings.mjs?v=0.11.4';
import {emptyStats} from './engine.mjs?v=0.11.4';
import {headshot,headshotFallback,mlbHeadshot} from './mlb-roster.mjs?v=0.11.4';
export const isKboControl=l=>l?.universe?.control?.league==='KBO';
export const controlledLeague=l=>isKboControl(l)?l.kbo:l;
export const controlClub=l=>controlledLeague(l).teams[controlledLeague(l).userTeam];
export const universeClub=(league,id)=>league==='KBO'?KBO_CLUBS[id]:null;
const norm=s=>String(s||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const all=t=>[...t.roster,...(t.reserve||[]),...(t.farm||[])];
export function ensureUniverse(l,{control=null,existingKbo=null,legacyKboKey=null}={}){
 if(l.universe?.version===1&&l.kbo){const developmentRevision=l.kbo.developmentRevision,revision=l.kbo.ratingRevision,photoRevision=l.kbo.photoRevision,pitchRevision=l.kbo.pitchRevision,foreignRevision=l.kbo.office?.foreignRevision;upgradeKboLeague(l.kbo);if(revision!==l.kbo.ratingRevision&&l.kbo.ratingRevision===3){for(const p of [...l.teams.flatMap(all),...(l.market?.freeAgents||[]),...(l.market?.waivers||[]).map(w=>w.p).filter(Boolean)])if(p.fromKboId!=null&&p.originLeague==='KBO'){if(revision===1)rebaseKboAARating(p);migrateKboEvidencePlayer(p,null,l.season,{previous:revision||0});}}if(photoRevision!==l.kbo.photoRevision){for(const p of [...l.teams.flatMap(all),...(l.market?.freeAgents||[]),...(l.market?.waivers||[]).map(w=>w.p).filter(Boolean)])if(p.fromKboId!=null&&p.originLeague==='KBO')applyKboCutout(p);}if(pitchRevision!==l.kbo.pitchRevision){for(const p of [...l.teams.flatMap(all),...(l.market?.freeAgents||[]),...(l.market?.waivers||[]).map(w=>w.p).filter(Boolean)])if(p.fromKboId!=null&&p.originLeague==='KBO')applyKboPitchProfile(p);}return developmentRevision!==l.kbo.developmentRevision||revision!==l.kbo.ratingRevision||photoRevision!==l.kbo.photoRevision||pitchRevision!==l.kbo.pitchRevision||foreignRevision!==l.kbo.office?.foreignRevision;}
 const c=control||{league:'MLB',teamId:l.userTeam};l.universe={version:1,control:c,joinedSeason:l.season,joinedDay:l.day,legacyKboKey};
 const k=existingKbo||createKboLeague((l.seed^0x4275fbc)>>>0,c.league==='KBO'?c.teamId:0,c.league==='KBO'&&!!l.options?.unlimitedBudget);
 k.season=l.season;k.calendarStart=30;k.humanManaged=c.league==='KBO';k.unlimited=k.humanManaged&&!!l.options?.unlimitedBudget;
 if(existingKbo)upgradeKboLeague(k);
 else if(k.futures)k.futures.year=l.season;
 if(c.league==='KBO')k.userTeam=c.teamId;
 l.kbo=k;
 // Shared simulation dates start on March 30 in both leagues. Keep existing
 // fixture indices and past results; append rest days only if needed.
 if(l.market?.phase==='regular'&&l.schedule.length<k.schedule.length)while(l.schedule.length<k.schedule.length)l.schedule.push([]);
 if(l.market?.phase==='regular')syncKboDay(l);
 else{if(k.phase==='season')advanceKbo(k,k.schedule.length-k.day);if(k.phase==='playoffs'&&!existingKbo){if(l.market?.phase==='playoffs')startKboPlayoffs(k,l.market.playoffDay);else completeKboPlayoffs(k);}}
 refreshKboMLBMarket(l);return true;
}
export function* syncKboDaySteps(l,interactive=false){
 const k=l.kbo;if(!k||k.season!==l.season)return false;
 const target=Math.min(k.schedule.length,l.day);
 if(k.phase==='season'&&k.day<target)yield* advanceKboSteps(k,target-k.day,interactive);
 return true;
}
export function syncKboDay(l){return syncKboDaySteps(l).next().value;}
export function finishKboYear(l){
 if(!l.kbo)return;const k=l.kbo;
 if(k.phase==='season')advanceKbo(k,k.schedule.length-k.day);
 if(k.phase==='playoffs')completeKboPlayoffs(k);
 refreshKboMLBMarket(l);
}
export function rollKboYear(l){
 if(!l.kbo)return;finishKboYear(l);refreshKboMLBMarket(l);nextKboSeason(l.kbo);settleKboMLBSignings(l);
}
export function onNewUniverseYear(l){
 if(!l.kbo)return;if(l.schedule.length<l.kbo.schedule.length)while(l.schedule.length<l.kbo.schedule.length)l.schedule.push([]);
 refreshKboMLBMarket(l);
}
// A KBO MLB candidate now points to a specific free agent in this career.
// Existing real-world KBO contracts keep their roster slots. Fictional Asian
// scouting and independent-league players remain separate.
export function refreshKboMLBMarket(l){
 if(!l.kbo||!l.market)return;
 const k=l.kbo,fa=l.market.freeAgents,existing=new Map(k.freeAgents.filter(p=>p.mlbSourceId!=null).map(p=>[p.mlbSourceId,p]));
 const resident=new Set(k.teams.flatMap(t=>[...t.roster,...t.reserve]).flatMap(p=>[norm(p.englishName),norm(p.name)].filter(Boolean)));
 k.freeAgents=k.freeAgents.filter(p=>p.universeTransfer||(p.mlbSourceId==null&&!(p.originLeague==='MLB'&&p.realName)));
 const choices=fa.filter(p=>p.age>=21&&p.age<=37&&p.ovr>=55&&p.ovr<=87&&!resident.has(norm(p.name))&&(p.demand?.salary??p.contract?.salary??780000)<=2500000).sort((a,b)=>b.ovr-a.ovr||a.id-b.id).slice(0,65);
 for(const p of choices){
  const ask=Math.max(450,Math.min(1400,Math.round((p.demand?.salary||p.contract?.salary||780000)*.0014))),prior=existing.get(p.id);
  const q=prior||{id:k.nextId++,name:p.name,pos:p.pos,positions:p.positions||[],age:p.age,ageEstimated:p.ageKnown===false,ovr:p.ovr,potential:p.potential,quota:'foreign',hand:p.hand,skills:{...p.skills},repertoire:[...(p.repertoire||[])],stats:emptyStats(),career:emptyStats(),fatigue:0,salary:ask,years:1,service:0,realName:!!p.mlbId||!!p.realReserve,mlbSourceId:p.id,mlbId:p.mlbId||null,originLeague:'MLB',photo:headshot(p.mlbId)||mlbHeadshot(p.mlbId)||null,photoFallback:headshotFallback(p.mlbId)||null};
  q.salary=ask;q.age=p.age;q.birth=p.birthDate||p.birth;q.ageEstimated=p.ageKnown===false;q.ovr=p.ovr;q.potential=Math.max(p.ovr,p.potential||p.ovr);q.skills={...p.skills};q.repertoire=[...(p.repertoire||[])];q.pitchArsenal=p.pitchArsenal?structuredClone(p.pitchArsenal):undefined;q.pitchSource=p.pitchSource?structuredClone(p.pitchSource):undefined;if(!q.pitchArsenal?.length)applyKboPitchProfile(q);k.freeAgents.push(q);
 }
}
export function settleKboMLBSignings(l){
 if(!l.kbo||!l.market)return;
 for(const t of l.kbo.teams)for(const p of [...t.roster,...t.reserve])if(p.mlbSourceId!=null&&!p.universeTransfer){
  const src=l.market.freeAgents.find(x=>x.id===p.mlbSourceId);
  if(!src)continue;
  l.market.freeAgents=l.market.freeAgents.filter(x=>x.id!==src.id);
  for(const o of l.market.offers||[])if(o.kind==='fa'&&o.playerId===src.id&&o.status==='pending'){o.status='rejected';o.reason='KBO 계약 체결';}
  p.universeTransfer={from:'MLB',id:src.id,year:l.season};p.mlbCareer=Array.isArray(src.career)?src.career:[];p.stats=emptyStats();
  l.market.log.unshift({season:l.season,phase:l.market.phase,day:l.day,type:'INTERNATIONAL',detail:src.name+' → KBO '+t.abbr});
 }
 l.market.log=l.market.log.slice(0,250);
}
export function signUniverseKbo(l,id,offer={}){
 refreshKboMLBMarket(l);const k=l.kbo,p=k.freeAgents.find(x=>x.id===id);if(!p)throw Error('이미 다른 구단과 계약했거나 영입할 수 없는 선수입니다.');
 const signed=signKbo(k,id,k.userTeam,offer);settleKboMLBSignings(l);return signed;
}
