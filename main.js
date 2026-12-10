import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';

/* =========================================================================
   Setup
   ========================================================================= */

const root = document.documentElement;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fallbackFired = root.classList.contains('no-robot');
window.__robotStarted = true;

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const canvas = $('#stage');
const beamSvg = $('#beam');
const beamLine = $('line', beamSvg);
const beamNib = $('.nib', beamSvg);
const col = $('.col');
const portrait = $('.portrait');
const portraitImg = $('img', portrait);
const ringCircle = $('.ring circle', portrait);
const typedEls = $$('[data-type]');
const [nameEl, roleEl, placeEl, bioEl] = typedEls;
const contactItems = $$('.contacts li');

const RING_LEN = 308;
const INK = 0x5e5e5e;

// Wrap every typed element into (screen-reader copy) + (per-character spans).
for (const el of typedEls) {
  const text = el.textContent.trim().replace(/\s+/g, ' ');
  el.textContent = '';
  const sr = document.createElement('span');
  sr.className = 'sr-only';
  sr.textContent = text;
  const vis = document.createElement('span');
  vis.setAttribute('aria-hidden', 'true');
  const chars = [];
  text.split(' ').forEach((word, wi, words) => {
    const w = document.createElement('span');
    w.className = 'w';
    for (const c of word) {
      const ch = document.createElement('span');
      ch.className = 'ch';
      ch.textContent = c;
      w.appendChild(ch);
      chars.push(ch);
    }
    vis.appendChild(w);
    if (wi < words.length - 1) vis.appendChild(document.createTextNode(' '));
  });
  el.append(sr, vis);
  el._chars = chars;
  el.classList.add('is-wrapped');
}

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (err) {
  root.classList.remove('js-intro', 'intro-running');
  root.classList.add('no-robot');
  throw err;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setClearColor(0xffffff, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.85;

const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
const TAN = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));

const key = new THREE.DirectionalLight(0xffffff, 1.6);
key.position.set(-3, 5, 4);
scene.add(key);
const rim = new THREE.DirectionalLight(0xffffff, 0.6);
rim.position.set(4, 2, -3);
scene.add(rim);
scene.add(new THREE.HemisphereLight(0xffffff, 0xe6e6e6, 0.55));

/* =========================================================================
   Robot
   ========================================================================= */

const mShell = new THREE.MeshPhysicalMaterial({
  color: 0xf3f3f3, roughness: 0.38, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.25,
});
const mInk = new THREE.MeshStandardMaterial({ color: 0x6a6a6a, roughness: 0.45, metalness: 0.15 });
const mVisor = new THREE.MeshPhysicalMaterial({
  color: INK, roughness: 0.16, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.06,
});
const mLight = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });

const mesh = (geo, mat) => new THREE.Mesh(geo, mat);

const robot = new THREE.Group(); // root: bob, hop, body yaw
scene.add(robot);
const body = new THREE.Group();
robot.add(body);

body.add(mesh(new RoundedBoxGeometry(0.98, 0.9, 0.74, 6, 0.3), mShell));

const chest = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 40), mInk);
chest.rotation.x = Math.PI / 2;
chest.position.set(0, 0.06, 0.37);
body.add(chest);
const chestDot = mesh(new THREE.CircleGeometry(0.045, 32), mLight);
chestDot.position.set(0, 0.06, 0.397);
body.add(chestDot);

const pelvis = mesh(new RoundedBoxGeometry(0.62, 0.2, 0.48, 4, 0.08), mInk);
pelvis.position.y = -0.5;
body.add(pelvis);

function makeLeg(side) {
  const hip = new THREE.Group();
  hip.position.set(side * 0.235, -0.56, 0);
  body.add(hip);
  hip.add(mesh(new THREE.SphereGeometry(0.15, 24, 16), mInk));
  const thigh = mesh(new THREE.CapsuleGeometry(0.135, 0.15, 8, 24), mShell);
  thigh.position.y = -0.2;
  hip.add(thigh);

  const knee = new THREE.Group();
  knee.position.y = -0.4;
  hip.add(knee);
  knee.add(mesh(new THREE.SphereGeometry(0.135, 24, 16), mInk));
  const shin = mesh(new THREE.CapsuleGeometry(0.125, 0.13, 8, 24), mShell);
  shin.position.y = -0.18;
  knee.add(shin);

  const ankle = new THREE.Group();
  ankle.position.y = -0.37;
  knee.add(ankle);
  const foot = mesh(new RoundedBoxGeometry(0.32, 0.13, 0.42, 4, 0.055), mInk);
  foot.position.set(0, -0.04, 0.06);
  ankle.add(foot);
  return { hip, knee, ankle };
}
const legL = makeLeg(1);
const legR = makeLeg(-1);

const neck = mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.16, 32), mInk);
neck.position.y = 0.5;
body.add(neck);

// Head (pivot at the neck so it can look around)
const headPivot = new THREE.Group();
headPivot.position.y = 0.56;
body.add(headPivot);

const head = mesh(new RoundedBoxGeometry(1.22, 0.86, 0.92, 6, 0.28), mShell);
head.position.y = 0.45;
headPivot.add(head);

const visor = mesh(new RoundedBoxGeometry(0.92, 0.54, 0.14, 5, 0.12), mVisor);
visor.position.set(0, 0.45, 0.41);
headPivot.add(visor);

const eyes = [];
for (const side of [-1, 1]) {
  const g = new THREE.Group();
  g.position.set(side * 0.2, 0.46, 0.49);
  const pill = mesh(new RoundedBoxGeometry(0.13, 0.21, 0.03, 3, 0.06), mLight);
  const arc = mesh(new THREE.TorusGeometry(0.068, 0.024, 10, 28, Math.PI), mLight);
  arc.position.y = -0.035;
  arc.visible = false;
  g.add(pill, arc);
  headPivot.add(g);
  eyes.push({ g, pill, arc });

  const ear = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 32), mInk);
  ear.rotation.z = Math.PI / 2;
  ear.position.set(side * 0.635, 0.45, 0);
  headPivot.add(ear);
}

const stem = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 12), mInk);
stem.position.y = 0.97;
headPivot.add(stem);
const bulb = mesh(new THREE.SphereGeometry(0.068, 24, 16), mInk);
bulb.position.y = 1.11;
headPivot.add(bulb);

function makeArm(side) {
  const shoulder = new THREE.Group();
  shoulder.position.set(side * 0.6, 0.26, 0);
  body.add(shoulder);
  shoulder.add(mesh(new THREE.SphereGeometry(0.14, 24, 16), mInk));
  const upper = mesh(new THREE.CapsuleGeometry(0.1, 0.24, 8, 20), mShell);
  upper.position.y = -0.22;
  shoulder.add(upper);

  const elbow = new THREE.Group();
  elbow.position.y = -0.42;
  shoulder.add(elbow);
  elbow.add(mesh(new THREE.SphereGeometry(0.105, 20, 14), mInk));
  const fore = mesh(new THREE.CapsuleGeometry(0.092, 0.2, 8, 20), mShell);
  fore.position.y = -0.19;
  elbow.add(fore);
  const hand = mesh(new THREE.SphereGeometry(0.12, 24, 16), mInk);
  hand.position.y = -0.4;
  elbow.add(hand);

  let tip = null;
  if (side === -1) {
    const pen = new THREE.Group();
    pen.position.y = -0.4;
    elbow.add(pen);
    const barrel = mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.34, 16), mVisor);
    barrel.position.y = -0.14;
    pen.add(barrel);
    const nib = mesh(new THREE.ConeGeometry(0.032, 0.08, 16), mLight);
    nib.rotation.x = Math.PI;
    nib.position.y = -0.35;
    pen.add(nib);
    tip = new THREE.Object3D();
    tip.position.y = -0.4;
    pen.add(tip);
  }
  return { shoulder, elbow, tip };
}

const armR = makeArm(-1); // robot's right = screen left, holds the pen
const armL = makeArm(1);
const penTip = armR.tip;

// Soft contact shadow
const shadowTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(94,94,94,0.55)');
  grd.addColorStop(0.5, 'rgba(94,94,94,0.18)');
  grd.addColorStop(1, 'rgba(94,94,94,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
const shadow = mesh(
  new THREE.PlaneGeometry(1.7, 1.7),
  new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false })
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = -1.435;
scene.add(shadow);

// Rest poses
const DOWN = new THREE.Vector3(0, -1, 0);
const REST = {
  rShoulder: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15, 0, -0.14)),
  rElbow: new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.05, 0, 0)),
  lShoulder: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.05, 0, 0.13)),
  lElbow: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.35, 0, 0)),
  wave: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 2.55)),
  ident: new THREE.Quaternion(),
};
armR.shoulder.quaternion.copy(REST.rShoulder);
armR.elbow.quaternion.copy(REST.rElbow);
armL.shoulder.quaternion.copy(REST.lShoulder);
armL.elbow.quaternion.copy(REST.lElbow);

/* =========================================================================
   State, layout, helpers
   ========================================================================= */

const S = {
  camMix: 0,          // 0 = close-up intro, 1 = final placement
  eyesOn: 0,
  writePt: null,      // where the beam lands (client px)
  armPt: null,        // where the pen points (client px)
  armPtS: null,       // smoothed
  beamOn: false,
  writing: false,
  lookContent: false,
  hoverEl: null,
  pointer: { x: 0, y: 0, t: -1e9 },
  waveStart: 0, waveUntil: 0,
  happyUntil: 0,
  nextBlink: 1500, blinkStart: -1e9,
  flick: 0, pulse: 0,
  hopY: 0, hopTuck: 0,
  walkAmt: 0, walkPhase: 0,
  scrollGoal: null,
};

const L = { W: 1, H: 1, corner: false, tx: 0, ty: 0, dFinal: 10, dIntro: 3.3 };
const ROBOT_H = 3.2;   // feet (-1.43) to antenna (1.75)
const ROBOT_CY = 0.16;

// Phones: the part of the screen that is always visible. Safari's toolbars can
// sit over the bottom of the page, so measure the smallest viewport (svh) and
// the home-indicator inset, and keep the robot above both.
const probe = document.createElement('div');
probe.setAttribute('aria-hidden', 'true');
probe.style.cssText =
  'position:fixed;left:0;top:0;width:0;visibility:hidden;pointer-events:none;' +
  'height:100vh;height:100svh;padding-bottom:env(safe-area-inset-bottom);box-sizing:content-box;';
document.body.appendChild(probe);

function visibleBottom() {
  const svh = probe.getBoundingClientRect().height - (parseFloat(getComputedStyle(probe).paddingBottom) || 0);
  const safe = parseFloat(getComputedStyle(probe).paddingBottom) || 0;
  const vv = window.visualViewport ? window.visualViewport.height : L.H;
  return Math.min(L.H, vv, svh || L.H) - safe;
}

function layout() {
  L.W = window.innerWidth;
  L.H = window.innerHeight;
  renderer.setSize(L.W, L.H, false);
  camera.aspect = L.W / L.H;

  const colRight = col.getBoundingClientRect().right;
  const space = L.W - colRight;
  L.corner = L.W < 880 || space < 280;

  let px;
  if (!L.corner) {
    px = Math.min(L.H * 0.5, space * 1.25, 520);
    L.tx = colRight + space * 0.5;
    L.ty = L.H * 0.53;
  } else {
    px = Math.max(235, Math.min(290, L.H * 0.35));
    // Leave room on the right for the raised hand when it waves.
    L.tx = L.W - px * 0.4 - 10;
    L.ty = visibleBottom() - px * 0.53 - 10;
  }
  // Space from the robot's head to the bottom of the window, plus a small gap.
  L.reserve = L.corner ? Math.ceil(L.H - (L.ty - px * 0.5) + 14) : 48;
  root.style.setProperty('--robot-reserve', `${L.corner ? L.reserve : 0}px`);
  L.dFinal = ROBOT_H / ((px / L.H) * 2 * TAN);

  // Opening shot: the whole robot, centred, with room around it.
  const byHeight = ROBOT_H / 0.56 / (2 * TAN);
  const byWidth = 3.1 / (2 * TAN * camera.aspect);
  L.dIntro = Math.max(byHeight, byWidth);
}

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const linear = (t) => t;

function updateCamera() {
  const m = S.camMix;
  const dist = lerp(L.dIntro, L.dFinal, m);
  const lookY = ROBOT_CY;
  camera.position.set(0, lookY + 0.06 * dist, dist);
  camera.lookAt(0, lookY, 0);
  camera.setViewOffset(L.W, L.H, lerp(0, L.W / 2 - L.tx, m), lerp(0, L.H / 2 - L.ty, m), L.W, L.H);
  camera.updateMatrixWorld();
}

const _ray = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
function screenToWorld(x, y, z, out = new THREE.Vector3()) {
  _ndc.set((x / L.W) * 2 - 1, -(y / L.H) * 2 + 1);
  _ray.setFromCamera(_ndc, camera);
  _plane.constant = -z;
  return _ray.ray.intersectPlane(_plane, out) || out.set(0, ROBOT_CY, z);
}

const _v = new THREE.Vector3();
function tipScreen() {
  penTip.getWorldPosition(_v).project(camera);
  return { x: (_v.x + 1) / 2 * L.W, y: (1 - _v.y) / 2 * L.H };
}

// Promise-based timers and tweens that a skip can cut short.
const pending = new Set();
function wait(ms) {
  return new Promise((res) => {
    const o = { res, t: setTimeout(() => { pending.delete(o); res(); }, ms) };
    pending.add(o);
  });
}
function flushWaits() {
  for (const o of pending) { clearTimeout(o.t); o.res(); }
  pending.clear();
}

const tweens = new Map();
function tween(key, from, to, dur, ease, onUpdate) {
  const prev = tweens.get(key);
  if (prev) prev.done();
  return new Promise((res) => {
    const t0 = performance.now();
    const tw = {
      done() { if (tweens.get(key) === tw) tweens.delete(key); res(); },
      step(now) {
        const p = dur <= 0 ? 1 : Math.min(1, (now - t0) / dur);
        onUpdate(from + (to - from) * ease(p));
        if (p >= 1) tw.done();
      },
    };
    tweens.set(key, tw);
  });
}

function requestScrollFor(rect) {
  const limit = L.H - L.reserve;
  if (rect.bottom > limit) {
    const maxScroll = document.documentElement.scrollHeight - L.H;
    const goal = Math.min(maxScroll, window.scrollY + rect.bottom - limit + 24);
    S.scrollGoal = Math.max(S.scrollGoal ?? window.scrollY, goal);
  }
}

/* =========================================================================
   Frame loop
   ========================================================================= */

const _look = new THREE.Vector3();
const _hp = new THREE.Vector3();
const _sp = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _qa = new THREE.Quaternion();
const _e = new THREE.Euler();
let lastT = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  const t = now / 1000;

  for (const tw of [...tweens.values()]) tw.step(now);

  updateCamera();
  updateRobot(t, dt, now);
  robot.updateMatrixWorld(true);
  updateBeam();

  if (S.scrollGoal != null) {
    const d = S.scrollGoal - window.scrollY;
    if (Math.abs(d) < 1) S.scrollGoal = null;
    else window.scrollTo(0, window.scrollY + d * 0.14);
  }

  renderer.render(scene, camera);
}

function updateRobot(t, dt, now) {
  const k = (rate) => 1 - Math.exp(-dt * rate);

  // Walk cycle, breathing, hop
  const w = S.walkAmt;
  S.walkPhase += dt * 8.5 * w;
  const sw = Math.sin(S.walkPhase);
  const cw = Math.cos(S.walkPhase);
  const tuck = S.hopTuck;
  legL.hip.rotation.x = -sw * 0.5 * w - tuck * 0.45;
  legR.hip.rotation.x = sw * 0.5 * w - tuck * 0.45;
  legL.knee.rotation.x = Math.max(0, cw) * 0.8 * w + tuck * 0.9;
  legR.knee.rotation.x = Math.max(0, -cw) * 0.8 * w + tuck * 0.9;
  for (const leg of [legL, legR]) leg.ankle.rotation.x = -(leg.hip.rotation.x + leg.knee.rotation.x) * 0.6;

  const step = (1 - Math.abs(sw)) * 0.05 * w;
  const lift = S.hopY;
  robot.position.y = step + lift;
  body.position.y = reduceMotion ? 0 : Math.sin(t * 2.1) * 0.008;
  shadow.scale.setScalar(1 - lift * 0.9);
  shadow.material.opacity = clamp(1 - lift * 1.6, 0.3, 1);

  // Smoothed pen target
  if (S.armPt) {
    if (!S.armPtS) S.armPtS = { ...S.armPt };
    S.armPtS.x = lerp(S.armPtS.x, S.armPt.x, k(14));
    S.armPtS.y = lerp(S.armPtS.y, S.armPt.y, k(14));
  } else S.armPtS = null;

  // Where to look
  let hasLook = true;
  if (w > 0.2) _look.copy(camera.position);
  else if (S.writePt) screenToWorld(S.writePt.x, S.writePt.y, 0.6, _look);
  else if (S.armPtS) screenToWorld(S.armPtS.x, S.armPtS.y, 0.6, _look);
  else if (S.hoverEl) {
    const r = S.hoverEl.getBoundingClientRect();
    screenToWorld(r.left + Math.min(r.width, 260) / 2, r.top + r.height / 2, 0.8, _look);
  } else if (S.camMix < 0.5) _look.copy(camera.position);
  else if (now - S.pointer.t < 6000) screenToWorld(S.pointer.x, S.pointer.y, 2.4, _look);
  else if (S.lookContent) {
    const r = col.getBoundingClientRect();
    screenToWorld(r.left + r.width * 0.4, Math.min(L.H * 0.5, r.top + r.height * 0.5), 1.2, _look);
  } else hasLook = false;

  headPivot.getWorldPosition(_hp);
  _hp.y += 0.45;
  let yaw = Math.sin(t * 0.45) * 0.12;
  let pitch = Math.sin(t * 0.31) * 0.05;
  if (hasLook) {
    const dx = _look.x - _hp.x, dy = _look.y - _hp.y, dz = _look.z - _hp.z;
    yaw = Math.atan2(dx, Math.max(dz, 0.25));
    pitch = Math.atan2(dy, Math.hypot(dx, dz));
  }
  // While walking, turn to face the direction of travel (screen right).
  const bodyYaw = lerp(clamp(yaw * 0.35, -0.3, 0.3), 1.2, w);
  robot.rotation.y = lerp(robot.rotation.y, bodyYaw, k(w > 0.05 ? 7 : 4));
  headPivot.rotation.y = lerp(headPivot.rotation.y, clamp(yaw - robot.rotation.y, -0.5, 0.5), k(8));
  headPivot.rotation.x = lerp(headPivot.rotation.x, clamp(-pitch, -0.42, 0.42), k(8));
  headPivot.rotation.z = lerp(headPivot.rotation.z, S.writing ? -0.06 : 0, k(4));

  // Right arm: point the pen at the target, else rest
  S.flick *= Math.exp(-dt * 4.5);
  if (S.armPtS) {
    body.updateMatrixWorld(true);
    armR.shoulder.getWorldPosition(_sp);
    screenToWorld(S.armPtS.x, S.armPtS.y, 0.6, _look);
    _look.y += S.flick * 1.6;
    _look.sub(_sp).normalize();
    body.getWorldQuaternion(_q).invert();
    _look.applyQuaternion(_q);
    _qa.setFromUnitVectors(DOWN, _look);
    armR.shoulder.quaternion.slerp(_qa, k(12));
    armR.elbow.quaternion.slerp(REST.ident, k(10));
  } else {
    // Rest, with arms swinging opposite the legs while walking
    _qa.setFromEuler(_e.set(0.15 - sw * 0.45 * w, 0, -0.14));
    armR.shoulder.quaternion.slerp(w > 0.01 ? _qa : REST.rShoulder, k(w > 0.01 ? 12 : 6));
    armR.elbow.quaternion.slerp(REST.rElbow, k(6));
  }

  // Left arm: wave or rest
  if (now < S.waveUntil) {
    armL.shoulder.quaternion.slerp(REST.wave, k(10));
    const wt = (now - S.waveStart) / 1000;
    armL.elbow.rotation.set(0, 0, Math.sin(wt * 12) * 0.5);
  } else {
    _qa.setFromEuler(_e.set(0.05 + sw * 0.45 * w, 0, 0.13));
    armL.shoulder.quaternion.slerp(w > 0.01 ? _qa : REST.lShoulder, k(w > 0.01 ? 12 : 6));
    armL.elbow.quaternion.slerp(REST.lElbow, k(6));
  }

  // Eyes: blink, happy arcs
  if (now > S.nextBlink) {
    S.blinkStart = now;
    S.nextBlink = now + 2400 + Math.random() * 3600;
  }
  const bp = (now - S.blinkStart) / 160;
  const blink = bp >= 0 && bp < 1 ? 1 - Math.sin(bp * Math.PI) * 0.92 : 1;
  const happy = now < S.happyUntil || !!S.hoverEl;
  for (const e of eyes) {
    e.g.visible = S.eyesOn > 0.02;
    e.pill.visible = !happy;
    e.arc.visible = happy;
    e.g.scale.set(1, Math.max(0.02, S.eyesOn * (happy ? 1 : blink)), 1);
  }

  // Chest light pulses while writing, flashes on throws
  S.pulse *= Math.exp(-dt * 6);
  const glow = (S.writing ? 0.22 + Math.sin(t * 16) * 0.18 : 0) + S.pulse * 0.6;
  chestDot.scale.setScalar(1 + glow);
  bulb.position.y = 1.11 + Math.sin(t * 3.1) * 0.012;
}

function updateBeam() {
  if (S.beamOn && S.writePt) {
    const a = tipScreen();
    beamLine.setAttribute('x1', a.x.toFixed(1));
    beamLine.setAttribute('y1', a.y.toFixed(1));
    beamLine.setAttribute('x2', S.writePt.x.toFixed(1));
    beamLine.setAttribute('y2', S.writePt.y.toFixed(1));
    beamNib.setAttribute('cx', S.writePt.x.toFixed(1));
    beamNib.setAttribute('cy', S.writePt.y.toFixed(1));
    beamSvg.classList.add('on');
  } else {
    beamSvg.classList.remove('on');
  }
}

/* =========================================================================
   The intro: the robot writes the page
   ========================================================================= */

let introRunning = false;
let skipped = false;
let runId = 0;
const ghosts = new Set();

function resetContent() {
  for (const el of typedEls) for (const c of el._chars) c.classList.remove('on');
  for (const li of contactItems) li.classList.remove('in');
  ringCircle.style.strokeDashoffset = '';
  portraitImg.style.clipPath = '';
}

function setWrite(x, y) {
  S.writePt = { x, y };
  S.armPt = S.writePt;
}

async function drawPortrait(alive) {
  S.writing = true;
  S.beamOn = true;
  await tween('ring', 0, 1, 1200, easeInOutSine, (p) => {
    ringCircle.style.strokeDashoffset = String(RING_LEN * (1 - p));
    const r = portrait.getBoundingClientRect();
    const R = r.width * 0.49;
    const a = -Math.PI / 2 + p * Math.PI * 2;
    setWrite(r.left + r.width / 2 + Math.cos(a) * R, r.top + r.height / 2 + Math.sin(a) * R);
    requestScrollFor(r);
  });
  if (!alive()) return;
  await tween('photo', 0, 1, 620, easeOutCubic, (p) => {
    portraitImg.style.clipPath = `circle(${(p * 50).toFixed(2)}% at 50% 50%)`;
    const r = portrait.getBoundingClientRect();
    setWrite(r.left + r.width / 2, r.top + r.height / 2);
  });
}

function typeEl(el, msPerChar) {
  const chars = el._chars;
  const n = chars.length;
  let shown = 0;
  S.writing = true;
  S.beamOn = true;
  const r0 = chars[0].getBoundingClientRect();
  setWrite(r0.left, r0.top + r0.height * 0.55);
  return tween('type', 0, n, n * msPerChar, linear, (v) => {
    const target = Math.min(n, Math.ceil(v));
    while (shown < target) chars[shown++].classList.add('on');
    if (shown > 0) {
      const r = chars[shown - 1].getBoundingClientRect();
      setWrite(r.right, r.top + r.height * 0.55);
      requestScrollFor(r);
    }
  });
}

async function throwOne(li, alive) {
  const a = $('a', li);
  const r = a.getBoundingClientRect();
  S.armPt = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  S.flick = 1;
  S.pulse = 1;
  await wait(90); // let the arm swing before release
  if (!alive()) return;

  const tip = tipScreen();
  const g = a.cloneNode(true);
  g.removeAttribute('href');
  g.removeAttribute('target');
  g.removeAttribute('aria-label');
  g.removeAttribute('data-tip');
  g.setAttribute('aria-hidden', 'true');
  g.tabIndex = -1;
  g.classList.add('ghost');
  Object.assign(g.style, {
    left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`,
  });
  document.body.appendChild(g);
  ghosts.add(g);

  const dx = tip.x - (r.left + r.width / 2);
  const dy = tip.y - (r.top + r.height / 2);
  const cx = dx * 0.45;
  const cy = Math.min(dy, 0) - 170;
  const frames = [];
  const N = 18;
  for (let i = 0; i <= N; i++) {
    const p = i / N;
    const q = 1 - p;
    const x = q * q * dx + 2 * q * p * cx;
    const y = q * q * dy + 2 * q * p * cy;
    const s = 0.12 + 0.88 * easeOutCubic(p) + (p > 0.85 ? Math.sin((p - 0.85) / 0.15 * Math.PI) * 0.025 : 0);
    const rot = (1 - easeOutCubic(p)) * -220;
    frames.push({
      transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${rot.toFixed(2)}deg) scale(${s.toFixed(3)})`,
      opacity: Math.min(1, p * 5),
    });
  }
  const anim = g.animate(frames, { duration: 720, easing: 'cubic-bezier(.25,.6,.3,1)', fill: 'forwards' });
  await anim.finished.catch(() => {});
  ghosts.delete(g);
  g.remove();
  if (alive()) li.classList.add('in');
}

async function throwRows(alive) {
  const last = contactItems[contactItems.length - 1];
  requestScrollFor(last.getBoundingClientRect());
  for (let i = 0; i < 40 && S.scrollGoal != null; i++) await wait(30);
  if (!alive()) return;
  const flights = [];
  for (const li of contactItems) {
    flights.push(throwOne(li, alive));
    await wait(300);
    if (!alive()) return;
  }
  await Promise.all(flights);
}

async function runIntro() {
  const id = ++runId;
  const alive = () => !skipped && id === runId;
  introRunning = true;
  skipped = false;
  root.classList.add('js-intro', 'intro-running');
  resetContent();
  S.lookContent = false;

  // Coming back from a replay: zoom back in and power down first.
  if (S.camMix > 0.001) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    tween('eyes', S.eyesOn, 0, 350, linear, (v) => (S.eyesOn = v));
    await tween('cam', S.camMix, 0, 1300, easeInOutCubic, (v) => (S.camMix = v));
    if (!alive()) return;
  } else {
    S.eyesOn = 0;
  }

  await wait(220);
  if (!alive()) return;

  // Boot: eyes flicker on
  for (const [v, ms] of [[1, 70], [0, 90], [1, 50], [0, 170], [1, 0]]) {
    S.eyesOn = v;
    if (ms) await wait(ms);
    if (!alive()) return;
  }
  await wait(380);
  if (!alive()) return;

  // Hello
  S.waveStart = performance.now();
  S.waveUntil = S.waveStart + 1500;
  S.happyUntil = S.waveUntil + 100;
  await wait(1650);
  if (!alive()) return;

  // Walk over to the right, then turn to face the empty page
  S.lookContent = true;
  tween('walk', S.walkAmt, 1, 320, easeOutCubic, (v) => (S.walkAmt = v));
  await tween('cam', 0, 1, 2200, easeInOutSine, (v) => (S.camMix = v));
  if (!alive()) return;
  await tween('walk', S.walkAmt, 0, 380, easeOutCubic, (v) => (S.walkAmt = v));
  if (!alive()) return;
  await wait(350);
  if (!alive()) return;
  if (document.fonts && document.fonts.status !== 'loaded') {
    await Promise.race([document.fonts.ready, wait(1200)]);
    if (!alive()) return;
  }

  await drawPortrait(alive);
  if (!alive()) return;
  await wait(160);
  if (!alive()) return;

  await typeEl(nameEl, 64);
  if (!alive()) return;
  await wait(180);
  if (!alive()) return;
  await typeEl(roleEl, 38);
  if (!alive()) return;
  await wait(120);
  if (!alive()) return;
  await typeEl(placeEl, 30);
  if (!alive()) return;
  await wait(180);
  if (!alive()) return;
  await typeEl(bioEl, 5.5);
  if (!alive()) return;

  S.beamOn = false;
  S.writePt = null;
  S.writing = false;
  await wait(220);
  if (!alive()) return;

  await throwRows(alive);
  if (!alive()) return;
  await wait(250);
  if (!alive()) return;
  finish();
  // On small screens, leave the last row clear of the robot in the corner.
  if (L.corner) {
    const r = contactItems[contactItems.length - 1].getBoundingClientRect();
    const limit = L.H - L.reserve;
    if (r.bottom > limit) window.scrollBy({ top: r.bottom - limit + 16, behavior: 'smooth' });
  }
}

function finish() {
  if (!introRunning) return;
  introRunning = false;
  skipped = true;
  flushWaits();
  for (const [k, tw] of [...tweens]) if (k !== 'cam') tw.done();
  for (const g of ghosts) { g.getAnimations().forEach((a) => a.cancel()); g.remove(); }
  ghosts.clear();

  S.writePt = null;
  S.armPt = null;
  S.beamOn = false;
  S.writing = false;
  S.scrollGoal = null;
  S.lookContent = true;
  S.eyesOn = 1;
  S.happyUntil = performance.now() + 1500;
  if (S.walkAmt > 0) tween('walk', S.walkAmt, 0, 400, easeOutCubic, (v) => (S.walkAmt = v));

  ringCircle.style.strokeDashoffset = '';
  portraitImg.style.clipPath = '';
  root.classList.remove('js-intro', 'intro-running');

  if (S.camMix < 0.999) {
    tween('cam', S.camMix, 1, 500 + 700 * (1 - S.camMix), easeInOutCubic, (v) => (S.camMix = v));
  }
}

function showFinalInstantly() {
  introRunning = false;
  S.camMix = 1;
  S.eyesOn = 1;
  S.lookContent = true;
  root.classList.remove('js-intro', 'intro-running', 'no-robot');
}

/* =========================================================================
   Interaction
   ========================================================================= */

function skip() {
  if (introRunning) finish();
}

// While the robot is writing, the page holds still: scrolling, swiping and
// scroll keys are ignored so the intro always plays through. Escape still skips.
const SCROLL_KEYS = new Set([' ', 'Spacebar', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End']);
window.addEventListener('keydown', (e) => {
  if (!introRunning) return;
  if (e.key === 'Escape') skip();
  else if (SCROLL_KEYS.has(e.key)) e.preventDefault();
});
const holdScroll = (e) => { if (introRunning && e.cancelable) e.preventDefault(); };
window.addEventListener('wheel', holdScroll, { passive: false });
window.addEventListener('touchmove', holdScroll, { passive: false });

// Raycast against the robot for hover + click
const _hitRay = new THREE.Raycaster();
function robotHit(x, y) {
  _ndc.set((x / L.W) * 2 - 1, -(y / L.H) * 2 + 1);
  _hitRay.setFromCamera(_ndc, camera);
  return _hitRay.intersectObject(robot, true).length > 0;
}

function poke() {
  const now = performance.now();
  S.waveStart = now;
  S.waveUntil = now + 1300;
  S.happyUntil = now + 1500;
  S.pulse = 1;
  if (!reduceMotion) {
    tween('hop', 0, 1, 750, linear, (p) => {
      // crouch, jump, land
      const up = p < 0.2 ? 0 : Math.sin(((p - 0.2) / 0.8) * Math.PI);
      S.hopY = up * 0.34;
      S.hopTuck = p < 0.2 ? Math.sin((p / 0.2) * Math.PI * 0.5) * 0.5 : up * 0.35 + (1 - up) * 0.5 * (1 - p);
      if (p >= 1) { S.hopY = 0; S.hopTuck = 0; }
    });
  }
}

let hoverQueued = false;
window.addEventListener('pointermove', (e) => {
  S.pointer = { x: e.clientX, y: e.clientY, t: performance.now() };
  if (hoverQueued) return;
  hoverQueued = true;
  requestAnimationFrame(() => {
    hoverQueued = false;
    const overUi = e.target instanceof Element && e.target.closest('a, button');
    document.body.classList.toggle('over-robot', !overUi && !introRunning && robotHit(S.pointer.x, S.pointer.y));
  });
}, { passive: true });

window.addEventListener('pointerdown', (e) => {
  if (e.target instanceof Element && e.target.closest('a, button')) return;
  if (introRunning) return;
  S.pointer = { x: e.clientX, y: e.clientY, t: performance.now() };
  if (robotHit(e.clientX, e.clientY)) poke();
});

for (const li of contactItems) {
  const a = $('a', li);
  const enter = () => { if (!introRunning) S.hoverEl = a; };
  const leave = () => { if (S.hoverEl === a) S.hoverEl = null; };
  a.addEventListener('pointerenter', enter);
  a.addEventListener('pointerleave', leave);
  a.addEventListener('focus', enter);
  a.addEventListener('blur', leave);
}

window.addEventListener('resize', layout);
// Phone toolbars sliding in and out change the visible height.
if (window.visualViewport) window.visualViewport.addEventListener('resize', layout);

/* =========================================================================
   Go
   ========================================================================= */

layout();
updateCamera();
renderer.setAnimationLoop(frame);
requestAnimationFrame(() => requestAnimationFrame(() => canvas.classList.add('ready')));

if (reduceMotion || fallbackFired || !root.classList.contains('js-intro')) {
  showFinalInstantly();
} else {
  // A refresh shouldn't restore a scrolled-down page under the intro.
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);
  runIntro();
}
