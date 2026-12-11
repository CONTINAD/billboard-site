// The drive: a scroll-scrubbed night road lined with digital boards.
// One WebGL canvas, fog, screens with a signal shader, fake bloom (additive halos on the screens only).
import * as THREE from '../vendor/three.module.min.js';
import { COINS, HOUSE, drawAd, loadArt, artSrc, statsFor, fontsReady } from './ads.js?v=1796962007';

const SIG_V = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const SIG_F = `
uniform sampler2D uA; uniform sampler2D uB; uniform float uMix; uniform float uGlitch; uniform float uVel; uniform float uTime; uniform float uHover; uniform float uFade;
varying vec2 vUv;
float h(float n){ return fract(sin(n) * 43758.5453); }
vec3 samp(vec2 uv, float m, float split){
  vec3 a = vec3(texture2D(uA, uv + vec2(split,0.)).r, texture2D(uA, uv).g, texture2D(uA, uv - vec2(split,0.)).b);
  vec3 b = vec3(texture2D(uB, uv + vec2(split,0.)).r, texture2D(uB, uv).g, texture2D(uB, uv - vec2(split,0.)).b);
  return mix(a, b, m);
}
void main(){
  vec2 uv = vUv;
  float g = clamp(uGlitch + uHover * .45 + min(abs(uVel), 1.) * .55, 0., 1.5);
  float rows = 18.;
  float yy = 1. - vUv.y;
  float row = floor(yy * rows);
  float tick = floor(uTime * 24.);
  float band = step(.55, h(row * 3.1 + tick)) * g;
  uv.x += (h(row * 1.7 + tick * .37) - .5) * .07 * band;
  uv.y += (h(tick) - .5) * .006 * g;
  float split = .0015 + .011 * g;
  // slot change: LED rows refresh top to bottom
  float edge = uMix * 1.12;
  float m = 1. - smoothstep(edge - .05, edge, yy);
  vec3 col = samp(clamp(uv, .001, .999), m, split);
  float lead = (1. - smoothstep(0., .035, abs(yy - edge))) * step(.001, uMix) * step(uMix, .999);
  col += lead * .9;
  col *= .97 + .03 * sin(vUv.y * 700. + uTime * 6.);
  col *= 1.18;
  gl_FragColor = vec4(col * uFade, 1.);
}`;

function softRect(w = 256, h = 128, pad = 34) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.filter = `blur(${pad * 0.55}px)`; x.fillStyle = '#fff'; x.fillRect(pad, pad, w - pad * 2, h - pad * 2);
  const t = new THREE.CanvasTexture(c); return t;
}
function softDot(s = 128) {
  const c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d');
  const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, s, s); return new THREE.CanvasTexture(c);
}
function streakTex() {
  const c = document.createElement('canvas'); c.width = 32; c.height = 256; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 32, 256);
  const h = x.createLinearGradient(0, 0, 32, 0); h.addColorStop(0, 'rgba(0,0,0,1)'); h.addColorStop(.5, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,1)');
  x.globalCompositeOperation = 'destination-out'; x.fillStyle = h; x.fillRect(0, 0, 32, 256);
  return new THREE.CanvasTexture(c);
}
function roadTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const x = c.getContext('2d');
  x.fillStyle = '#0b0e11'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) { const v = 10 + Math.random() * 16; x.fillStyle = `rgb(${v},${v + 2},${v + 4})`; x.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); }
  x.fillStyle = 'rgba(230,226,210,.55)';
  [-1, 0, 1].forEach((k) => { const cx = 256 + k * 96; x.fillRect(cx - 2, 0, 4, 200); });
  x.fillStyle = 'rgba(255,190,90,.6)'; x.fillRect(16, 0, 5, 512); x.fillRect(491, 0, 5, 512);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 40); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
}

function adCanvas(coin, art, w = 1152, h = 384) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  drawAd(c.getContext('2d'), w, h, coin, art, { trades: coin.trades ?? statsFor(coin).trades, local: true });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
async function artFor(coin) {
  // A pasted coin's logo lives on DexScreener's CDN, which sends no CORS header, so WebGL can't use it.
  // The 3D board runs the house campaign with the coin's ticker; the photo boards elsewhere show the logo.
  if (coin.img) return loadArt('assets/ads/house.jpg');
  return loadArt(artSrc(coin));
}

// Layout of the road: boards alternate sides; the last one faces the camera.
const LANE_X = -2.4, EYE = 3.1, START_Z = 24, END_DRIVE_Z = -318;
const SLOTS = [
  { x: 17, z: -46, y: 12.5, ry: -0.42, a: 1, b: 4 },
  { x: -18, z: -92, y: 13.5, ry: 0.44, a: 2, b: 6 },
  { x: 18, z: -140, y: 12, ry: -0.4, a: 3, b: 0 },
  { x: -17, z: -190, y: 13, ry: 0.42, a: 5, b: 7 },
  { x: 18, z: -240, y: 13.5, ry: -0.44, a: 8, b: 2 },
  { x: -18, z: -288, y: 12.5, ry: 0.4, a: 6, b: 1 },
];
const FINAL = { x: 5, z: -392, y: 12.2, w: 25.5 };

export async function createDrive(canvas, { mobile = false, reduce = false, onPass = () => {}, onFlip = () => {} } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const FOG = new THREE.Color('#1a212b');
  const skyC = document.createElement('canvas'); skyC.width = 4; skyC.height = 512; const sx = skyC.getContext('2d');
  const sg = sx.createLinearGradient(0, 0, 0, 512);
  sg.addColorStop(0, '#05080d'); sg.addColorStop(.38, '#0e1620'); sg.addColorStop(.5, '#2a2a2e'); sg.addColorStop(.56, '#4a3428'); sg.addColorStop(.6, '#1a212b'); sg.addColorStop(1, '#0a0d11');
  sx.fillStyle = sg; sx.fillRect(0, 0, 4, 512);
  const skyT = new THREE.CanvasTexture(skyC); skyT.colorSpace = THREE.SRGBColorSpace; scene.background = skyT;
  scene.fog = new THREE.FogExp2(FOG, 0.0062);
  const camera = new THREE.PerspectiveCamera(mobile ? 62 : 48, 1, 0.1, 900);

  // sky haze: sodium glow on the horizon
  const hz = document.createElement('canvas'); hz.width = 4; hz.height = 256; const hx = hz.getContext('2d');
  const hg = hx.createLinearGradient(0, 0, 0, 256); hg.addColorStop(0, 'rgba(20,28,40,0)'); hg.addColorStop(.62, 'rgba(255,140,60,.28)'); hg.addColorStop(.74, 'rgba(255,170,90,.38)'); hg.addColorStop(1, 'rgba(40,30,30,0)');
  hx.fillStyle = hg; hx.fillRect(0, 0, 4, 256);
  const haze = new THREE.Mesh(new THREE.PlaneGeometry(1600, 180), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(hz), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  haze.position.set(0, 26, -540); scene.add(haze);

  // skyline silhouettes with a few lit windows
  // skyline: instanced towers with a procedural window grid (lit at random), plus red aviation lights on top
  const FAC_V = `varying vec3 vW; varying vec3 vN; varying float vSeed;
    void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vW = w.xyz;
      vN = normalize(mat3(instanceMatrix) * normal); vSeed = instanceMatrix[3].x * 0.137 + instanceMatrix[3].z * 0.071;
      gl_Position = projectionMatrix * viewMatrix * w; }`;
  const FAC_F = `varying vec3 vW; varying vec3 vN; varying float vSeed;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + vSeed * 91.3) * 43758.5453); }
    void main(){
      vec3 base = vec3(.022, .027, .036);
      if (abs(vN.y) > .5) { gl_FragColor = vec4(base * .7, 1.); return; }
      float u = abs(vN.x) > .5 ? vW.z : vW.x;
      vec2 g = vec2(u / 1.5, vW.y / 3.1); vec2 c = floor(g); vec2 f = fract(g);
      float win = step(.3, f.x) * step(f.x, .7) * step(.36, f.y) * step(f.y, .66);
      float zone = h(floor(c / vec2(6., 4.)) + 11.); // whole office floors on or off, not a checkerboard
      float r = h(c); float lit = step(.6, zone) * step(.55, r) * win + step(.97, r) * win;
      vec3 warm = vec3(1., .74, .42), cool = vec3(.62, .78, 1.);
      vec3 wc = mix(warm, cool, step(.95, h(c + 7.))) * (.55 + .45 * h(c + 3.));
      float dim = win * (1. - min(lit, 1.)) * .018;
      vec3 col = base + vec3(dim) + wc * min(lit, 1.) * .55;
      col *= .75 + .25 * smoothstep(0., 60., vW.y);
      gl_FragColor = vec4(col, 1.);
    }`;
  const NB = mobile ? 46 : 80;
  const sky = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.ShaderMaterial({ vertexShader: FAC_V, fragmentShader: FAC_F }), NB);
  const m4 = new THREE.Matrix4(); const rnd = mulberry(7); const beacons = [];
  for (let i = 0; i < NB; i++) {
    const side = i % 2 ? 1 : -1; const near = i < NB * 0.35;
    const x = side * (near ? 52 + rnd() * 60 : 70 + rnd() * 190); const z = near ? -140 - rnd() * 280 : -330 - rnd() * 230;
    const w = 12 + rnd() * 22; const h = near ? 30 + rnd() * 50 : 30 + rnd() * 120;
    m4.compose(new THREE.Vector3(x, h / 2 - 1, z), new THREE.Quaternion(), new THREE.Vector3(w, h, w * (0.7 + rnd() * 0.6))); sky.setMatrixAt(i, m4);
    if (h > 80) beacons.push(x, h + 0.6, z);
  }
  scene.add(sky);
  const bG = new THREE.BufferGeometry(); bG.setAttribute('position', new THREE.Float32BufferAttribute(beacons, 3));
  const beaconM = new THREE.PointsMaterial({ color: '#ff3b30', size: 3.2, sizeAttenuation: false, transparent: true, opacity: 1, fog: false });
  scene.add(new THREE.Points(bG, beaconM));
  // road + shoulders
  const road = new THREE.Mesh(new THREE.PlaneGeometry(30, 1100), new THREE.MeshBasicMaterial({ map: roadTex() }));
  road.rotation.x = -Math.PI / 2; road.position.set(0, 0, -480); scene.add(road);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 1100), new THREE.MeshBasicMaterial({ color: '#07090b' }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.05, -480); scene.add(ground);

  const dot = softDot(); const rect = softRect(); const streak = streakTex();
  const add = (o) => Object.assign({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, o);

  // street lamps: poles, sodium heads, pools on the wet road
  const lampZ = []; for (let z = 10; z > -520; z -= 26) lampZ.push(z);
  const poleG = new THREE.BoxGeometry(0.22, 9, 0.22); const darkM = new THREE.MeshBasicMaterial({ color: '#0a0c0f' });
  const poles = new THREE.InstancedMesh(poleG, darkM, lampZ.length * 2);
  const heads = []; const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial(add({ map: dot, color: '#ff9440', opacity: .5 })), lampZ.length * 2);
  let li = 0; const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  lampZ.forEach((z) => [-14.5, 14.5].forEach((x) => {
    m4.compose(new THREE.Vector3(x, 4.5, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)); poles.setMatrixAt(li, m4);
    m4.compose(new THREE.Vector3(x * 0.72, 0.03, z), q, new THREE.Vector3(16, 30, 1)); pools.setMatrixAt(li, m4);
    heads.push(x * 0.9, 9, z); li++;
  }));
  scene.add(poles, pools);
  const headG = new THREE.BufferGeometry(); headG.setAttribute('position', new THREE.Float32BufferAttribute(heads, 3));
  scene.add(new THREE.Points(headG, new THREE.PointsMaterial(add({ map: dot, color: '#ffb066', size: 7, sizeAttenuation: true, fog: true }))));

  // traffic: long-exposure trails. Tail lights go away from us, headlights come toward us.
  const N = mobile ? 34 : 64;
  const trailM = (c, o) => new THREE.MeshBasicMaterial(add({ map: streak, color: c, opacity: o, side: THREE.DoubleSide }));
  const tails = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), trailM('#ff3a2a', 1), N);
  const heads2 = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), trailM('#ffe3b8', .95), N);
  const cars = [];
  for (let i = 0; i < N; i++) {
    cars.push({ m: tails, i, x: 1.6 + (i % 3) * 3.6 + (rnd() - .5), z: 30 - rnd() * 620, v: -(26 + rnd() * 24), len: 7 + rnd() * 9 });
    cars.push({ m: heads2, i, x: -2.2 - (i % 3) * 3.6 - (rnd() - .5), z: 30 - rnd() * 620, v: 34 + rnd() * 26, len: 8 + rnd() * 10 });
  }
  scene.add(tails, heads2);
  const qT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  function stepCars(dt) {
    for (const c of cars) {
      c.z += c.v * dt; if (c.z < -620) c.z += 650; if (c.z > 30) c.z -= 650;
      m4.compose(new THREE.Vector3(c.x, 0.55, c.z), qT, new THREE.Vector3(0.45, c.len, 1)); c.m.setMatrixAt(c.i, m4);
    }
    tails.instanceMatrix.needsUpdate = true; heads2.instanceMatrix.needsUpdate = true;
  }
  stepCars(0);

  // boards
  const boards = []; const frameM = new THREE.MeshBasicMaterial({ color: '#0c0f13' }); const steelM = new THREE.MeshBasicMaterial({ color: '#111519' });
  const placeholder = new THREE.DataTexture(new Uint8Array([20, 24, 30, 255]), 1, 1); placeholder.needsUpdate = true;
  function makeBoard({ x, y, z, ry = 0, w = 15 }) {
    const h = w / 3; const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
    const u = { uA: { value: placeholder }, uB: { value: placeholder }, uMix: { value: 0 }, uGlitch: { value: 0 }, uVel: { value: 0 }, uTime: { value: 0 }, uHover: { value: 0 }, uFade: { value: 1 } };
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms: u, vertexShader: SIG_V, fragmentShader: SIG_F, fog: false }));
    screen.position.set(0, y, 0.42);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, h + 0.7, 0.8), frameM); frame.position.set(0, y, 0);
    const walk = new THREE.Mesh(new THREE.BoxGeometry(w + 1.4, 0.18, 1.6), steelM); walk.position.set(0, y - h / 2 - 0.7, 0.5);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, y - h / 2, 10), steelM); pole.position.set(0, (y - h / 2) / 2, -0.2);
    const glowM = new THREE.MeshBasicMaterial(add({ map: rect, color: '#ffffff', opacity: .55, fog: false }));
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(w * 2.1, h * 3.2), glowM); glow.position.set(0, y, -0.5);
    const poolM = new THREE.MeshBasicMaterial(add({ map: dot, color: '#ffffff', opacity: .22, fog: false }));
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.6, w * 1.1), poolM); pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.04, 5);
    const reflM = new THREE.MeshBasicMaterial(add({ map: streak, color: '#ffffff', opacity: .2, fog: false }));
    const refl = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.8, 30), reflM); refl.rotation.x = -Math.PI / 2; refl.position.set(0, 0.05, 12);
    g.add(glow, frame, walk, pole, screen, pool, refl); scene.add(g);
    const b = { g, screen, u, glowM, poolM, reflM, colA: new THREE.Color('#556'), colB: new THREE.Color('#556'), z, flipped: false, mix: 0 };
    boards.push(b); return b;
  }
  SLOTS.forEach((s) => makeBoard(s));
  const fin = makeBoard({ x: FINAL.x, y: FINAL.y, z: FINAL.z, w: FINAL.w });

  async function setTex(b, which, coin) {
    const art = await artFor(coin);
    const t = adCanvas(coin, art);
    const old = b.u[which].value; b.u[which].value = t; if (old !== placeholder) old.dispose();
    (which === 'uA' ? b.colA : b.colB).set(coin.img || !coin.art ? '#f19530' : coin.bg);
  }
  await fontsReady;
  await Promise.all(SLOTS.map((s, i) => Promise.all([setTex(boards[i], 'uA', COINS[s.a]), setTex(boards[i], 'uB', COINS[s.b])])));
  await Promise.all([setTex(fin, 'uA', COINS[9 % COINS.length] || COINS[0]), setTex(fin, 'uB', HOUSE)]);

  // camera path
  const pos = new THREE.Vector3(), look = new THREE.Vector3(), tmp = new THREE.Vector3();
  const finCam = new THREE.Vector3(FINAL.x, FINAL.y + 0.1, FINAL.z + (mobile ? 30 : 21));
  const finLook = new THREE.Vector3(FINAL.x, FINAL.y, FINAL.z); const finOff = new THREE.Vector3();
  const ease = (t) => t < .5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2; // expo-ish inOut
  function place(p) {
    const D = 0.8; // share of the scroll spent driving
    const d = Math.min(p / D, 1);
    const z = START_Z + (END_DRIVE_Z - START_Z) * d;
    const sway = Math.sin(d * Math.PI * 3) * 0.6;
    pos.set(LANE_X + sway, EYE + Math.sin(d * 40) * 0.03, z);
    look.set(LANE_X + sway * 1.6 + Math.sin(d * Math.PI * 2) * 2, 5.2, z - 70);
    if (p > D) {
      const k = ease((p - D) / (1 - D));
      pos.lerp(finCam, k); look.lerp(finLook, k);
    }
    camera.position.copy(pos); camera.lookAt(look);
  }

  // resize
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.fov = (w / h < 0.8 ? 70 : w / h < 1.2 ? 58 : 48); camera.updateProjectionMatrix();
    const a = camera.aspect, wide = a > 1.1;
    const fill = wide ? 0.54 : 0.86; // share of the width the last board takes
    const tH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const d = (FINAL.w / 2) / (tH * a * fill);
    const hw = tH * a * d, hh = tH * d;
    // slide the camera (no rotation, so the board stays square): desktop puts it upper right, phones put it high
    const ox = wide ? 0.36 * hw : 0, oy = wide ? 0.3 * hh : 0.4 * hh;
    finCam.set(FINAL.x - ox, FINAL.y - oy, FINAL.z + d); finLook.set(FINAL.x - ox, FINAL.y - oy, FINAL.z);
  }
  addEventListener('resize', size); size();

  // hover glitch
  const ray = new THREE.Raycaster(); const mouse = new THREE.Vector2(9, 9);
  canvas.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); });
  canvas.addEventListener('pointerleave', () => mouse.set(9, 9));
  const screens = boards.map((b) => b.screen);

  let progress = 0, vel = 0, t0 = performance.now(), last = t0, passed = 0;
  function flip(b, on) {
    b.flipped = on; onFlip(boards.indexOf(b), on);
    const u = b.u;
    if (reduce) { u.uMix.value = on ? 1 : 0; return; }
    gsap.to(u.uMix, { value: on ? 1 : 0, duration: 0.55, ease: 'none', delay: on ? 0.09 : 0 });
    gsap.fromTo(u.uGlitch, { value: 1 }, { value: 0, duration: 0.9, ease: 'expo.out' });
  }
  function frame(now = performance.now()) {
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    place(progress);
    if (!reduce) stepCars(dt);
    const time = (now - t0) / 1000;
    beaconM.opacity = 0.25 + 0.75 * (Math.sin(time * 2.4) > 0.55 ? 1 : 0.15);
    ray.setFromCamera(mouse, camera); const hit = mouse.x < 5 ? ray.intersectObjects(screens)[0] : null;
    let n = 0;
    for (const b of boards) {
      const u = b.u; u.uTime.value = time; u.uVel.value = vel;
      u.uHover.value += ((hit && hit.object === b.screen ? 1 : 0) - u.uHover.value) * 0.12;
      const dz = camera.position.z - b.z;
      // flip as you approach (the final board flips near the end of the drive)
      const near = b === fin ? progress > 0.86 : dz < 78;
      if (near !== b.flipped) flip(b, near);
      if (b !== fin && dz < -2) n++;
      const c = tmp.copy(b.colA).lerp(b.colB, u.uMix.value);
      b.glowM.color.copy(c).multiplyScalar(1.9); b.poolM.color.copy(c).multiplyScalar(1.4); b.reflM.color.copy(c).multiplyScalar(1.4);
      const dist = Math.abs(dz); const f = Math.max(0, Math.min(1, 1.3 - dist / 420));
      b.glowM.opacity = 0.85 * f; b.poolM.opacity = 0.3 * f; b.reflM.opacity = 0.28 * f; u.uFade.value = 0.35 + 0.65 * f;
    }
    if (n !== passed) { if (n > passed) onPass(n); passed = n; }
    renderer.render(scene, camera);
  }
  renderer.compile(scene, camera);

  return {
    set(p, v) { progress = p; vel = v; },
    frame,
    async setYours(coin) { await setTex(fin, 'uB', coin); if (fin.flipped) { fin.u.uMix.value = 0; flip(fin, true); } },
    boards: SLOTS.length,
    dispose() { renderer.dispose(); },
  };
}

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
