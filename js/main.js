import { boot, resolveCoin, estimate, fmt, money, REDUCE, pick } from './common.js?v=1796962352';
import { Scene, compFor } from './board.js?v=1796962352';
import { COINS, HOUSE, statsFor, drawAd, loadArt, artSrc, logoSrc, fontsReady, seeded } from './ads.js?v=1796962352';
import * as snd from './sound.js?v=1796962352';
import { icon } from './icons.js?v=1796962352';

const { lenis } = boot();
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
function fitHead() {
  const h = $('heroTitle'), head = $('heroHead'), foot = document.querySelector('.hero-foot > div');
  if (foot) document.documentElement.style.setProperty('--footH', foot.offsetHeight + 'px');
  h.style.fontSize = ''; if (innerWidth <= 600) return;
  const r = hero.rect(0); if (!r) return;
  const room = r.left - head.getBoundingClientRect().left - 36;
  const w = h.scrollWidth, cur = parseFloat(getComputedStyle(h).fontSize);
  const range = document.createRange(); range.selectNodeContents(h); const tw = range.getBoundingClientRect().width || w;
  if (tw > room && room > 120) h.style.fontSize = Math.max(54, cur * room / tw) + 'px';
}
hero.onlayout = fitHead; document.fonts && document.fonts.ready.then(fitHead);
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


/* ---------- preloader: an honest count of what's actually loading ---------- */
let revealDone; const revealed = new Promise((r) => (revealDone = r));
const ld = { done: 0, total: 0, shown: 0 };
const track = (p) => { ld.total++; return Promise.resolve(p).catch(() => {}).finally(() => { ld.done++; }); };
let drive = null;
const loads = [
  track(fontsReady),
  track(hero.ready),
  ...[...COINS, HOUSE].map((c) => track(loadArt(artSrc(c)))),
  track(import('./drive.js?v=1796962352').then((m) => m.createDrive($('driveCanvas'), {
    mobile: mobile(), reduce: REDUCE,
    onPass: (n) => { $('hudPassed').textContent = n; snd.whoosh(); },
    onFlip: (i, on) => { if (on) snd.tick(); },
  })).then((d) => { drive = d; }).catch((e) => { console.warn('drive off', e); document.body.classList.add('no-drive'); })),
];
if (lenis) lenis.stop();
function reveal() {
  if (reveal.done) return; reveal.done = true;
  const L = $('loader');
  document.body.classList.remove('loading'); if (lenis) lenis.start();
  const gone = () => { L.style.display = 'none'; };
  if (REDUCE || !window.gsap) { L.style.transition = 'opacity .3s'; L.style.opacity = 0; setTimeout(gone, 320); revealDone(); return; }
  gsap.timeline({ onComplete: gone })
    .to('#loader .ld-bot, #loader .ld-top, #loader .ld-bar', { yPercent: -30, autoAlpha: 0, duration: 0.45, ease: 'power2.in' })
    .to(L, { clipPath: 'inset(0 0 100% 0)', duration: 0.9, ease: 'expo.inOut' }, '-=0.15')
    .add(() => revealDone(), '-=0.55');
}
(function count() {
  if (reveal.done) return;
  const target = ld.total ? ld.done / ld.total : 0;
  ld.shown += (target - ld.shown) * 0.18; if (target - ld.shown < 0.004) ld.shown = target;
  $('ldN').textContent = Math.round(ld.shown * 100); $('ldBar').style.transform = `scaleX(${ld.shown})`;
  if (ld.shown >= 1) { setTimeout(reveal, 160); return; }
  requestAnimationFrame(count);
})();
$('loader').addEventListener('click', reveal);
setTimeout(reveal, 9000); // never hold the page hostage

/* ---------- headline entrance ---------- */
if (window.gsap && !REDUCE) {
  gsap.set('#heroHead, .hero-foot', { autoAlpha: 0 });
  revealed.then(() => {
    gsap.set('#heroHead, .hero-foot', { autoAlpha: 1 });
    const split = SplitText.create('#heroTitle', { type: 'lines', mask: 'lines' });
    gsap.from(split.lines, { yPercent: 112, rotate: 2.5, transformOrigin: '0% 100%', duration: 1.15, ease: 'expo.out', stagger: 0.09 });
    gsap.from('#heroHead .kicker > *', { autoAlpha: 0, x: -8, duration: 0.5, ease: 'power2.out', delay: 0.5, stagger: 0.07 });
    gsap.from('.hero-foot > *', { y: 24, autoAlpha: 0, duration: 0.9, ease: 'expo.out', delay: 0.35, stagger: 0.1 });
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
  const b = document.createElement('button'); b.className = 'chip'; b.type = 'button'; b.dataset.t = t; b.innerHTML = `<img src="${logoSrc(COINS.find((x) => x.t === t))}" alt="" width="24" height="24">$${t}`;
  b.onclick = () => { const c = COINS.find((x) => x.t === t); cityShow(c); $('estimate').innerHTML = `Example coin. <b>$${t}</b> is made up.`; };
  chips.append(b);
});
let cityStarted = false;
const startCity = () => { if (cityStarted) return; cityStarted = true; city.ready.then(() => cityShow(cityCoin)); };
if (window.ScrollTrigger) ScrollTrigger.create({ trigger: '#try', start: 'top 85%', onEnter: startCity }); else startCity();

/* ---------- paste: your coin on the boards ---------- */
async function handlePaste(q, fromHero, estEl) {
  const est = estEl || $('estimate');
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
  if (drive) drive.setYours(coin);
  if (fromHero) setTimeout(() => { pinned = null; heroTimer = setInterval(heroNext, 5200); }, 16000);
}
$('pasteHero').addEventListener('submit', (e) => { e.preventDefault(); const q = $('pasteHeroIn').value; handlePaste(q, true); });
$('pasteDrive').addEventListener('submit', (e) => { e.preventDefault(); handlePaste($('pasteDriveIn').value, false, $('driveEst')); });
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
  li.innerHTML = `<a href="coin.html?t=${coin.t}"><span class="sw"><img src="${logoSrc(coin)}" alt="" width="52" height="52"></span>
    <span><span class="who">$${coin.t} <span>· ${pl.kind}</span></span><span class="where" style="display:block">${pl.where}</span></span>
    <span class="n"><strong>${fmt(imps)}</strong>${pl.kind === 'Boost' ? 'views' : 'impressions'}</span></a>`;
  return { li, coin, pl, paid };
}
for (let i = 0; i < 7; i++) rowsEl.append(rowFor(i).li);
let fn = 7;
async function featureNext() {
  const f = FS[fi % FS.length]; const coin = COINS.find((c) => compFor(f.pl.scene, c)) || COINS[fi % COINS.length]; const st = statsFor(coin); fi++;
  await f.sc.ready; await f.sc.show(0, coin, { trades: st.trades, instant: true });
  FS.forEach((x) => x.d.classList.toggle('on', x === f));
  $('fT').innerHTML = `<img src="${logoSrc(coin)}" alt="">$${coin.t}`; $('fM').textContent = `${f.pl.where} · ${pick(['21:47', '22:03', '22:31', '23:12', '00:08'], rnd())}`;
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
  const to = +el.dataset.count; const sf = el.dataset.suffix || ''; if (REDUCE || !window.gsap) { el.textContent = fmt(to) + sf; return; }
  const o = { v: 0 }; gsap.to(o, { v: to, duration: 1.6, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true }, onUpdate: () => (el.textContent = fmt(o.v) + sf) });
});

/* ---------- house coin ---------- */
const house = new Scene($('houseScene'), 'desert', { small: mobile(), res: 900, lazy: true, focus: [0.75, 0.3], anchor: mobile() ? [0.5, 0.3] : [0.75, 0.42] });
house.ready.then(() => house.show(0, HOUSE, { instant: true }));

/* short placeholders on phones */
if (matchMedia('(max-width: 600px)').matches) document.querySelectorAll('.paste input').forEach((i) => { i.placeholder = 'Paste a coin'; });

/* ---------- scroll velocity (feeds the screens, the marquee and the sound) ---------- */
let vel = 0, lastY = scrollY, lastT = performance.now(), velS = 0;
addEventListener('scroll', () => { const now = performance.now(); const dt = Math.max(now - lastT, 8); vel = (scrollY - lastY) / dt; lastY = scrollY; lastT = now; }, { passive: true });
if (window.gsap) gsap.ticker.add(() => { velS += (vel - velS) * 0.12; vel *= 0.9; });

/* ---------- the drive ---------- */
let driveP = 0, driveT = 0, driveOn = false;
if (window.gsap && !REDUCE) {
  ScrollTrigger.create({ trigger: '#drive', start: 'top top', end: 'bottom bottom', onUpdate: (st) => { driveT = st.progress; } });
  ScrollTrigger.create({ trigger: '#drive', start: 'top bottom', end: 'bottom top', onToggle: (st) => { driveOn = st.isActive; } });
  gsap.ticker.add(() => {
    snd.setSpeed(Math.min(Math.abs(velS) / 3, 1), driveOn);
    if (!driveOn || !drive) return;
    driveP += (driveT - driveP) * 0.09;
    drive.set(driveP, Math.max(-1, Math.min(1, velS / 4)));
    drive.frame();
    $('driveBar').style.transform = `scaleX(${driveP})`;
  });
  revealed.then(() => {
    const chs = gsap.utils.toArray('.drive-ch');
    const tl = gsap.timeline({ scrollTrigger: { trigger: '#drive', start: 'top top', end: 'bottom bottom', scrub: 0.6 } });
    const W = [[0.02, 0.2], [0.27, 0.46], [0.52, 0.72], [0.9, 1]];
    chs.forEach((ch, i) => {
      const split = SplitText.create(ch.querySelector('.h2'), { type: 'lines', mask: 'lines' });
      const rest = ch.querySelectorAll('.kicker, .drive-sub, form, .drive-est');
      const [a, b] = W[i];
      gsap.set(ch, { autoAlpha: 1 });
      tl.fromTo(split.lines, { yPercent: 110 }, { yPercent: 0, duration: 0.05, stagger: 0.008, ease: 'expo.out', immediateRender: true }, a)
        .fromTo(rest, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.04, ease: 'expo.out', immediateRender: true }, a + 0.01);
      if (i < 3) tl.to(split.lines, { yPercent: -110, duration: 0.04, stagger: 0.006, ease: 'power2.in' }, b - 0.04)
        .to(rest, { autoAlpha: 0, duration: 0.03, ease: 'power2.in' }, b - 0.04);
    });
    tl.set({}, {}, 1);
  });
} else {
  document.body.classList.add('drive-static');
  Promise.all(loads).then(() => { if (drive) { drive.set(1, 0); drive.frame(); } });
}

/* ---------- how a slot goes live: pinned, sideways on desktop ---------- */
if (window.gsap && !REDUCE) {
  const mm = gsap.matchMedia();
  mm.add('(min-width: 900px)', () => {
    const how = $('how'); const steps = how.querySelector('.steps'); const head = how.querySelector('.how-head'); const wrap = how.querySelector('.wrap');
    how.classList.add('hz'); steps.prepend(head);
    const dist = () => steps.scrollWidth - wrap.clientWidth + parseFloat(getComputedStyle(wrap).paddingLeft) * 2;
    const tw = gsap.to(steps, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: how, start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 1, invalidateOnRefresh: true } });
    gsap.utils.toArray('.how.hz .step').forEach((st) => {
      gsap.fromTo(st.querySelector('.step-vis'), { scale: 0.88, autoAlpha: 0.25 }, { scale: 1, autoAlpha: 1, ease: 'none', scrollTrigger: { trigger: st, containerAnimation: tw, start: 'left 100%', end: 'left 45%', scrub: true } });
    });
    return () => { how.classList.remove('hz'); wrap.prepend(head); };
  });
}

/* ---------- marquee of ad buys, driven by scroll speed ---------- */
(function marquee() {
  const tr = $('mqTrack'); const rnd2 = seeded('mq');
  const items = COINS.map((c, i) => { const pl = PLACES[(i * 3 + 1) % 7]; return { c, pl, plays: Math.round(120 + rnd2() * 520) }; });
  const one = items.map(({ c, pl, plays }) => `<span class="mq-i"><img class="mq-l" src="${logoSrc(c)}" alt="" width="72" height="72"><b>$${c.t}</b><span>${pl.where.split(',')[0]} · ${fmt(plays)} plays</span></span><span class="mq-d" aria-hidden="true"></span>`).join('');
  tr.innerHTML = one + one;
  if (REDUCE || !window.gsap) return;
  let x = 0, dir = -1, half = 0, on = false; const setX = gsap.quickSetter(tr, 'x', 'px');
  const measure = () => { half = tr.scrollWidth / 2; }; fontsReady.then(measure); addEventListener('resize', measure);
  ScrollTrigger.create({ trigger: '#marquee', start: 'top bottom', end: 'bottom top', onToggle: (s) => { on = s.isActive; } });
  gsap.ticker.add((t, dt) => {
    if (!on || !half) return;
    if (Math.abs(velS) > 0.05) dir = velS > 0 ? -1 : 1;
    const speed = 70 * (1 + Math.min(Math.abs(velS) * 2.2, 9));
    x += dir * speed * dt / 1000; if (x <= -half) x += half; if (x > 0) x -= half; setX(x);
  });
})();

/* ---------- sound toggle (off until asked) ---------- */
$('snd').addEventListener('click', () => {
  const on = snd.toggle(); const b = $('snd');
  b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? 'Sound on. Turn sound off' : 'Sound off. Turn sound on');
  b.querySelector('svg').outerHTML = icon(on ? 'volume-2' : 'volume-x'); b.querySelector('.snd-l').textContent = on ? 'Sound on' : 'Sound off';
});
