import { Fragment, Suspense, lazy, useEffect, useId, useMemo, useRef, useState } from 'react';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
// MapLibre 本体は初回表示を軽くするため動的 import（下の地図初期化 effect）。
import { Bookmark, Check, Clock, Cloud, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Copy, Instagram, LocateFixed, MapPin, Navigation, Plus, Search, Moon, Route, Share2, Stamp, Sun, Volume2, VolumeX, X, Snowflake, Flower2, Leaf, Heart, Sparkles, RotateCcw, Award, Sunrise, MoonStar, Coffee, Crown, Compass, Route as RouteIcon, Send, Umbrella, Footprints, Map as MapIcon, Palette, ImageDown, AtSign, SlidersHorizontal, Download, Upload } from 'lucide-react';
import { PLACES, PREFECTURES } from './data.js';
import { FEATURES, PASS_REASONS, featureForDate, formatMinutes, isClosedPlace, isOpenAt, parseHours, placeStatusLabel, socialFreshness, travelMinutes } from './editorial.js';
import { attachWeightedScroll, weightedScrollTo } from './weighted-scroll.js';
const RequestModal = lazy(() => import('./request-modal.jsx'));

const BOKU_INSTAGRAM_URL = 'https://www.instagram.com/boku_magazine/';
const BOKU_THREADS_URL = 'https://www.threads.net/@boku_magazine';
const BOKU_NOTE_URL = 'https://note.com/boku_official';
// SNS一覧は初期表示に要らないので遅延読み込み。更新日だけ先に持ち、鮮度表示と新着印は即出す。
const THREADS_UPDATED = '2027-01-01';
const INSTAGRAM_UPDATED = '2027-01-01';
const NOTE_UPDATED = '2027-01-01';
const KYUSHU_CENTER = [130.68, 32.59]; // [lng, lat] 11軒の中心付近
// ミニマップ用の九州本島の輪郭（簡略化した海岸線。[lng, lat]）。
// 結果画面・地図が読めない時の代替表示・シェア画像で同じ形を使う。
const KYUSHU_OUTLINE = [
  [130.92, 33.98], [131.10, 33.88], [131.28, 33.72], [131.48, 33.57],
  [131.80, 33.48], [131.72, 33.30], [131.48, 33.30], [131.58, 33.16],
  [131.88, 33.04], [131.96, 32.79], [131.78, 32.62], [131.66, 32.50],
  [131.64, 32.34], [131.55, 32.08], [131.42, 31.91], [131.42, 31.68],
  [131.36, 31.42], [131.22, 31.45], [131.02, 31.48], [130.92, 31.36],
  [130.78, 31.16], [130.66, 31.00], [130.60, 31.18], [130.82, 31.42],
  [130.84, 31.68], [130.72, 31.90], [130.50, 31.80], [130.50, 31.56],
  [130.60, 31.30], [130.48, 31.22], [130.30, 31.27], [130.18, 31.48],
  [130.16, 31.78], [130.20, 32.03], [130.36, 32.10], [130.42, 32.24],
  [130.60, 32.48], [130.64, 32.72], [130.58, 32.90], [130.44, 33.04],
  [130.38, 33.18], [130.20, 33.20], [130.08, 33.08], [130.02, 32.90],
  [130.22, 32.84], [130.40, 32.74], [130.24, 32.58], [130.04, 32.68],
  [129.88, 32.72], [129.68, 32.60], [129.70, 32.88], [129.64, 33.04],
  [129.72, 33.18], [129.58, 33.36], [129.72, 33.34], [129.88, 33.26],
  [129.97, 33.45], [130.12, 33.64], [130.38, 33.66], [130.56, 33.84],
  [130.88, 33.96],
];
const minimapProject = (lng, lat) => [88 + (lng - 129.45) * 54, 238 - (lat - 30.85) * 64];
// 7県の簡略ポリゴン（[lng, lat]）。輪郭でクリップして使うので、
// 海側は多少はみ出しても九州の形に収まる。訪れた県だけ色づく。
const PREF_POLYGONS = {
  '福岡': [[130.42,33.62],[130.56,33.84],[130.88,33.96],[131.10,33.88],[131.28,33.72],[131.48,33.57],[131.30,33.35],[130.75,33.22],[130.55,33.18],[130.25,33.30],[130.30,33.48]],
  '佐賀': [[129.97,33.45],[130.12,33.64],[130.42,33.62],[130.30,33.48],[130.25,33.30],[130.30,33.05],[130.08,33.08],[129.97,33.26]],
  '長崎': [[130.08,33.08],[130.30,33.05],[130.22,32.84],[130.40,32.74],[130.24,32.58],[130.04,32.68],[129.88,32.72],[129.68,32.60],[129.70,32.88],[129.72,33.18],[129.97,33.26]],
  '熊本': [[130.25,33.30],[130.55,33.18],[130.75,33.22],[131.05,32.85],[131.15,32.35],[130.85,32.15],[130.45,32.05],[130.20,32.03],[130.36,32.10],[130.60,32.48],[130.64,32.72],[130.58,32.90],[130.38,33.04],[130.30,33.05]],
  '大分': [[131.30,33.35],[131.48,33.57],[131.80,33.48],[131.88,33.04],[131.96,32.79],[131.78,32.62],[131.55,32.65],[131.15,32.35],[131.05,32.85],[130.75,33.22]],
  '宮崎': [[131.55,32.65],[131.78,32.62],[131.64,32.34],[131.42,31.91],[131.42,31.68],[131.36,31.42],[131.22,31.45],[131.25,31.55],[130.85,32.15],[131.15,32.35]],
  '鹿児島': [[130.45,32.05],[130.85,32.15],[131.25,31.55],[131.02,31.48],[130.92,31.36],[130.78,31.16],[130.66,31.00],[130.60,31.18],[130.82,31.42],[130.84,31.68],[130.72,31.90],[130.50,31.80],[130.50,31.56],[130.60,31.30],[130.48,31.22],[130.30,31.27],[130.18,31.48],[130.16,31.78],[130.20,32.03]],
};
const PREF_LABEL_POS = {
  '福岡': [130.78, 33.58], '佐賀': [130.08, 33.22], '長崎': [129.86, 32.86],
  '熊本': [130.72, 32.62], '大分': [131.48, 33.12], '宮崎': [131.34, 32.02], '鹿児島': [130.52, 31.36],
};
// goIds: 番号ドット（PICKS結果）。visitedPrefs: 色づく県。
// lineIds: 保存・訪問を結ぶ一周ライン（渡した順に点線でつなぐ）。
function KyushuMinimap({ goIds = [], visitedPrefs = null, lineIds = [] }) {
  const clipId = useId().replace(/[^a-zA-Z0-9]/g, '');
  const goPlaces = goIds.map((id) => PLACES.find((pl) => pl.id === id)).filter(Boolean);
  const linePlaces = (lineIds.length ? lineIds : goIds).map((id) => PLACES.find((pl) => pl.id === id)).filter(Boolean);
  const linePts = linePlaces.map((pl) => minimapProject(pl.lng, pl.lat).join(',')).join(' ');
  const visitedSet = visitedPrefs ? new Set(visitedPrefs) : null;
  return (
    <svg viewBox="0 0 320 248" aria-hidden="true">
      <defs>
        <clipPath id={`kyushu-clip-${clipId}`}>
          <polygon points={KYUSHU_OUTLINE.map(([lng, lat]) => minimapProject(lng, lat).join(',')).join(' ')} />
        </clipPath>
      </defs>
      <text x="18" y="24" className="boku-minimap-label">KYUSHU</text>
      <polygon points={KYUSHU_OUTLINE.map(([lng, lat]) => minimapProject(lng, lat).join(',')).join(' ')} className="boku-minimap-land" />
      {visitedSet && (
        <g clipPath={`url(#kyushu-clip-${clipId})`}>
          {Object.entries(PREF_POLYGONS).map(([pref, poly]) => (
            <polygon key={pref} points={poly.map(([lng, lat]) => minimapProject(lng, lat).join(',')).join(' ')}
              className={`boku-minimap-pref${visitedSet.has(pref) ? ' is-visited' : ''}`} />
          ))}
        </g>
      )}
      {visitedSet && Object.entries(PREF_LABEL_POS).map(([pref, [lng, lat]]) => {
        const [x, y] = minimapProject(lng, lat);
        return <text key={pref} x={x} y={y} textAnchor="middle" className={`boku-minimap-prefname${visitedSet.has(pref) ? ' is-visited' : ''}`}>{pref}</text>;
      })}
      {linePts && linePlaces.length > 1 && <polyline points={linePts} className="boku-minimap-line" />}
      {PLACES.map((pl) => {
        const [x, y] = minimapProject(pl.lng, pl.lat);
        const gi = goIds.indexOf(pl.id);
        const go = gi >= 0;
        const onLine = lineIds.includes(pl.id);
        return (
          <g key={pl.id}>
            <circle cx={x} cy={y} r={go ? 10 : onLine ? 4.5 : 3} className={go ? 'boku-minimap-go' : onLine ? 'boku-minimap-loopdot' : 'boku-minimap-dot'} />
            {go && <text x={x} y={y + 3.5} textAnchor="middle" className="boku-minimap-num">{gi + 1}</text>}
          </g>
        );
      })}
    </svg>
  );
}

// カテゴリ別のお店アイコン（絵文字ではなくSVG線画）。24x24 / stroke。
const svgIcon = (paths) =>
  `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const CATEGORY_ICONS = {
  'コーヒー': svgIcon('<path d="M17 8h1a3 3 0 1 1 0 6h-1"/><path d="M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M7.5 2.5v2M11.5 2.5v2"/>'),
  'カフェ': svgIcon('<path d="M4 21h16"/><path d="M5 21v-6.5A2.5 2.5 0 0 1 7.5 12h9A2.5 2.5 0 0 1 19 14.5V21"/><path d="M5 15.5c1.8 1.6 3.7 1.6 5.5 0s3.7-1.6 5.5 0 2.2 1.2 3 .6"/><path d="M12 12V9.5"/><circle cx="12" cy="7" r="1.6"/>'),
  'レコードバー': svgIcon('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="0.6" fill="currentColor"/>'),
  'レコードカフェ': svgIcon('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="0.6" fill="currentColor"/>'),
  'うつわ・暮らし': svgIcon('<path d="M3 11h18a9 9 0 0 1-18 0z"/><path d="M8 20.5h8"/><path d="M7 7.5c1.5-1.8 3.5-1.8 5 0s3.5 1.8 5 0"/>'),
  '本・雑貨': svgIcon('<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v16H6.7A1.7 1.7 0 0 0 5 20.7z"/><path d="M5 18.5A1.5 1.5 0 0 1 6.5 17H19"/>'),
  '古着': svgIcon('<path d="M9 4 4 7l2 4 2-1v10h8V10l2 1 2-4-5-3a3 3 0 0 1-6 0z"/>'),
  'お菓子': svgIcon('<path d="M20.5 12.5a8.5 8.5 0 1 1-8-9.9 3.2 3.2 0 0 0 3 3.4 3.2 3.2 0 0 0 3.1 3.1 3.2 3.2 0 0 0 1.9 3.4z"/><circle cx="9" cy="10" r="0.7" fill="currentColor"/><circle cx="13.5" cy="14.5" r="0.7" fill="currentColor"/><circle cx="8.5" cy="15.5" r="0.7" fill="currentColor"/>'),
};
// カテゴリの薄い色。モノトーン基調のまま、ピン/カードの差し色だけ。
const CATEGORY_COLORS = {
  'コーヒー': { ink: '#8a5a3b', soft: '#f3e7db' },
  'カフェ': { ink: '#a8664a', soft: '#f6e8df' },
  'レコードバー': { ink: '#4a4e7a', soft: '#e4e5f2' },
  'レコードカフェ': { ink: '#5a5e8a', soft: '#e7e8f4' },
  'うつわ・暮らし': { ink: '#6f7d5c', soft: '#e9eddf' },
  '本・雑貨': { ink: '#3f6b6b', soft: '#dfecea' },
  '古着': { ink: '#97762a', soft: '#f4ecd4' },
  'お菓子': { ink: '#b05c6e', soft: '#f8e3e8' },
};
const catVars = (category) => {
  const c = CATEGORY_COLORS[category] || { ink: '#0a0a0a', soft: '#f5f5f5' };
  return { '--cat-ink': c.ink, '--cat-soft': c.soft };
};
const FALLBACK_ICON = svgIcon('<path d="M4 10.5 5.5 4h13L20 10.5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-4 .4z"/><path d="M5.5 13.5V20h13v-6.5"/><path d="M9.5 20v-4h5v4"/>');
// 店名ラベル: 初期表示（ズーム遠）では短縮名、ズームインで正式名。
// pos はピンの周囲8方向。近いペアは上下左右・斜めに振り分けて重なりを避ける
// （スマホ幅402px・地図高約340pxの初期表示で位置を検算済み）。
const PIN_LABELS = {
  'hikari-no': { short: 'ヒカリノ', pos: 'tl' },
  'yoru-no-oto': { short: 'ヨルノオト', pos: 'tr' },
  'tsuchi-no-wa': { short: 'つちのわ', pos: 'l' },
  'umi-to-cha': { short: '海と茶', pos: 'l' },
  'saka-no-ie': { short: '坂の家', pos: 'l' },
  'asa-kuma': { short: 'あさくま', pos: 'b' },
  'yoru-kuma': { short: '夜の本屋', pos: 'r' },
  'beppu-furugi': { short: 'ユゲ', pos: 'r' },
  'miyazaki-record': { short: '南のレコード', pos: 'r' },
  'kago-asa': { short: 'かごしま珈琲', pos: 'l' },
  'kirishima-kashi': { short: 'モリノ', pos: 't' },
};

// 全ピン（または対象ピン）が帰属表示バー等に隠れず収まる初期表示。
function fitPlaces(map, list, { duration = 0, maxZoom = 7.4 } = {}) {
  if (!map || !list.length) return;
  if (list.length === 1) {
    map.flyTo({ center: [list[0].lng, list[0].lat], zoom: 9.2, pitch: 0, bearing: 0, duration, essential: true });
    return;
  }
  const lngs = list.map((p) => p.lng);
  const lats = list.map((p) => p.lat);
  const minLng = Math.min(...lngs); const maxLng = Math.max(...lngs);
  const minLat = Math.min(...lats); const maxLat = Math.max(...lats);
  // 下はリストの重なり＋帰属表示バー分、上・左右はラベル分を空ける。
  const pad = { top: 24, bottom: 44, left: 56, right: 56 };
  const el = map.getContainer();
  const width = Math.max(el.clientWidth - pad.left - pad.right, 80);
  const height = Math.max(el.clientHeight - pad.top - pad.bottom, 60);
  const mercY = (lat) => (1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2;
  const xFrac = Math.max((maxLng - minLng) / 360, 1e-6);
  const yFrac = Math.max(mercY(minLat) - mercY(maxLat), 1e-6);
  const zoom = Math.max(4.8, Math.min(
    Math.log2(width / (512 * xFrac)),
    Math.log2(height / (512 * yFrac)),
    maxZoom
  ));
  const world = 512 * 2 ** zoom;
  const centerY = (mercY(minLat) + mercY(maxLat)) / 2 + (pad.bottom - pad.top) / 2 / world;
  const centerLat = (Math.atan(Math.sinh(Math.PI * (1 - 2 * centerY))) * 180) / Math.PI;
  const camera = {
    center: [(minLng + maxLng) / 2, centerLat],
    zoom, pitch: 0, bearing: 0, essential: true,
  };
  if (duration > 0) map.easeTo({ ...camera, duration });
  else map.jumpTo(camera);
}

// 小さな音の道具箱。素材ファイルなしで、その場で音を作る。
let audioCtx = null;
let masterGain = null;
let audioUnlocked = false;
function ctx() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) throw new Error('Web Audio unavailable');
  if (!audioCtx) {
    audioCtx = new AC();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.9;
    const comp = audioCtx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 24; comp.ratio.value = 6;
    comp.attack.value = 0.003; comp.release.value = 0.18;
    masterGain.connect(comp).connect(audioCtx.destination);
  }
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}
function out() { ctx(); return masterGain; }
// iOS: 最初のタップで解錠を済ませる。PICKS1枚目のスワイプ音が間に合わない問題への対処。
function unlockAudio() {
  try {
    const ac = ctx();
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    if (!audioUnlocked) {
      audioUnlocked = true;
      const src = ac.createBufferSource();
      src.buffer = ac.createBuffer(1, 1, ac.sampleRate);
      src.connect(masterGain); src.start(0);
    }
  } catch {}
}
function tone(freq, { type = 'sine', dur = 0.15, gain = 0.08, delay = 0, slideTo = null } = {}) {
  const ac = ctx();
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(out());
  osc.start(t);
  osc.stop(t + dur + 0.05);
}
// 音の使い分け（2026-12-28 ゆきち指示）
// 通常タップ／ピン／カード = 木のポップ、保存・行った・制覇などのご褒美 = 鈴、
// TODAY'S PICKS・気分コースなど発見の場面 = 水滴。
const woodPop = (from = 620, to = 240, gain = 0.14) =>
  tone(from, { dur: 0.09, gain, slideTo: to });
const bell = (gain = 0.08, delay = 0) => {
  tone(1568, { dur: 0.5, gain, delay });
  tone(2349, { dur: 0.35, gain: gain * 0.38, delay });
};
const waterDrop = (from = 900, to = 1500, gain = 0.1, dur = 0.16) =>
  tone(from, { dur, gain, slideTo: to });
const sounds = {
  // 木のポップ系：日常の操作
  tap: () => woodPop(),
  chip: () => woodPop(700, 300, 0.11),
  place: () => woodPop(),
  pop: () => woodPop(),
  close: () => woodPop(520, 220, 0.1),
  unsave: () => woodPop(560, 260, 0.1),
  // 鈴系：ご褒美
  save: () => bell(),
  visited: () => { bell(0.07); tone(2093, { dur: 0.35, gain: 0.025, delay: 0.22 }); },
  fanfare: () => { bell(0.075); bell(0.045, 0.3); },
  // 水滴系：発見
  drop: () => waterDrop(),
  whoosh: () => waterDrop(),
  sonar: () => { waterDrop(900, 1500, 0.09); tone(1200, { dur: 0.16, gain: 0.05, delay: 0.3, slideTo: 1800 }); },
  land: (i = 0) => waterDrop(720 + i * 70, 1180 + i * 70, 0.055, 0.08),
};
const buzz = (ms = 10) => { try { navigator.vibrate?.(ms); } catch {} };

// TODAY'S PICKS: 紙を運ぶ音。ノイズを帯域フィルタに通し、指の速さで音量と高さが変わる。
let paperDragNode = null;
function noiseBuffer(ac) {
  const buf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const ch = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < ch.length; i++) { const w = Math.random() * 2 - 1; last = last * 0.72 + w * 0.28; ch[i] = last * 1.8; }
  return buf;
}
function startPaperDrag() {
  if (paperDragNode) return;
  const ac = ctx();
  const src = ac.createBufferSource(); src.buffer = noiseBuffer(ac); src.loop = true;
  const filter = ac.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 780; filter.Q.value = 0.65;
  const gain = ac.createGain(); gain.gain.value = 0;
  src.connect(filter).connect(gain).connect(out()); src.start();
  paperDragNode = { ac, src, filter, gain };
}
function updatePaperDrag(intensity = 0, speed = 0) {
  if (!paperDragNode) return;
  const { ac, filter, gain } = paperDragNode;
  const level = Math.min(1, Math.max(0, intensity));
  const target = level <= 0.02 ? 0 : 0.014 + level * 0.052;
  gain.gain.cancelScheduledValues(ac.currentTime);
  gain.gain.setTargetAtTime(target, ac.currentTime, 0.045);
  filter.frequency.setTargetAtTime(620 + level * 900 + Math.min(500, Math.abs(speed) * 260), ac.currentTime, 0.05);
}
function stopPaperDrag() {
  if (!paperDragNode) return;
  const node = paperDragNode; paperDragNode = null;
  const t = node.ac.currentTime;
  node.gain.gain.cancelScheduledValues(t);
  node.gain.gain.setTargetAtTime(0, t, 0.035);
  window.setTimeout(() => { try { node.src.stop(); } catch {} }, 160);
}
function paperBurst({ dur = 0.26, gain = 0.045, from = 560, to = 1700 } = {}) {
  const ac = ctx(); const t = ac.currentTime;
  const src = ac.createBufferSource(); src.buffer = noiseBuffer(ac);
  const filter = ac.createBiquadFilter(); filter.type = 'bandpass'; filter.Q.value = 0.8;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + dur * 0.32);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(g).connect(out());
  src.start(t); src.stop(t + dur + 0.05);
}
const paperThrow = (go) => paperBurst(go ? { dur: 0.3, gain: 0.075, from: 520, to: 1850 } : { dur: 0.26, gain: 0.065, from: 1500, to: 480 });
const paperReturn = () => paperBurst({ dur: 0.14, gain: 0.032, from: 900, to: 520 });
const paperThreshold = () => paperBurst({ dur: 0.09, gain: 0.045, from: 1100, to: 1700 });

// モノトーンの紙吹雪。保存とルーレット確定のごほうび。
function confetti(x = window.innerWidth / 2, y = window.innerHeight / 2, n = 26) {
  n = Math.min(n, 16); // ご褒美は鈴・県の色・紙の音が主役。紙吹雪は控えめに
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let i = 0; i < n; i++) {
    const el = document.createElement('div');
    const size = 5 + Math.random() * 7;
    el.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:${size}px;height:${Math.random() < 0.4 ? size * 0.35 : size}px;background:${['#0a0a0a', '#737373', '#d4d4d4', '#fff', '#a3a3a3'][i % 5]};border:${i % 5 === 3 ? '1px solid #a3a3a3' : 'none'};border-radius:${Math.random() < 0.5 ? '50%' : '2px'};z-index:2000;pointer-events:none;`;
    document.body.appendChild(el);
    const angle = Math.random() * Math.PI * 2;
    const dist = 60 + Math.random() * 150;
    el.animate(
      [
        { transform: 'translate(-50%,-50%) rotate(0deg)', opacity: 1 },
        { transform: `translate(${Math.cos(angle) * dist - size / 2}px, ${Math.sin(angle) * dist + 130}px) rotate(${Math.random() * 540 - 270}deg)`, opacity: 0 },
      ],
      { duration: 750 + Math.random() * 550, easing: 'cubic-bezier(.17,.67,.35,1)' }
    ).onfinish = () => el.remove();
    setTimeout(() => el.remove(), 1600); // onfinish が来なくても残さない
  }
}
function timeSlot(h=new Date().getHours()){ return h<11?'morning':h<17?'day':'night'; }
const SLOT_LABEL={morning:'朝の一軒',day:'昼の一軒',night:'夜の一軒'};
const CATEGORIES = ['すべて', ...new Set(PLACES.map((p) => p.category))];


// 店主の顔: ベータは架空店主のイメージ写真（owner-photos.js を遅延読み込み）。実店に戻すときは data.js の各店に
// ownerPhoto: 'URL' を足すだけで写真に差し替わる（下の OwnerAvatar 参照）。
const OWNER_STYLES = {
  'hikari-no': { hair: 'bun', acc: 'none' },
  'yoru-no-oto': { hair: 'short', acc: 'headphones' },
  'tsuchi-no-wa': { hair: 'bob', acc: 'glasses' },
  'umi-to-cha': { hair: 'long', acc: 'none' },
  'saka-no-ie': { hair: 'bob', acc: 'hat' },
  'asa-kuma': { hair: 'short', acc: 'cap' },
  'yoru-kuma': { hair: 'long', acc: 'glasses' },
  'beppu-furugi': { hair: 'curly', acc: 'beard' },
  'miyazaki-record': { hair: 'short', acc: 'beard' },
  'kago-asa': { hair: 'bun', acc: 'cap' },
  'kirishima-kashi': { hair: 'bob', acc: 'none' },
};
function OwnerAvatar({ place, photo, className = '' }) {
  const src = place.ownerPhoto || photo;
  if (src) {
    return <img src={src} alt={`${place.person || place.name}のイメージ写真`} className={`boku-owner-photo ${className}`} loading="lazy" decoding="async" />;
  }
  const st = OWNER_STYLES[place.id] || { hair: 'short', acc: 'none' };
  const hair = {
    bun: <><circle cx="32" cy="9" r="5" /><path d="M17 30c-1-11 6-18 15-18s16 7 15 18c-3-7-8-10-15-10s-12 3-15 10z" /></>,
    bob: <path d="M15 42c-2-16 5-29 17-29s19 13 17 29l-6 1c1-9 0-16-3-20-5 3-11 3-16 0-3 4-4 11-3 20z" />,
    long: <path d="M14 52c-2-20 5-39 18-39s20 19 18 39l-7 1c2-12 1-23-3-30-5 3-11 3-16 0-4 7-5 18-3 30z" />,
    curly: <path d="M16 28a6 6 0 0 1 3-11 7 7 0 0 1 8-5 7 7 0 0 1 10 0 7 7 0 0 1 8 5 6 6 0 0 1 3 11c-4-5-9-7-16-7s-12 2-16 7z" />,
    short: <path d="M17 29c0-10 7-16 15-16s15 6 15 16c-4-6-9-8-15-8s-11 2-15 8z" />,
  }[st.hair];
  const acc = {
    glasses: <><circle cx="25" cy="33" r="5" /><circle cx="39" cy="33" r="5" /><path d="M30 33h4M20 32l-3-1M44 32l3-1" /></>,
    cap: <><path d="M16 22c2-7 8-11 16-11s14 4 16 11z" /><path d="M12 23h40" /></>,
    hat: <><path d="M20 20c1-6 6-9 12-9s11 3 12 9z" /><path d="M11 21h42" /></>,
    headphones: <><path d="M15 34c0-12 8-20 17-20s17 8 17 20" /><rect x="11" y="31" width="7" height="12" rx="3" /><rect x="46" y="31" width="7" height="12" rx="3" /></>,
    beard: <path d="M20 40c1 8 6 12 12 12s11-4 12-12c-3 4-7 6-12 6s-9-2-12-6z" />,
    none: null,
  }[st.acc];
  return (
    <svg viewBox="0 0 64 64" className={`boku-owner-avatar ${className}`} role="img" aria-label={`${place.person || place.name}の似顔絵`}>
      <circle cx="32" cy="32" r="15" />
      {hair}
      {st.acc !== 'glasses' && <><circle cx="26.5" cy="33" r="1.1" fill="currentColor" stroke="none" /><circle cx="37.5" cy="33" r="1.1" fill="currentColor" stroke="none" /></>}
      <path d="M27 40c1.6 1.8 3.4 2.6 5 2.6s3.4-.8 5-2.6" />
      {acc}
      <path d="M12 64c2-9 10-14 20-14s18 5 20 14" />
      <path d="M27 51l5 5 5-5" />
    </svg>
  );
}

// 今日の九州: 日付で変わる一言（暦・季節）。天気行と同じ1行に統合し、
// リストの高さを圧迫しない。特別な日は日付固定、通常日は季節の一言を日替わりで。
const TODAY_SPECIAL = {
  '1-1': '元日。九州の朝は、静かに始まる。', '1-7': '七草。胃を休めて、温かいお茶を。',
  '2-3': '節分。豆まきのあとは、温かい一杯を。', '2-4': '立春。九州にも、春の気配。',
  '3-3': 'ひな祭り。甘いものが似合う日。', '3-20': '春分の日。昼と夜が同じ長さ。',
  '4-1': '4月のはじまり。新しい店との出会いを。', '5-5': 'こどもの日。南の空はもう初夏。',
  '6-21': '夏至。九州の夕方は、まだ明るい。', '7-7': '七夕。夜空とレコードが似合う。',
  '8-13': 'お盆。帰ってきた人と、迎える人。', '9-23': '秋分の日。夕方の光が柔らかい。',
  '10-31': 'ハロウィン。夜の店が少し賑やか。', '11-7': '立冬。温かい飲み物の季節。',
  '12-22': '冬至。一年でいちばん夜が長い日。', '12-24': 'クリスマスイブ。夜の九州を歩こう。',
  '12-25': 'クリスマス。甘いものと温かい一杯を。', '12-31': '大晦日。今年の九州、ありがとう。',
};
const TODAY_SEASON_LINES = {
  winter: ['冬の九州。温かい一杯がごほうび。', '寒い日は、屋内の店でゆっくり。', '冬の朝の光は、澄んでいて気持ちいい。', '鍋と温泉と、九州の冬。', '夜が長い季節。レコードと本を。'],
  spring: ['春の九州。花と新しい店を探そう。', '春風の日は、海沿いのカフェへ。', '桜の季節。朝の散歩が気持ちいい。', '春の九州は、緑が濃くなっていく。', '新しい季節、新しい一軒を。'],
  summer: ['夏の九州。冷たいものが似合う。', '南の空は高く、海が近い。', '夏の夕方、少し涼しくなってから出かけよう。', 'かき氷と冷たいお茶の季節。', '夏の九州、夜の店も賑やか。'],
  autumn: ['秋の九州。夕方の光がきれい。', '実りの季節。おいしいものが増える。', '秋風の日は、うつわ巡りが似合う。', '紅葉と温泉と、九州の秋。', '秋の夜長。本とレコードを。'],
};
function todayKyushuLine(date = new Date(), weather = null) {
  const key = `${date.getMonth() + 1}-${date.getDate()}`;
  const label = `${date.getMonth() + 1}/${date.getDate()} 今日の九州`;
  const tomorrow = new Date(date); tomorrow.setDate(date.getDate() + 1);
  const tKey = `${tomorrow.getMonth() + 1}-${tomorrow.getDate()}`;
  const seasonBody = TODAY_SPECIAL[key]
    || (TODAY_SPECIAL[tKey] ? `明日は${TODAY_SPECIAL[tKey].split('。')[0]}。` : null)
    || TODAY_SEASON_LINES[seasonOf(date)][Math.floor((date - new Date(date.getFullYear(), 0, 0)) / 86400000) % 5];
  // 天気が取れたら、時間帯×天気の「いまの九州」を主役にする
  let body = seasonBody;
  if (weather) {
    const slot = timeSlot(date.getHours());
    const t = `${Math.round(weather.temp)}℃`;
    const byKind = {
      rain: slot === 'night' ? `${weather.area}は雨の夜（${t}）。灯りの店で静かに。` : `${weather.area}は雨（${t}）。屋内の店が似合う日。`,
      snow: `${weather.area}は雪（${t}）。温かい一杯と本を。`,
      thunder: `${weather.area}は雷雨（${t}）。屋内でゆっくり。`,
      fog: `${weather.area}は霧（${t}）。近くの喫茶で一息。`,
      clear: slot === 'morning' ? `${weather.area}は晴れた朝（${t}）。光の店から始めよう。`
        : slot === 'night' ? `${weather.area}は晴れた夜（${t}）。レコードと灯りを。`
        : `${weather.area}は晴れ（${t}）。海沿いと朝の光が気持ちいい。`,
      cloudy: weather.temp <= 10 ? `${weather.area}は曇って寒い（${t}）。温かい一杯を。`
        : slot === 'night' ? `${weather.area}は曇りの夜（${t}）。静かな店へ。`
        : `${weather.area}は曇り空（${t}）。ゆっくり巡る日。`,
    };
    body = byKind[weather.kind] || seasonBody;
  }
  return { label, body, full: `${label}｜${body}` };
}

// PICKSの上部は1行だけ: 日付・天気・近い暦の催し。
// 催しは日付固定の暦（TODAY_SPECIAL）から拾い、具体的な開催情報は捏造しない。
// 近い催しがなければ季節の提案を短く置く。
const COVER_SEASON_NOTE = {
  winter: '冬の九州、温かい一杯を',
  spring: '春の九州、花を探して',
  summer: '夏の九州、冷たいものを',
  autumn: '秋の九州、夕方の光を',
};
const COVER_WEATHER_LABEL = { clear: '晴れ', cloudy: '曇り', fog: '霧', rain: '雨', snow: '雪', thunder: '雷雨' };
function coverMetaLine(date = new Date(), weather = null) {
  const dow = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][date.getDay()];
  const parts = [`${date.getMonth() + 1}/${date.getDate()} ${dow}`];
  if (weather) parts.push(`${weather.area} ${COVER_WEATHER_LABEL[weather.kind] || ''} ${Math.round(weather.temp)}℃`.trim());
  let event = null;
  for (let add = 0; add <= 7 && !event; add += 1) {
    const d = new Date(date); d.setDate(date.getDate() + add);
    const hit = TODAY_SPECIAL[`${d.getMonth() + 1}-${d.getDate()}`];
    if (hit) {
      const name = hit.split('。')[0];
      event = add === 0 ? `今日は${name}` : add === 1 ? `明日は${name}` : `${add}日後は${name}`;
    }
  }
  parts.push(event || COVER_SEASON_NOTE[seasonOf(date)]);
  return parts.join('　·　');
}

// 天気連動（Open-Meteo / キー不要）。取得失敗時は null のまま通常動作。
const PREF_WEATHER_POINT = {
  '福岡': { label: '福岡', lat: 33.591, lng: 130.398 },
  '佐賀': { label: '佐賀', lat: 33.249, lng: 130.299 },
  '長崎': { label: '長崎', lat: 32.750, lng: 129.877 },
  '熊本': { label: '熊本', lat: 32.789, lng: 130.742 },
  '大分': { label: '大分', lat: 33.238, lng: 131.613 },
  '宮崎': { label: '宮崎', lat: 31.911, lng: 131.424 },
  '鹿児島': { label: '鹿児島', lat: 31.596, lng: 130.557 },
};
// 店ごとの天気の相性。rain=雨の日に屋内で / sunny=晴れの日に外へ /
// cold=寒い日に温かいもの / hot=暑い日に冷たいもの
const WEATHER_TAGS = {
  'hikari-no': ['sunny', 'hot'],
  'yoru-no-oto': ['rain', 'cold'],
  'tsuchi-no-wa': ['rain'],
  'umi-to-cha': ['sunny', 'cold', 'hot'],
  'saka-no-ie': ['rain', 'cold'],
  'asa-kuma': ['cold'],
  'yoru-kuma': ['rain', 'cold'],
  'beppu-furugi': ['rain', 'cold'],
  'miyazaki-record': ['rain', 'hot'],
  'kago-asa': ['sunny', 'hot'],
  'kirishima-kashi': ['sunny', 'hot'],
};
function weatherKind(code) {
  if (code === 0) return 'clear';
  if (code <= 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 71 && code <= 77 || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'thunder';
  return 'rain'; // 51-67 霧雨・雨 / 80-82 にわか雨
}
function weatherMoods(w) {
  if (!w) return [];
  const moods = [];
  if (['rain', 'snow', 'thunder', 'fog'].includes(w.kind)) moods.push('rain');
  if (w.kind === 'clear') moods.push('sunny');
  if (w.temp <= 10) moods.push('cold');
  if (w.temp >= 28) moods.push('hot');
  return moods;
}
function weatherScore(place, w) {
  const tags = WEATHER_TAGS[place.id] || [];
  return weatherMoods(w).filter((m) => tags.includes(m)).length;
}
const WEATHER_BADGE = { rain: '雨の日向き', sunny: '晴れ向き', cold: '寒い日に', hot: '暑い日に' };
function weatherBadge(place, w) {
  const tags = WEATHER_TAGS[place.id] || [];
  const hit = weatherMoods(w).find((m) => tags.includes(m));
  return hit ? WEATHER_BADGE[hit] : null;
}
// TODAY'S PICK 3軒: 1軒目は従来のおすすめ、残りは県が重ならないよう順に。
function todayPickPlaces(date = new Date(), weather = null, passReasons = {}, origin = null) {
  const seed = date.getFullYear() * 372 + (date.getMonth() + 1) * 31 + date.getDate();
  const rnd = seededRandom(seed * 7919 + timeSlot(date.getHours()).length);
  const scored = PLACES.map((pl) => {
    let score = rnd() * 3;
    if ((pl.slots || []).includes(timeSlot(date.getHours()))) score += 4;
    score += weatherScore(pl, weather) * 2.2;
    const passReason = passReasons[pl.id];
    if (passReason === 'not-now') score -= 0.9;
    if (passReason === 'mood') score -= 1.4;
    if (passReason === 'far') score -= origin ? Math.min(2.2, distanceKm(origin, pl) / 90) : 0.7;
    return { pl, score };
  }).sort((a, b) => b.score - a.score);
  const picks = [];
  for (const { pl } of scored) {
    if (picks.length >= 3) break;
    if (picks.some((p) => p.prefecture === pl.prefecture)) continue;
    picks.push(pl);
  }
  for (const { pl } of scored) {
    if (picks.length >= 3) break;
    if (!picks.includes(pl)) picks.push(pl);
  }
  // 九州を縦に旅する順: 北から南へ並べて出す。
  return picks.sort((a, b) => b.lat - a.lat);
}
const WEATHER_ICON = { clear: Sun, cloudy: Cloud, fog: CloudFog, rain: CloudRain, snow: CloudSnow, thunder: CloudLightning };

// 季節モード: 月で自動切替。粒子は控えめに、色味だけ季節を感じる。
const SEASONS = {
  winter: { label: '冬', icon: Snowflake },
  spring: { label: '春', icon: Flower2 },
  summer: { label: '夏', icon: Sun },
  autumn: { label: '秋', icon: Leaf },
};
function seasonOf(date = new Date()) {
  const m = date.getMonth() + 1;
  return m === 12 || m <= 2 ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'autumn';
}
// 夜は18時〜5時。手動切替が優先し、再読み込みで自動に戻る。
const isNightHour = (date = new Date()) => { const h = date.getHours(); return h >= 18 || h < 5; };
// 粒子の配置は決定的に（再描画で飛ばないように）。
const SEASON_PARTICLES = Array.from({ length: 24 }, (_, i) => {
  const rnd = (seed) => { const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  return {
    left: rnd(i + 1) * 100,
    size: 4 + rnd(i + 41) * 7,
    duration: 10 + rnd(i + 81) * 9,
    delay: -rnd(i + 121) * 18,
    sway: 14 + rnd(i + 161) * 34,
    opacity: 0.35 + rnd(i + 201) * 0.45,
  };
});


// 気分でデートコース: 気分タグ × 時間帯 × 天気 × 距離 × カテゴリの多様性で3軒組む。
const MOODS = [
  { id: 'nonbiri', label: 'のんびり', desc: 'お茶と甘いもの、静かな時間', icon: Leaf },
  { id: 'oshare', label: 'おしゃれ', desc: 'うつわ・古着・レコード巡り', icon: Sparkles },
  { id: 'ame', label: '雨の日', desc: '屋内でゆっくり過ごせる3軒', icon: CloudRain },
  { id: 'yoru', label: '夜デート', desc: '夕方から夜に似合う店', icon: Moon },
  { id: 'asa', label: '朝活', desc: '朝の光とコーヒーから始める', icon: Sun },
];
const MOOD_TAGS = {
  'hikari-no': ['nonbiri', 'asa', 'oshare'],
  'yoru-no-oto': ['yoru', 'oshare', 'ame'],
  'tsuchi-no-wa': ['oshare', 'nonbiri', 'ame'],
  'umi-to-cha': ['nonbiri', 'asa'],
  'saka-no-ie': ['nonbiri', 'oshare', 'ame'],
  'asa-kuma': ['asa', 'nonbiri'],
  'yoru-kuma': ['yoru', 'ame', 'nonbiri'],
  'beppu-furugi': ['oshare', 'ame'],
  'miyazaki-record': ['yoru', 'oshare', 'ame'],
  'kago-asa': ['asa', 'nonbiri'],
  'kirishima-kashi': ['nonbiri', 'oshare', 'asa'],
};
function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const SLOT_RANK = { morning: 0, day: 1, night: 2 };
function buildCourse(moodId, weather, seed, avoidIds = [], date = new Date()) {
  const rnd = seededRandom(seed);
  const slot = timeSlot(date.getHours());
  const scored = PLACES.map((place) => {
    let score = rnd() * 2.2;
    if ((MOOD_TAGS[place.id] || []).includes(moodId)) score += 6;
    if (moodId === 'yoru' && (place.slots || []).includes('night')) score += 5;
    if (moodId === 'asa' && (place.slots || []).includes('morning')) score += 5;
    if (moodId === 'ame' && (WEATHER_TAGS[place.id] || []).includes('rain')) score += 4;
    if ((place.slots || []).includes(slot)) score += 1.6;
    score += weatherScore(place, weather) * 1.4;
    if (avoidIds.includes(place.id)) score -= 2.4; // 作り直しで組み合わせを変える
    return { place, score };
  });
  const picked = [];
  while (picked.length < 3 && scored.length) {
    let best = null; let bestScore = -Infinity;
    for (const cand of scored) {
      if (picked.includes(cand.place)) continue;
      let sc = cand.score;
      if (picked.length) {
        const prev = picked[picked.length - 1];
        sc -= distanceKm(prev, cand.place) / 130; // 近い店同士を優先してコースらしく
        if (picked.some((q) => q.category === cand.place.category)) sc -= 3;
        if (picked.some((q) => q.prefecture === cand.place.prefecture)) sc -= 0.4;
      }
      if (sc > bestScore) { bestScore = sc; best = cand.place; }
    }
    if (!best) break;
    picked.push(best);
  }
  // 順路: 早い時間帯の店から、近い順につなぐ
  const rank = (pl) => Math.min(...(pl.slots || ['day']).map((x) => SLOT_RANK[x] ?? 1));
  const rest = [...picked].sort((a, b) => rank(a) - rank(b));
  const ordered = [rest.shift()];
  while (rest.length) {
    const prev = ordered[ordered.length - 1];
    rest.sort((a, b) => (rank(a) - rank(b)) * 40 + distanceKm(prev, a) - distanceKm(prev, b));
    ordered.push(rest.shift());
  }
  return ordered.map((pl) => pl.id);
}


// 称号バッジ: 行動で解放。進捗は visited/saved とイベント統計から計算し、
// 解放済みは localStorage に残す（訪問を取り消しても称号は消えない）。
const BADGE_DEFS = [
  { id: 'first-step', name: 'はじめの一歩', icon: Footprints, color: '#8a5a3b', soft: '#f3e7db', target: 1, unit: '軒', hint: 'どこか1軒を「訪れた」にする', get: (c) => c.visited.length },
  { id: 'morning', name: '朝型', icon: Sunrise, color: '#b45309', soft: '#fdeeda', target: 3, unit: '軒', hint: '朝開く店を3軒訪れる', get: (c) => c.visitedPlaces.filter((pl) => (pl.slots || []).includes('morning')).length },
  { id: 'night-owl', name: '夜の住人', icon: MoonStar, color: '#4a4e7a', soft: '#e4e5f2', target: 3, unit: '軒', hint: '夜の店を3軒訪れる', get: (c) => c.visitedPlaces.filter((pl) => (pl.slots || []).includes('night')).length },
  { id: 'utsuwa', name: 'うつわ好き', icon: Palette, color: '#6f7d5c', soft: '#e9eddf', target: 1, unit: '軒', hint: 'うつわの店を訪れる', get: (c) => c.visitedPlaces.filter((pl) => pl.category === 'うつわ・暮らし').length },
  { id: 'coffee', name: 'コーヒー通', icon: Coffee, color: '#7c4a2d', soft: '#f1e3d3', target: 3, unit: '軒', hint: 'コーヒー・カフェを3軒訪れる', get: (c) => c.visitedPlaces.filter((pl) => ['コーヒー', 'カフェ'].includes(pl.category)).length },
  { id: 'pref-master', name: '県制覇者', icon: MapIcon, color: '#3f6b6b', soft: '#dfecea', target: 2, unit: '県', hint: '2つの県の掲載店をすべて訪れる', get: (c) => c.completePrefs },
  { id: 'kyushu-round', name: '九州一周', icon: Compass, color: '#0f766e', soft: '#d9f0ec', target: 7, unit: '県', hint: '九州7県すべてで1軒以上訪れる', get: (c) => c.visitedPrefs.size },
  { id: 'saver', name: '保存マスター', icon: Bookmark, color: '#97762a', soft: '#f4ecd4', target: 5, unit: '軒', hint: '気になる店を5軒保存する', get: (c) => c.saved.length },
  { id: 'course-clear', name: 'コース制覇', icon: RouteIcon, color: '#b05c6e', soft: '#f8e3e8', target: 1, unit: '回', hint: '気分コースの3軒をすべて訪れる', get: (c) => c.stats.completedCourses.length },
  { id: 'mood-maker', name: '気分屋', icon: Heart, color: '#be185d', soft: '#fce7f1', target: 3, unit: '回', hint: '気分コースを3回作る', get: (c) => c.stats.coursesMade },
  { id: 'requester', name: '紹介した人', icon: Send, color: '#2563eb', soft: '#dbeafe', target: 1, unit: '回', hint: 'BOKUへオススメを紹介する', get: (c) => c.stats.requests },
  { id: 'weather', name: '天気マスター', icon: Umbrella, color: '#0369a1', soft: '#e0f2fe', target: 1, unit: '軒', hint: '雨・雪・霧の日に店を訪れる', get: (c) => c.stats.rainyIds.length },
  { id: 'complete', name: '全店制覇', icon: Crown, color: '#92400e', soft: '#fef3c7', target: PLACES.length, unit: '軒', hint: '掲載店すべてを訪れる', get: (c) => c.visited.length },
];
const BADGE_STORAGE_KEY = 'boku-map-badges-v1';
// localStorage は破損・型違い・利用不可（プライベートモード等）でも落とさない。
const storageGet = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const storageSet = (key, value) => { try { localStorage.setItem(key, value); } catch {} };
const sessionGet = (key) => { try { return sessionStorage.getItem(key); } catch { return null; } };
const sessionSet = (key, value) => { try { sessionStorage.setItem(key, value); } catch {} };
const UI_STATE_KEY = 'boku-map-ui-state-v1';
function loadUiState() {
  try {
    const raw = JSON.parse(sessionGet(UI_STATE_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return {};
    const params = new URLSearchParams(window.location.search);
    const deepLink = params.has('place') || params.has('course');
    return {
      panel: ['shops', 'threads', 'instagram', 'note'].includes(raw.panel) ? raw.panel : 'shops',
      prefecture: !deepLink && PREFECTURES.includes(raw.prefecture) ? raw.prefecture : 'すべて',
      category: !deepLink && CATEGORIES.includes(raw.category) ? raw.category : 'すべて',
      query: !deepLink && typeof raw.query === 'string' ? raw.query.slice(0, 80) : '',
      savedOnly: !deepLink && raw.savedOnly === true,
      scroll: raw.scroll && typeof raw.scroll === 'object' ? raw.scroll : {},
      mapView: !deepLink && raw.mapView && Number.isFinite(raw.mapView.lng) && Number.isFinite(raw.mapView.lat) && Number.isFinite(raw.mapView.zoom)
        ? { lng: raw.mapView.lng, lat: raw.mapView.lat, zoom: Math.min(13, Math.max(5, raw.mapView.zoom)) } : null,
    };
  } catch { return {}; }
}
const PLACE_IDS = new Set(PLACES.map((pl) => pl.id));
function loadIdList(key) {
  try {
    const raw = JSON.parse(storageGet(key) || '[]');
    if (!Array.isArray(raw)) return [];
    return [...new Set(raw.filter((id) => PLACE_IDS.has(id)))];
  } catch { return []; }
}
function loadObject(key) {
  try {
    const raw = JSON.parse(storageGet(key) || '{}');
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  } catch { return {}; }
}
function loadBadgeState() {
  const fallback = { unlocked: [], title: null, stats: { rare: 0, requests: 0, coursesMade: 0, rainyIds: [], completedCourses: [] } };
  try {
    const raw = JSON.parse(storageGet(BADGE_STORAGE_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return fallback;
    const ids = new Set(BADGE_DEFS.map((b) => b.id));
    return {
      unlocked: Array.isArray(raw.unlocked) ? raw.unlocked.filter((id) => ids.has(id)) : [],
      title: ids.has(raw.title) ? raw.title : null,
      stats: {
        rare: Math.max(0, Math.floor(Number(raw.stats?.rare)) || 0),
        requests: Math.max(0, Math.floor(Number(raw.stats?.requests)) || 0),
        coursesMade: Math.max(0, Math.floor(Number(raw.stats?.coursesMade)) || 0),
        rainyIds: Array.isArray(raw.stats?.rainyIds) ? [...new Set(raw.stats.rainyIds.filter((id) => PLACE_IDS.has(id)))] : [],
        completedCourses: Array.isArray(raw.stats?.completedCourses) ? [...new Set(raw.stats.completedCourses.filter((x) => typeof x === 'string'))] : [],
      },
    };
  } catch { return fallback; }
}


// 検索: 店名だけでなく気分・時間帯・カテゴリの言葉でも引けるようにする。
// 「朝」「夜」「うつわ」「おしゃれ」「雨の日」など。複数語はAND。
const SLOT_WORDS = {
  morning: '朝 朝活 モーニング morning 早朝',
  day: '昼 ランチ 昼下がり day',
  night: '夜 夜更かし ナイト night バー',
};
const CATEGORY_WORDS = {
  'コーヒー': '珈琲 coffee カフェ 喫茶',
  'カフェ': 'cafe コーヒー 珈琲 喫茶',
  'レコードバー': 'レコード 音楽 バー vinyl',
  'レコードカフェ': 'レコード 音楽 食堂 ごはん vinyl',
  'うつわ・暮らし': 'うつわ 器 陶器 暮らし 雑貨 陶房',
  '本・雑貨': '本 書店 本屋 雑貨 読書',
  '古着': 'ヴィンテージ 服 ファッション vintage',
  'お菓子': 'スイーツ ケーキ 甘いもの タルト 菓子',
};
// 地形で巡る九州: カテゴリではなく、海・山・森・坂・湯・街で探せる。
const TERRAINS = {
  'hikari-no': '海', 'yoru-no-oto': '街', 'tsuchi-no-wa': '山', 'umi-to-cha': '海',
  'saka-no-ie': '坂', 'asa-kuma': '街', 'yoru-kuma': '山', 'beppu-furugi': '湯',
  'miyazaki-record': '海', 'kago-asa': '海', 'kirishima-kashi': '森',
};
const TERRAIN_WORDS = { '海': '海 うみ 海沿い 港', '山': '山 やま 山あい', '森': '森 もり 林', '坂': '坂 さか 坂道', '湯': '湯 ゆ 温泉', '街': '街 まち 町' };
const MOOD_WORDS = {
  nonbiri: 'のんびり ゆっくり 静か',
  oshare: 'おしゃれ お洒落',
  ame: '雨 雨の日 屋内',
  yoru: '夜デート デート',
  asa: '朝活 朝',
};
const normalizeSearch = (t) => String(t || '')
  .toLowerCase()
  .replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60)) // カタカナ→ひらがな
  .replace(/[\s　・／/]/g, '');
function placeSearchText(place) {
  const moods = Object.entries(MOOD_TAGS)
    .filter(([id]) => id === place.id)
    .flatMap(([, tags]) => tags.map((t) => MOOD_WORDS[t] || ''));
  return normalizeSearch([
    place.name, place.person, place.city, place.prefecture, place.category,
    place.note, place.quote, place.address, place.hours,
    ...(place.slots || []).map((sl) => SLOT_WORDS[sl] || ''),
    CATEGORY_WORDS[place.category] || '',
    TERRAINS[place.id] || '', TERRAIN_WORDS[TERRAINS[place.id]] || '',
    ...moods,
    (WEATHER_TAGS[place.id] || []).includes('rain') ? '雨の日向き' : '',
  ].join(' '));
}
const SEARCH_TEXT = new Map(PLACES.map((pl) => [pl.id, placeSearchText(pl)]));
function matchesQuery(place, query) {
  const tokens = query.trim().split(/[\s　、,]+/).filter(Boolean).map(normalizeSearch);
  if (!tokens.length) return true;
  const hay = SEARCH_TEXT.get(place.id) || placeSearchText(place);
  return tokens.every((t) => hay.includes(t));
}

// シェア画像: コース／保存マップをCanvasで描いて画像として共有・保存する。
// 外部送信なし（端末内生成）。1080x1920（Stories縦型 9:16）。
// 黒い帯に歩く人のBOKUロゴ、余白を広く取り、店名と店主のひとことを主役に。
function truncateToWidth(ctx, text, maxWidth) {
  let t = String(text || '');
  if (ctx.measureText(t).width <= maxWidth) return t;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxWidth) t = t.slice(0, -1);
  return `${t}…`;
}
async function makeShareImage({ title, subtitle, places, numbered = true, progress = null }) {
  if (!places?.length) return null;
  try { await document.fonts.ready; } catch {}
  const W = 1080; const H = 1920; const M = 72;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const font = (w, size) => `${w} ${size}px "Jost", "Noto Sans JP", sans-serif`;
  const rr = (x, y, w, h, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); };
  // 背景とヘッダー（ロゴ＋BOKU MAP＋今日の九州）
  ctx.fillStyle = '#fafafa'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#0a0a0a'; ctx.fillRect(0, 0, W, 232);
  let textX = M;
  try {
    const logo = await new Promise(async (resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = (await import('./boku-logo-data.js')).BOKU_LOGO;
    });
    ctx.save(); rr(M, 46, 140, 140, 32); ctx.clip();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(M, 46, 140, 140);
    ctx.drawImage(logo, M, 46, 140, 140);
    ctx.restore();
    textX = M + 176;
  } catch { /* ロゴが読めなければ文字だけ */ }
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff'; ctx.font = font(800, 64);
  ctx.fillText('BOKU MAP', textX, 92);
  ctx.fillStyle = '#d4d4d4';
  let subSize = 31; ctx.font = font(700, subSize);
  while (subSize > 23 && ctx.measureText(subtitle).width > W - textX - M) { subSize -= 1; ctx.font = font(700, subSize); }
  ctx.fillText(truncateToWidth(ctx, subtitle, W - textX - M), textX, 156);
  ctx.textAlign = 'right'; ctx.fillStyle = '#ffffff'; ctx.font = font(800, 36);
  ctx.fillText('@boku_magazine', W - M, 92);
  ctx.textAlign = 'left';
  // タイトル
  ctx.fillStyle = '#0a0a0a'; ctx.font = font(800, 58);
  ctx.fillText(truncateToWidth(ctx, title, W - M * 2), M, 322);
  if (progress?.segments?.length) {
    const gap = 10; const segW = (W - M * 2 - gap * (progress.segments.length - 1)) / progress.segments.length;
    progress.segments.forEach((seg, i) => {
      const x = M + i * (segW + gap);
      ctx.fillStyle = seg.done ? '#0a0a0a' : '#e5e5e5'; rr(x, 356, segW, 46, 23); ctx.fill();
      ctx.fillStyle = seg.done ? '#ffffff' : '#a3a3a3'; ctx.font = font(800, 25); ctx.textAlign = 'center';
      ctx.fillText(seg.label, x + segW / 2, 380); ctx.textAlign = 'left';
    });
    if (progress.label) { ctx.fillStyle = '#737373'; ctx.font = font(800, 28); ctx.textAlign = 'right'; ctx.fillText(progress.label, W - M, 322); ctx.textAlign = 'left'; }
  }
  // ミニマップ（対象店の範囲に寄せ、全店を薄く文脈表示）
  const mapX = M; const mapY = progress?.segments?.length ? 430 : 392; const mapW = W - M * 2; const mapH = progress?.segments?.length ? 562 : 600;
  ctx.fillStyle = '#eef1ee'; rr(mapX, mapY, mapW, mapH, 36); ctx.fill();
  const lngs = places.map((pl) => pl.lng); const lats = places.map((pl) => pl.lat);
  const padLng = Math.max(0.22, (Math.max(...lngs) - Math.min(...lngs)) * 0.28);
  const padLat = Math.max(0.18, (Math.max(...lats) - Math.min(...lats)) * 0.28);
  const minLng = Math.min(...lngs) - padLng; const maxLng = Math.max(...lngs) + padLng;
  const minLat = Math.min(...lats) - padLat; const maxLat = Math.max(...lats) + padLat;
  const proj = (pl) => [
    mapX + ((pl.lng - minLng) / (maxLng - minLng)) * mapW,
    mapY + (1 - (pl.lat - minLat) / (maxLat - minLat)) * mapH,
  ];
  ctx.save(); rr(mapX, mapY, mapW, mapH, 36); ctx.clip();
  ctx.beginPath();
  KYUSHU_OUTLINE.forEach(([lng, lat], i) => {
    const [x, y] = proj({ lng, lat });
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,.62)'; ctx.fill();
  if (progress?.visitedPrefs) {
    // 訪れた県だけ暖色に色づく（輪郭でクリップ済みの範囲内）
    Object.entries(PREF_POLYGONS).forEach(([pref, poly]) => {
      ctx.beginPath();
      poly.forEach(([lng, lat], i) => { const [x, y] = proj({ lng, lat }); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
      ctx.closePath();
      if (progress.visitedPrefs.has(pref)) { ctx.fillStyle = 'rgba(194,94,30,.34)'; ctx.fill(); }
      ctx.strokeStyle = 'rgba(140,132,116,.55)'; ctx.lineWidth = 2; ctx.stroke();
    });
  }
  ctx.beginPath();
  KYUSHU_OUTLINE.forEach(([lng, lat], i) => {
    const [x, y] = proj({ lng, lat });
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.strokeStyle = '#b7beb7'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
  PLACES.forEach((pl) => {
    if (places.includes(pl)) return;
    const [x, y] = proj(pl);
    ctx.fillStyle = '#c9cdc9';
    ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill();
  });
  if (places.length >= 2) {
    ctx.strokeStyle = '#0a0a0a'; ctx.lineWidth = 5; ctx.setLineDash([2, 16]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    places.forEach((pl, i) => { const [x, y] = proj(pl); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
    ctx.stroke(); ctx.setLineDash([]);
  }
  places.forEach((pl, i) => {
    const [x, y] = proj(pl);
    ctx.fillStyle = '#0a0a0a';
    ctx.beginPath(); ctx.arc(x, y, 30, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = font(800, 34); ctx.textAlign = 'center';
    ctx.fillText(numbered ? String(i + 1) : '★', x, y + 1);
    ctx.textAlign = 'left';
  });
  ctx.restore();
  // 店リスト（店名・場所と店主・ひとこと）
  const listTop = mapY + mapH + 56;
  const footerY = H - 84;
  const avail = footerY - 56 - listTop;
  const rowH = Math.min(236, avail / Math.max(places.length, 1));
  const showQuote = rowH >= 118;
  places.forEach((pl, i) => {
    const y = listTop + i * rowH;
    const cy = y + rowH / 2;
    ctx.fillStyle = '#0a0a0a';
    ctx.beginPath(); ctx.arc(M + 28, cy - (showQuote ? rowH * 0.14 : 0), 28, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = font(800, 32); ctx.textAlign = 'center';
    ctx.fillText(numbered ? String(i + 1) : '★', M + 28, cy - (showQuote ? rowH * 0.14 - 1 : -1));
    ctx.textAlign = 'left';
    const tx = M + 84; const tw = W - tx - M;
    ctx.fillStyle = '#0a0a0a'; ctx.font = font(800, showQuote ? 46 : 38);
    ctx.fillText(truncateToWidth(ctx, pl.name, tw), tx, y + (showQuote ? rowH * 0.24 : rowH / 2 - 20));
    ctx.fillStyle = '#737373'; ctx.font = font(700, 29);
    const meta = `${pl.prefecture}・${pl.city}｜${pl.category}${pl.person ? `｜${pl.person}` : ''}`;
    ctx.fillText(truncateToWidth(ctx, meta, tw), tx, y + (showQuote ? rowH * 0.52 : rowH / 2 + 24));
    if (showQuote && pl.quote) {
      ctx.fillStyle = '#404040'; ctx.font = font(700, 30);
      ctx.fillText(truncateToWidth(ctx, `「${pl.quote}」`, tw), tx, y + rowH * 0.8);
    }
  });
  // フッター
  ctx.fillStyle = '#a3a3a3'; ctx.font = font(700, 27);
  ctx.fillText('BETA版 — 掲載店は架空です', M, footerY);
  ctx.textAlign = 'right';
  ctx.fillText('joculator-yy.github.io/boku-map', W - M, footerY);
  ctx.textAlign = 'left';
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}
async function shareImageFile(blob, filename, text) {
  if (!blob) return 'failed';
  let file = null;
  try { file = new File([blob], filename, { type: 'image/png' }); } catch { /* download fallback */ }
  let canShareFiles = false;
  try { canShareFiles = !!file && !!navigator.canShare?.({ files: [file] }); } catch { canShareFiles = false; }
  if (canShareFiles) {
    try {
      await navigator.share({ files: [file], title: 'BOKU MAP', text });
      return 'shared';
    } catch { return 'cancelled'; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}

function distanceKm(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(Math.max(0, h))));
}

// 地図の地名ラベルを薄くし、店ピンが主役になるようにする。
// POI等の細かい文字は消し、県・市などの地名だけ静かに残す。
function openStatus(place, date = new Date()) {
  const hours = parseHours(place);
  if (!hours) return null;
  if (isClosedPlace(place)) return { label: '閉店・掲載終了', open: false, from: hours.from, to: hours.to };
  if (place.temporaryClosure) return { label: `臨時休業中・${place.temporaryClosure}`, open: false, from: hours.from, to: hours.to };
  const dayNames = ['日曜','月曜','火曜','水曜','木曜','金曜','土曜'];
  const closed = Array.isArray(place.closedDays) ? place.closedDays.includes(date.getDay()) : String(place.hours).includes(`${dayNames[date.getDay()]}定休`);
  if (closed) return { label: '本日定休', open: false, from: hours.from, to: hours.to };
  const cur = date.getHours() * 60 + date.getMinutes();
  const fmt = (mins) => `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}`;
  const open = cur >= hours.from && cur < hours.to;
  return { label: open ? `営業中・${fmt(hours.to)}まで` : cur < hours.from ? `今日${fmt(hours.from)}から・${fmt(hours.to)}まで` : '今日の営業は終了', open, from: hours.from, to: hours.to };
}
function nextOpenLabel(place, date = new Date()) {
  if (isClosedPlace(place) || place.temporaryClosure) return '';
  const hours = parseHours(place); if (!hours) return '';
  const fmt = (mins) => `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}`;
  for (let add = 0; add <= 7; add += 1) {
    const d = new Date(date); d.setDate(d.getDate() + add);
    if (Array.isArray(place.closedDays) && place.closedDays.includes(d.getDay())) continue;
    if (add === 0 && date.getHours() * 60 + date.getMinutes() >= hours.to) continue;
    return add === 0 ? `今日${fmt(hours.from)}から` : add === 1 ? `明日${fmt(hours.from)}から` : `${d.getMonth() + 1}/${d.getDate()} ${fmt(hours.from)}から`;
  }
  return '';
}
function cardStatus(place, date, preview, hour) {
  const st = openStatus(place, date); if (!st) return null;
  const label = st.open || isClosedPlace(place) || place.temporaryClosure ? st.label : nextOpenLabel(place, date) || st.label;
  return { label: preview ? `${hour}時・${label}` : label, open: st.open };
}
const escapeHtml = (value) => String(value || '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const freshnessClass = (updated) => socialFreshness(updated).className;
let styleBokuMapFn = null; // map-style.js は地図初期化時に動的 import
function quietMapLabels(map, night = false) {
  styleBokuMapFn?.(map, night, KYUSHU_OUTLINE);
}

export default function App() {
  const [initialUi] = useState(loadUiState);
  const [prefecture, setPrefecture] = useState(initialUi.prefecture || 'すべて');
  const [category, setCategory] = useState(initialUi.category || 'すべて');
  const [selectedId, setSelectedId] = useState(() => {
    const id = new URLSearchParams(window.location.search).get('place');
    return PLACES.some((p) => p.id === id) ? id : null;
  });
  const [query, setQuery] = useState(initialUi.query || '');
  const [savedOnly, setSavedOnly] = useState(!!initialUi.savedOnly);
  const [savedMapOnly, setSavedMapOnly] = useState(!!initialUi.savedOnly); // 地図のピンだけ保存済みに絞る（リストはそのまま）
  const [saved, setSaved] = useState(() => loadIdList('boku-map-saved'));
  const [myPos, setMyPos] = useState(null);
  const [nearSort, setNearSort] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locateMsg, setLocateMsg] = useState('');
  const [weather, setWeather] = useState(null);
  const weatherCacheRef = useRef({});
  const [showRequest, setShowRequest] = useState(false);
  const [soundOn, setSoundOn] = useState(() => storageGet('boku-map-sound') !== 'off');
  const [started, setStarted] = useState(true); // 入口は地図。TODAY'S PICKSはボタンから開く
  const [pickStep, setPickStep] = useState(0); // TODAY'S PICK: 0〜2を選ぶ、3で結果
  const [pickGoIds, setPickGoIds] = useState([]); // GOした店（MY LISTへ）
  const [pickDrag, setPickDrag] = useState({ x: 0, dragging: false, exiting: false });
  const pickDragRef = useRef(null);
  const pickCardRef = useRef(null);
  const pickStackRef = useRef(null);
  const [listCompact, setListCompact] = useState(false);
  const [panel, setPanel] = useState(initialUi.panel || 'shops'); // SHOPS | Threads | Instagram | note（横スワイプ）
  const pagerRef = useRef(null);
  const PANEL_KEYS = ['shops', 'threads', 'instagram', 'note'];
  const goPanel = (key, behavior) => {
    setPanel(key);
    const pager = pagerRef.current;
    const pane = paneRefs.current[key];
    if (pager && pane) weightedScrollTo(pager, { left: pane.offsetLeft, duration: behavior === 'auto' ? 0 : undefined });
  };
  const [mapExpanded, setMapExpanded] = useState(false); // リストを畳んで地図を大きく
  const [searchOpen, setSearchOpen] = useState(false);
  const [sheetExpanded, setSheetExpanded] = useState(false);
  const sheetDragRef = useRef(null);
  const sheetInnerRef = useRef(null);
  const [now, setNow] = useState(() => new Date());
  const [manualNight, setManualNight] = useState(null); // null=時刻で自動
  const night = manualNight ?? isNightHour(now);
  const nightRef = useRef(night);
  nightRef.current = night;
  const season = seasonOf(now);
  const [seasonOn, setSeasonOn] = useState(() => storageGet('boku-map-season') !== 'off');
  const [focusId, setFocusId] = useState(null); // リストで見えているカード
  const [clustered, setClustered] = useState(true); // 遠いズームでは県ごとにまとめる
  const [mapReady, setMapReady] = useState(false); // MapLibre 動的読み込み完了
  const [mapFailed, setMapFailed] = useState(false);
  const [mapRetryKey, setMapRetryKey] = useState(0);
  const [online, setOnline] = useState(() => navigator.onLine !== false);
  useEffect(() => attachWeightedScroll(document), []);
  useEffect(() => {
    const on = () => setOnline(true); const off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  const [planMode, setPlanMode] = useState('all'); // MY LIST: all | open | closing | near
  const [mapHour, setMapHour] = useState(() => Math.min(24, Math.max(6, new Date().getHours())));
  const [timePreview, setTimePreview] = useState(false);
  const [timeBudget, setTimeBudget] = useState(null); // 30 | 120 | 360 分
  const [mapCenter, setMapCenter] = useState(() => initialUi.mapView ? { lat: initialUi.mapView.lat, lng: initialUi.mapView.lng } : { lat: KYUSHU_CENTER[1], lng: KYUSHU_CENTER[0] });
  const [peopleLink, setPeopleLink] = useState(null); // { from, to }
  const peopleLineRef = useRef('');
  const [featureId, setFeatureId] = useState(() => featureForDate().id);
  const [featureArchiveOpen, setFeatureArchiveOpen] = useState(false);
  const [visitRecords, setVisitRecords] = useState(() => loadObject('boku-map-visit-records-v1'));
  const [visitNoteDraft, setVisitNoteDraft] = useState('');
  const [passReasons, setPassReasons] = useState(() => loadObject('boku-map-pass-reasons-v1'));
  const [lastPassId, setLastPassId] = useState(null);
  const togetherParams = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const parseIds = (key) => [...new Set((params.get(key) || '').split(',').filter((id) => PLACES.some((pl) => pl.id === id)))].slice(0, 6);
    return { ids: parseIds('together'), host: parseIds('host'), guest: parseIds('guest') };
  }, []);
  const [togetherIds, setTogetherIds] = useState(togetherParams.ids);
  const [togetherHostIds, setTogetherHostIds] = useState(togetherParams.host);
  const [togetherPicked, setTogetherPicked] = useState(togetherParams.guest);
  const [togetherOpen, setTogetherOpen] = useState(togetherParams.ids.length > 0);
  const importRecordsRef = useRef(null);
  const previewDate = useMemo(() => {
    const d = new Date(now);
    if (timePreview) d.setHours(mapHour === 24 ? 23 : mapHour, mapHour === 24 ? 59 : 0, 0, 0);
    return d;
  }, [now, timePreview, mapHour]);
  const [brokenThumbs, setBrokenThumbs] = useState({});
  const [socialSeen, setSocialSeen] = useState(() => { try { return JSON.parse(storageGet('boku-map-social-seen') || '{}'); } catch { return {}; } });
  const clusteredRef = useRef(true);
  const [course, setCourse] = useState(() => {
    try {
      const raw = new URLSearchParams(window.location.search).get('course') || (() => { try { const c = JSON.parse(storageGet('boku-map-course') || 'null'); return c?.mood && c?.ids?.length ? `${c.mood}:${c.ids.join(',')}` : null; } catch { return null; } })();
      if (!raw) return null;
      const [mood, ids] = raw.split(':');
      const list = [...new Set((ids || '').split(',').filter((id) => PLACES.some((pl) => pl.id === id)))].slice(0, 3);
      return MOODS.some((m) => m.id === mood) && list.length >= 2 ? { mood, ids: list } : null;
    } catch { return null; }
  });
  const [showMoods, setShowMoods] = useState(false);
  const [ownerSpotId, setOwnerSpotId] = useState(null); // 店主スポットライト
  const [personCardId, setPersonCardId] = useState(null); // 顔タップの小さな人物カード
  const [goPlaceId, setGoPlaceId] = useState(null); // GOシート
  const [togetherSlot, setTogetherSlot] = useState('');
  const [itineraryMode, setItineraryMode] = useState(null); // half | full
  const [ownerPhotos, setOwnerPhotos] = useState({});
  const [instagramThumbs, setInstagramThumbs] = useState({});
  const [socialRecent, setSocialRecent] = useState({ threads: [], instagram: [], note: [] });
  useEffect(() => { // SNS一覧は地図表示後の空き時間に読み、初期JSを軽くする
    let live = true;
    const load = () => import('./social-data.js').then((m) => { if (live) setSocialRecent({ threads: m.THREADS_RECENT || [], instagram: m.INSTAGRAM_RECENT || [], note: m.NOTE_RECENT || [] }); }).catch(() => {});
    const t = setTimeout(load, panel === 'shops' ? 900 : 0);
    return () => { live = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panel !== 'shops']);
  const [dockScrolling, setDockScrolling] = useState(true);
  const dockScrollTimerRef = useRef(null);
  const dockScrollRef = useRef({ y: 0, accum: 0 });
  const notePaneScroll = (y = null) => {
    const ref = dockScrollRef.current;
    if (y != null) ref.accum += Math.abs(y - ref.y);
    if (y != null) ref.y = y;
    if (ref.accum >= 24) setDockScrolling(true);
    clearTimeout(dockScrollTimerRef.current);
    dockScrollTimerRef.current = setTimeout(() => { ref.accum = 0; setDockScrolling(false); }, 900);
  };
  useEffect(() => { notePaneScroll(); return () => clearTimeout(dockScrollTimerRef.current); }, []);
  const [isFirstVisit] = useState(() => storageGet('boku-map-first-hint') !== 'seen' && sessionGet('boku-map-first-hint') !== 'seen');
  useEffect(() => { storageSet('boku-map-first-hint', 'seen'); sessionSet('boku-map-first-hint', 'seen'); }, []);
  const [mapsPref, setMapsPref] = useState(() => storageGet('boku-map-maps-pref') || (/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) ? 'apple' : 'google'));
  const chooseMaps = (which) => { setMapsPref(which); storageSet('boku-map-maps-pref', which); };
  const [prefPulse, setPrefPulse] = useState(null); // 行った瞬間に県が色づく演出
  const prefPulseTimerRef = useRef(null);
  const [actionPulse, setActionPulse] = useState(null); // 保存/行ったの小さな手応え
  const actionPulseTimerRef = useRef(null);
  const pulseAction = (id, type) => { setActionPulse({ id, type, key: Date.now() }); clearTimeout(actionPulseTimerRef.current); actionPulseTimerRef.current = setTimeout(() => setActionPulse(null), 760); };
  useEffect(() => { let live = true; import('./owner-photos.js').then((m) => { if (live) setOwnerPhotos(m.OWNER_PHOTOS || {}); }).catch(() => {}); return () => { live = false; }; }, []);
  useEffect(() => { if (panel !== 'instagram' || Object.keys(instagramThumbs).length) return; let live = true; import('./instagram-thumbs.js').then((m) => { if (live) setInstagramThumbs(m.INSTAGRAM_THUMBS || {}); }).catch(() => {}); return () => { live = false; }; }, [panel, instagramThumbs]);
  useEffect(() => () => { clearTimeout(prefPulseTimerRef.current); clearTimeout(actionPulseTimerRef.current); clearTimeout(undoTimerRef.current); clearTimeout(uiSaveTimerRef.current); }, []);
  const cardTapRef = useRef({ id: null, t: 0, timer: null }); // 店舗カード: 1回=詳細、2回=店主スポットライト
  const [celebration, setCelebration] = useState('');
  const celebrationTimerRef = useRef(null);
  const celebrate = (text) => {
    setCelebration(text);
    clearTimeout(celebrationTimerRef.current);
    celebrationTimerRef.current = setTimeout(() => setCelebration(''), 2400);
  };
  const courseSeedRef = useRef(Date.now() % 100000);
  const listRef = useRef(null);
  const sheetRef = useRef(null);
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [showRoute, setShowRoute] = useState(false);
  const [visited, setVisited] = useState(() => loadIdList('boku-map-visited'));
  const [badgeState, setBadgeState] = useState(loadBadgeState);
  const [showBadges, setShowBadges] = useState(false);
  const [showSettings, setShowSettings] = useState(false); // 季節・音・シェアを設定に集約
  const [longHintSeen, setLongHintSeen] = useState(() => storageGet('boku-map-doubletap-hint') === 'seen');
  const dismissLongHint = () => { setLongHintSeen(true); storageSet('boku-map-doubletap-hint', 'seen'); };
  const [installPrompt, setInstallPrompt] = useState(null); // ホーム画面追加（GO/保存後に一度だけ）
  const [showInstallHint, setShowInstallHint] = useState(false);
  useEffect(() => {
    const onBip = (e) => { e.preventDefault(); setInstallPrompt(e); };
    window.addEventListener('beforeinstallprompt', onBip);
    return () => window.removeEventListener('beforeinstallprompt', onBip);
  }, []);
  const [installPending, setInstallPending] = useState(false);
  const maybeOfferInstall = () => {
    if (storageGet('boku-map-install-hint') === 'seen') return;
    if (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone) return;
    storageSet('boku-map-install-hint', 'seen');
    setInstallPending(true); // 通知キューが空いてから出す（戻すと重ねない）
  };
  const [undoAction, setUndoAction] = useState(null); // 保存/GO/PASS直後5秒だけ戻せる
  const undoTimerRef = useRef(null);
  const offerUndo = (label, undo) => {
    clearTimeout(undoTimerRef.current);
    setUndoAction({ label, undo, key: Date.now() });
    undoTimerRef.current = setTimeout(() => setUndoAction(null), 5000);
  };
  useEffect(() => {
    if (!undoAction) return undefined;
    const clear = (e) => { if (!e.target.closest?.('.boku-undo-toast')) { clearTimeout(undoTimerRef.current); setUndoAction(null); } };
    const t = setTimeout(() => document.addEventListener('pointerdown', clear, true), 350);
    return () => { clearTimeout(t); document.removeEventListener('pointerdown', clear, true); };
  }, [undoAction]);
  // 通知は常に1つだけ: 戻す > 県制覇 > お祝い > ホーム画面追加
  const modalOpen = showRequest || showBadges || showMoods || !!ownerSpotId || !!personCardId || !!goPlaceId;
  useEffect(() => {
    if (!installPending || undoAction || celebration || prefPulse || modalOpen || !started) return undefined;
    const t = setTimeout(() => { setInstallPending(false); setShowInstallHint(true); }, 650);
    return () => clearTimeout(t);
  }, [installPending, undoAction, celebration, prefPulse, modalOpen, started]);
  useEffect(() => {
    const t = setTimeout(() => setShowInstallHint(false), 9000);
    return showInstallHint ? () => clearTimeout(t) : undefined;
  }, [showInstallHint]);
  // SNS新着印: 見た更新日を覚え、それより新しい面だけに小さな印
  useEffect(() => {
    const dates = { threads: THREADS_UPDATED, instagram: INSTAGRAM_UPDATED, note: NOTE_UPDATED };
    if (dates[panel] && socialSeen[panel] !== dates[panel]) {
      const next = { ...socialSeen, [panel]: dates[panel] };
      setSocialSeen(next); storageSet('boku-map-social-seen', JSON.stringify(next));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panel]);
  const socialDot = (key, updated) => socialSeen[key] && socialSeen[key] < updated;
  // モーダル: 開く前のフォーカスへ戻し、Tabを中へ閉じ込める
  const focusReturnRef = useRef(null);
  const anyModal = modalOpen || showSettings;
  useEffect(() => {
    if (anyModal) { if (!focusReturnRef.current) focusReturnRef.current = document.activeElement; }
    else if (focusReturnRef.current) { const el = focusReturnRef.current; focusReturnRef.current = null; try { el?.focus?.({ preventScroll: true }); } catch {} }
  }, [anyModal]);
  useEffect(() => {
    if (!anyModal) return undefined;
    const onTab = (e) => {
      if (e.key !== 'Tab') return;
      const box = document.querySelector('[aria-modal="true"]');
      if (!box) return;
      const items = [...box.querySelectorAll('button:not([disabled]), a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0]; const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onTab, true);
    return () => document.removeEventListener('keydown', onTab, true);
  }, [anyModal]);
  const [recommendEndVisible, setRecommendEndVisible] = useState(false);
  const recommendEndRef = useRef(null);
  const chipRowRef = useRef(null);
  const searchWordsRef = useRef(null);
  const paneRefs = useRef({});
  const uiSaveTimerRef = useRef(null);
  const mapViewRef = useRef(initialUi.mapView || null);
  const restoredScrollRef = useRef(false);
  const historyLayerRef = useRef(null);
  const manualHistoryBackRef = useRef(false);
  const popClosingRef = useRef(false);
  const uiValuesRef = useRef({});
  const pendingBadgeCelebrationRef = useRef([]);
  const bumpBadgeStats = (patch) => {
    setBadgeState((prev) => ({
      ...prev,
      stats: {
        ...prev.stats,
        ...(typeof patch === 'function' ? patch(prev.stats) : patch),
      },
    }));
  };
  const badgeCtx = useMemo(() => {
    const visitedPlaces = PLACES.filter((pl) => visited.includes(pl.id));
    const visitedPrefs = new Set(visitedPlaces.map((pl) => pl.prefecture));
    const completePrefs = PREFECTURES.filter((pf) => pf !== 'すべて')
      .filter((pf) => PLACES.filter((pl) => pl.prefecture === pf).every((pl) => visited.includes(pl.id))).length;
    return { visited, visitedPlaces, visitedPrefs, completePrefs, saved, stats: badgeState.stats };
  }, [visited, saved, badgeState.stats]);
  const badgeList = useMemo(() => BADGE_DEFS.map((def) => {
    const current = Math.min(def.get(badgeCtx), def.target);
    return { ...def, current, unlocked: badgeState.unlocked.includes(def.id) || current >= def.target };
  }), [badgeCtx, badgeState.unlocked]);
  const unlockedBadges = badgeList.filter((b) => b.unlocked);
  const titleBadge = badgeList.find((b) => b.id === badgeState.title && b.unlocked) || unlockedBadges[0] || null;
  const lastPlayRef = useRef(0);
  const play = (name, arg) => {
    if (!soundOn) return;
    const nowMs = performance.now();
    const reward = name === 'save' || name === 'visited' || name === 'fanfare';
    if (!reward && nowMs - lastPlayRef.current < 70) return;
    lastPlayRef.current = nowMs;
    try { sounds[name](arg); } catch {}
  };
  const mapRef = useRef(null);
  const playRef = useRef(play);
  const tapCountRef = useRef({});
  const placesRef = useRef([]);
  const focusRef = useRef(() => {});
  playRef.current = play;
  const markersRef = useRef({});
  const markerCtorRef = useRef(null);

  const places = useMemo(() => {
    if (course) {
      let list = course.ids.map((id) => PLACES.find((pl) => pl.id === id)).filter(Boolean);
      if (myPos) list = list.map((pl) => ({ ...pl, dist: distanceKm(myPos, pl) }));
      return list;
    }
    let list = PLACES.filter(
      (p) =>
        (prefecture === 'すべて' || p.prefecture === prefecture) &&
        (category === 'すべて' || p.category === category) &&
        (!savedOnly || saved.includes(p.id)) &&
        matchesQuery(p, query)
    );
    if (myPos) list = list.map((p) => ({ ...p, dist: distanceKm(myPos, p) }));
    if (savedOnly && planMode === 'open') list = list.filter((p) => openStatus(p, previewDate)?.open);
    if (savedOnly && planMode === 'closing') list = [...list].sort((a, b) => (openStatus(a, previewDate)?.to ?? 9999) - (openStatus(b, previewDate)?.to ?? 9999));
    else if (nearSort || (savedOnly && planMode === 'near' && myPos)) list = [...list].sort((a, b) => (a.dist ?? 9999) - (b.dist ?? 9999));
    if (timeBudget) {
      const origin = myPos || mapCenter;
      const stay = timeBudget <= 30 ? 15 : 30;
      const currentMinutes = now.getHours() * 60 + now.getMinutes();
      list = list.map((p) => {
        const dist = distanceKm(origin, p);
        const travel = travelMinutes(dist);
        const status = openStatus(p, now);
        const total = travel + stay;
        const feasible = status?.open && total <= timeBudget && currentMinutes + total <= (status.to ?? 0);
        return { ...p, dist: p.dist ?? dist, travel, total, feasible };
      }).filter((p) => p.feasible).sort((a, b) => a.total - b.total);
    }
    return list;
  }, [prefecture, category, myPos, nearSort, query, savedOnly, saved, course, planMode, now, previewDate, timeBudget, mapCenter]);

  const selected = PLACES.find((p) => p.id === selectedId) || null;
  const routeDrawnRef = useRef('');
  const courseRouteDrawnRef = useRef('');
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const draw = () => {
      if (!map.isStyleLoaded()) return;
      const pts = PLACES.filter((p) => saved.includes(p.id)).sort((a, b) => b.lat - a.lat);
      const sig = showRoute && pts.length >= 2 ? `${night}:${pts.map((p) => p.id).join(',')}` : '';
      // styledata は source 追加でも発火する。同じ内容なら描き直さない（ループ防止）
      if (routeDrawnRef.current === sig && (!sig || map.getSource('boku-route'))) return;
      routeDrawnRef.current = sig;
      if (map.getLayer('boku-route')) map.removeLayer('boku-route');
      if (map.getSource('boku-route')) map.removeSource('boku-route');
      if (!sig) return;
      map.addSource('boku-route', {
        type: 'geojson',
        data: { type: 'Feature', geometry: { type: 'LineString', coordinates: pts.map((p) => [p.lng, p.lat]) } },
      });
      map.addLayer({
        id: 'boku-route', type: 'line', source: 'boku-route',
        paint: { 'line-color': night ? '#ffd68c' : '#c25e1e', 'line-width': 2.5, 'line-dasharray': [1.6, 1.6] },
      });
    };
    draw();
    map.on('styledata', draw);
    return () => map.off('styledata', draw);
  }, [showRoute, saved, night]);

  // コースの順路を地図に描く
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const draw = () => {
      if (!map.isStyleLoaded()) return;
      const pts = course ? course.ids.map((id) => PLACES.find((pl) => pl.id === id)).filter(Boolean) : [];
      const sig = pts.length >= 2 ? `${night}:${course.ids.join(',')}` : '';
      if (courseRouteDrawnRef.current === sig && (!sig || map.getSource('boku-course-route'))) return;
      courseRouteDrawnRef.current = sig;
      if (map.getLayer('boku-course-route')) map.removeLayer('boku-course-route');
      if (map.getSource('boku-course-route')) map.removeSource('boku-course-route');
      if (!sig) return;
      map.addSource('boku-course-route', {
        type: 'geojson',
        data: { type: 'Feature', geometry: { type: 'LineString', coordinates: pts.map((pl) => [pl.lng, pl.lat]) } },
      });
      map.addLayer({
        id: 'boku-course-route', type: 'line', source: 'boku-course-route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': night ? '#ffd68c' : '#0a0a0a',
          'line-width': 3,
          'line-dasharray': [0.1, 1.7],
        },
      });
    };
    draw();
    map.on('styledata', draw);
    return () => map.off('styledata', draw);
  }, [course, night]);

  // 人から人への線: 推した人と推された人を地図上で結ぶ。
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const draw = () => {
      if (!map.isStyleLoaded()) return;
      const from = PLACES.find((pl) => pl.id === peopleLink?.from);
      const to = PLACES.find((pl) => pl.id === peopleLink?.to);
      const sig = from && to ? `${night}:${from.id}->${to.id}` : '';
      if (peopleLineRef.current === sig && (!sig || map.getSource('boku-people-line'))) return;
      peopleLineRef.current = sig;
      if (map.getLayer('boku-people-line')) map.removeLayer('boku-people-line');
      if (map.getSource('boku-people-line')) map.removeSource('boku-people-line');
      if (!sig) return;
      map.addSource('boku-people-line', {
        type: 'geojson',
        data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [[from.lng, from.lat], [to.lng, to.lat]] } },
      });
      map.addLayer({
        id: 'boku-people-line', type: 'line', source: 'boku-people-line',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': night ? '#ffd68c' : '#c25e1e', 'line-width': 2.4, 'line-dasharray': [0.1, 1.8], 'line-opacity': 0.92 },
      });
    };
    draw();
    map.on('styledata', draw);
    return () => map.off('styledata', draw);
  }, [peopleLink, night]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (course) { url.searchParams.set('course', `${course.mood}:${course.ids.join(',')}`); storageSet('boku-map-course', JSON.stringify(course)); }
    else { url.searchParams.delete('course'); storageSet('boku-map-course', ''); }
    window.history.replaceState(window.history.state, '', url);
  }, [course]);

  const makeCourse = (moodId, avoidIds = []) => {
    courseSeedRef.current += 7919;
    const ids = buildCourse(moodId, weather, courseSeedRef.current, avoidIds, previewDate);
    bumpBadgeStats((st) => ({ coursesMade: st.coursesMade + 1 }));
    setCourse({ mood: moodId, ids });
    setShowMoods(false);
    setSelectedId(null);
    play('drop'); buzz([12, 40, 12]);
    const pts = ids.map((id) => PLACES.find((pl) => pl.id === id)).filter(Boolean);
    setTimeout(() => fitPlaces(mapRef.current, pts, { duration: 850, maxZoom: 9 }), 60);
  };

  const copyText = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; }
    catch { celebrate('コピーできなかった。長押しでコピーして'); return false; }
  };
  const shareCourse = async () => {
    if (!course) return;
    play('pop');
    const mood = MOODS.find((m) => m.id === course.mood);
    const lines = course.ids.map((id, i) => {
      const pl = PLACES.find((x) => x.id === id);
      return pl ? `${i + 1}. ${pl.name}（${pl.prefecture}・${pl.city}）` : null;
    }).filter(Boolean);
    const text = `BOKU MAP｜気分コース「${mood?.label || ''}」\n${lines.join('\n')}`;
    const url = `${window.location.origin}${window.location.pathname}?course=${course.mood}:${course.ids.join(',')}`;
    if (navigator.share) {
      try { await navigator.share({ title: 'BOKU MAP 気分コース', text, url }); } catch { /* cancelled */ }
    } else {
      if (await copyText(`${text}\n${url}`)) celebrate('コースのリンクをコピーしたよ');
    }
  };

  const shareTogether = async (ids, hostIds = ids, guestIds = null) => {
    const cleanIds = [...new Set(ids)].filter((id) => PLACES.some((pl) => pl.id === id)).slice(0, 6);
    if (!cleanIds.length) return;
    play('pop'); buzz(10);
    const url = new URL(window.location.href);
    url.search = '';
    url.searchParams.set('together', cleanIds.join(','));
    if (hostIds?.length) url.searchParams.set('host', [...new Set(hostIds)].join(','));
    if (guestIds?.length) url.searchParams.set('guest', [...new Set(guestIds)].join(','));
    const names = cleanIds.map((id) => PLACES.find((pl) => pl.id === id)?.name).filter(Boolean);
    const text = `BOKU MAPで一緒に選ぼう。\n${names.join(' / ')}\nどれに行きたい？`;
    if (navigator.share) {
      try { await navigator.share({ title: 'BOKU MAP 一緒に選ぶ', text, url: url.toString() }); } catch {}
    } else if (await copyText(`${text}\n${url.toString()}`)) {
      celebrate('友達と選ぶリンクをコピーしたよ');
    }
  };

  // 日時候補は直近の週末2日分だけ。過ぎた時間帯は出さない
  // （例: 金曜なら土・日、土曜の午後なら日・翌土）。
  const candidateSlots = (() => {
    const days = [];
    for (let add = 0; add < 14 && days.length < 2; add += 1) {
      const d = new Date(now); d.setDate(d.getDate() + add);
      if (![0, 6].includes(d.getDay())) continue;
      const slots = [10, 14].map((hour) => {
        const s = new Date(d); s.setHours(hour, 0, 0, 0);
        return { id: s.toISOString(), date: s, label: `${s.getMonth() + 1}/${s.getDate()}（${'日月火水木金土'[s.getDay()]}）${hour === 10 ? '午前' : '午後'}` };
      }).filter((s) => s.date.getTime() > now.getTime() + 30 * 60000);
      if (slots.length) days.push(slots);
    }
    return days.flat();
  })();
  const sharePromiseImage = async (places, slotLabel) => {
    const blob = await makeShareImage({ title: '約束した店', subtitle: slotLabel || '日時はこれから決める', places });
    const result = await shareImageFile(blob, 'boku-map-promise.png', `BOKU MAPで約束した店${slotLabel ? `｜${slotLabel}` : ''} @boku_magazine`);
    if (result === 'downloaded') celebrate('約束の画像を保存したよ');
  };
  const buildItinerary = (savedPlaces, mode) => {
    const limit = mode === 'half' ? 240 : 480;
    const stay = mode === 'half' ? 45 : 60;
    const maxStops = mode === 'half' ? 3 : 5;
    const pool = savedPlaces.filter((pl) => !isClosedPlace(pl) && !pl.temporaryClosure);
    const startMinutes = now.getHours() * 60 + now.getMinutes();
    let cursor = myPos || null;
    let elapsed = 0;
    const route = [];
    const legs = [];
    const remaining = [...pool];
    while (remaining.length && route.length < maxStops) {
      const ranked = remaining.map((pl) => {
        const leg = cursor ? travelMinutes(distanceKm(cursor, pl)) : 0;
        const arrival = startMinutes + elapsed + leg;
        const status = openStatus(pl, now);
        const feasible = status && !status.label.includes('定休') && arrival < status.to - 20 && elapsed + leg + stay <= limit;
        return { pl, leg, arrival, feasible };
      }).filter((x) => x.feasible).sort((a, b) => a.leg - b.leg);
      if (!ranked.length) break;
      const next = ranked[0];
      route.push(next.pl); legs.push(next.leg); elapsed += next.leg + stay; cursor = next.pl;
      remaining.splice(remaining.findIndex((pl) => pl.id === next.pl.id), 1);
    }
    const crossings = route.slice(1).map((pl, i) => route[i].prefecture !== pl.prefecture ? `${route[i].prefecture} → ${pl.prefecture}` : null).filter(Boolean);
    return { route, legs, travel: legs.reduce((a, b) => a + b, 0), stayTotal: route.length * stay, total: elapsed, crossings, excluded: savedPlaces.length - route.length };
  };

  const shareCourseImage = async () => {
    if (!course) return;
    play('pop'); buzz(10);
    const mood = MOODS.find((m) => m.id === course.mood);
    const pts = course.ids.map((id) => PLACES.find((pl) => pl.id === id)).filter(Boolean);
    const blob = await makeShareImage({
      title: `気分コース「${mood?.label || ''}」`,
      subtitle: todayKyushuLine(now, weather).full,
      places: pts,
    });
    const result = await shareImageFile(blob, 'boku-map-course.png', `BOKU MAP｜気分コース「${mood?.label || ''}」 @boku_magazine`);
    if (result === 'downloaded') celebrate('コース画像を保存したよ');
    else if (result === 'failed') celebrate('画像を作れなかった。もう一度試して');
  };

  const prefProgress = () => {
    const visitedPrefs = new Set(PLACES.filter((pl) => visited.includes(pl.id)).map((pl) => pl.prefecture));
    return {
      visitedPrefs,
      segments: PREFECTURES.filter((pf) => pf !== 'すべて').map((pf) => ({ label: pf, done: visitedPrefs.has(pf) })),
      label: visitedPrefs.size >= 7 ? '九州一周' : `あと${7 - visitedPrefs.size}県`,
    };
  };
  const shareSavedImage = async () => {
    const pts = PLACES.filter((pl) => saved.includes(pl.id));
    if (!pts.length) {
      play('close'); buzz(8);
      celebrate('保存した店はまだない。気になる店を保存してみて');
      return;
    }
    play('pop'); buzz(10);
    const savedPrefs = new Set(pts.map((pl) => pl.prefecture)).size;
    const progress = prefProgress();
    const blob = await makeShareImage({
      title: `MY LIST ${pts.length}軒`,
      subtitle: `保存${pts.length}軒・${savedPrefs}県｜訪れた${progress.visitedPrefs.size}/7県`,
      places: pts,
      numbered: false,
      progress,
    });
    const result = await shareImageFile(blob, 'boku-map-saved.png', `MY LISTは${pts.length}軒・${savedPrefs}県。あなたはどこ保存した？ @boku_magazine`);
    if (result === 'downloaded') celebrate('MY LISTの画像を保存したよ');
    else if (result === 'failed') celebrate('画像を作れなかった。もう一度試して');
  };
  const sharePrefectureImage = async () => {
    const pts = PLACES.filter((pl) => visited.includes(pl.id));
    if (!pts.length) {
      play('close'); buzz(8);
      celebrate('店を「訪れた」にすると、県制覇の画像が作れるよ');
      return;
    }
    play('pop'); buzz(10);
    const progress = prefProgress();
    const blob = await makeShareImage({
      title: `九州 ${progress.visitedPrefs.size}/7県`,
      subtitle: progress.visitedPrefs.size >= 7 ? '九州一周。次はどこへ行こう' : `あと${7 - progress.visitedPrefs.size}県で九州一周`,
      places: pts,
      numbered: false,
      progress,
    });
    const result = await shareImageFile(blob, 'boku-map-kyushu.png', `九州${progress.visitedPrefs.size}/7県。あなたはあと何県？ @boku_magazine`);
    if (result === 'downloaded') celebrate('県制覇の画像を保存したよ');
    else if (result === 'failed') celebrate('画像を作れなかった。もう一度試して');
  };

  useEffect(() => {
    storageSet('boku-map-saved', JSON.stringify(saved));
  }, [saved]);

  useEffect(() => {
    storageSet('boku-map-sound', soundOn ? 'on' : 'off');
  }, [soundOn]);

  useEffect(() => {
    storageSet('boku-map-visited', JSON.stringify(visited));
  }, [visited]);
  useEffect(() => { storageSet('boku-map-visit-records-v1', JSON.stringify(visitRecords)); }, [visitRecords]);
  useEffect(() => { storageSet('boku-map-pass-reasons-v1', JSON.stringify(passReasons)); }, [passReasons]);
  useEffect(() => { setVisitNoteDraft(visitRecords[selectedId]?.note || ''); }, [selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    storageSet('boku-map-season', seasonOn ? 'on' : 'off');
  }, [seasonOn]);

  useEffect(() => {
    storageSet(BADGE_STORAGE_KEY, JSON.stringify(badgeState));
  }, [badgeState]);

  // 状態復帰: タブ・フィルタ・検索・スクロール・地図位置を同じタブ内だけ覚える。
  uiValuesRef.current = { panel, prefecture, category, query, savedOnly: savedOnly || savedMapOnly };
  const persistUiState = () => {
    clearTimeout(uiSaveTimerRef.current);
    uiSaveTimerRef.current = setTimeout(() => {
      const scroll = {};
      Object.entries(paneRefs.current).forEach(([key, el]) => { if (el) scroll[key] = Math.round(el.scrollTop); });
      sessionSet(UI_STATE_KEY, JSON.stringify({
        ...uiValuesRef.current, scroll, mapView: mapViewRef.current,
      }));
    }, 180);
  };
  useEffect(() => { persistUiState(); }, [panel, prefecture, category, query, savedOnly, savedMapOnly]);
  useEffect(() => {
    if (!started || restoredScrollRef.current) return;
    restoredScrollRef.current = true;
    const t = setTimeout(() => {
      const pager = pagerRef.current;
      if (pager) {
        const idx = ['shops', 'threads', 'instagram', 'note'].indexOf(initialUi.panel || 'shops');
        const pane = pager.children[Math.max(0, idx)]; if (pane) pager.scrollLeft = pane.offsetLeft;
      }
      Object.entries(initialUi.scroll || {}).forEach(([key, y]) => {
        const el = paneRefs.current[key];
        if (el && Number.isFinite(y)) el.scrollTop = y;
      });
    }, 80);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started]);

  // 横スクロール: 選択中を中央へ寄せ、画面外で迷子にしない。
  useEffect(() => {
    const centerActive = (root) => {
      const active = root?.querySelector('[data-scroll-active="true"]');
      if (!root || !active) return;
      const left = root.scrollLeft + active.getBoundingClientRect().left - root.getBoundingClientRect().left - (root.clientWidth - active.offsetWidth) / 2;
      weightedScrollTo(root, { left: Math.max(0, left) });
    };
    const t = setTimeout(() => { centerActive(chipRowRef.current); centerActive(searchWordsRef.current); }, 60);
    return () => clearTimeout(t);
  }, [prefecture, category, query, nearSort, savedOnly, savedMapOnly, searchOpen, reducedMotion, started]);

  // 紹介ボタン二重防止: リスト末尾の紹介が見えたら固定ボタンを隠す。
  useEffect(() => {
    const end = recommendEndRef.current;
    const root = paneRefs.current.shops;
    if (!end || !root || panel !== 'shops') { setRecommendEndVisible(false); return; }
    const io = new IntersectionObserver(([entry]) => setRecommendEndVisible(entry.isIntersecting), { root, threshold: 0.35 });
    io.observe(end);
    return () => io.disconnect();
  }, [panel, places.length, started, savedOnly, savedMapOnly, course]);

  // ブラウザの戻るで詳細・モーダルを閉じる（ページ自体は離れない）。
  const historyLayer = goPlaceId ? `go:${goPlaceId}` : personCardId ? `person:${personCardId}` : showRequest ? 'request' : showBadges ? 'badges' : showMoods ? 'moods' : ownerSpotId ? `owner:${ownerSpotId}` : selectedId ? `place:${selectedId}` : null;
  useEffect(() => {
    if (popClosingRef.current) return;
    if (historyLayer && historyLayerRef.current !== historyLayer) {
      try { window.history.pushState({ ...(window.history.state || {}), bokuLayer: historyLayer }, '', window.location.href); } catch {}
      historyLayerRef.current = historyLayer;
    } else if (!historyLayer && historyLayerRef.current) {
      historyLayerRef.current = null;
      manualHistoryBackRef.current = true;
      try { window.history.back(); } catch { manualHistoryBackRef.current = false; }
    }
  }, [historyLayer]);
  useEffect(() => {
    const onPop = () => {
      if (manualHistoryBackRef.current) { manualHistoryBackRef.current = false; return; }
      if (!historyLayerRef.current) return;
      popClosingRef.current = true;
      historyLayerRef.current = null;
      if (goPlaceId) setGoPlaceId(null);
      else if (personCardId) setPersonCardId(null);
      else if (showRequest) setShowRequest(false);
      else if (showBadges) setShowBadges(false);
      else if (showMoods) setShowMoods(false);
      else if (ownerSpotId) setOwnerSpotId(null);
      else if (selectedId) setSelectedId(null);
      setTimeout(() => { popClosingRef.current = false; }, 80);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [showRequest, showBadges, showMoods, ownerSpotId, selectedId, goPlaceId, personCardId]);

  // 条件を満たした称号を解放し、開始後にトースト＋紙吹雪で祝う。
  useEffect(() => {
    const newly = badgeList.filter((b) => b.current >= b.target && !badgeState.unlocked.includes(b.id));
    if (newly.length) {
      pendingBadgeCelebrationRef.current = [...pendingBadgeCelebrationRef.current, ...newly.map((b) => b.id)];
      setBadgeState((prev) => ({
        ...prev,
        unlocked: [...new Set([...prev.unlocked, ...newly.map((b) => b.id)])],
        title: prev.title || newly[0].id,
      }));
      return;
    }
    if (started && pendingBadgeCelebrationRef.current.length) {
      const ids = pendingBadgeCelebrationRef.current;
      pendingBadgeCelebrationRef.current = [];
      const first = BADGE_DEFS.find((b) => b.id === ids[0]);
      const text = ids.length === 1
        ? `称号「${first?.name}」を解放！`
        : `称号を${ids.length}つ解放！「${first?.name}」ほか`;
      const t = setTimeout(() => {
        celebrate(text);
        play('fanfare'); buzz([10, 60, 18]);
        confetti(window.innerWidth / 2, window.innerHeight * 0.32, 70);
      }, 450);
      return () => clearTimeout(t);
    }
  }, [badgeList, badgeState.unlocked, started]);

  // 1分ごとに時刻を見直し、夜モードと季節を自動で切り替える。
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    if (!locateMsg) return;
    const t = setTimeout(() => setLocateMsg(''), 4500);
    return () => clearTimeout(t);
  }, [locateMsg]);

  // 天気取得: 現在地（九州内）があればそこ、なければ表示中の県の代表地点。
  // 「すべて」のときは福岡。失敗したら何も出さず通常動作。
  useEffect(() => {
    const inKyushu = myPos && myPos.lat >= 30.9 && myPos.lat <= 34.3 && myPos.lng >= 129.2 && myPos.lng <= 132.3;
    const point = inKyushu
      ? { label: '現在地', lat: myPos.lat, lng: myPos.lng }
      : (PREF_WEATHER_POINT[prefecture] || PREF_WEATHER_POINT['福岡']);
    const key = `${point.lat.toFixed(2)},${point.lng.toFixed(2)}`;
    const cached = weatherCacheRef.current[key];
    if (cached && Date.now() - cached.fetchedAt < 30 * 60 * 1000) {
      setWeather({ ...cached, area: point.label });
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${point.lat}&longitude=${point.lng}&current=temperature_2m,weather_code,is_day&timezone=Asia%2FTokyo`,
      { signal: ctrl.signal }
    )
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
      .then((data) => {
        const cur = data?.current;
        if (!cur || typeof cur.temperature_2m !== 'number' || typeof cur.weather_code !== 'number') return;
        const w = {
          fetchedAt: Date.now(),
          area: point.label,
          temp: cur.temperature_2m,
          kind: weatherKind(cur.weather_code),
          isDay: cur.is_day !== 0,
        };
        weatherCacheRef.current[key] = w;
        setWeather(w);
      })
      .catch((err) => { if (err?.name !== 'AbortError') setWeather(null); /* 古い天気は出さない */ })
      .finally(() => clearTimeout(timer));
    return () => { ctrl.abort(); clearTimeout(timer); };
  }, [prefecture, myPos]);

  const toggleVisited = (place, e) => {
    const adding = !visited.includes(place.id);
    if (adding) {
      setVisitRecords((prev) => ({
        ...prev,
        [place.id]: {
          date: prev[place.id]?.date || new Date().toISOString().slice(0, 10),
          note: prev[place.id]?.note || '',
        },
      }));
      const next = [...visited, place.id];
      setPrefPulse({ pref: place.prefecture, key: Date.now(), done: PLACES.filter((pl) => pl.prefecture === place.prefecture && next.includes(pl.id)).length, total: PLACES.filter((pl) => pl.prefecture === place.prefecture).length });
      clearTimeout(prefPulseTimerRef.current);
      prefPulseTimerRef.current = setTimeout(() => setPrefPulse(null), 2200);
      pulseAction(place.id, 'visited');
      // 小さな達成を祝う: 節目・県制覇・コース制覇（制覇級は鈴を大きく）
      const prefPlaces = PLACES.filter((pl) => pl.prefecture === place.prefecture);
      const prefDone = prefPlaces.every((pl) => next.includes(pl.id));
      const courseDone = course && course.ids.every((id) => next.includes(id));
      play(prefDone || courseDone || next.length >= PLACES.length ? 'fanfare' : 'visited'); buzz([10, 45, 14]);
      confetti(e?.clientX, e?.clientY, next.length >= PLACES.length ? 72 : 18);
      // 称号用のイベント記録（雨の日の訪問・コース制覇は店/コースごとに1回だけ）
      bumpBadgeStats((st) => {
        const patch = {};
        if (weather && ['rain', 'snow', 'thunder', 'fog'].includes(weather.kind) && !st.rainyIds.includes(place.id)) {
          patch.rainyIds = [...st.rainyIds, place.id];
        }
        if (courseDone) {
          const key = `${course.mood}:${[...course.ids].sort().join(',')}`;
          if (!st.completedCourses.includes(key)) patch.completedCourses = [...st.completedCourses, key];
        }
        return patch;
      });
      if (next.length >= PLACES.length) celebrate('全店制覇！九州を巡りきった');
      else if (courseDone) celebrate('コース制覇！いいデートだった？');
      else if (prefDone) celebrate(`${place.prefecture}制覇！`);
      else if (course && course.ids.includes(place.id) && (() => { const nx = course.ids.map((id) => PLACES.find((pl) => pl.id === id)).find((pl) => pl && !next.includes(pl.id)); return nx && nx.prefecture !== place.prefecture; })()) {
        const nx = course.ids.map((id) => PLACES.find((pl) => pl.id === id)).find((pl) => pl && !next.includes(pl.id));
        celebrate(`県境を越えて、${nx.prefecture}へ`);
        setTimeout(() => play('drop'), 380); // 静かな水滴で小さな達成感
      }
      else if ([3, 5, 8].includes(next.length)) celebrate(`${next.length}軒達成！この調子`);
      else if (course && course.ids.includes(place.id)) {
        const left = course.ids.filter((id) => !next.includes(id)).length;
        if (left === 1) celebrate('あと1軒でコース制覇');
      }
    } else { play('unsave'); buzz(8); }
    setVisited((prev) => (adding ? (prev.includes(place.id) ? prev : [...prev, place.id]) : prev.filter((x) => x !== place.id)));
    if (adding && course?.ids.includes(place.id)) {
      const nextId = course.ids.find((id) => id !== place.id && !visited.includes(id));
      if (nextId) setTimeout(() => { const np = PLACES.find((pl) => pl.id === nextId); if (np) focusPlace(np); }, 650);
    }
  };

  const exportVisitRecords = () => {
    const payload = { app: 'BOKU MAP', version: 1, exportedAt: new Date().toISOString(), saved, visited, visitRecords };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'boku-map-records.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    celebrate('会えた記録を書き出したよ');
  };
  const importVisitRecords = async (file) => {
    if (!file) return;
    try {
      const payload = JSON.parse(await file.text());
      const cleanIds = (list) => Array.isArray(list) ? [...new Set(list.filter((id) => PLACE_IDS.has(id)))] : [];
      const records = {};
      Object.entries(payload.visitRecords || {}).forEach(([id, record]) => {
        if (!PLACE_IDS.has(id) || !record || typeof record !== 'object') return;
        records[id] = {
          date: /^\d{4}-\d{2}-\d{2}$/.test(record.date || '') ? record.date : new Date().toISOString().slice(0, 10),
          note: String(record.note || '').slice(0, 160),
        };
      });
      setSaved((prev) => [...new Set([...prev, ...cleanIds(payload.saved)])]);
      setVisited((prev) => [...new Set([...prev, ...cleanIds(payload.visited)])]);
      setVisitRecords((prev) => ({ ...prev, ...records }));
      celebrate('会えた記録を読み込んだよ');
    } catch {
      celebrate('記録ファイルを読めなかった');
    }
  };

  const toggleNight = () => {
    const next = !night;
    setManualNight(next);
    play(next ? 'close' : 'chip'); buzz(10);
  };

  // 夜モードに合わせて地図スタイルを切り替える（初回は生成時の指定で足りる）。
  const prevNightRef = useRef(night);
  useEffect(() => {
    if (prevNightRef.current === night) return;
    prevNightRef.current = night;
    mapRef.current?.setStyle(night
      ? 'https://tiles.openfreemap.org/styles/dark'
      : 'https://tiles.openfreemap.org/styles/positron');
  }, [night]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
      if (e.key === 'Escape') {
        if (!started) setStarted(true);
        else if (goPlaceId) setGoPlaceId(null);
        else if (personCardId) setPersonCardId(null);
        else if (showSettings) setShowSettings(false);
        else if (ownerSpotId) setOwnerSpotId(null);
        else if (showMoods) setShowMoods(false);
        else if (showRequest) setShowRequest(false);
        else if (showBadges) setShowBadges(false);
        else setSelectedId(null);
        return;
      }
      if (!started || showMoods || showRequest || showBadges || ownerSpotId || personCardId || goPlaceId) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const list = placesRef.current;
        if (!list.length) return;
        const i = list.findIndex((p) => p.id === selectedId);
        const next = list[(i + (e.key === 'ArrowRight' ? 1 : -1) + list.length) % list.length];
        focusRef.current(next);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId, showMoods, showRequest, showBadges, started, ownerSpotId, showSettings, personCardId, goPlaceId]);

  useEffect(() => { setSheetExpanded(false); }, [selectedId]);
  // 地図の高さが変わる（スクロールで畳む）たびに MapLibre に追従させる
  useEffect(() => {
    const t = setTimeout(() => mapRef.current?.resize(), 330);
    return () => clearTimeout(t);
  }, [listCompact, mapExpanded]);

  useEffect(() => {
    if (!selectedId) return;
    setPanel('shops');
    const card = document.querySelector(`[data-place-card="${selectedId}"]`);
    const pane = paneRefs.current.shops;
    if (card && pane) {
      const top = pane.scrollTop + card.getBoundingClientRect().top - pane.getBoundingClientRect().top - (pane.clientHeight - card.offsetHeight) / 2;
      weightedScrollTo(pane, { top: Math.max(0, top) });
    }
  }, [selectedId, reducedMotion]);

  useEffect(() => {
    const place = PLACES.find((pl) => pl.id === selectedId);
    document.title = place ? `${place.name}｜BOKU MAP` : course ? '気分コース｜BOKU MAP' : 'BOKU MAP';
    const desc = place ? `${place.prefecture}・${place.city} ${place.name}。${place.person}「${place.quote}」※BETA版・架空の店です` : '九州の人と店を巡るマップ。今日の3軒をGO / PASSで選ぶ。※BETA版・掲載店は架空です';
    document.querySelector('meta[name="description"]')?.setAttribute('content', desc);
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', document.title);
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', desc);
  }, [selectedId, course]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (selectedId) url.searchParams.set('place', selectedId);
    else url.searchParams.delete('place');
    window.history.replaceState(window.history.state, '', url);
  }, [selectedId]);

  const toggleSave = (id, e, opts = {}) => {
    const adding = !saved.includes(id);
    const place = PLACES.find((pl) => pl.id === id);
    if (adding) pulseAction(id, 'saved');
    if (!opts.silent) play(adding ? 'save' : 'unsave');
    buzz(adding ? [9, 38, 11] : 8);
    if (adding) { confetti(e?.clientX, e?.clientY, 14); celebrate(`MY LIST ${saved.length + 1}軒`); maybeOfferInstall(); }
    setSaved((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    if (!opts.noUndo) {
      offerUndo(adding ? `${place?.name || '店'}を保存した` : `${place?.name || '店'}の保存を外した`, () => {
        setSaved((prev) => (adding ? prev.filter((x) => x !== id) : (prev.includes(id) ? prev : [...prev, id])));
        play('pop'); buzz(8);
      });
    }
  };

  useEffect(() => {
    if (!started || mapRef.current) return;
    setMapFailed(false);
    let cancelled = false;
    const failTimer = setTimeout(() => { if (!cancelled && !mapRef.current?._bokuLoaded) setMapFailed(true); }, 9000);
    let map = null;
    let resizeTimer = null;
    // MapLibre 本体と CSS はここで動的読み込みし、初回 JS から切り離す。
    Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl.css'), import('./map-style.js')])
      .then(([{ Map: MapLibreMap, Marker, setWorkerUrl }, , mapStyle]) => {
        styleBokuMapFn = mapStyle.styleBokuMap;
        if (cancelled || mapRef.current) return;
        setWorkerUrl(workerUrl);
        markerCtorRef.current = Marker;
        map = new MapLibreMap({
          container: 'boku-map',
          style: night
            ? 'https://tiles.openfreemap.org/styles/dark'
            : 'https://tiles.openfreemap.org/styles/positron',
          center: selected ? [selected.lng, selected.lat] : mapViewRef.current ? [mapViewRef.current.lng, mapViewRef.current.lat] : KYUSHU_CENTER,
          zoom: selected ? 11 : mapViewRef.current?.zoom || 6.2,
          attributionControl: { compact: true },
        });
        // 地図もリストと同じく、離した後の滑りを少し重くする。
        map.dragPan.enable({ linearity: 0.22, maxSpeed: 950, deceleration: 3400 });
        map.scrollZoom.setZoomRate(1 / 140);
        map.scrollZoom.setWheelZoomRate(1 / 650);
        map.touchZoomRotate.setZoomRate(0.82);
        // ズーム＋/−はピンチと重複するので置かない。地図操作は「地図を大きく」だけ。
        // 帰属は消さず、基本は小さい「i」だけに畳む（タップで展開できる）
        const collapseAttribution = () => document.querySelector('#boku-map .maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
        collapseAttribution();
        map.on('load', () => { map._bokuLoaded = true; setMapFailed(false); collapseAttribution(); });
        map.on('error', () => { if (!map._bokuLoaded) setMapFailed(true); });
        map.on('style.load', () => quietMapLabels(map, nightRef.current));
        // ズームが遠い間は短縮ラベル＋小さめ、寄ったら正式名ラベルに切り替える。
        const syncZoomClass = () => {
          const el = document.getElementById('boku-map');
          if (!el) return;
          const z = map.getZoom();
          // ラベル間引き: 遠い=選択/注目だけ、中=短縮を半分だけ、近い=正式名を全部
          el.classList.toggle('boku-zoom-far', z < 7.6);
          el.classList.toggle('boku-zoom-mid', z >= 7.6 && z < 9.0);
          el.classList.toggle('boku-zoom-close', z >= 10.4);
          const isCluster = z < 7.3;
          if (clusteredRef.current !== isCluster) {
            clusteredRef.current = isCluster;
            setClustered(isCluster);
          }
          // ズームでピンが少しずつ育つ
          el.style.setProperty('--pin-scale', String(Math.min(1.3, Math.max(0.88, 0.9 + (z - 6.9) * 0.075))));
        };
        map.on('zoom', syncZoomClass);
        syncZoomClass();
        map.on('moveend', () => {
          const c = map.getCenter();
          mapViewRef.current = { lng: c.lng, lat: c.lat, zoom: map.getZoom() };
          setMapCenter({ lng: c.lng, lat: c.lat });
          persistUiState();
        });
        map.on('load', () => { map.resize(); if (!selected && !mapViewRef.current) fitPlaces(map, course ? course.ids.map((id) => PLACES.find((pl) => pl.id === id)).filter(Boolean) : PLACES, course ? { duration: 0, maxZoom: 9 } : undefined); syncZoomClass(); });
        map.on('click', (e) => {
          setSelectedId(null);
          playRef.current('ripple', e.lngLat.lng);
          const el = document.createElement('div');
          el.className = 'boku-ripple';
          const m = new Marker({ element: el }).setLngLat(e.lngLat).addTo(map);
          setTimeout(() => m.remove(), 750);
        });
        resizeTimer = setTimeout(() => map.resize(), 300);
        mapRef.current = map;
        setMapReady(true);
      })
      .catch((e) => { console.warn('map load failed', e); if (!cancelled) setMapFailed(true); });
    return () => {
      cancelled = true;
      clearTimeout(failTimer);
      if (resizeTimer) clearTimeout(resizeTimer);
      Object.values(markersRef.current).forEach((m) => m.remove());
      markersRef.current = {};
      if (map) map.remove();
      if (map && mapRef.current === map) mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, mapRetryKey]);

  // 開始タップのタイミングで初期表示を合わせ直す（スタイル取得の遅れや
  // レイアウト確定前のfitで南のピンがリストに隠れるのを防ぐ）。
  useEffect(() => {
    if (!started || selectedId || course || prefecture !== 'すべて' || mapViewRef.current) return;
    const t = setTimeout(() => {
      mapRef.current?.resize();
      fitPlaces(mapRef.current, PLACES);
    }, 90);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !markerCtorRef.current) return;
    Object.values(markersRef.current).forEach((m) => m.remove());
    markersRef.current = {};
    // 保存マップONのときは保存済みのピンだけ（選択中の店は見失わないよう残す）
    const markerPlaces = savedMapOnly
      ? PLACES.filter((pl) => saved.includes(pl.id) || pl.id === selectedId)
      : places;
    // 遠いズームでは県ごとにクラスタ表示（北部の密集・ラベル重なり対策）。
    // コース中・選択中の店は個別ピンのまま。タップでその県に寄ると開く。
    const clusterGroups = new Map();
    const singlePlaces = [];
    if (clustered && !course) {
      const byPref = new Map();
      markerPlaces.forEach((pl) => {
        if (pl.id === selectedId) { singlePlaces.push(pl); return; }
        if (!byPref.has(pl.prefecture)) byPref.set(pl.prefecture, []);
        byPref.get(pl.prefecture).push(pl);
      });
      byPref.forEach((group, pref) => {
        if (group.length >= 2) clusterGroups.set(pref, { prefs: [pref], places: group });
        else singlePlaces.push(...group);
      });
      // 1軒だけの県は最寄りクラスタに寄せる（初期表示でピン同士が重ならないように）
      if (clusterGroups.size) {
        const rest = [];
        singlePlaces.forEach((pl) => {
          if (pl.id === selectedId) { rest.push(pl); return; }
          let best = null; let bestDist = 90; // km
          clusterGroups.forEach((g) => {
            const c = {
              lat: g.places.reduce((a, x) => a + x.lat, 0) / g.places.length,
              lng: g.places.reduce((a, x) => a + x.lng, 0) / g.places.length,
            };
            const d = distanceKm(pl, c);
            if (d < bestDist) { bestDist = d; best = g; }
          });
          if (best) {
            best.places.push(pl);
            if (!best.prefs.includes(pl.prefecture)) best.prefs.push(pl.prefecture);
          } else rest.push(pl);
        });
        singlePlaces.length = 0;
        singlePlaces.push(...rest);
      }
    } else {
      singlePlaces.push(...markerPlaces);
    }
    // 画面上で近すぎるクラスタ同士はさらに統合する（ラベル・ドットの重なり防止）
    if (clusterGroups.size > 1) {
      const centroid = (g) => ({
        lat: g.places.reduce((a, x) => a + x.lat, 0) / g.places.length,
        lng: g.places.reduce((a, x) => a + x.lng, 0) / g.places.length,
      });
      let merged = true;
      while (merged && clusterGroups.size > 1) {
        merged = false;
        const entries = [...clusterGroups.entries()];
        outer: for (let i = 0; i < entries.length; i++) {
          for (let j = i + 1; j < entries.length; j++) {
            const a = map.project([centroid(entries[i][1]).lng, centroid(entries[i][1]).lat]);
            const b = map.project([centroid(entries[j][1]).lng, centroid(entries[j][1]).lat]);
            if (Math.hypot(a.x - b.x, a.y - b.y) < 76) {
              const [keepKey, keep] = entries[i];
              const [dropKey, drop] = entries[j];
              keep.places.push(...drop.places);
              drop.prefs.forEach((pf) => { if (!keep.prefs.includes(pf)) keep.prefs.push(pf); });
              clusterGroups.delete(dropKey);
              void keepKey;
              merged = true;
              break outer;
            }
          }
        }
      }
    }
    clusterGroups.forEach((group) => {
      const placesIn = group.places;
      const label = group.prefs.join('・');
      const el = document.createElement('button');
      el.className = `boku-cluster${placesIn.some((pl) => isOpenAt(pl, previewDate)) ? ' boku-cluster-night is-open-now' : ' is-closed-now'}`;
      el.dataset.placeIds = placesIn.map((pl) => pl.id).join(',');
      const lat = placesIn.reduce((a, pl) => a + pl.lat, 0) / placesIn.length;
      const lng = placesIn.reduce((a, pl) => a + pl.lng, 0) / placesIn.length;
      const shortLabel = group.prefs.length >= 3 ? `${group.prefs[0]}ほか` : label;
      const clusterFace = ownerPhotos[placesIn[0].id] || placesIn[0].ownerPhoto;
      el.innerHTML = `<span class="boku-cluster-dot">${clusterFace ? `<img class="boku-cluster-face" src="${clusterFace}" alt="" />` : ''}<span class="boku-cluster-count">${placesIn.length}</span></span><span class="boku-cluster-label${lat < 32.2 ? ' label-above' : ''}">${shortLabel} ${placesIn.length}軒</span>`;
      el.setAttribute('aria-label', `${label}の店${placesIn.length}軒。タップで拡大`);
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        playRef.current('chip'); buzz(10);
        fitPlaces(map, placesIn, { duration: 950, maxZoom: 9.6 });
        // 範囲が広くてクラスタ閾値を超えられない場合は、開くところまで寄せる
        setTimeout(() => {
          if (clusteredRef.current && map.getZoom() < 7.45) map.easeTo({ center: [lng, lat], zoom: 7.55, duration: 500, essential: true });
        }, 850);
      });
      markersRef.current[`cluster-${label}`] = new markerCtorRef.current({ element: el, anchor: 'center' })
        .setLngLat([lng, lat])
        .addTo(map);
    });
    singlePlaces.forEach((place, idx) => {
      const el = document.createElement('button');
      const courseIdx = course ? course.ids.indexOf(place.id) : -1;
      const openNow = isOpenAt(place, previewDate);
      el.className = `boku-pin${place.id === selectedId ? ' active' : ''}${openNow ? ' boku-pin-night-open is-open-now' : ' is-closed-now'}${idx % 2 === 0 || courseIdx >= 0 ? ' boku-pin-label-keep' : ''}`;
      const label = PIN_LABELS[place.id] || { short: place.name, pos: 'b' };
      const pinFace = place.ownerPhoto || ownerPhotos[place.id];
      el.innerHTML = `${courseIdx >= 0 ? `<span class="boku-pin-num">${courseIdx + 1}</span>` : ''}<span class="boku-pin-shadow"></span><span class="boku-pin-dot${pinFace ? ' has-face' : ''}">${pinFace ? `<img class="boku-pin-face" src="${pinFace}" alt="" />` : (CATEGORY_ICONS[place.category] || FALLBACK_ICON)}</span><span class="boku-pin-label pos-${label.pos}"><span class="label-short">${escapeHtml(label.short)}</span><span class="label-full">${escapeHtml(place.name)}</span><span class="label-quote">「${escapeHtml(place.quote)}」</span></span>`;
      el.style.animationDelay = `${Math.min(idx, 10) * 30}ms`;
      const cv = catVars(place.category);
      el.style.setProperty('--cat-ink', cv['--cat-ink']);
      el.style.setProperty('--cat-soft', cv['--cat-soft']);
      el.setAttribute('aria-label', `${place.name}（${place.person || ''}）`);
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const now = Date.now();
        const rec = tapCountRef.current[place.id] || { n: 0, t: 0 };
        rec.n = now - rec.t < 900 ? rec.n + 1 : 1; rec.t = now;
        tapCountRef.current[place.id] = rec;
        if (rec.n >= 3) {
          rec.n = 0;
          el.classList.remove('boku-spin'); void el.offsetWidth; el.classList.add('boku-spin');
          playRef.current('fanfare'); buzz([12, 40, 12, 40, 24]);
          confetti(e.clientX, e.clientY, 30);
        } else {
          playRef.current('place', PLACES.indexOf(place)); buzz(10);
        }
        setSelectedId(place.id);
        map.easeTo({ center: [place.lng, place.lat], zoom: Math.max(map.getZoom(), 9.7), offset: [0, -64], duration: 920, easing: (t) => 1 - Math.pow(1 - t, 3), essential: true });
      });
      markersRef.current[place.id] = new markerCtorRef.current({ element: el, anchor: 'center' })
        .setLngLat([place.lng, place.lat])
        .addTo(map);
    });
    if (myPos) {
      const el = document.createElement('div');
      el.className = 'boku-me';
      markersRef.current.__me = new markerCtorRef.current({ element: el })
        .setLngLat([myPos.lng, myPos.lat])
        .addTo(map);
    }
  }, [places, selectedId, myPos, course, savedMapOnly, saved, clustered, mapReady, ownerPhotos, previewDate]);

  // リストで一番見えているカードのピンを強調する。
  useEffect(() => {
    const root = listRef.current;
    if (!root || !started) return;
    const ratios = new Map();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => ratios.set(en.target.dataset.placeCard, en.intersectionRatio));
      let best = null; let bestRatio = 0.55;
      ratios.forEach((r, id) => { if (r > bestRatio) { bestRatio = r; best = id; } });
      setFocusId(best);
    }, { root, threshold: [0, 0.55, 0.75, 1] });
    root.querySelectorAll('[data-place-card]').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [places, started]);

  useEffect(() => {
    Object.entries(markersRef.current).forEach(([id, marker]) => {
      const el = marker.getElement?.();
      if (!el) return;
      const inCluster = (el.dataset.placeIds || '').split(',').includes(focusId);
      el.classList.toggle('boku-pin-focus', (id === focusId || inCluster) && focusId !== selectedId);
    });
  }, [focusId, selectedId, places, myPos]);

  const focusPlace = (place, silent = false) => {
if (!silent) { play('place', PLACES.indexOf(place)); buzz(10); }
setSelectedId(place.id);
const map = mapRef.current;
if (map) {
map.easeTo({ center: [place.lng, place.lat], zoom: Math.max(map.getZoom(), 10.6), bearing: 0, pitch: 0, offset: [0, -64], duration: reducedMotion ? 0 : 980, easing: (t) => 1 - Math.pow(1 - t, 3), essential: true });
}
};

const tracePerson = (from, to, keepCard = false) => {
  if (!from || !to) return;
  setPeopleLink({ from: from.id, to: to.id });
  play('drop'); buzz([10, 35, 10]);
  fitPlaces(mapRef.current, [from, to], { duration: 850, maxZoom: 8.6 });
  if (keepCard) setPersonCardId(to.id);
  setTimeout(() => focusPlace(to, true), 520);
};

const locate = () => {
if (locating) return;
if (nearSort) {
  // もう一度押したら通常順に戻す（現在地マーカーと距離表示は残す）
  setNearSort(false);
  setLocateMsg('');
  play('chip'); buzz(8);
  return;
}
if (!navigator.geolocation) {
  setLocateMsg('この端末では位置情報が使えないみたい。通常順のまま表示中。');
  play('close'); buzz(8);
  return;
}
setLocating(true);
setLocateMsg('');
play('sonar');
navigator.geolocation.getCurrentPosition(
(pos) => {
const here = { lat: pos.coords.latitude, lng: pos.coords.longitude};
if (!Number.isFinite(here.lat) || !Number.isFinite(here.lng)) { setLocating(false); setLocateMsg('現在地を取得できなかった。通常順のまま表示中。'); return; }
setMyPos(here);
setNearSort(true);
setLocating(false);
play('pop'); buzz(10);
const nearest = [...PLACES].sort((a, b) => distanceKm(here, a) - distanceKm(here, b))[0];
const map = mapRef.current;
if (map && nearest) {
  map.fitBounds(
    [[Math.min(here.lng, nearest.lng), Math.min(here.lat, nearest.lat)],
     [Math.max(here.lng, nearest.lng), Math.max(here.lat, nearest.lat)]],
    { padding: 44, maxZoom: 11, duration: 900, essential: true }
  );
}
},
(err) => {
setLocating(false);
setNearSort(false);
play('close'); buzz(8);
setLocateMsg(err?.code === 1
  ? '位置情報が許可されなかった。通常順のまま表示中。'
  : '現在地を取得できなかった。通常順のまま表示中。');
},
{ timeout: 8000, maximumAge: 60000 }
);
};

const placeShareUrl = (place) => {
  const base = window.location.pathname.replace(/index\.html$/, '').replace(/\/?$/, '/');
  return `${window.location.origin}${base}place/${place.id}.html`;
};
const addToCalendar = (place, startOverride = null, places = null) => {
  const list = places?.length ? places : [place];
  const m = String(place.hours || '').match(/(\d{1,2}):(\d{2})\s*[–—-]\s*(\d{1,2}):(\d{2})/);
  const start = startOverride ? new Date(startOverride) : new Date(); start.setSeconds(0, 0);
  if (!startOverride) {
    if (m) {
      start.setHours(+m[1], +m[2], 0, 0);
      if (start <= new Date()) start.setDate(start.getDate() + 1);
    } else { start.setDate(start.getDate() + 1); start.setHours(10, 0, 0, 0); }
  }
  const end = new Date(start.getTime() + 60 * 60 * 1000 * list.length);
  const fmt = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const esc = (t) => String(t || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BOKU MAP//JA', 'BEGIN:VEVENT',
    `UID:${place.id}-${start.getTime()}@boku-map`, `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`, `DTEND:${fmt(end)}`,
    `SUMMARY:${esc(`${list.map((pl) => pl.name).join(' → ')}（BOKU MAP）`)}`,
    `LOCATION:${esc(place.address || `${place.prefecture}・${place.city}`)}`,
    `DESCRIPTION:${esc(`${list.map((pl) => `${pl.name}｜${pl.person || ''}「${pl.quote || ''}」 ${pl.hours || ''}`).join('\n')} ※BETA版・架空の店です ${placeShareUrl(place)}`)}`,
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = `boku-map-${place.id}.ics`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  celebrate('カレンダー用の予定を作ったよ');
};
const share = async (place) => {
play('pop');
const text = place
? `BOKU MAP｜${place.name}（${place.prefecture}・${place.city}）`
: 'BOKU MAP';
const url = place
? placeShareUrl(place)
: `${window.location.origin}${window.location.pathname}`;
if (navigator.share) {
try {
await navigator.share({ title: 'BOKU MAP', text, url});
} catch {
/* cancelled */
}
} else {
if (await copyText(`${text}\n${url}`)) celebrate('リンクをコピーしたよ');
}
};

const controlsCompact = listCompact || mapExpanded;
placesRef.current = places;
focusRef.current = focusPlace;

const chip = (active) =>
`shrink-0 rounded-full font-bold whitespace-nowrap transition-all duration-300 ${controlsCompact ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-[13px]'} ${
active
? 'boku-chip-active bg-[#0a0a0a] text-white'
: 'boku-chip border border-neutral-300 bg-white text-neutral-500'
}`;

const renderWeeklyFeature = () => {
if (course || savedOnly || savedMapOnly) return null;
const feature = FEATURES.find((item) => item.id === featureId) || featureForDate(now);
const featurePlaces = feature.ids.map((id) => PLACES.find((pl) => pl.id === id)).filter(Boolean);
return (
<div className={`boku-feature ${isFirstVisit ? 'is-first-visit' : 'is-returning'}`} role="region" aria-label={`今週の九州 ${feature.title}`}>
<div className="boku-feature-head">
<span><span className="boku-caption">今週の九州</span><strong>{feature.title}</strong><small>{feature.note}</small></span>
<button type="button" aria-expanded={featureArchiveOpen} onClick={() => { play('chip'); buzz(8); setFeatureArchiveOpen((v) => !v); }}>過去の特集</button>
</div>
<div className="boku-feature-people">
{featurePlaces.map((pl) => (
<button key={pl.id} type="button" onClick={() => focusPlace(pl)} aria-label={`${pl.person} ${pl.name}を見る`}>
<span aria-hidden="true" className="boku-photo-frame boku-owner-frame" style={catVars(pl.category)}><OwnerAvatar place={pl} photo={ownerPhotos[pl.id]} /></span>
<strong>{pl.person}</strong><small>{pl.prefecture}・{pl.city}</small>
</button>
))}
</div>
{featureArchiveOpen && (
<div className="boku-feature-archive" role="group" aria-label="過去の特集">
{FEATURES.map((item) => (
<button key={item.id} type="button" aria-pressed={feature.id === item.id} onClick={() => { setFeatureId(item.id); play('chip'); buzz(8); }}>{item.title}</button>
))}
</div>
)}
</div>
);
};
return (
<div className={`relative flex h-full flex-col text-[#0a0a0a] season-${season} ${night ? 'boku-night bg-neutral-950 text-neutral-100' : 'bg-[#fafafa]'}`}>
{seasonOn && !reducedMotion && (
<div className={`boku-season-layer boku-season-${season}`} aria-hidden="true">
{SEASON_PARTICLES.slice(0, 10).map((pt, i) => (
<span
key={i}
className="boku-particle"
style={{
left: `${pt.left}%`,
width: `${pt.size}px`,
height: `${pt.size}px`,
opacity: pt.opacity,
animationDuration: `${pt.duration}s`,
animationDelay: `${pt.delay}s`,
'--sway': `${pt.sway}px`,
}}
/>
))}
</div>
)}
{!started && (() => {
const coverMeta = coverMetaLine(now, weather);
const picks = todayPickPlaces(previewDate, weather, passReasons, myPos || mapCenter);
const pick = picks[Math.min(pickStep, picks.length - 1)];
const pickDone = pickStep >= picks.length;
const pickGoPlaces = pickGoIds.map((id) => picks.find((pl) => pl.id === id)).filter(Boolean); // GOした順
const resetPickCard = () => {
  const card = pickCardRef.current;
  const stack = pickStackRef.current;
  if (card) {
    card.getAnimations?.().forEach((a) => a.cancel());
    card.style.transform = 'translate3d(0,0,0) rotate(0deg)';
    card.style.opacity = '1';
  }
  if (stack) {
    stack.style.setProperty('--pick-progress', '0');
    stack.style.setProperty('--pick-go', '0');
    stack.style.setProperty('--pick-pass', '0');
  }
};
const paintPickCard = (x, y = 0) => {
  const card = pickCardRef.current;
  const stack = pickStackRef.current;
  if (!card) return;
  const width = card.offsetWidth || 320;
  const rotate = Math.max(-10, Math.min(10, (x / width) * 13));
  const lift = Math.max(-14, Math.min(14, y * 0.14));
  card.style.transform = `translate3d(${x}px, ${lift}px, 0) rotate(${rotate}deg)`;
  if (stack) {
    const progress = Math.min(1, Math.abs(x) / 110);
    stack.style.setProperty('--pick-progress', String(progress));
    stack.style.setProperty('--pick-go', String(Math.min(1, Math.max(0, x / 72))));
    stack.style.setProperty('--pick-pass', String(Math.min(1, Math.max(0, -x / 72))));
  }
};
const playDirect = (fn) => { if (!soundOn) return; try { fn(); } catch {} };
const answerPick = (go, e, alreadySounded = false) => {
  e?.stopPropagation?.();
  const stepBefore = pickStep;
  const goIdsBefore = pickGoIds;
  const savedBefore = saved.includes(pick.id);
  if (go) {
    setPickGoIds((prev) => (prev.includes(pick.id) ? prev : [...prev, pick.id]));
    if (!savedBefore) toggleSave(pick.id, e, { silent: alreadySounded, noUndo: true });
    else { if (!alreadySounded) play('save'); buzz([9, 38, 11]); }
  } else { if (!alreadySounded) play('pop'); buzz(8); setLastPassId(pick.id); }
  pickDragRef.current = null;
  resetPickCard();
  setPickDrag({ x: 0, dragging: false, exiting: false });
  setPickStep(stepBefore + 1);
  offerUndo(go ? `${pick.name}にGOした` : `${pick.name}をPASSした`, () => {
    setPickStep(stepBefore);
    setPickGoIds(goIdsBefore);
    if (go && !savedBefore) setSaved((prev) => prev.filter((id) => id !== pick.id));
    if (!go) setLastPassId(null);
    resetPickCard();
    play('pop'); buzz(8);
  });
};
const exitPickCard = (go, e, velocity = 0) => {
  if (pickDrag.exiting) return;
  const card = pickCardRef.current;
  const fromX = pickDragRef.current?.x || 0;
  pickDragRef.current = null;
  stopPaperDrag();
  // 確定の瞬間に紙が飛ぶ音＋GOは鈴、PASSは木のポップ（控えめに重ねる）
  playDirect(() => paperThrow(go));
  if (go) play('save'); else playDirect(() => sounds.pop());
  setPickDrag({ x: fromX, dragging: false, exiting: true });
  if (!card || reducedMotion) {
    window.setTimeout(() => answerPick(go, e, true), 0);
    return;
  }
  const width = card.offsetWidth || 320;
  const toX = (go ? 1 : -1) * (window.innerWidth + width * 0.35);
  const duration = Math.max(210, Math.min(340, 330 - Math.abs(velocity) * 70));
  paintPickCard(fromX, 0);
  pickStackRef.current?.style.setProperty('--pick-progress', '1');
  const animation = card.animate([
    { transform: card.style.transform, opacity: 1 },
    { transform: `translate3d(${toX}px, ${go ? -18 : 14}px, 0) rotate(${go ? 13 : -13}deg)`, opacity: 0.92 },
  ], { duration, easing: 'cubic-bezier(.22,.75,.25,1)', fill: 'forwards' });
  let done = false;
  const finish = () => { if (!done) { done = true; answerPick(go, e, true); } };
  animation.finished.then(finish).catch(finish);
  window.setTimeout(finish, duration + 80);
};
// TODAY'S PICKS: カードそのものを指で運ぶ。右=GO / 左=PASS（ボタンも代替）
const pickPointerDown = (e) => {
  if (pickDrag.exiting || e.button > 0) return;
  e.preventDefault();
  e.stopPropagation();
  pickCardRef.current?.getAnimations?.().forEach((a) => a.cancel());
  pickDragRef.current = {
    id: e.pointerId,
    startX: e.clientX,
    startY: e.clientY,
    x: 0,
    y: 0,
    lastX: e.clientX,
    lastT: performance.now(),
    velocity: 0,
    crossed: false,
  };
  unlockAudio(); playDirect(startPaperDrag);
  e.currentTarget.setPointerCapture?.(e.pointerId);
  setPickDrag({ x: 0, dragging: true, exiting: false });
};
const pickPointerMove = (e) => {
  const d = pickDragRef.current;
  if (!d || d.id !== e.pointerId) return;
  e.preventDefault();
  const rawX = e.clientX - d.startX;
  const rawY = e.clientY - d.startY;
  // 指の移動量そのまま。大きく引いた時だけ、ほんの少し抵抗を付ける
  const x = Math.abs(rawX) <= 190 ? rawX : Math.sign(rawX) * (190 + (Math.abs(rawX) - 190) * 0.72);
  const now = performance.now();
  const dt = Math.max(1, now - d.lastT);
  d.velocity = d.velocity * 0.65 + ((e.clientX - d.lastX) / dt) * 0.35;
  d.lastX = e.clientX;
  d.lastT = now;
  d.x = x;
  d.y = rawY;
  paintPickCard(x, rawY);
  const speed = Math.abs(d.velocity);
  playDirect(() => updatePaperDrag(Math.min(1, Math.abs(x) / 110) * 0.55 + Math.min(1, speed / 1.1) * 0.45, d.velocity));
  const crossed = Math.abs(x) >= 72;
  if (crossed && !d.crossed) { playDirect(paperThreshold); buzz(6); }
  d.crossed = crossed;
};
const pickPointerEnd = (e) => {
  const d = pickDragRef.current;
  if (!d || d.id !== e.pointerId) return;
  e.preventDefault();
  e.stopPropagation();
  const dx = d.x || 0;
  const velocity = d.velocity || 0;
  const flick = Math.abs(dx) > 26 && Math.abs(velocity) > 0.48 && Math.sign(velocity) === Math.sign(dx);
  if (Math.abs(dx) >= 72 || flick) {
    exitPickCard(dx > 0, { clientX: e.clientX, clientY: e.clientY }, velocity);
    return;
  }
  pickDragRef.current = null;
  stopPaperDrag();
  if (Math.abs(dx) > 8) playDirect(paperReturn);
  setPickDrag({ x: 0, dragging: false, exiting: false });
  const card = pickCardRef.current;
  if (!card || reducedMotion) { resetPickCard(); return; }
  const from = card.style.transform;
  const overshoot = -dx * 0.07;
  const animation = card.animate([
    { transform: from },
    { transform: `translate3d(${overshoot}px, 0, 0) rotate(${overshoot * 0.035}deg)`, offset: 0.72 },
    { transform: 'translate3d(0,0,0) rotate(0deg)' },
  ], { duration: 430, easing: 'cubic-bezier(.22,1.35,.32,1)', fill: 'forwards' });
  animation.finished.then(resetPickCard).catch(resetPickCard);
  pickStackRef.current?.style.setProperty('--pick-progress', '0');
  pickStackRef.current?.style.setProperty('--pick-go', '0');
  pickStackRef.current?.style.setProperty('--pick-pass', '0');
};
const renderPickFace = (place, index) => (
<div className="boku-pick-face-inner">
<div className="boku-pick-main">
<span aria-hidden="true" className="boku-photo-frame boku-owner-frame boku-today-owner boku-pick-owner shrink-0" style={catVars(place.category)}>
<OwnerAvatar place={place} photo={ownerPhotos[place.id]} />
<span className="boku-owner-cat" dangerouslySetInnerHTML={{ __html: CATEGORY_ICONS[place.category] || FALLBACK_ICON }} />
</span>
<span className="boku-pick-copy">
<span className="boku-caption boku-pick-kicker">No.0{index + 1}</span>
<span className="boku-pick-quote">「{place.quote}」</span>
</span>
</div>
<div className="boku-pick-meta">
<span className="boku-pick-who">
<span className="boku-pick-name">{place.name}{saved.includes(place.id) && <span className="boku-pick-saved">SAVED</span>}</span>
<span className="boku-pick-person">{place.person}</span>
</span>
<span className="boku-pick-place">
<span>{place.address}</span>
<span>{place.hours}</span>
</span>
</div>
</div>
);
const start = (e) => { storageSet('boku-map-pick-note-seen', 'seen'); setStarted(true); play('drop'); buzz([12, 40, 12]); confetti(e.clientX || window.innerWidth / 2, e.clientY || window.innerHeight / 2, 24); };
return (
<div
aria-label={`TODAY'S PICKS。${coverMeta}。今日の3軒、行きたいか選んで`}
className="boku-splash boku-cover fixed inset-0 z-[3000] flex flex-col items-stretch justify-start overflow-y-auto px-5 py-8"
>
<div className="boku-picks-head">
<span className="boku-picks-heading"><span className="boku-picks-title">TODAY'S PICKS</span><span className="boku-picks-route">北から南へ</span></span>
<button type="button" onClick={(e) => { e.stopPropagation(); start(e); }} aria-label="TODAY'S PICKSを閉じてBOKU MAPを見る" className="boku-picks-close"><X size={18} strokeWidth={2.25} /></button>
</div>
<p className="boku-cover-line mt-2"><span>{coverMeta}</span><span className="boku-cover-beta">BETA</span></p>
<div className={`boku-today-card mt-4 w-full p-[18px] text-left ${pickDone ? 'is-result' : ''}`} onClick={(e) => e.stopPropagation()}>
<div className="boku-pick-progress" aria-hidden="true">{picks.map((pl, i) => <span key={pl.id} className={i < pickStep ? 'is-done' : i === pickStep ? 'is-now' : ''} />)}</div>
{!pickDone ? (
<>
<div key={pick.id} ref={pickStackRef} className="boku-pick-stack" style={{ '--pick-progress': 0, '--pick-go': 0, '--pick-pass': 0 }}>
{picks[pickStep + 1] && (
<div aria-hidden="true" className="boku-pick-next">
{renderPickFace(picks[pickStep + 1], pickStep + 1)}
</div>
)}
<div key={pick.id} ref={pickCardRef} className={`boku-pick-card boku-pick-swipe${pickDrag.dragging ? ' is-dragging' : ''}${pickDrag.exiting ? ' is-exiting' : ''}`}
onPointerDown={pickPointerDown} onPointerMove={pickPointerMove} onPointerUp={pickPointerEnd} onPointerCancel={pickPointerEnd}
onClick={(e) => e.stopPropagation()}
aria-label={`${pick.name}。カードを右へ運ぶとGO、左へ運ぶとPASS`}>
<span aria-hidden="true" className="boku-pick-stamp is-pass">PASS</span>
<span aria-hidden="true" className="boku-pick-stamp is-go">GO</span>
{renderPickFace(pick, pickStep)}
</div>
</div>
<div className="boku-pick-actions mt-4 flex gap-2">
<button onClick={(e) => exitPickCard(false, e)} aria-label={`${pick.name}は行きたくない、次へ`} className="boku-pick-pass inline-flex min-h-[50px] flex-1 items-center justify-center text-[15px] font-extrabold tracking-[0.18em]">PASS</button>
<button onClick={(e) => exitPickCard(true, e)} aria-label={`${pick.name}に行きたい、保存して次へ`} className="boku-pick-go inline-flex min-h-[50px] flex-[1.35] items-center justify-center text-[15px] font-extrabold tracking-[0.18em]">GO →</button>
</div>
{lastPassId && pickStep > 0 && (
<div className="boku-pass-reason" role="group" aria-label="PASSした理由を任意で選ぶ">
<span>PASSの理由（任意）</span>
{PASS_REASONS.map((reason) => (
<button key={reason.id} type="button" aria-pressed={passReasons[lastPassId] === reason.id} onClick={() => { setPassReasons((prev) => ({ ...prev, [lastPassId]: reason.id })); setLastPassId(null); play('chip'); buzz(8); }}>{reason.label}</button>
))}
<button type="button" aria-label="PASS理由を選ばず閉じる" onClick={() => setLastPassId(null)}><X size={14} /></button>
</div>
)}
<div className="boku-pick-note-row">{storageGet('boku-map-pick-note-seen') !== 'seen' && <p className="boku-pick-note">カードを運んで選ぶ　·　右 GO / 左 PASS</p>}<button onClick={(e) => { e.stopPropagation(); start(e); }} className="boku-cover-map-link">BOKU MAPを見る →</button></div>
</>
) : (
<div className="boku-pick-face">
<p className="mt-3 text-[19px] leading-snug font-extrabold tracking-tight">{pickGoPlaces.length ? `GO ${pickGoPlaces.length}軒。` : '今日は、PASSで。'}</p>
<div className="boku-pick-minimap" role="img" aria-label={pickGoPlaces.length ? `GOした${pickGoPlaces.length}軒の場所を示す九州の小さな地図` : '九州の店の場所を示す小さな地図'}>
<KyushuMinimap goIds={pickGoIds} />
</div>
{pickGoPlaces.length > 0 && (
<ul className="boku-pick-result">
{pickGoPlaces.map((pl, i) => <li key={pl.id}><span><span className="boku-result-num" aria-hidden="true">{i + 1}</span>{pl.name}</span><span className="boku-caption">{pl.prefecture}・{pl.city}</span></li>)}
</ul>
)}
<div className="boku-result-actions mt-4 flex gap-2">
{pickGoPlaces.length > 0 && (
<button onClick={(e) => { e.stopPropagation(); shareTogether(pickGoIds, pickGoIds); }} className="boku-pick-pass inline-flex min-h-[50px] flex-1 items-center justify-center text-sm font-extrabold">友達と選ぶ</button>
)}
{pickGoPlaces.length > 0 && (
<button onClick={(e) => { e.stopPropagation(); setStarted(true); setSavedOnly(true); setSavedMapOnly(true); play('drop'); buzz(10); }} className="boku-pick-go inline-flex min-h-[50px] flex-[1.35] items-center justify-center text-sm font-extrabold">MY LISTを見る →</button>
)}
<button onClick={(e) => { e.stopPropagation(); start(e); }} className="boku-pick-pass inline-flex min-h-[50px] flex-1 items-center justify-center text-sm font-extrabold">BOKU MAPを見る</button>
</div>
</div>
)}
</div>
</div>
);
})()}
<header className="boku-masthead flex items-center gap-2 px-3 py-1 sm:px-5 sm:py-2.5">
<button
onClick={(e) => {
play('drop'); buzz(10);
setSelectedId(null); setShowSettings(false); setStarted(true);
if (panel === 'shops') weightedScrollTo(paneRefs.current.shops, { top: 0 });
else goPanel('shops');
e.currentTarget.classList.remove('boku-wave');
void e.currentTarget.offsetWidth;
e.currentTarget.classList.add('boku-wave');
}}
className="boku-wave flex shrink-0 items-center gap-2 whitespace-nowrap text-base font-extrabold tracking-tight sm:text-lg"
aria-label="BOKU MAPの店リスト先頭へ戻る"
>
<span className="boku-wordmark whitespace-nowrap" aria-hidden="true">{'BOKU MAP'.split('').map((ch, i) => (
<span key={i} className="boku-letter">{ch === ' ' ? '\u00A0' : ch}</span>
))}</span>
</button>
<div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1">
<span className="boku-settings-wrap">
<button
onClick={() => { play('chip'); buzz(8); setShowSettings((v) => !v); }}
aria-label="設定を開く（夜の地図・音・称号・記録）"
aria-expanded={showSettings}
aria-haspopup="true"
className="inline-flex items-center rounded-full border border-white/40 p-2"
>
<SlidersHorizontal size={14} />
</button>
{showSettings && (
<>
<button type="button" aria-label="設定を閉じる" onClick={() => setShowSettings(false)} className="boku-settings-backdrop" />
<span className="boku-settings-pop" role="menu" aria-label="設定">
<button type="button" role="menuitemcheckbox" aria-checked={night} onClick={toggleNight} className="boku-settings-row">
<span className="inline-flex items-center gap-2">{night ? <Sun size={15} /> : <Moon size={15} />} 夜の地図</span>
<span className={`boku-settings-state ${night ? 'is-on' : ''}`}>{night ? 'ON' : 'OFF'}</span>
</button>
<button type="button" role="menuitemcheckbox" aria-checked={soundOn} onClick={() => { setSoundOn((v) => !v); if (!soundOn) setTimeout(() => sounds.tap(), 30); }} className="boku-settings-row">
<span className="inline-flex items-center gap-2">{soundOn ? <Volume2 size={15} /> : <VolumeX size={15} />} 音</span>
<span className={`boku-settings-state ${soundOn ? 'is-on' : ''}`}>{soundOn ? 'ON' : 'OFF'}</span>
</button>
<button type="button" role="menuitem" onClick={() => { setShowSettings(false); play('pop'); buzz(10); setShowBadges(true); }} className="boku-settings-row">
<span className="inline-flex items-center gap-2"><Award size={15} /> 称号</span>
<span className="boku-settings-state">{unlockedBadges.length}/{BADGE_DEFS.length}</span>
</button>
<button type="button" role="menuitem" onClick={() => { setShowSettings(false); play('pop'); buzz(8); exportVisitRecords(); }} className="boku-settings-row">
<span className="inline-flex items-center gap-2"><Download size={15} /> 記録を書き出す</span>
<span className="boku-settings-state">JSON</span>
</button>
<button type="button" role="menuitem" onClick={() => { play('pop'); buzz(8); importRecordsRef.current?.click(); }} className="boku-settings-row">
<span className="inline-flex items-center gap-2"><Upload size={15} /> 記録を読み込む</span>
<span className="boku-settings-state">JSON</span>
</button>
<input ref={importRecordsRef} type="file" accept="application/json,.json" className="boku-visually-hidden" aria-label="会えた記録のファイルを選ぶ" onChange={(e) => { importVisitRecords(e.target.files?.[0]); e.target.value = ''; setShowSettings(false); }} />
</span>
</>
)}
</span>
</div>
</header>

<div className={`boku-controls shrink-0 px-3 transition-all duration-300 ease-out sm:px-5 pt-1 pb-1`}>
{/* 上部は2行だけ: 検索/TODAY'S PICKS/MOOD と 県/SAVED */}
{/* 1行目: 検索はアイコン化。主役はTODAY'S PICKS */}
<div className="flex gap-2">
{(searchOpen || query) ? (
<label className="boku-search flex min-w-0 flex-1 items-center gap-2 rounded-full border border-neutral-300 bg-white px-4 py-1.5">
<Search size={16} className="shrink-0 text-neutral-400" />
<input autoFocus={searchOpen && !query} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="店名・朝・夜・うつわ・気分で探す" aria-label="店名・朝・夜・うつわ・気分で探す" enterKeyHint="search" onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { setQuery(''); setSearchOpen(false); } }} className="w-full min-w-0 bg-transparent outline-none" />
<button onClick={() => { setQuery(''); setSearchOpen(false); }} aria-label="検索を閉じる" className="shrink-0 rounded-full p-1"><X size={16} className="text-neutral-400" /></button>
</label>
) : (
<>
<button
onClick={() => { play('chip'); buzz(8); setSearchOpen(true); }}
aria-label={nearSort ? '店名・朝・夜・うつわ・気分で探す（近い順中）' : '店名・朝・夜・うつわ・気分で探す'}
className={`boku-chip relative inline-flex w-11 shrink-0 items-center justify-center rounded-full border border-neutral-300 bg-white text-neutral-600${nearSort ? ' is-near-active' : ''}`}
>
<Search size={17} />
{nearSort && <span className="boku-near-dot" aria-hidden="true" />}
</button>
<button onClick={() => { play('drop'); buzz(10); setNow(new Date()); setPickStep(0); setPickGoIds([]); setPickDrag({ x: 0, dragging: false, exiting: false }); setSelectedId(null); setShowSettings(false); setStarted(false); }} aria-label="TODAY'S PICKS、今日の3軒を選ぶ" className={`boku-shuffle boku-picks-btn boku-chip-active${isFirstVisit ? ' is-first-visit' : ''}  inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#0a0a0a] px-3 text-sm font-extrabold text-white transition-all duration-300 py-1.5`}>
<Sparkles size={15} strokeWidth={1.75} aria-hidden="true" /> <span className="boku-en boku-en-onink">TODAY'S PICKS</span>今日の3軒
</button>
</>
)}
</div>
{(searchOpen || query) && (<>
<div ref={searchWordsRef} className="boku-search-words boku-scroll-fade mt-2 flex gap-1.5 overflow-x-auto" aria-label="気分ワードで探す">
{['朝', '夜', 'うつわ', 'おしゃれ', 'のんびり', '雨の日', '海', '山', '森', '坂', '湯', '街'].map((w) => (
<button key={w} onClick={() => { play('chip'); buzz(8); setQuery(query === w ? '' : w); }} aria-pressed={query === w} data-scroll-active={query === w} className={chip(query === w)}>{w}</button>
))}
<span aria-hidden="true" className="mx-0.5 h-5 w-px shrink-0 self-center bg-neutral-300" />
{CATEGORIES.filter((cat) => cat !== 'すべて').map((cat) => (
<button key={cat} onClick={() => { play('chip'); buzz(8); setCategory(category === cat ? 'すべて' : cat); }} aria-pressed={category === cat} data-scroll-active={category === cat} className={chip(category === cat)}>{cat}</button>
))}
</div>
<div className="boku-filter-tools">
<div className="boku-filter-near-row">
<button onClick={locate} aria-pressed={nearSort} disabled={locating} title={nearSort ? '通常順に戻す' : '現在地から近い順に並べる'} className={`${chip(nearSort)} boku-near-sort`} aria-label={nearSort ? '近い順を解除して通常順に戻す' : '現在地から近い順に並べる'}>
<LocateFixed size={13} strokeWidth={1.75} className={locating ? 'animate-pulse' : ''} /> {locating ? '取得中…' : nearSort ? '近い順 ✓' : '近い順'}
</button>
<button type="button" onClick={() => { play('drop'); buzz(10); setShowMoods(true); }} aria-label="気分で3軒巡るコースを作る" className="boku-filter-mood">気分で3軒巡る →</button>
</div>
{!course && (
<div className="boku-budget" role="group" aria-label="残り時間で店を探す">
<span>あと</span>
{[[30,'30分'],[120,'2時間'],[360,'半日']].map(([minutes,label]) => (
<button key={minutes} type="button" aria-pressed={timeBudget === minutes} onClick={() => { play('chip'); buzz(8); const next = timeBudget === minutes ? null : minutes; setTimeBudget(next); if (next && !myPos && !nearSort) locate(); }}>{label}</button>
))}
<small>{timeBudget ? `${myPos ? '現在地' : '地図の中心'}からの移動＋滞在の概算` : 'で、行ける店だけ'}</small>
</div>
)}
{started && !course && !longHintSeen && places.length > 0 && (
<p className="boku-longpress-hint">
<span>カードを2回タップすると、店主の声が大きくなる</span>
<button type="button" onClick={dismissLongHint} aria-label="ダブルタップのヒントを閉じる"><X size={13} /></button>
</p>
)}
</div>
</>)}
{/* 2行目: MY LISTは固定、県だけが横に流れる。近い順は検索側。 */}
<div className={`boku-filter-bar flex items-center transition-all duration-300 ${controlsCompact ? 'mt-0 max-h-0 opacity-0 pointer-events-none' : 'mt-1 max-h-9 opacity-100'}`} aria-hidden={controlsCompact}>
<button onClick={() => {
play('chip'); buzz(8);
const next = !(savedOnly || savedMapOnly);
setSavedOnly(next); setSavedMapOnly(next); setSelectedId(null);
if (!next || saved.length) fitPlaces(mapRef.current, next ? PLACES.filter((pl) => saved.includes(pl.id)) : PLACES, { duration: 850, maxZoom: next ? 9.2 : 7.4 });
}} aria-pressed={savedOnly || savedMapOnly} className={`${chip(savedOnly || savedMapOnly)} boku-saved-shortcut boku-filter-fixed`} aria-label="保存した店だけをリストと地図に表示" title="保存した店だけをリストと地図に表示">
<Bookmark size={13} strokeWidth={1.75} className="mr-1 inline" />MY LIST{saved.length ? ` ${saved.length}` : ''}
</button>
<span aria-hidden="true" className="boku-filter-divider" />
<div ref={chipRowRef} className="boku-chip-row boku-scroll-fade flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
{PREFECTURES.map((pref) => (
<button
key={pref}
data-scroll-active={prefecture === pref}
aria-pressed={prefecture === pref}
onClick={() => {
play('chip'); buzz(8);
setPrefecture(pref);
setSelectedId(null);
fitPlaces(mapRef.current, pref === 'すべて' ? PLACES : PLACES.filter((p) => p.prefecture === pref), { duration: 850, maxZoom: pref === 'すべて' ? 7.4 : 9.2 });
}}
className={chip(prefecture === pref)}
>
{pref}
</button>
))}
{category !== 'すべて' && (
<button data-scroll-active="true" onClick={() => { play('chip'); buzz(8); setCategory('すべて'); }} aria-label={`カテゴリ「${category}」を解除`} className={`${chip(true)} boku-active-cat`}>{category} ×</button>
)}
</div>
</div>
</div>

{(prefecture !== 'すべて' || category !== 'すべて' || query || nearSort || timeBudget) && !course && (
<div className="boku-condition-line" role="status">
<span>{[prefecture !== 'すべて' ? prefecture : null, category !== 'すべて' ? category : null, query ? `「${query}」` : null, nearSort ? '近い順' : null, timeBudget ? `あと${formatMinutes(timeBudget)}` : null].filter(Boolean).join('・')}・{places.length}軒</span>
<button type="button" onClick={() => { play('chip'); buzz(8); setPrefecture('すべて'); setCategory('すべて'); setQuery(''); setSavedOnly(false); setSavedMapOnly(false); setNearSort(false); setTimeBudget(null); }}>条件を外す</button>
</div>
)}
<div className={`boku-map-wrap relative shrink-0 transition-[height] duration-500 ease-[cubic-bezier(.22,1,.36,1)] ${selectedId || focusId ? 'boku-has-focus' : ''} ${mapExpanded ? 'h-[54dvh] sm:h-[58dvh]' : listCompact ? 'h-[28dvh] sm:h-[42dvh]' : 'h-[33dvh] sm:h-[42dvh]'}`}>
<div id="boku-map" className="h-full w-full" />
{!mapReady && !mapFailed && <div className="boku-map-skeleton" role="status" aria-label="地図を読み込んでいます"><span>九州の地図を読み込んでいます</span></div>}
{mapFailed && (
<div className="boku-map-fallback" role="status">
<KyushuMinimap />
<p>{online ? '地図だけ読み込めなかった。下のリストはそのまま使えるよ' : 'オフライン中。地図は出ないけど、下のリストはそのまま使えるよ'}</p>
<button type="button" onClick={() => { setMapFailed(false); setMapReady(false); Object.values(markersRef.current).forEach((m) => m.remove()); markersRef.current = {}; try { mapRef.current?.remove(); } catch {} mapRef.current = null; setMapRetryKey((v) => v + 1); }}>地図を再読み込み</button>
</div>
)}
{!online && !mapFailed && <p className="boku-offline-note" role="status">オフライン中・下のリストは使えるよ</p>}
<div className={`boku-map-air ${night ? 'is-night' : timeSlot(now.getHours()) === 'morning' ? 'is-morning' : 'is-day'} ${weather && ['rain', 'snow', 'thunder', 'fog'].includes(weather.kind) ? 'is-rain' : ''}`} aria-hidden="true" />
{seasonOn && <div className={`boku-season-tint boku-tint-${season}`} aria-hidden="true" />}
{!mapFailed && (
<div className="boku-time-rail" aria-label="時刻を運んで開いている店を見る">
<span>6時</span>
<input type="range" min="6" max="24" step="1" value={mapHour} aria-label={`九州の時刻 ${mapHour}時`} onChange={(e) => { setMapHour(Number(e.target.value)); setTimePreview(true); }} />
<button type="button" onClick={() => { setTimePreview(false); setMapHour(Math.min(24, Math.max(6, new Date().getHours()))); play('chip'); buzz(8); }} aria-pressed={!timePreview}>
{timePreview ? `${mapHour}時・${PLACES.filter((pl) => isOpenAt(pl, previewDate)).length}軒開いてる` : `いま・${PLACES.filter((pl) => isOpenAt(pl, now)).length}軒開いてる`}
</button>
<span>24時</span>
</div>
)}
{!mapFailed && <button type="button" onClick={() => { play('pop'); buzz(10); setMapExpanded((v) => !v); }} aria-pressed={mapExpanded} aria-label={mapExpanded ? '地図を小さくしてリストに戻す' : '地図を大きくする'} className="boku-map-toggle-float"><MapIcon size={14} strokeWidth={1.75} aria-hidden="true" />{mapExpanded ? 'リストに戻す' : '地図を大きく'}</button>}
{selected && (
<div
key={selected.id}
ref={sheetRef}
className="boku-sheet fixed inset-x-0 bottom-0 z-[950] sm:right-5 sm:bottom-5 sm:left-auto sm:w-96"
role="dialog"
aria-label={`${selected.name}の詳細`}
>
<div ref={sheetInnerRef} className={`boku-sheet-inner overflow-y-auto rounded-t-3xl bg-white px-4 pt-1.5 shadow-[0_-8px_36px_rgba(10,10,10,0.28)] ring-1 ring-neutral-200 transition-[max-height] duration-300 ease-out sm:rounded-3xl ${sheetExpanded ? 'max-h-[64dvh]' : 'max-h-[392px]'}`} style={{ paddingBottom: 'max(0.9rem, env(safe-area-inset-bottom))' }}>
<button
type="button"
aria-label={sheetExpanded ? '詳細をたたむ' : '詳細を広げる'}
aria-expanded={sheetExpanded}
onClick={(e) => { if (e.detail === 0) setSheetExpanded((v) => !v); }}
onPointerDown={(e) => { sheetDragRef.current = { id: e.pointerId, y: e.clientY, lastY: e.clientY, lastT: performance.now(), velocity: 0 }; e.currentTarget.setPointerCapture?.(e.pointerId); const el = sheetInnerRef.current; if (el) { el.style.transition = 'none'; el.style.transform = 'translate3d(0,0,0)'; } }}
onPointerMove={(e) => { const d = sheetDragRef.current; if (!d || d.id !== e.pointerId) return; const dy = e.clientY - d.y; const now = performance.now(); const dt = Math.max(1, now - d.lastT); d.velocity = d.velocity * 0.65 + ((e.clientY - d.lastY) / dt) * 0.35; d.lastY = e.clientY; d.lastT = now; const el = sheetInnerRef.current; if (!el) return; const resisted = dy < 0 ? dy * (sheetExpanded ? 0.18 : 0.42) : dy; el.style.transform = `translate3d(0,${resisted}px,0)`; }}
onPointerCancel={() => { sheetDragRef.current = null; const el = sheetInnerRef.current; if (el) { el.style.transition = ''; el.style.transform = ''; } }}
onPointerUp={(e) => {
const d = sheetDragRef.current;
sheetDragRef.current = null;
const el = sheetInnerRef.current;
if (el) { el.style.transition = ''; el.style.transform = ''; }
if (!d || d.id !== e.pointerId) return;
const dy = e.clientY - d.y;
const flickDown = dy > 18 && d.velocity > 0.45;
const flickUp = dy < -18 && d.velocity < -0.45;
if (dy < -28 || flickUp) { play('pop'); buzz(8); setSheetExpanded(true); }
else if ((dy > 64 || flickDown) && !sheetExpanded) { play('close'); buzz(8); setSelectedId(null); }
else if (dy > 28 || flickDown) { play('pop'); buzz(8); setSheetExpanded(false); }
else if (Math.abs(dy) < 8) { play('pop'); buzz(8); setSheetExpanded((v) => !v); }
}}
className="boku-sheet-handle flex w-full touch-none flex-col items-center gap-1"
>
<span className="h-1.5 w-11 rounded-full bg-neutral-300" />

</button>
<div className="relative">
<button
onClick={() => { play('close'); setSelectedId(null); }}
className="absolute -top-1 right-0 flex h-9 w-9 items-center justify-center rounded-full bg-[#0a0a0a] text-white shadow-md"
aria-label="詳細を閉じる"
>
<X size={18} strokeWidth={2.75} />
</button>
<span className="boku-caption inline-block max-w-[calc(100%-7rem)] truncate">
No.{String(PLACES.findIndex((pl) => pl.id === selected.id) + 1).padStart(2, '0')} — {selected.prefecture}・{selected.city} / {selected.category}{TERRAINS[selected.id] ? `・${TERRAINS[selected.id]}` : ''}
</span>
{peopleLink?.to === selected.id && (() => { const from = PLACES.find((pl) => pl.id === peopleLink.from); return from ? <p className="boku-people-context">{from.person}から辿った人</p> : null; })()}
<div className="mt-2 flex items-center gap-3" style={catVars(selected.category)}>
<button type="button" onClick={() => { play('pop'); buzz(10); setPersonCardId(selected.id); }} aria-label={`${selected.person}の人物カードを見る`} className="boku-owner-voice-btn shrink-0">
<span aria-hidden="true" className="boku-photo-frame boku-owner-frame boku-owner-frame-sm">
<OwnerAvatar place={selected} photo={ownerPhotos[selected.id]} />
<span className="boku-owner-cat" dangerouslySetInnerHTML={{ __html: CATEGORY_ICONS[selected.category] || FALLBACK_ICON }} />
</span>
</button>
<div className="min-w-0">
{selected.person && (
<p className="text-[11px] font-extrabold tracking-wide text-neutral-500">{selected.person}</p>
)}
{selected.quote && (<p className={`mt-0.5 text-[16px] leading-snug font-extrabold tracking-tight ${sheetExpanded ? '' : 'line-clamp-2'}`}>「{selected.quote}」</p>)}
</div>
</div>
{(() => { const nextPerson = PLACES.find((pl) => pl.id === selected.recommends); return nextPerson ? (
<button type="button" className="boku-people-link boku-people-link-compact" onClick={() => tracePerson(selected, nextPerson)} aria-label={`${selected.person}が推す${nextPerson.person}へ辿る`}>
<span aria-hidden="true" className="boku-photo-frame boku-owner-frame" style={catVars(nextPerson.category)}><OwnerAvatar place={nextPerson} photo={ownerPhotos[nextPerson.id]} /></span>
<span><small>{selected.person}が推す人</small><strong>{nextPerson.person}</strong><em>「{selected.recommendNote}」</em></span>
<span aria-hidden="true">→</span>
</button>) : null; })()}
<h2 className="mt-2 pr-10 text-[15px] leading-tight font-extrabold tracking-tight text-neutral-700">{selected.name}</h2>
{(() => { const st = openStatus(selected, now); const dist = myPos ? distanceKm(myPos, selected) : null; const nextOpen = st && !st.open ? nextOpenLabel(selected, now) : ''; return (
<p className="boku-sheet-meta boku-sheet-judge mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] font-bold text-neutral-500">
{st && <span className={st.open ? 'boku-open-now' : ''}>{st.label}{nextOpen && !st.label.includes('から') ? `・次は${nextOpen}` : ''}</span>}
{dist != null && <span>現在地から約{formatMinutes(travelMinutes(dist))}（移動の概算）</span>}
<span className="inline-flex items-center gap-1"><MapPin size={12} className="shrink-0" aria-hidden="true" />{selected.address}</span>
</p>); })()}
<div className="boku-sheet-primary mt-2.5 flex gap-2">
<button
onClick={(e) => toggleSave(selected.id, e)}
aria-pressed={saved.includes(selected.id)}
className={`boku-action-btn boku-save-primary inline-flex min-h-[44px] flex-[1.35] items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-extrabold whitespace-nowrap ${actionPulse?.id === selected.id && actionPulse.type === 'saved' ? 'is-action-pulse ' : ''}${saved.includes(selected.id) ? 'is-saved' : ''}`}
>
<Bookmark size={15} strokeWidth={1.75} className={saved.includes(selected.id) ? 'fill-current' : ''} /> <span className="boku-en">{saved.includes(selected.id) ? 'SAVED' : 'SAVE'}</span>{saved.includes(selected.id) ? `保存済み・${saved.length}軒` : '保存する'}
</button>
<button type="button" onClick={() => { play('drop'); buzz(10); setGoPlaceId(selected.id); }} aria-label={`${selected.name}へ行く方法を選ぶ`} className="boku-sheet-go inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full border border-neutral-900 px-3.5 py-2 text-[13px] font-extrabold whitespace-nowrap">
<Navigation size={15} strokeWidth={1.75} /> <span className="boku-en">GO</span>行く
</button>
</div>
<div className="boku-sheet-quiet mt-1 flex items-center justify-between gap-1">
<button
onClick={(e) => toggleVisited(selected, e)}
aria-pressed={visited.includes(selected.id)}
className={`boku-action-btn inline-flex items-center gap-1 px-1 py-2 text-[11px] font-extrabold whitespace-nowrap ${actionPulse?.id === selected.id && actionPulse.type === 'visited' ? 'is-action-pulse ' : ''}${visited.includes(selected.id) ? 'boku-visited-on' : ''}`}
>
<Stamp size={13} strokeWidth={1.75} /> {visited.includes(selected.id) ? 'VISITED 訪れた' : '訪れたら押す'}
</button>
<a href={selected.instagram ? `https://www.instagram.com/${selected.instagram}/` : BOKU_INSTAGRAM_URL} target="_blank" rel="noreferrer" aria-label="Instagramで見る（@boku_magazine）" className="inline-flex items-center gap-1 px-1 py-2 text-[11px] font-extrabold whitespace-nowrap">
<Instagram size={13} strokeWidth={1.75} /> Instagram
</a>
<a href={BOKU_THREADS_URL} target="_blank" rel="noreferrer" aria-label="Threadsで話す（@boku_magazine）" className="inline-flex items-center gap-1 px-1 py-2 text-[11px] font-extrabold whitespace-nowrap">
<AtSign size={13} /> Threads
</a>
</div>
{sheetExpanded && (
<>
<p className="mt-2.5 text-sm leading-relaxed text-neutral-600">{selected.note}</p>
<div className="boku-owner-day" aria-label={`${selected.person}の1日`}>
<p><span className="boku-caption">OWNER'S DAY</span><strong>{selected.person}の1日</strong></p>
<ol>{(selected.day || []).map((item) => <li key={`${item.time}-${item.text}`}><time>{item.time}</time><span>{item.text}</span></li>)}</ol>
<p className="boku-owner-voice-text">「{selected.voice}」</p>
{selected.voiceUrl ? <audio controls preload="none" src={selected.voiceUrl} aria-label={`${selected.person}の声`} /> : <small>本人の声は、実店掲載時に許可を得て置く</small>}
</div>
{visited.includes(selected.id) && (
<div className="boku-visit-record">
<label htmlFor="boku-visit-note">会えた記録 <span>{visitRecords[selected.id]?.date || new Date().toISOString().slice(0, 10)}</span></label>
<div>
<input id="boku-visit-note" value={visitNoteDraft} maxLength={160} onChange={(e) => setVisitNoteDraft(e.target.value)} placeholder="一言だけ残す" />
<button type="button" onClick={() => { setVisitRecords((prev) => ({ ...prev, [selected.id]: { date: prev[selected.id]?.date || new Date().toISOString().slice(0, 10), note: visitNoteDraft.trim() } })); play('save'); buzz(9); celebrate('会えた記録を残した'); }}>残す</button>
</div>
</div>
)}
<dl className="boku-sheet-facts">
<div><dt>掲載状態</dt><dd>{placeStatusLabel(selected)}{selected.closedAt ? `（${selected.closedAt}）` : ''}</dd></div>
<div><dt>掲載許可</dt><dd>{selected.permission || '未確認'}</dd></div>
<div><dt>推す人の許可</dt><dd>{selected.recommendPermission || '未確認'}</dd></div>
<div><dt>店主写真</dt><dd>{selected.photoCredit || 'イメージ写真（BETA版）'}／{selected.photoScope || '使用範囲未確認'}</dd></div>
<div><dt>アクセス</dt><dd>{selected.access || `${selected.city}内（BETA版・詳細は公式で確認）`}</dd></div>
<div><dt>駐車場</dt><dd>{selected.parking || '公式で確認'}</dd></div>
<div><dt>Instagram</dt><dd>{selected.instagram ? `@${selected.instagram}` : 'BETA版のため未設定'}</dd></div>
<div><dt>取材記事</dt><dd>{selected.articleUrl ? <a href={selected.articleUrl} target="_blank" rel="noreferrer">記事を見る</a> : 'BETA版のため未設定'}</dd></div>
<div><dt>臨時休業</dt><dd>{selected.temporaryClosure || 'なし'}</dd></div>
<div><dt>最終確認</dt><dd>{selected.verifiedAt || '未確認'}{selected.verifiedAt && (Date.now() - new Date(`${selected.verifiedAt}T00:00:00+09:00`).getTime()) > 180 * 86400000 ? '（古い情報のため公式で確認）' : ''}</dd></div>
<div><dt>掲載情報</dt><dd>{selected.status === 'beta-fictional' ? 'BETA版のため架空の店です。実在の店・人物とは関係ありません' : '公式情報で最終確認してください'}</dd></div>
</dl>
</>
)}
</div>
</div>
</div>
)}
</div>

<section className="boku-list relative z-10 -mt-8 flex min-h-0 flex-1 flex-col overflow-hidden rounded-t-3xl bg-neutral-100 shadow-[0_-10px_28px_rgba(10,10,10,0.18)] sm:mt-0 sm:rounded-none sm:shadow-none">
<div className="boku-list-head sticky top-0 z-10 -mx-3 flex items-center gap-2 bg-neutral-100 px-3 py-1 sm:-mx-5 sm:px-5">
<nav aria-label="SHOPSとThreadsとInstagramとnoteの切り替え" className="boku-panel-tabs shrink-0">
<button type="button" aria-pressed={panel === 'shops'} onClick={() => { play('pop'); buzz(8); if (panel === 'shops') weightedScrollTo(paneRefs.current.shops, { top: 0 }); else goPanel('shops'); }} aria-label="お店リスト">SHOPS</button>
<span aria-hidden="true" className="boku-panel-sep">|</span>
<button type="button" aria-pressed={panel === 'threads'} onClick={() => { play('pop'); buzz(8); if (panel === 'threads') weightedScrollTo(paneRefs.current.threads, { top: 0 }); else goPanel('threads'); }}>{'Threads'}{socialDot('threads', THREADS_UPDATED) && <span className="boku-social-dot" aria-label="新着あり" />}</button>
<span aria-hidden="true" className="boku-panel-sep">|</span>
<button type="button" aria-pressed={panel === 'instagram'} onClick={() => { play('pop'); buzz(8); if (panel === 'instagram') weightedScrollTo(paneRefs.current.instagram, { top: 0 }); else goPanel('instagram'); }}>{'Instagram'}{socialDot('instagram', INSTAGRAM_UPDATED) && <span className="boku-social-dot" aria-label="新着あり" />}</button>
<span aria-hidden="true" className="boku-panel-sep">|</span>
<button type="button" aria-pressed={panel === 'note'} onClick={() => { play('pop'); buzz(8); if (panel === 'note') weightedScrollTo(paneRefs.current.note, { top: 0 }); else goPanel('note'); }}>{'note'}{socialDot('note', NOTE_UPDATED) && <span className="boku-social-dot" aria-label="新着あり" />}</button>
</nav>
<span className="hidden shrink-0 text-xs font-bold whitespace-nowrap text-neutral-400 min-[420px]:inline">{panel === 'shops' ? `${places.length} SHOPS${nearSort ? ' · NEAR' : ''}` : panel === 'note' ? 'BOKU' : '@boku_magazine'}</span>

</div>
<div ref={pagerRef} className="boku-pager boku-pager-peek" data-panel={panel} onScroll={(e) => { const el = e.currentTarget; const panes = [...el.children]; if (!panes.length) return; let idx = 0; let best = Infinity; panes.forEach((pane, i) => { const d = Math.abs(pane.offsetLeft - el.scrollLeft); if (d < best) { best = d; idx = i; } }); const next = PANEL_KEYS[idx] || 'shops'; setPanel((v) => (v === next ? v : next)); }}>
<div ref={(el) => { listRef.current = el; paneRefs.current.shops = el; }} onScroll={(e) => { const y = e.currentTarget.scrollTop; setListCompact((v) => (y > 28 ? true : y < 6 ? false : v)); notePaneScroll(y); persistUiState(); }} className={`boku-pane boku-pane-shops ${selected ? 'pb-[408px] sm:pb-28' : 'boku-pane-safe-end'}`}>
{locateMsg && (
<p role="status" className="mb-2 rounded-full bg-neutral-200 px-3.5 py-1.5 text-center text-xs font-bold text-neutral-600">
{locateMsg}
</p>
)}
{isFirstVisit && renderWeeklyFeature()}
{togetherOpen && togetherIds.length > 0 && (() => {
const togetherPlaces = togetherIds.map((id) => PLACES.find((pl) => pl.id === id)).filter(Boolean);
const overlapIds = togetherHostIds.length ? togetherPicked.filter((id) => togetherHostIds.includes(id)) : togetherPicked;
const overlapPlaces = overlapIds.map((id) => PLACES.find((pl) => pl.id === id)).filter(Boolean);
return (
<div className="boku-together" role="region" aria-label="友達と一緒に選ぶ">
<div className="boku-together-head">
<span><span className="boku-caption">TOGETHER</span><strong>友達が選んだ{togetherPlaces.length}軒。どれに行きたい？</strong></span>
<button type="button" aria-label="一緒に選ぶ画面を閉じる" onClick={() => setTogetherOpen(false)}><X size={16} /></button>
</div>
<div className="boku-together-list">
{togetherPlaces.map((pl) => {
const picked = togetherPicked.includes(pl.id);
return (
<button key={pl.id} type="button" aria-pressed={picked} onClick={() => { play(picked ? 'pop' : 'save'); buzz(9); setTogetherPicked((prev) => picked ? prev.filter((id) => id !== pl.id) : [...prev, pl.id]); }} className={picked ? 'is-picked' : ''}>
<span aria-hidden="true" className="boku-photo-frame boku-owner-frame" style={catVars(pl.category)}><OwnerAvatar place={pl} photo={ownerPhotos[pl.id]} /></span>
<span><strong>{pl.name}</strong><small>{pl.prefecture}・{pl.city}｜{pl.person}</small></span>
<span>{picked ? 'GO' : '選ぶ'}</span>
</button>
);
})}
</div>
<p className="boku-together-result" role="status">{overlapPlaces.length ? `重なったのは ${overlapPlaces.map((pl) => pl.name).join('、')}` : togetherPicked.length ? 'まだ重なっていない。もう一軒選んでみて' : '行きたい店をタップしてね'}</p>
{overlapPlaces.length > 0 && (
<div className="boku-promise" aria-label="約束する日時候補">
<p><strong>いつ行く？</strong><span>直近の週末から選んでね。空き状況の確認ではないよ</span></p>
<div className="boku-promise-slots" role="group" aria-label="日時候補">
{candidateSlots.map((slot) => <button key={slot.id} type="button" aria-pressed={togetherSlot === slot.id} onClick={() => { play('chip'); buzz(8); setTogetherSlot(togetherSlot === slot.id ? '' : slot.id); }}>{slot.label}</button>)}
</div>
<button type="button" className="boku-promise-hero" onClick={() => sharePromiseImage(overlapPlaces, candidateSlots.find((x) => x.id === togetherSlot)?.label || '')}>約束を画像でシェア →</button>
<div className="boku-quiet-actions">
<button type="button" disabled={!togetherSlot} onClick={() => { const slot = candidateSlots.find((x) => x.id === togetherSlot); if (slot) addToCalendar(overlapPlaces[0], slot.date, overlapPlaces); }}>カレンダーに追加</button>
</div>
</div>
)}
<div className="boku-quiet-actions" aria-label="その他の操作">
<button type="button" disabled={!togetherPicked.length} onClick={() => shareTogether(togetherIds, togetherHostIds, togetherPicked)}>結果をシェア</button>
<button type="button" disabled={!overlapPlaces.length} onClick={() => { setSaved((prev) => [...new Set([...prev, ...overlapIds])]); setSavedOnly(true); setSavedMapOnly(true); celebrate(`重なった${overlapPlaces.length}軒をMY LISTへ入れた`); }}>MY LISTへ入れる</button>
<button type="button" disabled={!overlapPlaces.length} onClick={() => { fitPlaces(mapRef.current, overlapPlaces, { duration: 850, maxZoom: 9.2 }); if (overlapPlaces[0]) focusPlace(overlapPlaces[0]); }}>BOKU MAPを見る</button>
</div>
</div>
);
})()}
{(savedOnly || savedMapOnly) && (() => {
const savedPlaces = PLACES.filter((pl) => saved.includes(pl.id));
const savedPrefs = new Set(savedPlaces.map((pl) => pl.prefecture)).size;
const visitedPrefs = new Set(PLACES.filter((pl) => visited.includes(pl.id)).map((pl) => pl.prefecture));
const itinerary = itineraryMode ? buildItinerary(savedPlaces, itineraryMode) : null;
return (
<div className="boku-collection boku-collection-paper mb-2 p-3.5">
<div className="flex items-center gap-3">
<span className="boku-face-stack flex shrink-0" aria-hidden="true">
{savedPlaces.slice(0, 4).map((pl) => (
<span key={pl.id} className="boku-photo-frame boku-owner-frame boku-face-stack-item" style={catVars(pl.category)}>
<OwnerAvatar place={pl} photo={ownerPhotos[pl.id]} />
</span>
))}
</span>
<span className="min-w-0 flex-1">
{savedPlaces.length > 0 ? <span className="block text-[15px] leading-snug font-extrabold tracking-tight">{savedPrefs}県の{savedPlaces.length}人に会いに行く</span> : <span className="block text-[15px] font-extrabold tracking-tight">気になる店を保存すると、ここに集まる</span>}
</span>
{savedPlaces.length > 0 && <button onClick={shareSavedImage} className="boku-collection-share inline-flex shrink-0 items-center gap-1 px-2 py-2 text-[11px] font-extrabold whitespace-nowrap"><ImageDown size={13} strokeWidth={1.75} /> 画像でシェア</button>}
</div>
{savedPlaces.length === 0 && (
<button onClick={() => { play('drop'); buzz(10); setSavedOnly(false); setSavedMapOnly(false); setPickStep(0); setPickGoIds([]); setStarted(false); }} className="boku-collection-go mt-2.5 flex w-full items-center justify-between pt-2.5 text-left text-[13px] font-extrabold">
<span>まず1軒、GOしてみて</span><span aria-hidden="true">→</span>
</button>
)}
<div className="boku-pref-progress mt-2.5 flex items-center gap-1" aria-label={`訪れた県 ${visitedPrefs.size}/7${visitedPrefs.size >= 7 ? '、九州一周' : `、あと${7 - visitedPrefs.size}県`}`}>
{PREFECTURES.filter((pf) => pf !== 'すべて').map((pf) => (
<button key={pf} onClick={() => { if (visitedPrefs.has(pf)) return; play('pop'); buzz(8); setSavedOnly(false); setSavedMapOnly(false); setPrefecture(pf); }} aria-label={visitedPrefs.has(pf) ? `${pf}は訪れた` : `次は${pf}の店を見る`} title={pf} className={`boku-pref-seg ${visitedPrefs.has(pf) ? 'is-visited' : ''}`} />
))}
<span className="shrink-0 pl-1.5 text-[10.5px] font-extrabold text-neutral-500">訪れた県 {visitedPrefs.size}/7{visitedPrefs.size >= 7 ? '・九州一周' : `・あと${7 - visitedPrefs.size}県`}</span>
</div>
{(() => {
const loopPlaces = PLACES.filter((pl) => saved.includes(pl.id) || visited.includes(pl.id));
const cx = loopPlaces.reduce((a, pl) => a + pl.lng, 0) / Math.max(loopPlaces.length, 1);
const cy = loopPlaces.reduce((a, pl) => a + pl.lat, 0) / Math.max(loopPlaces.length, 1);
const loopIds = [...loopPlaces].sort((a, b) => Math.atan2(b.lat - cy, b.lng - cx) - Math.atan2(a.lat - cy, a.lng - cx)).map((pl) => pl.id);
if (loopIds.length >= 3) loopIds.push(loopIds[0]); // 一周ラインとして閉じる
return (
<div className="boku-my-kyushu" role="img" aria-label={`九州7県のうち${visitedPrefs.size}県を訪れた。保存・訪問した店を線で結んだ小さな地図`}>
<KyushuMinimap visitedPrefs={visitedPrefs} lineIds={loopIds} />
{loopPlaces.length >= 2 && <p className="boku-my-kyushu-cap"><span>保存・訪問を結ぶ線</span></p>}
</div>
);
})()}
{savedPlaces.length >= 2 && (
<div className="boku-plan-row" role="group" aria-label="MY LISTの見方">
<button type="button" aria-pressed={!itineraryMode && planMode !== 'open'} className={!itineraryMode && planMode !== 'open' ? 'is-active' : ''} onClick={() => { play('chip'); buzz(8); setItineraryMode(null); setPlanMode('all'); }}>全部</button>
<button type="button" aria-pressed={!itineraryMode && planMode === 'open'} className={!itineraryMode && planMode === 'open' ? 'is-active' : ''} onClick={() => { play('chip'); buzz(8); setItineraryMode(null); setPlanMode('open'); }}>今から行ける</button>
<button type="button" aria-pressed={!!itineraryMode} className={itineraryMode ? 'is-active' : ''} onClick={() => { play('chip'); buzz(8); setItineraryMode(itineraryMode ? null : 'half'); }}>コース</button>
<details className="boku-plan-sort">
<summary>並び替え{planMode === 'closing' ? '・閉店が近い順' : planMode === 'near' ? '・近い順' : ''}</summary>
<div role="group" aria-label="並び替えの詳細">
{[['all','いつもの順'],['closing','閉店が近い順'],['near','近い順']].map(([mode,label]) => (
<button key={mode} type="button" aria-pressed={planMode === mode} className={planMode === mode ? 'is-active' : ''} onClick={() => { play('chip'); buzz(8); setItineraryMode(null); setPlanMode(mode); if (mode === 'near' && !myPos) locate(); }}>{label}</button>
))}
</div>
</details>
</div>
)}
{itinerary && (
<div className="boku-itinerary" aria-label={`${itineraryMode === 'half' ? '半日' : '1日'}コース`}>
<div className="boku-course-toggle" role="group" aria-label="コースの長さ">
{[['half','半日コース'],['full','1日コース']].map(([mode,label]) => <button key={mode} type="button" aria-pressed={itineraryMode === mode} className={itineraryMode === mode ? 'is-active' : ''} onClick={() => { play('chip'); buzz(8); setItineraryMode(mode); }}>{label}</button>)}
</div>
{itinerary.route.length >= 2 ? (<>
<p><strong>{itineraryMode === 'half' ? '半日' : '1日'}で{itinerary.route.length}軒</strong><span>移動 約{formatMinutes(itinerary.travel)}＋滞在 約{formatMinutes(itinerary.stayTotal)}＝約{formatMinutes(itinerary.total)}（概算）</span></p>
<ol>
{itinerary.route.map((pl, i) => { const before = itinerary.legs.slice(0, i + 1).reduce((a, b) => a + b, 0) + i * (itineraryMode === 'half' ? 45 : 60); const arrival = new Date(now.getTime() + before * 60000); const prev = itinerary.route[i - 1]; return (
<Fragment key={pl.id}>
{prev && prev.prefecture !== pl.prefecture && <li className="boku-itinerary-crossing">県境を越える　{prev.prefecture} → {pl.prefecture}</li>}
<li><button type="button" onClick={() => focusPlace(pl)}><span>{i + 1}</span><span><strong>{pl.name}</strong><small>{pl.prefecture}・{pl.city}｜{pl.person}｜{openStatus(pl, now)?.label}</small></span><em>{String(arrival.getHours()).padStart(2, '0')}:{String(arrival.getMinutes()).padStart(2, '0')}頃{itinerary.legs[i] ? `・移動約${formatMinutes(itinerary.legs[i])}` : ''}</em></button></li>
</Fragment>); })}
</ol>
<p className="boku-itinerary-note">{myPos ? '現在地からの移動は直線距離をもとにした概算。' : '現在地がないため、店と店の間の移動だけの概算。'}閉店に間に合わない店は入れていない{itinerary.excluded ? `（保存${savedPlaces.length}軒中${itinerary.excluded}軒は今回入らなかった）` : ''}。</p>
<button type="button" className="boku-itinerary-go" onClick={() => { setCourse({ mood: 'nonbiri', ids: itinerary.route.map((pl) => pl.id) }); setSavedOnly(false); setSavedMapOnly(false); play('drop'); buzz([12,40,12]); celebrate('旅程の順で巡れるようにした'); }}>この順で巡る →</button>
</>) : <p className="boku-itinerary-empty">{savedPlaces.length < 2 ? '保存が2軒以上になると、旅程を作れるよ。' : `${itineraryMode === 'half' ? '半日' : '1日'}で無理なく回れる組み合わせは、今はないみたい。閉店時刻と移動の概算で見ているよ。`}</p>}
</div>
)}
{savedPlaces.length > 0 && (
<div className="boku-collection-actions">
<button type="button" className="boku-collection-hero" onClick={() => shareTogether(savedPlaces.map((pl) => pl.id), savedPlaces.map((pl) => pl.id))}>友達と選ぶリンク →</button>
</div>
)}
{visited.length > 0 && (
<div className="boku-met-album" aria-label="会えた記録">
<p><span className="boku-caption">MET IN KYUSHU</span><strong>会えた記録 {visited.length}人</strong></p>
<ul>
{PLACES.filter((pl) => visited.includes(pl.id)).map((pl) => (
<li key={pl.id}>
<button type="button" onClick={() => focusPlace(pl)}>
<span aria-hidden="true" className="boku-photo-frame boku-owner-frame" style={catVars(pl.category)}><OwnerAvatar place={pl} photo={ownerPhotos[pl.id]} /></span>
<span><strong>{pl.person}</strong><small>{visitRecords[pl.id]?.date || '日付未記録'}・{pl.name}</small>{visitRecords[pl.id]?.note && <em>{visitRecords[pl.id].note}</em>}</span>
</button>
</li>
))}
</ul>
</div>
)}
 {(saved.length >= 2 || showRoute) && (
<div className="mt-2.5">
<button onClick={() => { play('chip'); setShowRoute((v) => !v); }} aria-pressed={showRoute} className="boku-route-toggle inline-flex items-center gap-1.5 px-2 py-1.5 text-[11px] font-bold whitespace-nowrap">
<Route size={13} strokeWidth={1.75} /><span className="boku-en">ROUTE</span>{showRoute ? 'MY LISTのルートを消す' : 'MY LISTのルートを見る'}
</button>
</div>
)}
</div>
);
})()}
{course && (() => {
const mood = MOODS.find((m) => m.id === course.mood);
return (
<div className="boku-course-banner boku-course-paper mb-3 p-4">
<div className="flex items-center gap-2">
<Heart size={16} className="shrink-0" />
<p className="min-w-0 flex-1 truncate text-sm font-extrabold tracking-tight">
<span className="boku-en boku-en-onink mr-2">MOOD COURSE</span>気分コース「{mood?.label}」{course.ids.length}軒
</p>
<button onClick={() => { play('close'); setCourse(null); }} aria-label="コースを終了" className="boku-course-close shrink-0 p-1.5">
<X size={14} />
</button>
</div>
{(() => {
const done = course.ids.filter((id) => visited.includes(id)).length;
const left = course.ids.length - done;
return (
<p className="boku-course-progress mt-1.5 text-[11px] font-extrabold">
{left === 0 ? 'コース制覇！保存・シェア・Threadsで残そう' : `いま${Math.min(done + 1, course.ids.length)}軒目・次は${PLACES.find((pl) => course.ids.includes(pl.id) && !visited.includes(pl.id))?.name || ''}（${done}/${course.ids.length}）`}
</p>
);
})()}
<ol className="boku-course-story mt-3 flex flex-col gap-1.5">
{course.ids.map((id, i) => {
const pl = PLACES.find((x) => x.id === id);
if (!pl) return null;
const phase = ['はじまり', 'まんなか', 'しめくくり'][i] || `${i + 1}軒目`;
const slotLabel = (pl.slots || []).includes('morning') && i === 0 ? '朝' : (pl.slots || []).includes('night') && i === course.ids.length - 1 ? '夜' : i === 0 ? '朝' : i === course.ids.length - 1 ? '夜' : '昼';
const prevPl = i > 0 ? PLACES.find((x) => x.id === course.ids[i - 1]) : null;
const crossing = prevPl && prevPl.prefecture !== pl.prefecture;
return (
<Fragment key={id}>
{crossing && <li className="boku-course-crossing" aria-label={`${prevPl.prefecture}から${pl.prefecture}へ県境を越える`}><span>県境を越える</span><span>{prevPl.prefecture} → {pl.prefecture}</span></li>}
<li>
<button onClick={() => focusPlace(pl)} aria-label={`${i + 1}軒目 ${pl.name}を見る`} className="boku-course-row flex w-full items-center gap-2.5 px-3 py-2 text-left">
<span className="boku-course-index flex h-6 w-6 shrink-0 items-center justify-center text-[11px] font-extrabold">{i + 1}</span>
<span className="min-w-0 flex-1">
<span className="boku-course-name block text-[13px] font-extrabold">{visited.includes(id) ? '✓ ' : course.ids.find((x) => !visited.includes(x)) === id ? '▶ ' : ''}{slotLabel}・{phase}｜{pl.name}</span>
<span className="boku-course-quote block text-[11px] font-bold">{pl.person}「{pl.quote}」</span>
</span>
<span aria-hidden="true" className="boku-course-arrow shrink-0">→</span>
</button>
</li>
</Fragment>
);
})}
</ol>
<div className="mt-3 flex flex-wrap gap-2">
<button onClick={() => makeCourse(course.mood, course.ids)} className="boku-course-quiet inline-flex items-center gap-1.5 px-2 py-2 text-xs font-extrabold">
<RotateCcw size={13} /> もう一度作る
</button>
<button onClick={() => { play('drop'); setShowMoods(true); }} className="boku-course-quiet inline-flex items-center gap-1.5 px-2 py-2 text-xs font-bold">
気分を変える
</button>
<button onClick={shareCourse} className="boku-course-share inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold">
<Share2 size={13} /> <span className="boku-en">SHARE</span>シェア
</button>
<button onClick={() => shareTogether(course.ids, course.ids)} className="boku-course-quiet inline-flex items-center gap-1.5 px-2 py-2 text-xs font-extrabold">友達と選ぶ</button>
{course.ids.every((id) => visited.includes(id)) && (
<a href={`https://www.threads.com/intent/post?text=${encodeURIComponent(`BOKU MAPの気分コース、3軒巡りきった。\n${course.ids.map((id) => PLACES.find((pl) => pl.id === id)?.name).filter(Boolean).join(' → ')}\n@boku_magazine ※BETA版・掲載店は架空です`)}&url=${encodeURIComponent(window.location.href)}`} target="_blank" rel="noreferrer" onClick={() => play('pop')} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-extrabold text-[#0a0a0a]">Threadsに残す</a>
)}
<button onClick={shareCourseImage} className="boku-course-quiet inline-flex items-center gap-1.5 px-2 py-2 text-xs font-bold">
<ImageDown size={13} /> <span className="boku-en">SHARE</span>画像でシェア
</button>
</div>
</div>
);
})()}
{places.length === 0 && (savedOnly || savedMapOnly) && planMode === 'open' ? (<p className="boku-plan-empty" role="status">今開いている保存店はないみたい。全部に戻すと見られるよ</p>) : places.length === 0 && (savedOnly || savedMapOnly) ? null : places.length === 0? (
<div className="py-6 text-center">
<p className="text-sm font-bold text-neutral-500">
{timeBudget ? `あと${formatMinutes(timeBudget)}で無理なく行ける店は、今はないみたい。` : savedOnly ? '保存した店はまだない。気になる店を保存してみて。' : prefecture !== 'すべて' && PLACES.every((p) => p.prefecture !== prefecture) ? `${prefecture}はまだ取材前。これから増やしていく。` : '条件に合う店はまだない。これから増やしていく。'}
</p>
<button
onClick={() => { play('chip'); buzz(8); setPrefecture('すべて'); setCategory('すべて'); setQuery(''); setSavedOnly(false); setSavedMapOnly(false); }}
className="boku-chip mt-3 rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-extrabold text-neutral-600"
>
条件をリセットして全部見る
</button>
<div className="boku-empty-picks">
<p className="boku-caption">代わりに、TODAY'S PICKS</p>
{todayPickPlaces(previewDate, weather, passReasons, myPos || mapCenter).map((pl) => (
<button key={pl.id} type="button" onClick={() => { setPrefecture('すべて'); setCategory('すべて'); setQuery(''); setSavedOnly(false); setSavedMapOnly(false); focusPlace(pl); }}>
<span>{pl.name}</span><span>{pl.prefecture}・{pl.city}｜{pl.person}</span>
</button>
))}
</div>
</div>
): (
<ul key={`${prefecture}-${category}-${savedOnly}-${query}-${nearSort}`} className="flex flex-col gap-1.5 sm:grid sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
{places.map((place, idx) => {
const active = place.id === selectedId;
const cardSt = cardStatus(place, previewDate, timePreview, mapHour);
const cardTravel = myPos && place.dist != null ? `車で約${formatMinutes(travelMinutes(place.dist))}` : '';
return (
<li key={place.id} className="boku-row boku-card-wrap" style={{ animationDelay: `${Math.min(idx, 12) * 26}ms` }}>
<button
data-place-card={place.id}
onClick={(e) => {
  // キーボード操作は即詳細。タップは2回目を待ってから詳細を開き、
  // ダブルタップ時にシングルタップ（詳細）が誤作動しないようにする。
  if (e.detail === 0) { focusPlace(place); return; }
  const now = Date.now();
  const tap = cardTapRef.current;
  if (tap.id === place.id && now - tap.t < 340) {
    clearTimeout(tap.timer); tap.id = null; tap.t = 0;
    play('pop'); buzz(14); dismissLongHint(); setOwnerSpotId(place.id);
    return;
  }
  clearTimeout(tap.timer);
  tap.id = place.id; tap.t = now;
  setFocusId(place.id); play('pop'); buzz(6); tap.timer = setTimeout(() => { tap.id = null; tap.t = 0; focusPlace(place, true); }, 240);
}}
onContextMenu={(e) => e.preventDefault()}
aria-pressed={active}
aria-label={`${place.name}の詳細を開く。${cardSt ? `${cardSt.label}。` : ''}2回タップで店主の声${saved.includes(place.id) ? '。保存済み' : ''}${visited.includes(place.id) ? '。訪れた' : ''}`}
style={catVars(place.category)}
className={`boku-place-card relative flex min-h-[76px] w-full items-center gap-3 rounded-2xl border p-2.5 text-left shadow-sm transition sm:min-h-[96px] sm:p-4 ${place.id === focusId && !active ? 'boku-card-focus ' : ''}${
active
? 'border-[#0a0a0a] bg-[#0a0a0a] text-white shadow-md'
: 'border-neutral-200 bg-white text-[#0a0a0a] active:bg-neutral-50'
}`}
>
{course && (
<span className="boku-course-num" aria-label={`${course.ids.indexOf(place.id) + 1}軒目`}>
{course.ids.indexOf(place.id) + 1}
</span>
)}
<span aria-hidden="true" className="boku-photo-frame boku-owner-frame" style={catVars(place.category)}>
<span className="boku-card-no">{String(idx + 1).padStart(2, '0')}</span>
<OwnerAvatar place={place} photo={ownerPhotos[place.id]} />
<span className="boku-owner-cat" dangerouslySetInnerHTML={{ __html: CATEGORY_ICONS[place.category] || FALLBACK_ICON }} />
</span>
<span className="boku-card-copy min-w-0 flex-1">
{place.quote && (
<span className={`boku-card-quote block text-[15px] leading-snug font-extrabold tracking-tight ${active ? 'text-neutral-50' : 'text-[#0a0a0a]'}`}>
「{place.quote}」
</span>
)}
<span className="boku-card-name block">{place.name}</span>
<span className={`boku-card-meta block ${active ? 'text-neutral-300' : 'text-neutral-500'}`}>
{place.prefecture}・{place.city}{place.person ? `｜${place.person}` : ''}
{place.total ? `｜移動＋滞在 約${formatMinutes(place.total)}` : ''}
{visited.includes(place.id) ? <span className={`boku-visited-inline ${actionPulse?.id === place.id && actionPulse.type === 'visited' ? 'is-action-pulse' : ''}`}>｜VISITED 訪れた</span> : null}
</span>
{cardSt && (
<span className={`boku-card-status${cardSt.open ? ' is-open' : ''}`}>
<span className="boku-card-status-dot" aria-hidden="true" />
<span>{cardSt.label}{cardTravel ? `・${cardTravel}` : ''}</span>
</span>
)}
</span>
</button>
<button
type="button"
onClick={(e) => { e.stopPropagation(); toggleSave(place.id, e); }}
onPointerDown={(e) => e.stopPropagation()}
aria-pressed={saved.includes(place.id)}
aria-label={saved.includes(place.id) ? `${place.name}の保存を外す` : `${place.name}を保存する`}
title={saved.includes(place.id) ? '保存済み' : '保存する'}
className={`boku-card-save ${saved.includes(place.id) ? 'is-saved' : ''} ${active ? 'is-on-active' : ''} ${actionPulse?.id === place.id && actionPulse.type === 'saved' ? 'is-action-pulse' : ''}`}
>
<Bookmark size={17} strokeWidth={1.75} aria-hidden="true" className={saved.includes(place.id) ? 'fill-current' : ''} />
</button>
</li>
);
})}
</ul>
)}
{!isFirstVisit && renderWeeklyFeature()}
<div ref={recommendEndRef} className="boku-recommend-end">
<button type="button" onClick={() => { play('pop'); buzz(10); setShowRequest(true); }} aria-label="BOKUへオススメを紹介する">＋ BOKUへオススメを紹介する →</button>
</div>
<p className="pt-4 pb-4 text-center text-[10px] leading-relaxed tracking-[0.14em] text-neutral-400 uppercase">
{PLACES.some((pl) => pl.real) ? `実店${PLACES.filter((pl) => pl.real).length}軒・ほかはBETA版の架空店です（詳細の掲載状態で確認）` : 'BETA版 — 掲載店・店主・住所はすべて架空です'}
</p>
</div>
<div ref={(el) => { paneRefs.current.threads = el; }} onScroll={(e) => { const y = e.currentTarget.scrollTop; setListCompact((v) => (y > 28 ? true : y < 6 ? false : v)); notePaneScroll(y); persistUiState(); }} className={`boku-pane boku-pane-threads ${selected ? 'pb-[408px] sm:pb-28' : 'boku-pane-safe-end'}`}>
<div className={`boku-social-foot ${freshnessClass(THREADS_UPDATED)}`}>
<div className="flex items-baseline justify-between gap-3">
<p className="boku-caption">THREADS — @boku_magazine</p>
<p className={`boku-caption boku-fresh ${freshnessClass(THREADS_UPDATED)}`}>{THREADS_UPDATED.slice(5).replace('-','/')}・{socialFreshness(THREADS_UPDATED, now).label}</p>
</div>
<ul className="boku-threads-list">{!socialRecent.threads.length && <li className="boku-social-loading">読み込み中…</li>}
{socialRecent.threads.slice(0, 3).map((post) => (
<li key={post.url}>
<a href={post.url} target="_blank" rel="noreferrer" aria-label={`Threads投稿 ${post.title}（${post.date}）を開く`}>
<span className="boku-threads-date">{post.date.slice(5).replace('-', '/')}</span>
<span className="boku-social-title min-w-0 flex-1">{post.title}</span>
<span className="boku-threads-likes">♥ {post.likes}</span>
<span aria-hidden="true">→</span>
</a>
</li>
))}
</ul>
<a href={BOKU_THREADS_URL} target="_blank" rel="noreferrer" className="boku-social-more">もっと見る →</a>
</div>
</div>
<div ref={(el) => { paneRefs.current.instagram = el; }} onScroll={(e) => { const y = e.currentTarget.scrollTop; setListCompact((v) => (y > 28 ? true : y < 6 ? false : v)); notePaneScroll(y); persistUiState(); }} className={`boku-pane boku-pane-instagram ${selected ? 'pb-[408px] sm:pb-28' : 'boku-pane-safe-end'}`}>
<div className={`boku-social-foot ${freshnessClass(INSTAGRAM_UPDATED)}`}>
<div className="flex items-baseline justify-between gap-3">
<p className="boku-caption">INSTAGRAM — @boku_magazine</p>
<p className={`boku-caption boku-fresh ${freshnessClass(INSTAGRAM_UPDATED)}`}>{INSTAGRAM_UPDATED.slice(5).replace('-','/')}・{socialFreshness(INSTAGRAM_UPDATED, now).label}</p>
</div>
<ul className="boku-ig-grid">{!socialRecent.instagram.length && <li className="boku-social-loading">読み込み中…</li>}
{socialRecent.instagram.slice(0, 3).map((post) => (
<li key={post.url}>
<a href={post.url} target="_blank" rel="noreferrer" aria-label={`Instagram投稿 ${post.title}（${post.date}）を開く`}>
<span className={`boku-ig-thumb${instagramThumbs[post.url] && !brokenThumbs[post.url] ? '' : ' is-fallback'}`}>{instagramThumbs[post.url] && !brokenThumbs[post.url] ? <img src={instagramThumbs[post.url]} alt="" loading="lazy" onError={() => setBrokenThumbs((v) => ({ ...v, [post.url]: true }))} /> : <><Instagram size={22} aria-hidden="true" /><small>写真はInstagramで</small></>}</span>
<span className="boku-ig-meta"><span>{post.date.slice(5).replace('-', '/')}</span><span>♥ {post.likes}</span></span>
<span className="boku-ig-title">{post.title}</span>
</a>
</li>
))}
</ul>
<a href={BOKU_INSTAGRAM_URL} target="_blank" rel="noreferrer" className="boku-social-more">もっと見る →</a>
</div>
</div>
<div ref={(el) => { paneRefs.current.note = el; }} onScroll={(e) => { const y = e.currentTarget.scrollTop; setListCompact((v) => (y > 28 ? true : y < 6 ? false : v)); notePaneScroll(y); persistUiState(); }} className={`boku-pane boku-pane-note ${selected ? 'pb-[408px] sm:pb-28' : 'boku-pane-safe-end'}`}>
<div className={`boku-social-foot ${freshnessClass(NOTE_UPDATED)}`}>
<div className="flex items-baseline justify-between gap-3">
<p className="boku-caption">NOTE — BOKU</p>
<p className={`boku-caption boku-fresh ${freshnessClass(NOTE_UPDATED)}`}>{NOTE_UPDATED.slice(5).replace('-','/')}・{socialFreshness(NOTE_UPDATED, now).label}</p>
</div>
<ul className="boku-threads-list">{!socialRecent.note.length && <li className="boku-social-loading">読み込み中…</li>}
{socialRecent.note.slice(0, 3).map((post) => (
<li key={post.url}>
<a href={post.url} target="_blank" rel="noreferrer" aria-label={`note記事 ${post.title}（${post.date}）を開く`}>
<span className="boku-threads-date">{post.date.replaceAll('-', '/')}</span>
<span className="boku-social-title min-w-0 flex-1">{post.title}</span>
<span aria-hidden="true">→</span>
</a>
</li>
))}
</ul>
<a href={BOKU_NOTE_URL} target="_blank" rel="noreferrer" className="boku-social-more">もっと見る →</a>
</div>
</div>
</div>
</section>

{showInstallHint && !undoAction && !celebration && !prefPulse && !modalOpen && (
<div className="boku-install-hint" role="status">
<span>ホーム画面に追加すると、次からすぐ開けるよ</span>
{installPrompt ? (
<button type="button" onClick={async () => { try { await installPrompt.prompt(); } catch {} setInstallPrompt(null); setShowInstallHint(false); }}>追加する</button>
) : (
<span className="boku-install-how">共有 → ホーム画面に追加</span>
)}
<button type="button" aria-label="案内を閉じる" onClick={() => setShowInstallHint(false)}><X size={15} strokeWidth={2.25} /></button>
</div>
)}
{undoAction && (
<div key={undoAction.key} className={`boku-undo-toast${prefPulse ? ' has-pulse' : ''}${selected ? ' is-sheet' : ''}`} role="status">
<span>{undoAction.label}</span>
<button type="button" onClick={() => { const undo = undoAction.undo; clearTimeout(undoTimerRef.current); setUndoAction(null); undo?.(); }}>戻す</button>
</div>
)}
{celebration && !undoAction && !prefPulse && (
<div className="boku-celebration" role="status">
<span aria-hidden="true">✦</span> {celebration}
</div>
)}
{prefPulse && !undoAction && (
<div key={prefPulse.key} className="boku-pref-pulse" role="status" aria-label={`${prefPulse.pref} ${prefPulse.done}/${prefPulse.total}軒`}>
<span className="boku-pref-pulse-tiles" aria-hidden="true">
{PREFECTURES.filter((pf) => pf !== 'すべて').map((pf) => (
<span key={pf} className={`boku-pref-pulse-tile${pf === prefPulse.pref ? ' is-target' : ''}${PLACES.some((pl) => pl.prefecture === pf && visited.includes(pl.id)) ? ' is-visited' : ''}`}>{pf.slice(0, 1)}</span>
))}
</span>
<span>{prefPulse.pref}が色づいた {prefPulse.done}/{prefPulse.total}軒{(() => { const n = new Set(PLACES.filter((pl) => visited.includes(pl.id)).map((pl) => pl.prefecture)).size; return n >= 7 ? '・7県制覇' : `・あと${7 - n}県`; })()}</span>
</div>
)}

{!course && !modalOpen && !showSettings && !selected && !recommendEndVisible && !undoAction && !celebration && !prefPulse && !showInstallHint && (
<button
onClick={() => { play('pop'); buzz(10); setShowRequest(true); }}
aria-label="BOKUへオススメを紹介する"
className={`boku-request-fab boku-recommend-thin is-dock-secondary fixed z-[900] flex items-center gap-2 rounded-full py-2 pr-3.5 pl-2 text-left${(savedOnly || savedMapOnly || togetherOpen || dockScrolling || panel !== 'shops') ? ' is-mini' : ''}`}
>
<span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0a0a0a] text-white">
<Plus size={15} strokeWidth={2.75} />
</span>
<span className="boku-dock-label whitespace-nowrap text-[12px] font-extrabold tracking-tight">BOKUへオススメを紹介する</span>
</button>
)}

{showRequest && <Suspense fallback={null}><RequestModal onClose={() => setShowRequest(false)} onTap={() => play('pop')} onRequest={() => bumpBadgeStats((st) => ({ requests: st.requests + 1 }))} /></Suspense>}
{showBadges && (
<BadgeModal
visited={visited}
onSharePrefecture={sharePrefectureImage}
pulsePref={prefPulse?.pref || null}
onPickPrefecture={(pref) => { setShowBadges(false); play('chip'); buzz(8); setPrefecture(pref); setSelectedId(null); fitPlaces(mapRef.current, PLACES.filter((pl) => pl.prefecture === pref), { duration: 850, maxZoom: 9.2 }); }}
badges={badgeList}
titleId={titleBadge?.id || null}
onClose={() => setShowBadges(false)}
onSelectTitle={(id) => { play('save'); buzz([10, 40, 10]); setBadgeState((prev) => ({ ...prev, title: id })); }}
/>
)}
{showMoods && (
<MoodModal
weather={weather}
onClose={() => setShowMoods(false)}
onPick={(moodId) => makeCourse(moodId)}
/>
)}
{goPlaceId && (() => {
const pl = PLACES.find((x) => x.id === goPlaceId); if (!pl) return null;
const st = openStatus(pl, now); const dist = myPos ? distanceKm(myPos, pl) : null;
return (
<div className="boku-backdrop fixed inset-0 z-[1050] flex items-end justify-center bg-black/50 sm:items-center" onClick={() => setGoPlaceId(null)}>
<div className="boku-modal boku-go-sheet w-full max-w-md bg-[#f6f3ec] px-5 pt-4 pb-6" role="dialog" aria-modal="true" aria-label={`${pl.name}へ行く方法`} onClick={(e) => e.stopPropagation()}>
<div className="flex items-start justify-between gap-3">
<div><p className="boku-caption"><span className="boku-en">GO</span> 行く方法を選ぶ</p>
<h2 className="mt-1 text-xl font-extrabold tracking-tight">{pl.name}</h2>
<p className="mt-1 text-xs font-extrabold text-neutral-500">{st?.label}{dist != null ? `・現在地から約${formatMinutes(travelMinutes(dist))}（概算）` : ''}・{pl.address}</p></div>
<button autoFocus type="button" onClick={() => setGoPlaceId(null)} className="boku-rec-close" aria-label="閉じる"><X size={22} /></button>
</div>
<div className="boku-go-actions">
{mapsPref === 'apple' ? (
<a className="boku-go-hero" href={`https://maps.apple.com/?daddr=${pl.lat},${pl.lng}`} target="_blank" rel="noreferrer" onClick={() => chooseMaps('apple')}><Navigation size={16} /> Apple Mapsで経路を見る</a>
) : (
<a className="boku-go-hero" href={`https://www.google.com/maps/dir/?api=1&destination=${pl.lat},${pl.lng}`} target="_blank" rel="noreferrer" onClick={() => chooseMaps('google')}><Navigation size={16} /> Google Mapsで経路を見る</a>
)}
<div className="boku-quiet-actions" aria-label="その他の行き方">
{mapsPref === 'apple' ? (
<a href={`https://www.google.com/maps/dir/?api=1&destination=${pl.lat},${pl.lng}`} target="_blank" rel="noreferrer" onClick={() => chooseMaps('google')}>Google Mapsで経路を見る</a>
) : (
<a href={`https://maps.apple.com/?daddr=${pl.lat},${pl.lng}`} target="_blank" rel="noreferrer" onClick={() => chooseMaps('apple')}>Apple Mapsで経路を見る</a>
)}
<button type="button" onClick={() => { play('pop'); buzz(8); addToCalendar(pl); }}>カレンダーに追加</button>
<button type="button" onClick={() => { setGoPlaceId(null); shareTogether([pl.id], [pl.id]); }}>友達と選ぶリンクを作る</button>
<button type="button" onClick={() => share(pl)}>この店をシェア／リンクをコピー</button>
</div>
</div>
<p className="boku-go-note">{placeStatusLabel(pl)}。営業時間は公式で確認してね。</p>
</div></div>); })()}
{personCardId && (() => {
const pl = PLACES.find((x) => x.id === personCardId); if (!pl) return null;
const nextPerson = PLACES.find((x) => x.id === pl.recommends);
return (
<div className="boku-backdrop fixed inset-0 z-[1040] flex items-end justify-center bg-black/45 sm:items-center" onClick={() => setPersonCardId(null)}>
<div className="boku-modal boku-person-card w-full max-w-sm bg-[#f6f3ec] px-5 pt-4 pb-5" role="dialog" aria-modal="true" aria-label={`${pl.person}の人物カード`} onClick={(e) => e.stopPropagation()}>
<div className="flex items-start justify-between gap-3"><p className="boku-caption">PERSON</p>
<button autoFocus type="button" onClick={() => setPersonCardId(null)} className="boku-rec-close" aria-label="閉じる"><X size={22} /></button></div>
<div className="mt-2 flex items-center gap-3">
<span aria-hidden="true" className="boku-photo-frame boku-owner-frame boku-person-face" style={catVars(pl.category)}><OwnerAvatar place={pl} photo={ownerPhotos[pl.id]} /></span>
<div className="min-w-0"><h2 className="text-lg font-extrabold tracking-tight">{pl.person}</h2>
<p className="text-xs font-extrabold text-neutral-500">{pl.name}｜{pl.prefecture}・{pl.city}</p>
<p className="mt-1 text-[15px] leading-snug font-extrabold">「{pl.quote}」</p></div></div>
{nextPerson && <button type="button" className="boku-people-link boku-people-link-compact" onClick={() => tracePerson(pl, nextPerson, true)} aria-label={`${pl.person}が推す${nextPerson.person}へ辿る`}>
<span aria-hidden="true" className="boku-photo-frame boku-owner-frame" style={catVars(nextPerson.category)}><OwnerAvatar place={nextPerson} photo={ownerPhotos[nextPerson.id]} /></span>
<span><small>{pl.person}が推す人</small><strong>{nextPerson.person}</strong><em>「{pl.recommendNote}」</em></span><span aria-hidden="true">→</span></button>}
<div className="boku-person-actions">
<button type="button" onClick={(e) => toggleSave(pl.id, e)} aria-pressed={saved.includes(pl.id)} className={`boku-save-primary ${saved.includes(pl.id) ? 'is-saved' : ''}`}><Bookmark size={15} className={saved.includes(pl.id) ? 'fill-current' : ''} /> {saved.includes(pl.id) ? 'SAVED 保存済み' : 'SAVE 保存する'}</button>
<button type="button" onClick={() => { setPersonCardId(null); focusPlace(pl); }}>この店を見る →</button>
</div>
</div></div>); })()}
{ownerSpotId && (() => {
const pl = PLACES.find((x) => x.id === ownerSpotId);
if (!pl) return null;
const isSaved = saved.includes(pl.id);
return (
<div className="boku-backdrop fixed inset-0 z-[1100] flex items-end justify-center bg-black/60 sm:items-center" onClick={() => setOwnerSpotId(null)}>
<div className="boku-modal boku-owner-spot max-h-[92%] w-full max-w-md overflow-y-auto rounded-t-3xl bg-[#0a0a0a] p-6 text-white sm:rounded-3xl" role="dialog" aria-modal="true" aria-label={`${pl.person}のひとこと`} onClick={(e) => e.stopPropagation()}>
<div className="flex items-start justify-between">
<p className="text-[11px] font-extrabold tracking-[0.25em] text-neutral-400"><span className="boku-en boku-en-onink mr-2">OWNER'S VOICE</span>店主の声</p>
<button autoFocus onClick={() => setOwnerSpotId(null)} className="boku-close-btn !bg-white/10 !text-white" aria-label="閉じる"><X size={20} /></button>
</div>
<div className="mt-4 flex flex-col items-center text-center">
<span aria-hidden="true" className="boku-photo-frame boku-owner-frame boku-owner-frame-lg" style={catVars(pl.category)}>
<OwnerAvatar place={pl} photo={ownerPhotos[pl.id]} />
<span className="boku-owner-cat" dangerouslySetInnerHTML={{ __html: CATEGORY_ICONS[pl.category] || FALLBACK_ICON }} />
</span>
<p className="mt-4 text-lg font-extrabold tracking-tight">{pl.person}</p>
<p className="mt-1 text-xs font-bold text-neutral-400">{pl.name}｜{pl.prefecture}・{pl.city}｜{pl.category}</p>
<p className="mt-5 max-w-[18rem] text-[22px] leading-relaxed font-extrabold tracking-tight">「{pl.quote}」</p>
<p className="mt-4 max-w-[19rem] text-sm leading-relaxed text-neutral-400">{pl.note}</p>
</div>
<div className="boku-owner-day boku-owner-day-dark">
<p><span className="boku-caption">OWNER'S DAY</span><strong>{pl.person}の1日</strong></p>
<ol>{(pl.day || []).map((item) => <li key={`${item.time}-${item.text}`}><time>{item.time}</time><span>{item.text}</span></li>)}</ol>
<p className="boku-owner-voice-text">「{pl.voice}」</p>
</div>
<div className="mt-6 flex gap-2">
<button onClick={(e) => toggleSave(pl.id, e)} aria-pressed={isSaved} className={`boku-action-btn boku-save-primary inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-full text-sm font-extrabold ${actionPulse?.id === pl.id && actionPulse.type === 'saved' ? 'is-action-pulse ' : ''}${isSaved ? 'is-saved' : ''}`}>
<Bookmark size={15} strokeWidth={1.75} className={isSaved ? 'fill-current' : ''} /> <span className="boku-en">{isSaved ? 'SAVED' : 'SAVE'}</span>{isSaved ? '保存済み' : '保存する'}
</button>
<button onClick={() => { setOwnerSpotId(null); focusPlace(pl); }} className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-full border border-white/50 text-sm font-extrabold text-white">
この店を見る →
</button>
</div>
<a href={BOKU_THREADS_URL} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-xs font-extrabold text-neutral-300 underline decoration-neutral-600 underline-offset-4"><AtSign size={13} /> Threadsで話す</a>
</div>
</div>
);
})()}
</div>
);
}


function BadgeModal({ badges, titleId, onClose, onSelectTitle, visited = [], onPickPrefecture, pulsePref = null, onSharePrefecture }) {
  const unlockedCount = badges.filter((b) => b.unlocked).length;
  return (
    <div className="boku-backdrop fixed inset-0 z-[1000] flex items-end justify-center bg-black/50 sm:items-center" onClick={onClose}>
      <div
        className="boku-modal max-h-[92%] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-[#fafafa] p-5 sm:rounded-3xl"
        role="dialog" aria-modal="true"
        aria-label="称号バッジ一覧"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-[3px] w-6 rounded bg-[#0a0a0a]" />
              <p className="text-[11px] font-bold tracking-[0.25em] text-neutral-500">TITLES</p>
            </div>
            <h2 className="mt-1.5 text-xl font-extrabold tracking-tight">称号バッジ</h2>
            <p className="mt-1 text-sm text-neutral-500">
              {unlockedCount}/{badges.length} 解放。解放した称号はタップで代表称号にできます。
            </p>
          </div>
          <button autoFocus onClick={onClose} className="boku-close-btn" aria-label="閉じる">
            <X size={20} />
          </button>
        </div>
        {(() => {
          const prefs = PREFECTURES.filter((pf) => pf !== 'すべて');
          const visitedPrefs = new Set(PLACES.filter((pl) => visited.includes(pl.id)).map((pl) => pl.prefecture));
          const completePrefs = prefs.filter((pf) => PLACES.filter((pl) => pl.prefecture === pf).every((pl) => visited.includes(pl.id)));
          // 九州の並びに寄せたタイル配置（北→南）
          const pos = { '福岡': '1 / 2', '佐賀': '1 / 1', '長崎': '2 / 1', '大分': '2 / 3', '熊本': '2 / 2', '宮崎': '3 / 3', '鹿児島': '3 / 2' };
          return (
            <div className="boku-pref-map mt-5 rounded-3xl border border-neutral-200 bg-white p-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-extrabold tracking-tight">県制覇マップ</h3>
                <p className="text-[11px] font-extrabold text-neutral-500">
                  {visitedPrefs.size}/7県{visitedPrefs.size >= 7 ? '・九州一周' : `・あと${7 - visitedPrefs.size}県`}{completePrefs.length ? `・制覇 ${completePrefs.length}県` : ''}
                </p>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="text-[11px] leading-relaxed font-bold text-neutral-500"><span className="boku-en mr-1.5">VISITED</span>訪れた県から色づきます。</p>
                <button onClick={onSharePrefecture} className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#0a0a0a] px-3 py-2 text-[11px] font-extrabold whitespace-nowrap text-white"><ImageDown size={13} /> <span className="boku-en">SHARE</span>画像でシェア</button>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2" role="list" aria-label="県ごとの訪問状況">
                {prefs.map((pf) => {
                  const total = PLACES.filter((pl) => pl.prefecture === pf).length;
                  const done = PLACES.filter((pl) => pl.prefecture === pf && visited.includes(pl.id)).length;
                  const complete = done === total && total > 0;
                  const startedPref = done > 0;
                  const [row, col] = pos[pf].split(' / ');
                  return (
                    <button
                      key={pf}
                      role="listitem"
                      onClick={() => onPickPrefecture?.(pf)}
                      aria-label={`${pf} ${done}/${total}軒${complete ? '、制覇' : startedPref ? '、訪れた途中' : '、まだ'}。${pf}の店を見る`}
                      style={{ gridRow: row, gridColumn: col }}
                      className={`boku-pref-tile min-h-[64px] rounded-2xl border p-2.5 text-left transition-all duration-500 ${pf === pulsePref ? 'boku-pref-tile-pulse ' : ''}${complete ? 'border-[#0a0a0a] bg-[#0a0a0a] text-white' : startedPref ? 'border-neutral-800 bg-neutral-200 text-[#0a0a0a]' : 'border-neutral-200 bg-neutral-50 text-neutral-400'}`}
                    >
                      <span className="flex items-center justify-between gap-1">
                        <span className="text-sm font-extrabold tracking-tight">{pf}</span>
                        {complete && <Check size={14} aria-hidden="true" />}
                      </span>
                      <span className={`mt-1 block text-[11px] font-extrabold ${complete ? 'text-neutral-300' : 'text-neutral-500'}`}>
                        {complete ? '制覇' : `${done}/${total}軒`}
                      </span>
                      <span className={`mt-1.5 block h-1 overflow-hidden rounded-full ${complete ? 'bg-white/25' : 'bg-neutral-200'}`} aria-hidden="true">
                        <span className={`block h-full rounded-full transition-all duration-700 ${complete ? 'bg-white' : 'bg-neutral-800'}`} style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {badges.map((badge) => {
            const Icon = badge.icon;
            const isTitle = badge.id === titleId;
            const pct = Math.round((badge.current / badge.target) * 100);
            return (
              <button
                key={badge.id}
                disabled={!badge.unlocked}
                onClick={() => onSelectTitle(badge.id)}
                aria-pressed={isTitle}
                className={`boku-badge-card relative flex flex-col items-center rounded-2xl border p-3.5 text-center shadow-sm ${badge.unlocked ? 'bg-white' : 'boku-badge-locked bg-neutral-50'} ${isTitle ? 'boku-badge-title' : 'border-neutral-200'}`}
                style={badge.unlocked ? { borderColor: isTitle ? badge.color : undefined } : undefined}
              >
                {isTitle && (
                  <span className="absolute top-2 right-2 rounded-full px-2 py-0.5 text-[9px] font-extrabold text-white" style={{ background: badge.color }}>
                    代表
                  </span>
                )}
                <span
                  className="flex h-12 w-12 items-center justify-center rounded-full"
                  style={badge.unlocked
                    ? { background: badge.soft, color: badge.color, boxShadow: `inset 0 0 0 2px ${badge.color}33` }
                    : { background: '#ececec', color: '#c9c9c9' }}
                >
                  <Icon size={22} />
                </span>
                <span className={`mt-2 text-sm leading-tight font-extrabold tracking-tight ${badge.unlocked ? '' : 'text-neutral-400'}`}>
                  {badge.name}
                </span>
                <span className="mt-1 text-[11px] leading-snug font-bold text-neutral-500">
                  {badge.hint}
                </span>
                <span className="boku-badge-progress mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200" role="progressbar" aria-valuenow={badge.current} aria-valuemin={0} aria-valuemax={badge.target} aria-label={`${badge.name} ${badge.current}/${badge.target}`}>
                  <span className="block h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: badge.unlocked ? badge.color : '#a3a3a3' }} />
                </span>
                <span className={`mt-1.5 text-[11px] font-extrabold ${badge.unlocked ? '' : 'text-neutral-400'}`} style={badge.unlocked ? { color: badge.color } : undefined}>
                  {badge.unlocked
                    ? (isTitle ? '代表称号に設定中' : '解放済み ・ タップで代表に')
                    : `あと${badge.target - badge.current}${badge.unit}（${badge.current}/${badge.target}）`}
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-center text-[11px] text-neutral-400">
          称号はこの端末に保存されます
        </p>
      </div>
    </div>
  );
}

function MoodModal({ weather, onClose, onPick }) {
const [index, setIndex] = useState(0);
const trackRef = useRef(null);
const goTo = (i) => {
  const next = Math.max(0, Math.min(MOODS.length - 1, i));
  setIndex(next);
  const el = trackRef.current;
  if (el) weightedScrollTo(el, { left: next * el.clientWidth, duration: 620 });
};
const onScroll = (e) => {
  const el = e.currentTarget;
  const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
  if (i !== index) setIndex(Math.max(0, Math.min(MOODS.length - 1, i)));
};
const mood = MOODS[index];
return (
<div className="boku-backdrop fixed inset-0 z-[1000] flex items-end justify-center bg-black/50 sm:items-center" onClick={onClose}>
<div className="boku-modal max-h-[92%] w-full max-w-md overflow-y-auto rounded-t-3xl bg-[#fafafa] p-5 sm:rounded-3xl" role="dialog" aria-modal="true" aria-label="気分コース" onClick={(e) => e.stopPropagation()}>
<div className="flex items-start justify-between">
<div>
<div className="flex items-center gap-2">
<span className="h-[3px] w-6 rounded bg-[#0a0a0a]" />
<p className="text-[11px] font-bold tracking-[0.25em] text-neutral-500">DATE COURSE</p>
</div>
<h2 className="mt-1.5 text-xl font-extrabold tracking-tight">今日はどんな気分？</h2>
<p className="mt-1 text-sm text-neutral-500">
カードを横にめくるか、下からタップ。3軒のコースを作ります{weather ? '（天気も加味）' : ''}。
</p>
</div>
<button autoFocus onClick={onClose} className="boku-close-btn" aria-label="閉じる">
<X size={20} />
</button>
</div>

<div
ref={trackRef}
onScroll={onScroll}
className="boku-mood-track mt-4 flex snap-x snap-mandatory overflow-x-auto scroll-smooth [-webkit-overflow-scrolling:touch]"
aria-label="気分カード。横にスワイプできます"
>
{MOODS.map((m, i) => {
const Icon = m.icon;
const active = i === index;
return (
<div key={m.id} className="w-full shrink-0 snap-center px-0.5" aria-hidden={!active}>
<div className={`boku-mood-card flex min-h-[168px] flex-col justify-between rounded-3xl border p-5 transition-all duration-500 ${active ? 'border-[#0a0a0a] bg-[#0a0a0a] text-white' : 'border-neutral-200 bg-white text-neutral-400'}`}>
<span className={`flex h-12 w-12 items-center justify-center rounded-full ${active ? 'bg-white text-[#0a0a0a]' : 'bg-neutral-100 text-neutral-400'}`}>
<Icon size={22} />
</span>
<span>
<span className="block text-2xl font-extrabold tracking-tight">{m.label}</span>
<span className={`mt-1 block text-sm font-bold ${active ? 'text-neutral-300' : 'text-neutral-400'}`}>{m.desc}</span>
</span>
</div>
</div>
);
})}
</div>

<div className="mt-3 flex items-center justify-between">
<button onClick={() => goTo(index - 1)} disabled={index === 0} aria-label="前の気分" className="inline-flex min-h-[44px] items-center rounded-full border border-neutral-300 px-4 text-sm font-extrabold disabled:opacity-35">← 前</button>
<div className="flex items-center gap-1.5" aria-hidden="true">
{MOODS.map((m, i) => (
<span key={m.id} className={`h-1.5 rounded-full transition-all duration-500 ${i === index ? 'w-6 bg-[#0a0a0a]' : 'w-1.5 bg-neutral-300'}`} />
))}
</div>
<button onClick={() => goTo(index + 1)} disabled={index === MOODS.length - 1} aria-label="次の気分" className="inline-flex min-h-[44px] items-center rounded-full border border-neutral-300 px-4 text-sm font-extrabold disabled:opacity-35">次 →</button>
</div>

<button onClick={() => onPick(mood.id)} className="mt-3 inline-flex min-h-[52px] w-full items-center justify-center rounded-full bg-[#0a0a0a] text-sm font-extrabold text-white">
「{mood.label}」で3軒巡る →
</button>

<div className="mt-3 flex flex-wrap justify-center gap-1.5" aria-label="気分をタップで選ぶ">
{MOODS.map((m, i) => (
<button
key={m.id}
onClick={() => goTo(i)}
aria-pressed={i === index}
className={`min-h-[40px] rounded-full px-3.5 text-[13px] font-extrabold transition-all duration-300 ${i === index ? 'bg-[#0a0a0a] text-white' : 'border border-neutral-300 bg-white text-neutral-600'}`}
>
{m.label}
</button>
))}
</div>
<p className="mt-3 text-center text-[11px] text-neutral-400">
BETA版につき掲載店は架空です。コースは提案です
</p>
</div>
</div>
);
}
