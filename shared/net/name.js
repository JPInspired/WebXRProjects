// Names shown in a class (on every headset's panels and the teacher's list): 3 to 12 characters, letters (any
// alphabet, so Greek and accented names work), numbers, spaces, hyphens, full stops and apostrophes. Anything else,
// including the < > & " characters a script would need and hidden or direction-flipping characters, is removed. A name with a rude word in it
// (English or Greek: rudeWords.js) is not shown to anyone: the child joins as 'Guest' and only the teacher is told what was typed (rudeName).
// Used when a name is typed, when it is stored, and again on every headset that receives one (never trust a name
// sent by another device).

import { isRude } from './rudeWords.js';

export const NAME_MIN = 3;
export const NAME_MAX = 12;

/** The name with only allowed characters, single spaces, at most NAME_MAX characters (may be too short: see validName). */
export function cleanName(raw) {
  return [...String(raw ?? '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} .'\-]/gu, '').replace(/\s+/g, ' ').trimStart()]
    .slice(0, NAME_MAX)
    .join('')
    .trim();
}

/** Is it a usable name (after cleaning)? */
export function validName(raw) {
  const n = cleanName(raw);
  return [...n].length >= NAME_MIN;
}

/** The cleaned name when it has a rude word in it (for the teacher's eyes only), else null. */
export function rudeName(raw) {
  const n = cleanName(raw);
  return [...n].length >= NAME_MIN && isRude(n) ? n : null;
}

/** What to tell someone whose name will not do (or null when it will). */
export function nameProblem(raw) {
  const n = cleanName(raw);
  if ([...n].length < NAME_MIN) return `Enter your name: ${NAME_MIN} to ${NAME_MAX} letters or numbers.`;
  return null;
}

/** A name ready to show: the cleaned name, or 'Guest' when it is too short. */
export function shownName(raw) {
  const n = cleanName(raw);
  return [...n].length >= NAME_MIN && !isRude(n) ? n : 'Guest';
}
