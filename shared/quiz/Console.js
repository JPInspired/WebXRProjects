// The teacher's quiz screen on a laptop: a panel over the lesson page (styles in quiz.css). Everything that comes
// from a quiz file is put on the page as plain text (textContent), never as HTML.

const CSS = new URL('./quiz.css', import.meta.url).href;
const SHAPES = ['▲', '◆', '●', '■'];
const COLOURS = ['#b53a31', '#2a62c4', '#a8790c', '#2c8453'];

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

export class QuizConsole {
  constructor(quiz) {
    this.quiz = quiz;
    this.mode = 'fast';
    this.error = '';
    if (!document.querySelector('link[data-quiz-css]')) {
      const l = el('link');
      l.rel = 'stylesheet';
      l.href = CSS;
      l.dataset.quizCss = '1';
      document.head.append(l);
    }
    this.root = el('div');
    this.root.id = 'quiz-console';
    document.body.append(this.root);
  }

  show() {
    this.root.classList.add('open');
    this.render();
  }

  hide() {
    this.root.classList.remove('open');
  }

  button(label, onClick, cls = '') {
    const b = el('button', cls, label);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }

  render() {
    if (!this.root.classList.contains('open')) return;
    const quiz = this.quiz;
    const h = quiz.host;
    const root = this.root;
    root.replaceChildren();
    root.append(this.button('Hide', () => this.hide(), 'close'));
    root.append(el('h2', '', 'Class Quiz'));
    const here = quiz.names().size;
    root.append(el('p', 'sub', `${here} student${here === 1 ? '' : 's'} in the class`));
    if (!h) return this.renderStart(root);
    const q = h.question;
    if (h.phase === 'done') {
      root.append(el('div', 'q', 'Quiz finished'));
      this.top(root, quiz.final ?? []);
      const row = el('div', 'row');
      row.append(this.button('Close the Quiz', () => quiz.stop(), 'primary'));
      return root.append(row);
    }
    root.append(el('p', 'sub', `${quiz.loaded.title}  ·  Question ${h.index + 1} of ${quiz.loaded.questions.length}  ·  ${h.mode === 'fast' ? 'Fast' : 'Calm'}`));
    if (h.phase === 'asking' && h.mode === 'fast') root.append(el('div', 'timer', `${Math.ceil(h.remaining() / 1000)} s`));
    root.append(el('div', 'q', q.q));
    const live = q.options.map(() => 0);
    for (const a of h.answers.values()) live[a.choice]++;
    const counts = h.phase === 'revealed' && quiz.lastReveal ? quiz.lastReveal.counts : live;
    const most = Math.max(1, ...counts);
    q.options.forEach((o, i) => {
      const right = h.phase === 'revealed' && i === q.answer;
      const d = el('div', `opt${right ? ' right' : ''}`);
      const bar = el('div', 'bar');
      bar.style.width = `${(counts[i] / most) * 100}%`;
      bar.style.background = q.type === 'tf' ? (i === 0 ? COLOURS[1] : COLOURS[0]) : COLOURS[i];
      d.append(bar, el('span', '', q.type === 'tf' ? o : `${SHAPES[i]}  ${o}`), el('span', 'n', String(counts[i])));
      root.append(d);
    });
    root.append(el('p', 'sub', `${h.answers.size} of ${h.eligible.size} answered${h.phase === 'asking' ? '' : ''}`));
    if (h.phase === 'revealed') this.top(root, h.top(quiz.names()));
    const row = el('div', 'row');
    if (h.phase === 'asking') row.append(this.button('Reveal the Answer', () => quiz.reveal(), 'primary'));
    else if (h.last) row.append(this.button('Finish and Show the Results', () => quiz.end(), 'primary'));
    else row.append(this.button('Next Question', () => quiz.nextQuestion(), 'primary'));
    row.append(this.button('Stop the Quiz', () => quiz.stop()));
    root.append(row);
  }

  renderStart(root) {
    const quiz = this.quiz;
    if (!quiz.loaded) {
      root.append(el('p', '', 'How would you like to start?'));
      if (quiz.app.quizPool) {
        const row = el('div', 'row');
        row.append(this.button('Get a Random Quiz', () => { this.picking = !this.picking; this.render(); }, `primary${this.picking ? ' on' : ''}`));
        root.append(row);
        if (this.picking) {
          const sizes = el('div', 'row');
          for (const n of quiz.randomSizes()) sizes.append(this.button(`${n} questions`, () => { this.picking = false; quiz.loadRandom(n); }));
          root.append(sizes);
        }
      }
      const label = el('label', 'file', 'Insert a Quiz File');
      const input = el('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.addEventListener('change', async () => {
        const f = input.files?.[0];
        if (!f) return;
        try {
          if (f.size > 500000) throw new Error('This file is too big to be a quiz.');
          quiz.load(JSON.parse(await f.text()));
          this.error = '';
        } catch (e) {
          this.error = e instanceof SyntaxError ? 'This file could not be read as a quiz.' : e.message;
        }
        this.render();
      });
      label.append(input);
      root.append(label);
      if (this.error) root.append(el('p', 'err', this.error));
      return;
    }
    root.append(el('div', 'q', quiz.loaded.title));
    root.append(el('p', 'sub', `${quiz.loaded.questions.length} questions`));
    const row = el('div', 'row');
    row.append(this.button('Fast: timer and leaderboard', () => { this.mode = 'fast'; this.render(); }, this.mode === 'fast' ? 'on' : ''));
    row.append(this.button('Calm: no timer, no ranking', () => { this.mode = 'calm'; this.render(); }, this.mode === 'calm' ? 'on' : ''));
    root.append(row);
    const go = el('div', 'row');
    go.append(this.button('Start the Quiz', () => quiz.start(this.mode), 'primary'));
    root.append(go);
  }

  top(root, list) {
    if (!list.length) return;
    const box = el('div', 'top');
    box.append(el('strong', '', 'Top 5'));
    list.forEach((t, i) => box.append(el('div', '', `${i + 1}.  ${t.name}   ${t.score}`)));
    root.append(box);
  }
}
