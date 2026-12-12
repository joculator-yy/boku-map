import { useEffect, useMemo, useRef, useState } from 'react';
import { Map as MapLibreMap, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

setWorkerUrl(workerUrl);
import { Check, Copy, Instagram, LocateFixed, MapPin, Plus, Share2, X } from 'lucide-react';
import { PLACES, PREFECTURES } from './data.js';

const KYUSHU_CENTER = [130.9, 32.6]; // [lng, lat]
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
  const [selectedId, setSelectedId] = useState(null);
  const [myPos, setMyPos] = useState(null);
  const [locating, setLocating] = useState(false);
  const [showRequest, setShowRequest] = useState(false);
  const mapRef = useRef(null);
  const markersRef = useRef({});

  const places = useMemo(() => {
    let list = PLACES.filter(
      (p) =>
        (prefecture === 'すべて' || p.prefecture === prefecture) &&
        (category === 'すべて' || p.category === category)
    );
    if (myPos) {
      list = [...list]
        .map((p) => ({ ...p, dist: distanceKm(myPos, p) }))
        .sort((a, b) => a.dist - b.dist);
    }
    return list;
  }, [prefecture, category, myPos]);

  const selected = PLACES.find((p) => p.id === selectedId) || null;

  useEffect(() => {
    if (mapRef.current) return;
    const map = new MapLibreMap({
      container: 'boku-map',
      style: 'https://tiles.openfreemap.org/styles/positron',
      center: KYUSHU_CENTER,
      zoom: 6.4,
      attributionControl: { compact: true },
    });
    map.addControl(new NavigationControl({ showCompass: false }), 'bottom-right');
    map.on('load', () => map.resize());
    setTimeout(() => map.resize(), 300);
    mapRef.current = map;
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    Object.values(markersRef.current).forEach((m) => m.remove());
    markersRef.current = {};
    places.forEach((place) => {
      const el = document.createElement('button');
      el.className = `boku-pin${place.id === selectedId ? ' active' : ''}`;
      el.textContent = place.name.charAt(0);
      el.setAttribute('aria-label', place.name);
      el.addEventListener('click', () => setSelectedId(place.id));
      markersRef.current[place.id] = new Marker({ element: el })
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

  const focusPlace = (place) => {
setSelectedId(place.id);
mapRef.current?.flyTo([place.lat, place.lng], 12, { duration: 0.8});
};

const locate = () => {
if (!navigator.geolocation) return;
setLocating(true);
navigator.geolocation.getCurrentPosition(
(pos) => {
const here = { lat: pos.coords.latitude, lng: pos.coords.longitude};
setMyPos(here);
setLocating(false);
mapRef.current?.flyTo([here.lat, here.lng], 10, { duration: 0.8});
},
() => setLocating(false),
{ timeout: 8000}
);
};

const share = async (place) => {
const text = place
? `BOKU MAP｜${place.name}（${place.prefecture}・${place.city}）`
: 'BOKU MAP｜九州の人と店のマップ';
const url = window.location.href;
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

const chip = (active) =>
`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-bold transition ${
active
? 'bg-[#0a0a0a] text-white'
: 'border border-neutral-300 bg-white text-neutral-500'
}`;

return (
<div className="flex h-full flex-col bg-[#fafafa] text-[#0a0a0a]">
<header className="flex items-center justify-between bg-[#0a0a0a] px-5 py-3 text-white">
<p className="text-lg font-extrabold tracking-tight">BOKU MAP</p>
<div className="flex items-center gap-2">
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
BOKUが取材した、九州のつくり手と店。{PLACES.length}件掲載中。
</p>
<div className="mt-3 flex gap-2 overflow-x-auto pb-1">
{PREFECTURES.map((pref) => (
<button
key={pref}
onClick={() => {
setPrefecture(pref);
setSelectedId(null);
}}
className={chip(prefecture === pref)}
>
{pref}
</button>
))}
</div>
<div className="mt-2 flex items-center gap-2 overflow-x-auto pb-1">
{CATEGORIES.map((cat) => (
<button key={cat} onClick={() => setCategory(cat)} className={chip(category === cat)}>
{cat}
</button>
))}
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
<div className="absolute right-3 bottom-3 left-3 z-[500] rounded-2xl bg-white p-4 shadow-xl sm:right-auto sm:w-80">
<button
onClick={() => setSelectedId(null)}
className="absolute top-3 right-3 text-neutral-400"
aria-label="閉じる"
>
<X size={18} />
</button>
<span className="inline-block rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-bold text-neutral-600">
{selected.prefecture}・{selected.city} / {selected.category}
</span>
<h2 className="mt-2 text-xl font-extrabold tracking-tight">{selected.name}</h2>
{selected.person && (
<p className="mt-0.5 text-sm font-bold text-neutral-500">{selected.person}</p>
)}
<p className="mt-2 text-sm leading-relaxed text-neutral-600">{selected.note}</p>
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
条件に合う店はまだない。これから増やしていく。
</p>
): (
<ul className="divide-y divide-neutral-200">
{places.map((place) => (
<li key={place.id}>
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
<MapPin size={16} className="shrink-0 text-neutral-400" />
</button>
</li>
))}
</ul>
)}
<button
onClick={() => setShowRequest(true)}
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
<div className="fixed inset-0 z-[1000] flex items-end justify-center bg-black/50 sm:items-center">
<div className="max-h-[92%] w-full max-w-md overflow-y-auto rounded-t-3xl bg-[#fafafa] p-5 sm:rounded-3xl">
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
