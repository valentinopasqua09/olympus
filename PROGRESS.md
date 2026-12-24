# Progress

**Step 5 of 9 finished, step 6 built, gate 6 is running** (frozen copy of 761e818, locked v11/v12, started 24 December about 18:25, ends about 21:45; log `.cache/gate-log.txt`). Gates 1, 2, 3 open since 22 December 2026, gate 4 since 23 December, gate 5 since 24 December (D145). Real Safari passed on 7dd50ae; no free Mac at GitHub since (3 tries).

## Done
- Step 1: encryption, installable page, sync server, push. Proven on the owner's real locked iPhone
- Private files guarded and tested; public repository + Pages; robot (guard, build, Mac + iPhone browser tests, publish); night job; Supabase project `olympus` (Free), 6 real-server tests pass
- Step 2: REQUIREMENTS.md, event log + merge (`src/core/log/`), my-day logic, storage, backup, data model (26 kinds), SimLab (12 people)
- Step 3: Zeus reads the text (`src/parser/`): times, negation, corrections, other people, own words, learning, questions, distress

## Step 4, done (D47-D82)
- The four agents (`src/agents/job|hercules|money|life`), planner, conditions, grade, questions, voice, reports, notifications (`src/agents/zeus`)
- SimLab: exact judge (tested against a slow calculation), 3 rivals, dice instead of Hercules, critic with 60 rules, work-time check
- Job's engine (`src/agents/job/versions.ts`): 60 possible versions of me, corrected by my grades and cards (D67-D75)

## Right subject: about 64%. Neither 80% nor 90% is reached
- The owner accepted a floor of 66% on 23 December (D79). Gate 5: 63.8% and 64.1%. Both pass only with their margin of luck (2.9 and 2.3), D145
- Ceiling of a perfect agent: about 73% with what I tell, 84% with every minute and chapter told, about 95% with the true weight and hours too (D77)
- A perfect choice would add only +0.09 exam point (-0.02 to 0.19), D78. No new question kept: none helped (D71)

## Step 5, done (D83-D145)
- Done: one engine for the app and SimLab (`src/app/olympus.ts`), the data of every screen (`src/app/views`), five characters (`src/ui/art`), every screen (`src/ui/screens`), light and dark, phone and Mac. Three full days played by hand: every "no" fixed (D104-D145)
- Tests of every screen, Mac + iPhone sizes, light + dark: 130 (`look`, `screens`, `shell`, `still`). Three years of data: opens in 0.84 s, tap 64 ms, plan 37 ms (`speed`)
- Real-app lane (`tests/e2e/real.spec.ts`): the student opens the app every morning and tells every evening: the same lines, plans and grades as in SimLab (D127, D131)
- Publishing is paused (`vars.PUBLISH`), because the old test page is still online: turn it on in step 7

## Step 6, built (D147-D152)
- The tour: `src/app/setup.ts` (logic), `src/ui/screens/Start.tsx` (20 screens), `src/app/week.ts` (painted timetable), `src/core/secret.ts` + `src/app/link.ts` (secret words, keys made offline)
- Tests: `tests/e2e/start.spec.ts` (robot beginner: 6 to 7 minutes), `tests/unit/setup.test.ts`, `tests/sim/start.test.ts` (first plan judged by the critic), 16 planted bugs

## Exact next action
1. When gate 6 ends: read `.cache/gate-log.txt`, copy the scores, `sim-report`, write D153 (gate 6), commit, push
2. Step 7 (section 14g and step 7 of the specification): sync, push planned by Zeus, asked updates, self-check, app online. Prepare plans two days ahead (D126)
3. After each step: MORNING.md up to date (local only, with `review/`; pictures: `.cache/review.spec.ts` copied to `tests/e2e/zz.spec.ts`)
4. The owner asked on 24 December to go from one step to the next without waiting

## Known bugs / risks
- Tests fail at random when the Mac falls asleep in the middle (seen twice on 24 December): probably also the cause of the one iPhone failure of that night (not proven, not seen again)
- Long runs stop when the Mac sleeps. Run under `caffeinate -is` on the charger (`-i` alone is ignored once the Mac has slept)
- The right subject has its own check on GitHub, "Right subject", after each night (D146). It can be red: the true level is under the floor. Never soften it
- Fair grade 0.80 to 0.81 for a target of 0.80: almost no room to lose any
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
- `node scripts/right-subject.ts locked,locked-b` (the right subject alone, from the saved scores) | `gh workflow run iphone.yml` (Apple Silicon since 24 December). Check that the run uses the latest commit

## Last simulation scores (locked v9 / v10, 120 lives of a year). See SIM_REPORT.md
Reading 98.5% (target 90%), 0 false bad habits in 33,568 texts, 4,960 of them traps, 96% of real ones seen.
Gains: no app +0.43/+0.43, equal time +0.30/+0.25, nearest deadline +0.24/+0.21. Fair grade 0.81/0.81. Exams 81% in range, 1.2 points off. Work time 21%.
0 absurd in 6.91 M checks, 0 orders broken of 59,232, nobody harmed. These groups are now used: raise the versions before the next gate.
