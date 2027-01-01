// 実店化データ検証: 座標・営業時間・Instagram・写真クレジット・最終確認日
// ベータ（架空）は警告のみ。place.real === true の店は必須項目をエラーにする。
import { PLACES, PREFECTURES } from '../src/data.js';
const errors = [], warnings = [];
const ids = new Set();
for (const p of PLACES) {
  const tag = p.id || p.name || '(no id)';
  const req = (cond, msg) => { if (!cond) (p.real ? errors : warnings).push(`${tag}: ${msg}`); };
  if (!p.id || !/^[a-z0-9-]+$/.test(p.id)) errors.push(`${tag}: id は英小文字・数字・ハイフン`);
  if (ids.has(p.id)) errors.push(`${tag}: id 重複`); ids.add(p.id);
  for (const f of ['name','person','quote','prefecture','city','category','hours','note','address'])
    if (!p[f]) errors.push(`${tag}: ${f} が空`);
  if (!PREFECTURES.slice(1).includes(p.prefecture)) errors.push(`${tag}: prefecture が九州7県でない`);
  if (!(p.lat >= 30.9 && p.lat <= 34.3 && p.lng >= 129.2 && p.lng <= 132.3)) errors.push(`${tag}: 座標が九州の範囲外 (${p.lat},${p.lng})`);
  if (!/\d{1,2}:\d{2}\s*[–—-]\s*\d{1,2}:\d{2}/.test(p.hours || '')) req(false, `営業時間が「H:MM–H:MM」形式でない: ${p.hours}`);
  if (!Array.isArray(p.slots) || !p.slots.length || p.slots.some(s => !['morning','day','night'].includes(s))) errors.push(`${tag}: slots 不正`);
  if (p.instagram && !/^[A-Za-z0-9._]{1,30}$/.test(p.instagram)) errors.push(`${tag}: instagram ハンドル不正`);
  req(!!p.verifiedAt, '最終確認日 verifiedAt がない');
  if (p.verifiedAt && !/^\d{4}-\d{2}-\d{2}$/.test(p.verifiedAt)) errors.push(`${tag}: verifiedAt は YYYY-MM-DD`);
  if (p.ownerPhoto) req(!!p.photoCredit, '店主写真があるのに photoCredit がない');
  req(!!p.instagram, '店の Instagram がない');
  req(!!p.access, 'アクセス access がない');
  req(!!p.parking, '駐車場 parking がない');
  req(!!p.permission, '掲載許可 permission がない');
  req(!!p.photoCredit, '写真クレジット photoCredit がない');
  req(!!p.photoScope, '写真の使用範囲 photoScope がない');
  req(!!p.articleUrl, '取材記事 articleUrl がない');
  if (p.articleUrl && !/^https:\/\//.test(p.articleUrl)) errors.push(`${tag}: articleUrl は https URL`);
  if (p.voiceUrl && !/^https:\/\//.test(p.voiceUrl)) errors.push(`${tag}: voiceUrl は https URL`);
  if (p.temporaryClosure != null && typeof p.temporaryClosure !== 'string') errors.push(`${tag}: temporaryClosure は文字列`);
  if (!['beta-fictional','open','temporary-closed','closed'].includes(p.status)) errors.push(`${tag}: status は beta-fictional/open/temporary-closed/closed`);
  if (p.status === 'beta-fictional' && !String(p.address || '').includes('架空')) errors.push(`${tag}: 架空店の住所に「架空」表示がない`);
  if (p.status === 'temporary-closed' && !p.temporaryClosure) errors.push(`${tag}: 臨時休業なのに temporaryClosure がない`);
  if (p.status === 'closed' && !/^\d{4}-\d{2}-\d{2}$/.test(p.closedAt || '')) errors.push(`${tag}: 閉店店は closedAt (YYYY-MM-DD) が必要`);
  if (p.closedAt && p.status !== 'closed') errors.push(`${tag}: closedAt があるのに status が closed でない`);
  req(!!p.recommendPermission, '推す人の掲載許可 recommendPermission がない');
  if (p.recommender != null && typeof p.recommender !== 'string') errors.push(`${tag}: recommender は文字列（表示名）`);
  if (p.status === 'beta-fictional' && p.recommender) errors.push(`${tag}: 架空店に実在の推薦者を捏造しない`);
  req(PLACES.some((x) => x.id === p.recommends) && p.recommends !== p.id, '推す人 recommends が不正');
  req(!!p.recommendNote, '推す理由 recommendNote がない');
  req(Array.isArray(p.day) && p.day.length >= 3 && p.day.every((x) => /^\d{1,2}:\d{2}$/.test(x.time || '') && x.text), '店主の1日 day が3件以上ない');
  req(!!p.voice, '店主の声 voice がない');
  if (p.closedDays && (!Array.isArray(p.closedDays) || p.closedDays.some(d=>![0,1,2,3,4,5,6].includes(d)))) errors.push(`${tag}: closedDays は0-6の配列`);
  if (p.openHours && !/^\d{1,2}:\d{2}$/.test(p.openHours.from||'') || p.openHours && !/^\d{1,2}:\d{2}$/.test(p.openHours.to||'')) errors.push(`${tag}: openHours.from/to は H:MM`);
  if (p.verifiedAt) { const age=(Date.now()-new Date(p.verifiedAt+'T00:00:00+09:00'))/86400000; if (age>180) req(false, `最終確認日が180日以上前 (${p.verifiedAt})`); if (age<-1) errors.push(`${tag}: verifiedAt が未来`); }
  if (p.real && !/\d/.test(p.address||'')) errors.push(`${tag}: 実店の住所に番地等がない`);
  if (p.real && p.status === 'beta-fictional') errors.push(`${tag}: 実店なのに status が beta-fictional`);
  if (p.real && /対象外|BETA/.test(`${p.permission} ${p.photoScope} ${p.recommendPermission}`)) errors.push(`${tag}: 実店の許可・使用範囲が未記録（BETA表記のまま）`);
  if (p.real && p.photoCredit === 'イメージ写真') errors.push(`${tag}: 実店の写真クレジットがイメージ写真のまま`);
}
warnings.forEach(w => console.warn('warn:', w));
if (errors.length) { errors.forEach(e => console.error('error:', e)); process.exit(1); }
console.log(`validate-places: ${PLACES.length}軒 OK（警告 ${warnings.length}件）`);
