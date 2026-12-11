// Coins (made up) and the ad renderer. Every ad is drawn live in a canvas so any coin can land on any board.
export const COINS = [
  { t: 'GOOSE',  name: 'Goose',        line: 'Honk if you’re holding.',     bg: '#02489c', fg: '#ffffff', art: 'goose' },
  { t: 'CHONK',  name: 'Chonk',        line: 'Big cat energy.',              bg: '#d63266', fg: '#ffffff', art: 'chonk' },
  { t: 'PIGEON', name: 'Pigeon',       line: 'Lives here. Pays no rent.',    bg: '#ec630f', fg: '#160800', art: 'pigeon' },
  { t: 'SNAIL',  name: 'Snail',        line: 'Slow is a strategy.',          bg: '#fae259', fg: '#1b1600', art: 'snail' },
  { t: 'CLAW',   name: 'Claw',         line: 'Pinch the dip.',               bg: '#b2ddc5', fg: '#06170f', art: 'claw' },
  { t: 'MOTH',   name: 'Moth',         line: 'Drawn to green candles.',      bg: '#000403', fg: '#fff4e6', art: 'moth' },
  { t: 'FROG',   name: 'Frog',         line: 'Jump in.',                     bg: '#b21c0e', fg: '#ffffff', art: 'frog' },
  { t: 'EGG',    name: 'Egg',          line: 'Something’s hatching.',        bg: '#aae1f7', fg: '#06121c', art: 'egg' },
  { t: 'OTTER',  name: 'Otter',        line: 'Hold hands. Hold bags.',       bg: '#04444b', fg: '#ffffff', art: 'otter' },
];
export const HOUSE = { t: 'BILLBOARD', name: 'Billboard', line: 'This ad paid for itself.', bg: '#f19530', fg: '#1b0f04', art: 'house' };
export const byTicker = (t) => [...COINS, HOUSE].find((c) => c.t === String(t || '').toUpperCase().replace(/^\$/, ''));

// Stable fake numbers per coin (simulated, behind the Preview badge)
export function seeded(str) { let h = 2166136261; for (const ch of str) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; }; }
export function statsFor(coin) {
  const r = seeded(coin.t);
  const trades = Math.round(1800 + r() * 14000);
  const fees = Math.round(trades * (0.9 + r() * 1.8));
  const spent = Math.round(fees * 0.8 * 0.92);
  const flips = Math.round(spent / 0.26);
  const imps = Math.round(flips * (14 + r() * 10));
  return { trades, fees, spent, flips, imps };
}

const DISPLAY = '"Sofia Sans Extra Condensed"';
const BODY = '"Sofia Sans"';
export const fontsReady = Promise.all([
  document.fonts.load(`800 100px ${DISPLAY}`), document.fonts.load(`700 40px ${BODY}`), document.fonts.load(`600 20px ${BODY}`),
]).catch(() => {});

// Ad art from Flow lives in assets/ads/<key>.jpg. Missing files fall back to a type-only ad.
const artCache = new Map();
export function loadArt(src) {
  if (!src) return Promise.resolve(null);
  if (artCache.has(src)) return artCache.get(src);
  const p = new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  artCache.set(src, p); return p;
}
// Flow ad art that exists in assets/ads (keeps missing files from 404ing)
export const ART = new Set(['goose', 'chonk', 'pigeon', 'snail', 'claw', 'moth', 'frog', 'egg', 'otter', 'house']);
export const artSrc = (coin) => coin.img || (coin.art && ART.has(coin.art) ? `assets/ads/${coin.art}.jpg` : null);

function fitText(ctx, text, maxW, maxSize, weight, family) {
  let s = maxSize; ctx.font = `${weight} ${s}px ${family}`;
  const w = ctx.measureText(text).width; if (w > maxW) s = Math.floor(s * maxW / w);
  ctx.font = `${weight} ${s}px ${family}`; return s;
}
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }

// Draws one ad. Landscape boards get the classic poster layout; portrait faces stack.
export function drawAd(ctx, W, H, coin, art, opts = {}) {
  const { trades } = opts;
  ctx.save(); ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = coin.bg; ctx.fillRect(0, 0, W, H);
  const land = W / H > 1.25;
  const pad = Math.round(Math.min(W, H) * (land ? 0.085 : 0.07));
  const isLogo = art && coin.img; // a pasted coin's own logo

  if (art && !isLogo) { // Flow art: full-bleed, subject sits right
    const s = Math.max(W / art.width, H / art.height); const dw = art.width * s, dh = art.height * s;
    const ax = land ? W - dw : (W - dw) * 0.72; ctx.drawImage(art, ax, land ? (H - dh) * 0.5 : H - dh, dw, dh);
  } else if (isLogo) { // logo: big rounded square, right side, soft shadow
    const sz = land ? H * 0.7 : W * 0.66; const x = land ? W - pad - sz : (W - sz) / 2; const y = land ? (H - sz) / 2 : pad * 1.2;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = sz * 0.12; ctx.shadowOffsetY = sz * 0.04;
    const r = sz * 0.16; ctx.beginPath(); ctx.roundRect(x, y, sz, sz, r); ctx.fillStyle = shade(coin.bg, 0.8); ctx.fill(); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, sz, sz, r); ctx.clip();
    const s = Math.max(sz / art.width, sz / art.height); ctx.drawImage(art, x + (sz - art.width * s) / 2, y + (sz - art.height * s) / 2, art.width * s, art.height * s); ctx.restore();
  } else { // type-only: a giant cropped glyph as the picture
    ctx.save(); ctx.fillStyle = shade(coin.bg, coin.bg === '#121212' ? 2.2 : 0.86);
    const g = coin.t[0]; const gs = H * (land ? 1.5 : 0.9); ctx.font = `800 ${gs}px ${DISPLAY}`; ctx.textBaseline = 'alphabetic';
    const gw = ctx.measureText(g).width; ctx.fillText(g, land ? W - gw * 0.92 : W - gw * 0.85, land ? H * 1.08 : H * 0.66); ctx.restore();
  }

  ctx.fillStyle = coin.fg; ctx.textBaseline = 'alphabetic';
  const tick = '$' + coin.t;
  if (land) {
    const maxW = W * (art ? 0.52 : 0.62);
    const ts = fitText(ctx, tick, maxW, H * 0.5, 800, DISPLAY);
    const base = pad + ts * 0.78; ctx.fillText(tick, pad - ts * 0.02, base);
    const ls = fitText(ctx, coin.line, maxW, H * 0.1, 700, BODY);
    ctx.fillText(coin.line, pad, base + ls * 1.45);
    if (trades) { ctx.globalAlpha = 0.78; ctx.font = `600 ${Math.round(H * 0.052)}px ${BODY}`; ctx.fillText(`Paid for by ${trades.toLocaleString('en-US')} trades`, pad, H - pad * 0.85); }
  } else {
    const maxW = W - pad * 2;
    const ts = fitText(ctx, tick, maxW, H * 0.2, 800, DISPLAY);
    const ls = fitText(ctx, coin.line, maxW, H * 0.055, 700, BODY);
    const top = pad + ts * 0.78; ctx.fillText(tick, pad - ts * 0.02, top);
    ctx.font = `700 ${ls}px ${BODY}`; ctx.fillText(coin.line, pad, top + ls * 1.5);
    if (trades) { ctx.globalAlpha = 0.78; ctx.font = `600 ${Math.round(H * 0.03)}px ${BODY}`; ctx.fillText(`Paid for by ${trades.toLocaleString('en-US')} trades`, pad, H - pad * 0.9); }
  }
  ctx.restore();
}

// Turn any string into a stable colour pair for pasted coins
export function paletteFor(str) {
  const pals = [['#2340ff', '#fff'], ['#ff4fa3', '#1a0610'], ['#ff6a13', '#170800'], ['#ffe14a', '#1b1600'], ['#9ff0cf', '#06170f'], ['#e8322b', '#fff'], ['#9fd3ff', '#06121c'], ['#0e7c72', '#fff'], ['#f4efe6', '#111']];
  const r = seeded(str)(); return pals[Math.floor(r * pals.length)];
}
