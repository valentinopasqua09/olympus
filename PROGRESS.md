# Progress

**Step 4 of 9 finished.** Gates 1, 2, 3 open since 22 December 2026, gate 4 since 23 December 2026. **Step 5 is running** (the owner said to start it on 23 December).

## Done
- Step 1: encryption, installable page, sync server, push. Proven on the owner's real locked iPhone
- Private files guarded and tested; public repository + Pages; robot (guard, build, Mac + iPhone browser tests, publish); night job; Supabase project `olympus` (Free), 6 real-server tests pass
- Step 2: REQUIREMENTS.md, event log + merge (`src/core/log/`), my-day logic, storage, backup, data model (26 kinds), SimLab (12 people)
- Step 3: Zeus reads the text (`src/parser/`): times, negation, corrections, other people, own words, learning, questions, distress

## Step 4, done (D47-D82)
- The four agents (`src/agents/job|hercules|money|life`), planner, conditions, grade, questions, voice, reports, notifications (`src/agents/zeus`)
- SimLab: exact judge (tested against a slow calculation), 3 rivals, dice instead of Hercules, critic with 60 rules, work-time check
- Job's engine (`src/agents/job/versions.ts`): 60 possible versions of me, corrected by my grades and cards (D67-D75)

## Right subject: about 65%. Neither 80% nor 90% is reached
- The owner accepted a floor of 66% on 23 December (D79). Gate: 66.2% and 65.1%, luck about 3 points either way. The second passes only with that margin (D81)
- Ceiling of a perfect agent: about 73% with what I tell, 84% with every minute and chapter told, about 95% with the true weight and hours too (D77)
- A perfect choice would add only +0.09 exam point (-0.02 to 0.19), D78. No new question kept: none helped (D71)

## Step 5, running (D83-D142)
- Done: one engine for the app and SimLab (`src/app/olympus.ts`), the data of every screen (`src/app/views`), five characters (`src/ui/art`), every screen (`src/ui/screens`), light and dark, phone and Mac. Three full days played by hand: every "no" fixed (D104-D142)
- Tests of every screen, Mac + iPhone sizes, light + dark: 128 (`look`, `screens`, `shell`, `still`). Three years of data: opens in 0.84 s, tap 64 ms, plan 37 ms (`speed`)
- Real-app lane (`tests/e2e/real.spec.ts`): the student opens the app every morning and tells every evening: the same lines, plans and grades as in SimLab (D127, D131)
- Same 48 training lives on older code: c93e0f0 gives a right subject of 61.9%, 6ed1d0f 60.6%: only luck between them
- Publishing is paused (`vars.PUBLISH`), because the old test page is still online: turn it on in step 7

## Exact next action
1. Gate 5, second try, is running in `.cache/gate` (a copy of the commit "Gate 5, second try"): `sh .cache/gate.sh`, progress in `.cache/progress.txt`, results in `.cache/gate-*.txt`. Groups v9 and v10. If both pass: copy `.cache/gate/.cache/score-locked*.json` to `.cache/`, write SIM_REPORT.md, open the gate. If one fails: write why in DECISIONS, never touch the target
   - First try (v7, v8): Zeus passed in both groups, the reading failed on 1 trap (D141, fixed: 0 false in 328,854 training texts). Real Safari passes on `macos-latest` (run 51493504859)
2. Update REQUIREMENTS.md and SIM_REPORT.md, push, bring MORNING.md up to date (local only, with `review/`; pictures: `.cache/review.spec.ts` copied to `tests/e2e/zz.spec.ts`). Then step 6: the owner asked on 24 December to go from one step to the next

## Known bugs / risks
- One iPhone run of the real-app lane failed once ("toBeVisible", 24 December, just after the Mac woke up, all cores busy). Not seen again in 57 runs. Cause not proven: if it returns, keep `test-results`
- Long runs stop when the Mac sleeps (battery at 1% on 23 December). Check `pmset -g batt`, run under `caffeinate -i`
- False bad habits in ordinary texts: 3 in group v5, exactly the most allowed. Look for the cause on training lives in step 8
- Fair grade 0.80 for a target of 0.80: no room to lose any
- Tricky words: about 1 hard trap sentence in 20 can still fool Zeus. So a bad habit is shown with "not me" before it counts (D34)
- "then my phone for an hour" is not understood: shown as unknown words. Supabase pause: should be prevented by the night job; confirm after 29 December 2026
- The owner's iPhone keeps 1 test space on the server (cap 5): the real app must delete it and reuse the place
- An evening skipped and no opening the next morning: that day has no plan, so no grade. Step 7 must prepare two days in advance (D126)
- `skipWaiting` in `src/sw.ts` is for the test page only: replace by an asked update in step 7
- Mac browser storage is shared with the owner's other app: see D09

## How to run
`. .tools/env.sh` first, then:
- `npm test` | `npm run test:real` | `npm run check` | `npm run build` | `npm run e2e` | `scripts/guard.sh`
- `npx playwright test look screens shell still` | `REAL_DAYS=9 REAL_WHO=athlete,founder npx playwright test real` | `OLYMPUS_LONG=1 npx playwright test speed --workers=1` (after `npm run build`)
- `node scripts/planted.ts [part of a name]` (tests the tests) | `node scripts/sim-report.ts` (writes SIM_REPORT.md)
- `node scripts/read-check.ts <file of tests/parser>` | `node scripts/read-traps.ts <file>` | `node scripts/sim-read.ts [group] [seeds] [days]`
- `CRITIC=1 SHORT=1 DICE=1 node scripts/sim-zeus.ts training 2 200` (Zeus against rivals; env: SEEDS, WHO, RIVALS, WORKERS, SAVE)
- `node scripts/record-lives.ts` then `node scripts/tune-choice.ts` (how often the best subject is chosen, on training lives) | `node scripts/sim-look.ts look <person> <day> <days>` (read a hidden life) | `node scripts/sim-obey.ts` (who follows advice)
- Gate only, 3 h 20: `OLYMPUS_GATE=1 SIM_GROUP=locked SIM_SEEDS=5 SIM_DAYS=365 npx vitest run tests/sim`, then `locked-b`, then `OLYMPUS_GATE=1 node scripts/sim-report.ts locked,locked-b 5`
- `gh workflow run iphone.yml` (Apple Silicon since 24 December). Check that the run uses the latest commit

## Last simulation scores (locked v5 / v6, 120 lives of a year). See SIM_REPORT.md
Reading 98.5% (target 90%), 0 false bad habits on traps, 3 in 33,578 texts, 96% of real ones seen.
Gains: no app +0.43/+0.42, equal time +0.28/+0.30, nearest deadline +0.25/+0.18. Fair grade 0.80/0.81. Exams 80% in range, 1.2 points off. Work time 21%.
0 absurd in 6.29 M checks, 0 orders broken of 48,474, nobody harmed. These groups are now used: raise the versions before the next gate.
