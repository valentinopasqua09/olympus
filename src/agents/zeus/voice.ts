// How Zeus speaks. Few words, no shouting. Tomorrow he says it differently.
import { daysBetween, type Day } from '../../core/day.ts';
import type { Data } from '../types.ts';

/** At least three ways to say each thing. {x} is replaced by the number behind the advice. */
export const LINES = {
  'job/exam': ['{subject}: {left} left, {days}, you do {usual} a day.', '{subject} exam in {days}. {left} of work. Now {usual} a day.', '{days} before {subject}. {left} to do. Your pace: {usual} a day.', '{subject}: expected {grade}, target {target}. {left} to close the gap.'],
  'job/exam-on': ['{subject} exam in {days}. Expected {grade}: keep it warm.', '{days} before {subject}. You are on target. Stay there.', '{subject}: expected {grade}, target {target}. Do not let go.'],
  'job/programme': ['{subject}: no exam in sight. Keep the thread. {usual} a day now.', 'A little {subject} today. You do {usual} a day.', '{subject} grows cold. Now {usual} a day.'],
  'job/again': ['{subject}: nothing these last days. Start again today.', 'Back to {subject}. It has been silent.', '{subject} has waited for days. Open it.'],
  'job/start': ['Open {subject} today.', '{subject} today. Small and regular wins.', 'Begin with {subject}.'],
  'job/exam-new': ['{subject} exam in {days}. A session today.', '{days} before {subject}. Every session counts.', '{subject}: {days} left. Open it today.'],
  'job/exam-start': ['{subject} exam in {days}. {left} of work ahead.', '{subject}: {days} left, {left} to do. Begin today.', 'Start {subject}. {left} of work, {days} left.'],
  'job/last-look': ['{subject} at {time}. One last look at your notes, nothing new.', 'Your {subject} notes once more, then breathe. It starts at {time}.', 'Before {subject}, at {time}: your own sheets, nothing new.'],
  'job/someday': ['{subject}, {task}: {left} left. No date, so do it now.', '{task} for {subject} waits without a date. {left}.', 'Nobody fixed a day for {task}, {subject}. I did: today, {left}.'],
  'job/task': ['{subject}, {task}: {left} left, due in {days}.', 'Finish {task} for {subject}. {left}. {days} left.', '{subject} homework in {days}: {left} of work.'],
  'job/anki': ['{subject} cards: {forgotten} is fading. 15 minutes.', '{forgotten} of {subject} is slipping away. Cards.', 'Hold what you know: {subject} cards. {forgotten} at risk.'],
  'hercules/start': ['Move today: {sport}.', '{sport} today. The body carries the rest.', 'The body first: {sport}.'],
  'hercules/none': ['No training in 7 days. {sport}.', '7 days without sport. Today: {sport}.', 'The body waited 7 days. {sport}.'],
  'hercules/muscles': ['{sport}. {muscles}: {days} without work.', '{muscles}: ready again. {sport}.', '{sport} today: {muscles}. {sessions} sessions so far this week.', 'Ready at {readiness}%. {sport}: {muscles}.'],
  'hercules/heart': ['{sport} for the heart. {sessions} sessions this week.', 'Heart work today: {sport}. Ready at {readiness}%.', '{sessions} sessions in 7 days. Add {sport}.'],
  'hercules/recovery': ['Recovery. You are at {readiness}%.', 'Ready at {readiness}%: rest is the training today.', '{sessions} sessions this week. Let it settle.'],
  'money/stop': ['{text}', '{business}: {hours} given, too little back. Change one thing.', 'Look at {business}. {perHour} an hour. Decide.'],
  'money/step': ['{business}: {step}.', 'Next step: {step}. {hours} given so far.', '{business} moves today: {step}.'],
  'money/earns': ['{business}: {perHour} an hour. {action}.', '{action}: it works {chance} of the time. {business}.', '{business} pays {perHour} an hour. Continue: {action}.'],
  'money/clients': ['{business} needs clients: {action}.', 'Today: {action}. Works {chance} of the time.', '{business}: {hours} of work so far. Now {action}.'],
  'money/general': ['Your general plan: {step}.', 'Money, one step: {step}.', 'Move the plan: {step}.'],
  'money/idea': ['{idea}. {why}', 'An idea to test: {idea}. Start by {channel}.', 'Try small: {idea}. {why}'],
  'life/none': ['{days} days without fun. Tonight is yours.', 'Nothing for you in {days} days. Take the evening.', '{days} days. Enough. Do something you love.'],
  'life/mood': ['Mood at {mood}. Something you love today.', 'Your mood is {mood} out of 5. Go and breathe.', '{mood} out of 5 these days. See someone, or play.'],
  'life/week': ['Fun in 7 days: {done} of {wanted}.', '{done} of free time so far. You wanted {wanted}.', 'Free time is planned too: {done} done, {wanted} wanted.'],
  'life/keep': ['{done} of free time in 7 days. Keep some for you.', 'An hour that is only yours.', 'Work stops here. The evening is free.'],
  'life/start': ['Free time is part of the plan.', 'Something you love, today too.', 'Work, then freedom. Both are planned.'],
  'life/dream': ['{dream}, before {age}: {step}.', 'One step for {dream}: {step}.', '{dream} will not come alone. {step}.'],
  'life/dream-now': ['{dream}: no margin left. {step} now.', 'It is now, or not before {age}: {dream}. {step}.', '{dream}. The time is today: {step}.'],
  'life/dream-when': ['{dream}: {left} before you must start. {step}.', '{left} of margin for {dream}. {step}.', '{dream}, before {age}. Next: {step}.'],
  // --- the day ---
  'win/brave': ['A hard day, and still {minutes} of {what}. Respect.', '{what}, {minutes}, on a low day. That is strength.', 'Low mood, and you did {what} anyway: {minutes}.'],
  'win/task': ['{what}: done, {minutes}.', 'Good: {what}. {minutes}.', '{minutes} of {what}. That counts.', '{what} is behind you. {minutes}.'],
  'win/mock': ['{what} exam: done. Good practice for the real one.', 'You sat a {what} exam. The next one will feel easier.', '{what}, in exam conditions. That counts.'],
  'win/exam': ['Your {what} exam is behind you.', 'You sat your {what} exam. That counts.', '{what} exam: done. Now breathe.'],
  'win/all': ['Everything planned is done.', 'The whole plan. Done.', 'All of it. As ordered.'],
  'win/clean': ['No bad habit today.', 'Clean day. Not one slip.', 'You held: no bad habit.'],
  'win/record': ['New best: {what}, {value}.', 'Record. {what}: {value}.', '{what}: {value}. Never higher.'],
  'win/no-log': ['This day was not told.', 'Nothing told that day.', 'No words for this day. Tell the next one.'],
  'win/sick': ['You told your day, even ill. That is enough.', 'Ill, and you still came. Rest now.', 'You told me, even ill. Now rest.'],
  'win/after': ['You are here, and you told today. That is the best thing.', 'One hard day behind you, and you came back. Good.', 'Today you kept going. That is a lot.'],
  'win/told': ['You told your day. That is the start.', 'You looked at the day as it was. Keep that.', 'You are here, and you said it. Good.'],
  'problem/task': ['{what} was left behind: {points} points.', 'Missing: {what}. {points} points.', '{what} did not happen. {points} points.'],
  'problem/part': ['{what} stopped too early: {points} points.', '{what}: only a start. {points} points.', '{what} was not finished. {points} points.'],
  'problem/look': ['No last look at {what} before the exam: {points} points.', 'The last look at {what}: skipped. {points} points.', '{what} got no last look this morning. {points} points.'],
  'problem/habit': ['{what} cost you {points} points.', '{points} points lost to {what}.', '{what}: {points} points. Look at it.'],
  'problem/none': ['Nothing to correct.', 'No problem worth a word.', 'Nothing broke today.'],
  'order/first': ['{what}. {time}, {minutes}.', 'First thing: {what}. {time}, {minutes}.', 'Start with {what}. {time}, {minutes}.'],
  'order/main': ['{what}. {time}, {minutes}.', 'Above all: {what}. {time}, {minutes}.', 'What counts most: {what}. {time}, {minutes}.'],
  'order/exam': ['{subject} exam {when}. Sleep well, eat, go.', 'Only one thing counts: your {subject} exam {when}. Sleep first.', '{subject} exam {when}. Nothing else before it. Sleep is part of it.'],
  'order/rest': ['Tomorrow: rest.', 'Rest tomorrow. That is the order.', 'Tomorrow you recover.'],
  'order/sleep': ['In bed at {time}. Tomorrow starts tonight.', 'Sleep first. {time}.', 'Lights out at {time}.'],
  'bad-day': ['It happens. Tomorrow starts with one thing.', 'A hard day. It is over.', 'This day is behind you.', 'One day. Not you.'],
  'bed': ['In bed at {time}.', 'Screens off. Bed at {time}.', 'The day ends at {time}.'],
  'bed/exam': ['{subject} tomorrow. In bed at {time}.', 'Sleep wins exams. {time}.', 'Bed at {time}. {subject} tomorrow.'],
  'morning/exam': ['{subject} exam at {time}. Eat, breathe, go.', '{subject} at {time}. Nothing else counts before it.', 'Your {subject} exam is at {time}. You are ready.'],
  'morning': ['Today: {n}. The big one: {what}, {time}.', '{n} today. Above all, {what} at {time}.', 'Above all, {what} at {time}. {n} today.'],
} as const;
export type Code = keyof typeof LINES;
const hash = (s: string): number => { let h = 7; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) >>> 0; return h; };

/** Says it. The variant turns every day, so the same words never come back the next day. It depends on the subject or the business, which stay,
 * and not on the title, which changes from day to day. */
export function say(code: string, data: Data, day: Day): string {
  const all: readonly string[] | undefined = LINES[code as Code]; if (!all) return '';
  const line = all[(((daysBetween('2020-01-01', day) + hash(`${code}/${data.subject ?? data.business ?? ''}`)) % all.length) + all.length) % all.length]!;
  const text = line.replace(/\{(\w+)\}/g, (_, k: string) => String(data[k] ?? '')).replace(/\s+([.,:])/g, '$1').replace(/([.:])\s*\1/g, '$1').replace(/(?<![\d.,])1 (session|thing|day|week|night|hour|minute|time)s\b/g, '1 $1').trim();
  return text ? text[0]!.toUpperCase() + text.slice(1).replace(/([.!?] )([a-zà-ÿ])/g, (_, end: string, letter: string) => end + letter.toUpperCase()) : '';
}
/** When I write that I am not well at all. No grade, no order. */
export const CALM = ['That sounds very hard.', 'No grade today. Nothing to prove.', 'Talk to someone you trust, today.', 'You can call 3114 at any hour. It is free, in France, day and night.'] as const;
