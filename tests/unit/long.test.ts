// A length I said is never cut to make room for something Zeus only guessed.
import { expect, it } from 'vitest';
import { EMPTY_CONTEXT } from '../../src/parser/context.ts';
import { understand } from '../../src/parser/understand.ts';

it.each([["révisé l'info, appelé ma mère de 8h à 8h30, puis maths 1h30 ensuite physique de 10h à 10h30", 'maths', 90], ['gym from 8 to 9, maths 2h, guitar, physics from 10 to 11', 'maths', 120], ['maths 1h30, physics from 9 to 10', 'maths', 90]])('%s', (text, subject, minutes) => {
  const b = understand([{ text, writtenAt: 1420 }], EMPTY_CONTEXT).blocks.find((x) => x.subject === subject)!; expect(b.end - b.start).toBe(minutes);
});
