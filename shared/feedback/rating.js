// A teacher's star rating of a lesson, sent to the owner and to nobody else.
//
//  • The rating (lesson, stars, date) is encrypted in the browser to the owner's public key (publicKey.js; ECDH P-256 and
//    AES-GCM from WebCrypto), so the relays that carry it, and anyone watching them, cannot read it.
//  • It travels as a small Nostr message through the same public relays the classes use (shared/net/config.js), signed by
//    a throw-away key made for that one message. Nothing is stored on the device and nothing identifies the sender.
//  • The owner reads the ratings with tools/feedback/read.mjs, using the private key that stays outside the project.
// Only a verified class teacher is asked (LessonApp.leaveLesson). This is best effort: with no connection it is lost.

import { NET_CONFIG } from '../net/config.js';
import { FEEDBACK_PUBLIC_KEY } from './publicKey.js';

export const RATING_TAG = 'jpi-rating-v1';
const KIND = 30078; // application data that relays keep
const WAIT_MS = 5000;

const subtle = () => globalThis.crypto.subtle;
const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b)));
const sha256 = async (...parts) => {
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return new Uint8Array(await subtle().digest('SHA-256', all));
};

// ───────────── BIP-340 Schnorr signatures on secp256k1 (what Nostr relays check; WebCrypto has no such curve) ─────────────

const P = 2n ** 256n - 2n ** 32n - 977n;
const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const G = [0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n, 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n];
const mod = (a, m = P) => ((a % m) + m) % m;

function inv(a, m = P) {
  let [r0, r1, s0, s1] = [mod(a, m), m, 1n, 0n];
  while (r1) { const q = r0 / r1; [r0, r1, s0, s1] = [r1, r0 - q * r1, s1, s0 - q * s1]; }
  return mod(s0, m);
}

function add(a, b) {
  if (!a) return b;
  if (!b) return a;
  if (a[0] === b[0]) {
    if (a[1] !== b[1]) return null;
    const l = mod(3n * a[0] * a[0] * inv(2n * a[1]));
    const x = mod(l * l - 2n * a[0]);
    return [x, mod(l * (a[0] - x) - a[1])];
  }
  const l = mod((b[1] - a[1]) * inv(b[0] - a[0]));
  const x = mod(l * l - a[0] - b[0]);
  return [x, mod(l * (a[0] - x) - a[1])];
}

function mul(point, k) {
  let r = null;
  let q = point;
  for (; k > 0n; k >>= 1n) { if (k & 1n) r = add(r, q); q = add(q, q); }
  return r;
}

const toBytes = (n) => Uint8Array.from(n.toString(16).padStart(64, '0').match(/../g), (h) => parseInt(h, 16));
const toInt = (b) => BigInt('0x' + hex(b));
const tagged = async (tag, ...parts) => { const t = await sha256(enc.encode(tag)); return sha256(t, t, ...parts); };

/** The 32-byte x-only public key (hex) for a secret key. */
export function publicKeyOf(secret) {
  return hex(toBytes(mul(G, toInt(secret))[0]));
}

/** A BIP-340 signature (64 bytes) of a 32-byte message. */
export async function schnorrSign(msg, secret, aux = crypto.getRandomValues(new Uint8Array(32))) {
  const d0 = toInt(secret);
  const point = mul(G, d0);
  const d = point[1] % 2n === 0n ? d0 : N - d0;
  const px = toBytes(point[0]);
  const t = toBytes(d ^ toInt(await tagged('BIP0340/aux', aux)));
  const k0 = mod(toInt(await tagged('BIP0340/nonce', t, px, msg)), N);
  const r = mul(G, k0);
  const k = r[1] % 2n === 0n ? k0 : N - k0;
  const rx = toBytes(r[0]);
  const e = mod(toInt(await tagged('BIP0340/challenge', rx, px, msg)), N);
  const sig = new Uint8Array(64);
  sig.set(rx);
  sig.set(toBytes(mod(k + e * d, N)), 32);
  return sig;
}

// ───────────── encrypting to the owner ─────────────

/** Encrypts text to a public key (ECDH P-256 with a fresh key, then AES-GCM). Returns text safe to put in a message. */
export async function encryptFor(publicJwk, text) {
  const ephemeral = await subtle().generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey']);
  const theirs = await subtle().importKey('jwk', publicJwk, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const key = await subtle().deriveKey({ name: 'ECDH', public: theirs }, ephemeral.privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = await subtle().encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text));
  const from = await subtle().exportKey('jwk', ephemeral.publicKey);
  return JSON.stringify({ v: 1, k: { x: from.x, y: from.y }, iv: b64(iv), c: b64(body) });
}

// ───────────── sending ─────────────

/** Sends one event to the relays; true once any relay accepts it. */
function publish(event) {
  return new Promise((resolve) => {
    const sockets = [];
    let open = NET_CONFIG.relayUrls.length;
    const finish = (ok) => { clearTimeout(timer); sockets.forEach((s) => { try { s.close(); } catch { /* already closed */ } }); resolve(ok); };
    const timer = setTimeout(() => finish(false), WAIT_MS);
    for (const url of NET_CONFIG.relayUrls) {
      let ws;
      try { ws = new WebSocket(url); } catch { if (--open === 0) finish(false); continue; }
      sockets.push(ws);
      ws.onopen = () => ws.send(JSON.stringify(['EVENT', event]));
      ws.onmessage = (m) => {
        try { const [type, id, ok] = JSON.parse(m.data); if (type === 'OK' && id === event.id && ok) finish(true); } catch { /* not for us */ }
      };
      ws.onerror = ws.onclose = () => { if (--open === 0) finish(false); };
    }
  });
}

/** Builds the signed, encrypted message for a rating (separate from sending so it can be tested). */
export async function ratingEvent({ lesson, stars }) {
  const secret = crypto.getRandomValues(new Uint8Array(32));
  const rating = { lesson, stars, at: new Date().toISOString(), device: navigator.xr ? 'xr-capable' : 'screen' };
  const event = {
    pubkey: publicKeyOf(secret),
    created_at: Math.floor(Date.now() / 1000),
    kind: KIND,
    tags: [['d', hex(crypto.getRandomValues(new Uint8Array(8)))], ['t', RATING_TAG]],
    content: await encryptFor(FEEDBACK_PUBLIC_KEY, JSON.stringify(rating)),
  };
  event.id = hex(await sha256(enc.encode(JSON.stringify([0, event.pubkey, event.created_at, event.kind, event.tags, event.content]))));
  event.sig = hex(await schnorrSign(Uint8Array.from(event.id.match(/../g), (h) => parseInt(h, 16)), secret));
  return event;
}

/** Sends a rating (stars 0 to 5) of a lesson to the owner. Resolves true if a relay took it, false if not. Never throws. */
export async function sendRating(rating) {
  try {
    return await publish(await ratingEvent(rating));
  } catch (e) {
    console.warn('Rating not sent:', e.message);
    return false;
  }
}
