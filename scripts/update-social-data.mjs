// SNS静的データの半自動更新。取得は人が公式アカウントで確認し、
// 確認済みJSONだけを渡す。未確認の新着は作らない。
// 使い方: node scripts/update-social-data.mjs social-input.json
// 入力例: {"threads":{"updated":"2027-01-01","recent":[{"date":"2027-01-01","title":"...","likes":0,"url":"https://www.threads.com/@boku_magazine/post/..."}]}}
// instagram / note も同じ形。渡した面だけを差し替え、他は残す。
import { readFileSync, writeFileSync } from 'node:fs';

const inputPath = process.argv[2];
if (!inputPath) { console.error('usage: node scripts/update-social-data.mjs <input.json>'); process.exit(1); }
const input = JSON.parse(readFileSync(inputPath, 'utf8'));
const current = await import('../src/social-data.js');
const sections = {
  threads: { recent: current.THREADS_RECENT, updated: current.THREADS_UPDATED, host: 'www.threads.com', label: 'Threads' },
  instagram: { recent: current.INSTAGRAM_RECENT, updated: current.INSTAGRAM_UPDATED, host: 'www.instagram.com', label: 'Instagram' },
  note: { recent: current.NOTE_RECENT, updated: current.NOTE_UPDATED, host: 'note.com', label: 'note' },
};
const dateOk = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || '') && new Date(`${value}T00:00:00+09:00`).getTime() <= Date.now() + 86400000;
for (const [key, section] of Object.entries(sections)) {
  const next = input[key];
  if (!next) continue;
  if (!dateOk(next.updated)) throw new Error(`${key}.updated は未来でない YYYY-MM-DD`);
  if (!Array.isArray(next.recent) || next.recent.length < 1 || next.recent.length > 8) throw new Error(`${key}.recent は1〜8件`);
  for (const post of next.recent) {
    if (!dateOk(post.date) || !String(post.title || '').trim()) throw new Error(`${key}: date/title が不正`);
    const url = new URL(post.url);
    if (url.protocol !== 'https:' || url.hostname !== section.host) throw new Error(`${key}: 公式URLでない ${post.url}`);
    if (post.likes != null && (!Number.isInteger(post.likes) || post.likes < 0)) throw new Error(`${key}: likes が不正`);
  }
  section.recent = [...next.recent].sort((a, b) => b.date.localeCompare(a.date));
  section.updated = next.updated;
}
const emit = (name, section) => `// ${section.label}直近投稿（${section.updated}確認・要約タイトル。原文はリンク先で）\nexport const ${name}_RECENT = ${JSON.stringify(section.recent, null, 2)};\nexport const ${name}_UPDATED = '${section.updated}';`;
writeFileSync(new URL('../src/social-data.js', import.meta.url), `// SNS直近投稿データ（静的埋め込み）。更新は scripts/update-social-data.mjs で、公式で確認したJSONだけを渡す。\n${emit('THREADS', sections.threads)}\n${emit('INSTAGRAM', sections.instagram)}\n${emit('NOTE', sections.note)}\n`);
console.log('social-data updated:', Object.keys(input).join(', '));
