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
