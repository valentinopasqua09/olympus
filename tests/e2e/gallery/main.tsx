// Every character in every state, to look at them. Only for tests: never in the app.
import { render } from 'preact';
import { BodyMap, Hercules, Job, Life, Lightning, Money, Zeus, type State } from '../../../src/ui/art/index.ts';
const STATES: State[] = ['calm', 'proud', 'worried', 'speaking'], what = new URLSearchParams(location.search).get('show') ?? 'all', dark = location.search.includes('dark');
Object.assign(document.body.style, { margin: '0', padding: '16px', background: dark ? 'linear-gradient(#0a0f2e,#232a63)' : 'linear-gradient(#8ecbff,#f4faff)', display: 'flex', flexWrap: 'wrap', gap: '14px' });
const box = { width: '230px', height: '230px', borderRadius: '50%', overflow: 'hidden', background: dark ? '#1b2250' : '#fff' } as const;
const on = (n: string) => what === 'all' || what === n;
render(<>
  {on('zeus') && STATES.map((s) => <div key={s} style={{ position: "relative", width: "420px", height: "420px" }}><div style={{ position: "absolute", inset: "0" }}><Lightning state={s} size={420} /></div><div style={{ position: "absolute", inset: "0" }}><Zeus alive state={s} size={420} /></div></div>)}{on("zeus") && STATES.map((s) => <Zeus key={s} state={s} size={120} />)}{on("zeus") && <><Zeus size={56} /><Zeus size={32} /><Zeus size={240} heart /></>}
  {on('money') && STATES.map((s) => <div key={s} style={box}><Money state={s} size={230} /></div>)}
  {on('job') && STATES.map((s) => <div key={s} style={{ ...box, borderRadius: '30px' }}><Job state={s} size={230} /></div>)}
  {on('hercules') && STATES.map((s) => <div key={s} style={box}><Hercules state={s} size={230} /></div>)}
  {on('body') && (['front', 'back'] as const).map((s) => <BodyMap key={s} side={s} height={620} label={s} paint={(m) => (m === 'chest' || m === 'back' ? { fill: '#dc2f63aa' } : m === 'thighs' ? { fill: '#1d743088' } : {})} />)}
  {on('life') && [0, 5.5, 6.8, 9, 13, 17.5, 19.6, 21].map((h) => <div key={h} style={{ width: '300px', height: '225px', overflow: 'hidden', borderRadius: '18px' }}><Life wide hour={h} class="w" /></div>)}
  {on('life') && STATES.map((s) => <div key={s} style={box}><Life state={s} size={230} hour={10} /></div>)}
</>, document.getElementById('app')!);
Object.assign(document.getElementById('app')!.style, { display: 'flex', flexWrap: 'wrap', gap: '14px' });
