import { HostQuiz } from '../../shared/quiz/engine.js';
import { validateQuiz } from '../../shared/quiz/format.js';
import assert from 'node:assert';
const quiz = validateQuiz({ title: 'T', questions: [
  { type: 'mc', q: 'Brain?', options: ['CPU','GPU','RAM','PSU'], answer: 0 },
  { type: 'tf', q: 'RAM is permanent.', answer: false, time: 10 },
  { type: 'mc', q: 'Third', options: ['a','b','c','d'], answer: 2 } ] });
let t = 0; const h = new HostQuiz(quiz, 'fast', () => t);
assert.equal(h.next(['a','b']), true);
assert.ok(!('answer' in h.publicQuestion()), 'no answer leaked');
assert.equal(JSON.stringify(h.publicQuestion()).includes('"answer"'), false);
t = 3000; assert.equal(h.submit('a', 1, 0), true);
assert.equal(h.submit('a', 1, 1), false, 'second answer rejected');
assert.equal(h.submit('zz', 1, 0), false, 'not eligible');
assert.equal(h.submit('b', 1, 9), false, 'bad index');
assert.equal(h.submit('b', 99, 0), false, 'wrong qid');
t = 6000; assert.equal(h.submit('b', 1, 1), true);
assert.equal(h.closable(), true, 'everyone answered');
let r = h.reveal();
assert.equal(r.results.get('a').points, 950); // 500+500*(1-0.1)
assert.equal(r.results.get('b').right, false);
assert.deepEqual(r.counts, [1,1,0,0]);
// next: late joiner c is not eligible for question 1 but is for question 2
t = 7000; h.next(['a','b','c']);
t = 8000; assert.equal(h.submit('a', 2, 1), true);
t = 20000; assert.equal(h.submit('b', 2, 1), false, 'late (limit 10 s)');
r = h.reveal(); assert.equal(r.results.get('a').streak, 2);
assert.equal(r.results.get('a').points, Math.round(500+500*(1-0.1)) + 50);
assert.equal(r.results.get('c').answered, false);
t = 21000; h.next(['a','b','c']); t=21500; h.submit('a',3,2); r=h.reveal();
assert.equal(h.last, true); assert.equal(h.next(['a']), false);
assert.deepEqual(h.top(new Map([['a','Ann'],['b','Bo'],['c','Cy']])).map(x=>x.name), ['Ann','Bo','Cy'].filter(Boolean).slice(0,3));
const c = new HostQuiz(quiz, 'calm', () => t); c.next(['a']); c.submit('a',1,0); assert.equal(c.reveal().results.get('a').points, 1); assert.deepEqual(c.top(new Map([['a','x']])), []);
for (const bad of [null, {}, {title:'x',questions:[]}, {title:'x',questions:[{type:'mc',q:'q',options:['a','a','b','c'],answer:0}]}, {title:'x',questions:[{type:'mc',q:'q',options:['a','b','c','d'],answer:7}]}, {title:'x',questions:[{type:'tf',q:'q',answer:'yes'}]}]) assert.throws(() => validateQuiz(bad));
console.log('engine ok');

// ── random quizzes from a lesson's pool ──
import { drawQuiz } from '../../shared/quiz/format.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const pool = { lesson: 'x', title: 'Pool', questions: [
  { type: 'mc', q: 'A?', options: ['a1', 'a2', 'a3', 'a4'], answer: 2 }, { type: 'mc', q: 'B?', options: ['b1', 'b2', 'b3', 'b4'], answer: 0 },
  { type: 'tf', q: 'C.', answer: true }, { type: 'mc', q: 'D?', options: ['d1', 'd2', 'd3', 'd4'], answer: 3 }, { type: 'tf', q: 'E.', answer: false } ] };
const seen = new Set(), orders = new Set();
for (let i = 0; i < 200; i++) {
  const d = drawQuiz(pool, 3);
  assert.equal(d.questions.length, 3);
  assert.equal(new Set(d.questions.map((q) => q.q)).size, 3, 'no question twice');
  for (const q of d.questions) {
    seen.add(q.q);
    if (q.q === 'A?') { assert.equal(q.options[q.answer], 'a3', 'the right answer travels with its option'); orders.add(q.options.join()); }
    if (q.q === 'C.') assert.equal(q.answer, 0, 'true stays True');
    if (q.q === 'E.') assert.equal(q.answer, 1, 'false stays False');
  }
}
assert.equal(seen.size, 5, 'every question gets drawn sometime');
assert.ok(orders.size > 6, 'the options are shuffled');
assert.equal(drawQuiz(pool, 12).questions.length, 5, 'asking for more than the pool gives the whole pool');
for (const dir of fs.readdirSync(path.join(root, 'lessons'))) {
  const f = path.join(root, 'lessons', dir, 'src', 'data', 'quiz.js');
  if (!fs.existsSync(f)) continue;
  const m = await import(pathToFileURL(f).href);
  for (const [name, p] of Object.entries(m)) { validateQuiz(p); assert.ok(drawQuiz(p, 5).questions.length >= 1); console.log(`pool ok: ${dir} ${name} (${p.questions.length} questions)`); }
}
console.log('random draws ok');
