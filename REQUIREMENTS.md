# Requirements

Public wording (see D01). R62-R68 were added after comparing with the specification.
⬜ not started · 🟡 started · ✅ proven

| ID | Requirement | Proof wanted | File | Test | Status |
|---|---|---|---|---|---|
| R01 | Helps with money, grades, fitness and fun | virtual students progress more than 3 rivals | `src/agents/`, `src/ui/screens/` | tests/sim/zeus.test.ts, tests/e2e/real.spec.ts | ✅ |
| R02 | Everything is tracked and connected | one log changes every screen concerned | src/core/log/, src/app/olympus.ts | tests/unit/log.test.ts, app.test.ts, tests/e2e/screens.spec.ts | ✅ |
| R03 | Business ideas with a starting budget | create, edit, archive | src/ui/screens/Money.tsx | tests/unit/money.test.ts, tests/e2e/screens.spec.ts (money) | ✅ |
| R04 | Profit, investments, revenue | no cent lost over 1,000 random entries | src/agents/money/books.ts | tests/unit/money.test.ts (1,000 entries), screens.spec.ts (money) | ✅ |
| R05 | A business sells a service or a product | both types, adapted steps | src/agents/money/ideas.ts | tests/unit/money.test.ts | ✅ |
| R06 | Business plan in 3 parts | progress of each part visible | src/ui/screens/Money.tsx | tests/e2e/screens.spec.ts (three parts) | ✅ |
| R07 | Log business time, income, progress | from the form and from the daily text | src/parser/, src/ui/screens/Money.tsx | tests/unit/parser.test.ts, screens.spec.ts (money) | ✅ |
| R08 | Business data organised, classified, checked | 20 contradictory entries detected | src/agents/money/books.ts | tests/unit/money.test.ts (20 contradictions) | ✅ |
| R09 | Daily advice and new ideas from results | changes when results change | src/agents/money/money.ts | tests/unit/money.test.ts, views.test.ts | ✅ |
| R10 | Totals, possible investments, concrete history | same history as the event log | src/app/views/agents.ts | tests/unit/views.test.ts (same as the engines) | ✅ |
| R11 | One general plan, separate from the businesses | still there after deleting a business | src/ui/screens/Money.tsx | tests/e2e/screens.spec.ts (a general plan that outlives) | ✅ |
| R12 | Unspent money: general principles only | every possible text scanned for brand names | src/agents/money/money.ts | tests/unit/money.test.ts (never names something to buy) | ✅ |
| R13 | Tasks, programme, target grades | in the tutorial and later | src/ui/screens/Start.tsx, Job.tsx, Settings.tsx | tests/e2e/start.spec.ts, screens.spec.ts (job) | ✅ |
| R14 | Import concepts prepared by an outside AI | 15 answer formats | src/agents/job/import.ts | tests/unit/import.test.ts (15 formats and more), screens.spec.ts (copy and paste) | ✅ |
| R15 | Estimates how long work takes | the lab's error target | src/agents/job/work.ts | tests/sim/zeus.test.ts | ✅ wrong by about 21% |
| R16 | After each log: work more or switch subject | right-subject target of the lab | src/agents/job/job.ts, study.ts | tests/sim/zeus.test.ts | 🟠 about 64%: first targets (80%, 90%) not reached, floor of 66% accepted (D79, D81) |
| R17 | Each of the 4 subjects, and all of them | 4 views and a common one agree | src/app/views/agents.ts, src/ui/screens/Job.tsx | tests/unit/views.test.ts, tests/e2e/look.spec.ts | ✅ |
| R18 | Aims at better grades | simulated grades above the rivals | src/agents/job/ | tests/sim/zeus.test.ts | ✅ on virtual people |
| R19 | Flashcard section per subject | changes the memory estimate | src/agents/job/memory.ts | tests/unit/zeus.test.ts, screens.spec.ts (job) | ✅ |
| R20 | Study notifications say what, which subject, how long | all 3 are always there | src/agents/zeus/notices.ts, src/app/calls.ts | tests/unit/zeus.test.ts (each with a length), tests/unit/sync.test.ts, tests/server/queue.test.ts | ✅ |
| R21 | Physical information, editable over time | history kept after a change | src/ui/screens/Hercules.tsx, Settings.tsx | tests/unit/log.test.ts, screens.spec.ts | ✅ |
| R22 | Health goals in one view | the 4 goals visible | src/ui/screens/Hercules.tsx | tests/e2e/look.spec.ts | ✅ |
| R23 | Long list of sports, own fields for each | 40 sports or more | src/agents/hercules/sports.ts (63) | tests/unit/hercules.test.ts | ✅ |
| R24 | Finds muscles and qualities trained | 40 sessions with expected muscles | src/agents/hercules/body.ts | tests/unit/hercules.test.ts (40 sessions) | ✅ |
| R25 | Training quality, improvement, health | close to the virtual athlete's hidden fitness | src/agents/hercules/body.ts | tests/sim/zeus.test.ts | ✅ |
| R26 | Maximises health, muscle, cardio, performance | beats a random plan, no overtraining | src/agents/hercules/hercules.ts | tests/sim/zeus.test.ts (against dice) | ✅ |
| R27 | Approximate hormone-health index | right direction, warning always visible | src/agents/hercules/index.ts | tests/unit/hercules.test.ts, screens.spec.ts (only an estimate) | ✅ |
| R28 | Life list: importance and age limit | less than 15 s to add one | src/ui/screens/Life.tsx | tests/e2e/screens.spec.ts (life) | ✅ |
| R29 | Sorted by priority: what and when | 10 lists, order known in advance | src/agents/life/life.ts | tests/unit/life.test.ts (10 lists) | ✅ |
| R30 | Extra activities and mood | one tap; links after 21 days | src/agents/life/life.ts | tests/unit/life.test.ts (links after 21 days), screens.spec.ts (life) | ✅ |
| R31 | 4 independent agents, no AI service | works offline, no AI call in the code | src/agents/ | tests/sim/wall.test.ts, scripts/guard.sh | ✅ |
| R32 | Look of Money | screenshot review | src/ui/art/ | tests/e2e/look.spec.ts, seen on screen | 🟡 independent review at step 9 |
| R33 | Look of Job | screenshot review | src/ui/art/ | tests/e2e/look.spec.ts, seen on screen | 🟡 independent review at step 9 |
| R34 | Look of Hercules | screenshot review | src/ui/art/ | tests/e2e/look.spec.ts, seen on screen | 🟡 independent review at step 9 |
| R35 | Look of Life | screenshot review at 4 times of day | src/ui/art/ | tests/e2e/look.spec.ts, seen at 4 times of day | 🟡 independent review at step 9 |
| R36 | Every character inspires trust | independent review | src/ui/art/ |  | 🟡 independent review at step 9 |
| R37 | The agents and the routine are led by Zeus | small cases: at least 97% of the best plan | src/agents/zeus/solve.ts, plan.ts | tests/unit/solve.test.ts (97% of the best day) | ✅ |
| R38 | Daily, weekly, monthly reports | correct with missing days | src/agents/zeus/report.ts | tests/unit/zeus.test.ts (missing days), screens.spec.ts (reports) | ✅ |
| R39 | Zeus gives conditions, agents obey | 100% on random tests | src/agents/zeus/conditions.ts | tests/unit/zeus.test.ts, tests/sim/zeus.test.ts | ✅ |
| R40 | Zeus has presence | independent review of look and voice | src/ui/art/, src/agents/zeus/voice.ts |  | ✅ the independent review of 26 December accepts it, after four small repairs (D280) |
| R41 | The day is typed or dictated | 300 words without punctuation | src/parser/, src/ui/screens/Tell.tsx | tests/unit/parser.test.ts (300 words), screens.spec.ts (under 20 s) | ✅ dictation by the phone itself |
| R42 | The text becomes a timetable | text targets of the lab | src/parser/understand.ts, place.ts, src/ui/kit/Timetable.tsx | tests/unit/parser.test.ts, tests/sim/reading.test.ts, screens.spec.ts (one drag) | ✅ |
| R43 | Day graded out of 20 | golden tests + 32 days worked by hand | src/agents/zeus/grade.ts | tests/unit/grade.test.ts, tests/worked/, screens.spec.ts | ✅ the example of the specification gives 5.0 by hand and through the whole app (independent review). It is private, so on GitHub the 32 worked days prove the same formula |
| R44 | Unwanted habits recognised in text | every habit in English and French, no false one on traps | src/parser/read.ts | tests/unit/parser.test.ts (585 traps, 140 real ones), tests/sim/reading.test.ts, screens.spec.ts ("not me") | ✅ shown before it counts (D34) |
| R45 | A single slip may ruin a grade | worked example: a perfect day falls to 7/20 | src/agents/zeus/grade.ts | tests/unit/grade.test.ts | ✅ |
| R46 | Only Zeus sends notifications | no agent can notify directly | src/agents/zeus/notices.ts, src/app/calls.ts, src/app/sync.ts | tests/unit/zeus.test.ts, tests/sim/zeus.test.ts, tests/server/queue.test.ts | ✅ |
| R47 | Zeus: name and original spark | screenshot review, forbidden word absent | src/ui/art/, src/ui/screens/Home.tsx | scripts/guard.sh (forbidden word), seen on screen | ✅ the independent review of 26 December accepts it, after four small repairs (D280) |
| R48 | Video game soul, polished look | screen tests | src/ui/ | tests/e2e/look.spec.ts, screens.spec.ts, speed.spec.ts | ✅ the independent review of 26 December accepts it, after four small repairs (D280) |
| R49 | Best and most eye-catching interface | independent review | src/ui/ |  | ✅ the independent review of 26 December accepts it, after four small repairs (D280) |
| R50 | Installable on Mac and iPhone, offline | airplane-mode journey | src/sw.ts, vite.config.ts | tests/e2e/shell.spec.ts, screens.spec.ts (no network); real iPhone and Mac Chrome, 22 Dec 2026 | ✅ the real app is online since gate 7 (D168) |
| R51 | Real notifications | one real push received | supabase/, src/core/note.ts, src/sw.ts | tests/unit/webpush, note; scripts/real-push.ts; real locked iPhone, 22 Dec 2026 | 🟡 planned by Zeus (src/app/calls.ts); one real planned call is still to receive once the page is online |
| R52 | Inbox with a red dot | appears, disappears, offline | src/ui/screens/Inbox.tsx | tests/e2e/screens.spec.ts (inbox) | ✅ |
| R53 | First-time tutorial | virtual beginner succeeds alone | src/ui/screens/Start.tsx, src/app/setup.ts | tests/e2e/start.spec.ts (a beginner) | ✅ |
| R54 | Tutorial collects all first information | no agent lacks required data | src/app/setup.ts (lacks) | tests/unit/setup.test.ts, tests/sim/start.test.ts | ✅ |
| R55 | One finished delivery | one delivery only |  |  | ⬜ |
| R56 | Work resumes after a stop | a new session resumes from PROGRESS.md | PROGRESS.md, CLAUDE.md | the work was cut many times (Mac asleep, session full) and went on from PROGRESS.md each time | ✅ |
| R57 | Tested, checked, corrected | final checklist complete |  |  | ⬜ |
| R58 | Only the finished copy is sent | no draft sent |  |  | ⬜ |
| R59 | Quality before speed | nothing removed to go faster |  |  | ⬜ |
| R60 | Constant realistic simulation | the lab is green at each gate and each night | `simlab/` | `tests/sim/`, `scripts/planted.ts`, tests/e2e/real.spec.ts | 🟡 green at every gate from 4 to 8. The right subject has its own check, always shown (D143) |
| R61 | The app keeps checking itself | self-check, safe updates, accuracy | src/app/care.ts, src/ui/care.ts, src/app/update.ts, src/app/views/health.ts | tests/unit/care.test.ts, tests/e2e/update.spec.ts, link.spec.ts | ✅ |
| R62 | Own words and own habits can be added | parser uses them after one correction | src/parser/context.ts, understand.ts | tests/unit/parser.test.ts (Zeus learns), screens.spec.ts (my own habit) | ✅ |
| R63 | Sick mode: lighter plan, no punishment | worked days | src/agents/zeus/plan.ts, grade.ts | tests/unit/zeus.test.ts (ill), grade.test.ts, screens.spec.ts (ill) | ✅ |
| R64 | Distress in the text: no grade, calm help | trap sentences EN + FR | src/parser/lexicon.ts, src/agents/zeus/voice.ts | tests/unit/parser.test.ts, zeus.test.ts (distress), screens.spec.ts (a hard moment) | ✅ |
| R65 | Backup file and restore in one tap | restore gives the same fingerprint | src/core/log/backup.ts | tests/unit/backup.test.ts, screens.spec.ts (a copy comes back) | ✅ |
| R66 | What each agent learned is visible and resettable | reset returns to first guesses | src/agents/world.ts (forget) | tests/unit/zeus.test.ts (forget all), screens.spec.ts (an agent can forget) | ✅ |
| R67 | Diagnostic file without personal text | scan of the file | src/app/report.ts | tests/unit/care.test.ts (never repeats what I wrote) | ✅ |
| R68 | Daily calendar alarm as offline backup | file opens in Calendar | src/app/alarm.ts | tests/unit/care.test.ts | 🟡 to open once on the owner's iPhone |
