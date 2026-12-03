// Words a child must not use as a name (shown to a whole class): English, Greek (in Greek letters and in Latin letters, "Greeklish").
// Used by name.js. A name is checked after it is tidied: lower case, accents off, digits read as the letters they stand for (sh1t),
// spaces and dots taken out (f u c k), and any letter may be repeated (fuuuck). The list is kept short and plain on purpose:
// a word that is also part of ordinary names or words (Scunthorpe, Grape, Class) goes in WHOLE, so it only counts when it is the whole
// name or a whole word of it. Add to either list as needed; an entry must be lower case, with no accents, and Greek final sigma as σ.

/** Anywhere in the name. */
const INSIDE = [
  // English
  'fuck', 'shit', 'bitch', 'bastard', 'asshole', 'arsehole', 'dickhead', 'wanker', 'twat', 'bollocks', 'piss', 'prick',
  'nigger', 'nigga', 'faggot', 'retard', 'spastic', 'whore', 'pussy', 'blowjob', 'handjob', 'jizz', 'cumshot', 'dildo', 'horny',
  'hitler', 'nazi', 'kkk', 'molest', 'paedo', 'pedo', 'porn', 'masturbat', 'rapist', 'terrorist',
  // Greek letters
  'πουτανα', 'πουτσο', 'μαλακα', 'μαλακι', 'γαμω', 'γαμησ', 'γαμιολ', 'αρχιδι', 'καριολ', 'πουστη', 'πουστ', 'βυζι', 'τσουλα', 'αδερφακι', 'ξεκωλ', 'μπουρδελ', 'γαμιεσαι', 'κερατα', 'πεος', 'παπαρι',
  // Greek in Latin letters
  'poutana', 'poutsa', 'poutso', 'malaka', 'malaki', 'gamiolis', 'gamisou', 'gamoto', 'arhidi', 'archidi', 'kariol', 'poustis', 'poustaki', 'tsoula', 'xekol', 'bourdel', 'gamiesai', 
];

/** Only as the whole name, or a whole word of it (they are also parts of ordinary names and words). */
const WHOLE = [
  'ass', 'arse', 'cunt', 'cunts', 'skata', 'mouni', 'σκατα', 'μουνι', 'κωλο', 'kolos', 'ασσ', 'dick', 'cock', 'cum', 'tit', 'tits', 'fag', 'slut', 'anus', 'sex', 'sexy', 'rape', 'penis', 'vagina', 'boob', 'boobs', 'nude', 'nudes', 'damn', 'crap', 'hell', 'gay', 'jew', 'paki', 'coon', 'dyke', 'homo', 'wtf', 'stfu', 'gamo', 'gamw', 'kolo', 'pidi', 'γαμω', 'κωλοσ',
];

const rx = (word) => new RegExp([...word].map((c) => `${c}+`).join(''), 'u'); // each letter may be repeated
const whole = (word) => new RegExp(`^${[...word].map((c) => `${c}+`).join('')}$`, 'u');

const INSIDE_RX = INSIDE.map(rx);
const WHOLE_RX = WHOLE.map(whole);

const DIGITS = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b' };

/** Is this (tidied) name, or a word of it, on the lists? */
export function isRude(name) {
  const plain = String(name ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ς/g, 'σ')
    .replace(/[0-9]/g, (d) => DIGITS[d] ?? d);
  const words = plain.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const joined = words.join('');
  if (!joined) return false;
  if (INSIDE_RX.some((r) => r.test(joined))) return true;
  return WHOLE_RX.some((r) => r.test(joined) || words.some((w) => r.test(w)));
}
