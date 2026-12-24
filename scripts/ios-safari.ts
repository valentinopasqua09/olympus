// Real Safari in an iPhone simulator (GitHub macOS runner). Needs `npm run build` first.
// A new person starts, tells the day, the server stops, the app is opened again: everything must still be there.
import { execFileSync, spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

const APP = 'http://localhost:4173/olympus/';
const DRIVER = 'http://localhost:4799';

async function call<T>(method: string, path: string, body?: unknown, seconds = 60): Promise<T> {
  const r = await fetch(DRIVER + path, { method, ...(body ? { body: JSON.stringify(body) } : {}), headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(path === '/session' ? 300_000 : seconds * 1000) });
  if (path === '/session') console.log('session answered after', Math.round(performance.now() / 1000), 's');
  const { value } = await r.json() as { value: T & { error?: string; message?: string } };
  if (value?.error) throw new Error(`${value.error}: ${value.message}`);
  return value;
}
async function until(what: string, test: () => Promise<boolean>, seconds: number) {
  const end = Date.now() + seconds * 1000;
  let last: unknown;
  while (Date.now() < end) {
    try { if (await test()) { console.log('ok  ', what); return; } } catch (e) { last = e; }
    await sleep(1000);
  }
  throw new Error(`FAILED: ${what} ${last ?? ''}`);
}

/** Taken from outside: Safari's own screenshot command froze on GitHub's Intel Macs. */
const picture = () => execFileSync('xcrun', ['simctl', 'io', process.env.IOS_UDID ?? 'booted', 'screenshot', 'ios.png'], { timeout: 90_000 });

const server = spawn('node', ['node_modules/vite/bin/vite.js', 'preview', '--port', '4173', '--strictPort'], { stdio: 'inherit' });
const driver = spawn('safaridriver', ['-p', '4799'], { stdio: 'inherit' });
let session = '', about: (() => Promise<string>) | null = null;
try {
  // While the simulator starts, GitHub's machine needs half a minute for the smallest program.
  await until('server started', async () => (await fetch(APP)).ok, 120);
  await until('driver started', async () => (await fetch(`${DRIVER}/status`)).ok, 120);
  // A freshly started simulator needs time before Safari answers, so the session is asked for several times.
  const udid = process.env.IOS_UDID;
  type Created = { sessionId: string; capabilities: Record<string, unknown> };
  let created: Created | undefined;
  for (let attempt = 1; !created; attempt++) {
    try {
      created = await call<Created>('POST', '/session', {
        capabilities: { alwaysMatch: {
          browserName: 'safari', platformName: 'iOS', 'safari:useSimulator': true, ...(udid ? { 'safari:deviceUDID': udid } : {}),
        } },
      });
    } catch (e) {
      console.log(`session attempt ${attempt}:`, e instanceof Error ? e.message.slice(0, 160) : e);
      if (attempt === 5) throw e;
      await sleep(10_000);
    }
  }
  session = `/session/${created.sessionId}`;
  console.log('Safari', created.capabilities.browserVersion, 'on', created.capabilities['safari:deviceName'], created.capabilities['safari:platformVersion']);
  const js = async <T>(script: string): Promise<T> => { const t = performance.now(); try { return await call<T>('POST', `${session}/execute/sync`, { script, args: [] }); } finally { const s = (performance.now() - t) / 1000; if (s > 5) console.log(`     (an answer took ${Math.round(s)} s)`); } };
  about = () => js<string>("const r = performance.getEntriesByType('resource'); return JSON.stringify({ state: document.readyState, seconds: Math.round(performance.now() / 1000), clock: new Date().toString().slice(0, 33), words: document.querySelector('main')?.textContent?.slice(0, 160) ?? document.body?.textContent?.slice(0, 160), worker: navigator.serviceWorker?.controller?.state ?? 'none', files: r.length, last: Math.round(Math.max(0, ...r.map((x) => x.responseEnd)) / 1000) })");
  /** Pictures a second that this machine can show: tells a slow machine from a heavy app. */
  const pace = () => call<number>('POST', `${session}/execute/async`, { script: 'const done = arguments[0], t = performance.now(); let n = 0; const f = () => { n++; if (performance.now() - t < 3000) requestAnimationFrame(f); else done(Math.round((n * 10000) / (performance.now() - t)) / 10); }; requestAnimationFrame(f);', args: [] }).catch((e: unknown) => `none (${e instanceof Error ? e.message.slice(0, 80) : e})`);

  await call('POST', `${session}/url`, { url: 'about:blank' }, 120).catch(() => undefined); console.log('pictures a second, empty page:', await pace());
  // The very first page can freeze for more than a minute on GitHub's simulator. Only this start is patient: the checks below are not.
  await call('POST', `${session}/url`, { url: APP }, 240);
  await until('app saved on the device', () => js<boolean>("return /I am Zeus/.test(document.querySelector('main')?.textContent) && !!navigator.serviceWorker.controller"), 60); console.log('pictures a second, welcome page:', await pace());
  /** Types and taps like a finger would, through the page itself. */
  const press = (words: string) => js<boolean>(`const b = [...document.querySelectorAll('button, a')].find((x) => x.textContent.trim().endsWith(${JSON.stringify(words)}) && !x.disabled); b?.click(); return !!b`);
  const write = (label: string, text: string) => js<boolean>(`const f = [...document.querySelectorAll('textarea, input')].find((x) => (x.getAttribute('aria-label') ?? x.labels?.[0]?.textContent ?? '').includes(${JSON.stringify(label)})); if (!f) return false; Object.getOwnPropertyDescriptor(Object.getPrototypeOf(f), 'value').set.call(f, ${JSON.stringify(text)}); f.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('change', { bubbles: true })); return true`);
  const shows = (words: string) => js<boolean>(`return document.querySelector('main')?.textContent.includes(${JSON.stringify(words)})`), go = (hash: string) => js(`location.hash = ${JSON.stringify(hash)}`);
  await until('the welcome opens', () => press('Start'), 10); await until('"Who are you?"', () => shows('Who are you?'), 10); await until('a birth date', () => write('Birth date', '2006-03-14'), 10); await until('started', () => press('Start'), 10);
  await until('Home, with a plan', () => js<boolean>("return !!document.querySelector('.next')"), 20); console.log('pictures a second, Home:', await pace());
  await go('#/tell'); await until('my day is typed', () => write('My day', 'maths from 9 to 10, gym 45 min'), 15); await until('my day is sent', () => press('Send'), 10); await until('Zeus understood', () => js<boolean>("return [...document.querySelectorAll('.tt .tb')].some((x) => x.textContent.includes('Maths'))"), 20);

  server.kill('SIGKILL');
  await until('server is really off', async () => fetch(APP).then(() => false, () => true), 15);
  await call('POST', `${session}/url`, { url: 'about:blank' });
  await call('POST', `${session}/url`, { url: APP });
  await until('app opens with the server off', () => js<boolean>("return !!document.querySelector('.next')"), 20);
  await go('#/tell'); await until('my day is still there', () => js<boolean>("return [...document.querySelectorAll('.tt .tb')].some((x) => x.textContent.includes('Maths'))"), 20); await go('#/'); await until('Home again', () => js<boolean>("return !!document.querySelector('.next')"), 10);
  await until('no sideways scrolling', () => js<boolean>('return document.documentElement.scrollWidth <= innerWidth'), 5);
  picture();
  console.log('ok   picture taken');
} catch (e) {
  console.error(e); if (about) console.log('the page says:', await about().catch((x: unknown) => String(x)));
  process.exitCode = 1;
  // Shows what was on the simulator when it failed.
  try { picture(); } catch { console.log('no screenshot'); }
} finally {
  if (session) await Promise.race([call('DELETE', session).catch(() => undefined), sleep(15_000)]);
  server.kill('SIGKILL');
  driver.kill();
}
// A frozen Safari must not keep the job alive.
process.exit();
