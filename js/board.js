// A Flow render with live boards mapped onto its blank faces (CSS matrix3d homography).
import { SCENES } from './scenes.js?v=1796962352';
import { drawAd, loadArt, artSrc, fontsReady } from './ads.js?v=1796962352';

const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Flow composites: the ad photographed into the scene. Static boards use these; only a pasted coin falls back to the live overlay.
const COMP = new Set('city-goose coast-otter desert-chonk desert-claw desert-egg desert-frog desert-goose desert-house desert-moth desert-otter desert-pigeon desert-snail desert2-pigeon desert3-goose freeway-chonk freeway-claw freeway-egg freeway-frog freeway-goose freeway-moth freeway-otter freeway-pigeon freeway-snail freeway2-snail overpass-claw shelter-egg underpass-chonk'.split(' '));
export const compFor = (key, coin) => (coin && !coin.img && coin.art && COMP.has(`${key}-${coin.art}`) ? `${key}-${coin.art}` : null);

function solve(A, b) {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let m = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[m][i])) m = r;
    [A[i], A[m]] = [A[m], A[i]]; [b[i], b[m]] = [b[m], b[i]];
    for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; }
  }
  const x = new Array(n);
  for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c]; x[i] = s / A[i][i]; }
  return x;
}
export function quadCss(w, h, dst) {
  const src = [[0, 0], [w, 0], [w, h], [0, h]]; const A = [], b = [];
  for (let i = 0; i < 4; i++) { const [x, y] = src[i], [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); }
  const [a, b1, c, d, e, f, g, hh] = solve(A, b);
  return `matrix3d(${a},${d},0,${g},${b1},${e},0,${hh},0,0,1,0,${c},${f},0,1)`;
}
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
function grow(q, k) { const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4; return q.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]); }

// Light finish so a flat canvas reads as an LED face in a photo
function ledFinish(ctx, W, H) {
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.2, W / 2, H / 2, Math.max(W, H) * 0.72);
  v.addColorStop(0, 'rgb(255,255,255)'); v.addColorStop(1, 'rgb(196,192,186)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.1; ctx.fillStyle = '#4a5a66'; ctx.fillRect(0, 0, W, H); // night haze lifts the blacks
  ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.16; ctx.fillStyle = '#000';
  const p = Math.max(3, Math.round(H / 150)); for (let y = 0; y < H; y += p) ctx.fillRect(0, y, W, 1); // LED rows
  ctx.globalAlpha = 0.07; for (let x = 0; x < W; x += p) ctx.fillRect(x, 0, 1, H);
  ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.07;
  const s = ctx.createLinearGradient(0, 0, W * 0.6, H); s.addColorStop(0, '#fff'); s.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = s; ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

export class Scene {
  constructor(el, key, o = {}) {
    this.el = el; this.key = key; this.d = SCENES[key];
    this.o = Object.assign({ focus: [0.5, 0.5], anchor: [0.5, 0.5], small: false, boardMax: 0, res: 1100, glow: true, alt: '' }, o);
    el.classList.add('scene');
    this.img = new Image(); this.img.className = 'scene-img'; this.img.alt = this.o.alt; this.img.decoding = 'async'; this.img.draggable = false;
    if (this.o.lazy) this.img.loading = 'lazy';
    this.img.src = `assets/scenes/${key}${this.o.small ? '-s' : ''}.jpg`; el.append(this.img);
    const { w: iw, h: ih } = this.d;
    this.boards = this.d.quads.map((q) => {
      const p = q.map(([x, y]) => [x * iw, y * ih]);
      const asp = ((dist(p[0], p[1]) + dist(p[3], p[2])) / 2) / ((dist(p[0], p[3]) + dist(p[1], p[2])) / 2);
      const W = this.o.res, H = Math.round(W / asp);
      const c = document.createElement('canvas'); c.width = W; c.height = H; c.className = 'board';
      const b = { q, c, W, H, ctx: c.getContext('2d'), buf: Object.assign(document.createElement('canvas'), { width: W, height: H }) };
      if (this.o.glow) { b.g = document.createElement('canvas'); b.g.width = 48; b.g.height = Math.max(8, Math.round(48 / asp)); b.g.className = 'board-glow'; b.gctx = b.g.getContext('2d'); el.append(b.g); }
      el.append(c); return b;
    });
    this.ro = new ResizeObserver(() => this.layout()); this.ro.observe(el);
    this.ready = new Promise((r) => (this.img.complete && this.img.naturalWidth ? r() : (this.img.onload = r))).then(() => this.layout());
  }
  layout() {
    const cw = this.el.clientWidth, ch = this.el.clientHeight; if (!cw || !ch) return;
    const { w: iw, h: ih } = this.d; const o = this.o;
    let s = Math.max(cw / iw, ch / ih);
    if (o.boardMax) { const xs = this.d.quads[0].map((p) => p[0]); const bw = (Math.max(...xs) - Math.min(...xs)) * iw; if (s * bw > cw * o.boardMax) s = (cw * o.boardMax) / bw; }
    const sw = iw * s, sh = ih * s;
    let ox = o.anchor[0] * cw - o.focus[0] * sw, oy = o.anchor[1] * ch - o.focus[1] * sh;
    ox = sw >= cw ? Math.min(0, Math.max(cw - sw, ox)) : (cw - sw) / 2;
    oy = sh >= ch ? Math.min(0, Math.max(ch - sh, oy)) : Math.max(0, Math.min(ch - sh, oy));
    this.img.style.width = sw + 'px'; this.img.style.height = sh + 'px'; this.img.style.transform = `translate(${ox}px,${oy}px)`;
    this.box = { ox, oy, sw, sh, cw, ch };
    for (const im of this.el.querySelectorAll('.scene-comp')) { im.style.width = sw + 'px'; im.style.height = sh + 'px'; im.style.transform = `translate(${ox}px,${oy}px)`; }
    for (const b of this.boards) {
      const dst = b.q.map(([x, y]) => [ox + x * sw, oy + y * sh]);
      b.c.style.transform = quadCss(b.W, b.H, grow(dst, 1.014));
      if (b.g) b.g.style.transform = quadCss(b.g.width, b.g.height, grow(dst, 1.35));
      b.screen = dst;
    }
    this.onlayout && this.onlayout(this);
  }
  rect(i = 0) { const p = this.boards[i]?.screen; if (!p) return null; const xs = p.map((v) => v[0]), ys = p.map((v) => v[1]); return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys), bl: p[3], br: p[2] }; }
  // Swap in the Flow composite: the screen wipes top to bottom inside the board, then its light spill fades up around it.
  async photo(name, instant) {
    if (this.comp === name) return; this.comp = name;
    const mk = () => { const im = new Image(); im.className = 'scene-img scene-comp'; im.alt = this.o.alt; im.draggable = false; im.src = `assets/comp/${name}${this.o.small ? '-s' : ''}.jpg`; return im; };
    const full = mk(); try { await full.decode(); } catch (e) {}
    if (this.comp !== name) return;
    const old = [...this.el.querySelectorAll('.scene-comp')];
    const fin = () => { old.forEach((o) => o.remove()); this.el.classList.add('photo'); };
    if (instant || REDUCE || (!old.length && !this.boards.some((b) => b.has))) { this.el.append(full); this.layout(); fin(); return; }
    const q = this.d.quads[0].map(([x, y]) => `${(x * 100).toFixed(2)}% ${(y * 100).toFixed(2)}%`);
    const scr = mk(); scr.style.clipPath = `polygon(${q[0]},${q[1]},${q[1]},${q[0]})`; scr.style.transition = 'clip-path .46s steps(12,end)';
    full.style.opacity = '0'; full.style.transition = 'opacity .7s ease .38s';
    this.el.append(full, scr); this.layout();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    scr.style.clipPath = `polygon(${q[0]},${q[1]},${q[2]},${q[3]})`; full.style.opacity = '1';
    await new Promise((r) => setTimeout(r, 1120)); scr.remove(); fin();
  }
  unphoto() {
    if (!this.comp) return; this.comp = null; this.el.classList.remove('photo');
    for (const im of this.el.querySelectorAll('.scene-comp')) { im.style.transition = 'opacity .5s ease'; im.style.opacity = '0'; setTimeout(() => im.remove(), 520); }
  }
  async show(i, coin, opts = {}) {
    const b = this.boards[i]; if (!b) return;
    const comp = !opts.live && compFor(this.key, coin);
    if (comp) { if (i === 0) await this.photo(comp, opts.instant); return; }
    if (this.comp) { this.unphoto(); b.has = false; }
    await fontsReady; const art = await loadArt(artSrc(coin));
    const bctx = b.buf.getContext('2d'); drawAd(bctx, b.W, b.H, coin, art, opts); ledFinish(bctx, b.W, b.H);
    if (b.gctx) { b.gctx.clearRect(0, 0, b.g.width, b.g.height); b.gctx.drawImage(b.buf, 0, 0, b.g.width, b.g.height); }
    if (opts.instant || REDUCE || !b.has) { b.ctx.drawImage(b.buf, 0, 0); b.has = true; return; }
    return this.flip(b);
  }
  // Digital board slot change: a black frame, then LED modules refresh top to bottom
  flip(b) {
    const rows = 12, dark = 90, dur = 420; const t0 = performance.now(); const rh = Math.ceil(b.H / rows);
    return new Promise((res) => {
      const tick = (now) => {
        const t = now - t0;
        if (t < dark) { b.ctx.globalAlpha = 0.5; b.ctx.fillStyle = '#000'; b.ctx.fillRect(0, 0, b.W, b.H); b.ctx.globalAlpha = 1; requestAnimationFrame(tick); return; }
        const k = Math.min(1, (t - dark) / dur); const done = Math.floor(k * rows);
        b.ctx.fillStyle = '#050505'; b.ctx.fillRect(0, done * rh, b.W, b.H - done * rh);
        b.ctx.drawImage(b.buf, 0, 0, b.W, done * rh, 0, 0, b.W, done * rh);
        if (k < 1) { b.ctx.fillStyle = 'rgba(255,250,240,.85)'; b.ctx.fillRect(0, done * rh, b.W, Math.max(2, rh * 0.25)); requestAnimationFrame(tick); }
        else { b.ctx.drawImage(b.buf, 0, 0); res(); }
      };
      requestAnimationFrame(tick);
    });
  }
  snapshot(i = 0) { return this.boards[i].buf; }
}
