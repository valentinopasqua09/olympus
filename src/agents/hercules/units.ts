// A height or a weight, the way people write it: 178, 1.78, 1m78, 5'10, 72 kg, 160 lb. When the unit is not sure, it asks instead of guessing.
export type Measured = { value: number; /** Not written like I store it: shown to be checked. */ read: boolean } | { ask: string } | null;
const tidy = (s: string): string => s.toLowerCase().replace(/,/g, '.').replace(/[’′]/g, "'").replace(/[”″]/g, '"').replace(/\s+/g, ' ').trim(), one = (x: number): number => Math.round(x * 10) / 10;
export function readHeight(text: string): Measured {
  const s = tidy(text); if (!s) return null; let m: RegExpExecArray | null, cm: number | null = null, plain = false;
  if ((m = /^(\d) ?m(?:etres?|eters?)? ?(\d{1,2})(?: ?cm)?$/.exec(s))) cm = Number(m[1]) * 100 + (m[2]!.length === 1 ? Number(m[2]) * 10 : Number(m[2]));
  else if ((m = /^(\d) ?(?:'|ft|feet|foot|pieds?) ?(\d{1,2})? ?(?:"|''|in|inch|inches|pouces?)?$/.exec(s))) cm = one((Number(m[1]) * 12 + Number(m[2] ?? 0)) * 2.54);
  else if ((m = /^(\d(?:\.\d+)?) ?m?(?:etres?|eters?)?$/.exec(s))) cm = one(Number(m[1]) * 100);
  else if ((m = /^(\d{2,3}(?:\.\d+)?) ?(cm)?$/.exec(s))) { cm = one(Number(m[1])); plain = true; }
  if (cm === null) return { ask: 'Write it like 178 or 1.78.' };
  if (cm < 100 || cm > 230) return { ask: /^\d{1,2}$/.test(s) ? 'Is that all? In centimetres, like 178.' : `${cm} cm? Check it. Like 178.` };
  return { value: cm, read: !plain };
}
export function readWeight(text: string): Measured {
  const s = tidy(text), m = /^(\d{1,3}(?:\.\d+)?) ?(kg|kgs|kilos?|k|lbs?|pounds?|st|stones?|g)?$/.exec(s); if (!s) return null; if (!m || m[2] === 'g') return { ask: 'Write it like 72 or 72.5.' };
  const n = Number(m[1]), unit = m[2] ?? '', kg = one(/^(lb|pound)/.test(unit) ? n * 0.45359237 : /^st/.test(unit) ? n * 6.35029 : n);
  if (kg < 30 || kg > 250) return { ask: `${kg} kg? Check it. Like 72.` };
  // Over 130 without any unit: often pounds.
  if (!unit && n >= 130) return { ask: 'In kilos? Write 140 kg, or 140 lb.' };
  return { value: kg, read: unit !== '' && !unit.startsWith('k') };
}
