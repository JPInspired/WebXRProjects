// The quiz format: one shape for the quizzes we ship (shared/quiz/presets) and the files teachers will make
// with the builder. A quiz file comes from outside, so validateQuiz() checks every field and keeps only what it knows.
//
//   { lesson: 'pc-builder', title: 'Build a PC', questions: [
//       { type: 'mc', q: 'Which part is the brain?', options: ['CPU', 'GPU', 'RAM', 'PSU'], answer: 0, time: 30 },
//       { type: 'tf', q: 'RAM keeps its data with the power off.', answer: false } ] }
//
// Multiple choice ('mc') has 4 options; true or false ('tf') has none (the two buttons are True and False).
// 'answer' is the right option's number (mc) or true/false (tf). 'time' (seconds, 10 to 120) is optional.

export const QUIZ_LIMITS = { questions: 50, text: 200, option: 80, title: 80, minTime: 10, maxTime: 120, defaultTime: 30 };

const clean = (s, max, what) => {
  if (typeof s !== 'string' || !s.trim()) throw new Error(`${what} is missing.`);
  return s.replace(/\s+/g, ' ').trim().slice(0, max);
};

const shuffled = (list) => {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/**
 * A random quiz from a lesson's pool of questions ({ title, questions } in the format above): n questions in a random
 * order, and the options of every multiple choice question in a random order too. (A teacher's own file is never shuffled.)
 */
export function drawQuiz(pool, n) {
  const questions = shuffled(pool.questions).slice(0, n).map((q) => {
    if (q.type !== 'mc') return q;
    const order = shuffled([0, 1, 2, 3]);
    return { ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) };
  });
  return validateQuiz({ lesson: pool.lesson, title: pool.title, questions });
}

/** Returns a safe copy of the quiz, or throws an Error whose message a teacher can read. */
export function validateQuiz(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('This is not a quiz file.');
  const list = raw.questions;
  if (!Array.isArray(list) || !list.length) throw new Error('The quiz has no questions.');
  if (list.length > QUIZ_LIMITS.questions) throw new Error(`A quiz can have at most ${QUIZ_LIMITS.questions} questions.`);
  const questions = list.map((x, i) => {
    const n = `Question ${i + 1}`;
    if (!x || typeof x !== 'object') throw new Error(`${n} is not readable.`);
    const q = clean(x.q, QUIZ_LIMITS.text, `${n}: the question`);
    let time = QUIZ_LIMITS.defaultTime;
    if (x.time !== undefined) {
      time = Number(x.time);
      if (!Number.isFinite(time) || time < QUIZ_LIMITS.minTime || time > QUIZ_LIMITS.maxTime) throw new Error(`${n}: the time must be ${QUIZ_LIMITS.minTime} to ${QUIZ_LIMITS.maxTime} seconds.`);
      time = Math.round(time);
    }
    if (x.type === 'tf') {
      if (typeof x.answer !== 'boolean') throw new Error(`${n}: the answer must be true or false.`);
      return { type: 'tf', q, options: ['True', 'False'], answer: x.answer ? 0 : 1, time };
    }
    if (x.type === 'mc') {
      if (!Array.isArray(x.options) || x.options.length !== 4) throw new Error(`${n}: a multiple choice question needs exactly 4 options.`);
      const options = x.options.map((o, k) => clean(o, QUIZ_LIMITS.option, `${n}: option ${k + 1}`));
      if (new Set(options.map((o) => o.toLowerCase())).size !== 4) throw new Error(`${n}: the 4 options must be different.`);
      if (!Number.isInteger(x.answer) || x.answer < 0 || x.answer > 3) throw new Error(`${n}: the answer must be the number of an option (0 to 3).`);
      return { type: 'mc', q, options, answer: x.answer, time };
    }
    throw new Error(`${n}: the type must be mc or tf.`);
  });
  return { lesson: typeof raw.lesson === 'string' ? raw.lesson.slice(0, 40) : '', title: clean(raw.title, QUIZ_LIMITS.title, 'The quiz title'), questions };
}
