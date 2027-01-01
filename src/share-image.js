// シェア画像（遅延読み込み）: Canvasで1080x1920を描く。外部送信なし。
import { PLACES } from './data.js';

function truncateToWidth(ctx, text, maxWidth) {
  let t = String(text || '');
  if (ctx.measureText(t).width <= maxWidth) return t;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxWidth) t = t.slice(0, -1);
  return `${t}…`;
}
export async function makeShareImage({ title, subtitle, places, numbered = true, progress = null, outline = [], polygons = {} }) {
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
  outline.forEach(([lng, lat], i) => {
    const [x, y] = proj({ lng, lat });
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,.62)'; ctx.fill();
  if (progress?.visitedPrefs) {
    // 訪れた県だけ暖色に色づく（輪郭でクリップ済みの範囲内）
    Object.entries(polygons).forEach(([pref, poly]) => {
      ctx.beginPath();
      poly.forEach(([lng, lat], i) => { const [x, y] = proj({ lng, lat }); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
      ctx.closePath();
      if (progress.visitedPrefs.has(pref)) { ctx.fillStyle = 'rgba(194,94,30,.34)'; ctx.fill(); }
      ctx.strokeStyle = 'rgba(140,132,116,.55)'; ctx.lineWidth = 2; ctx.stroke();
    });
  }
  ctx.beginPath();
  outline.forEach(([lng, lat], i) => {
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
  // 人の顔を主役に: 店主写真（ベータはイメージ写真）を丸く置く
  const faceImgs = {};
  try {
    const photos = (await import('./owner-photos.js')).OWNER_PHOTOS || {};
    await Promise.all(places.map((pl) => new Promise((resolve) => {
      const src = pl.ownerPhoto || photos[pl.id];
      if (!src) return resolve();
      const img = new Image(); img.onload = () => { faceImgs[pl.id] = img; resolve(); }; img.onerror = resolve; img.src = src;
    })));
  } catch { /* 顔が読めなければ番号だけ */ }
  // 店リスト（顔・店名・場所と店主・ひとこと）
  const listTop = mapY + mapH + 56;
  const footerY = H - 84;
  const avail = footerY - 56 - listTop;
  const rowH = Math.min(236, avail / Math.max(places.length, 1));
  const showQuote = rowH >= 118;
  places.forEach((pl, i) => {
    const y = listTop + i * rowH;
    const cy = y + rowH / 2;
    const faceY = cy - (showQuote ? rowH * 0.14 : 0);
    const face = faceImgs[pl.id];
    if (face) {
      ctx.save(); ctx.beginPath(); ctx.arc(M + 32, faceY, 32, 0, Math.PI * 2); ctx.clip();
      ctx.drawImage(face, M, faceY - 32, 64, 64); ctx.restore();
      ctx.strokeStyle = '#0a0a0a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(M + 32, faceY, 32, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#0a0a0a'; ctx.beginPath(); ctx.arc(M + 54, faceY + 24, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.font = font(800, 20); ctx.textAlign = 'center';
      ctx.fillText(numbered ? String(i + 1) : '★', M + 54, faceY + 25);
    } else {
      ctx.fillStyle = '#0a0a0a';
      ctx.beginPath(); ctx.arc(M + 28, faceY, 28, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.font = font(800, 32); ctx.textAlign = 'center';
      ctx.fillText(numbered ? String(i + 1) : '★', M + 28, faceY + 1);
    }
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
  const credits = [...new Set(places.map((pl) => pl.photoCredit).filter((c) => c && c !== 'イメージ写真'))];
  ctx.fillStyle = '#737373'; ctx.font = font(700, 26);
  ctx.fillText(truncateToWidth(ctx, credits.length ? `写真：${credits.join('／')}` : '店主写真はイメージ写真です', W - M * 2), M, footerY - 44);
  ctx.fillStyle = '#a3a3a3'; ctx.font = font(700, 27);
  ctx.fillText('BETA版 — 掲載店は架空です', M, footerY);
  ctx.textAlign = 'right';
  ctx.fillText('joculator-yy.github.io/boku-map', W - M, footerY);
  ctx.textAlign = 'left';
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}
