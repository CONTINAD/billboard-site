import { icon } from './icons.js?v=1796956292';
import { COINS, byTicker, paletteFor } from './ads.js?v=1796956292';

export const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const fmt = (n) => Math.round(n).toLocaleString('en-US');
export const money = (n) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function boot() {
  document.querySelectorAll('[data-icon]').forEach((el) => { el.outerHTML = icon(el.dataset.icon); });
  const nav = document.getElementById('nav');
  let lenis = null;
  if (window.gsap) {
    gsap.registerPlugin(ScrollTrigger);
    if (!REDUCE && window.Lenis) {
      lenis = new Lenis({ lerp: 0.1 });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
      document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => { const t = document.querySelector(a.getAttribute('href')); if (t) { e.preventDefault(); lenis.scrollTo(t); } }));
    }
  }
  const onScroll = () => nav && nav.classList.toggle('stuck', scrollY > 40);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  const giant = document.getElementById('giant');
  if (giant) { const fit = () => { giant.style.fontSize = '20vw'; const cs = getComputedStyle(giant.parentElement); const avail = giant.parentElement.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); const k = avail / giant.getBoundingClientRect().width; giant.style.fontSize = (20 * k * 0.995) + 'vw'; }; document.fonts.ready.then(fit); addEventListener('resize', fit); }
  return { lenis };
}

// Turn a pasted link, address or ticker into a coin. Live coins come from DexScreener's public API.
const MINT = /[1-9A-HJ-NP-Za-km-z]{32,44}/;
export async function resolveCoin(raw) {
  const q = String(raw || '').trim(); if (!q) return null;
  const known = byTicker(q); if (known) return { coin: known, live: false };
  const m = q.match(MINT);
  if (m) {
    try {
      const r = await fetch(`https://api.dexscreener.com/tokens/v1/solana/${m[0]}`);
      const pairs = await r.json();
      if (Array.isArray(pairs) && pairs.length) {
        const p = pairs.sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0))[0];
        const t = (p.baseToken.symbol || 'COIN').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12) || 'COIN';
        const [bg, fg] = paletteFor(t);
        return { live: true, pair: p, coin: { t, name: p.baseToken.name, line: lineFor(p.baseToken.name, t), bg, fg, img: p.info?.imageUrl || null } };
      }
      return { error: 'No trading pair found for that address yet.' };
    } catch (e) { return { error: 'Couldn’t reach DexScreener. Try a ticker instead.' }; }
  }
  const t = q.toUpperCase().replace(/^\$/, '').replace(/[^A-Z0-9]/g, '').slice(0, 12);
  if (!t) return null;
  const [bg, fg] = paletteFor(t);
  return { live: false, coin: { t, name: t, line: 'Now on a screen near you.', bg, fg, art: null } };
}
function lineFor(name, t) {
  const n = String(name || '').trim();
  if (n && n.toUpperCase() !== t && n.length <= 26) return n + '.';
  return 'Now on a screen near you.';
}

// Rough, labelled estimate of what a live coin's fees buy (pump.fun fee docs, Dec 2026; Blip's example price)
export function estimate(pair) {
  const vol = pair.volume?.h24 || 0;
  const onCurve = pair.dexId === 'pumpfun';
  const rate = onCurve ? 0.003 : 0.0005; // conservative: 0.30% on the curve, the 0.05% floor after
  const fees = vol * rate, ads = fees * 0.7, plays = Math.floor((ads * 0.9) / 0.26);
  return { vol, rate, fees, ads, plays, onCurve };
}
export const pick = (arr, r) => arr[Math.floor(r * arr.length) % arr.length];
export { COINS };
