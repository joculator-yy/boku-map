// 初期表示の容量上限: index JS/CSS が増えたら気づけるようにする
import { readdirSync, statSync } from 'node:fs';
const dir = new URL('../dist/assets/', import.meta.url);
let initial = 0;
for (const f of readdirSync(dir)) {
  if (/^index-.*\.(js|css)$/.test(f)) { const n = statSync(new URL(f, dir)).size; initial += n; console.log(f, Math.round(n/1024)+'KB'); }
}
console.log('initial index total', Math.round(initial/1024)+'KB');
if (initial > 620*1024) { console.error('bundle budget exceeded: 620KB'); process.exit(1); }
