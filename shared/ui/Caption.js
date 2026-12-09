// The explanation card as a short caption (the new menus): the title and the first sentence, with a round More
// button for the rest. A lesson calls it from its card's drawing code, once the card is showing an explanation:
//   return drawCaption(ui, app, e);
// A lesson whose card also does other jobs (a tour, a monitor, a flow view) overrides captionActive() to say when
// the card is only a caption; then the card shrinks to fit its words (LessonApp.fitCaption).

export function drawCaption(ui, app, e) {
  const first = e.text.match(/^.*?[.!?](\s|$)/)?.[0].trim() ?? e.text;
  const more = first.length < e.text.length;
  const open = more && app.captionOpen === e.title;
  ui.y = 24;
  ui.text(e.title, { size: 30, weight: 700, width: ui.contentWidth - 70 });
  ui.gap(2);
  ui.text(open ? e.text : first, { size: 25, lineHeight: 1.3 });
  if (more) {
    ui.gap(6);
    ui.button({ id: 'caption-more', label: open ? 'Less' : 'More', pill: true, onClick: () => { app.captionOpen = open ? null : e.title; app.refresh(); } }, ui.pad, ui.y, 130, 46, 22);
    ui.y += 52;
  }
  ui.button({ id: 'explain-close', label: '×', pill: true, onClick: () => app.set({ explain: null }) }, ui.right - 56, 20, 56, 56, 36);
}
