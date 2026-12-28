# Progress

**Steps 6 and 7 of 9: their joint gate is green** (run 51777602204 on `bfe7986`, 25 December: whole lab on v19 and v20, 409 planted bugs, all tests). One part of gate 7 waits for the owner: the disasters on the real server, which is full (D160). Earlier tries: D153, D199, D220. **Gate 8 is green on the frozen version** (run 51925805492 on `98e25dd`, 26 December, D278). **The independent review of step 9 is done** (10 important problems, 14 small, all repaired). The repaired version: first gate refused by a hair (D284), then **green** (run 52173863472 on `f7f3d26`, 28 December, D287) and published.

## Done
- Step 1: encryption, installable page, sync server, push. Proven on the owner's real locked iPhone
- Private files guarded; public repository + Pages; robot; night job; Supabase project `olympus` (Free), 6 real-server tests
- Step 2: REQUIREMENTS.md, event log + merge (`src/core/log/`), my-day logic, storage, backup, data model, SimLab (12 people)
- Step 3: Zeus reads the text (`src/parser/`): times, negation, corrections, other people, own words, learning, questions, distress
## Step 4, done (D47-D82)
- The four agents (`src/agents/job|hercules|money|life`), planner, conditions, grade, questions, voice, reports, notifications (`src/agents/zeus`)
- SimLab: exact judge (tested against a slow calculation), 3 rivals, dice instead of Hercules, critic with 63 rules, work-time check
- Job's engine (`src/agents/job/versions.ts`): 60 possible versions of me, corrected by my grades and cards (D67-D75)

## Right subject: about 64%. Neither 80% nor 90% is reached
- The owner accepted a floor of 66% on 23 December (D79). Gate 5: 63.8% and 64.1%. Both pass only with their margin of luck (2.9 and 2.3), D145
- Ceiling of a perfect agent: about 73% with what I tell, 84% with every minute and chapter told, about 95% with the true weight and hours too (D77)

## Step 5, done (D83-D145)
- Done: one engine for the app and SimLab (`src/app/olympus.ts`), the data of every screen (`src/app/views`), five characters (`src/ui/art`), every screen (`src/ui/screens`), light and dark, phone and Mac. Three full days played by hand: every "no" fixed (D104-D145)
- Three years of data: opens in 0.84 s, tap 64 ms, plan 37 ms (`speed`). Real-app lane (`real`): the same lines, plans and grades as in SimLab (D127, D131). Publishing is paused (`vars.PUBLISH`)

## Step 6, built (D147-D152)
- The tour: `src/app/setup.ts` (logic), `src/ui/screens/Start.tsx` (20 screens), `src/app/week.ts`, `src/core/secret.ts`, `src/app/link.ts`. Tests: `tests/e2e/start.spec.ts` (robot beginner: 6 to 7 minutes), `tests/unit/setup.test.ts`, `tests/sim/start.test.ts`

## Step 7, built, waiting for the gate (D154-D199)
- Two devices: `src/core/exchange.ts`, `src/app/between.ts` (worker), `src/app/sync.ts` (screen side), `src/app/link.ts`. Calls: `src/app/calls.ts`, `src/app/push.ts`. Updates: `src/app/update.ts`, `src/sw.ts`. Self-check: `src/app/care.ts`, `src/ui/care.ts`, `src/ui/screens/Care.tsx`
- The lock of the page online: `scripts/lab.ts`, `LAB.json`. History of the scores: `SIM_HISTORY.json`. Days played by three different people on 24 December: every "no" fixed (D170-D172, D176, D182, D183). 328 new messages read, all repaired (D185); about 1 unseen message in 7 still has a fault
- The server's own database code runs in the tests (`tests/server/local.ts`, PGlite). The 16 disasters are listed in `tests/unit/disasters.test.ts`. `NERVOUS=1` doubles every tap of the screen tests
- **The real sync server is full** (5 spaces of 5, made by my own tests, D160). The owner pastes `supabase/cleanup-2026-12-24.sql` once in the project olympus; then `npm run test:real` and the two-device test on the real server

## Exact next action
1. After a green gate: `gh run download <id> -D .cache/gate-scores`, copy both `score-locked*.json` to `.cache/`, `RUN="gate 8" OLYMPUS_GATE=1 node scripts/sim-report.ts locked,locked-b 5`, `node scripts/lab.ts write "gate 8" locked,locked-b`, `node scripts/right-subject.ts locked,locked-b`
2. The page online: `PUBLISH = yes` lets a version out only if `LAB.json` knows its engines (D168). Check the live page after each publication
3. Step 8: the first repairs are done (D188-D274: long, crossed and dictated messages, exam days, fourteen people played by hand, dark evenings). Rounds a and b: not clean (one misreading each, repaired, D249, D252). Rounds c and d: clean, but the reader changed after each (D253-D259). Round e: clean, older code. Round f: not clean, lines drawn before I got up (D259). Round h: not clean (D262). Round i: clean (D263). Round j: not clean (D265). k clean, l and m not clean, n clean but older code, o cancelled (D266-D269). p and q clean, then the engines were opened again for money told without its business (D271), then for exams told without an hour (D272) for dreams and appointments that no virtual person had (D273), and for eleven weeks told by hand (D274: a first round r, clean, on older code). Rounds s, t, u: clean, three in a row on D274 (D275-D277); gate 8 green on it (D278). The independent review of step 9 is done and all it found is repaired (D279-D281). **Rounds v, w, x are clean (D283), but the second gate was REFUSED** (run 52141453710: fair grade 0.7994 for 0.80, D284); 23 / 24 are thrown away, the version of gate 8 stays online. The choice of the three questions is better since (D285: 0.812 then 0.819 on training lives). Rounds y, z, aa are clean on `13bc9e3` (D286). **The new gate is green** (run 52173863472, D287; 25 / 26 are used: raise `LOCKED_VERSION` before another gate). **Next: only what needs the owner** (free the sync server, the iPhone tests), then the disasters on the real server. One heavy simulation at a time. To compare two versions on training lives: `-f group=training`, and `-f reuse=<run id>` judges lives already played
4. MORNING.md and `review/` stay up to date (local only; pictures: `.cache/review.spec.ts` copied to `tests/e2e/zz.spec.ts`). The owner asked on 24 December to go on without waiting
## Known bugs / risks
- Run long things under `caffeinate -is` on the charger (`-i` alone is ignored once the Mac has slept)
- The right subject has its own check on GitHub, "Right subject", after each night (D146). It can be red: the true level is under the floor. Never soften it
- Fair grade 0.80 to 0.81 for a target of 0.80: almost no room to lose any
- Tricky words: about 1 hard trap sentence in 20 can still fool Zeus. So a bad habit is shown with "not me" before it counts (D34)
- Two hangs of unknown cause: phone speed test, 3 minutes (24 December); disaster test on GitHub, 7 minutes (25 December, D264). Not seen again in 700 runs; the robot now says what is stuck. Supabase pause: should be prevented by the night job; confirm after 29 December 2026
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

## Last simulation scores (gate 8, locked v21 / v22, 120 lives of a year). See SIM_REPORT.md
Reading 99.2% (target 90%), 0 false bad habits in 33,660 texts, 4,942 of them traps, 97% of real ones seen.
Gains: no app +0.40/+0.38, equal time +0.28/+0.26, nearest deadline +0.22/+0.21. Fair grade 0.81/0.80. Exams 80% and 81% in range, 1.2 and 1.3 points off. Work time 21% and 22%.
Right subject 65.9% and 65.4% (floor 66%, both only with their margin of luck). 0 absurd in 7.27 M checks, 0 orders broken of 62,897, nobody harmed. Planted bugs: 535 of 550 caught. These groups are now used.
