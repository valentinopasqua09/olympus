import { options, render } from 'preact';
import { note } from './app/report.ts';
import { updates } from './app/update.ts';
import { App } from './ui/App.tsx';
import { countOnce } from './ui/tap.ts';
import './ui/style/base.css';
import './ui/style/kit.css';
import './ui/style/frame.css';
import './ui/style/chart.css';
import './ui/style/day.css';
import './ui/style/agent.css';
import './ui/style/start.css';
import './ui/style/more.css';
import './ui/style/care.css';

try { const look = localStorage.getItem('olympus/look'); if (look === 'light' || look === 'dark') document.documentElement.dataset.look = look; } catch { /* no memory here: follow the device */ }
addEventListener('error', (e) => note('screen', e.error ?? new Error(e.message), Date.now())); addEventListener('unhandledrejection', (e) => note('promise', e.reason, Date.now()));
if (import.meta.env.PROD) void updates.start(`${import.meta.env.BASE_URL}sw.js`, import.meta.env.BASE_URL).catch((e: unknown) => note('update', e, Date.now()));
countOnce(document);
// A browser from before May 2024 knows neither my colours nor the compression of the sync: one clear sentence instead of an ugly, half broken screen.
// "1 h 30" and "45 min" never break in the middle, on any screen.
const whole = (x: unknown): unknown => (typeof x === 'string' ? x.replace(/(\d) (h|min|km|kg)\b(?: (?=\d\d\b))?/g, (all) => all.replace(/ /g, '\u00a0')) : Array.isArray(x) ? x.map(whole) : x), before = options.vnode;
options.vnode = (v) => { const p = v.props as { children?: unknown }; if (typeof v.type === 'string' && p.children !== undefined) p.children = whole(p.children); before?.(v); };
const able = CSS.supports('color', 'light-dark(#fff, #000)') && 'CompressionStream' in window;
render(able ? <App /> : <main class="tooold"><h1>This device needs an update</h1><p>Olympus needs iOS 17.5, macOS Sonoma 14.5, or newer. Open Settings, General, Software Update.</p><p>Nothing you wrote here is lost.</p></main>, document.getElementById('app')!);
