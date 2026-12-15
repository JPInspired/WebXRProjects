// Reading the teachers' ratings (the owner only): fetches the encrypted messages from the relays and decrypts them with the
// owner's private key. Used by the owner's page (ratings/) and by tools/feedback/. The key is never sent anywhere.
import { NET_CONFIG } from '../net/config.js';
import { RATING_TAG } from './rating.js';

const subtle = () => globalThis.crypto.subtle;
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const ECDH = { name: 'ECDH', namedCurve: 'P-256' };

async function decrypt(priv, content) {
  const m = JSON.parse(content);
  const theirs = await subtle().importKey('jwk', { kty: 'EC', crv: 'P-256', x: m.k.x, y: m.k.y }, ECDH, false, []);
  const key = await subtle().deriveKey({ name: 'ECDH', public: theirs }, priv, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  return JSON.parse(new TextDecoder().decode(await subtle().decrypt({ name: 'AES-GCM', iv: unb64(m.iv) }, key, unb64(m.c))));
}

/** All ratings the relays still hold, oldest first: [{ lesson, stars, at, device }]. Test messages (lesson names starting "test") are left out. */
export async function fetchRatings(privateJwk) {
  const priv = await subtle().importKey('jwk', { ...privateJwk, key_ops: ['deriveKey'] }, ECDH, false, ['deriveKey']);
  const events = new Map();
  await Promise.all(NET_CONFIG.relayUrls.map((url) => new Promise((resolve) => {
    const ws = new WebSocket(url);
    const done = () => { clearTimeout(timer); try { ws.close(); } catch { /* closed */ } resolve(); };
    const timer = setTimeout(done, 10000);
    ws.onopen = () => ws.send(JSON.stringify(['REQ', 'r', { kinds: [30078], '#t': [RATING_TAG], limit: 500 }]));
    ws.onmessage = (m) => {
      const [type, , ev] = JSON.parse(m.data);
      if (type === 'EVENT') events.set(ev.id, ev);
      if (type === 'EOSE') done();
    };
    ws.onerror = done;
  })));
  const rows = [];
  for (const ev of events.values()) {
    try { rows.push(await decrypt(priv, ev.content)); } catch { /* not ours or damaged: ignored */ }
  }
  return rows.filter((r) => !r.lesson.startsWith('test')).sort((a, b) => a.at.localeCompare(b.at));
}

/** { lesson: { n, avg, counts: [how many gave 0 … 5 stars] } } */
export function summarise(rows) {
  const by = {};
  for (const r of rows) {
    const s = (by[r.lesson] ??= { n: 0, total: 0, counts: [0, 0, 0, 0, 0, 0] });
    s.n++; s.total += r.stars; s.counts[r.stars]++;
  }
  for (const s of Object.values(by)) { s.avg = s.total / s.n; delete s.total; }
  return by;
}
