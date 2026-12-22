import { render } from 'preact';
import { Lab } from './lab/Lab.tsx';
import './lab/lab.css';

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL });
}
render(<Lab />, document.getElementById('app')!);
