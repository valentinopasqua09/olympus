import { describe, expect, it } from 'vitest';
import { b64u, createVapid, encryptPayload, isPushService, unb64u, vapidHeader } from '../../supabase/functions/send-push/webpush.ts';

describe('web push', () => {
  it('matches the official RFC 8291 example, byte for byte', async () => {
    const pub = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8';
    const raw = unb64u(pub);
    const jwk = { kty: 'EC', crv: 'P-256', x: b64u(raw.slice(1, 33)), y: b64u(raw.slice(33)) };
    const curve = { name: 'ECDH', namedCurve: 'P-256' };
    const keys = {
      publicKey: await crypto.subtle.importKey('jwk', jwk, curve, true, []),
      privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, curve, false, ['deriveBits']),
    };
    const out = await encryptPayload({
      endpoint: '', auth: 'BTBZMqHH6r4Tts7J_aSIgg',
      p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
    }, new TextEncoder().encode('When I grow up, I want to be a watermelon'), { salt: unb64u('DGv6ra1nlYgDCS1FRnbzlw'), keys });
    expect(b64u(out)).toBe('DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
  });
  it('signs a valid VAPID header', async () => {
    const vapid = await createVapid();
    const header = await vapidHeader('https://web.push.apple.com/abc', vapid, 'https://example.test/', 1_700_000_000_000);
    const [, h, p, s, k] = header.match(/^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/)!;
    expect(k).toBe(vapid.publicKey);
    expect(JSON.parse(new TextDecoder().decode(unb64u(p!)))).toEqual({ aud: 'https://web.push.apple.com', exp: 1_700_043_200, sub: 'https://example.test/' });
    const key = await crypto.subtle.importKey('raw', unb64u(k!), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, unb64u(s!), new TextEncoder().encode(`${h}.${p}`))).toBe(true);
  });
  it('contacts only real push services', () => {
    for (const ok of ['https://web.push.apple.com/x', 'https://fcm.googleapis.com/fcm/send/x']) expect(isPushService(ok)).toBe(true);
    for (const bad of ['http://web.push.apple.com/x', 'https://push.apple.com.evil.test/', 'https://evil.test/', 'https://127.0.0.1/', 'x']) expect(isPushService(bad)).toBe(false);
  });
});
