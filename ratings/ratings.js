// The owner's ratings page: reads the encrypted ratings with the private key chosen here (kept in memory, never sent or stored).
import { fetchRatings, summarise } from '../shared/feedback/read.js';

const $ = (id) => document.getElementById(id);
let key = null;
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const stars = (n) => '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n));

$('key').onchange = async (e) => {
  try { key = JSON.parse(await e.target.files[0].text()); $('load').disabled = false; $('status').textContent = ''; } catch { key = null; $('load').disabled = true; $('status').textContent = 'That file is not a key file.'; }
};

$('load').onclick = async () => {
  $('load').disabled = true;
  $('status').textContent = 'Fetching the ratings…';
  try {
    const rows = await fetchRatings(key);
    const sums = Object.entries(summarise(rows)).sort((a, b) => b[1].avg - a[1].avg);
    $('status').textContent = `${rows.length} ratings in all.`;
    const all = rows.length ? rows.reduce((t, r) => t + r.stars, 0) / rows.length : 0;
    $('out').innerHTML = rows.length
      ? `<div class="box"><b>All lessons:</b> <span class="stars">${stars(all)}</span> ${all.toFixed(1)} from ${rows.length}</div>
         <table><tr><th>Lesson</th><th>Average</th><th class="num">Ratings</th><th class="num">5</th><th class="num">4</th><th class="num">3</th><th class="num">2</th><th class="num">1</th><th class="num">0</th></tr>
         ${sums.map(([l, s]) => `<tr><td>${esc(l)}</td><td><span class="stars">${stars(s.avg)}</span> ${s.avg.toFixed(1)}</td><td class="num">${s.n}</td>${[5, 4, 3, 2, 1, 0].map((i) => `<td class="num">${s.counts[i]}</td>`).join('')}</tr>`).join('')}</table>
         <h2>Latest</h2><table>${rows.slice(-20).reverse().map((r) => `<tr><td>${esc(r.at.slice(0, 16).replace('T', ' '))}</td><td>${esc(r.lesson)}</td><td class="stars">${stars(r.stars)}</td></tr>`).join('')}</table>`
      : '<p>No ratings yet.</p>';
  } catch (err) {
    $('status').textContent = `Could not read the ratings: ${err.message}`;
  }
  $('load').disabled = false;
};
