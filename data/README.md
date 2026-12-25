# MLB roster snapshot
The current game uses a projected 26-player roster for each MLB club, as of December 23, 2026, verified against the official MLB Stats API dated 40-man rosters and the MLB.com offseason transaction tracker. It includes 780 unique players, with 66 existing players changing clubs since the previous snapshot and 128 players newly selected for the projected 26-man lists. The dated source memberships, 16 headline acquisitions and detailed comparison against the September roster are checked by `offseason-smoke.mjs`; the comparison is recorded in `offseason-audit.json`.

The projected 26-player roster is not an official 2027 Opening Day active roster. Confirmed major-league acquisitions are prioritized, unsigned free agents are not assigned to former teams, and the current 40-man pools were sufficient for all 30 teams. Free agency and the remaining 40-man/minor-league pool are not yet playable. Existing franchises preserve their own rosters and transactions.

Regenerate via the verified offseason workflow and `dev/build-offseason-roster.mjs` (Node 20+, external network access required); refresh the historical, matchup and pitch input builders against the result, retaining older verified records. The bundled gzip snapshot is versioned, date-validated and cached for offline use. If it cannot be loaded, the user can retry or explicitly choose the fictional roster; outdated data is not silently substituted.

2026 season statistics, player IDs and 2024–25 historical inputs are used only for independently calibrated BD27 abilities. Actual historical records are not displayed or seeded into the simulated season. Pitch types, measured average speeds and usage use the latest available Statcast season; unavailable measurements have labelled estimates. Photos use the previously cross-checked ESPN athlete IDs or MLB's public player image URL fallback. Review relevant data, photo and brand usage rights before public distribution.

Source: https://www.mlb.com/news/mlb-2026-2027-free-agents-trades-offseason-transaction-tracker

## Franchise transactions (0.6.0)

`contracts-data.mjs` contains independently parsed public contract facts from the
MLB Data Warehouse Contract Tracker and Free Agent Tracker research snapshot,
2026-12-22:
- https://contracttracker.mlbdatawarehouse.com/
- https://fatracker.mlbdatawarehouse.com/

Coverage in the shipped career: 780 of 780 existing MLB roster player IDs,
411 additional non-duplicated 40-man players and 210 non-duplicated unsigned
free agents. Earliest option-dependent FA class and full guaranteed expiry
are distinct. Missing/estimated salary and projected service-time FA dates
are marked; additional player ratings are gameplay estimates, not official
ratings. The 40-man and FA additions without verified MLB IDs have internal
IDs and no borrowed player portrait.

Rules reference: https://www.mlb.com/glossary/transactions . The game uses the
2022–26 CBA as the baseline for simulated 2027 onward. This includes active
and 40-man limits, service time, Super Two, arbitration, player/club options,
FA, QO, waiver/DFA, competitive balance picks, international signing money,
Rule 4 and Rule 5 drafts, postseason and subsequent years. Salary schedules
after the snapshot, team budgets, draft classes/lottery and revenue-sharing
classifications, AI negotiation, transaction timing, option decisions, and
compensatory pick order are game models, not official forecasts. Full minor
league farm data, exact no-trade lists, three-club deals, PTBNL, salary
retention agreements, all waiver/IL exceptions, official draft bonus-slot
tables and the international amateur signing process are not modeled in full.

`node transactions-smoke.mjs` checks contract identity, assets, roster limits,
FA negotiation, postseason/season advance, draft, three seasons, save
round-trip and compression. Existing JSON saves are automatically migrated.

## Farm system (0.7.0)

The 2026 active affiliate roster snapshot was retrieved on 2026-12-24 from
MLB Stats API `/api/v1/teams?sportIds=11,12,13,14,16&season=2026` and
`/api/v1/teams/{id}/roster?rosterType=active&season=2026&hydrate=person`.
It contains all 201 affiliates (30 each at AAA, AA, High-A and Single-A;
81 Rookie clubs) and 6,536 distinct MLB player IDs. 5,511 player records
include 2026 level-appropriate hitting/pitching inputs via the Stats API
season stats endpoint. Scouting ratings and undocumented pitch types/speeds
are independent game estimates, not actual measured data or another game's
ratings. No actual historical stats are seeded into the simulation.
The snapshot represents 2026 season roster membership, not a confirmed
2027 Opening Day roster.

The farm engine simulates separate minor-league games, standings, season stats
and assignments; the real affiliate names and leagues are used, with a
generated regular-season schedule and simplified simulation. Minor stats
remain separate from MLB stats and are archived on season rollover.
Existing MLB careers migrate once without resetting MLB results.
The save codec stores deltas against the versioned affiliate snapshot.
Portraits are prepared using official public MLB CDN URLs in bounded
parallel batches, using browser Cache Storage. A continue option keeps
preloading in the background on slow connections. Missing images have
fallbacks. `reserve-photo-ids.json` matches publicly listed 2024–26 MLB
player IDs to unambiguous existing 40-man/FA names.

## Player portraits (v0.7.4)

The original 780-player MLB photo bundle is supplemented by
`player-portraits-v2.json` and immutable, content-hashed WebP batches.
Additional ESPN identifiers are matched by normalized name and date of birth.
MLB and MiLB use distinct official player image paths; repeated generic
payloads and duplicate images are not included. The manifest records actual
coverage and confirmed unavailable IDs separately from unattempted players.
All bundled photos are loaded in priority order: active MLB, reserve/FA, and
minor leagues. Unbundled farm portraits are requested only when visible and
cached for subsequent visits. See `dev/build-player-portrait-expansion.py`
for the reproducible collector and `photo-cache-smoke.mjs` for integrity and
coverage checks. Public availability does not establish redistribution rights;
review the original photo sources before public distribution.

## KBO global calibration and visual update (v0.9.4)

- Player identities and 2024–26 records: individual official KBO player pages (e.g. https://www.koreabaseball.com/Record/Player/HitterDetail/Total.aspx?playerId=68743). Defensive appearances 2026: https://www.koreabaseball.com/Record/Player/Defense/Basic.aspx ; historical 2023–25 defensive tables: https://github.com/vicddory/kbo_dashboard (KBO public statistics archive).
- `kbo-verified-data.mjs` stores factual rows for 509 matched identities and high-resolution image links. Current roster: 521 players; 506 image paths, 128 higher-quality player portraits, and 417 measured performance ratings after minimum playing-time cutoffs. Several unmatched registration groups are deliberately left as IF/OF.
- Photo sources: KIA Tigers (https://tigers.co.kr/), NC Dinos (https://www.ncdinos.com/), Samsung Lions (https://www.samsunglions.com/roster/roster_2_list.asp), KBO official league profile thumbnails and MLB portraits. Links point to the original images; no new photographs are bundled. External sources can change or be unavailable; the official KBO image and initials are fallbacks.
- The ten club marks are vector files from FootyLogos (individual source URLs in `KBO_VECTOR_SOURCE` in kbo-official.mjs). Original club/league trademark rights remain with their owners; public availability is not permission for commercial redistribution, and source terms and rights should be reviewed before public distribution.
- The conversion of KBO outcomes to MLB-equivalent attributes is an independent heuristic, not an empirical or official league equivalency; sparse records use conservative estimates. Actual historical results are not added into the simulated season.


## KBO transparent portraits (v0.10.1)

The source registry in `kbo-cutouts.mjs` contains links, not copies of images. The 513 Naver Sports KBO-ID PNG links were fetched and checked for transparent pixels and distinct image hashes on 2026-12-25. Larger verified club PNG links (43 KIA and 49 SSG) are chosen first on player detail screens; standard thumbnails remain preferred in lists. MLB player IDs/transparent silo PNGs are used for 6 additional roster players. KBO registration IDs and official club roster names identify players; the extra four alias IDs affect photo lookup only. The six MLB placeholder responses are not used as real portraits. Images remain the property of their respective publishers/rights holders; permission for further redistribution has not been established. Source links: https://sports-phinf.pstatic.net/player/kbo/default/ ; https://tigers.co.kr/ ; https://app.ssglanders.com/club/players?type=2 ; https://img.mlbstatic.com/ .

Coverage for the initial 521-player domestic-team roster: 92 club HD + 415 Naver + 6 MLB silo = 513 verified. Outside this set, generated players, unverified portraits, and other league FA imports keep their ordinary fallback behavior.
