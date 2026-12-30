// 店ごとの共有プレビュー: public/place/<id>.html を data.js から生成する。
// SNSクローラには店名・店主の言葉入りOGPを見せ、人には ?place=<id> へ即リダイレクト。
import { mkdirSync, writeFileSync } from 'node:fs';
import { PLACES } from '../src/data.js';
const esc = (t) => String(t ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const OG_IMAGE = 'https://images.weserv.nl/?url=joculator-yy.github.io/boku-map/og.svg%3Fv%3D20261230&w=1200&h=630&fit=cover&output=png';
mkdirSync(new URL('../public/place/', import.meta.url), { recursive: true });
for (const p of PLACES) {
  const title = `${p.name}｜BOKU MAP`;
  const desc = `${p.prefecture}・${p.city} ${p.name}。${p.person}「${p.quote}」※BETA版・架空の店です`;
  const target = `../?place=${p.id}`;
  const html = `<!doctype html>
<html lang="ja"><head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}" />
<link rel="canonical" href="https://joculator-yy.github.io/boku-map/?place=${p.id}" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="BOKU MAP" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(desc)}" />
<meta property="og:url" content="https://joculator-yy.github.io/boku-map/place/${p.id}.html" />
<meta property="og:image" content="${OG_IMAGE}" />
<meta property="og:image:type" content="image/png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${esc(title)}" />
<meta name="twitter:description" content="${esc(desc)}" />
<meta name="twitter:image" content="${OG_IMAGE}" />
<meta http-equiv="refresh" content="0; url=${target}" />
<script>location.replace(${JSON.stringify(target)});</script>
</head><body>
<p>${esc(p.prefecture)}・${esc(p.city)} ${esc(p.name)}。${esc(p.person)}「${esc(p.quote)}」</p>
<p><a href="${target}">BOKU MAPを見る</a>（BETA版・架空の店です）</p>
</body></html>
`;
  writeFileSync(new URL(`../public/place/${p.id}.html`, import.meta.url), html);
}
console.log(`generate-place-pages: ${PLACES.length}ページ生成`);
