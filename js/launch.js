import { boot } from './common.js?v=1796956481';
import { Scene } from './board.js?v=1796956481';
import { fontsReady } from './ads.js?v=1796956481';

boot();
const $ = (id) => document.getElementById(id);
const mobile = innerWidth < 900;
const SW = [['#ff9a3c', '#1b0f04'], ['#2340ff', '#ffffff'], ['#ff4fa3', '#1a0610'], ['#ffe14a', '#1b1600'], ['#9ff0cf', '#06170f'], ['#121212', '#fff4e6'], ['#e8322b', '#ffffff'], ['#f4efe6', '#111111']];
let pal = SW[5], img = null;
const sw = $('sw');
SW.forEach((p, i) => { const b = document.createElement('button'); b.type = 'button'; b.style.background = p[0]; b.setAttribute('aria-label', 'Colour ' + p[0]); b.setAttribute('aria-pressed', String(i === 5));
  b.onclick = () => { pal = p; sw.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); render(); }; sw.append(b); });

const scene = new Scene($('lScene'), 'freeway2', { small: mobile, res: 1000, focus: [0.71, 0.27], anchor: mobile ? [0.5, 0.42] : [0.5, 0.38], boardMax: mobile ? 0.92 : 0.8 });
const coin = () => ({ t: ($('fTick').value || 'COIN').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) || 'COIN', name: $('fName').value, line: $('fLine').value || ' ', bg: pal[0], fg: pal[1], img });
let pend = null;
function render(flip) { clearTimeout(pend); pend = setTimeout(() => scene.show(0, coin(), { instant: !flip }), flip ? 0 : 60); }
scene.ready.then(() => { scene.boards[0].has = true; fontsReady.then(() => render(true)); });
['fName', 'fTick', 'fLine'].forEach((id) => $(id).addEventListener('input', () => render()));
$('fImg').addEventListener('change', (e) => { const f = e.target.files[0]; if (!f) return; img = URL.createObjectURL(f); $('fImgTxt').textContent = f.name; render(true); });
$('fSplit').addEventListener('input', (e) => { const v = +e.target.value; $('lAds').textContent = v + '%'; $('lYou').textContent = 100 - v + '%'; });
$('lf').addEventListener('submit', (e) => { e.preventDefault(); $('note').innerHTML = '<b style="color:var(--led)">Not live yet.</b> Launching opens when ad buying does. Nothing was sent anywhere.'; render(true); });
