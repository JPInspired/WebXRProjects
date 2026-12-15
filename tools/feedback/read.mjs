// Reads the teachers' lesson ratings: fetches them from the relays, decrypts them with the owner's private key and prints
// the totals. Usage: node tools/feedback/read.mjs [path to private-key.jwk]
// The private key lives outside the project (Documents/InspiredXR/Feedback/private-key.jwk); never commit it.
import fs from 'node:fs';
import { webcrypto as c } from 'node:crypto';
import { NET_CONFIG } from '../../shared/net/config.js';
import { RATING_TAG } from '../../shared/feedback/rating.js';

const keyPath = process.argv[2] || 'C:/Users/Joao.Pedro/Documents/InspiredXR/Feedback/private-key.jwk';
const priv = await c.subtle.importKey('jwk', { ...JSON.parse(fs.readFileSync(keyPath, 'utf8')), key_ops: ['deriveKey'] }, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveKey']);
const unb64 = (s) => Uint8Array.from(Buffer.from(s, 'base64'));

async function decrypt(content) {
  const m = JSON.parse(content);
  const theirs = await c.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: m.k.x, y: m.k.y }, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const key = await c.subtle.deriveKey({ name: 'ECDH', public: theirs }, priv, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  return JSON.parse(new TextDecoder().decode(await c.subtle.decrypt({ name: 'AES-GCM', iv: unb64(m.iv) }, key, unb64(m.c))));
}

const events = new Map();
await Promise.all(NET_CONFIG.relayUrls.map((url) => new Promise((resolve) => {
  const ws = new WebSocket(url);
  const done = () => { try { ws.close(); } catch { /* closed */ } resolve(); };
  const timer = setTimeout(done, 10000);
  ws.onopen = () => ws.send(JSON.stringify(['REQ', 'r', { kinds: [30078], '#t': [RATING_TAG], limit: 500 }]));
  ws.onmessage = (m) => {
    const [type, , ev] = JSON.parse(m.data);
    if (type === 'EVENT') events.set(ev.id, ev);
    if (type === 'EOSE') { clearTimeout(timer); done(); }
  };
  ws.onerror = done;
})));

const rows = [];
for (const ev of events.values()) {
  try { rows.push(await decrypt(ev.content)); } catch { /* not ours or damaged: ignore */ }
}
rows.splice(0, rows.length, ...rows.filter((r) => !r.lesson.startsWith('test')));
rows.sort((a, b) => a.at.localeCompare(b.at));
console.log(`${rows.length} ratings\n`);
for (const r of rows) console.log(`${r.at.slice(0, 16).replace('T', ' ')}  ${String(r.stars).padStart(1)} ★  ${r.lesson}  (${r.device})`);
const by = {};
for (const r of rows) (by[r.lesson] ??= []).push(r.stars);
console.log('\nAverage per lesson:');
for (const [l, s] of Object.entries(by).sort()) console.log(`${l.padEnd(24)} ${(s.reduce((a, b) => a + b, 0) / s.length).toFixed(1)} from ${s.length}`);
