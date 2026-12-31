import { useEffect, useRef, useState } from 'react';
import { AtSign, Check, Copy, Instagram, X } from 'lucide-react';
import { PREFECTURES } from './data.js';

const BOKU_INSTAGRAM_URL = 'https://www.instagram.com/boku_magazine/';

export default function RequestModal({ onClose, onRequest, onTap }) {
const DRAFT_KEY = 'boku-map-recommend-draft';
const loadDraft = () => {
  try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}') || {}; } catch { return {}; }
};
const [draft] = useState(loadDraft);
const [name, setName] = useState(draft.name || '');
const [prefecture, setPrefecture] = useState(draft.prefecture || '');
const REASON_CHIPS = ['人柄がいい', '仕事が丁寧', '会いに行きたくなる', '街に欠かせない', '自薦です'];
const [selectedReasons, setSelectedReasons] = useState(() => Array.isArray(draft.selectedReasons) ? draft.selectedReasons.filter((x) => REASON_CHIPS.includes(x)) : String(draft.reason || '').split('。').map((x) => x.trim()).filter((x) => REASON_CHIPS.includes(x)));
const [reason, setReason] = useState(() => String(draft.reason || '').split('。').map((x) => x.trim()).filter((x) => x && !REASON_CHIPS.includes(x)).join('。'));
const [from, setFrom] = useState(draft.from || '');
const [moreOpen, setMoreOpen] = useState(Boolean(draft.prefecture || draft.from));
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
const displayName = igAccount || name.trim();
const cleanName = displayName;
const reasonText = [...selectedReasons, reason.trim().replace(/。+$/, '')].filter(Boolean).join('。');
const text = [
'BOKU MAPに載せてほしい人・店',
`名前：${cleanName || '（未入力）'}`,
prefecture ? `県：${prefecture}` : null,
reasonText ? `推し理由：${reasonText}` : null,
from.trim() ? `from：${from.trim()}` : null,
'@boku_magazine',
].filter(Boolean).join('\n');

// 入力途中でも失われない：自動保存（送信後は消す）
useEffect(() => {
  if (sentRef.current) return;
  try {
    if (name || prefecture || reason || from || selectedReasons.length) {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ name, prefecture, reason, selectedReasons, from }));
    } else {
      localStorage.removeItem(DRAFT_KEY);
    }
  } catch { /* private mode etc. */ }
}, [name, prefecture, reason, selectedReasons, from]);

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
<div className="boku-modal boku-request-modal max-h-[92%] w-full max-w-md overflow-y-auto bg-[#f6f3ec] px-6 pt-5 pb-7" role="dialog" aria-modal="true" aria-label="この人、いいよって誰？" onClick={(e) => e.stopPropagation()}>
<div className="flex items-start justify-between gap-4">
<div className="pt-3">
<h2 className="text-[26px] leading-snug font-extrabold tracking-tight">この人、いいよって誰？</h2>
<p className="mt-2.5 text-sm leading-relaxed font-bold text-neutral-500">名前だけでもOK。<br />店でも、人でも。自薦も歓迎。</p>
</div>
<button onClick={onClose} className="boku-rec-close" aria-label="閉じる"><X size={22} /></button>
</div>

<div className="mt-7">
<input
  id="boku-request-name"
  ref={nameRef}
  className={`${lineInput} boku-rec-name ${nameError ? 'is-error' : ''}`}
  value={name}
  onChange={(e) => { const v = e.target.value; const m = v.trim().match(/instagram\.com\/([A-Za-z0-9_.]{2,30})\/?(?:\?.*)?$/); setName(m ? `@${m[1].replace(/\.$/, '')}` : v); setNameError(false); setCopied(false); }}
  onKeyDown={onNameKey}
  placeholder="○○珈琲 / △△さん"
  aria-label="人・店の名前"
  aria-invalid={nameError}
  autoComplete="off"
/>
{nameError && <span className="mt-2 block text-xs font-bold text-[#9a4a12]">名前を入れてね</span>}
{igAccount && name.trim() !== igAccount && <span className="mt-2 block text-xs font-bold text-neutral-500">{igAccount} として紹介するね</span>}
</div>

<div className="mt-6 flex flex-wrap gap-2" aria-label="推し理由">
{REASON_CHIPS.map((chipText) => {
const active = selectedReasons.includes(chipText);
return (
<button key={chipText} type="button" aria-pressed={active} onClick={() => { onTap?.(); setSelectedReasons((r) => (r.includes(chipText) ? r.filter((x) => x !== chipText) : [...r, chipText])); }} className={`boku-rec-chip ${active ? 'is-active' : ''}`}>{chipText}</button>
);
})}
</div>

<div className="mt-5">
<button type="button" aria-expanded={moreOpen} onClick={() => { onTap?.(); setMoreOpen((v) => !v); }} className="boku-rec-more-toggle">
{moreOpen ? '−' : '＋'} 県・一言・あなたの名前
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
<label className="block">
<span className="boku-rec-label">一言</span>
<textarea className={`${lineInput} boku-rec-sub resize-none`} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="どんな人か、一言で" aria-label="一言" />
</label>
<label className="block">
<span className="boku-rec-label">あなたの名前・Instagram</span>
<input className={`${lineInput} boku-rec-sub`} value={from} onChange={(e) => setFrom(e.target.value)} placeholder="@your_account" aria-label="あなたの名前・Instagram" autoComplete="off" />
</label>
{cleanName && (
<p className="boku-rec-sentence">「{cleanName}{reasonText ? `、${reasonText}` : ''}。」</p>
)}
</div>
)}
</div>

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
<div className="boku-rec-actions mt-8">
{cleanName ? (
<button type="button" onClick={openThreads} disabled={sentRef.current} className="boku-rec-hero">
<AtSign size={16} /> Threadsで紹介する →
</button>
) : (
<p className="boku-rec-hero is-empty" aria-live="polite">名前を入れると紹介できる</p>
)}
<div className="mt-3 flex items-center justify-center gap-7">
<button type="button" onClick={copy} className="boku-rec-quiet">
{copied ? <Check size={15} /> : <Copy size={15} />}
{copied ? 'コピーした' : copyFailed ? 'コピーできなかった' : 'コピー'}
</button>
<a href={BOKU_INSTAGRAM_URL} target="_blank" rel="noreferrer" onClick={(e) => { if (!requireName()) { e.preventDefault(); return; } countOnce(); finishWithThanks(); }} className="boku-rec-quiet">
<Instagram size={15} /> Instagram DM
</a>
</div>
</div>
</div>
</div>
);
}
