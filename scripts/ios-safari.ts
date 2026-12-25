// Real Safari in an iPhone simulator (GitHub macOS runner). Needs `npm run build` first.
// A new person starts, tells the day, the server stops, the app is opened again: everything must still be there.
import { execFileSync, spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { AGAIN, FIRST } from './ios-steps.ts';

const APP = 'http://localhost:4173/olympus/';
const DRIVER = 'http://localhost:4799';

async function call<T>(method: string, path: string, body?: unknown, seconds = 60): Promise<T> {
  const r = await fetch(DRIVER + path, { method, ...(body ? { body: JSON.stringify(body) } : {}), headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(path === '/session' ? 300_000 : seconds * 1000) });
  if (path === '/session') console.log('session answered after', Math.round(performance.now() / 1000), 's');
  const { value } = await r.json() as { value: T & { error?: string; message?: string } };
  if (value?.error) throw new Error(`${value.error}: ${value.message}`);
  return value;
}
/** Milliseconds lost by the driver, while the clock inside the page went on. */
let silent = 0;
async function until(what: string, test: () => Promise<boolean>, seconds: number) {
  // The time the driver keeps silent while the page itself goes on is not the page's time (D248). At most four times the limit in all.
  const start = Date.now(), quiet = silent;
  let last: unknown;
  while (Date.now() - start < Math.min(4 * seconds * 1000, seconds * 1000 + silent - quiet)) {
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
  /** The longest time the page did not move since the last question, from a clock inside the page. No clock yet: the page is held responsible. */
  const gap = () => call<number>('POST', `${session}/execute/sync`, { script: "const c = window.__clock; if (!c) { const n = window.__clock = { last: performance.now(), most: 0 }; setInterval(() => { const t = performance.now(); n.most = Math.max(n.most, t - n.last - 100); n.last = t; }, 100); return 9999; } const now = performance.now(), m = Math.max(c.most, now - c.last - 100); c.most = 0; c.last = now; return m / 1000;", args: [] }, 120).catch(() => 9999);
  const js = async <T>(script: string): Promise<T> => { const t = performance.now(); try { return await call<T>('POST', `${session}/execute/sync`, { script, args: [] }); } finally { const s = (performance.now() - t) / 1000; if (s > 5) { const froze = await gap(); silent += Math.max(0, s - froze) * 1000; console.log(`     (an answer took ${Math.round(s)} s; the page itself stood still for ${froze.toFixed(1)} s at most)`); } } };
  about = () => js<string>("const r = performance.getEntriesByType('resource'); return JSON.stringify({ state: document.readyState, seconds: Math.round(performance.now() / 1000), clock: new Date().toString().slice(0, 33), words: document.querySelector('main')?.textContent?.slice(0, 160) ?? document.body?.textContent?.slice(0, 160), worker: navigator.serviceWorker?.controller?.state ?? 'none', files: r.length, last: Math.round(Math.max(0, ...r.map((x) => x.responseEnd)) / 1000) })");
  /** Pictures a second that this machine can show: tells a slow machine from a heavy app. */
  const pace = () => call<number>('POST', `${session}/execute/async`, { script: 'const done = arguments[0], t = performance.now(); let n = 0; const f = () => { n++; if (performance.now() - t < 3000) requestAnimationFrame(f); else done(Math.round((n * 10000) / (performance.now() - t)) / 10); }; requestAnimationFrame(f);', args: [] }).catch((e: unknown) => `none (${e instanceof Error ? e.message.slice(0, 80) : e})`);

  await call('POST', `${session}/url`, { url: 'about:blank' }, 120).catch(() => undefined); console.log('pictures a second, empty page:', await pace());
  // The very first page can freeze for more than a minute on GitHub's simulator. Only this start is patient: the checks below are not.
  await call('POST', `${session}/url`, { url: APP }, 240);
  await until('app saved on the device', () => js<boolean>("return /I am Zeus/.test(document.querySelector('main')?.textContent) && !!navigator.serviceWorker.controller"), 60); console.log('pictures a second, welcome page:', await pace());
  await gap(); for (const x of FIRST) { await until(x.what, () => js<boolean>(x.js), x.seconds); if (x.what === 'Home, with a plan') console.log('pictures a second, Home:', await pace()); }

  server.kill('SIGKILL');
  await until('server is really off', async () => fetch(APP).then(() => false, () => true), 15);
  await call('POST', `${session}/url`, { url: 'about:blank' });
  await call('POST', `${session}/url`, { url: APP });
  await gap(); for (const x of AGAIN) await until(x.what, () => js<boolean>(x.js), x.seconds);
  // The picture is a souvenir, not a check: a slow machine once needed more than 90 seconds for it, after every check had passed.
  try { picture(); console.log('ok   picture taken'); } catch { console.log('no picture this time: the simulator took too long'); }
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
