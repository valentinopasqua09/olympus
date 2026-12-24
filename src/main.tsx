import { render } from 'preact';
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
render(<App />, document.getElementById('app')!);
