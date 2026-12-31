// The red desk phone, drawn in code with three.js.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, Shape, ExtrudeGeometry, CylinderGeometry,
  TubeGeometry, LatheGeometry, PlaneGeometry, Vector2, Vector3, Curve, CatmullRomCurve3, CubicBezierCurve3,
  MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, ShadowMaterial, CanvasTexture,
  DirectionalLight, PMREMGenerator, Raycaster, PCFShadowMap, SRGBColorSpace,
  RoundedBoxGeometry, RoomEnvironment,
} from '../vendor/three.min.js';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
const SLOPE = Math.atan2(1.15, 2.4);

// A coil that follows any path, used for the cord.
class Coil extends Curve {
  constructor(path, turns, radius) { super(); this.path = path; this.turns = turns; this.radius = radius; }
  getPoint(t, out = new Vector3()) {
    const p = this.path.getPoint(t), d = this.path.getTangent(t);
    const side = new Vector3(0, 0, 1).cross(d).normalize(), up = d.clone().cross(side).normalize();
    const a = t * this.turns * Math.PI * 2, r = this.radius * Math.min(1, t * 14, (1 - t) * 14);
    return out.copy(p).addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r);
  }
}

function label(draw, w = 128, h = 128) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  draw(g, w, h);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function createPhone(holder, { onPick, onKey, still }) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  holder.append(renderer.domElement);

  const scene = new Scene();
  const pm = new PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .5;
  const camera = new PerspectiveCamera(28.5, 1, .1, 50);
  camera.position.set(0, 6.2, 11.6);
  camera.lookAt(0, 1.6, 0);

  const sun = new DirectionalLight(0xffffff, 1.9);
  sun.position.set(-4, 9, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 6;
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
  sun.shadow.normalBias = .03;
  scene.add(sun);

  const red = new MeshPhysicalMaterial({ color: 0xd00d14, roughness: .36, clearcoat: 1, clearcoatRoughness: .12 });
  const black = new MeshPhysicalMaterial({ color: 0x14110c, roughness: .4, clearcoat: .5 });
  const cream = new MeshStandardMaterial({ color: 0xfff6e0, roughness: .45 });

  const phone = new Group();
  scene.add(phone);
  const add = (geo, mat, parent = phone) => {
    const m = new Mesh(geo, mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
  };

  // Body: a wedge, extruded sideways
  const side = new Shape();
  side.moveTo(-1.5, .1); side.lineTo(-1.42, 1.5); side.lineTo(-.9, 1.5); side.lineTo(1.5, .35); side.lineTo(1.5, .1);
  side.closePath();
  const bodyGeo = new ExtrudeGeometry(side, { depth: 3.1, bevelEnabled: true, bevelSize: .14, bevelThickness: .2, bevelSegments: 8 });
  bodyGeo.rotateY(-Math.PI / 2); bodyGeo.translate(1.55, .04, 0);
  add(bodyGeo, red);
  for (const x of [-1.2, 1.2]) for (const z of [-1.1, 1.2]) add(new CylinderGeometry(.18, .18, .12, 20), black).position.set(x, .0, z);

  // Keypad and display sit on the slope
  const deck = new Group();
  deck.position.set(0, .925 + .15, .3 + .06);
  deck.rotation.x = SLOPE;
  phone.add(deck);
  add(new RoundedBoxGeometry(2.1, .08, 1.72, 4, .04), black, deck).position.set(0, .01, .3);
  const keys = KEYS.map((k, i) => {
    const m = add(new RoundedBoxGeometry(.54, .16, .33, 4, .06), cream, deck);
    m.position.set((i % 3 - 1) * .64, .11, -.3 + Math.floor(i / 3) * .4);
    m.userData.key = k;
    const face = new Mesh(new PlaneGeometry(.3, .3), new MeshBasicMaterial({
      transparent: true, map: label(g => { g.fillStyle = '#17130b'; g.font = '800 96px Anek, sans-serif'; g.fillText(k, 64, 72); }),
    }));
    face.rotation.x = -Math.PI / 2; face.position.y = .083; m.add(face);
    return m;
  });
  const screenC = document.createElement('canvas'); screenC.width = 512; screenC.height = 104;
  const screenT = new CanvasTexture(screenC); screenT.colorSpace = SRGBColorSpace; screenT.anisotropy = 4;
  let shown;
  const show = text => {
    if (text === shown) return; shown = text;
    const g = screenC.getContext('2d');
    g.fillStyle = '#2a0506'; g.fillRect(0, 0, 512, 104);
    g.fillStyle = '#ff4a3d'; g.font = '700 82px Anek, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 256, 60); screenT.needsUpdate = true; dirty = true;
  };
  add(new RoundedBoxGeometry(2.1, .08, .46, 4, .04), black, deck).position.set(0, .01, -.88);
  const screen = new Mesh(new PlaneGeometry(1.92, .36), new MeshBasicMaterial({ map: screenT, toneMapped: false }));
  screen.rotation.x = -Math.PI / 2; screen.position.set(0, .056, -.88); deck.add(screen);

  // Cradle
  for (const x of [-1.32, 1.32]) {
    add(new RoundedBoxGeometry(.6, .34, .62, 4, .1), red).position.set(x, 1.72, -1.15);
    for (const z of [-1.42, -.88]) add(new RoundedBoxGeometry(.5, .5, .12, 4, .05), black).position.set(x * .98, 1.86, z);
  }

  // Handset
  const hand = new Group(); phone.add(hand);
  const arc = new CatmullRomCurve3([[-1.62, .02], [-1.2, .34], [-.6, .47], [0, .5], [.6, .47], [1.2, .34], [1.62, .02]].map(([x, y]) => new Vector3(x, y, 0)));
  const grip = add(new TubeGeometry(arc, 60, .27, 24), red, hand); grip.scale.z = 1.15;
  const cup = new LatheGeometry([[0, .34], [.26, .33], [.44, .24], [.53, .08], [.55, -.12], [.52, -.24], [.44, -.29], [0, -.27]].map(p => new Vector2(...p)).reverse(), 48);
  for (const s of [-1, 1]) {
    const c = add(cup, red, hand); c.position.set(s * 1.52, .02, 0); c.rotation.z = s * .12;
    const cap = add(new CylinderGeometry(.42, .42, .05, 40), black, c); cap.position.y = -.29;
  }
  const REST = { x: 0, y: 2.18, z: -1.15, rx: 0, ry: 0, rz: 0 };
  const UP = { x: .1, y: 3.2, z: -.3, rx: .9, ry: .1, rz: -.24 };
  const pose = { ...REST };

  // Cord
  const cord = add(new TubeGeometry(new CatmullRomCurve3([new Vector3(), new Vector3(1, 0, 0)]), 2, .03, 4), red);
  const socket = new Vector3(-1.78, .45, -.5), plug = new Vector3();
  function drawCord() {
    hand.updateMatrix();
    plug.set(-1.98, -.02, 0).applyMatrix4(hand.matrix);
    const path = new CubicBezierCurve3(plug.clone(), plug.clone().add(new Vector3(-1.15, -.75, .25)), socket.clone().add(new Vector3(-1.5, -.42, .5)), socket);
    cord.geometry.dispose();
    cord.geometry = new TubeGeometry(new Coil(path, 26, .115), 440, .036, 7);
  }

  const floor = new Mesh(new PlaneGeometry(30, 30), new ShadowMaterial({ opacity: .32 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -.06; floor.receiveShadow = true; scene.add(floor);

  // State
  let lifted = 0, want = 0, ring = 0, level = 0, dirty = true, on = true, raf = 0, last = 0;
  let spin = -.42, spinTo = -.42, tilt = 0, tiltTo = 0, drag = null, moved = 0;
  const press = new Map();

  function place() {
    const e = lifted < .5 ? 4 * lifted ** 3 : 1 - (-2 * lifted + 2) ** 3 / 2;
    for (const k in pose) pose[k] = REST[k] + (UP[k] - REST[k]) * e;
    const shake = ring * Math.sin(last * .075) * .045;
    hand.position.set(pose.x, pose.y + Math.abs(shake) + e * Math.sin(last * .0016) * .05, pose.z);
    hand.rotation.set(pose.rx, pose.ry, pose.rz + shake + level * e * Math.sin(last * .03) * .03);
    phone.rotation.set(tilt, spin + shake * .3, 0);
    drawCord();
  }
  function frame(t) {
    raf = 0; const dt = Math.min(50, t - last || 16); last = t;
    if (still) { lifted = want; spin = spinTo; tilt = tiltTo; ring = 0; level = 0; }
    else {
      lifted += Math.sign(want - lifted) * Math.min(Math.abs(want - lifted), dt / 750);
      const k = 1 - Math.exp(-dt / 110);
      spin += (spinTo - spin) * k; tilt += (tiltTo - tilt) * k;
    }
    for (const [m, v] of press) { const n = v - dt / 220; m.position.y = .11 - Math.max(0, Math.sin(Math.max(n, 0) * Math.PI)) * .08; n <= 0 ? press.delete(m) : press.set(m, n); }
    place(); renderer.render(scene, camera); dirty = false;
    const busy = Math.abs(spinTo - spin) > .001 || Math.abs(tiltTo - tilt) > .001 || lifted !== want || press.size || ring > 0 || want === 1;
    if (on && busy && !still) next();
  }
  const next = () => { if (!raf && on) raf = requestAnimationFrame(frame); };

  function size() {
    const s = holder.clientWidth; if (!s) return;
    renderer.setSize(s, s, false); dirty = true; next();
  }
  new ResizeObserver(size).observe(holder);
  new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on) next(); }).observe(holder);

  // Pointer: look around, drag to turn, click to pick up or press a key
  const ray = new Raycaster(), at = new Vector2();
  function hit(e) {
    const r = holder.getBoundingClientRect();
    at.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
    ray.setFromCamera(at, camera);
    return ray.intersectObject(phone, true)[0]?.object;
  }
  const keyOf = o => o && (o.userData.key ? o : o.parent?.userData.key ? o.parent : null);
  addEventListener('pointermove', e => {
    if (drag) { moved += Math.abs(e.clientX - drag); spinTo += (e.clientX - drag) * .009; drag = e.clientX; next(); return; }
    if (e.pointerType !== 'mouse' || !on) return;
    spinTo = -.42 + (e.clientX / innerWidth - .5) * .5; tiltTo = (e.clientY / innerHeight - .5) * .12;
    if (holder.contains(e.target)) holder.style.cursor = hit(e) ? 'pointer' : 'grab';
    next();
  }, { passive: true });
  holder.addEventListener('pointerdown', e => { drag = e.clientX; moved = 0; });
  addEventListener('pointercancel', () => { drag = null; });
  addEventListener('pointerup', e => {
    if (drag === null) return; drag = null;
    if (moved > 6 || !holder.contains(e.target)) return;
    const o = hit(e); if (!o) return;
    const k = keyOf(o);
    if (k && want) { onKey(k.userData.key); } else if (!want) onPick();
  });

  show('CALL ME');
  size(); renderer.render(scene, camera);
  return {
    ready: () => holder.classList.add('live'),
    lift(v) { want = v ? 1 : 0; next(); },
    ring(v) { ring = still ? 0 : v; next(); },
    level(v) { level = v; },
    press(k) { const m = keys.find(m => m.userData.key === k); if (m && !still) { press.set(m, 1); next(); } },
    show(t) { show(t); next(); },
    shot() { place(); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); },
  };
}
