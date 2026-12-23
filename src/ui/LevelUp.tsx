// The level-up moment: the character comes forward, in light. One tap and life goes on.
import { useEffect, useRef } from 'preact/hooks';
import { Button, Medal, NAME } from './kit/index.tsx';
import { buzz, levels, useSignal } from './hooks.ts';

export function LevelUps() {
  const list = useSignal(levels), ref = useRef<HTMLDialogElement>(null), l = list[0], next = () => { levels.value = levels.value.slice(1); };
  useEffect(() => { const d = ref.current; if (!d) return; if (l && !d.open) { d.showModal(); buzz(30); } else if (!l && d.open) d.close(); }, [l]);
  return (
    <dialog ref={ref} class={`levelup t-${l?.who ?? 'zeus'}`} aria-label="Level up" onCancel={(e) => { e.preventDefault(); next(); }} onClick={next}>
      {l && <div key={`${l.who}${l.to}`} class="in"><div class="rays" /><div class="hero"><Medal who={l.who} state="proud" size={210} progress={1} /></div><p class="what">Level up</p><h2><span class="num">{l.to}</span></h2><p class="mid">{NAME[l.who]}, {l.rank}</p><p class="sub">{l.points.toLocaleString('en-GB').replace(/,/g, ' ')} points. Yours forever.</p><Button kind="primary" tone={l.who} large onClick={() => undefined}>Continue</Button></div>}
    </dialog>
  );
}
