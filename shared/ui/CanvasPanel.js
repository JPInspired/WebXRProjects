import * as THREE from 'three';

// A flat UI panel drawn on a 2D canvas and shown as a texture in 3D.
// The same panel works with a mouse, touch, XR controllers and hand pinches:
// whatever ray hits it gives us a UV coordinate, which we map to a button.

// The house style: the website's look, by day (warm paper, navy ink, one vermilion accent) and by night (deep navy,
// cream, amber). Square corners, hard offset shadow, serif headings, buttons with a slanted end. The panels follow the
// website's day and night switch (data-theme on the page); THEME changes in place, so lessons read it when they draw.
const THEMES = {
  light: {
    bg: '#f4f0e8', bg2: '#ebe5d8', surface: '#ffffff', text: '#122147', dim: '#4a5473', faint: '#8a90a6',
    line: 'rgba(18, 33, 71, 0.2)', edge: '#122147', shade: '#122147', brand: '#d9402a', accent: '#bd341e',
    fill: '#122147', on: '#f4f0e8', hover: '#d9402a', onHover: '#ffffff',
    box: '#ffffff', good: '#1d6b3f', warn: '#8a5a00', bad: '#b3261e', info: '#2459a6', well: '#ffffff',
  },
  dark: {
    bg: '#0a1128', bg2: '#0e1733', surface: '#111c3d', text: '#f1e9d6', dim: '#b9bac6', faint: '#6d7390',
    line: 'rgba(241, 233, 214, 0.2)', edge: 'rgba(241, 233, 214, 0.45)', shade: 'rgba(242, 169, 59, 0.55)', brand: '#f2a93b', accent: '#f2a93b',
    fill: '#f2a93b', on: '#0a1128', hover: '#f1e9d6', onHover: '#0a1128',
    box: '#111c3d', good: '#72d39b', warn: '#ffd166', bad: '#ff8a80', info: '#86b4ff', well: '#0e1733',
  },
};
const themeName = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
export const THEME = { ...THEMES[themeName()] };

const SANS = 'Roboto, system-ui, sans-serif';
const SERIF = '"Source Serif 4", Georgia, serif';
export const font = (size, weight = 400) => `${weight} ${size}px ${SANS}`;
const serif = (size) => `700 ${size}px ${SERIF}`;

const panels = new Set(); // every panel there is, to draw again when the theme changes or the fonts arrive
const redrawAll = () => { Object.assign(THEME, THEMES[themeName()]); for (const p of panels) p.redraw(); };
new MutationObserver(redrawAll).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
Promise.all([document.fonts.load(font(20)), document.fonts.load(font(20, 500)), document.fonts.load(font(20, 700)), document.fonts.load(serif(20))]).then(redrawAll);

/** A data colour (a flame, a curve) made dark enough to read on the day panels. */
export const ink = (color) => (themeName() === 'dark' ? color : `color-mix(in srgb, ${color} 55%, black)`);

/** The lesson's subject, as its start screen names it: { name, color } (or null). */
function subject() {
  const el = document.querySelector('#overlay .eyebrow[data-subject]');
  if (!el) return null;
  return { name: el.textContent.trim(), color: getComputedStyle(document.documentElement).getPropertyValue(`--${el.dataset.subject}`).trim() };
}

const PRESS_MS = 170; // how long a pressed button shows as pressed
const APPEAR_MS = 220; // how long a panel takes to fade in
let frame = 0; // counts the lesson's frames (panelFrame(), called once a frame by LessonApp)
/** Once a frame: lets panels tell "drawn last frame too" from "hidden until now". */
const glowing = new Set(); // panels whose "task finished" border is still fading
export const panelFrame = () => {
  frame++;
  if (!glowing.size) return;
  const now = performance.now();
  for (const p of glowing) {
    if (!p.doneGlow) {
      glowing.delete(p);
      p.redraw(); // (the last redraw, without the glow)
    } else if (now - p.glowDrawn >= 80) {
      p.glowDrawn = now;
      p.redraw();
    }
  }
};

/** One text size for a given button height, the same in every lesson (long labels still shrink to fit). */
const labelSize = (height) => Math.round(Math.min(30, Math.max(18, height * 0.4)));

const SCROLLBAR_W = 58; // width of the scroll buttons (canvas px)
const SHADOW = 10; // the panel's hard shadow, to the right and below (canvas px)
const FOOTER_H = 84; // the bar of menu words along the bottom of a panel that has one

export function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class CanvasPanel {
  /**
   * fit: a minimum height (m) to make the panel shrink to fit its content (never taller than `height`, which
   * is then the most it grows to before it scrolls). Its top edge stays where it is.
   */
  constructor({ width = 0.5, height = 0.75, pxPerMeter = 1500, name = 'panel', fit = 0 } = {}) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = Math.round(width * pxPerMeter);
    this.canvas.height = Math.round(height * pxPerMeter);
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, toneMapped: false }),
    );
    this.mesh.name = name;
    this.mesh.frustumCulled = false; // (so turning away and back does not count as the panel appearing again)
    this.mesh.userData.panel = this;
    this.buttons = [];
    this.hoverId = null;
    this.builder = null;
    // Scrolling: when the content is taller than the panel, it scrolls (scrollbar with ▲ ▼ on the right).
    this.scroll = 0;
    this.maxScroll = 0;
    this.heightM = height;
    this.fit = fit ? Math.round(fit * pxPerMeter) : 0;
    this.shownPx = this.canvas.height; // how much of the canvas is showing (all of it unless it fits)
    this.onResize = null;
    this.pressed = null; // { id, t }: the button just pressed (drawn pressed in for a moment)
    this.doneAt = 0; // when a task finished: the panel's border glows green for a few seconds
    this.footer = null; // () => [{ id, label, onClick, active, alert, end }]: menu words along the bottom edge
    this.pxPerMeter = pxPerMeter;
    panels.add(this);
    // a panel fades in over a moment whenever it appears (it was hidden, or is new).
    this.seenFrame = -9;
    this.shownAt = 0;
    this.mesh.onBeforeRender = () => {
      const now = performance.now();
      if (frame - this.seenFrame > 1) this.shownAt = now; // not drawn last frame: it has just appeared
      this.seenFrame = frame;
      const k = Math.min(1, (now - this.shownAt) / APPEAR_MS);
      this.mesh.material.opacity = 1 - (1 - k) ** 3;
    };
  }

  /**
   * Shrink to fit the content from now on (min: the smallest height, m). For panels made with a fixed height
   * whose content is often shorter, which otherwise leaves an empty band at the bottom.
   */
  setFit(min) {
    if (this.fit) return;
    this.fit = Math.round(min * this.pxPerMeter);
    this.redraw();
  }

  /** The panel's height in metres as it is showing now. */
  get shownHeight() {
    return (this.heightM * this.shownPx) / this.canvas.height;
  }

  /** Show only the top `px` of the canvas, keeping the panel's top edge in place. */
  applyFit(px) {
    const H = this.canvas.height;
    const before = this.shownHeight;
    this.shownPx = px;
    const f = px / H;
    this.texture.repeat.set(1, f);
    this.texture.offset.set(0, 1 - f);
    this.mesh.scale.y = f;
    this.mesh.position.y += (before - this.shownHeight) / 2;
    this.onResize?.(this);
  }

  setBuilder(fn) {
    this.builder = fn;
    this.redraw();
  }

  get scrollable() {
    return this.maxScroll > 0;
  }

  /** Scroll by `px` canvas pixels (positive = down). Returns true if it moved. */
  scrollBy(px) {
    const was = this.scroll;
    this.scroll = Math.max(0, Math.min(this.maxScroll, this.scroll + px));
    if (this.scroll === was) return false;
    this.redraw();
    return true;
  }

  /** For a panel that is thrown away: frees its texture and stops redrawing it. */
  dispose() {
    panels.delete(this);
    glowing.delete(this);
    clearTimeout(this.pressTimer);
    this.texture.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }

  redraw() {
    const { ctx, canvas } = this;
    const W = canvas.width - SHADOW;
    const H = (this.fit ? this.shownPx : canvas.height) - SHADOW;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = THEME.shade;
    ctx.fillRect(SHADOW, SHADOW, W, H);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = THEME.bg;
    ctx.fillRect(0, 0, W, H);
    this.buttons = [];
    this.hints = []; // how-to sentences the lesson left out of the panel (ui.hint): the Activity / Help card shows them
    const footH = this.footer ? FOOTER_H : 0;
    let contentH = 0;
    if (this.builder) {
      // draw the content shifted up by the scroll amount, clipped to the panel (above the footer)
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, H - footH);
      ctx.clip();
      ctx.translate(0, -this.scroll);
      const ui = new PanelDrawer(this);
      if (this.maxScroll > 0) ui.scrollbarRoom = SCROLLBAR_W; // keep content clear of the scrollbar
      this.builder(ui);
      ctx.restore();
      contentH = ui.y + 24 + footH + SHADOW;
    }
    // how tall was it? (content below the panel's bottom edge needs scrolling)
    if (this.fit && this.builder) {
      const want = Math.round(Math.max(this.fit, Math.min(canvas.height, contentH + this.scroll)));
      if (Math.abs(want - this.shownPx) > 2) {
        this.applyFit(want);
        this.redraw();
        return;
      }
    }
    const max = Math.max(0, Math.round(contentH - H - SHADOW));
    const needsBar = max > 0;
    if (needsBar !== this.maxScroll > 0 || Math.min(this.scroll, max) !== this.scroll) {
      // first time it overflows (content is re-laid out narrower), or it got shorter: draw again
      this.maxScroll = max;
      this.scroll = Math.min(this.scroll, max);
      this.redraw();
      return;
    }
    this.maxScroll = max;
    if (needsBar) this.drawScrollbar(contentH, H - footH);
    if (this.footer) this.drawFooter(W, H);
    ctx.lineWidth = 3;
    ctx.strokeStyle = THEME.edge;
    ctx.strokeRect(1.5, 1.5, W - 3, H - 3);
    const done = this.doneGlow;
    if (done > 0) {
      ctx.save();
      ctx.globalAlpha = done;
      ctx.lineWidth = 8;
      ctx.strokeStyle = THEME.good;
      ctx.strokeRect(4, 4, W - 8, H - 8);
      ctx.restore();
    }
    this.texture.needsUpdate = true;
  }

  /** The menu words along the bottom: the chosen one underlined; an `end` one sits at the right with an arrow. */
  drawFooter(W, H) {
    const { ctx } = this;
    const y = H - FOOTER_H;
    ctx.fillStyle = THEME.bg2;
    ctx.fillRect(0, y, W, FOOTER_H);
    ctx.fillStyle = THEME.edge;
    ctx.fillRect(0, y, W, 3);
    const items = this.footer();
    const pad = 22; // each side of a word, inside its hit area
    let size = 26;
    const width = (it) => ctx.measureText(it.label).width + pad * 2 + (it.end ? 22 : 0);
    const total = () => items.reduce((n, it) => n + width(it), 0);
    ctx.font = font(size, 500);
    while (size > 18 && total() > W - 36) ctx.font = font(--size, 500);
    let x = 18;
    for (const it of items) {
      const w = width(it);
      const bx = it.end ? W - 18 - w : x;
      const hover = this.hoverId === it.id;
      if (hover) {
        ctx.fillStyle = THEME.hover;
        ctx.fillRect(bx, y + 10, w, FOOTER_H - 20);
      }
      ctx.font = font(size, it.active ? 700 : 500);
      ctx.fillStyle = hover ? THEME.onHover : it.end && !it.active ? THEME.dim : THEME.text;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(it.label, bx + pad, y + FOOTER_H / 2 + 2);
      if (it.end) triangle(ctx, bx + w - pad - 10, y + FOOTER_H / 2 + 1, 11);
      if (it.active && !hover) {
        ctx.fillStyle = THEME.brand;
        ctx.fillRect(bx + pad, y + FOOTER_H - 22, w - pad * 2 - (it.end ? 22 : 0), 5);
      }
      if (it.alert) {
        ctx.fillStyle = THEME.brand;
        ctx.fillRect(bx + w - pad + 2, y + 24, 12, 12);
      }
      this.buttons.push({ id: it.id, x: bx, y, w, h: FOOTER_H, onClick: it.onClick, disabled: false, fixed: true });
      if (!it.end) x += w;
    }
    ctx.textBaseline = 'top';
  }

  drawScrollbar(contentH, H) {
    const { ctx } = this;
    const W = this.canvas.width - SHADOW;
    const x = W - SCROLLBAR_W - 14;
    const btn = SCROLLBAR_W;
    // track and thumb
    const top = 18 + btn + 10;
    const bottom = H - 18 - btn - 10;
    ctx.fillStyle = THEME.line;
    ctx.fillRect(x + btn / 2 - 5, top, 10, bottom - top);
    const thumbH = Math.max(50, ((bottom - top) * H) / contentH);
    const thumbY = top + ((bottom - top - thumbH) * this.scroll) / this.maxScroll;
    ctx.fillStyle = THEME.brand;
    ctx.fillRect(x + btn / 2 - 5, thumbY, 10, thumbH);
    // ▲ ▼ buttons (work with every kind of input)
    const page = H * 0.6;
    const drawer = new PanelDrawer(this);
    drawer.fixed = true;
    drawer.button({ id: 'scroll-up', label: '▲', disabled: this.scroll <= 0, onClick: () => this.scrollBy(-page) }, x, 18, btn, btn, 30);
    drawer.button({ id: 'scroll-down', label: '▼', disabled: this.scroll >= this.maxScroll, onClick: () => this.scrollBy(page) }, x, H - 18 - btn, btn, btn, 30);
  }

  buttonAt(uv) {
    const x = uv.x * this.canvas.width;
    const y = (1 - uv.y) * this.shownPx;
    // the scroll buttons stay put; everything else moves with the scroll
    const fixed = this.buttons.find((b) => b.fixed && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (fixed) return fixed;
    if (this.footer && y >= this.shownPx - SHADOW - FOOTER_H) return null; // nothing scrolled under the footer
    const cy = y + this.scroll;
    return this.buttons.find((b) => !b.fixed && x >= b.x && x <= b.x + b.w && cy >= b.y && cy <= b.y + b.h) || null;
  }

  setHover(id) {
    if (id === this.hoverId) return;
    this.hoverId = id;
    this.redraw();
  }

  /** Returns true if a button was pressed. */
  click(uv) {
    const b = this.buttonAt(uv);
    if (!b || b.disabled) return false;
    this.pressed = { id: b.id, t: performance.now() };
    b.onClick?.();
    this.redraw();
    clearTimeout(this.pressTimer);
    this.pressTimer = setTimeout(() => { this.pressed = null; this.redraw(); }, PRESS_MS);
    return true;
  }

  /** 0..1: how strongly the "task finished" border glows now (fades over 3 s). */
  get doneGlow() {
    const t = (performance.now() - this.doneAt) / 3000;
    return this.doneAt && t < 1 ? (1 - t) ** 1.5 : 0;
  }

  /** A task finished: glow green around the edge for a few seconds. */
  flashDone() {
    this.doneAt = performance.now();
    this.glowDrawn = 0;
    glowing.add(this);
  }
}

function triangle(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y - s * 0.7);
  ctx.lineTo(x + s, y);
  ctx.lineTo(x, y + s * 0.7);
  ctx.fill();
}

/** A button with slanted ends, the shape of the website's buttons. */
function slant(ctx, x, y, w, h) {
  const k = Math.min(16, h * 0.25);
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w - k, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
}

/** Simple top-to-bottom layout helper handed to panel builders. */
class PanelDrawer {
  constructor(panel) {
    this.panel = panel;
    this.ctx = panel.ctx;
    this.W = panel.canvas.width - SHADOW;
    this.H = panel.canvas.height - SHADOW;
    this.pad = 40;
    this.y = 40;
    this.auto = 0;
    this.scrollbarRoom = 0; // set while the panel scrolls
    this.fixed = false; // buttons that do not scroll (the scrollbar's own)
  }

  get contentWidth() {
    return this.W - this.pad * 2 - this.scrollbarRoom;
  }

  /** x of the right edge of the content. */
  get right() {
    return this.W - this.pad - this.scrollbarRoom;
  }

  gap(px = 16) {
    this.y += px;
  }

  wrap(text, maxWidth) {
    const lines = [];
    for (const para of String(text).split('\n')) {
      let line = '';
      for (const word of para.split(' ')) {
        const test = line ? `${line} ${word}` : word;
        if (line && this.ctx.measureText(test).width > maxWidth) {
          lines.push(line);
          line = word;
        } else line = test;
      }
      lines.push(line);
    }
    return lines;
  }

  title(text, { size = 50, color = THEME.text } = {}) {
    const { ctx } = this;
    ctx.font = serif(size);
    ctx.fillStyle = color;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    for (const line of this.wrap(text, this.contentWidth)) {
      ctx.fillText(line, this.pad, this.y);
      this.y += size * 1.2;
    }
    this.gap(4);
  }

  /** Small spaced capitals in the accent colour, with a rule to the right edge. */
  heading(text, { size = 30 } = {}) {
    const { ctx } = this;
    const s = Math.round(size * 0.78);
    const label = text.toUpperCase();
    this.gap(8);
    ctx.save();
    ctx.letterSpacing = '2px';
    ctx.font = font(s, 700);
    ctx.fillStyle = THEME.accent;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    const lines = this.wrap(label, this.contentWidth);
    for (const line of lines) {
      ctx.fillText(line, this.pad, this.y);
      this.y += s * 1.35;
    }
    const end = this.pad + ctx.measureText(label).width + 16;
    if (lines.length === 1 && end < this.right - 30) {
      ctx.fillStyle = THEME.line;
      ctx.fillRect(end, this.y - s * 0.82, this.right - end, 2);
    }
    ctx.restore();
    this.gap(8);
  }

  text(str, { size = 30, weight = 400, color = THEME.text, lineHeight = 1.32, x = this.pad, width = this.contentWidth } = {}) {
    const { ctx } = this;
    ctx.font = font(size, weight);
    ctx.fillStyle = color;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    for (const line of this.wrap(str, width)) {
      ctx.fillText(line, x, this.y);
      this.y += size * lineHeight;
    }
  }

  /** Label on the left, value on the right of the same line. */
  kv(label, value, { size = 30, color = THEME.text } = {}) {
    const { ctx } = this;
    ctx.textBaseline = 'top';
    ctx.font = font(size, 400);
    ctx.fillStyle = THEME.dim;
    ctx.textAlign = 'left';
    ctx.fillText(label, this.pad, this.y);
    ctx.font = font(size, 700);
    ctx.fillStyle = color;
    ctx.textAlign = 'right';
    ctx.fillText(String(value), this.right, this.y);
    ctx.textAlign = 'left';
    this.y += size * 1.4;
  }

  /** Text in a box with the accent down its left edge. */
  box(str, { size = 28, color = THEME.text } = {}) {
    const { ctx } = this;
    ctx.font = font(size, 400);
    const inner = this.contentWidth - 48;
    const h = this.wrap(str, inner).length * size * 1.32 + 40;
    ctx.fillStyle = THEME.box;
    ctx.fillRect(this.pad, this.y, this.contentWidth, h);
    ctx.fillStyle = THEME.brand;
    ctx.fillRect(this.pad, this.y, 7, h);
    const y0 = this.y;
    this.y += 20;
    this.text(str, { size, color, x: this.pad + 24, width: inner });
    this.y = y0 + h + 12;
  }

  /**
   * One button. look: 'cell' (square, in a grid), 'slant' (on its own). tone: 'good' or 'danger'; color: a quiz answer’s own colour.
   * The chosen one (active) is filled; the one pointed at is filled in the accent.
   */
  button({ id, label, onClick, active = false, disabled = false, tone = null, color = null, look = 'cell' }, x, y, w, h, size) {
    const { ctx } = this;
    id = id ?? `auto-${this.auto++}`;
    const hover = this.panel.hoverId === id && !disabled;
    const pressed = this.panel.pressed?.id === id && !disabled;
    const inset = pressed ? 3 : 0;
    const toned = color ?? (tone === 'danger' ? THEME.bad : tone === 'good' ? THEME.good : null);
    const shape = () => {
      if (look === 'slant') slant(ctx, x + inset + 1, y + inset + 1, w - inset * 2 - 2, h - inset * 2 - 2);
      else {
        ctx.beginPath();
        ctx.rect(x + inset + 1, y + inset + 1, w - inset * 2 - 2, h - inset * 2 - 2);
      }
    };
    const filled = !disabled && (active || hover || toned);
    const chosen = color && active; // a chosen quiz answer keeps its colour, ringed
    shape();
    ctx.fillStyle = disabled ? THEME.bg2 : hover && !color ? THEME.hover : toned ?? (active ? THEME.fill : look === 'slant' ? THEME.bg : THEME.surface);
    ctx.fill();
    ctx.lineWidth = chosen || (color && hover) ? 6 : 2;
    ctx.strokeStyle = chosen || (color && hover) ? THEME.text : filled ? ctx.fillStyle : disabled ? THEME.line : THEME.edge;
    ctx.stroke();
    let s = size;
    ctx.font = font(s, filled ? 700 : 500);
    while (s > 16 && ctx.measureText(label).width > w - 28) ctx.font = font(--s, filled ? 700 : 500);
    ctx.fillStyle = disabled ? THEME.faint : hover && !color ? THEME.onHover : toned ? '#ffffff' : active ? THEME.on : THEME.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    this.panel.buttons.push({ id, x, y, w, h, onClick, disabled, fixed: this.fixed });
  }

  /**
   * A list of choices, one per row, like a contents page. A label starting "1. " or "A   " has that mark in a box.
   * The chosen row is lifted, with the accent down its left edge. Long labels wrap.
   */
  list(specs, { height = 58, size = 24 } = {}) {
    const { ctx } = this;
    if (this.y === this.listEnd) this.y -= 12; // straight after another list: one list
    for (const spec of specs) {
      const id = spec.id ?? `auto-${this.auto++}`;
      const hover = this.panel.hoverId === id && !spec.disabled;
      const [, mark = null, label] = /^(?:(\d{1,2}|[A-F])(?:\.\s+|\s{2,}))?([\s\S]*)$/.exec(spec.label);
      const tx = this.pad + (mark ? 58 : 16);
      const weight = spec.active ? 700 : 400;
      ctx.font = font(size, weight);
      const lines = this.wrap(label, this.right - tx - 34);
      const h = Math.max(height, lines.length * size * 1.25 + 20);
      const x = this.pad - 12;
      const w = this.contentWidth + 24;
      const toned = spec.tone === 'danger' ? THEME.bad : spec.tone === 'good' ? THEME.good : null;
      if (hover || spec.active || toned) {
        ctx.fillStyle = hover ? THEME.hover : THEME.surface;
        ctx.fillRect(x, this.y, w, h);
      }
      if (!hover && (spec.active || toned)) {
        ctx.fillStyle = toned ?? THEME.brand;
        ctx.fillRect(x, this.y, 7, h);
      }
      const color = spec.disabled ? THEME.faint : hover ? THEME.onHover : THEME.text;
      if (mark) {
        ctx.fillStyle = hover ? THEME.onHover : spec.active ? THEME.fill : THEME.bg2;
        ctx.fillRect(this.pad + 4, this.y + h / 2 - 18, 36, 36);
        ctx.font = serif(22);
        ctx.fillStyle = hover ? THEME.hover : spec.active ? THEME.on : color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(mark, this.pad + 22, this.y + h / 2 + 1);
      }
      ctx.font = font(size, weight);
      ctx.fillStyle = color;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const top = this.y + h / 2 - ((lines.length - 1) * size * 1.25) / 2 + 1;
      lines.forEach((line, i) => ctx.fillText(line, tx, top + i * size * 1.25));
      if (spec.active && !hover) {
        ctx.fillStyle = toned ?? THEME.brand;
        triangle(ctx, this.right - 18, this.y + h / 2, 13);
      }
      ctx.fillStyle = THEME.line;
      ctx.fillRect(this.pad, this.y + h - 1.5, this.contentWidth, 1.5);
      ctx.textBaseline = 'top';
      this.panel.buttons.push({ id, x, y: this.y, w, h, onClick: spec.onClick, disabled: !!spec.disabled, fixed: this.fixed });
      this.y += h;
    }
    this.gap(12);
    this.listEnd = this.y;
  }

  /**
   * The panel's title with small square buttons on the right (e.g. ⚙ settings, × close). The lesson's own panel has
   * the subject above the title and a rule below, as on the website.
   * icons: [{ id, label, onClick, active }]
   */
  header(text, icons = [], { size = 42 } = {}) {
    const { ctx } = this;
    const d = 64;
    const room = icons.length * (d + 12);
    const of = this.panel.mesh.name === 'controls' ? subject() : null;
    if (of) {
      ctx.save();
      ctx.fillStyle = of.color;
      ctx.fillRect(this.pad, this.y - 6, 13, 13);
      ctx.letterSpacing = '2px';
      ctx.font = font(19, 700);
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(of.name.toUpperCase(), this.pad + 24, this.y + 1);
      ctx.restore();
      this.y += 14;
      size = 54;
    }
    let s = size;
    ctx.font = serif(s);
    while (s > 22 && ctx.measureText(text).width > this.contentWidth - room) ctx.font = serif(--s);
    ctx.fillStyle = THEME.text;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(text, this.pad, this.y + d / 2 + 2);
    icons.forEach((ic, i) => {
      const x = this.right - (icons.length - i) * (d + 12) + 12;
      this.button({ ...ic, id: ic.id }, x, this.y, d, d, 34);
    });
    ctx.textBaseline = 'top';
    this.y += d + 10;
    ctx.fillStyle = THEME.edge;
    ctx.fillRect(0, this.y, this.W, 3);
    this.y += 18;
  }

  /**
   * A row of tabs: words with a rule below, the chosen one underlined in the accent. specs: [{ id, label, active, onClick }]
   */
  tabs(specs, { height = 58, gap = 8, cols = specs.length } = {}) {
    const { ctx } = this;
    const size = labelSize(height);
    const rows = Math.ceil(specs.length / cols);
    specs.forEach((spec, i) => {
      const { x, y, w } = this.cell(i, specs.length, cols, height, gap);
      const id = spec.id ?? `auto-${this.auto++}`;
      const hover = this.panel.hoverId === id && !spec.disabled;
      if (hover) {
        ctx.fillStyle = THEME.hover;
        ctx.fillRect(x, y, w, height - 6);
      }
      const weight = spec.active ? 700 : 500;
      let s = size;
      ctx.font = font(s, weight);
      while (s > 15 && ctx.measureText(spec.label).width > w - 12) ctx.font = font(--s, weight);
      ctx.fillStyle = hover ? THEME.onHover : spec.active ? THEME.text : THEME.dim;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(spec.label, x + w / 2, y + height / 2 - 1);
      if (spec.active && !hover) {
        const u = ctx.measureText(spec.label).width;
        ctx.fillStyle = THEME.brand;
        ctx.fillRect(x + (w - u) / 2, y + height - 8, u, 6);
      }
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      this.panel.buttons.push({ id, x, y, w, h: height, onClick: spec.onClick, disabled: !!spec.disabled, fixed: this.fixed });
    });
    this.y += rows * (height + gap) - gap;
    ctx.fillStyle = THEME.line;
    ctx.fillRect(this.pad, this.y - 2, this.contentWidth, 2);
    this.y += 14;
  }

  /** A grid of buttons, `cols` per row (defaults to all in one row). */
  buttons(specs, { cols = specs.length, height = 76, size = 30, gap = 14 } = {}) {
    size = labelSize(height);
    const look = specs.length === 1 ? 'slant' : 'cell'; // a button on its own has the website's slanted ends
    specs.forEach((spec, i) => {
      const { x, y, w } = this.cell(i, specs.length, cols, height, gap);
      this.button({ look, ...spec }, x, y, w, height, size);
    });
    this.y += Math.ceil(specs.length / cols) * (height + gap);
  }

  /**
   * Where the i-th of n buttons goes in a grid of `cols` columns. A part-filled last row
   * shares out the full width (no lone half-width button with an empty space beside it).
   */
  cell(i, n, cols, height, gap) {
    const row = Math.floor(i / cols);
    const rows = Math.ceil(n / cols);
    const inRow = row === rows - 1 ? n - row * cols : cols;
    const col = i - row * cols;
    const w = (this.contentWidth - gap * (inRow - 1)) / inRow;
    return { x: this.pad + col * (w + gap), y: this.y + row * (height + gap), w };
  }

  /** A how-to sentence for this panel. It is not drawn here: the Activity or Help card shows it, so the panel keeps to its buttons. */
  hint(str) {
    this.panel.hints.push(str);
  }

  /** Horizontal bar with a label and value, e.g. for energy. */
  bar(label, value, max, color, unit = 'kJ') {
    const { ctx } = this;
    ctx.font = font(24, 600);
    ctx.fillStyle = THEME.dim;
    ctx.textBaseline = 'top';
    ctx.fillText(label, this.pad, this.y);
    ctx.textAlign = 'right';
    ctx.fillStyle = THEME.text;
    ctx.fillText(`${Math.round(value)} ${unit}`, this.right, this.y);
    ctx.textAlign = 'left';
    this.y += 32;
    ctx.fillStyle = THEME.line;
    ctx.fillRect(this.pad, this.y, this.contentWidth, 22);
    ctx.fillStyle = color;
    ctx.fillRect(this.pad, this.y, Math.max(0, Math.min(1, value / max)) * this.contentWidth, 22);
    this.y += 36;
  }

  /** "Protons   [−]  6  [+]" */
  stepper(label, value, { id, onMinus, onPlus, color = THEME.text, size = 34 }) {
    const { ctx } = this;
    const h = 76;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(this.pad + 16, this.y + h / 2, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = font(size, 600);
    ctx.fillStyle = THEME.text;
    ctx.textBaseline = 'middle';
    ctx.fillText(label, this.pad + 46, this.y + h / 2);
    const bw = 110;
    const right = this.right;
    this.button({ id: `${id}-plus`, label: '+', onClick: onPlus }, right - bw, this.y, bw, h, 46);
    let v = 44;
    ctx.font = font(v, 700);
    while (v > 18 && ctx.measureText(String(value)).width > 128) ctx.font = font(--v, 700);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = THEME.text;
    ctx.fillText(String(value), right - bw - 70, this.y + h / 2);
    ctx.textAlign = 'left';
    this.button({ id: `${id}-minus`, label: '−', onClick: onMinus }, right - bw * 2 - 140, this.y, bw, h, 46);
    ctx.textBaseline = 'top';
    this.y += h + 14;
  }
}
