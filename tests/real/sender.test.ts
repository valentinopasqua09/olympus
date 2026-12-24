// The program that sends the calls exists only on the real server.
import { expect, it } from 'vitest';
import { BACKEND_KEY, BACKEND_URL } from '../../src/config.ts';

it('refuses a stranger who calls the sender', async () => {
  const headers = { apikey: BACKEND_KEY, 'Content-Type': 'application/json', 'x-olympus-cron': 'guess' };
  const r = await fetch(`${BACKEND_URL}/functions/v1/send-push`, { method: 'POST', headers });
  expect([401, 403]).toContain(r.status);
});
