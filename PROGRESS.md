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
- SimLab: exact judge (tested against a slow calculation), 3 rivals, dice instead of Hercules, critic with 58 rules, work-time check
- Job's new engine (`src/agents/job/versions.ts`): 60 possible versions of me, corrected by my grades and cards (D67-D75)
- 289 tests pass, 102 of 102 planted bugs caught

## Owner's new target (23 December): right subject 90%, gate 4 stays CLOSED
- Final version, fresh validation year, same 36 lives: right subject 60.6% → 66.2% (difference +5.6, 95%: 2.9 to 8.4: real)
- Same year against the rivals: +0.381 / +0.258 / +0.240, 0 absurd in 1.88 M checks, orders 0 broken of 14,748, work time 21%. Exam predictions: middle error 1.3 (old 1.2), inside the range 82% (old 77%)
- But the whole life does not change: new - old Zeus -0.001 (-0.057 to 0.054), exam grades +0.01 point
- A perfect choice (100%, scratch copy that knows the truth) would add only +0.09 exam point (-0.02 to 0.19), D78
- No new question kept: each one was measured, none helped (D71)
- Ceiling (perfect agent that knows the hidden formulas but only what I tell): about 73%. With every minute and chapter told: 84%. With the true weight and hours of each chapter too: about 95%
- So 90% cannot be reached with what the app knows. Finish as close as possible, show the proof, ASK the owner. Never lower the target silently

## Exact next action
1. The owner decides about the 90% target (the question was asked on 23 December). Do not open the locked groups before
2. Then gate 4 on the two fresh locked groups (`locked` v3, `locked-b` v4), once; SIM_REPORT.md; push; robot + iPhone lane
3. Step 5 only after gate 4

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
- `node scripts/record-lives.ts` then `node scripts/tune-choice.ts` (how often the best subject is chosen, on training lives)
- `node scripts/sim-look.ts look <person> <day> <days>` (read a hidden life) | `node scripts/sim-obey.ts` (who follows advice)
- Gate only: `OLYMPUS_GATE=1 SIM_GROUP=locked SIM_SEEDS=5 SIM_DAYS=365 npx vitest run tests/sim`
- `gh workflow run iphone.yml -f runner=macos-15-intel` (Intel: Apple Silicon Macs were never free). Check that the run uses the latest commit

## Last simulation scores (locked seeds, version 2)
Reading: 98.6% (target 90%), times within 10 min (target 15), 0 false bad habits in 16,792 texts, 96% of real ones seen.
Agents: nothing to measure yet. See SIM_REPORT.md.
