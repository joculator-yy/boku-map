// Mobile: native app first, web fallback. Desktop keeps new tab.
// Threads/TikTok: no stable public scheme relied on; https universal
// links are left to the OS (app when installed).
const isMobile = () => /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '')
  || (navigator.maxTouchPoints > 1 && /Macintosh/i.test(navigator.userAgent || ''));
function mediaId(code) {
  const a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  let id = 0n;
  for (const ch of code) { const n = a.indexOf(ch); if (n < 0) return ''; id = id * 64n + BigInt(n); }
  return id.toString();
}
export function appUrlFor(webUrl) {
  try {
    const u = new URL(webUrl);
    if (/(^|\.)instagram\.com$/.test(u.hostname)) {
      const post = u.pathname.match(/^\/(?:p|reel|tv)\/([A-Za-z0-9_-]+)/);
      if (post) { const id = mediaId(post[1]); return id ? `instagram://media?id=${id}` : ''; }
      const user = u.pathname.match(/^\/([A-Za-z0-9_.]+)\/?$/);
      if (user) return `instagram://user?username=${user[1]}`;
    }
  } catch { /* web fallback */ }
  return '';
}
export function openSocialLink(event, webUrl) {
  if (!isMobile() || event?.metaKey || event?.ctrlKey || event?.shiftKey || event?.altKey || event?.button > 0) return true;
  const appUrl = appUrlFor(webUrl);
  if (!appUrl) return true;
  event?.preventDefault();
  const off = () => { document.removeEventListener('visibilitychange', vis); window.removeEventListener('pagehide', hide); };
  const timer = setTimeout(() => { off(); if (!document.hidden) window.location.href = webUrl; }, 1400);
  const hide = () => { clearTimeout(timer); off(); };
  const vis = () => { if (document.hidden) hide(); };
  document.addEventListener('visibilitychange', vis);
  window.addEventListener('pagehide', hide);
  window.location.href = appUrl;
  return false;
}
