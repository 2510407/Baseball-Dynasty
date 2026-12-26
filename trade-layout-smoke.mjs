import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLeague} from './engine.mjs?v=0.10.6';
import {upgradeTransactions,allPlayers} from './transactions.mjs?v=0.10.6';
import {ensureUniverse} from './universe.mjs?v=0.10.6';
import {marketView,marketAction,newMarketState,setMarketField,changeTradeOpponent} from './market-ui.mjs?v=0.10.6.1';
import {kboMarketView,kboMarketAction,setKboMarketField} from './kbo-market-ui.mjs?v=0.10.6.1';
import {kboTradeRights} from './kbo-franchise.mjs?v=0.10.6';
const root=createLeague(271,0);upgradeTransactions(root);ensureUniverse(root,{control:{league:'KBO',teamId:7}});
const occurrences=(html,part)=>html.split(part).length-1;
for(const league of ['MLB','KBO']){
 const kbo=league==='KBO',l=kbo?root.kbo:root,s=newMarketState(),view=()=>kbo?kboMarketView(root,s,()=> ''):marketView(root,s,x=>x.name),action=(...args)=>kbo?kboMarketAction(root,s,...args):marketAction(root,s,...args);
 let h=view();assert.equal(occurrences(h,'mk-trade-compact'),2);
 assert.equal(occurrences(h,'class="mk-trade-slots"'),0);assert(!h.includes('class="mk-trade-extra-panel"'));assert(!h.includes('선수 추가'));
 assert(occurrences(h,'class="mk-trade-row ')>40);assert.equal(occurrences(h,'class="mk-trade-head"'),0);
 const t=l.teams[l.userTeam],p=kbo?t.roster.find(p=>p.quota==='domestic'):allPlayers(t)[0];assert(p);
 action('asset','give',String(p.id));h=view();assert.equal(s.trade.give.players[0],p.id);assert.equal(occurrences(h,'class="mk-trade-slots"'),2);assert.equal(occurrences(h,'class="mk-trade-slot filled"'),1);assert(h.includes('선택한 선수 없음'));
 action('trade-extra','give');h=view();assert.equal(occurrences(h,'class="mk-trade-extra-panel"'),1);assert(h.includes('id="mk-extra-give"'));assert(h.includes('data-market-field="giveCash"'));
 (kbo?setKboMarketField:setMarketField)(s,'giveCash','1.25');
 if(kbo){const pick=kboTradeRights(l).find(p=>p.owner===l.userTeam&&!p.used);assert(pick);action('pick','give',pick.id);assert.equal(s.trade.give.picks.length,1);assert(view().includes('지명권 1개'));}
 assert.equal(s.tradeExtra,'give');action('trade-extra','get');h=view();assert(h.includes('id="mk-extra-get"'));assert(!h.includes('id="mk-extra-give"'));
 assert.equal(s.trade.give.cash,kbo?125:1250000);
 action('trade-extra','get');assert(!view().includes('class="mk-trade-extra-panel"'));assert.equal(s.trade.give.players.length,1);
 action('asset','give',String(p.id));assert.equal(s.trade.give.players.length,0);assert(!view().includes('class="mk-trade-slots"'));
 action('trade-extra','get');const other=l.teams.find(t=>t.id!==l.userTeam&&t.id!==s.trade.other);changeTradeOpponent(l,s,other.id);assert.equal(s.tradeExtra,null);
 action('clear-trade');assert.equal(s.trade.give.cash,0);assert.equal(s.trade.give.picks.length,0);
}
const css=readFileSync(new URL('./market.css',import.meta.url),'utf8');
assert.match(css,/\.mk-trade-extra-panel\{position:absolute/);
assert.match(css,/\.mk-trade-compact \.mk-trade-slots\{height:auto;[^}]*flex-direction:row/);
assert.match(css,/\.mk-kbo-market \.mk-trade-roster \.mk-pos-tabs\{grid-template-columns:repeat\(14/);
assert.match(css,/\.mk-trade-roster \.mk-scroll\{min-height:0;flex:1 1 0;overflow-y:auto/);
console.log('Trade layout: both league rosters, collapsed extra assets, player selection/removal, cash, KBO picks, opponent switching, reset and layout invariants OK');
