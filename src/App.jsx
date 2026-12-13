import { useEffect, useMemo, useRef, useState } from 'react';
import { Map as MapLibreMap, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

setWorkerUrl(workerUrl);
import { Bookmark, Check, Clock, Copy, Instagram, LocateFixed, MapPin, Navigation, Plus, Search, Share2, Shuffle, Volume2, VolumeX, X } from 'lucide-react';
import { PLACES, PREFECTURES } from './data.js';

const KYUSHU_CENTER = [130.9, 32.6]; // [lng, lat]
const PREF_CENTER = {
  'すべて': { center: KYUSHU_CENTER, zoom: 6.4 },
  '福岡': { center: [130.55, 33.6], zoom: 8.6 },
  '佐賀': { center: [130.25, 33.25], zoom: 9 },
  '長崎': { center: [129.95, 32.85], zoom: 8.4 },
  '熊本': { center: [130.75, 32.7], zoom: 8.6 },
  '大分': { center: [131.5, 33.15], zoom: 8.6 },
  '宮崎': { center: [131.35, 32.15], zoom: 8.4 },
  '鹿児島': { center: [130.65, 31.45], zoom: 8.4 },
  '番外編': { center: [127.85, 26.45], zoom: 9 },
};

// 小さな音の道具箱。素材ファイルなしで、その場で音を作る。
let audioCtx = null;
function ctx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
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
  osc.connect(g).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}
const SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5]; // C D E G A C
const sounds = {
  tap: () => tone(740, { type: 'triangle', dur: 0.07, gain: 0.05 }),
  chip: () => { tone(880, { type: 'triangle', dur: 0.08, gain: 0.05 }); tone(1318.5, { dur: 0.1, gain: 0.03, delay: 0.03 }); },
  place: (i = 0) => { const f = SCALE[i % SCALE.length]; tone(f, { type: 'triangle', dur: 0.35, gain: 0.09 }); tone(f * 2, { dur: 0.25, gain: 0.025, delay: 0.02 }); },
  save: () => [1046.5, 1318.5, 1568].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.3, gain: 0.06, delay: i * 0.06 })),
  unsave: () => tone(659.25, { type: 'triangle', dur: 0.18, gain: 0.05, slideTo: 523.25 }),
  tick: () => tone(1568, { type: 'square', dur: 0.03, gain: 0.015 }),
  fanfare: () => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.45, gain: 0.08, delay: i * 0.09 })),
  sonar: () => { tone(1046.5, { dur: 0.6, gain: 0.06 }); tone(1046.5, { dur: 0.6, gain: 0.04, delay: 0.35 }); },
  pop: () => tone(520, { dur: 0.12, gain: 0.07, slideTo: 940 }),
  close: () => tone(740, { type: 'triangle', dur: 0.12, gain: 0.04, slideTo: 494 }),
  whoosh: () => tone(220, { type: 'triangle', dur: 0.55, gain: 0.035, slideTo: 660 }),
  land: (i = 0) => tone(392 + (i % 6) * 65, { type: 'triangle', dur: 0.12, gain: 0.04 }),
  ripple: (lng) => tone(392 + ((lng - 129) / 3) * 392, { type: 'triangle', dur: 0.4, gain: 0.05 }),
};
const buzz = (ms = 10) => { try { navigator.vibrate?.(ms); } catch {} };

// モノトーンの紙吹雪。保存とルーレット確定のごほうび。
function confetti(x = window.innerWidth / 2, y = window.innerHeight / 2, n = 26) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let i = 0; i < n; i++) {
    const el = document.createElement('div');
    const size = 5 + Math.random() * 7;
    el.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:${size}px;height:${Math.random() < 0.4 ? size * 0.35 : size}px;background:${['#0a0a0a', '#737373', '#d4d4d4', '#fff'][i % 4]};border:${i % 4 === 3 ? '1px solid #a3a3a3' : 'none'};border-radius:${Math.random() < 0.5 ? '50%' : '2px'};z-index:2000;pointer-events:none;`;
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
  }
}
const CATEGORIES = ['すべて', ...new Set(PLACES.map((p) => p.category))];

function distanceKm(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

export default function App() {
  const [prefecture, setPrefecture] = useState('すべて');
  const [category, setCategory] = useState('すべて');
  const [selectedId, setSelectedId] = useState(() => {
    const id = new URLSearchParams(window.location.search).get('place');
    return PLACES.some((p) => p.id === id) ? id : null;
  });
  const [query, setQuery] = useState('');
  const [savedOnly, setSavedOnly] = useState(false);
  const [saved, setSaved] = useState(() => {
    try { return JSON.parse(localStorage.getItem('boku-map-saved') || '[]'); } catch { return []; }
  });
  const [myPos, setMyPos] = useState(null);
  const [locating, setLocating] = useState(false);
  const [showRequest, setShowRequest] = useState(false);
  const [soundOn, setSoundOn] = useState(() => localStorage.getItem('boku-map-sound') !== 'off');
  const [shuffling, setShuffling] = useState(false);
  const play = (name, arg) => { if (soundOn) { try { sounds[name](arg); } catch {} } };
  const mapRef = useRef(null);
  const playRef = useRef(play);
  const tapCountRef = useRef({});
  const placesRef = useRef([]);
  const shuffleRef = useRef(() => {});
  const focusRef = useRef(() => {});
  playRef.current = play;
  const markersRef = useRef({});

  const places = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = PLACES.filter(
      (p) =>
        (prefecture === 'すべて' || p.prefecture === prefecture) &&
        (category === 'すべて' || p.category === category) &&
        (!savedOnly || saved.includes(p.id)) &&
        (!q || `${p.name} ${p.person} ${p.city} ${p.prefecture} ${p.category}`.toLowerCase().includes(q))
    );
    if (myPos) {
      list = [...list]
        .map((p) => ({ ...p, dist: distanceKm(myPos, p) }))
        .sort((a, b) => a.dist - b.dist);
    }
    return list;
  }, [prefecture, category, myPos, query, savedOnly, saved]);

  const selected = PLACES.find((p) => p.id === selectedId) || null;

  useEffect(() => {
    try { localStorage.setItem('boku-map-saved', JSON.stringify(saved)); } catch {}
  }, [saved]);

  useEffect(() => {
    try { localStorage.setItem('boku-map-sound', soundOn ? 'on' : 'off'); } catch {}
  }, [soundOn]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
      if (e.key === ' ') { e.preventDefault(); shuffleRef.current(); }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const list = placesRef.current;
        if (!list.length) return;
        const i = list.findIndex((p) => p.id === selectedId);
        const next = list[(i + (e.key === 'ArrowRight' ? 1 : -1) + list.length) % list.length];
        focusRef.current(next);
      }
      if (e.key === 'Escape') setSelectedId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (selectedId) url.searchParams.set('place', selectedId);
    else url.searchParams.delete('place');
    window.history.replaceState(null, '', url);
  }, [selectedId]);

  const toggleSave = (id, e) => {
    const adding = !saved.includes(id);
    play(adding ? 'save' : 'unsave');
    buzz(adding ? [12, 40, 12] : 8);
    if (adding) confetti(e?.clientX, e?.clientY, 22);
    setSaved((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  useEffect(() => {
    if (mapRef.current) return;
    const map = new MapLibreMap({
      container: 'boku-map',
      style: 'https://tiles.openfreemap.org/styles/positron',
      center: selected ? [selected.lng, selected.lat] : KYUSHU_CENTER,
      zoom: selected ? 11 : 6.4,
      attributionControl: { compact: true },
    });
    map.addControl(new NavigationControl({ showCompass: false }), 'bottom-right');
    map.on('load', () => map.resize());
    map.on('click', (e) => {
      playRef.current('ripple', e.lngLat.lng);
      const el = document.createElement('div');
      el.className = 'boku-ripple';
      const m = new Marker({ element: el }).setLngLat(e.lngLat).addTo(map);
      setTimeout(() => m.remove(), 750);
    });
    setTimeout(() => map.resize(), 300);
    mapRef.current = map;
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    Object.values(markersRef.current).forEach((m) => m.remove());
    markersRef.current = {};
    places.forEach((place, idx) => {
      const el = document.createElement('button');
      el.className = `boku-pin${place.id === selectedId ? ' active' : ''}`;
      el.innerHTML = `<span class="boku-pin-shadow"></span><span class="boku-pin-dot">${place.name.charAt(0)}</span><span class="boku-pin-label">${place.name}</span>`;
      el.style.animationDelay = `${Math.min(idx, 10) * 45}ms`;
      el.setAttribute('aria-label', place.name);
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        play('place', PLACES.indexOf(place)); buzz(12); setSelectedId(place.id);
        const now = Date.now();
        const rec = tapCountRef.current[place.id] || { n: 0, t: 0 };
        rec.n = now - rec.t < 900 ? rec.n + 1 : 1; rec.t = now;
        tapCountRef.current[place.id] = rec;
        if (rec.n >= 3) {
          rec.n = 0;
          el.classList.remove('boku-spin'); void el.offsetWidth; el.classList.add('boku-spin');
          play('fanfare'); buzz([12, 40, 12, 40, 24]);
          confetti(e.clientX, e.clientY, 30);
        }
      });
      markersRef.current[place.id] = new Marker({ element: el, anchor: 'center' })
        .setLngLat([place.lng, place.lat])
        .addTo(map);
    });
    if (myPos) {
      const el = document.createElement('div');
      el.className = 'boku-me';
      markersRef.current.__me = new Marker({ element: el })
        .setLngLat([myPos.lng, myPos.lat])
        .addTo(map);
    }
  }, [places, selectedId, myPos]);

  const focusPlace = (place, silent = false) => {
if (!silent) { play('place', PLACES.indexOf(place)); buzz(12); }
setSelectedId(place.id);
const map = mapRef.current;
if (map) {
const bearing = Math.random() * 24 - 12;
play('whoosh');
map.flyTo({ center: [place.lng, place.lat], zoom: 12.5, duration: 1100, curve: 1.6, bearing, pitch: 38, essential: true });
map.once('moveend', () => map.easeTo({ bearing: 0, pitch: 24, duration: 650, easing: (t) => 1 - Math.pow(1 - t, 3) }));
}
};

const shuffle = () => {
if (shuffling) return;
const pool = places.length ? places : PLACES;
const final = pool[Math.floor(Math.random() * pool.length)];
setShuffling(true);
mapRef.current?.easeTo({ bearing: (mapRef.current?.getBearing() || 0) + 160, duration: 1400 });
let step = 0;
const total = 12;
const spin = () => {
step += 1;
if (step < total) {
play('tick');
setSelectedId(pool[Math.floor(Math.random() * pool.length)].id);
setTimeout(spin, 55 + step * step * 2.2);
} else {
setShuffling(false);
play('fanfare');
buzz([15, 50, 15, 50, 30]);
confetti(window.innerWidth / 2, window.innerHeight * 0.42, 42);
focusPlace(final, true);
}
};
spin();
};

const locate = () => {
if (!navigator.geolocation) return;
setLocating(true);
play('sonar');
navigator.geolocation.getCurrentPosition(
(pos) => {
const here = { lat: pos.coords.latitude, lng: pos.coords.longitude};
setMyPos(here);
setLocating(false);
mapRef.current?.flyTo({ center: [here.lng, here.lat], zoom: 10, duration: 800 });
},
() => { setLocating(false); play('close'); },
{ timeout: 8000}
);
};

const share = async (place) => {
play('pop');
const text = place
? `BOKU MAP｜${place.name}（${place.prefecture}・${place.city}）`
: 'BOKU MAP｜九州の人と店のマップ';
const url = place
? `${window.location.origin}${window.location.pathname}?place=${place.id}`
: `${window.location.origin}${window.location.pathname}`;
if (navigator.share) {
try {
await navigator.share({ title: 'BOKU MAP', text, url});
} catch {
/* cancelled */
}
} else {
await navigator.clipboard.writeText(`${text}\n${url}`);
}
};

placesRef.current = places;
shuffleRef.current = shuffle;
focusRef.current = focusPlace;

const chip = (active) =>
`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-bold transition ${
active
? 'bg-[#0a0a0a] text-white'
: 'border border-neutral-300 bg-white text-neutral-500'
}`;

return (
<div className="flex h-full flex-col bg-[#fafafa] text-[#0a0a0a]">
<header className="flex items-center justify-between bg-[#0a0a0a] px-5 py-3 text-white">
<button
onClick={(e) => {
play('fanfare'); buzz([10, 40, 10]);
confetti(e.clientX, e.clientY + 10, 18);
e.currentTarget.classList.remove('boku-wave');
void e.currentTarget.offsetWidth;
e.currentTarget.classList.add('boku-wave');
}}
className="text-lg font-extrabold tracking-tight"
aria-label="BOKU MAP"
>
{'BOKU MAP'.split('').map((ch, i) => (
<span key={i} className="boku-letter" style={{ animationDelay: `${i * 55}ms` }}>{ch === ' ' ? '\u00A0' : ch}</span>
))}
</button>
<div className="flex items-center gap-2">
<button
onClick={() => { setSoundOn((v) => !v); if (!soundOn) setTimeout(() => sounds.chip(), 30); }}
aria-label={soundOn ? '音を消す' : '音を出す'}
className="inline-flex items-center rounded-full border border-white/40 p-2"
>
{soundOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
</button>
<button
onClick={() => share(null)}
className="inline-flex items-center gap-1.5 rounded-full border border-white/40 px-3.5 py-1.5 text-xs font-bold"
>
<Share2 size={14} /> シェア
</button>
<a
href="https://www.instagram.com/boku_magazine/"
target="_blank"
rel="noreferrer"
className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#0a0a0a]"
>
<Instagram size={14} /> @boku_magazine
</a>
</div>
</header>

<div className="px-5 pt-4 pb-3">
<div className="flex items-center gap-2">
<span className="h-[3px] w-6 rounded bg-[#0a0a0a]" />
<p className="text-[11px] font-bold tracking-[0.25em] text-neutral-500">
KYUSHU PEOPLE &amp; SHOPS
</p>
</div>
<h1 className="mt-1.5 text-[26px] leading-tight font-extrabold tracking-tight">
九州の人と店のマップ
</h1>
<p className="mt-1 text-sm text-neutral-500">
{(() => { const h = new Date().getHours(); return h < 5 ? '夜更かしの九州散歩。' : h < 11 ? 'おはよう、九州。' : h < 17 ? '今日の九州、どこ行く？' : h < 22 ? '夕方の九州もいい。' : '夜の九州、静かだね。'; })()}
BOKUが取材したつくり手と店、{PLACES.length}件掲載中。
</p>
<div className="mt-3 flex flex-wrap gap-2">
<label className="flex flex-1 items-center gap-2 rounded-full border border-neutral-300 bg-white px-3.5 py-2">
<Search size={15} className="shrink-0 text-neutral-400" />
<input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="店名・人・市で探す" className="w-full bg-transparent text-sm outline-none" />
{query && <button onClick={() => setQuery('')} aria-label="検索をクリア"><X size={15} className="text-neutral-400" /></button>}
</label>
<button onClick={shuffle} disabled={shuffling} className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#0a0a0a] px-3.5 py-2 text-sm font-bold ${shuffling ? 'bg-[#0a0a0a] text-white' : ''}`}>
<Shuffle size={15} className={shuffling ? 'animate-spin' : ''} /> {shuffling ? '選んでる…' : '今日の一軒'}
</button>
</div>
<div className="mt-3 flex gap-2 overflow-x-auto pb-1">
{PREFECTURES.map((pref) => (
<button
key={pref}
onClick={() => {
play('chip'); buzz(8);
setPrefecture(pref);
setSelectedId(null);
const dest = PREF_CENTER[pref];
if (dest) { play('whoosh'); mapRef.current?.flyTo({ ...dest, pitch: 0, bearing: 0, duration: 1200, curve: 1.5, essential: true }); }
places.forEach((_, i) => setTimeout(() => play('land', i), 350 + i * 70));
}}
className={chip(prefecture === pref)}
>
{pref}{pref !== 'すべて' && <span className="ml-1 opacity-50">{PLACES.filter((p) => p.prefecture === pref).length}</span>}
</button>
))}
</div>
<div className="mt-2 flex items-center gap-2 overflow-x-auto pb-1">
{CATEGORIES.map((cat) => (
<button key={cat} onClick={() => { play('chip'); buzz(8); setCategory(cat); }} className={chip(category === cat)}>
{cat}
</button>
))}
<button onClick={() => { play('chip'); buzz(8); setSavedOnly((v) => !v); }} className={chip(savedOnly)}>
<Bookmark size={13} className="mr-1 inline" />保存{saved.length ? ` ${saved.length}` : ''}
</button>
<button
onClick={locate}
className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full bg-neutral-200 px-3.5 py-1.5 text-sm font-bold text-[#0a0a0a]"
>
<LocateFixed size={15} /> {locating? '取得中…': myPos? '近い順': '現在地から近い順'}
</button>
</div>
</div>

<div className="relative h-[42dvh] shrink-0">
<div id="boku-map" className="h-full w-full" />
{selected && (
<div
key={selected.id}
onPointerMove={(e) => {
const r = e.currentTarget.getBoundingClientRect();
const rx = ((e.clientY - r.top) / r.height - 0.5) * -7;
const ry = ((e.clientX - r.left) / r.width - 0.5) * 9;
e.currentTarget.style.transform = `perspective(700px) rotateX(${rx}deg) rotateY(${ry}deg)`;
}}
onPointerLeave={(e) => { e.currentTarget.style.transform = ''; }}
className="boku-card absolute right-3 bottom-3 left-3 z-[500] rounded-2xl bg-white p-4 shadow-xl sm:right-auto sm:w-80">
<button
onClick={() => { play('close'); setSelectedId(null); }}
className="absolute top-3 right-3 text-neutral-400"
aria-label="閉じる"
>
<X size={18} />
</button>
<span className="inline-block rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-bold text-neutral-600">
{selected.prefecture}・{selected.city} / {selected.category}
</span>
<span className="boku-stamp" aria-hidden="true">BOKU</span>
<h2 className="mt-2 text-xl font-extrabold tracking-tight">{selected.name}</h2>
{selected.person && (
<p className="mt-0.5 text-sm font-bold text-neutral-500">{selected.person}</p>
)}
<p className="mt-2 text-sm leading-relaxed text-neutral-600">{selected.note}</p>
{selected.hours && (
<p className="mt-1.5 flex items-center gap-1.5 text-xs font-bold text-neutral-500">
<Clock size={13} /> {selected.hours}
</p>
)}
<div className="mt-3 flex gap-2">
{selected.instagram && (
<a
href={`https://www.instagram.com/${selected.instagram}/`}
target="_blank"
rel="noreferrer"
className="inline-flex items-center gap-1.5 rounded-full bg-[#0a0a0a] px-3.5 py-1.5 text-xs font-bold text-white"
>
<Instagram size={14} /> @{selected.instagram} →
</a>
)}
<button
onClick={(e) => toggleSave(selected.id, e)}
className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold ${saved.includes(selected.id) ? 'bg-[#0a0a0a] text-white' : 'border border-neutral-300'}`}
>
<Bookmark size={14} /> {saved.includes(selected.id) ? '保存済み' : '保存'}
</button>
<a
href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${selected.name} ${selected.city}`)}`}
target="_blank"
rel="noreferrer"
className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-3.5 py-1.5 text-xs font-bold"
>
<Navigation size={14} /> 行く
</a>
<button
onClick={() => share(selected)}
className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-3.5 py-1.5 text-xs font-bold"
>
<Share2 size={14} /> シェア
</button>
</div>
</div>
)}
</div>

<section className="max-h-[34%] overflow-y-auto bg-neutral-100 px-5 py-3">
{places.length === 0? (
<p className="py-6 text-center text-sm font-bold text-neutral-500">
{savedOnly ? '保存した店はまだない。気になる店を保存してみて。' : prefecture !== 'すべて' && PLACES.every((p) => p.prefecture !== prefecture) ? `${prefecture}はまだ取材前。これから増やしていく。` : '条件に合う店はまだない。これから増やしていく。'}
</p>
): (
<ul key={`${prefecture}-${category}-${savedOnly}-${query}`} className="divide-y divide-neutral-200">
{places.map((place, idx) => (
<li key={place.id} className="boku-row" style={{ animationDelay: `${Math.min(idx, 12) * 40}ms` }}>
<button
onClick={() => focusPlace(place)}
className="flex w-full items-center gap-3 py-3 text-left"
>
<span
className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-white ${
place.id === selectedId? 'bg-neutral-500': 'bg-[#0a0a0a]'
}`}
>
{place.name.charAt(0)}
</span>
<span className="min-w-0">
<span className="block truncate font-extrabold tracking-tight">
{place.name}
</span>
<span className="block text-xs text-neutral-500">
{place.prefecture}・{place.city}
{place.person? ` / ${place.person}`: ''} / {place.category}
</span>
</span>
{place.dist!= null && (
<span className="ml-auto shrink-0 text-xs font-bold text-neutral-500">
{place.dist < 1
? `${Math.round(place.dist * 1000)}m`
: `${place.dist.toFixed(1)}km`}
</span>
)}
{saved.includes(place.id) && <Bookmark size={15} className="shrink-0 fill-[#0a0a0a] text-[#0a0a0a]" />}
<MapPin size={16} className="shrink-0 text-neutral-400" />
</button>
</li>
))}
</ul>
)}
<button
onClick={() => { play('pop'); buzz(10); setShowRequest(true); }}
className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-[#0a0a0a] py-3 text-sm font-bold text-white"
>
<Plus size={16} /> おすすめの店・人をリクエストする
</button>
<p className="pt-3 pb-4 text-center text-[11px] text-neutral-400">
ピンの位置はおおよその目安です
</p>
</section>

{showRequest && <RequestModal onClose={() => setShowRequest(false)} />}
</div>
);
}

function RequestModal({ onClose}) {
const [name, setName] = useState('');
const [prefecture, setPrefecture] = useState('福岡');
const [reason, setReason] = useState('');
const [from, setFrom] = useState('');
const [copied, setCopied] = useState(false);

const text = [
'',
`店・人の名前：${name || '（未入力）'}`,
`県：${prefecture}`,
`おすすめの理由：${reason || '（未入力）'}`,
from? ` from：${from}`: null,
]
.filter(Boolean)
.join('\n');

const copy = async () => {
await navigator.clipboard.writeText(text);
setCopied(true);
};

const input =
'w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0a0a0a]';

return (
<div className="boku-backdrop fixed inset-0 z-[1000] flex items-end justify-center bg-black/50 sm:items-center">
<div className="boku-modal max-h-[92%] w-full max-w-md overflow-y-auto rounded-t-3xl bg-[#fafafa] p-5 sm:rounded-3xl">
<div className="flex items-start justify-between">
<div>
<div className="flex items-center gap-2">
<span className="h-[3px] w-6 rounded bg-[#0a0a0a]" />
<p className="text-[11px] font-bold tracking-[0.25em] text-neutral-500">REQUEST</p>
</div>
<h2 className="mt-1.5 text-xl font-extrabold tracking-tight">
おすすめの店・人を教えて
</h2>
<p className="mt-1 text-sm text-neutral-500">
九州で「この人・この店、いいよ」という出会いを募集しています。自薦も歓迎。
</p>
</div>
<button onClick={onClose} className="text-neutral-400" aria-label="閉じる">
<X size={20} />
</button>
</div>

<div className="mt-4 space-y-3">
<label className="block">
<span className="mb-1 block text-xs font-bold text-neutral-500">店・人の名前</span>
<input
className={input}
value={name}
onChange={(e) => setName(e.target.value)}
placeholder="例：○○珈琲 / △△さん"
/>
</label>
<label className="block">
<span className="mb-1 block text-xs font-bold text-neutral-500">県</span>
<select
className={input}
value={prefecture}
onChange={(e) => setPrefecture(e.target.value)}
>
{PREFECTURES.filter((p) => p!== 'すべて').map((p) => (
<option key={p}>{p}</option>
))}
</select>
</label>
<label className="block">
<span className="mb-1 block text-xs font-bold text-neutral-500">おすすめの理由</span>
<textarea
className={input}
rows={3}
value={reason}
onChange={(e) => setReason(e.target.value)}
placeholder="どこが好きか、どんな人か、一言で"
/>
</label>
<label className="block">
<span className="mb-1 block text-xs font-bold text-neutral-500">
あなたの名前・Instagram（任意）
</span>
<input
className={input}
value={from}
onChange={(e) => setFrom(e.target.value)}
placeholder="@your_account"
/>
</label>
</div>

<div className="mt-4 rounded-2xl bg-neutral-100 p-3.5">
<p className="text-[11px] font-bold tracking-widest text-neutral-500">送信文プレビュー</p>
<pre className="mt-1.5 font-sans text-sm whitespace-pre-wrap text-neutral-700">{text}</pre>
</div>

<div className="mt-4 flex gap-2">
<button
onClick={copy}
className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#0a0a0a] py-3 text-sm font-bold"
>
{copied? <Check size={16} />: <Copy size={16} />}
{copied? 'コピーした': '文章をコピー'}
</button>
<a
href="https://www.instagram.com/boku_magazine/"
target="_blank"
rel="noreferrer"
className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0a0a0a] py-3 text-sm font-bold text-white"
>
<Instagram size={16} /> DMで送る →
</a>
</div>
<p className="mt-2.5 text-center text-[11px] text-neutral-400">
文章をコピーして、@boku_magazine のDMに貼って送ってください
</p>
</div>
</div>
);
}
