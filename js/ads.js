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

// Coin logos (Flow mascot art, square). Loaded up front so every ad can carry its lockup.
export const logoSrc = (coin) => coin.img || (coin.art && ART_KEYS.includes(coin.art) ? `assets/logos/${coin.art}.jpg` : 'assets/logos/house.jpg');
const ART_KEYS = ['goose', 'chonk', 'pigeon', 'snail', 'claw', 'moth', 'frog', 'egg', 'otter', 'house'];
const LOGO = new Map();
function logoImg(src) {
  if (LOGO.has(src)) return LOGO.get(src);
  const im = new Image(); im.decoding = 'async'; im.src = src; LOGO.set(src, im); return im;
}
const logosReady = Promise.all(ART_KEYS.map((k) => new Promise((res) => { const im = logoImg(`assets/logos/${k}.jpg`); if (im.complete) res(); else { im.onload = im.onerror = res; } })));
export const fontsReady = Promise.all([
  document.fonts.load(`800 100px ${DISPLAY}`), document.fonts.load(`700 40px ${BODY}`), document.fonts.load(`600 20px ${BODY}`), logosReady,
]).catch(() => {});

// Ad art from Flow lives in assets/ads/<key>.jpg (21:9 campaign key art, mascot right, clean colour left).
const artCache = new Map();
export function loadArt(src) {
  if (!src) return Promise.resolve(null);
  if (artCache.has(src)) return artCache.get(src);
  const p = new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  artCache.set(src, p); return p;
}
export const ART = new Set(ART_KEYS);
// A coin with no art of its own (a pasted ticker) runs the house campaign: the billboard mascot carries its ticker.
export const artSrc = (coin) => coin.img || `assets/ads/${coin.art && ART.has(coin.art) ? coin.art : 'house'}.jpg`;
const HOUSE_BG = '#f19530', HOUSE_FG = '#1b0f04';

function fitText(ctx, text, maxW, maxSize, weight, family) {
  let s = maxSize; ctx.font = `${weight} ${s}px ${family}`;
  const w = ctx.measureText(text).width; if (w > maxW) s = Math.floor(s * maxW / w);
  ctx.font = `${weight} ${s}px ${family}`; return s;
}
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
const BGC = new WeakMap();
function artBg(art) { // average of the art's top-left corner, as #rrggbb
  if (BGC.has(art)) return BGC.get(art);
  let hex = null;
  try { const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(art, 0, 0, art.width * 0.06, art.height * 0.12, 0, 0, 8, 8); const d = x.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } const n = d.length / 4;
    hex = '#' + [r, g, b].map((v) => Math.round(v / n).toString(16).padStart(2, '0')).join(''); } catch (e) { hex = null; }
  BGC.set(art, hex); return hex;
}
function rgba(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
// Wrap a line into at most 2 lines that fit maxW at the largest size up to maxSize
function fitLines(ctx, text, maxW, maxSize, weight, family) {
  const words = text.split(' '); let best = null;
  for (let cut = 0; cut <= words.length - 1; cut++) {
    const lines = cut ? [words.slice(0, cut).join(' '), words.slice(cut).join(' ')] : [text];
    ctx.font = `${weight} 100px ${family}`;
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width)); const s = Math.min(lines.length === 2 ? maxSize * 0.76 : maxSize, 100 * maxW / w);
    const score = s * (lines.length === 2 ? 0.96 : 1);
    if (!best || score > best.score) best = { lines, s: Math.floor(s), score };
  }
  ctx.font = `${weight} ${best.s}px ${family}`; return best;
}
function roundel(ctx, img, x, y, d, ring) {
  ctx.save(); ctx.beginPath(); ctx.arc(x + d / 2, y + d / 2, d / 2, 0, Math.PI * 2); ctx.closePath();
  if (ring) { ctx.fillStyle = ring; ctx.fill(); }
  ctx.clip(); if (img && img.complete && img.naturalWidth) ctx.drawImage(img, x, y, d, d); ctx.restore();
}

// Draws one ad like a real outdoor campaign: Flow key art full bleed, the punchline as the headline,
// a brand lockup (coin logo + $TICKER + where to buy) and a small "paid for by" plate.
// Landscape boards set type left of the mascot; portrait faces stack type over the art.
export function drawAd(ctx, W, H, coin, art, opts = {}) {
  const { trades } = opts;
  const isLogo = !!(art && coin.img && !opts.local);
  const houseFallback = !isLogo && !(coin.art && ART.has(coin.art));
  const bg = (art && !isLogo && artBg(art)) || (houseFallback ? HOUSE_BG : coin.bg), fg = houseFallback ? HOUSE_FG : coin.fg;
  ctx.save(); ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const land = W / H > 1.25;
  const tiny = H < 130; // feed thumbnails and marquee chips: art + ticker only
  const pad = Math.round(Math.min(W, H) * (land ? 0.1 : 0.075));
  const tick = '$' + coin.t;
  const logo = logoImg(coin.img && opts.local ? 'assets/logos/house.jpg' : logoSrc(coin)); // WebGL can't take a cross-origin logo

  if (art && !isLogo) {
    if (land) { const s = Math.max(W / art.width, H / art.height) * (W / H > 2.6 ? 1 : 1.04); const dw = art.width * s, dh = art.height * s; ctx.drawImage(art, W - dw, (H - dh) * 0.55, dw, dh); }
    else { const s = (W * 2.05) / art.width; const dw = art.width * s, dh = art.height * s; ctx.drawImage(art, W - dw, H - dh, dw, dh);
      const e = ctx.createLinearGradient(0, H - dh, 0, H - dh + dh * 0.22); e.addColorStop(0, rgba(bg, 1)); e.addColorStop(1, rgba(bg, 0)); ctx.fillStyle = e; ctx.fillRect(0, H - dh - 1, W, dh * 0.22 + 1); }
    // keep the type side clean even where the mascot spills over
    const g = land ? ctx.createLinearGradient(0, 0, W * 0.62, 0) : ctx.createLinearGradient(0, 0, 0, H * 0.62);
    g.addColorStop(0, rgba(bg, 0.92)); g.addColorStop(0.62, rgba(bg, 0.55)); g.addColorStop(1, rgba(bg, 0));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  } else if (isLogo) { // a pasted coin's own logo: big tilted sticker on the right
    const sz = land ? H * 0.78 : W * 0.7; const cx = land ? W - pad - sz / 2 : W / 2, cy = land ? H / 2 : H - pad * 1.4 - sz / 2;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.06);
    ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = sz * 0.1; ctx.shadowOffsetY = sz * 0.04;
    ctx.beginPath(); ctx.arc(0, 0, sz / 2 + sz * 0.035, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.beginPath(); ctx.arc(0, 0, sz / 2, 0, Math.PI * 2); ctx.clip();
    const s = Math.max(sz / art.width, sz / art.height); ctx.drawImage(art, -art.width * s / 2, -art.height * s / 2, art.width * s, art.height * s); ctx.restore();
  }

  ctx.fillStyle = fg; ctx.textBaseline = 'alphabetic';
  if (tiny) { // thumbnail: just the ticker, big
    const ts = fitText(ctx, tick, W * 0.5, H * 0.42, 800, DISPLAY); ctx.fillText(tick, pad * 0.8, H / 2 + ts * 0.34); ctx.restore(); return;
  }
  const line = houseFallback ? 'Now on a screen near you.' : coin.line;
  if (land) {
    const colW = W * (art ? 0.46 : 0.56);
    // headline = the punchline, set huge and tight
    const hl = fitLines(ctx, line.toUpperCase(), colW, H * 0.4, 800, DISPLAY);
    const lh = hl.s * 0.9; let y = pad + hl.s * 0.8;
    hl.lines.forEach((l, i) => ctx.fillText(l, pad - hl.s * 0.03, y + i * lh));
    // lockup: logo roundel + ticker + where
    const lk = Math.round(H * 0.16); const ly = H - pad - lk;
    roundel(ctx, logo, pad, ly, lk, '#fff');
    const ts = fitText(ctx, tick, colW - lk * 1.3, lk * 0.92, 800, DISPLAY);
    ctx.fillText(tick, pad + lk * 1.28, ly + lk * 0.5 + ts * 0.3);
    const tw = ctx.measureText(tick).width;
    ctx.globalAlpha = 0.82; ctx.font = `700 ${Math.round(lk * 0.34)}px ${BODY}`;
    if (!opts.clean) ctx.fillText('on pump.fun', pad + lk * 1.28 + tw + lk * 0.28, ly + lk * 0.5 + ts * 0.3 - ts * 0.02);
    ctx.globalAlpha = 1;
    if (trades) { // small plate, bottom right corner, like the legal line on a real poster
      const txt = `PAID FOR BY ${trades.toLocaleString('en-US')} TRADES`; const fs = Math.round(H * 0.042);
      ctx.font = `700 ${fs}px ${BODY}`; const w = ctx.measureText(txt).width + fs * 1.4, h = fs * 1.9;
      const x = W - pad * 0.6 - w, yy = H - pad * 0.6 - h;
      ctx.fillStyle = rgba('#000000', 0.55); ctx.beginPath(); ctx.roundRect(x, yy, w, h, h / 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(txt, x + fs * 0.7, yy + h * 0.68);
    }
  } else {
    const maxW = W - pad * 2;
    const hl = fitLines(ctx, line.toUpperCase(), maxW, W * 0.2, 800, DISPLAY);
    const lh = hl.s * 0.9; let y = pad + hl.s * 0.8;
    hl.lines.forEach((l, i) => ctx.fillText(l, pad - hl.s * 0.03, y + i * lh));
    const lk = Math.round(W * 0.13); const ly = y + (hl.lines.length - 1) * lh + lk * 0.6;
    roundel(ctx, logo, pad, ly, lk, '#fff');
    const ts = fitText(ctx, tick, maxW - lk * 1.3, lk * 0.9, 800, DISPLAY);
    ctx.fillText(tick, pad + lk * 1.25, ly + lk * 0.5 + ts * 0.3);
    if (trades) {
      const txt = `PAID FOR BY ${trades.toLocaleString('en-US')} TRADES`; const fs = Math.round(W * 0.032);
      ctx.font = `700 ${fs}px ${BODY}`; const w = ctx.measureText(txt).width + fs * 1.4, h = fs * 1.9;
      ctx.fillStyle = rgba('#000000', 0.55); ctx.beginPath(); ctx.roundRect(pad, H - pad - h, w, h, h / 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(txt, pad + fs * 0.7, H - pad - h * 0.32);
    }
  }
  ctx.restore();
}

// Turn any string into a stable colour pair for pasted coins
export function paletteFor(str) {
  const pals = [['#2340ff', '#fff'], ['#ff4fa3', '#1a0610'], ['#ff6a13', '#170800'], ['#ffe14a', '#1b1600'], ['#9ff0cf', '#06170f'], ['#e8322b', '#fff'], ['#9fd3ff', '#06121c'], ['#0e7c72', '#fff'], ['#f4efe6', '#111']];
  const r = seeded(str)(); return pals[Math.floor(r * pals.length)];
}
