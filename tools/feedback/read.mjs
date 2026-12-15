// Prints the teachers' lesson ratings. Usage: node tools/feedback/read.mjs [path to private-key.jwk]
// (The ratings page on the website shows the same; the private key lives outside the project and is never committed.)
import fs from 'node:fs';
import { fetchRatings, summarise } from '../../shared/feedback/read.js';

const keyPath = process.argv[2] || 'C:/Users/Joao.Pedro/Documents/InspiredXR/Feedback/private-key.jwk';
const rows = await fetchRatings(JSON.parse(fs.readFileSync(keyPath, 'utf8')));
console.log(`${rows.length} ratings\n`);
for (const r of rows) console.log(`${r.at.slice(0, 16).replace('T', ' ')}  ${r.stars} ★  ${r.lesson}  (${r.device})`);
console.log('\nAverage per lesson:');
for (const [l, s] of Object.entries(summarise(rows)).sort()) console.log(`${l.padEnd(24)} ${s.avg.toFixed(1)} from ${s.n}`);
