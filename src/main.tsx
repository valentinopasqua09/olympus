import { render } from 'preact';
import { App } from './ui/App.tsx';
import './ui/style/base.css';
import './ui/style/kit.css';
import './ui/style/frame.css';
import './ui/style/chart.css';
import './ui/style/day.css';
import './ui/style/agent.css';
import './ui/style/start.css';
import './ui/style/more.css';

try { const look = localStorage.getItem('olympus/look'); if (look === 'light' || look === 'dark') document.documentElement.dataset.look = look; } catch { /* no memory here: follow the device */ }
if ('serviceWorker' in navigator && import.meta.env.PROD) void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL });
render(<App />, document.getElementById('app')!);
