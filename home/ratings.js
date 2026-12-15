// The star average on each lesson card, from assets/ratings.json (made by tools/feedback/publish.mjs from teachers' ratings).
// A lesson with too few ratings has no entry, so nothing is shown for it.
const data = await fetch('assets/ratings.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
for (const card of document.querySelectorAll('.card[data-lesson]')) {
  const r = data[card.dataset.lesson];
  const actions = card.querySelector('.actions');
  if (!r || !actions) continue;
  const el = document.createElement('span');
  el.className = 'rating';
  el.setAttribute('aria-label', `Teachers rate this lesson ${r.avg.toFixed(1)} out of 5 stars, from ${r.n} ratings`);
  el.innerHTML = `<span class="stars" aria-hidden="true"><span style="width:${(r.avg / 5) * 100}%">★★★★★</span>★★★★★</span> <b>${r.avg.toFixed(1)}</b> <span class="n">(${r.n})</span>`;
  actions.append(el);
}
