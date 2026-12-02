// A brake on guessing class codes: after 5 failed attempts to enter a class, the next tries are refused for 5 minutes.
// An attempt fails when no class answers to the code (or this headset was removed from it). Mistyped codes and names are
// not counted. A good entry clears the count. It is kept on this device (it survives reloading the page).
//
// This slows guessing down; it cannot stop someone who clears their browser's data or uses a fresh browser, because the
// site has no server of its own to count attempts. The real protection is the long, unguessable code (shared/net/code.js).

const KEY = 'webxr-classes:join-gate';
export const MAX_FAILS = 5;
export const BLOCK_MS = 5 * 60 * 1000;
const FORGET_MS = 10 * 60 * 1000; // failures older than this are forgotten

const read = () => {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; }
};
const write = (v) => {
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* not remembered: fine */ }
};

export const joinGate = {
  /** { blocked, secs }: whether entering is refused right now, and for how many more seconds. */
  check() {
    const s = read();
    const left = (s.until ?? 0) - Date.now();
    if (left > 0) return { blocked: true, secs: Math.ceil(left / 1000) };
    return { blocked: false, secs: 0 };
  },
  /** Count a failed attempt; the fifth starts the block. Returns the state afterwards. */
  fail() {
    const now = Date.now();
    let s = read();
    if ((s.until ?? 0) <= now && s.until) s = {}; // a block that has ended starts afresh
    if (s.last && now - s.last > FORGET_MS) s = {};
    s.n = (s.n ?? 0) + 1;
    s.last = now;
    if (s.n >= MAX_FAILS) {
      s.until = now + BLOCK_MS;
      s.n = 0;
    }
    write(s);
    return joinGate.check();
  },
  /** A good entry: forget the failures. */
  ok() {
    write({});
  },
};

/** "4 minutes", "1 minute", "40 seconds". */
export function waitText(secs) {
  return secs >= 60 ? `${Math.ceil(secs / 60)} minute${Math.ceil(secs / 60) === 1 ? '' : 's'}` : `${secs} second${secs === 1 ? '' : 's'}`;
}
