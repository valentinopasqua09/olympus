# Progress

**Current step: 2 of 9** (data model, event log, SimLab). Gate 1: OPEN since 22 December 2026.
Gate 2: everything passes except the iPhone simulator lane.

## Done
- Step 1: encryption, installable page, sync server, push. Proven on the owner's real locked iPhone
- Private files guarded and tested; public repository + Pages; robot (guard, build, Mac + iPhone browser tests, publish); night job
- Supabase project `olympus` (Free) installed; 6 real-server tests pass
- Step 2: REQUIREMENTS.md, event log + merge (`src/core/log/`), my-day logic (`src/core/day.ts`), storage, backup
- Data model: 26 typed kinds (`src/core/model/`)
- SimLab (`simlab/`): 12 people, calendar, mind, body, business, trust, messy EN/FR text, truth wall, seed groups
- Gate 2 checks: 67 tests pass, 20/20 planted bugs caught, locked seeds pass (12 people x 5 years), 10 browser tests, 6 real-server tests

## Waiting for the owner
- Nothing

## Exact next action
1. `iphone.yml` (real Safari on a simulator): never green yet, needed to open gate 2. GitHub is short of Macs: check the latest runs first
2. Step 3: Zeus's text parser in `src/parser/`. NEVER open `simlab/speech/phrases.ts` to choose its words (D22)
   Score it against `Said.claims`: activities F1 >= 90%, median time error <= 15 min, 0 false bad habit on `Said.traps`

## Known bugs / risks
- Supabase pause: should be prevented by the night job; confirm after 29 December 2026
- The owner's iPhone keeps 1 test space on the server (cap 5): the real app must delete it and reuse the place
- `skipWaiting` in `src/sw.ts` is for the test page only: replace by an asked update in step 7
- Mac browser storage is shared with the owner's other app: see D09
- The free function quota (43,200 calls/month needed) is not checked yet

## How to run
`. .tools/env.sh` first, then:
- `npm test` | `npm run test:real` | `npm run check` | `npm run build` | `npm run e2e` | `scripts/guard.sh`
- `node scripts/planted.ts` (tests the tests) | `node scripts/sim-report.ts` (writes SIM_REPORT.md)
- `node scripts/sim-look.ts look <person> <day> <days>` (read a hidden life) | `node scripts/sim-obey.ts` (who follows advice)
- Gate only: `OLYMPUS_GATE=1 SIM_GROUP=locked SIM_SEEDS=5 npx vitest run tests/sim/life.test.ts`
- `gh workflow run iphone.yml -f runner=macos-15-intel`

## Last simulation scores
Virtual lives: all believable. App scores: nothing to measure yet (agents come in steps 3 and 4). See SIM_REPORT.md.
