# Baseball Dynasty 27 (BD27)

야구 감독·단장 시뮬레이션. 독자적인 경기 엔진과 실제 MLB 로스터를 기반으로 프랜차이즈를 운영하는 브라우저 게임.

## v0.11.4 — Human-controlled lineups and pitching staffs

- Human clubs keep the manual batting order, defensive positions, rotation slots and bullpen roles through trades, signings, season rollover and normal simulation. Only a departed or unavailable player's assignment is filled; existing active players are not displaced on rating changes. The manually requested KBO auto-sort remains available.
- MLB injured players are still replaced if unavailable, but completed IL recovery requires the human manager to activate the player. CPU clubs retain automated roster management and normal in-game substitutions are unchanged.
- Tests: `node manual-club-smoke.mjs` (MLB/KBO slot preservation, injury recovery, trade and rollover), plus existing life, quick-manage, management, market and multiseason transaction tests.

## v0.11.3 — Smooth runner arrivals

- A runner reaching a safe base is a single persistent animated card instead of a fading duplicate and a delayed replacement. Successful background saves update the status without rebuilding the field.
- Center fielder sits on the outfield grass, with the second-base runner moved closer to the bag to maintain spacing. Motion and game results remain unchanged.

## v0.11.2 — Animated Quick Manage cards

- Live runner cards follow the actual base-by-base paths of hits, walks, steals and scoring plays, with out and home-run transitions. The engine records presentation-only movement traces; scoring and simulation randomness are unchanged.
- Original team-accented player cards include existing portraits, rating tiers, position, relevant game statistics and pitcher workload. Field runners retain compact cards in mobile landscape.
- Auto-play waits for the current movement to finish; bulk inning/game completion remains immediate. Reduced-motion preferences are respected, and the save command protocol is unchanged.
- Tests: `node quick-motion-smoke.mjs`, `node quick-manage-field-smoke.mjs`, `node quick-manage-app-smoke.mjs`, `node quick-manage-smoke.mjs`.

## v0.11.1 — KBO player development and generational turnover

- Preserve existing shared-scale OVR, skills, contracts and statistics when migrating saves. Young domestic players receive individualized potential estimates using their current grade, age, draft pedigree and stable scouting variance.
- Annual rookie generation has four potential bands: ordinary 55–65 (60%), promising 66–76 (30%), elite 77–86 (9%), generational 87–95 (1%). Rare ceiling grades are not guaranteed career peaks.
- Annual changes use age, headroom to potential, first-team and Futures playing time, sample-adjusted performance relative to each competition, and stochastic development. Veterans decline naturally; strong young performers may revise their potential upward, while stalled prospects can lose potential. Velocity and stamina remain independent of OVR changes.
- Offseason organization trimming weighs age and potential, reserves capacity for incoming draft picks, and keeps required pitching/catching depth. Player profiles display up to 12 seasons of OVR/POT changes and first-team/Futures playing time.
- All rates and prospect grading are fictional game-balance assumptions, not real-world predictions. Growth is evaluated at offseason rollover, not every game.
- Test: `node kbo-development-smoke.mjs 30 2027`; an optional third argument changes the simulation seed.

## v0.11.0.1 — Field-first Quick Manage UI

- Replaced the permanently split panels with a full-width original stadium view, compact line score, outs, live defender positions, batter/pitcher/on-deck portraits and occupied bases. Existing player photo sources and fallback handling are reused in both leagues.
- Only recent plays and core match controls remain visible. The full log, both lineups, manual tactics, substitutions and inning/game completion open as temporary panels. Opening a panel pauses auto-play; closing it returns to the live field. Game simulation, commands and saves are unchanged.
- Responsive landscape UI uses a compact score header and toolbar; the existing fullscreen control remains accessible. The generated stadium background is a neutral venue shared by MLB and KBO, not an exact recreation of a real ballpark.
- Tests: `node quick-manage-field-smoke.mjs`, `node quick-manage-app-smoke.mjs`.

## v0.11.0 — Quick Manage

- Next-game preview offers two modes: Quick Manage (live plate appearances) and full simulation (skip). Both use the same deterministic pitch/game engine and write the same season/postseason records.
- Quick Manage includes live line score, outs, base runners, batting order, matchup, pitch count and event log; advance one plate appearance, auto-play/pause, finish the inning or finish the game. Manual pitching changes, position-compatible pinch hitters/runners, second-base steal, sacrifice bunt and intentional walk are available in valid situations. Manual actions override the manager's automatic decisions; auto-play retains the existing CPU logic.
- MLB and KBO both support regular-season and postseason games. In-progress saves retain the original shared day and replay validated manager commands; both leagues advance exactly once after game completion.
- Tests: `node quick-manage-smoke.mjs` and `node quick-manage-app-smoke.mjs` cover both leagues, skip equivalence, substitutions, playoff series, saved game replay, auto-pause and game-center navigation.

## v0.10.6.1 — Trade desk layout hotfix

- Both KBO and MLB trade desks prioritize the scrollable roster. Empty three-slot placeholders no longer use vertical space; selected players share a compact horizontally scrollable strip.
- Cash, international signing money (MLB), and eligible draft rights are edited in a collapsible overlay without compressing either roster. The selected assets and cash amounts remain summarized when closed. All 14 KBO position filters fit on one line, and the table headers stay visible.
- Trade evaluation, pick selection and cash entry use the existing transaction rules and offers; no save format or roster changes.

## v0.10.6 — Unified KBO front office

- KBO FA, trades, contracts, offers, release, draft and transaction screens use the shared MLB presentation components. Domestic FA compensation remains KBO-specific. Contract offers resolve in 2–7 simulated days, trades in 1–4; pending offers can be withdrawn and CPU trade proposals accepted or rejected. MLB free-agent signings are reconciled with the single world market.
- Foreign/Asian quota contracts track salary, signing bonus, incentives and transfer fee in a separate annual ledger: $1M foreign newcomer cap; $4M soft team cap plus $100K per renewal year; consecutive 50/100/150% excess penalties and second-round pick demotion after repeat violations. Asian quota: $200K new / $100K per renewal year, monthly and replacement limits. No forced user foreign renewals. Fixed game exchange rate and full-option reserve are simulation assumptions; opening contract breakouts and missing historical renewal years are estimated.
- Multi-player, cash and rookie-pick trades validate roster, budget, ownership, value and dates. KBO uses September's 11-round draft with previous final standings and transferred rights; prospects join at rollover. KBO second draft is not MLB Rule 5 and is not implemented by this update.
- Tests: `node kbo-market-smoke.mjs`, `node kbo-market-app-smoke.mjs`, `node kbo-smoke.mjs`, `node negotiation-smoke.mjs`, `node universe-smoke.mjs`, `node postseason-app-smoke.mjs`.

## v0.10.5 — League-aware manager recruitment

- 감독 시장은 실제 공석, 감독 명성, 완료한 리그별 시즌, 최근 포스트시즌 성과, 구단 전력/직전 승률을 함께 고려합니다. KBO 기본 명성 기준은 리빌딩 22 / 중위권 40 / 우승 경쟁 60, MLB는 38 / 55 / 75입니다. 우승 경쟁 구단은 별도의 리그 경력 및 최근 성과가 필요합니다.
- MLB 경력이 없는 KBO 감독은 KBO 완료 시즌 5회 이상, 명성 80 이상, 한국시리즈 2회 우승 또는 1회 우승과 감독상 2회, 최근 3시즌 중 2회 포스트시즌 진출을 **모두** 충족해야 합니다. 해당 자격을 갖춰도 실제 공석인 MLB 리빌딩 구단에서 최대 한 건만 제안합니다.
- 구직 반복으로 기준을 낮추거나 제안을 누적할 수 없습니다. 무소속 진행 기능이 없는 동안에는 전 소속 리그의 비우승권 구단에서 1년 복귀 계약을 제안하는 안전장치를 유지합니다. 확정한 다음 시즌 계약을 이용한 동일 오프시즌 재영입 우회는 금지합니다.
- 명성 변화는 성적/목표 달성 중심으로 평가하며, KBO 성과 가중치와 MLB 우승·감독상 보너스를 차등 적용합니다. 감독 시장에 자격 진행 상태와 제안 구단 유형을 표시합니다.
- 기존 저장은 최초 로드 시 미체결 영입 제안을 새 기준으로 다시 발행합니다. 이미 수락한 계약, 재계약 제안, 명성 및 과거 기록은 보존합니다. 제시된 채용 기준은 현실의 공식 규칙이 아니라 리그 수준 차이를 반영한 게임 밸런싱 기준입니다.
- 검증: `node manager-market-smoke.mjs` (7위/명성 31, 5시즌 자격 조건, 구단 등급, 반복 검색 및 저장 이행), `node manager-career-smoke.mjs` (40구단 시즌, 양 리그 감독 이동 및 시즌 넘김).

## v0.10.4.1 — KBO front-office contrast hotfix

- Shared KBO panels and tables now use dark navy text on light surfaces, with separate readable text colors for ratings, secondary labels, hover/selection, disabled controls and negotiation dialogs. Dark navigation and player cards retain light text.
- Front-office and development lists scroll within the available viewport, so lower contents remain reachable in landscape mode. Gameplay and save formats are unchanged.

## v0.10.4 — KBO evidence-based player ratings & age correction

- KBO 공식 선수 ID·생년월일을 대조하여 2027 개막 로스터 521명 전원의 생년월일 확인. MLB와 동일한 3월 30일 만 나이를 사용합니다.
- 공식 1군 통산 연도별 기록이 누락됐던 73명 보완, 276명 퓨처스 이력 대조. 표본이 적을수록 1군 경험, 퓨처스 성적, 확인된 드래프트 순번을 포함한 사전 등급과 혼합합니다. 1군 유경험 실명 타자/투수의 개막 평가 하한은 각각 48/49이며, 퓨처스 이력만 확인된 선수에게는 별도 하위 레벨 스카우팅 기준을 적용합니다. 정규 프로스펙트 육성은 유지합니다.
- 오재원 20세 OVR 52/POT 74, 한지윤 20세 50/67, 유민 24세 51/60, 강건우 19세 49/70. KBO 1군 평균 타자 약 57, 투수 약 58, 벤치 타자 약 53. MLB/AA와 공유하는 등급 척도를 유지합니다.
- 저장 데이터는 한 번만 갱신하며 진행 기록, 선수 배치, 계약, 구속·구종을 보존합니다. 이미 진행된 여러 시즌의 선수 성장은 이전 등급 기준으로 근사 보정합니다. KBO 출신 MLB 이적 선수에게도 같은 이행 처리를 적용합니다.
- 신규 스카우팅 등급 및 잠재력은 공식 측정치가 아닌 게임용 추정입니다. `node kbo-rating-evidence-smoke.mjs` 및 `node kbo-095-smoke.mjs 3`로 검증.

## v0.10.3 — Interactive Postseason

- MLB: 리그별 6팀, 상위 2팀 부전승, 와일드카드 3전 2선승, 디비전시리즈 5전 3선승, 챔피언십·월드시리즈 7전 4선승.
- KBO: 4·5위 와일드카드(4위 1승 우위 및 무승부 진출), 준플레이오프·플레이오프 5전 3선승, 한국시리즈 7전 4선승.
- 공유 프랜차이즈에서 두 리그를 날짜 단위로 진행합니다. 홈/원정, 이동 휴식일, 시리즈 승수, 경기별 박스스코어, 자동 저장·재개를 지원합니다. 정규시즌 기록은 변경하지 않습니다.
- 시리즈가 모두 종료되면 감독 평가와 오프시즌을 진행합니다. 이미 끝난 기존 시즌은 소급 재진행하지 않습니다.

## v0.10.2 — KBO Pitch Tracking

- 2023~2026 정규시즌 투구 기록(882,837구)을 선수 등록 ID·구종별로 집계하여 실제 평균 구속을 km/h에서 mph로 환산합니다.
- KBO 개막 로스터 투수 264명 중 248명은 KBO 실측 집계, 1명은 기존 MLB Statcast 기록, 15명은 KBO 실측 분포 기반 추정치입니다. 측정 표본과 출처 연도를 선수 프로필에 표시합니다.
- 실제 구종 구사율을 경기 시뮬레이션에 반영하며, 구속을 OVR로 계산하지 않습니다. 기존 감독 커리어도 구속·구종만 갱신하고 다른 능력치·계약·진행 기록은 유지합니다.
- 데이터 출처 및 재현 방법: [data/README.md](data/README.md). 선수명 언어는 변경하지 않았습니다.

## v0.10.1 — KBO Transparent Portraits

- 2027 기준 KBO 10개 구단의 실명 로스터 521명 중 513명에게 실제 투명 배경 프로필 연결 (98.5%).
- KIA·SSG 구단 공개 원본 92명, MLB 투명 사진 6명, 네이버 스포츠 210×262 투명 PNG 415명. 대형 원본이 있으면 상세 화면에, 목록에는 작은 PNG 우선 사용.
- 기존 감독 커리어 세이브를 열면 사진만 갱신됩니다. 선수가 해외 이적하더라도 사진 정보를 유지합니다.
- 원본이나 동일인 사진을 확인하지 못한 8명은 기존 대체 표시 유지. 원본 CDN 링크만 사용하며 권리 및 외부 서버 상태에 따라 이미지가 변경될 수 있습니다.

## v0.10.0 — Manager Career

- 기존 프랜차이즈를 감독 커리어로 변경했습니다. 감독 이름, 국적, 나이, 스타일을 설정하고 MLB 30구단·KBO 10구단이 공유하는 세계에서 부임합니다.
- 감독 연봉/기간, 명성, 구단주 신뢰, 개막 시점 전력 기준 목표 승수, 성적·목표·육성·선수단 관리·재정 가중 평가, 계약 만료·재계약·경질·사임·감독 은퇴를 도입했습니다. 명성에 따라 감독 시장의 영입 제안이 달라집니다.
- 시즌 종료 후 감독 계약을 체결하면 같은 세이브에서 구단 또는 리그를 옮깁니다. 구단 로스터, 선수 계약, 시즌 기록, 다른 리그의 진행 사항은 보존합니다. 전임 구단은 CPU 관리로 돌아갑니다. 미취업 상태에서는 다음 시즌 개막 전 계약을 체결해야 합니다.
- CAREER 메뉴에 프로필, 감독 시장, 시즌 기록/연대표, 역대 감독 순위, 올해의 감독상, 명예의 전당을 추가했습니다. 기존 MLB 단장 기능과 KBO 관리 기능을 보존합니다. 기존 세이브는 처음 열 때 감독 프로필을 자동 생성하며 완료된 과거 시즌은 소급 평가하지 않습니다.
- 감독 계약/AI 이름/평가는 게임용 추정 모형입니다. 마이너리그 독립 감독직, 시즌 도중 경질, 무소속으로 전 시즌을 관전하는 기능은 아직 지원하지 않습니다.
- `node manager-career-smoke.mjs`로 실제 40구단 시즌, 감독 평가 및 시상, KBO→MLB 이동과 다음 시즌, 저장 이행, 경질/MLB→KBO 이동/은퇴 및 UI를 검증합니다.

## v0.9.5 — AA-scale KBO recalibration

- KBO 1군을 게임 내 실제 AA/AAA 산하 로스터 등급과 비교하여 재보정: AA 타자 평균 56.0, AAA 타자 60.4, KBO 타자 56.9/투수 58.7(시드 2027). KBO 선발 타자 평균 59.6, 벤치 51.9, 2군 타자 45.8. 50명의 벤치 타자 전원이 60 미만입니다. 김도영 74, 문현빈 64. 타격 세부 툴도 별도 보정합니다.
- 상위 선수의 잠재력은 연령과 성장 여유를 유지합니다. 신규 유망주 초기 등급·성장 속도 및 가상 해외 스카우팅을 낮춰 장기 능력치 인플레이션을 완화했습니다. 실제 MLB FA 영입 선수의 등급은 기존 MLB 값을 그대로 유지합니다.
- 기존 저장에는 등급 변경을 한 번만 적용하며 기록, 로스터, 계약을 보존합니다. 이미 MLB로 포스팅한 KBO 출신 선수도 동일 기준으로 갱신합니다.
- 30시즌 시뮬레이션에서 KBO 1군 타자 평균 54.3–56.9, 벤치 평균 50.2–55.3 범위를 확인했습니다. 정밀 실측 리그 등급 변환식이 아닌 게임 밸런싱 모형이며 향후 장기 시뮬레이션에 따라 추가 조정할 수 있습니다.
- `node kbo-095-smoke.mjs 30`로 AA 대비 선수층 분포, 세이브 이행, 경기·연도 진행을 검증합니다.

## v0.9.4 — Global ratings & KBO visual refresh

- 동일한 MLB 기준으로 KBO의 2024–26 성적을 최근 시즌 가중·표본 보정 후 환산합니다. 한 시드의 1군 평균은 MLB 77.1, KBO 65.1. 환산은 공개 실측 변환식이 아닌 게임 자체 스카우팅 모형입니다. 포스팅 시 OVR, POT, 세부 능력치를 유지합니다.
- 실제 KBO 수비 출장 이력(2023–26)으로 주포지션과 부포지션을 재검토했습니다. 세부 위치를 확인하지 못한 일부는 IF/OF로 표시하며 임의로 1B/2B 등을 부여하지 않습니다. 정은원은 2B입니다.
- 새 KBO 선수 521명 중 506명 사진 경로 연결, 그중 128명 고해상도 사진 표시(기존 MLB 원본 포함). KIA·NC·삼성 구단 이미지 및 기존 KBO CDN 대체 경로. 네트워크/원본 해상도 한계가 있습니다.
- 10구단 SVG 엠블럼과 5×2 구단 선택 화면. 이미지 비율을 유지하며 구단명 뒤 잘림 제거. SVG 출처·사진 사용권 안내는 data/README.md 참고.
- 이전 저장의 기록, 선수 배치 및 계약을 보존하고 한 번만 새로운 기준으로 조정합니다. 진행된 저장은 이전 성장 상태를 고려하므로 새 커리어 OVR과 정확히 같지 않을 수 있습니다.
- 검증: `node kbo-094-smoke.mjs`, `node universe-smoke.mjs`, `node launcher-smoke.mjs`, `node roster-ui-smoke.mjs`, `node kbo-092-smoke.mjs 1`.

## v0.9.3 — Unified Franchise World

- 단일 프랜차이즈 진입, MLB 30개 / KBO 10개 구단 선택. 두 리그의 선수단·일정·경기 기록·포스트시즌·드래프트·시즌 넘김이 동일 세이브에서 진행됩니다. 직접 운영할 구단은 하나입니다.
- 공통 홈 / 로스터 / 라인업 / 로테이션 / 달력 / 리더보드 / 경기 센터 / 선수 프로필. 로스터와 순위, 리더보드에서 MLB/KBO를 전환합니다. KBO의 쿼터, 계약, 퓨처스, 포스팅은 리그 고유 패널을 사용합니다.
- KBO 등록 ID를 공식 선수 페이지와 대조하여 355명 추가 확인. 기존 등록 정보와 합쳐 새 KBO 선수단 521명 중 435명 사진 연결(MLB 공식 ID 3명 포함). 공식 CDN 연도별 대체 경로, 실패 시 이니셜을 표시합니다. 원격 이미지 실제 응답 여부는 브라우저/시점에 따라 달라집니다.
- MLB FA의 KBO 계약 시 MLB 자유계약 풀에서 제거. 실제 커리어 KBO 포스팅 후보는 원소속 구단에서 해외 진출 처리, MLB 로스터 계약/이적료와 연결됩니다. NPB는 간소화 시뮬레이션 및 가상 포스팅으로 유지합니다. 초기 현실 로스터 스냅샷의 중복과 해외 진출 이후 복귀/은퇴 추적, KBO 부상·코치 등은 후속 개선 대상입니다.
- 기존 MLB 세이브에 현재 시즌 KBO를 추가하고, 독립 KBO 저장은 새 통합 저장으로 변환하며 기존 저장은 복구용으로 보존합니다. 이전에 없었던 상대 리그의 과거 시즌 기록은 재구성하지 않습니다. KBO 날짜는 공통 개막일로 정렬됩니다.
- 검사: `node universe-smoke.mjs`, `node launcher-smoke.mjs`, `node roster-ui-smoke.mjs`, `node kbo-092-smoke.mjs 1`.

## v0.9.2 — KBO Futures / Free Agency / International Posting

- 2026 KBO 공식 기록실의 92명 프로필·성적·연봉 데이터, 확인된 선수 사진 URL 90개 및 10구단 엠블럼 연결. 실제 새 커리어에 남아 있는 선수만 연결되며 외부 이미지 실패 시 문자 대체 표시. [타자 기록](https://www.koreabaseball.com/Record/Player/HitterBasic/Basic1.aspx), [투수 기록](https://www.koreabaseball.com/Record/Player/PitcherBasic/Basic1.aspx).
- 2026-12-25 기준 확인된 국내 FA 15건, 비FA 장기계약 2건, 보상선수/사인 앤 트레이드 및 미계약 FA 7명, 외국인·아시아쿼터 계약 37명(공석 3명). 구자욱 SSG, 홍창기 KIA, 박동원 두산 등의 개막 선수단 반영. 총액/보장액은 별도로 기록하며 게임 연봉은 평균 금액을 사용합니다. 확인되지 않은 선수 계약·연봉·나이·포지션/능력치는 게임 추정입니다. 2027 전체 확정 등록 명단은 아닙니다.
- 퓨처스 북부/남부 12구단, 팀당 121경기(60/61 홈·원정), 1군 일정 진행과 병행. 실제 소속 2군 선수 경기기록, 통산 기록, 성장 영향 및 승률/순위. 상무·울산과 인원 부족 팀은 가상 보충 선수 사용(보유 선수로 간주하지 않음). 정확한 실제 편성표 대신 균형 일정 생성.
- 국내 FA A/B/C 등급, 서비스타임 8년(대졸 7년) / 재자격 4년 모델, 외부 영입 한도, A/B 현금 또는 자동 보호명단 기반 보상선수, C 현금 보상. 연봉/기간 제안, 재계약, 보상 비용과 이적 내역을 관리합니다. 별도 현금 예산에는 매년 가상 운영자금을 재배정합니다. 이전 서비스타임/연봉은 확인되지 않은 경우 추정, 군복무/등록 제외일 등은 단순화합니다.
- KBO → MLB/NPB 포스팅: 가상 제안, MLB 계약총액별 20%/17.5%/15% 이적료, NPB는 게임용 15% 협상 모델, 원소속 구단 현금과 해외 계약 기록, 계약 만료 시 국내 복귀 후보. MLB WORLD LEAGUES → POSTING에서 가상 KBO/NPB 선수 계약 및 40인 로스터 등록, 이적료 예산 차감.
- 이전 KBO 세이브는 기존 선수·연봉·계약·경기 기록을 유지하고 확인 가능한 프로필만 연결, 퓨처스는 현재 시점부터 집계. KBO/MLB 커리어는 독립적이며 NPB 팀 직접 운영과 실제 리그 간 통합 선수단/성적은 아직 미지원. 외국인 신규 계약 한도, FA 서비스 및 경제 모델은 게임용으로 단순화; 실제 구단별 총액 상한, 보호선수 수동 선택, 선수 협상 거절 등의 정밀 규정은 후속 단계.
- 테스트: `node kbo-092-smoke.mjs 30` (30시즌 검증); `node kbo-smoke.mjs` (기존 테스트).

## v0.9.1 — Playable KBO Franchise (historical)

- 프랜차이즈 메뉴에서 KBO를 선택하여 10개 구단 중 하나를 운영합니다. 기존 MLB 세이브와 별도 저장 슬롯을 사용합니다.
- 2026 시즌 출전 선수 목록을 바탕으로 529명의 실명 선수, 포지션 그룹, 일부 주요 선수의 생년 및 수기 능력치가 포함됩니다. 이는 **2027 확정 등록 명단이 아니며**, 세부 포지션, 대부분의 능력치/나이, 연봉 및 계약 기간은 게임용 추정치입니다.
- [KBO 선수 등록 현황](https://www.koreabaseball.com/Player/RegisterAll.aspx) 및 [2026 구단별 출전 선수](https://aikball.com/players/teams) 참고. [KBO 아시아쿼터 규정](https://www.koreabaseball.com/MediaNews/Notice/View.aspx?bdSe=11879) 반영: 일반 외국인 3명(투수/야수 각각 최대 2명), 별도 아시아쿼터 1명. 환율은 1 USD = 1,400 KRW 게임 가정입니다.
- 144경기(상대별 홈/원정 8경기씩), 휴식일, 11회 정규시즌 무승부, 자동주자 없음, 5팀 포스트시즌, 정규시즌 기록 분리.
- 1군 경기 명단 27명과 보유 선수 68명 제한, 라인업/투수진 교체, 1대1 국내 선수 트레이드, 방출, FA 및 외국인/아시아쿼터 영입, 원화 연봉 예산, 선수 프로필, 박스스코어, 시즌 순위/뉴스.
- 11라운드 가상 신인 지명, 시즌 전환, 나이/포텐셜 기반 성장·하락, 은퇴 및 통산 기록. 별도 압축 로컬 세이브 지원. 장기 진행을 위해 매년 가상 해외 스카우팅 후보를 생성하고 AI 구단도 영입합니다.
- 기존 게임의 MLB 예상 FA 데이터 일부를 KBO 외국인 후보로 사용합니다. MLB와 KBO 세이브 간 실시간 이적이나 계약 공유는 아직 지원하지 않습니다. 29인 등록/27인 경기 명단 중 현재는 27인 경기 명단만 직접 편집하며, 실제 FA 자격·보상선수·샐러리캡·계약 협상·퓨처스리그·선수 사진 등의 정밀 구현은 후속 개발 대상입니다.
- `node kbo-smoke.mjs`: 10시즌 연속 검증, 일정/무승부/포스트시즌/드래프트/등록 제한/세이브/화면 렌더링 확인.

## v0.9.0 — Dynasty / World Leagues

- AL/NL MVP, 사이영상, 신인왕, 불펜 투수상, 골드글러브, 올스타전 및 홈런 더비 기록.
- 은퇴, 통산 기록, 명예의 전당, 영구결번, 리그 뉴스 및 역사 화면. 게임에서 시뮬레이션한 기록만 반영합니다.
- 감독·타격/투수 코치·스카우트 계약, 선수별 훈련, 유망주 평가, 계약 만족도 및 사기, 트레이드 블록과 AI의 선제안.
- 장기 선수 성장 조정과 고평가 선수 비율 보정. 10시즌 추가 검증(시드 2510407)은 평균 OVR 76.6→76.8, 90+ 선수 45→115명으로 완료.
- KBO 10구단 144경기(홈/원정 72/72), NPB 12구단 143경기(홈 71 또는 72경기), 병행 일정·순위·간이 포스트시즌·우승 기록. 해외 리그는 아직 구단 전력 기반 시뮬레이션이며 선수별 로스터, 직접 구단 선택, 실제 교류전 및 이적은 후속 개발 대상입니다.
- 대용량 세이브 IndexedDB 저장, 기존 localStorage 슬롯 읽기와 안전한 마이그레이션, 연속 저장 실패 후 마지막 커밋 복원, 메뉴 효과음, 7개 메뉴의 4×2 가로 배치.
- 외부 라이브러리 빌드 없이 정적 사이트로 실행. 모바일은 가로 화면 사용을 권장합니다.

### 검증 명령

```sh
node test.mjs
for f in *smoke.mjs; do [ "$f" = dynasty-smoke.mjs ] || node "$f" || exit 1; done
node dynasty-smoke.mjs 10 2510407
```

`dynasty-smoke.mjs`에는 시즌 수와 랜덤 시드를 지정할 수 있습니다. 장기 검증은 실제 MLB와 MiLB 압축 스냅샷을 사용하며 26인/40인 로스터, 시상식, 해외 리그 일정, 시즌 전환, 선수 ID 중복, 저장 복원 및 OVR 밸런스를 검사합니다. 신규 리그 규칙 추가 시 기존 월드 상태를 보존합니다. 브라우저 실제 기기 검증과 계약·재정의 장기 실측 보정은 별도로 필요합니다.

## v0.8.0 — Player Life

- 시즌 중 성장, 포텐셜·나이·기록 기반 능력치 변동, 부상과 재활, AI 구단 운영.
- FA·트레이드·계약·웨이버·룰5 드래프트·40인 로스터, 다년 프랜차이즈, MLB 및 201개 산하 마이너리그 구단.

## 이전 개발 기록

## v0.1.4 — Icepark 테마

- 기존 커버 아트, 모바일 및 콘솔형 배치를 유지하고 차가운 회백색 반투명 패널과 남색 헤더/배경으로 변경
- 실제 선호 구단의 색상으로 활성 카드 강조. 프랜차이즈 구단과 선호 구단이 달라도 프로필 테마 유지
- 프랜차이즈 허브, 상세 선수단·기록 화면, 저장 다이얼로그에 일관된 색상 적용
- 테마 색상 및 선택 카드 상태 자동 검사 추가

## v0.1.3 — 2027 커버 아트 및 프랜차이즈 허브

- 사용자 제공 가상 LAC Comets 커버 아트(WebP) 기반 로딩, 타이틀, PLAY 메뉴 재구성
- 동적 로딩 진행률, 실제 모드 버튼, 선호 구단/커리어 기록 및 전체화면 기능 유지
- 프랜차이즈 HOME / MANAGE / ACQUISITIONS / LEAGUE / OPTIONS 허브, 기존 시뮬레이션 화면에 연결
- 선발 로테이션 개별 진입, 관리 예정 항목은 개발 예정 안내
- 모바일 한 화면 레이아웃 및 기존 브라우저 세이브 유지
- 현재 커버 모델은 공통 가상 구단 이미지이며 팀별 선수 사진은 추후 교체 예정

## v0.1.2 — 모바일 한 화면 및 전체화면

- 런처(로딩, 타이틀, 선호 구단, PLAY/VAULT/OPTIONS)를 동적 뷰포트 높이에 맞게 고정하고 페이지 스크롤 차단
- 모바일 세로: 프랜차이즈 + 2×2 모드 타일, 5×3 구단 선택 그리드
- 모바일 가로: 콘솔형 3열 그리드, 축소된 타이틀 및 하단 조작부
- 모든 화면에서 전체화면 / 전체화면 종료 버튼 제공 (브라우저 Fullscreen API, 미지원 환경 안내)
- dev/viewport.html: 반응형 QA용 화면 크기 선택 테스트 페이지
- 프랜차이즈 내부 기록표에는 데이터 열람을 위한 기존 스크롤 유지

## v0.1.1 — 런처 및 메인 메뉴

- HTML 초기 로딩 화면 → 엔진/프로필/프랜차이즈 모듈 로딩 → 타이틀 화면
- 신규 사용자: 선호 구단 선택을 한 번 진행한 뒤 타이틀 진입. 재방문: 선택 단계 생략
- 선호 구단의 색상 및 약칭이 타이틀·메인 메뉴에 반영되며 설정에서 변경 가능
- 공식 로고/선수 이미지는 포함하지 않음. launcher.mjs의 teamAssets에 향후 직접 제작하거나 사용권을 확보한 자산 연결 가능
- Enter/Space 시작, 방향키 이동, Enter 선택, Esc 뒤로, Q/E 탭 이동, 마우스 및 터치. 표준 게임패드 조작도 초기 지원
- PLAY / VAULT / OPTIONS 대형 타일 메뉴. 현재 FRANCHISE만 실제 플레이 가능하며 나머지는 개발 예정 표시
- 기존 프랜차이즈 저장 키 유지(bd27-save-v1), 선호 구단은 별도 프로필 키(bd27-profile-v1)
- 프랜차이즈에서 메인 메뉴로 돌아가기 지원

## v0.1.0 — 정규 시즌 프로토타입

- 미국 프로야구형 리그: 30개 가상 구단, 양대 리그, 6개 지구, 구단별 26명 (총 780명)
- 정규 시즌 162경기, 팀당 홈 81경기 / 원정 81경기. 지구 상대 13경기씩, 같은 리그 다른 지구 상대 6경기씩, 타 리그 상대 3~4경기씩.
- 투구 단위 엔진: 구종·구속·제구·구위·무브먼트·투수 피로·카운트·플래툰·타자 능력에 따라 투구 및 타격 결과 계산
- 볼카운트, 볼넷, 삼진, 안타, 홈런, 병살, 희생플라이, 연장 및 끝내기 처리
- 사용자 구단 선택, 선발 타순 및 벤치 기용, 5인 선발 로테이션, 자동 불펜 교체
- 일 / 7일 / 전체 정규 시즌 시뮬레이션, 지구 순위, 선수 프로필, 타격·투구 리더보드
- 마지막 우리 구단 경기에 대한 이닝별 점수, 타자 박스스코어, 타석 중계, 개별 투구 로그
- 브라우저 자동 저장 및 JSON 내보내기(가져오기 UI는 미지원)

## 실행

외부 라이브러리 및 빌드 도구 불필요. 정적 웹 호스팅으로 배포할 수 있습니다.

GitHub Pages: 저장소 Settings → Pages → Deploy from a branch → main / (root).

로컬 테스트:

    python -m http.server 8000

브라우저에서 http://localhost:8000 열기. ES modules를 사용하므로 HTML 파일을 직접 여는 대신 HTTP로 실행해야 합니다.

## 검증

    node test.mjs
    node smoke.mjs
    node launcher-smoke.mjs
    node fullscreen-smoke.mjs

test.mjs는 전체 시즌 2,430경기의 일정, 홈/원정 균형, 기록 보존, 결정론적 재현 및 기록 분포를 검사합니다.
smoke.mjs는 모의 DOM에서 주요 프랜차이즈 화면과 사용자 액션을 검증합니다. launcher-smoke.mjs는 첫 방문, 프로필 설정, 타이틀, 모드 메뉴, 기존 세이브 보존, 재방문 흐름을 검증합니다. 실제 브라우저 시각 검증은 별도 필요합니다.

시드 2027의 초기 조정 결과: 팀 경기당 4.33득점, 리그 타율 .261, 삼진율 22.6%, 볼넷율 8.6%, 팀 경기당 1.31홈런. 한 시드의 결과이며 실측 시즌 데이터에 대한 정밀 보정은 아닙니다.

## 구조

- engine.mjs — 데이터 생성, 일정, 투구/타석/경기 및 시즌 시뮬레이션
- app.mjs — 감독 UI와 로컬 저장
- launcher.mjs / launcher.css — 로딩, 프로필, 타이틀, 모드 메뉴
- index.html / style.css — 진입점 및 프랜차이즈 인터페이스
- test.mjs / smoke.mjs / launcher-smoke.mjs — 테스트

## 한계 및 다음 계획

MLB 일정은 생성 알고리즘을 사용하므로 공식 경기 날짜와 일치하지 않으며 휴식일은 단순화됩니다. 해외 리그는 구단 단위 모델이며 개별 선수 및 실제 구단 운영은 후속 개발 예정입니다. 수비·주루·피로, 시상식·명예의 전당 기준, 재정 및 외국 리그 포스트시즌 규칙은 시뮬레이션을 위한 근사 모형입니다. 3D 중계·실시간 타격 및 투구는 현재 프로젝트 범위가 아닙니다. 사진 출처와 데이터 설명은 data/README.md를 참고하세요.
