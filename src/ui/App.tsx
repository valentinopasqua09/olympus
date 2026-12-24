// The frame: the sky, the way from one screen to another, the messages, the level-up moment.
import { useEffect } from 'preact/hooks';
import { client } from '../app/client.ts';
import type { ViewOf } from '../app/views/index.ts';
import { AGENTS } from '../core/model/kinds.ts';
import { Icon, Medal, NAME, Toasts, type IconName } from './kit/index.tsx';
import { go, useOnline, useRoute, useSignal, useView, useWide } from './hooks.ts';
import { sync } from '../app/sync.ts';
import { alerts, checks, startCare } from './care.ts';
import { LevelUps } from './LevelUp.tsx';
import { Sky } from './Sky.tsx';
import { HerculesScreen } from './screens/Hercules.tsx';
import { HomeScreen } from './screens/Home.tsx';
import { JobScreen } from './screens/Job.tsx';
import { LifeScreen } from './screens/Life.tsx';
import { MoneyScreen } from './screens/Money.tsx';
import { InboxScreen } from './screens/Inbox.tsx';
import { PlanScreen } from './screens/Plan.tsx';
import { ReportsScreen } from './screens/Reports.tsx';
import { SettingsScreen } from './screens/Settings.tsx';
import { StartScreen } from './screens/Start.tsx';
import { TellScreen } from './screens/Tell.tsx';

const TABS: [to: string, name: string, icon: IconName, places: string[]][] = [['#/', 'Home', 'home', ['', 'job', 'money', 'hercules', 'life', 'settings']], ['#/plan', 'Plan', 'plan', ['plan']], ['#/tell', 'Tell', 'spark', ['tell']], ['#/reports', 'Reports', 'chart', ['reports']], ['#/inbox', 'Inbox', 'bell', ['inbox']]];
const Red = ({ n }: { n: number }) => (n > 0 ? <i class="red" role="status"><span class="hide">{n} new</span></i> : null);

function Tabs({ here, home }: { here: string; home: ViewOf<'home'> | null }) {
  return <nav class="tabs" aria-label="Main">{TABS.map(([to, name, icon, places]) => <a key={to} href={to} class={icon === 'spark' ? 'tell' : ''} aria-current={places.includes(here) ? 'page' : undefined}>{icon === 'spark' ? <span class="orb"><Icon name="spark" size={30} /></span> : <span class="ico"><Icon name={icon} size={25} />{icon === 'bell' && <Red n={home?.unread ?? 0} />}</span>}<small>{name}</small></a>)}</nav>;
}
function Side({ here, home }: { here: string; home: ViewOf<'home'> | null }) {
  const bad = alerts(useSignal(checks)).length;
  const item = (to: string, name: string, icon: IconName, place: string) => <a key={to} href={to} class="nav" aria-current={here === place ? 'page' : undefined}><span class="ico"><Icon name={icon} />{icon === 'bell' && <Red n={home?.unread ?? 0} />}{icon === 'gear' && <Red n={bad} />}</span>{name}</a>;
  return (
    <nav class="side" aria-label="Main">
      <a href="#/" class="brand"><Medal who="zeus" size={46} {...(home ? { level: home.zeus.level, progress: home.zeus.progress } : {})} /><span><b>Olympus</b>{home && home.streak.days > 0 && <small><Icon name="flame" size={14} /> {home.streak.days} in a row</small>}</span></a>
      <a href="#/tell" class="btn primary t-zeus wide" aria-current={here === 'tell' ? 'page' : undefined}><Icon name="spark" size={20} />Tell my day</a>
      <div>{item('#/', 'Home', 'home', '')}{item('#/plan', 'Plan', 'plan', 'plan')}{item('#/reports', 'Reports', 'chart', 'reports')}{item('#/inbox', 'Inbox', 'bell', 'inbox')}</div>
      <div>{AGENTS.map((a) => { const x = home?.agents.find((y) => y.agent === a); return <a key={a} href={`#/${a}`} class={`nav who t-${a}`} aria-current={here === a ? 'page' : undefined}><Medal who={a} size={38} progress={x?.rank.progress ?? 0} state={x?.face ?? 'calm'} {...(home ? { hour: home.minute / 60 } : {})} /><span>{NAME[a]}{x && <small>Level {x.rank.level}</small>}</span>{x?.busy && <i class="todo" title="Something to do today" />}</a>; })}</div>
      <div class="last">{item('#/settings', 'Settings', 'gear', 'settings')}</div>
    </nav>
  );
}
export function App() {
  const [here = '', ...rest] = useRoute(), wide = useWide(), online = useOnline(), home = useView('home').data;
  // What my other device did comes first, but never for long: Zeus must not plan a day he does not know.
  useEffect(() => { const begin = async () => { await sync.first(2500).catch(() => undefined); await client.act({ do: 'open' }).catch(() => undefined); }; void sync.start().then(begin, begin); startCare(); const wake = () => { if (!document.hidden) void begin(); }; document.addEventListener('visibilitychange', wake); return () => document.removeEventListener('visibilitychange', wake); }, []);
  useEffect(() => { scrollTo(0, 0); /* A fast finger may already be in a field of the new screen: it keeps it. */ if (!document.activeElement?.closest('main input, main textarea')) document.getElementById('main')?.focus({ preventScroll: true }); }, [here, rest[0]]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.metaKey || e.ctrlKey || e.altKey || (e.target as Element).closest('input, textarea, select, dialog')) return; const to = { h: '#/', t: '#/tell', p: '#/plan', r: '#/reports', i: '#/inbox', ',': '#/settings' }[e.key]; if (to) { e.preventDefault(); go(to); } };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, []);
  /** The tutorial has the whole screen. It opens by itself when nobody has told me who they are yet. */ const scene = here === 'start' || (here === '' && home !== null && !home.ready);
  const screen = scene ? <StartScreen step={rest[0]} alone={rest[1] === 'one'} /> : here === 'plan' ? <PlanScreen day={rest[0]} /> : here === 'tell' ? <TellScreen day={rest[0]} /> : here === 'job' ? <JobScreen subject={rest[0]} /> : here === 'money' ? <MoneyScreen business={rest[0]} /> : here === 'hercules' ? <HerculesScreen /> : here === 'life' ? <LifeScreen /> : here === 'reports' ? <ReportsScreen span={rest[0]} at={rest[1]} /> : here === 'inbox' ? <InboxScreen /> : here === 'settings' ? <SettingsScreen page={rest[0]} /> : <HomeScreen />;
  return <><Sky />{wide && !scene && <Side here={here} home={home} />}<main id="main" tabIndex={-1} class={`page p-${here || 'home'}${scene ? ' scene-on' : ''}`}>{!online && <p class="offline"><Icon name="nocloud" size={18} />Offline. Everything still works and is saved here.</p>}{screen}</main>{!wide && !scene && <Tabs here={here} home={home} />}<Toasts /><LevelUps /></>;
}
