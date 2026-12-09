// The quiz engine: pure rules, no screen and no network (so it can be tested on its own). The teacher's laptop runs
// ONE HostQuiz and is the only authority; students only see questions and send answers.
//
//   Fast mode: a timer per question; a right answer scores 500 to 1000 (the sooner, the more), plus a streak bonus;
//              the top 5 are shown. Calm mode: no timer and no ranking; the teacher presses Reveal; a right answer is 1 point.
//
// Safety rules kept here, not in the screens:
//  • publicQuestion() never contains the right answer; it travels only in the reveal, after the question has closed.
//  • Time is measured on the host's own clock, from when the question was sent. A student's own clock is never trusted.
//  • One answer per student per question; an index outside the options, a late answer or an answer from someone who
//    was not there when the question started (a late joiner waits for the next question) is ignored.

export const SCORING = { base: 500, spread: 500, streakStep: 50, streakMax: 250 };

export class HostQuiz {
  /** quiz: a validated quiz (format.js); mode: 'fast' or 'calm'; now(): a clock in milliseconds. */
  constructor(quiz, mode = 'fast', now = () => performance.now()) {
    this.quiz = quiz;
    this.mode = mode === 'calm' ? 'calm' : 'fast';
    this.now = now;
    this.index = -1; // the question being asked
    this.phase = 'ready'; // 'ready' | 'asking' | 'revealed' | 'done'
    this.scores = new Map(); // student id → { score, streak, right }
    this.answers = new Map(); // student id → { choice, ms }  (this question)
    this.eligible = new Set();
    this.startedAt = 0;
    this.qid = 0;
  }

  get question() {
    return this.quiz.questions[this.index] ?? null;
  }

  get last() {
    return this.index >= this.quiz.questions.length - 1;
  }

  get limitMs() {
    return this.mode === 'fast' && this.question ? this.question.time * 1000 : 0;
  }

  /** Ask the next question to the students who are here now. Returns false when there are none left. */
  next(presentIds) {
    if (this.phase === 'asking' || this.last) return false;
    this.index++;
    this.qid++;
    this.phase = 'asking';
    this.answers = new Map();
    this.eligible = new Set(presentIds);
    for (const id of this.eligible) if (!this.scores.has(id)) this.scores.set(id, { score: 0, streak: 0, right: 0 });
    this.startedAt = this.now();
    return true;
  }

  /** What every student receives when a question opens: no right answer. */
  publicQuestion() {
    const q = this.question;
    return { qid: this.qid, n: this.index + 1, of: this.quiz.questions.length, type: q.type, q: q.q, options: q.options, limit: this.mode === 'fast' ? q.time : 0, mode: this.mode };
  }

  /** The time left, in milliseconds (Fast mode only). */
  remaining() {
    if (this.phase !== 'asking' || !this.limitMs) return 0;
    return Math.max(0, this.limitMs - (this.now() - this.startedAt));
  }

  /** True when the timer has run out, or everyone who can answer has. */
  closable() {
    if (this.phase !== 'asking') return false;
    if (this.limitMs && this.now() - this.startedAt >= this.limitMs) return true;
    return this.eligible.size > 0 && this.answers.size >= this.eligible.size;
  }

  /** A student's answer. Returns true when it was taken. */
  submit(id, qid, choice) {
    if (this.phase !== 'asking' || qid !== this.qid || !this.eligible.has(id) || this.answers.has(id)) return false;
    if (!Number.isInteger(choice) || choice < 0 || choice >= this.question.options.length) return false;
    const ms = this.now() - this.startedAt;
    if (this.limitMs && ms > this.limitMs + 500) return false; // (half a second of grace for the network)
    this.answers.set(id, { choice, ms });
    return true;
  }

  /** Close the question and score it. Returns { answer, counts, results: Map id → { right, points, score, streak } }. */
  reveal() {
    if (this.phase !== 'asking') return null;
    this.phase = 'revealed';
    const q = this.question;
    const counts = q.options.map(() => 0);
    const results = new Map();
    for (const id of this.eligible) {
      const s = this.scores.get(id);
      const a = this.answers.get(id);
      let points = 0;
      const right = !!a && a.choice === q.answer;
      if (a) counts[a.choice]++;
      if (right) {
        s.streak++;
        s.right++;
        if (this.mode === 'fast') {
          const frac = Math.min(1, a.ms / this.limitMs);
          points = Math.round(SCORING.base + SCORING.spread * (1 - frac)) + Math.min(SCORING.streakMax, SCORING.streakStep * (s.streak - 1));
        } else points = 1;
      } else s.streak = 0;
      s.score += points;
      results.set(id, { right, answered: !!a, points, score: s.score, streak: s.streak });
    }
    return { answer: q.answer, counts, results };
  }

  /** The best five (Fast mode only), by score; ties share the order they joined in. */
  top(names, limit = 5) {
    if (this.mode !== 'fast') return [];
    return [...this.scores.entries()]
      .filter(([id]) => names.has(id))
      .sort((a, b) => b[1].score - a[1].score)
      .slice(0, limit)
      .map(([id, s]) => ({ name: names.get(id), score: s.score }));
  }

  finish() {
    this.phase = 'done';
  }
}
