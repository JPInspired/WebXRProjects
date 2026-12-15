// Publishes the star averages shown on the lesson cards: reads the ratings, then writes assets/ratings.json.
// Usage: node tools/feedback/publish.mjs [path to private-key.jwk]   (then commit and push assets/ratings.json)
// Only lessons with at least MIN_RATINGS ratings are published, so one vote never stands for a lesson.
import fs from 'node:fs';
import { fetchRatings, summarise } from '../../shared/feedback/read.js';

export const MIN_RATINGS = 3;
const keyPath = process.argv[2] || 'C:/Users/Joao.Pedro/Documents/InspiredXR/Feedback/private-key.jwk';
const sums = summarise(await fetchRatings(JSON.parse(fs.readFileSync(keyPath, 'utf8'))));
const out = {};
for (const [lesson, s] of Object.entries(sums).sort()) if (s.n >= MIN_RATINGS) out[lesson] = { avg: Math.round(s.avg * 10) / 10, n: s.n };
fs.writeFileSync(new URL('../../assets/ratings.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');
console.log(`Published ${Object.keys(out).length} lessons (${Object.keys(sums).length - Object.keys(out).length} still have fewer than ${MIN_RATINGS} ratings).`);
