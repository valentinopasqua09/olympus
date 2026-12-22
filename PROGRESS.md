# Progress

**Step 4 of 9 in progress.** Gates 1, 2 and 3: OPEN since 22 December 2026.

## Done
- Step 1: encryption, installable page, sync server, push. Proven on the owner's real locked iPhone
- Private files guarded and tested; public repository + Pages; robot (guard, build, Mac + iPhone browser tests, publish); night job
- Supabase project `olympus` (Free) installed; 6 real-server tests pass
- Step 2: REQUIREMENTS.md, event log + merge (`src/core/log/`), my-day logic, storage, backup, data model (26 kinds), SimLab (12 people)
- Step 3: Zeus reads the text (`src/parser/`): times, negation, corrections, other people, own words, learning, questions, distress
- Gate 3 checks: 140 tests pass, 43/43 planted bugs caught, new locked seeds pass (reading 9/9, lives 22/22), 6 real-server tests, Mac + iPhone browser tests, night job, real Safari in the simulator (green on its second try: the first froze before opening the page)

## Step 4, written and running
- The four agents (`src/agents/job|hercules|money|life`), planner, conditions, grade, questions, voice, reports, notifications (`src/agents/zeus`)
- SimLab: judge, 3 rivals, dice instead of Hercules, critic with 56 rules, work-time check
- Unit and property tests of every agent; 81 planted bugs match the code (`CHECK=1 node scripts/planted.ts`)
- Training lives, 200 days: Zeus beats the 3 rivals (interval above 0 for each)

## Exact next action
1. Read the full-year run on training lives (all rivals, dice, critic). Fix every fault
2. `node scripts/planted.ts`, all tests, then `validation` seeds
3. Gate 4 on locked seeds, SIM_REPORT.md, commit, push, robot + iPhone lane green
4. Still under target, to report openly and continue in step 8: right subject 55-60% (80%)

## Known bugs / risks
- Tricky words: about 1 hard trap sentence in 20 can still fool Zeus. So a bad habit must be shown with "not me" before it counts (D34), step 5
- "then my phone for an hour" is not understood: shown as unknown words
- Supabase pause: should be prevented by the night job; confirm after 29 December 2026
- The owner's iPhone keeps 1 test space on the server (cap 5): the real app must delete it and reuse the place
- `skipWaiting` in `src/sw.ts` is for the test page only: replace by an asked update in step 7
- Mac browser storage is shared with the owner's other app: see D09

## How to run
`. .tools/env.sh` first, then:
- `npm test` | `npm run test:real` | `npm run check` | `npm run build` | `npm run e2e` | `scripts/guard.sh`
- `node scripts/planted.ts [part of a name]` (tests the tests) | `node scripts/sim-report.ts` (writes SIM_REPORT.md)
- `node scripts/read-check.ts <file of tests/parser>` | `node scripts/read-traps.ts <file>` | `node scripts/sim-read.ts [group] [seeds] [days]`
- `CRITIC=1 SHORT=1 DICE=1 node scripts/sim-zeus.ts training 2 200` (Zeus against rivals; env: SEEDS, WHO, RIVALS, WORKERS, SAVE)
- `node scripts/sim-look.ts look <person> <day> <days>` (read a hidden life) | `node scripts/sim-obey.ts` (who follows advice)
- Gate only: `OLYMPUS_GATE=1 SIM_GROUP=locked SIM_SEEDS=5 SIM_DAYS=365 npx vitest run tests/sim`
- `gh workflow run iphone.yml -f runner=macos-15-intel` (Intel: Apple Silicon Macs were never free). Check that the run uses the latest commit

## Last simulation scores (locked seeds, version 2)
Reading: 98.6% (target 90%), times within 10 min (target 15), 0 false bad habits in 16,792 texts, 96% of real ones seen.
Agents: nothing to measure yet. See SIM_REPORT.md.
