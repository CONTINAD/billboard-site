import { boot, resolveCoin, estimate, fmt, money, REDUCE, pick } from './common.js?v=1796956481';
import { Scene } from './board.js?v=1796956481';
import { COINS, HOUSE, statsFor, drawAd, loadArt, artSrc, fontsReady, seeded } from './ads.js?v=1796956481';

boot();
const mobile = () => innerWidth < 700;
const $ = (id) => document.getElementById(id);

export const PLACES = [
  { where: 'I-10 W, Phoenix AZ', kind: 'Digital board', scene: 'desert2', focus: [0.76, 0.32] },
  { where: 'I-90 E, Chicago IL', kind: 'Digital board', scene: 'overpass', focus: [0.34, 0.36] },
  { where: 'CA-1, Big Sur CA', kind: 'Digital board', scene: 'coast', focus: [0.74, 0.28] },
  { where: 'I-35 N, Austin TX', kind: 'Digital board', scene: 'freeway2', focus: [0.71, 0.27] },
  { where: 'Market St, San Francisco', kind: 'Bus shelter', scene: 'shelter', focus: [0.65, 0.48] },
  { where: 'Atlantic Ave, Brooklyn NY', kind: 'Digital board', scene: 'underpass', focus: [0.5, 0.4] },
  { where: 'Route 66, Kingman AZ', kind: 'Digital board', scene: 'desert3', focus: [0.29, 0.3] },
  { where: 'DexScreener · boost ×10, 12h', kind: 'Boost' },
  { where: 'X · labelled paid post', kind: 'Paid post' },
];

/* ---------- hero: one board, changing slot ---------- */
const hero = new Scene($('heroScene'), 'freeway', {
  small: mobile(), res: mobile() ? 720 : 1200, alt: 'A rain-wet city freeway at dusk with a large digital billboard',
  focus: [0.71, 0.24], anchor: mobile() ? [0.5, 0.26] : [0.64, 0.27], boardMax: mobile() ? 0.9 : 0, top: true,
});
let slot = 0, heroTimer = null, pinned = null;
function setPlate(coin, where, paid) {
  const swap = (el, txt) => {
    if (el.textContent === txt) return;
    if (REDUCE || !window.gsap) { el.textContent = txt; return; }
    gsap.to(el, { yPercent: -100, duration: 0.25, ease: 'power2.in', onComplete: () => { el.textContent = txt; gsap.fromTo(el, { yPercent: 100 }, { yPercent: 0, duration: 0.35, ease: 'power3.out' }); } });
  };
  $('plateT').textContent = '$' + coin.t; swap($('plateWhere'), where); swap($('platePaid'), paid);
}
async function heroShow(coin, where, paid) {
  setPlate(coin, where, paid);
  await hero.show(0, coin, { trades: coin.trades ?? statsFor(coin).trades });
}
function heroNext() {
  if (pinned) return;
  const coin = COINS[slot % COINS.length]; const st = statsFor(coin);
  heroShow(coin, `I-405 S, Los Angeles · slot ${(slot % 8) + 1} of 8`, `Paid for by ${fmt(st.trades)} trades`); slot++;
}
hero.ready.then(async () => {
  hero.boards[0].has = true; // first ad flips in over the blank face
  await fontsReady; setTimeout(heroNext, REDUCE ? 0 : 900);
  heroTimer = setInterval(heroNext, 5200);
});

/* ---------- headline entrance ---------- */
if (window.gsap && !REDUCE) {
  document.fonts.ready.then(() => {
    const split = SplitText.create('#heroTitle', { type: 'lines', mask: 'lines' });
    gsap.from(split.lines, { yPercent: 110, duration: 1.1, ease: 'power4.out', stagger: 0.08, delay: 0.1 });
    gsap.from('.hero-foot > *', { y: 24, autoAlpha: 0, duration: 0.9, ease: 'power3.out', delay: 0.5, stagger: 0.1 });
  });
}

/* ---------- city: one coin on every face ---------- */
const city = new Scene($('cityScene'), 'city', { small: mobile(), res: 640, lazy: true, alt: 'A wet city intersection at night ringed with digital screens', focus: [0.5, 0.5] });
let cityCoin = COINS[0];
async function cityShow(coin) {
  cityCoin = coin; const st = coin.trades ? { trades: coin.trades } : statsFor(coin);
  for (let i = 0; i < city.boards.length; i++) { setTimeout(() => city.show(i, coin, { trades: st.trades }), i * 140); }
  document.querySelectorAll('#chips .chip').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.t === coin.t)));
}
const chips = $('chips');
['GOOSE', 'CHONK', 'SNAIL', 'MOTH', 'FROG'].forEach((t) => {
  const b = document.createElement('button'); b.className = 'chip'; b.type = 'button'; b.dataset.t = t; b.textContent = '$' + t;
  b.onclick = () => { const c = COINS.find((x) => x.t === t); cityShow(c); $('estimate').innerHTML = `Example coin. <b>$${t}</b> is made up.`; };
  chips.append(b);
});
let cityStarted = false;
const startCity = () => { if (cityStarted) return; cityStarted = true; city.ready.then(() => cityShow(cityCoin)); };
if (window.ScrollTrigger) ScrollTrigger.create({ trigger: '#try', start: 'top 85%', onEnter: startCity }); else startCity();

/* ---------- paste: your coin on the boards ---------- */
async function handlePaste(q, fromHero) {
  const est = $('estimate');
  est.textContent = 'Looking it up…';
  const r = await resolveCoin(q);
  if (!r) { est.textContent = 'Paste a pump.fun link, a contract address or a ticker.'; return; }
  if (r.error) { est.textContent = r.error; return; }
  const coin = r.coin;
  let paid = 'Your coin, on this board';
  if (r.live) {
    const e = estimate(r.pair);
    coin.trades = (r.pair.txns?.h24?.buys || 0) + (r.pair.txns?.h24?.sells || 0) || null;
    est.innerHTML = e.vol
      ? `<b>$${coin.t}</b> traded ${money(e.vol)} in 24h. At ${(e.rate * 100).toFixed(2)}% creator fees with 70% to ads, that’s about <b>${fmt(e.plays)} billboard plays a day</b>. Estimate.`
      : `<b>$${coin.t}</b> has no volume in the last 24h, so its fees wouldn’t buy plays yet.`;
    if (coin.trades) paid = `Paid for by ${fmt(coin.trades)} trades (24h)`;
  } else {
    est.innerHTML = `<b>$${coin.t}</b> on every screen. Paste a live contract address to see what its fees would buy.`;
  }
  pinned = coin; clearInterval(heroTimer);
  heroShow(coin, 'Your coin · preview', paid);
  cityShow(coin);
  if (fromHero) setTimeout(() => { pinned = null; heroTimer = setInterval(heroNext, 5200); }, 16000);
}
$('pasteHero').addEventListener('submit', (e) => { e.preventDefault(); const q = $('pasteHeroIn').value; handlePaste(q, true); });
$('pasteCity').addEventListener('submit', (e) => { e.preventDefault(); handlePaste($('pasteCityIn').value, false); });

/* ---------- how it works visuals ---------- */
fontsReady.then(async () => {
  const c = COINS[1]; const art = await loadArt(artSrc(c));
  document.querySelectorAll('#vSizes canvas').forEach((cv) => { const r = cv.parentElement.getBoundingClientRect(); cv.width = Math.round((r.width || +cv.dataset.w / 2) * 2); cv.height = Math.round((r.height || +cv.dataset.h / 2) * 2); drawAd(cv.getContext('2d'), cv.width, cv.height, c, art, {}); });
});
const proof = new Scene($('vProof'), 'desert3', { small: true, res: 640, lazy: true, focus: [0.29, 0.3], anchor: [0.42, 0.4], glow: true });
proof.ready.then(() => proof.show(0, COINS[0], { trades: statsFor(COINS[0]).trades, instant: true }));
if (window.gsap && !REDUCE) {
  gsap.from('#vSplit .bar i', { scaleX: 0, duration: 1.4, ease: 'power3.out', stagger: 0.15, scrollTrigger: { trigger: '#vSplit', start: 'top 85%' } });
  let fees = { v: 1284.6 };
  setInterval(() => { fees.v += 0.4 + Math.random() * 2.2; $('vFees').textContent = money(fees.v); }, 1100);
}

/* ---------- running now ---------- */
const fWrap = $('featureScene'); fWrap.classList.remove('scene');
const FS = PLACES.filter((p) => p.scene).slice(0, 6).map((pl) => { const d = document.createElement('div'); d.className = 'fs'; fWrap.append(d);
  return { pl, d, sc: new Scene(d, pl.scene, { small: true, res: 760, lazy: true, focus: pl.focus, anchor: [0.56, 0.36] }) }; });
const rowsEl = $('rows'); let fi = 0; const rnd = seeded('feed');
function rowFor(i, isNew) {
  const coin = COINS[(i * 4 + 1) % COINS.length]; const pl = PLACES[(i * 5 + 2) % PLACES.length]; const st = statsFor(coin);
  const imps = Math.round(2000 + rnd() * 11000); const paid = Math.round(st.trades * (0.04 + rnd() * 0.1));
  const li = document.createElement('li'); if (isNew) li.className = 'new';
  li.innerHTML = `<a href="coin.html?t=${coin.t}"><span class="sw"><canvas width="168" height="102"></canvas></span>
    <span><span class="who">$${coin.t} <span>· ${pl.kind}</span></span><span class="where" style="display:block">${pl.where}</span></span>
    <span class="n"><strong>${fmt(imps)}</strong>${pl.kind === 'Boost' ? 'views' : 'impressions'}</span></a>`;
  fontsReady.then(async () => drawAd(li.querySelector('canvas').getContext('2d'), 168, 102, coin, await loadArt(artSrc(coin)), {}));
  return { li, coin, pl, paid };
}
for (let i = 0; i < 7; i++) rowsEl.append(rowFor(i).li);
let fn = 7;
async function featureNext() {
  const coin = COINS[fi % COINS.length]; const f = FS[fi % FS.length]; const st = statsFor(coin); fi++;
  await f.sc.ready; await f.sc.show(0, coin, { trades: st.trades, instant: true });
  FS.forEach((x) => x.d.classList.toggle('on', x === f));
  $('fT').textContent = '$' + coin.t; $('fM').textContent = `${f.pl.where} · ${pick(['21:47', '22:03', '22:31', '23:12', '00:08'], rnd())}`;
  $('fP').textContent = fmt(st.trades); $('feature').href = `coin.html?t=${coin.t}`;
}
let feedOn = false;
const startFeed = () => {
  if (feedOn) return; feedOn = true;
  featureNext();
  if (!REDUCE) setInterval(() => { featureNext(); const r = rowFor(fn++, true); rowsEl.prepend(r.li); rowsEl.lastElementChild.remove(); }, 4800);
};
if (window.ScrollTrigger) ScrollTrigger.create({ trigger: '#running', start: 'top 80%', onEnter: startFeed }); else startFeed();
document.querySelectorAll('[data-count]').forEach((el) => {
  const to = +el.dataset.count; if (REDUCE || !window.gsap) { el.textContent = fmt(to); return; }
  const o = { v: 0 }; gsap.to(o, { v: to, duration: 1.6, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true }, onUpdate: () => (el.textContent = fmt(o.v)) });
});

/* ---------- house coin ---------- */
const house = new Scene($('houseScene'), 'desert', { small: mobile(), res: 900, lazy: true, focus: [0.75, 0.3], anchor: mobile() ? [0.5, 0.3] : [0.75, 0.42] });
house.ready.then(() => house.show(0, HOUSE, { instant: true }));

/* short placeholders on phones */
if (matchMedia('(max-width: 600px)').matches) document.querySelectorAll('.paste input').forEach((i) => { i.placeholder = 'Paste a coin'; });
