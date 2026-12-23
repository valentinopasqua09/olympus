// The answer of another AI, in the shapes AIs really use. The same four concepts each time.
import { describe, expect, it } from 'vitest';
import { promptFor, readConcepts } from '../../src/agents/job/import.ts';

const WANTED = [['Limits', 5, 3, 2, []], ['Derivatives', 5, 4, 2.5, ['Limits']], ['Taylor series', 3, 5, 3, ['Derivatives', 'Sequences']], ['Sequences', 2, 2, 1.5, []]];
const FORMATS: Record<string, string> = {
  'the exact format': `Limits | 5 | 3 | 2 | none\nDerivatives | 5 | 4 | 2.5 | Limits\nTaylor series | 3 | 5 | 3 | Derivatives, Sequences\nSequences | 2 | 2 | 1.5 | none`,
  'a sentence before and after': `Sure! Here is the list of concepts from your PDF:\n\nLimits | 5 | 3 | 2 | none\nDerivatives | 5 | 4 | 2.5 | Limits\nTaylor series | 3 | 5 | 3 | Derivatives, Sequences\nSequences | 2 | 2 | 1.5 | -\n\nLet me know if you want more detail!`,
  'a markdown table': `| Concept | Importance (/5) | Difficulty (/5) | Hours, estimated | Prerequisites |\n|---|:-:|:-:|---|---|\n| Limits | 5 | 3 | 2 | None |\n| **Derivatives** | 5 | 4 | 2.5 | Limits |\n| Taylor series | 3 | 5 | 3 | Derivatives, Sequences |\n| Sequences | 2 | 2 | 1.5 | None |`,
  'a table in another order': `| # | Notion | Difficulté | Importance | Prérequis | Temps estimé |\n|--|--|--|--|--|--|\n| 1 | Limits | 3 | 5 | aucun | 2h |\n| 2 | Derivatives | 4 | 5 | Limits | 2h30 |\n| 3 | Taylor series | 5 | 3 | Derivatives, Sequences | 3h |\n| 4 | Sequences | 2 | 2 | aucun | 1h30 |`,
  'a code block': "```\nLimits | 5 | 3 | 2 | none\nDerivatives | 5 | 4 | 2.5 | Limits\nTaylor series | 3 | 5 | 3 | Derivatives, Sequences\nSequences | 2 | 2 | 1.5 | none\n```",
  'bullets': `- Limits | 5 | 3 | 2 | none\n- Derivatives | 5 | 4 | 2.5 | Limits\n- Taylor series | 3 | 5 | 3 | Derivatives, Sequences\n- Sequences | 2 | 2 | 1.5 | none`,
  'numbers and units': `1. Limits | 5/5 | 3/5 | 2 hours | none\n2. Derivatives | 5/5 | 4/5 | 2.5 hours | Limits\n3. Taylor series | 3/5 | 5/5 | 3 hours | Derivatives and Sequences\n4. Sequences | 2/5 | 2/5 | 90 min | N/A`,
  'csv with a header': `concept,importance,difficulty,estimated hours,prerequisites\nLimits,5,3,2,none\nDerivatives,5,4,2.5,Limits\nTaylor series,3,5,3,"Derivatives, Sequences"\nSequences,2,2,1.5,`,
  'french csv': `Notion;Importance;Difficulté;Heures;Prérequis\nLimits;5;3;2;aucun\nDerivatives;5;4;2,5;Limits\nTaylor series;3;5;3;Derivatives, Sequences\nSequences;2;2;1,5;aucun`,
  'tabs': `Limits\t5\t3\t2\tnone\nDerivatives\t5\t4\t2.5\tLimits\nTaylor series\t3\t5\t3\tDerivatives, Sequences\nSequences\t2\t2\t1.5\tnone`,
  'json': '```json\n[{"concept":"Limits","importance":5,"difficulty":3,"estimated_hours":2,"prerequisites":[]},{"concept":"Derivatives","importance":5,"difficulty":4,"estimated_hours":2.5,"prerequisites":["Limits"]},{"concept":"Taylor series","importance":3,"difficulty":5,"estimated_hours":3,"prerequisites":["Derivatives","Sequences"]},{"concept":"Sequences","importance":2,"difficulty":2,"estimated_hours":1.5,"prerequisites":[]},]\n```',
  'json inside an object': '{"subject":"Maths","concepts":[{"name":"Limits","importance":"5","difficulty":"3","estimatedHours":"2h"},{"name":"Derivatives","importance":"5","difficulty":"4","estimatedHours":"2h30","prerequisites":"Limits"},{"name":"Taylor series","importance":"3","difficulty":"5","estimatedHours":"3h","prerequisites":"Derivatives, Sequences"},{"name":"Sequences","importance":"2","difficulty":"2","estimatedHours":"1h30"}]}',
  'labels in brackets': `* **Limits** (importance: 5, difficulty: 3, hours: 2, prerequisites: none)\n* **Derivatives** (importance: 5, difficulty: 4, hours: 2.5, prerequisites: Limits)\n* **Taylor series** (importance: 3, difficulty: 5, hours: 3, prerequisites: Derivatives, Sequences)\n* **Sequences** (importance: 2, difficulty: 2, hours: 1.5, prerequisites: none)`,
  'one block per concept': `### Limits\n- Importance: 5\n- Difficulty: 3\n- Estimated hours: 2\n- Prerequisites: none\n\n### Derivatives\n- Importance: 5\n- Difficulty: 4\n- Estimated hours: 2.5\n- Prerequisites: Limits\n\n### Taylor series\n- Importance: 3\n- Difficulty: 5\n- Estimated hours: 3\n- Prerequisites: Derivatives, Sequences\n\n### Sequences\n- Importance: 2\n- Difficulty: 2\n- Estimated hours: 1.5\n- Prerequisites: none`,
  'stars': `| Concept | Importance | Difficulty | Hours | Prerequisites |\n|---|---|---|---|---|\n| Limits | ★★★★★ | ★★★☆☆ | ~2 h | — |\n| Derivatives | ★★★★★ | ★★★★☆ | ~2.5 h | Limits |\n| Taylor series | ★★★☆☆ | ★★★★★ | ~3 h | Derivatives; Sequences |\n| Sequences | ★★☆☆☆ | ★★☆☆☆ | ~1.5 h | — |`,
  'words and ranges': `Limits | very high | medium | 1.5-2.5 h | none\nDerivatives | essential | hard | 2-3 h | Limits\nTaylor series | medium | very hard | 3 h | Derivatives, Sequences\nSequences | low | easy | 1-2 h | none`,
  'long dashes': `Limits — 5 — 3 — 2h — none\nDerivatives — 5 — 4 — 2h30 — Limits\nTaylor series — 3 — 5 — 3h — Derivatives, Sequences\nSequences — 2 — 2 — 1h30 — none`,
  'marks out of ten': `Limits | 10/10 | 6/10 | 2 | none\nDerivatives | 10/10 | 8/10 | 2.5 | Limits\nTaylor series | 6/10 | 10/10 | 3 | Derivatives, Sequences\nSequences | 4/10 | 4/10 | 1.5 | none`,
};
describe('concepts from another AI', () => {
  it('there are at least 15 formats', () => { expect(Object.keys(FORMATS).length).toBeGreaterThanOrEqual(15); });
  it.each(Object.entries(FORMATS))('%s', (_, text) => {
    const { drafts, ignored } = readConcepts(text);
    expect(drafts.map((d) => [d.title, d.importance, d.difficulty, d.hours, d.prerequisites])).toEqual(WANTED);
    expect(ignored).toEqual([]); expect(drafts.every((d) => !d.duplicate && !d.guessed.length)).toBe(true);
  });
  it('shows doubles, missing numbers and lines it could not read', () => {
    const { drafts, ignored } = readConcepts('Limits | 5 | 3 | 2 | none\nlimits | 4 | 3 | 1 | none\nIntégrales | 4 | | | \nWaves | 3 | 3 | 1 | none\n12 | 3 | 4 | 5 | 6', ['Waves']);
    expect(drafts.map((d) => d.duplicate)).toEqual([null, 'Limits', null, 'Waves']);
    expect(drafts[2]).toMatchObject({ title: 'Intégrales', importance: 4, difficulty: 3, hours: null, guessed: ['difficulty', 'hours'] }); expect(ignored).toHaveLength(1);
  });
  it('garbage gives nothing, and never crashes', () => { for (const t of ['', 'I cannot read this PDF.', '{"a":', '|||||', '```', 'a\nb\nc', '\u0000|\u0000|']) expect(readConcepts(t).drafts).toEqual([]); });
  it('the prompt asks for the exact format', () => { expect(readConcepts(promptFor('physics').split('\n').at(-1)!).drafts).toMatchObject([{ title: 'Derivatives', importance: 5, difficulty: 3, hours: 2.5, prerequisites: ['Limits', 'Functions'] }]); });
  it('a lesson with "and" or a comma in its name keeps its links', () => {
    const l = readConcepts('Acids and bases | 4 | 3 | 2 | none\nEnergy, work and power | 5 | 3 | 2 | none\nLimits | 3 | 2 | 1 | none\nKinetics | 4 | 3 | 2 | Acids and bases, Limits and Energy, work and power', ['Vectors & matrices']).drafts;
    expect(l.at(-1)!.prerequisites).toEqual(['Acids and bases', 'Limits', 'Energy, work and power']);
    expect(readConcepts(JSON.stringify([{ title: 'Rotations', importance: 4, difficulty: 3, hours: 2, prerequisites: ['Vectors & Matrices', 'Angles and arcs'] }]), ['Vectors & matrices']).drafts[0]!.prerequisites).toEqual(['Vectors & matrices', 'Angles', 'arcs']);
  });
});
