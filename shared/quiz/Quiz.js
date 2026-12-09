import { HostQuiz } from './engine.js';
import { validateQuiz } from './format.js';
import { QuizConsole } from './Console.js';
import { THEME } from '../ui/CanvasPanel.js';
import { sound } from '../util/sound.js';

// The class quiz, for shared sessions. The teacher runs it from a LAPTOP (Console.js: a screen over the lesson page);
// students answer inside the lesson (the "Quiz" card below). The rules live in engine.js; this file connects them to
// the network and to the screens.
//
// Messages (Presence.js opens the two channels):
//   'quiz'    teacher → students   { k:'q' …question, no answer } | { k:'rev', qid, answer, counts, top } |
//                                  { k:'me', qid, right, answered, points, score, streak } (private, one student) |
//                                  { k:'wait' } (private: a quiz is running, join at the next question) | { k:'end', top } | { k:'stop' }
//   'quizans' student → teacher    { qid, c }   (only the teacher listens)
// Students accept 'quiz' messages from the real teacher only; the teacher accepts answers from anyone present, once each.
//
// One switch turns the quiz off: QUIZ.enabled = false.

export const QUIZ = { enabled: true };

const SHAPES = ['▲', '◆', '●', '■'];
const COLOURS = ['#b53a31', '#2a62c4', '#a8790c', '#2c8453'];
const LETTERS = ['A', 'B', 'C', 'D'];

export function makeQuiz(app) {
  return QUIZ.enabled ? new Quiz(app) : null;
}

class Quiz {
  constructor(app) {
    this.app = app;
    this.host = null; // the teacher's HostQuiz
    this.console = null;
    this.live = false; // a quiz is running (teacher) or this student has joined one
    // a student's view
    this.view = 'none'; // 'none' | 'wait' | 'asking' | 'revealed' | 'done'
    this.q = null;
    this.chosen = -1;
    this.rev = null;
    this.me = null;
    this.score = 0;
    this.top = [];
    this.recvAt = 0;
    this.tick = 0;
  }

  get presence() {
    return this.app.presence;
  }

  /** Students present now (not the teacher): id → safe name. */
  names() {
    return new Map(this.presence.people.filter((p) => !p.you && !p.host).map((p) => [p.id, p.plain]));
  }

  // ───────────── the teacher ─────────────

  openConsole() {
    if (!this.app.isAdmin || this.app.presenting) return;
    this.console ??= new QuizConsole(this);
    this.console.show();
  }

  /** A quiz file (already parsed). Throws an Error a teacher can read. */
  load(raw) {
    this.loaded = validateQuiz(raw);
    this.console?.render();
  }

  /** The lesson's ready-made quiz, from the site (a file next to the lesson page). */
  async loadPreset() {
    const res = await fetch(this.app.quizFile, { cache: 'no-cache' });
    if (!res.ok) throw new Error('The ready-made quiz could not be loaded.');
    this.load(await res.json());
  }

  start(mode) {
    if (!this.loaded || !this.app.isAdmin) return;
    this.host = new HostQuiz(this.loaded, mode);
    this.live = true;
    this.nextQuestion();
  }

  nextQuestion() {
    const h = this.host;
    if (!h) return;
    if (!h.next([...this.names().keys()])) return this.end();
    this.presence.quizSend({ k: 'q', ...h.publicQuestion() });
    this.refreshAll();
  }

  /** Close the question and tell everyone. */
  reveal() {
    const h = this.host;
    const r = h?.reveal();
    if (!r) return;
    const names = this.names();
    const top = h.top(names);
    this.presence.quizSend({ k: 'rev', qid: h.qid, answer: r.answer, counts: r.counts, top });
    for (const [id, res] of r.results) if (names.has(id)) this.presence.quizSend({ k: 'me', qid: h.qid, ...res }, id);
    this.lastReveal = r;
    this.refreshAll();
  }

  end() {
    const h = this.host;
    if (!h) return;
    h.finish();
    const top = h.top(this.names());
    this.presence.quizSend({ k: 'end', top });
    this.final = top;
    this.refreshAll();
  }

  /** The quiz is over for the teacher: students go back to the lesson. */
  stop() {
    if (this.host) this.presence.quizSend({ k: 'stop' });
    this.host = null;
    this.live = false;
    this.lastReveal = null;
    this.final = null;
    this.refreshAll();
  }

  /** A student's answer arrived (Presence checks that this headset is the teacher's). */
  onAnswer(d, id) {
    if (!this.host || !d || typeof d !== 'object') return;
    if (this.host.submit(id, d.qid, d.c)) this.console?.render();
  }

  /** Someone joined or came back: if a quiz is running they wait for the next question. */
  peerJoined(id) {
    if (this.host && this.host.phase !== 'ready') this.presence.quizSend({ k: 'wait' }, id);
  }

  // ───────────── on your own (no class): the same questions, at your own pace ─────────────

  toggleSolo() {
    if (this.app.popupOpen === 'Quiz') return this.app.closePopup();
    this.openSolo();
  }

  /** Load the lesson's quiz and ask the first question. No timer, no ranking: it is the rules of Calm mode, with one student. */
  async openSolo(restart = false) {
    const app = this.app;
    if (!this.sol || restart) {
      try {
        const res = await fetch(app.quizFile, { cache: 'no-cache' });
        if (!res.ok) throw new Error('The quiz could not be loaded.');
        const host = new HostQuiz(validateQuiz(await res.json()), 'calm');
        host.next(['me']);
        this.sol = { host, view: 'asking', chosen: -1, answer: -1, res: null };
      } catch (e) {
        this.sol = null;
        app.explain({ title: 'Quiz', text: e.message });
        return;
      }
    }
    app.openPopup('Quiz', (ui) => this.drawSolo(ui), { height: 0.6 });
  }

  soloAnswer(i) {
    const s = this.sol;
    if (!s || s.view !== 'asking') return;
    s.host.submit('me', s.host.qid, i);
    const r = s.host.reveal();
    s.chosen = i;
    s.answer = r.answer;
    s.res = r.results.get('me');
    s.view = 'revealed';
    sound[s.res.right ? 'correct' : 'wrong']();
    this.redraw();
  }

  soloNext() {
    const s = this.sol;
    if (!s || s.view !== 'revealed') return;
    if (s.host.last) {
      s.host.finish();
      s.view = 'done';
    } else {
      s.host.next(['me']);
      s.view = 'asking';
      s.chosen = -1;
    }
    this.redraw();
  }

  drawSolo(ui) {
    const s = this.sol;
    if (!s) return;
    const h = s.host;
    const total = h.quiz.questions.length;
    if (s.view === 'done') {
      const right = h.scores.get('me').right;
      ui.text(`Your score: ${right} of ${total}`, { size: 32, weight: 700, color: THEME.accent });
      ui.text(right === total ? 'Full marks.' : 'Have another go to improve it.', { size: 24, color: THEME.dim });
      ui.buttons([{ id: 'quiz-again', label: 'Try the Quiz Again', onClick: () => this.openSolo(true) }], { height: 60, size: 24 });
      return;
    }
    const q = h.question;
    ui.text(`Question ${h.index + 1} of ${total}`, { size: 22, color: THEME.dim });
    ui.text(q.q, { size: 29, weight: 700 });
    ui.gap(8);
    ui.buttons(this.optionSpecs(q, s.view === 'asking', s.chosen, s.answer, (i) => this.soloAnswer(i)), { cols: q.type === 'tf' ? 2 : 1, height: q.type === 'tf' ? 90 : 62, size: 25, gap: 10 });
    if (s.view === 'revealed') {
      ui.text(s.res.right ? 'Right!' : 'Not this time.', { size: 26, weight: 700, color: s.res.right ? '#7ee2a8' : THEME.dim });
      ui.buttons([{ id: 'quiz-next', label: h.last ? 'See My Score' : 'Next Question', onClick: () => this.soloNext() }], { height: 60, size: 24 });
    } else ui.text('Pick your answer.', { size: 21, color: THEME.dim });
  }

  /** The answer buttons (coloured, with a shape and a letter). While asking, only the one picked stays lit; after, only the right one. */
  optionSpecs(q, asking, chosen, answer, pick) {
    return q.options.map((o, i) => {
      const right = !asking && i === answer;
      const mine = i === chosen;
      return {
        id: `quiz-${i}`,
        label: q.type === 'tf' ? o : `${SHAPES[i]} ${LETTERS[i]}   ${o}`,
        color: q.type === 'tf' ? (i === 0 ? COLOURS[1] : COLOURS[0]) : COLOURS[i],
        active: asking ? mine : right,
        disabled: asking ? chosen >= 0 && !mine : !right,
        onClick: () => pick(i),
      };
    });
  }

  // ───────────── a student ─────────────

  onMessage(d) {
    if (!d || typeof d !== 'object') return;
    const app = this.app;
    if (d.k === 'q') {
      if (!Array.isArray(d.options) || d.options.length < 2 || d.options.length > 4) return;
      this.q = { qid: d.qid, n: d.n, of: d.of, type: d.type, q: String(d.q).slice(0, 300), options: d.options.map((o) => String(o).slice(0, 100)), limit: Number(d.limit) || 0, mode: d.mode === 'calm' ? 'calm' : 'fast' };
      this.view = 'asking';
      this.chosen = -1;
      this.rev = null;
      this.me = null;
      this.recvAt = performance.now();
      this.live = true;
      sound.open();
      app.openPopup('Quiz', (ui) => this.draw(ui), { height: 0.6 });
    } else if (d.k === 'rev' && this.q && d.qid === this.q.qid) {
      this.rev = { answer: d.answer, counts: Array.isArray(d.counts) ? d.counts : [], top: this.cleanTop(d.top) };
      this.view = 'revealed';
      this.redraw();
    } else if (d.k === 'me' && this.q && d.qid === this.q.qid) {
      this.me = { right: !!d.right, answered: !!d.answered, points: Number(d.points) || 0, streak: Number(d.streak) || 0 };
      this.score = Number(d.score) || 0;
      if (this.me.right) sound.correct();
      this.redraw();
    } else if (d.k === 'wait') {
      this.view = 'wait';
      this.live = true;
      app.openPopup('Quiz', (ui) => this.draw(ui), { height: 0.6 });
    } else if (d.k === 'end') {
      this.view = 'done';
      this.top = this.cleanTop(d.top);
      this.live = true;
      app.openPopup('Quiz', (ui) => this.draw(ui), { height: 0.6 });
    } else if (d.k === 'stop') {
      this.view = 'none';
      this.live = false;
      this.q = null;
      if (app.popupOpen === 'Quiz') app.closePopup();
      app.refresh();
    }
  }

  cleanTop(t) {
    return Array.isArray(t) ? t.slice(0, 5).map((x) => ({ name: String(x?.name ?? '').slice(0, 24), score: Number(x?.score) || 0 })) : [];
  }

  answer(c) {
    if (this.view !== 'asking' || this.chosen >= 0 || this.app.isAdmin) return;
    this.chosen = c;
    this.presence.quizAnswer({ qid: this.q.qid, c });
    this.redraw();
  }

  redraw() {
    if (this.app.popupOpen === 'Quiz') this.app.popupPanel.redraw();
    this.app.refresh();
  }

  /** The seconds left on the student's own screen (the teacher's clock decides; this is only a display). */
  secondsLeft() {
    return this.q?.limit ? Math.max(0, Math.ceil(this.q.limit - (performance.now() - this.recvAt) / 1000)) : 0;
  }

  draw(ui) {
    const q = this.q;
    if (this.view === 'wait') {
      ui.text('A quiz is running.', { size: 30, weight: 700 });
      ui.text('You will join at the next question.', { size: 24, color: THEME.dim });
      return;
    }
    if (this.view === 'done') {
      ui.text('Quiz finished', { size: 32, weight: 700, color: THEME.accent });
      ui.text(`Your score: ${this.score}`, { size: 28, weight: 700 });
      this.drawTop(ui, this.top);
      return;
    }
    if (!q) return;
    ui.text(`Question ${q.n} of ${q.of}${this.view === 'asking' && q.limit ? `   ·   ${this.secondsLeft()} s` : ''}`, { size: 22, color: THEME.dim });
    ui.text(q.q, { size: 29, weight: 700 });
    ui.gap(8);
    const asking = this.view === 'asking';
    const specs = this.optionSpecs(q, asking, this.chosen, this.rev?.answer ?? -1, (i) => this.answer(i));
    ui.buttons(specs, { cols: q.type === 'tf' ? 2 : 1, height: q.type === 'tf' ? 90 : 62, size: 25, gap: 10 });
    if (asking) {
      ui.text(this.chosen >= 0 ? 'Answer sent. Waiting for the others…' : 'Pick your answer.', { size: 21, color: THEME.dim });
    } else {
      const me = this.me;
      if (me) ui.text(me.right ? `Right!${me.points > 1 ? `  +${me.points}` : ''}${me.streak > 1 ? `   Streak ${me.streak}` : ''}` : me.answered ? 'Not this time.' : 'No answer in time.', { size: 26, weight: 700, color: me.right ? '#7ee2a8' : THEME.dim });
      if (q.mode === 'fast') ui.text(`Your score: ${this.score}`, { size: 22 });
      this.drawTop(ui, this.rev?.top ?? []);
    }
  }

  drawTop(ui, top) {
    if (!top.length) return;
    ui.gap(6);
    ui.heading('Top 5', { size: 20 });
    top.forEach((t, i) => ui.text(`${i + 1}.  ${t.name}   ${t.score}`, { size: 22 }));
  }

  // ───────────── every frame ─────────────

  update(dt) {
    const h = this.host;
    if (h) {
      // Fast mode: the question closes by itself when the time is up or everyone has answered
      if (h.mode === 'fast' && h.closable()) this.reveal();
      this.tick += dt;
      if (this.tick > 0.5) {
        this.tick = 0;
        this.console?.render();
      }
    } else if (this.view === 'asking' && this.q?.limit) {
      this.tick += dt;
      if (this.tick > 0.5) {
        this.tick = 0;
        if (this.app.popupOpen === 'Quiz') this.app.popupPanel.redraw();
      }
    }
  }

  refreshAll() {
    this.console?.render();
    this.app.refresh();
  }
}
