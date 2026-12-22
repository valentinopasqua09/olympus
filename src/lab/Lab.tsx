import { useEffect, useState } from 'preact/hooks';
import { BACKEND_URL } from '../config.ts';
import { checkSync, preparePush, schedulePush } from './checks.ts';

type State = 'wait' | 'ok' | 'bad' | 'todo';
const installed = matchMedia('(display-mode: standalone)').matches;

function Row(props: { state: State; title: string; detail: string }) {
  return (
    <li class={`row ${props.state}`} data-state={props.state}>
      <i aria-hidden="true" />
      <div><b>{props.title}</b><span>{props.detail}</span></div>
    </li>
  );
}

// Remembers the last result, so the dots stay green after reopening.
const SAVED = 'olympus-lab-2';
const saved = JSON.parse(localStorage.getItem(SAVED) ?? '{}') as { sync?: [State, string]; push?: [State, string] };
const remember = (part: typeof saved) => localStorage.setItem(SAVED, JSON.stringify(Object.assign(saved, part)));

const message = (e: unknown) => (e instanceof Error ? e.message : 'Unknown problem.');

export function Lab() {
  const [offline, setOffline] = useState<State>('wait');
  const [sync, setSync] = useState<[State, string]>(saved.sync ?? ['todo', 'Tap the button below']);
  const [push, setPush] = useState<[State, string]>(saved.push ?? ['todo', 'Tap the button below']);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (import.meta.env.PROD) void navigator.serviceWorker?.ready.then(() => setOffline('ok'));
    if (!BACKEND_URL) { setSync(['todo', 'Server not connected yet']); return; }
    preparePush().catch(() => undefined);
  }, []);

  const tap = async () => {
    setBusy(true);
    // The permission request must stay first: iPhone only accepts it directly after a tap.
    try {
      const at = await schedulePush();
      const time = at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setPush(['ok', `Coming around ${time}. Close the app and wait 2 minutes.`]);
      remember({ push: ['ok', `Sent for ${time}`] });
    } catch (e) { setPush(['bad', message(e)]); }
    // Installed app only: a simple visitor must not use up a sync space.
    if (installed) {
      setSync(['wait', 'Testing...']);
      try { await checkSync(); setSync(['ok', 'Encrypted, sent, read back']); remember({ sync: ['ok', 'Encrypted, sent, read back'] }); } catch (e) { setSync(['bad', message(e)]); }
    }
    setBusy(false);
  };

  return (
    <main>
      <img src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" width="112" height="112" />
      <h1>Olympus</h1>
      <p>Technical test 2</p>
      <ul>
        <Row state={installed ? 'ok' : 'todo'} title="On the Home Screen" detail={installed ? 'Installed' : 'Share, then Add to Home Screen'} />
        <Row state={offline} title="Works offline" detail={offline === 'ok' ? 'Saved on this device' : 'Saving...'} />
        <Row state={sync[0]} title="Encrypted sync" detail={sync[1]} />
        <Row state={push[0]} title="Notification" detail={push[1]} />
      </ul>
      <button type="button" disabled={busy || !installed || !BACKEND_URL} onClick={tap}>{busy ? 'One moment...' : installed ? 'Start the test' : 'Add to Home Screen first'}</button>
    </main>
  );
}
