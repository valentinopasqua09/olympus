// Called every minute by the database. Sends the notifications that are due.
// It cannot read them: the text is encrypted on the owner's device.
import {
  createVapid, encryptPayload, isPushService, vapidHeader, type Subscription, type Vapid,
} from './webpush.ts';

interface Due { id: string; space_id: string; body: string; subs: (Subscription & { device_id: string })[] }

// Supabase gives the function a private server key, in the new format or the old one.
const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, string>;
const serverKey = keys.default ?? Object.values(keys)[0] ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const headers: Record<string, string> = { apikey: serverKey, 'Content-Type': 'application/json' };
if (serverKey.startsWith('eyJ')) headers.Authorization = `Bearer ${serverKey}`;

async function rpc<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const response = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/${name}`, {
    method: 'POST', headers, body: JSON.stringify(args),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  return (text ? JSON.parse(text) : undefined) as T;
}

Deno.serve(async (request) => {
  const secret = request.headers.get('x-olympus-cron') ?? '';
  if (!await rpc<boolean>('srv_check_cron', { p_secret: secret })) return new Response('no', { status: 403 });

  let config = await rpc<{ vapid: Vapid | null; subject: string }>('srv_push_config');
  if (!config.vapid) {
    await rpc('srv_init_vapid', { p_vapid: await createVapid() });
    config = await rpc('srv_push_config');
  }
  const vapid = config.vapid!;
  const due = await rpc<Due[]>('srv_claim_due');
  let sent = 0;

  for (const item of due) {
    const payload = new TextEncoder().encode(JSON.stringify({ id: item.id, space: item.space_id, body: item.body }));
    let delivered = item.subs.length === 0;
    for (const sub of item.subs) {
      if (!isPushService(sub.endpoint)) continue;
      try {
        const response = await fetch(sub.endpoint, {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(10_000),
          headers: {
            Authorization: await vapidHeader(sub.endpoint, vapid, config.subject, Date.now()),
            'Content-Encoding': 'aes128gcm',
            'Content-Type': 'application/octet-stream',
            TTL: '1800',
            Urgency: 'high',
          },
          body: await encryptPayload(sub, payload),
        });
        if (response.ok) { delivered = true; sent++; }
        else if (response.status === 404 || response.status === 410) {
          await rpc('srv_drop_sub', { p_space: item.space_id, p_device: sub.device_id, p_endpoint: sub.endpoint });
        } else console.error('push refused', response.status);
        await response.body?.cancel();
      } catch (error) {
        console.error('push failed', error instanceof Error ? error.name : 'unknown');
      }
    }
    if (delivered) await rpc('srv_mark_sent', { p_space: item.space_id, p_id: item.id });
  }
  return Response.json({ due: due.length, sent });
});
