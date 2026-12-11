import { boot, fmt, money } from './common.js?v=1796962007';
import { Scene, compFor } from './board.js?v=1796962007';
import { COINS, byTicker, statsFor, seeded, drawAd, loadArt, artSrc, logoSrc, fontsReady } from './ads.js?v=1796962007';

boot();
const $ = (id) => document.getElementById(id);
const mobile = innerWidth < 700;
const coin = byTicker(new URLSearchParams(location.search).get('t')) || COINS[0];
const st = statsFor(coin); const r = seeded(coin.t + 'page');
document.title = `$${coin.t} · BILLBOARD`;
$('cT').textContent = '$' + coin.t;
const wallet = () => { const a = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'; let s = ''; for (let i = 0; i < 8; i++) s += a[Math.floor(r() * a.length)]; return s.slice(0, 4) + '…' + s.slice(4); };
{ // pump.fun-style token row: logo, name, market cap, 24h change, holders, sparkline (example numbers)
  const q = seeded(coin.t + 'mc'); const mc = 140 + q() * 2300; const chg = q() * 64 - 14; const holders = Math.round(700 + q() * 7400);
  const mcs = mc >= 1000 ? `$${(mc / 1000).toFixed(2)}M` : `$${mc.toFixed(1)}K`;
  let v = 50; const pts = Array.from({ length: 48 }, () => { v += (q() - 0.5) * 9 + chg / 60; return v; });
  const lo = Math.min(...pts), hi = Math.max(...pts); const path = pts.map((p, i) => `${(i / 47 * 140).toFixed(1)},${(38 - (p - lo) / (hi - lo || 1) * 34).toFixed(1)}`).join(' ');
  $('cWho').innerHTML = `<img class="tok-l" src="${logoSrc(coin)}" alt="${coin.name} logo" width="64" height="64">
    <span class="tok-t"><b>${coin.name}</b> <span>$${coin.t} · on pump.fun</span><br>
    <span>MC <b>${mcs}</b> · <b class="${chg >= 0 ? 'up' : 'dn'}">${chg >= 0 ? '▲' : '▼'} ${Math.abs(chg).toFixed(1)}%</b> 24h · ${holders.toLocaleString('en-US')} holders<span class="tok-w"> · ad wallet ${wallet()} (example)</span></span></span>
    <svg class="tok-c ${chg >= 0 ? 'up' : 'dn'}" viewBox="0 0 140 40" width="140" height="40" aria-hidden="true"><polyline points="${path}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`;
}

const hero = new Scene($('coinScene'), 'desert', { small: mobile, res: mobile ? 720 : 1200, focus: [0.75, 0.3], anchor: mobile ? [0.5, 0.26] : [0.68, 0.34], boardMax: mobile ? 0.9 : 0, alt: 'A desert highway at dusk with a roadside digital billboard' });
hero.ready.then(() => { hero.boards[0].has = true; setTimeout(() => hero.show(0, coin, { trades: st.trades }), 400); });

$('stats').innerHTML = [
  [fmt(st.trades), 'trades paid for ads'], [money(st.fees * 0.7).replace(/\.\d+$/, ''), 'fees sent to the ad wallet'],
  [money(st.spent * 0.7).replace(/\.\d+$/, ''), 'spent on placements'], [st.imps >= 1e6 ? (st.imps / 1e6).toFixed(2) + 'M' : fmt(st.imps / 1000) + 'k', 'estimated impressions'],
].map(([a, b]) => `<div><strong>${a}</strong>${b}</div>`).join('');

const SPOTS = [
  { scene: 'freeway', where: 'I-405 S, Los Angeles CA', focus: [0.71, 0.24] },
  { scene: 'city', where: '7th Ave & W 46th St, New York', focus: [0.6, 0.45], all: true },
  { scene: 'shelter', where: 'Bus shelter, Market St, San Francisco', focus: [0.65, 0.48] },
  { scene: 'coast', where: 'CA-1, Big Sur CA', focus: [0.74, 0.28] },
  { scene: 'overpass', where: 'I-90 E, Chicago IL', focus: [0.34, 0.36] },
  { kind: 'boost', where: 'DexScreener boost ×10, 12 hours' },
];
const shot = SPOTS.filter((s) => s.kind || compFor(s.scene, coin));
if (shot.length > 1) SPOTS.splice(0, SPOTS.length, ...shot);
const days = ['Dec 9', 'Dec 7', 'Dec 6', 'Dec 4', 'Dec 2', 'Nov 30'];
const hist = $('hist'); const rows = [];
SPOTS.forEach((s, i) => {
  const plays = Math.round(160 + r() * 520), imps = Math.round(plays * (14 + r() * 12)), spent = s.kind ? 99 : plays * 0.26;
  rows.push([days[i], s.where, s.kind ? '1' : fmt(plays), fmt(imps), money(spent)]);
  const el = document.createElement('article'); el.className = 'shot';
  el.innerHTML = `<div class="ph"></div><div class="meta"><b>${s.where}</b><span>${days[i]}</span>
    <span>${s.kind ? 'Confirmed through DexScreener’s API' : `${fmt(plays)} plays · ${fmt(imps)} impressions`}</span><span>${money(spent)}</span>
    <span class="tag">${s.kind ? 'Boost log' : i % 2 ? 'Play log' : 'Photo by a holder · play log matched'}</span></div>`;
  hist.append(el);
  const ph = el.querySelector('.ph');
  if (s.kind) {
    const cv = document.createElement('canvas'); cv.width = 960; cv.height = 600; cv.style.cssText = 'width:100%;height:100%';
    ph.style.background = coin.bg; ph.append(cv);
    fontsReady.then(async () => drawAd(cv.getContext('2d'), 960, 600, coin, await loadArt(artSrc(coin)), { trades: st.trades }));
  } else {
    const sc = new Scene(ph, s.scene, { small: true, res: 520, lazy: true, glow: true, focus: s.focus, anchor: [0.55, 0.42] });
    sc.ready.then(() => sc.boards.forEach((_, k) => (s.all || k === 0) && sc.show(k, coin, { trades: st.trades, instant: true })));
    if (i % 2 === 0) { const stamp = document.createElement('span'); stamp.className = 'stamp'; stamp.textContent = `${days[i].toUpperCase()} · 2${i}:${String(10 + i * 7).slice(0, 2)}`; ph.append(stamp); }
  }
});
$('ledger').innerHTML = rows.map((c) => `<tr><td>${c[0]}</td><td>${c[1]}</td><td class="r">${c[2]}</td><td class="r hide-s">${c[3]}</td><td class="r">${c[4]}</td></tr>`).join('');
