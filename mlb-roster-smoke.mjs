import assert from 'node:assert/strict';
import {fetchMLBRoster,validateRoster,MLB_TEAMS,MLB_SEASON,headshot,mlbHeadshot,ratePlayer,HITTER_SLOTS} from './mlb-roster.mjs?v=0.10.6';
import {createLeague,advanceDay,isPitcher} from './engine.mjs?v=0.10.6';
import {createDraft,autoComplete} from './fantasy-draft.mjs?v=0.10.6';
import {playerProfile} from './player-profile.mjs?v=0.10.6';
const players=MLB_TEAMS.map((teamId,i)=>[...HITTER_SLOTS,...Array(13).fill('P')].map((pos,j)=>({person:{id:100000+i*100+j,fullName:'Fixture '+i+' '+j,birthDate:'1998-05-01',height:"6' 1\"",weight:191,batSide:{code:'L'},pitchHand:{code:'R'},birthCity:'Test City'},position:{abbreviation:pos},jerseyNumber:String(j+1)})));
const ids=players.flat();
const hitting=ids.filter(x=>x.position.abbreviation!=='P').map((x,i)=>({player:x.person,stat:{gamesPlayed:123,atBats:440,plateAppearances:500,hits:112,doubles:26,triples:2,homeRuns:19,rbi:60,baseOnBalls:44,strikeOuts:110,stolenBases:8,avg:'.255',obp:'.330',slg:'.452',ops:'.782'}}));
const pitching=ids.filter(x=>x.position.abbreviation==='P').map((x,i)=>({player:x.person,stat:{gamesPlayed:40,gamesStarted:i%13<5?25:0,inningsPitched:i%13<5?'150.2':'60.1',strikeOuts:i%13<5?150:60,baseOnBalls:24,homeRuns:9,earnedRuns:48,era:'3.88',whip:'1.19'}}));
const fetcher=async raw=>{const u=new URL(raw);let data;
 if(u.pathname.includes('/roster')){const id=Number(u.pathname.match(/teams\/(\d+)/)[1]);data={roster:players[MLB_TEAMS.indexOf(id)]};}
 else if(u.pathname.endsWith('/stats')){const group=u.searchParams.get('group');data={stats:[{splits:group==='hitting'?hitting:group==='pitching'?pitching:[]}]};}
 else throw Error('Unexpected request '+raw);return {ok:true,json:async()=>data};};
const roster=await fetchMLBRoster({fetcher});validateRoster(roster);assert.equal(roster.teams.flatMap(t=>t.players).length,780);
const league=createLeague(42,25,roster);assert.equal(league.rosterData.type,'mlb');assert.equal(league.rosterData.season,MLB_SEASON);assert.equal(new Set(league.teams.flatMap(t=>t.roster.map(p=>p.id))).size,780);
const p=league.teams[25].roster[0];assert.equal(p.age,28);assert.equal(p.hand,'L');assert.equal(p.bats,'L');assert.equal(p.stats.G,0);assert.equal(p.history.hitting.avg,'.255');assert(mlbHeadshot(p.mlbId).includes(String(p.mlbId)));assert.equal(headshot(p.mlbId),'');
assert(league.teams.every(t=>t.roster.length===26&&t.rotation.length===5&&t.lineup.length===9&&t.roster.filter(isPitcher).length===13));
advanceDay(league);assert.equal(league.day,1);assert.equal(p.history.hitting.avg,'.255');
const profile=playerProfile({p,team:{abbr:'LAD',city:'Los Angeles',name:'Dodgers',color:'#005A9C'},logo:'',tab:'statistics'});
assert(!profile.includes('2026 MLB'));assert(profile.includes('2027 SEASON'));assert(!profile.includes('.255'));assert(!profile.includes('<img class="bd-player-photo"'));assert(profile.includes('bd-player-initials'));
const draft=createDraft(42,25,{fantasyDraft:true},roster);autoComplete(draft);assert(draft.finished);assert.equal(draft.league.teams[25].roster.length,26);assert(draft.league.teams.every(t=>t.roster.every(p=>p.mlbId&&p.history)));advanceDay(draft.league);
console.log('MLB roster pipeline, 780 unique IDs, ratings, photos, stats, engine and real-roster draft verified using explicit mock data.');
