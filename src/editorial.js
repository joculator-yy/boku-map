// BOKU MAP editorial layer: weekly features and small shared rules.
// Keeping this out of App.jsx makes the feature rotation easy to update
// without touching map/list behaviour.
// sponsor/pr: 支える枠の受け皿。データがある時だけ静かに表示し、
// 特集の選定・表示順には影響させない（順位は売らない）。ベータでは空。

export const FEATURES = [
  {
    id: 'morning-people',
    title: '朝に会いたい3人',
    note: '九州の朝は、人から始まる。',
    ids: ['hikari-no', 'asa-kuma', 'kago-asa'],
    sponsor: null,
    pr: false,
  },
  {
    id: 'slope-sea',
    title: '坂と海の3人',
    note: '登った先と、波の音の近くで。',
    ids: ['umi-to-cha', 'saka-no-ie', 'miyazaki-record'],
    sponsor: null,
    pr: false,
  },
  {
    id: 'hands',
    title: '手を動かす3人',
    note: '器、古着、甘いもの。作る人の時間。',
    ids: ['tsuchi-no-wa', 'beppu-furugi', 'kirishima-kashi'],
    sponsor: null,
    pr: false,
  },
  {
    id: 'rain-night',
    title: '雨の日に似合う3人',
    note: '屋内で、音と本と珈琲に沈む。',
    ids: ['yoru-no-oto', 'yoru-kuma', 'saka-no-ie'],
    sponsor: null,
    pr: false,
  },
];

export const PASS_REASONS = [
  { id: 'not-now', label: '今じゃない' },
  { id: 'far', label: '遠い' },
  { id: 'mood', label: '今日の気分じゃない' },
];

export function featureForDate(date = new Date()) {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  const index = Math.floor(day / 7) % FEATURES.length;
  return FEATURES[(index + FEATURES.length) % FEATURES.length];
}

export function parseHours(place) {
  if (place?.openHours?.from && place?.openHours?.to) {
    const toMinutes = (value) => {
      const [h, m] = String(value).split(':').map(Number);
      return h * 60 + m;
    };
    return { from: toMinutes(place.openHours.from), to: toMinutes(place.openHours.to) || 24 * 60 };
  }
  const match = String(place?.hours || '').match(/(\d{1,2}):(\d{2})\s*[–—-]\s*(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const from = Number(match[1]) * 60 + Number(match[2]);
  let to = Number(match[3]) * 60 + Number(match[4]);
  if (to === 0) to = 24 * 60;
  return { from, to };
}

export const isClosedPlace = (place) => place?.status === 'closed' || Boolean(place?.closedAt);

export function placeStatusLabel(place) {
  if (isClosedPlace(place)) return '閉店・掲載終了';
  if (place?.temporaryClosure) return '臨時休業中';
  if (place?.status === 'beta-fictional') return 'BETA版・架空の店';
  return '掲載中';
}

export function socialFreshness(updated, now = new Date()) {
  const then = new Date(`${updated}T00:00:00+09:00`).getTime();
  const days = Number.isFinite(then) ? Math.max(0, Math.floor((now.getTime() - then) / 86400000)) : 999;
  return {
    days,
    className: days > 14 ? 'is-stale' : days > 3 ? 'is-aging' : 'is-fresh',
    label: days === 0 ? '今日更新' : days <= 14 ? `${days}日前更新` : `更新から${days}日・最新は公式で`,
  };
}

export function isOpenAt(place, date = new Date()) {
  if (isClosedPlace(place) || place?.temporaryClosure) return false;
  if (Array.isArray(place?.closedDays) && place.closedDays.includes(date.getDay())) return false;
  const hours = parseHours(place);
  if (!hours) return false;
  const current = date.getHours() * 60 + date.getMinutes();
  return current >= hours.from && current < hours.to;
}

export function travelMinutes(distanceKm) {
  if (!Number.isFinite(distanceKm)) return null;
  // Straight-line distance to a rough road time, plus a small buffer.
  return Math.max(3, Math.round(distanceKm * 2.2 + 8));
}

export function formatMinutes(minutes) {
  if (!Number.isFinite(minutes)) return '';
  if (minutes < 60) return `${minutes}分`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h}時間${m}分` : `${h}時間`;
}
