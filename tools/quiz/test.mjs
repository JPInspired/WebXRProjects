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
