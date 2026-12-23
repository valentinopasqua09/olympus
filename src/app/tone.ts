// Which of the five colours a thing wears.
import type { Activity, Agent } from '../core/model/kinds.ts';
export type Tone = Agent | 'zeus' | 'bad' | 'plain';
const TONE: Partial<Record<Activity, Tone>> = { study: 'job', anki: 'job', sport: 'hercules', business: 'money', hobby: 'life', social: 'life', family: 'life', scrolling: 'bad', 'video-games': 'bad', alcohol: 'bad', masturbation: 'bad' };
export const toneOf = (a: Activity): Tone => TONE[a] ?? 'plain';
