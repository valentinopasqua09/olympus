// What the real Safari test does in the app, one small script per step. Two readers: `ios-safari.ts` on a real iPhone simulator,
// and `tests/e2e/shell.spec.ts` at every test run, so these steps can never fall behind the app again.
export interface Step { what: string; /** Runs inside the page; true when the step is done. */ js: string; seconds: number }
const press = (words: string): string => `const b = [...document.querySelectorAll('button, a')].find((x) => x.textContent.trim().endsWith(${JSON.stringify(words)}) && !x.disabled); b?.click(); return !!b`;
const write = (label: string, text: string): string => `const f = [...document.querySelectorAll('textarea, input')].find((x) => (x.getAttribute('aria-label') ?? x.labels?.[0]?.textContent ?? '').includes(${JSON.stringify(label)})); if (!f) return false; Object.getOwnPropertyDescriptor(Object.getPrototypeOf(f), 'value').set.call(f, ${JSON.stringify(text)}); f.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('change', { bubbles: true })); return true`;
const shows = (words: string): string => `return !!document.querySelector('main')?.textContent.includes(${JSON.stringify(words)})`;
const go = (hash: string): string => `location.hash = ${JSON.stringify(hash)}; return true`;
const HOME = "return !!document.querySelector('.next')", MATHS = "return [...document.querySelectorAll('.tt .tb')].some((x) => x.textContent.includes('Maths'))";

export const FIRST: Step[] = [
  { what: 'the tour begins', js: press('Begin'), seconds: 10 },
  { what: '"When were you born?"', js: shows('When were you born?'), seconds: 10 },
  { what: 'a birth date', js: write('Birth date', '2006-03-14'), seconds: 10 },
  { what: 'he counts my age', js: shows('years old. Noted.'), seconds: 10 },
  // The rest of the tour, "Later" where it is offered: one tap a second, until the menu of the app is there.
  { what: 'the tour ends', js: `if (document.querySelector('nav[aria-label="Main"]')) return true; const all = [...document.querySelectorAll('main button')].filter((x) => !x.disabled), b = all.find((x) => x.textContent.trim() === 'Later') ?? all.find((x) => x.matches('.foot .primary')); b?.click(); return false`, seconds: 90 },
  { what: 'Home', js: go('#/'), seconds: 5 },
  { what: 'Home, with a plan', js: HOME, seconds: 20 },
  { what: 'the page to tell my day', js: go('#/tell'), seconds: 5 },
  { what: 'my day is typed', js: write('My day', 'maths from 9 to 10, gym 45 min'), seconds: 15 },
  { what: 'my day is sent', js: press('Send'), seconds: 10 },
  { what: 'Zeus understood', js: MATHS, seconds: 20 },
];
/** After the page was closed and opened again, without any server. */
export const AGAIN: Step[] = [
  { what: 'app opens with the server off', js: HOME, seconds: 20 },
  { what: 'the page to tell my day, again', js: go('#/tell'), seconds: 5 },
  { what: 'my day is still there', js: MATHS, seconds: 20 },
  { what: 'back to Home', js: go('#/'), seconds: 5 },
  { what: 'Home again', js: HOME, seconds: 10 },
  { what: 'no sideways scrolling', js: 'return document.documentElement.scrollWidth <= innerWidth', seconds: 5 },
];
