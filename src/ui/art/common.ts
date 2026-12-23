// Shared by the five characters. All of them are drawn here, by hand, in SVG: no picture, no emoji, nothing copied.
import { useId } from 'preact/hooks';
export type State = 'calm' | 'proud' | 'worried' | 'speaking';
export interface ArtProps { state?: State; /** In pixels. */ size?: number | string; class?: string; /** Said by a screen reader. Empty: only decoration. */ label?: string }
/** Two drawings on the same page must never share a gradient name. */
export function useNames(): (name: string) => string { const id = useId().replace(/[^a-zA-Z0-9]/g, ''); return (name) => `${name}-${id}`; }
export const a11y = (label?: string) => (label ? { role: 'img', 'aria-label': label } as const : { 'aria-hidden': true } as const);
