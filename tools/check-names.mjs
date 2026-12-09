// Name-clash check: run it before pushing (node tools/check-names.mjs).
//
// Every lesson's App extends LessonApp (shared/LessonApp.js), so a name used by both is shared by both. Two things go wrong:
//  • the lesson DEFINES a method, getter or field with a name LessonApp already sets as data (this.name = …), or sets it itself;
//  • the lesson SETS this.name = … where LessonApp (or the lesson) has a method of that name: the data hides the method.
// (This is how the class quiz once broke Heart Lab, Cell Explorer and Enzyme Lab in class sessions.)
// Names that are meant to be shared are listed in INTENDED, with the reason.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const INTENDED = {
  state: 'the lesson extends the base state: this.state = { ...this.state, … }',
  panels: 'every lesson lists its own panels, replacing the base list (its control, info and card panels)',
  explainPanel: 'every lesson draws its own card, replacing the base one',
  controls: 'Hiroshima walks instead of orbiting: its own controls object replaces the orbit controls',
};
const KEYWORDS = new Set(['if', 'for', 'while', 'switch', 'catch', 'function', 'return', 'constructor']);

const read = (p) => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const methodsOf = (src) => new Set([...src.matchAll(/^  (?:async |static |get |set )*([A-Za-z_]\w*)\s*\([^)]*\)\s*\{/gm)].map((m) => m[1]).filter((n) => !KEYWORDS.has(n)));
const fieldsOf = (src) => new Set([...src.matchAll(/^  ([A-Za-z_]\w*)\s*=\s/gm)].map((m) => m[1]));
const setsOf = (src) => new Set([...src.matchAll(/this\.([A-Za-z_]\w*)\s*=[^=]/g)].map((m) => m[1]));

const base = read(path.join(ROOT, 'shared', 'LessonApp.js'));
const baseMethods = methodsOf(base);
const baseData = new Set([...setsOf(base), ...fieldsOf(base)]);

const problems = [];
for (const dir of fs.readdirSync(path.join(ROOT, 'lessons'))) {
  const file = path.join(ROOT, 'lessons', dir, 'src', 'main.js');
  if (!fs.existsSync(file)) continue;
  const src = read(file);
  const methods = methodsOf(src);
  const fields = fieldsOf(src);
  const sets = setsOf(src);
  const note = (name, why) => { if (!INTENDED[name]) problems.push(`${dir}: "${name}" ${why}`); };
  for (const n of [...methods, ...fields]) if (baseData.has(n) && !(n === 'constructor')) note(n, 'is defined by the lesson, but LessonApp sets it as data');
  for (const n of sets) {
    if (baseData.has(n)) note(n, 'is set by the lesson and also by LessonApp');
    if (baseMethods.has(n) || methods.has(n)) note(n, 'is set as data where a method of that name exists, which hides the method');
  }
}
if (problems.length) {
  console.log(`${problems.length} name clash${problems.length === 1 ? '' : 'es'}:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log('No name clashes between LessonApp and the lessons.');
