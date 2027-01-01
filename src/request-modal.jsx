import { useEffect, useRef, useState } from 'react';
import { AtSign, Check, Copy, Instagram, X } from 'lucide-react';
import { PREFECTURES } from './data.js';
import { openSocialLink } from './deep-link.js';

const BOKU_INSTAGRAM_URL = 'https://www.instagram.com/boku_magazine/';

export default function RequestModal({ onClose, onRequest, onTap }) {
const DRAFT_KEY = 'boku-map-recommend-draft';
const loadDraft = () => {
  try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}') || {}; } catch { return {}; }
};
const [draft] = useState(loadDraft);
const MODES = [
  { id: 'shop', label: 'お店を紹介する' },
  { id: 'person', label: '人を紹介する' },
  { id: 'creator', label: 'クリエイターとして参加する' },
  { id: 'hire', label: '撮影・制作を頼む' },
];
const [mode, setMode] = useState(MODES.some((m) => m.id === draft.mode) ? draft.mode : 'shop');
const [name, setName] = useState(draft.name || '');
const [prefecture, setPrefecture] = useState(draft.prefecture || '');
const [area, setArea] = useState(draft.area || '');
const [instagram, setInstagram] = useState(draft.instagram || '');
const CHIPS_BY_MODE = {
  shop: ['雰囲気', 'メニュー', '店主', '空間', 'また行きたい'],
  person: ['人柄がいい', '仕事が丁寧', '会いに行きたくなる', '街に欠かせない', '自薦です'],
  creator: ['写真', 'デザイン', '文章', '映像', 'その他'],
  hire: ['撮影', 'デザイン', '文章', 'イベント', 'その他'],
};
const REASON_CHIPS = CHIPS_BY_MODE[mode];
const ALL_CHIPS = [...new Set(Object.values(CHIPS_BY_MODE).flat())];
const [selectedReasons, setSelectedReasons] = useState(() => Array.isArray(draft.selectedReasons) ? draft.selectedReasons.filter((x) => ALL_CHIPS.includes(x)) : String(draft.reason || '').split('。').map((x) => x.trim()).filter((x) => ALL_CHIPS.includes(x)));
const [reason, setReason] = useState(() => String(draft.reason || '').split('。').map((x) => x.trim()).filter((x) => x && !ALL_CHIPS.includes(x)).join('。'));
const [from, setFrom] = useState(draft.from || '');
const [moreOpen, setMoreOpen] = useState(Boolean(draft.prefecture || draft.area || draft.instagram || draft.from || (draft.mode && draft.mode !== 'shop')));
const [copied, setCopied] = useState(false);
const [prepCopied, setPrepCopied] = useState('');
const [copyFailed, setCopyFailed] = useState(false);
const [nameError, setNameError] = useState(false);
const [thanks, setThanks] = useState(false);
const countedRef = useRef(false);
const sentRef = useRef(false);
const nameRef = useRef(null);

// Instagram URL / @account を貼ったらアカウント名を拾う
const igAccount = (() => {
  const m = name.trim().match(/(?:instagram\.com\/|@)([A-Za-z0-9_.]{2,30})\/?(?:\?.*)?$/);
  return m ? `@${m[1].replace(/\.$/, '')}` : '';
})();
const displayName = mode === 'shop' ? name.trim() : (igAccount || name.trim());
const instagramAccount = (() => {
  const m = instagram.trim().match(/(?:instagram\.com\/|@)?([A-Za-z0-9_.]{2,30})\/?(?:\?.*)?$/);
  return m ? `@${m[1].replace(/\.$/, '')}` : instagram.trim();
})();
const placeText = [prefecture, area.trim()].filter(Boolean).join('・');
const cleanName = displayName;
const modeChips = selectedReasons.filter((x) => REASON_CHIPS.includes(x));
const reasonText = [...modeChips, reason.trim().replace(/。+$/, '')].filter(Boolean).join('。');
const COPY = {
  shop: {
    title: 'おすすめのお店、教えて？', lead: <>店名だけでもOK。<br />雰囲気やメニューで推せる店を。</>,
    nameLabel: '店名', placeholder: '○○珈琲 / △△食堂', chipsLabel: '推し理由',
    oneLabel: '一言', onePlaceholder: '何がよかったか、一言で',
    fromLabel: 'あなたの名前（推薦者として載せてOKなら）', fromPlaceholder: '表示名 / @your_account',
    hero: 'Threadsで紹介する →', empty: '店名を入れると紹介できる', error: '店名を入れてね',
    moreLabel: '県・エリア・一言・Instagram・あなたの名前',
  },
  person: {
    title: 'この人、いいよって誰？', lead: <>名前だけでもOK。<br />自薦も歓迎。</>,
    nameLabel: '人の名前', placeholder: '△△さん / ○○写真室', chipsLabel: '推し理由',
    oneLabel: '一言', onePlaceholder: 'どんな人か、一言で',
    fromLabel: 'あなたの名前（推薦者として載せてOKなら）', fromPlaceholder: '表示名 / @your_account',
    hero: 'Threadsで紹介する →', empty: '名前を入れると紹介できる', error: '名前を入れてね',
    moreLabel: '県・一言・あなたの名前',
  },
  creator: {
    title: 'クリエイター参加する？', lead: <>写真・デザイン・文章・映像。<br />九州で作る人を、BOKUがつなぐ。</>,
    nameLabel: 'あなたの名前・屋号', placeholder: '△△ / ○○写真室', chipsLabel: 'できること',
    oneLabel: 'できること・実績', onePlaceholder: '撮れるもの、作れるもの、実績リンク',
    fromLabel: 'Instagram・連絡先', fromPlaceholder: '@your_account',
    hero: 'Threadsで参加を伝える →', empty: '名前を入れると参加を伝えられる', error: '名前を入れてね',
    moreLabel: '県・一言・連絡先',
  },
  hire: {
    title: '撮影・制作を頼む？', lead: <>店やブランドの撮影・制作を、<br />BOKU経由でクリエイターへ。</>,
    nameLabel: '店・ブランド名', placeholder: '○○珈琲 / △△ブランド', chipsLabel: '頼みたいこと',
    oneLabel: '頼みたいこと・時期', onePlaceholder: '何を、いつ頃までに',
    fromLabel: '連絡先', fromPlaceholder: '@your_account / メール',
    hero: 'Threadsで相談する →', empty: '名前を入れると相談できる', error: '名前を入れてね',
    moreLabel: '県・一言・連絡先',
  },
}[mode];
const text = (mode === 'shop' ? [
'BOKU MAPに載せてほしいお店',
`店名：${cleanName || '（未入力）'}`,
placeText ? `県・エリア：${placeText}` : null,
reasonText ? `推し理由：${reasonText}` : null,
instagramAccount ? `Instagram：${instagramAccount}` : null,
from.trim() ? `推薦者：${from.trim()}（掲載時は「${from.trim()}さんの推薦」と小さく載せてOK）` : null,
'@boku_magazine',
] : mode === 'person' ? [
'BOKU MAPに載せてほしい人・店',
`名前：${cleanName || '（未入力）'}`,
prefecture ? `県：${prefecture}` : null,
reasonText ? `推し理由：${reasonText}` : null,
from.trim() ? `推薦者：${from.trim()}（掲載時は「${from.trim()}さんの推薦」と小さく載せてOK）` : null,
'@boku_magazine',
] : mode === 'creator' ? [
'BOKUのクリエイターとして参加したいです',
`名前：${cleanName || '（未入力）'}`,
prefecture ? `拠点：${prefecture}` : null,
reasonText ? `できること：${reasonText}` : null,
from.trim() ? `連絡先：${from.trim()}` : null,
'九州の店や人の撮影・制作で、声をかけてもらえたら嬉しいです。',
'@boku_magazine',
] : [
'BOKU経由で撮影・制作を相談したいです',
`店・ブランド：${cleanName || '（未入力）'}`,
prefecture ? `県：${prefecture}` : null,
reasonText ? `頼みたいこと：${reasonText}` : null,
from.trim() ? `連絡先：${from.trim()}` : null,
'九州のクリエイターにつないでもらえたら嬉しいです。',
'@boku_magazine',
]).filter(Boolean).join('\n');

// 入力途中でも失われない：自動保存（送信後は消す）
useEffect(() => {
  if (sentRef.current) return;
  try {
    if (name || prefecture || area || instagram || reason || from || selectedReasons.length || mode !== 'shop') {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ mode, name, prefecture, area, instagram, reason, selectedReasons, from }));
    } else {
      localStorage.removeItem(DRAFT_KEY);
    }
  } catch { /* private mode etc. */ }
}, [mode, name, prefecture, area, instagram, reason, selectedReasons, from]);

// 開いた瞬間に名前へフォーカス
useEffect(() => {
  const t = setTimeout(() => nameRef.current?.focus({ preventScroll: true }), 60);
  return () => clearTimeout(t);
}, []);

const countOnce = () => { if (!countedRef.current) { countedRef.current = true; onRequest?.(); } };
const requireName = () => {
  if (cleanName) return true;
  setNameError(true);
  nameRef.current?.focus();
  return false;
};
const finishWithThanks = () => {
  sentRef.current = true;
  try { localStorage.removeItem(DRAFT_KEY); } catch { /* noop */ }
  setThanks(true);
  setTimeout(onClose, 1300);
};
const copy = async () => {
  if (!requireName()) return;
  try {
    await navigator.clipboard.writeText(text);
    setCopied(true); setCopyFailed(false); countOnce();
    sentRef.current = true;
    try { localStorage.removeItem(DRAFT_KEY); } catch { /* noop */ }
  } catch { setCopyFailed(true); }
};
const prepTexts = {
  photo: `はじめまして。BOKU（九州を愉しむマガジン）です。\n${cleanName || '○○'}さんをBOKU MAPで紹介したく、写真の使用について確認させてください。\n・使用したい写真：Instagram投稿／ご提供写真\n・使用範囲：BOKU MAP、Instagram、Threadsでの紹介\n・クレジット表記：ご希望の表記を教えてください\n掲載前に内容を確認いただくことも可能です。ご検討よろしくお願いいたします。`,
  person: `はじめまして。BOKU（九州を愉しむマガジン）です。\n${cleanName || '○○'}さんに伺いたいのですが、九州で「この人、いいよ」と推したい人はいますか？\n・お名前／お店名\n・推す理由を一言\n・その方へBOKUから連絡してもよいか\nBOKU MAPの「推す人」として、許可をいただいてから掲載します。`,
  hours: `はじめまして。BOKU（九州を愉しむマガジン）です。\n${cleanName || '○○'}さんの掲載情報について確認させてください。\n・営業時間\n・定休日\n・臨時休業の告知方法\n・住所／駐車場／公式Instagram\n最終確認日として掲載し、変更があれば直します。よろしくお願いいたします。`,
};
const copyPrep = async (key) => {
  if (!requireName()) return;
  try { await navigator.clipboard.writeText(prepTexts[key]); setPrepCopied(key); onTap?.(); }
  catch { setPrepCopied('failed'); }
};
const threadsUrl = `https://www.threads.com/intent/post?text=${encodeURIComponent(text)}`;
const openThreads = () => {
  if (!requireName()) return;
  onTap?.(); countOnce();
  window.open(threadsUrl, '_blank', 'noreferrer');
  finishWithThanks();
};
const onNameKey = (e) => {
  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
    e.preventDefault();
    openThreads();
  }
};
const lineInput = 'boku-rec-line w-full bg-transparent outline-none';
if (thanks) {
  return (
    <div className="boku-backdrop fixed inset-0 z-[1000] flex items-end justify-center bg-black/50 sm:items-center" onClick={onClose}>
      <div className="boku-modal boku-request-modal boku-rec-thanks w-full max-w-md bg-[#f6f3ec] px-6 py-14 text-center" role="dialog" aria-modal="true" aria-label="ありがとう" onClick={(e) => e.stopPropagation()}>
        <p className="text-[22px] font-extrabold tracking-tight">ありがとう。</p>
        <p className="mt-2 text-sm font-bold text-neutral-500">BOKUが見に行くね。</p>
      </div>
    </div>
  );
}
return (
<div className="boku-backdrop fixed inset-0 z-[1000] flex items-end justify-center bg-black/50 sm:items-center" onClick={onClose}>
<div className="boku-modal boku-request-modal max-h-[92%] w-full max-w-md overflow-y-auto bg-[#f6f3ec] px-6 pt-5 pb-7" role="dialog" aria-modal="true" aria-label={COPY.title} onClick={(e) => e.stopPropagation()}>
<div className="boku-rec-modes" role="group" aria-label="入口を選ぶ">
{MODES.map((m) => (
<button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => { onTap?.(); setMode(m.id); setCopied(false); setNameError(false); if (m.id === 'creator' || m.id === 'hire') setMoreOpen(true); }} className={`boku-rec-mode ${mode === m.id ? 'is-active' : ''}`}>{m.label}</button>
))}
</div>
<div className="flex items-start justify-between gap-4">
<div className="pt-3">
<h2 className="text-[26px] leading-snug font-extrabold tracking-tight">{COPY.title}</h2>
<p className="mt-2.5 text-sm leading-relaxed font-bold text-neutral-500">{COPY.lead}</p>
</div>
<button onClick={onClose} className="boku-rec-close" aria-label="閉じる"><X size={22} /></button>
</div>

<div className="mt-7">
<input
  id="boku-request-name"
  ref={nameRef}
  className={`${lineInput} boku-rec-name ${nameError ? 'is-error' : ''}`}
  value={name}
  onChange={(e) => { const v = e.target.value; const m = v.trim().match(/instagram\.com\/([A-Za-z0-9_.]{2,30})\/?(?:\?.*)?$/); if (mode === 'shop' && m) { setInstagram(`@${m[1].replace(/\.$/, '')}`); setName(''); setMoreOpen(true); } else { setName(m ? `@${m[1].replace(/\.$/, '')}` : v); } setNameError(false); setCopied(false); }}
  onKeyDown={onNameKey}
  placeholder={COPY.placeholder}
  aria-label={COPY.nameLabel}
  aria-invalid={nameError}
  autoComplete="off"
/>
{nameError && <span className="mt-2 block text-xs font-bold text-[#9a4a12]">{COPY.error}</span>}
{mode !== 'shop' && igAccount && name.trim() !== igAccount && <span className="mt-2 block text-xs font-bold text-neutral-500">{igAccount} として紹介するね</span>}
</div>

<div className="mt-6 flex flex-wrap gap-2" aria-label={COPY.chipsLabel}>
{REASON_CHIPS.map((chipText) => {
const active = modeChips.includes(chipText);
return (
<button key={chipText} type="button" aria-pressed={active} onClick={() => { onTap?.(); setSelectedReasons((r) => (r.includes(chipText) ? r.filter((x) => x !== chipText) : [...r, chipText])); }} className={`boku-rec-chip ${active ? 'is-active' : ''}`}>{chipText}</button>
);
})}
</div>

<div className="mt-5">
<button type="button" aria-expanded={moreOpen} onClick={() => { onTap?.(); setMoreOpen((v) => !v); }} className="boku-rec-more-toggle">
{moreOpen ? '−' : '＋'} {COPY.moreLabel}
</button>
{moreOpen && (
<div className="mt-4 space-y-5">
<label className="block">
<span className="boku-rec-label">県</span>
<select className={`${lineInput} boku-rec-sub`} value={prefecture} onChange={(e) => setPrefecture(e.target.value)} aria-label="県">
<option value="">未選択</option>
{PREFECTURES.filter((p) => p !== 'すべて').map((p) => <option key={p}>{p}</option>)}
</select>
</label>
{mode === 'shop' && (
<label className="block">
<span className="boku-rec-label">エリア</span>
<input className={`${lineInput} boku-rec-sub`} value={area} onChange={(e) => setArea(e.target.value)} placeholder="糸島 / 六本松 / 別府駅前" aria-label="エリア" autoComplete="off" />
</label>
)}
<label className="block">
<span className="boku-rec-label">{COPY.oneLabel}</span>
<textarea className={`${lineInput} boku-rec-sub resize-none`} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={COPY.onePlaceholder} aria-label={COPY.oneLabel} />
</label>
{mode === 'shop' && (
<label className="block">
<span className="boku-rec-label">お店のInstagram</span>
<input className={`${lineInput} boku-rec-sub`} value={instagram} onChange={(e) => setInstagram(e.target.value)} placeholder="@shop_account / URL" aria-label="お店のInstagram" autoComplete="off" />
</label>
)}
<label className="block">
<span className="boku-rec-label">{COPY.fromLabel}</span>
<input className={`${lineInput} boku-rec-sub`} value={from} onChange={(e) => setFrom(e.target.value)} placeholder={COPY.fromPlaceholder} aria-label={COPY.fromLabel} autoComplete="off" />
</label>
{(mode === 'shop' || mode === 'person') && cleanName && (
<p className="boku-rec-sentence">「{cleanName}{reasonText ? `、${reasonText}` : ''}。」</p>
)}
</div>
)}
</div>

{(mode === 'shop' || mode === 'person') && (
<details className="boku-rec-prep">
<summary>掲載準備のDM文面をコピー</summary>
<p>自動送信はしないよ。コピーして、自分で送るための文面。</p>
<div>
<button type="button" onClick={() => copyPrep('photo')}>{prepCopied === 'photo' ? 'コピーした' : '写真使用許可'}</button>
<button type="button" onClick={() => copyPrep('person')}>{prepCopied === 'person' ? 'コピーした' : '店主が推す人'}</button>
<button type="button" onClick={() => copyPrep('hours')}>{prepCopied === 'hours' ? 'コピーした' : '営業時間確認'}</button>
</div>
{prepCopied === 'failed' && <p role="status">コピーできなかった。もう一度試してね。</p>}
</details>
)}
<div className="boku-rec-actions mt-8">
{cleanName ? (
<button type="button" onClick={openThreads} disabled={sentRef.current} className="boku-rec-hero">
<AtSign size={16} /> {COPY.hero}
</button>
) : (
<p className="boku-rec-hero is-empty" aria-live="polite">{COPY.empty}</p>
)}
<div className="mt-3 flex items-center justify-center gap-7">
<button type="button" onClick={copy} className="boku-rec-quiet">
{copied ? <Check size={15} /> : <Copy size={15} />}
{copied ? 'コピーした' : copyFailed ? 'コピーできなかった' : 'コピー'}
</button>
<a href={BOKU_INSTAGRAM_URL} target="_blank" rel="noreferrer" onClick={(e) => { if (!requireName()) { e.preventDefault(); return; } openSocialLink(e, BOKU_INSTAGRAM_URL); countOnce(); finishWithThanks(); }} className="boku-rec-quiet">
<Instagram size={15} /> Instagram DM
</a>
</div>
</div>
</div>
</div>
);
}
