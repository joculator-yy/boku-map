// Static regression checks for the surfaces users actually touch.
// Visual 390x844 checks still run in Chromium before publish; this
// script catches missing wiring, stale wording and forbidden additions.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { PLACES } from '../src/data.js';
import { FEATURES } from '../src/editorial.js';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const app = read('src/App.jsx');
const requestModal = read('src/request-modal.jsx');
const editorial = read('src/editorial.js');
const css = `${read('src/index.css')}\n${read('src/features.css')}`;
const weightedScroll = read('src/weighted-scroll.js');
const shareImage = read('src/share-image.js');
const deepLink = read('src/deep-link.js');
const failures = [];
const check = (condition, message) => { if (!condition) failures.push(message); };

const requiredAppText = [
  "TODAY'S PICKS",
  'BOKU MAPを見る',
  'MY LIST',
  '今週の九州',
  '友達と選ぶ',
  '会えた記録',
  'PASSの理由（任意）',
  'が推す人',
  'OWNER\'S DAY',
  'boku-time-rail',
  'styleBokuMap',
  'attachWeightedScroll',
  'weightedScrollTo',
  '行く方法を選ぶ',
  'Google Mapsで経路を見る',
  '人物カード',
  'いつ行く？',
  '空き状況の確認ではない',
  '約束を画像でシェア',
  '半日コース',
  '1日コース',
  '移動の概算',
  'socialFreshness',
  '写真はInstagramで',
  '掲載状態',
  '推す人の許可',
  'isFirstVisit',
  'renderWeeklyFeature',
  'boku-collection-hero',
  '今日の3軒を選ぶ',
  'is-mini',
  'boku-quiet-actions',
  'boku-promise-hero',
  'boku-plan-sort',
  'boku-course-toggle',
  'boku-go-hero',
  'socialRecent',
  "import('./social-data.js')",
  "import('./map-style.js')",
  'boku-pane-safe-end',
];
requiredAppText.forEach((text) => check(app.includes(text), `App.jsx missing: ${text}`));

const requiredCss = [
  '.boku-time-rail',
  '.boku-feature',
  '.boku-together',
  '.boku-budget',
  '.boku-met-album',
  '.boku-people-link',
  '.boku-owner-day',
  '.boku-pass-reason',
  '.boku-zoom-close .boku-pin-label .label-quote',
  'overflow-y: hidden !important',
  '.boku-weighted-active',
  '.boku-go-sheet',
  '.boku-person-card',
  '.boku-promise-slots',
  '.boku-itinerary',
  '.boku-rec-prep',
  '.boku-filter-tools',
  'padding:10px 22px 52px',
  '.boku-request-fab.is-mini',
  '.boku-picks-btn.is-first-visit',
  '.boku-feature.is-returning',
  '.boku-collection-hero',
  '.boku-quiet-actions',
  '.boku-pane-safe-end',
];
requiredCss.forEach((text) => check(css.includes(text), `CSS missing: ${text}`));

check(PLACES.length === 11, `beta places should stay 11, got ${PLACES.length}`);
check(new Set(PLACES.map((place) => place.prefecture)).size === 7, 'beta places should cover 7 prefectures');
PLACES.forEach((place) => {
  check(PLACES.some((other) => other.id === place.recommends), `${place.id}: recommends target missing`);
  check(Array.isArray(place.day) && place.day.length >= 3, `${place.id}: owner day missing`);
  check(Boolean(place.voice), `${place.id}: owner voice missing`);
  check(Boolean(place.permission && place.photoCredit && place.photoScope && place.status && place.recommendPermission), `${place.id}: editorial fields missing`);
});
FEATURES.forEach((feature) => {
  check(feature.ids.length === 3, `${feature.id}: feature should have 3 people`);
  feature.ids.forEach((id) => check(PLACES.some((place) => place.id === id), `${feature.id}: unknown place ${id}`));
});

const forbidden = ['わたしの九州', 'MY KYUSHU', '地図を見る', 'KYUSHU — PEOPLE & SHOPS'];
forbidden.forEach((text) => check(!app.includes(text), `stale wording returned: ${text}`));
check(!/analytics|gtag\(|ranking/i.test(app), 'analytics/ranking should not be added');
check(weightedScroll.includes('INERTIA_SCALE = 0.5'), 'weighted scroll inertia should stay damped');
check(weightedScroll.includes('INERTIA_TAU = 230'), 'weighted scroll should settle sooner');
['この人、いいよって誰？','写真使用許可','店主が推す人','営業時間確認','自動送信はしない'].forEach((text) => check(requestModal.includes(text), `request modal missing: ${text}`));
['placeStatusLabel','socialFreshness','isClosedPlace'].forEach((text) => check(editorial.includes(text), `editorial missing: ${text}`));
check(!app.includes('boku-sheet-maps'), 'duplicate expanded map links should stay removed');
check((app.match(/boku-go-hero/g) || []).length === 2, 'GO sheet should have one maps hero per preference branch');
check(!app.includes("from './social-data.js'"), 'social data should stay lazy');
check(!app.includes("from './map-style.js'"), 'map style should stay lazy');
check(existsSync(new URL('docs/pilot-place.example.json', root)), 'pilot template missing');
check(existsSync(new URL('scripts/validate-pilot.mjs', root)), 'pilot validator missing');
check(PLACES.every((place) => !place.real), 'real pilot shop should not be published yet');
check(app.indexOf('boku-filter-tools') < app.indexOf('boku-panel-tabs'), 'remaining time/hint should live on filter side');
check(app.indexOf('boku-people-link-compact') < app.indexOf('boku-sheet-judge'), 'people link should sit under owner quote');
// 2027-01-01 P0: night contrast / dedupe / weekend slots / inline hint
check(css.includes('.boku-night .boku-go-actions .boku-go-hero{color:#111110;background:#fafafa'), 'night GO hero should stay high contrast');
check(css.includes('.boku-card-save{background:transparent!important'), 'card save should not render as a dark disc');
check(!app.includes('boku-first-hint') && !css.includes('.boku-first-hint') && !app.includes('はじめて？'), 'duplicate first hint row should stay removed');
check(app.includes('{isFirstVisit && renderWeeklyFeature()}'), 'weekly feature should sit at top on first visit');
check(app.includes('{!isFirstVisit && renderWeeklyFeature()}'), 'weekly feature should move behind shop list on return visits');
check(app.indexOf('{!isFirstVisit && renderWeeklyFeature()}') > app.indexOf('data-place-card'), 'returning weekly feature should render after shop cards');
check(css.includes('@media(prefers-reduced-motion:reduce){.boku-picks-btn.is-first-visit{animation:none}}'), 'first-visit PICKS emphasis should respect reduced motion');
check(app.includes('{savedPrefs}県の{savedPlaces.length}人に会いに行く'), 'MY LIST heading should be the short people count');
check(!app.includes("savedPlaces.map((pl) => pl.person).filter(Boolean).slice(0, 3)"), 'MY LIST heading should not list owner names');
check((app.match(/記録を書き出す/g) || []).length === 1 && app.indexOf('記録を書き出す') < app.indexOf('boku-controls'), 'record export should live only in settings');
check((app.match(/記録を読み込む/g) || []).length === 1 && app.indexOf('記録を読み込む') < app.indexOf('boku-controls'), 'record import should live only in settings');
check(app.includes('className="boku-collection-hero"'), 'MY LIST friend link should be the single hero action');
check(!app.includes('MY LIST {savedPlaces.length}軒'), 'MY LIST heading should not duplicate the top chip');
check(app.includes('訪れた県 {visitedPrefs.size}/7'), 'prefecture progress should be one quiet line');
check(app.includes('直近の週末から選んでね'), 'promise slots should be the coming weekend');
check(!app.includes('[1, 3].flatMap'), 'promise slots should not skip a day');

// 2027-01-01 site three: card status / quiet top / dock idle
check(app.includes('boku-card-status') && css.includes('.boku-card-status'), 'card status line missing');
check(app.includes('cardStatus(place, previewDate, timePreview, mapHour)'), 'card status should follow time rail preview');
check(app.includes("myPos && place.dist != null ? `車で約"), 'card travel estimate should need location permission');
check(app.indexOf('boku-filter-near-row') < app.indexOf('boku-chip-row'), 'near sort should live on search/filter side');
check((app.match(/近い順 ✓/g) || []).length === 1, 'near sort button should appear once');
check(app.includes('useState(true)') && app.includes('ref.accum >= 24') && app.includes('}, 900)'), 'dock should start mini, shrink after real scroll, expand after idle');
check(css.includes('.boku-chip-row{gap:14px}'), 'prefecture tabs should show more at 390px');

// platform blueprint: connect / work / support receivers, no fabricated sponsor
check(app.includes('今日、誰に会いに行く？') && app.includes('meetShareText'), 'share text should use the meet axis');
check(app.includes("import('./share-image.js')") && shareImage.includes('faceImgs') && shareImage.includes('写真：'), 'share image should stay lazy with faces and credit');
check(app.includes('boku-people-credit') && app.includes('さんの推薦') && app.includes('撮影：'), 'detail should show photo credit and recommender when present');
check(PLACES.every((place) => place.recommender === ''), 'beta places must not fabricate recommenders');
check(FEATURES.every((f) => f.sponsor === null && f.pr === false), 'beta feature must not fabricate sponsor/PR');
check(app.includes('Supported by') && app.includes('boku-feature-pr'), 'sponsor/PR receiver missing');
check(app.includes('BOKUを支える') && !app.includes('サブスクリプション開始'), 'support link should not claim subscription started');
['お店を紹介する','人を紹介する','クリエイターとして参加する','撮影・制作を頼む','推薦者：','自動送信はしない'].forEach((text) => check(requestModal.includes(text), `request modal platform missing: ${text}`));
check(requestModal.indexOf("'お店を紹介する'") < requestModal.indexOf("'人を紹介する'"), 'shop recommend should be first entry');
check(requestModal.includes("draft.mode : 'shop'"), 'recommend should open on shop by default');
['おすすめのお店、教えて？','店名だけでもOK','雰囲気やメニューで推せる店を','BOKU MAPに載せてほしいお店','県・エリア：','お店のInstagram','また行きたい'].forEach((text) => check(requestModal.includes(text), `shop recommend missing: ${text}`));
check(requestModal.includes('area, instagram') && requestModal.includes('draft.area') && requestModal.includes('draft.instagram'), 'shop draft should keep area and instagram');
check(css.includes('.boku-rec-mode') && css.includes('.boku-support-link') && css.includes('.boku-people-credit'), 'platform CSS missing');
// shop-info entry beside people entry
check(app.includes('店名・エリア・営業中・メニューで探す') && app.includes("'営業中', '朝'"), 'shop-info search entry missing');
check(app.includes('boku-shopinfo') && css.includes('.boku-card-status>span:last-child'), 'shop info should show on card and detail');
check(PLACES.every((place) => typeof place.shopInfo === 'string' && place.shopInfo.length > 0), 'beta shopInfo should stay within existing notes');
check(app.includes('matchesQuery(p, query, previewDate)') && app.includes('isOpenAt(place, date)'), 'open-now search should follow preview time');

if (existsSync(new URL('dist/index.html', root))) {
  const distFiles = readdirSync(new URL('dist/assets/', root));
  const bundle = distFiles
    .filter((file) => /^index-.*\.js$/.test(file))
    .map((file) => read(`dist/assets/${file}`))
    .join('\n');
  ['今週の九州', '友達と選ぶ', '会えた記録', 'PASSの理由', '半日コース', 'いつ行く'].forEach((text) => {
    check(bundle.includes(text), `dist bundle missing: ${text}`);
  });
}

// social deep links: app first on mobile, web fallback, no invented schemes
check(deepLink.includes('instagram://user?username=') && deepLink.includes('instagram://media?id='), 'instagram app links missing');
check(deepLink.includes('visibilitychange') && deepLink.includes('pagehide') && deepLink.includes('1400'), 'deep link fallback guard missing');
check(!/threads:\/\/|snssdk/.test(deepLink), 'unverified Threads/TikTok scheme should not be invented');
check(app.includes('https://www.tiktok.com/@boku_magazine') && app.includes('TikTokで見る') && app.includes('social("https://www.tiktok.com/@boku_magazine")'), 'TikTok link missing');
check((app.match(/social\(/g) || []).length >= 7 && requestModal.includes('openSocialLink(e, BOKU_INSTAGRAM_URL)'), 'social links should use deep-link handler');

if (failures.length) {
  failures.forEach((failure) => console.error('regression:', failure));
  process.exit(1);
}
console.log('regression-check: OK');
