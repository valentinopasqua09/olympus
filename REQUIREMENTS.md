# Requirements

Public wording (see D01). R62-R68 were added after comparing with the specification.
⬜ not started · 🟡 started · ✅ proven

| ID | Requirement | Proof wanted | File | Test | Status |
|---|---|---|---|---|---|
| R01 | Helps with money, grades, fitness and fun | virtual students progress more than 3 rivals | `src/agents/` | tests/sim/zeus.test.ts | 🟡 proven on virtual people, no screen yet |
| R02 | Everything is tracked and connected | one log changes every screen concerned | src/core/log/ | tests/unit/log.test.ts | 🟡 event log and storage only |
| R03 | Business ideas with a starting budget | create, edit, archive |  |  | ⬜ |
| R04 | Profit, investments, revenue | no cent lost over 1,000 random entries | src/agents/money/books.ts | tests/unit/money.test.ts (1,000 entries) | 🟡 no screen yet |
| R05 | A business sells a service or a product | both types, adapted steps | src/agents/money/ideas.ts | tests/unit/money.test.ts | 🟡 no screen yet |
| R06 | Business plan in 3 parts | progress of each part visible |  |  | ⬜ |
| R07 | Log business time, income, progress | from the form and from the daily text |  |  | ⬜ |
| R08 | Business data organised, classified, checked | 20 contradictory entries detected | src/agents/money/books.ts | tests/unit/money.test.ts (20 contradictions) | 🟡 no screen yet |
| R09 | Daily advice and new ideas from results | changes when results change | src/agents/money/money.ts | tests/unit/money.test.ts | 🟡 no screen yet |
| R10 | Totals, possible investments, concrete history | same history as the event log |  |  | ⬜ |
| R11 | One general plan, separate from the businesses | still there after deleting a business |  |  | ⬜ |
| R12 | Unspent money: general principles only | every possible text scanned for brand names | src/agents/money/money.ts | tests/unit/money.test.ts (never names something to buy) | 🟡 no screen yet |
| R13 | Tasks, programme, target grades | in the tutorial and later |  |  | ⬜ |
| R14 | Import concepts prepared by an outside AI | 15 answer formats | src/agents/job/import.ts | tests/unit/import.test.ts (15 formats and more) | 🟡 no screen yet |
| R15 | Estimates how long work takes | the lab's error target | src/agents/job/work.ts | tests/sim/zeus.test.ts | 🟡 measured at the gate |
| R16 | After each log: work more or switch subject | right-subject target of the lab | src/agents/job/job.ts, study.ts | tests/sim/zeus.test.ts | 🟠 about 65%: first targets (80%, 90%) not reached, floor of 66% accepted (D79, D81) |
| R17 | Each of the 4 subjects, and all of them | 4 views and a common one agree |  |  | ⬜ |
| R18 | Aims at better grades | simulated grades above the rivals | src/agents/job/ | tests/sim/zeus.test.ts | 🟡 no screen yet |
| R19 | Flashcard section per subject | changes the memory estimate | src/agents/job/memory.ts | tests/unit/zeus.test.ts | 🟡 no screen yet |
| R20 | Study notifications say what, which subject, how long | all 3 are always there | src/agents/zeus/notices.ts | tests/unit/zeus.test.ts (each with a length) | 🟡 not sent yet |
| R21 | Physical information, editable over time | history kept after a change |  |  | ⬜ |
| R22 | Health goals in one view | the 4 goals visible |  |  | ⬜ |
| R23 | Long list of sports, own fields for each | 40 sports or more | src/agents/hercules/sports.ts (63) | tests/unit/hercules.test.ts | 🟡 no screen yet |
| R24 | Finds muscles and qualities trained | 40 sessions with expected muscles | src/agents/hercules/body.ts | tests/unit/hercules.test.ts (40 sessions) | 🟡 no screen yet |
| R25 | Training quality, improvement, health | close to the virtual athlete's hidden fitness | src/agents/hercules/body.ts | tests/sim/zeus.test.ts | 🟡 no screen yet |
| R26 | Maximises health, muscle, cardio, performance | beats a random plan, no overtraining | src/agents/hercules/hercules.ts | tests/sim/zeus.test.ts (against dice) | 🟡 no screen yet |
| R27 | Approximate hormone-health index | right direction, warning always visible | src/agents/hercules/index.ts | tests/unit/hercules.test.ts | 🟡 no screen yet |
| R28 | Life list: importance and age limit | less than 15 s to add one |  |  | ⬜ |
| R29 | Sorted by priority: what and when | 10 lists, order known in advance | src/agents/life/life.ts | tests/unit/life.test.ts (10 lists) | 🟡 no screen yet |
| R30 | Extra activities and mood | one tap; links after 21 days | src/agents/life/life.ts | tests/unit/life.test.ts (links after 21 days) | 🟡 no screen yet |
| R31 | 4 independent agents, no AI service | works offline, no AI call in the code | src/agents/ | tests/sim/wall.test.ts, scripts/guard.sh | 🟡 no network, no AI, no hidden clock |
| R32 | Look of Money | screenshot review |  |  | ⬜ |
| R33 | Look of Job | screenshot review |  |  | ⬜ |
| R34 | Look of Hercules | screenshot review |  |  | ⬜ |
| R35 | Look of Life | screenshot review at 4 times of day |  |  | ⬜ |
| R36 | Every character inspires trust | independent review |  |  | ⬜ |
| R37 | The agents and the routine are led by Zeus | small cases: at least 97% of the best plan | src/agents/zeus/solve.ts, plan.ts | tests/unit/solve.test.ts (97% of the best day) | 🟡 no screen yet |
| R38 | Daily, weekly, monthly reports | correct with missing days | src/agents/zeus/report.ts | tests/unit/zeus.test.ts (missing days) | 🟡 no screen yet |
| R39 | Zeus gives conditions, agents obey | 100% on random tests | src/agents/zeus/conditions.ts | tests/unit/zeus.test.ts, tests/sim/zeus.test.ts | 🟡 no screen yet |
| R40 | Zeus has presence | independent review of look and voice |  |  | ⬜ |
| R41 | The day is typed or dictated | 300 words without punctuation | src/parser/ | tests/unit/parser.test.ts (any text, 300 words) | 🟡 no text box yet |
| R42 | The text becomes a timetable | text targets of the lab | src/parser/understand.ts, place.ts | tests/unit/parser.test.ts, tests/sim/reading.test.ts | 🟡 proven, no screen yet |
| R43 | Day graded out of 20 | golden tests + 26 worked days | src/agents/zeus/grade.ts | tests/unit/grade.test.ts | 🟡 no screen yet |
| R44 | Unwanted habits recognised in text | every habit in English and French, no false one on traps | src/parser/read.ts | tests/unit/parser.test.ts (585 traps, 140 real ones), tests/sim/reading.test.ts | 🟡 proven, still to show before it counts (D34) |
| R45 | A single slip may ruin a grade | worked example: a perfect day falls to 7/20 | src/agents/zeus/grade.ts | tests/unit/grade.test.ts | 🟡 no screen yet |
| R46 | Only Zeus sends notifications | no agent can notify directly | src/agents/zeus/notices.ts | tests/unit/zeus.test.ts, tests/sim/zeus.test.ts | 🟡 not sent yet |
| R47 | Zeus: name and original spark | screenshot review, forbidden word absent |  |  | ⬜ |
| R48 | Video game soul, polished look | screen tests |  |  | ⬜ |
| R49 | Best and most eye-catching interface | independent review |  |  | ⬜ |
| R50 | Installable on Mac and iPhone, offline | airplane-mode journey | src/sw.ts, vite.config.ts | tests/e2e/shell.spec.ts; real iPhone and Mac Chrome, 22 Dec 2026 | 🟡 test page only |
| R51 | Real notifications | one real push received | supabase/, src/core/note.ts, src/sw.ts | tests/unit/webpush, note; scripts/real-push.ts; real locked iPhone, 22 Dec 2026 | 🟡 proven, not planned by Zeus yet |
| R52 | Inbox with a red dot | appears, disappears, offline |  |  | ⬜ |
| R53 | First-time tutorial | virtual beginner succeeds alone |  |  | ⬜ |
| R54 | Tutorial collects all first information | no agent lacks required data |  |  | ⬜ |
| R55 | One finished delivery | one delivery only |  |  | ⬜ |
| R56 | Work resumes after a stop | a new session resumes from PROGRESS.md | PROGRESS.md, CLAUDE.md |  | 🟡 |
| R57 | Tested, checked, corrected | final checklist complete |  |  | ⬜ |
| R58 | Only the finished copy is sent | no draft sent |  |  | ⬜ |
| R59 | Quality before speed | nothing removed to go faster |  |  | ⬜ |
| R60 | Constant realistic simulation | the lab is green at each gate and each night | `simlab/` | `tests/sim/`, `scripts/planted.ts` | 🟡 green at gate 4, screens to come |
| R61 | The app keeps checking itself | self-check, safe updates, accuracy |  |  | ⬜ |
| R62 | Own words and own habits can be added | parser uses them after one correction | src/parser/context.ts, understand.ts | tests/unit/parser.test.ts (Zeus learns) | 🟡 no screen yet |
| R63 | Sick mode: lighter plan, no punishment | worked days | src/agents/zeus/plan.ts, grade.ts | tests/unit/zeus.test.ts (ill), grade.test.ts | 🟡 no screen yet |
| R64 | Distress in the text: no grade, calm help | trap sentences EN + FR | src/parser/lexicon.ts, src/agents/zeus/voice.ts | tests/unit/parser.test.ts, zeus.test.ts (distress) | 🟡 no screen yet |
| R65 | Backup file and restore in one tap | restore gives the same fingerprint | src/core/log/backup.ts | tests/unit/backup.test.ts | 🟡 no button yet |
| R66 | What each agent learned is visible and resettable | reset returns to first guesses | src/agents/world.ts (forget) | tests/unit/zeus.test.ts (forget all) | 🟡 no screen yet |
| R67 | Diagnostic file without personal text | scan of the file |  |  | ⬜ |
| R68 | Daily calendar alarm as offline backup | file opens in Calendar |  |  | ⬜ |
