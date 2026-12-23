import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// The locked launch box from the reels, live in the browser. Loaded only by components/GiftBox.tsx.
const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const BH = 1.5, BW = 2.1, BASE = -0.5; // body height, body width, resting angle
const IDLE_EVERY = 5; // seconds between small knocks when nobody touches it

export type Gift = ReturnType<typeof createGift>;

export function createGift(host: HTMLElement, calm: boolean) {
  const canvas = document.createElement("canvas");
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" }); // throws when there is no WebGL
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x050506); sc.fog = new THREE.Fog(0x050506, 13, 30);
  const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 80);

  // soft studio light for the reflections
  const studio = new THREE.Scene(); studio.background = new THREE.Color(0x08080a);
  for (const [x, y, z, w, h, i] of [[-6, 3, 2, 1.6, 8, 9], [6, 2, 1, 1.2, 8, 6], [0, 8, 0, 6, 3, 5], [1.5, 3, 8, 1.2, 5, 1.6], [0, 2, -8, 9, 1, 4]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m);
  }
  const pm = new THREE.PMREMGenerator(R); sc.environment = pm.fromScene(studio, 0.03).texture; pm.dispose();

  const std = (color: number, roughness: number, metalness: number, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
  const mBox = std(0x17181b, 0.34, 0.55), mRib = std(0xd9dce1, 0.3, 0.35, { side: THREE.DoubleSide }), mMet = std(0xc4c8ce, 0.16, 1);
  const add = (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o;
  };
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 48), std(0x020202, 1, 0, { envMapIntensity: 0.15 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; sc.add(floor);

  // body: 4 walls and a bottom, so the light really comes out from inside
  const box = new THREE.Group(); sc.add(box);
  const wt = 0.09, rw = 0.34;
  add(box, new THREE.BoxGeometry(BW, wt, BW), mBox, 0, wt / 2);
  for (const [x, z, w, d] of [[0, BW / 2 - wt / 2, BW, wt], [0, -BW / 2 + wt / 2, BW, wt], [BW / 2 - wt / 2, 0, wt, BW - 2 * wt], [-BW / 2 + wt / 2, 0, wt, BW - 2 * wt]])
    add(box, new RoundedBoxGeometry(w, BH, d, 3, 0.035), mBox, x, BH / 2, z);
  for (const [x, z, w, d] of [[0, BW / 2, rw, 0.03], [0, -BW / 2, rw, 0.03], [BW / 2, 0, 0.03, rw], [-BW / 2, 0, 0.03, rw]])
    add(box, new THREE.BoxGeometry(w, BH, d), mRib, x, BH / 2, z);
  const mIn = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(BW - 0.2, BW - 0.2), mIn); inner.rotation.x = -Math.PI / 2; inner.position.y = BH - 0.12; box.add(inner);

  // lid, hinged at the back, with the ribbon and bow
  const lid = new THREE.Group(); lid.position.set(0, BH, -BW / 2); box.add(lid);
  const LW = BW + 0.16, LH = 0.42;
  add(lid, new RoundedBoxGeometry(LW, LH, LW, 4, 0.05), mBox, 0, LH / 2, BW / 2);
  add(lid, new THREE.BoxGeometry(rw, LH + 0.03, LW + 0.03), mRib, 0, LH / 2, BW / 2);
  add(lid, new THREE.BoxGeometry(LW + 0.03, LH + 0.03, rw), mRib, 0, LH / 2, BW / 2);
  const ribbon = (pts: number[][], w: number) => {
    const p: number[] = [], ix: number[] = [];
    pts.forEach(([x, y, z, k], i) => {
      p.push(x, y, z - (w * k) / 2, x, y, z + (w * k) / 2);
      if (i < pts.length - 1) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  };
  const bow = new THREE.Group(); bow.position.set(0, LH + 0.02, BW / 2); lid.add(bow);
  for (const s of [-1, 1]) {
    const loop = Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * Math.PI * 2, k = 0.5 - 0.5 * Math.cos(a); return [s * k * 0.86, 0.12 + k * 0.34 + Math.sin(a) * 0.3125 * k, 0, 0.55 + 0.55 * Math.sin(a / 2)]; });
    add(bow, ribbon(loop, 0.36), mRib).rotation.y = s * 0.32;
    const tail = Array.from({ length: 21 }, (_, i) => { const k = i / 20; return [s * k * 0.8, 0.1 + Math.sin(k * 3) * 0.1 - k * 0.08, k * 0.5, 0.8 + k * 0.4]; });
    add(bow, ribbon(tail, 0.3), mRib).rotation.y = -s * 0.25;
  }
  add(bow, new RoundedBoxGeometry(0.28, 0.22, 0.3, 4, 0.08), mRib, 0, 0.13, 0);

  // lock: the git.mate bead with a steel shackle
  const lock = new THREE.Group(); lock.position.set(0, BH - 0.36, BW / 2 + 0.24); box.add(lock);
  const face = document.createElement("canvas"); face.width = 2048; face.height = 1024;
  const tx = new THREE.CanvasTexture(face); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  const FONT = "800 190px 'JetBrains Mono'";
  const paint = () => {
    const g = face.getContext("2d")!; g.fillStyle = "#f3f4f6"; g.fillRect(0, 0, 2048, 1024);
    g.fillStyle = "#08090a"; g.font = FONT; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(">_", 512, 512); tx.needsUpdate = true;
  };
  paint(); document.fonts.load(FONT, ">_").then(paint, () => {});
  add(lock, new THREE.SphereGeometry(0.36, 64, 48), new THREE.MeshPhysicalMaterial({ map: tx, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.7 }));
  add(lock, new THREE.TorusGeometry(0.22, 0.05, 16, 40, Math.PI), mMet, 0, 0.33, -0.06);
  for (const x of [-0.22, 0.22]) add(lock, new THREE.CylinderGeometry(0.05, 0.05, 0.24, 16), mMet, x, 0.22, -0.06);

  const spot = (i: number, angle: number, pen: number, p: [number, number, number], ty: number) => {
    const l = new THREE.SpotLight(0xffffff, i, 30, angle, pen, 1.6); l.position.set(...p); l.target.position.set(0, ty, 0); sc.add(l, l.target); return l;
  };
  const key = spot(170, 0.42, 0.7, [-4, 8, 5], 0.6);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 6; key.shadow.bias = -0.0005;
  spot(90, 0.6, 0.8, [4, 4, -6], 1);
  const glow = new THREE.PointLight(0xffffff, 0, 12, 1.5); glow.position.set(0, BH + 0.25, BW / 2 + 0.3); box.add(glow);

  // light rays out of the crack
  const soft = (w: number, h: number, a: (u: number, v: number) => number) => {
    const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d")!, im = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = 255 * cl(a((x + 0.5) / w * 2 - 1, y / (h - 1))); }
    g.putImageData(im, 0, 0); return new THREE.CanvasTexture(c);
  };
  const rayTx = soft(64, 256, (u, v) => Math.pow(1 - Math.abs(u), 1.8) * Math.pow(v, 1.7));
  const rays = Array.from({ length: 13 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5 + (i % 3) * 0.22, 4.4 + ((i * 7) % 5) * 0.35).translate(0, 2.2, 0),
      new THREE.MeshBasicMaterial({ map: rayTx, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    m.position.set((i - 6) * 0.15, BH, BW / 2 - 0.1); m.rotation.z = -(i - 6) * 0.105; box.add(m); return m;
  });

  // floating dust
  const N = 90, dust = new Float32Array(N * 3), seed = Array.from({ length: N }, () => [(Math.random() - 0.5) * 8, Math.random() * 5, (Math.random() - 0.6) * 8, 0.05 + Math.random() * 0.1, Math.random() * 6.3]);
  const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(dust, 3));
  const dots = new THREE.Points(dg, new THREE.PointsMaterial({ map: soft(64, 64, (u, v) => 1 - Math.hypot(u, v * 2 - 1)), size: 0.06, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
  dots.frustumCulled = false; sc.add(dots);

  // invisible block used to know if the pointer is really on the box
  const target = new THREE.Mesh(new THREE.BoxGeometry(LW + 0.3, BH + LH + 0.6, LW + 0.3), new THREE.MeshBasicMaterial());
  target.position.y = (BH + LH + 0.6) / 2; target.visible = false; box.add(target);
  const rc = new THREE.Raycaster(), v2 = new THREE.Vector2();

  let turn = 0, vel = 0, scroll = 0, scrollNow = 0, lift = 0, liftNow = 0, lookX = 0, lookNow = 0, held = false, over = false;
  let knocks: [number, number][] = [], nextIdle = 1.2, nextOver = 0, open = 0, t = 0, last = 0, drawn = 0, raf = 0, running = false;

  const knock = (n: number, power: number) => { if (!calm) for (let i = 0; i < n; i++) knocks.push([t + i * 0.17, power * (1 - i * 0.12)]); };
  const draw = (dt: number) => {
    t += dt;
    if (over && t > nextOver) { knock(3, 0.8); nextOver = t + 1.5; }
    if (!over && !held && t > nextIdle) { knock(2, 0.7); nextIdle = t + IDLE_EVERY; }
    knocks = knocks.filter(([h]) => t - h < 1.2);
    const kn = knocks.reduce((s, [h, p]) => (t < h ? s : s + p * Math.exp(-(t - h) * 8) * Math.sin((t - h) * 34)), 0);
    if (!held) { turn += vel * dt; vel *= Math.exp(-dt * 2.6); }
    const ease = 1 - Math.exp(-dt * 9);
    scrollNow += (scroll - scrollNow) * ease; liftNow += (lift - liftNow) * ease; lookNow += (lookX - lookNow) * ease;
    open += ((over ? 1 : 0) - open) * (1 - Math.exp(-dt * 6));

    cam.position.set(0, 2.7 + liftNow * 2.4, 9.4 - Math.abs(liftNow) * 0.4); cam.lookAt(0, 1.28, 0);
    const yaw = BASE + turn + scrollNow + lookNow * 0.16 + (calm ? 0 : Math.sin(t * 0.7) * 0.04);
    box.rotation.set(0, yaw, kn * 0.04); box.position.set(kn * 0.04, Math.abs(kn) * 0.07, 0);
    lock.rotation.z = kn * 0.28 - cl(vel * 0.05, -0.3, 0.3);
    lid.rotation.x = -(open * (0.12 + (calm ? 0 : 0.012 * Math.sin(t * 22))) + Math.abs(kn) * 0.012);
    const g = cl(open * 0.85 + Math.abs(kn) * 0.45), front = cl(Math.cos(yaw) * 1.6);
    mIn.color.setScalar(0.15 + 2.2 * g); glow.intensity = 24 * g;
    rays.forEach((r, i) => { r.material.opacity = g * front * (0.15 + 0.07 * Math.sin(t * 3 + i * 1.9)); });
    seed.forEach(([x, y, z, s, a], i) => { dust[i * 3] = x + Math.sin(t * 0.5 + a) * 0.2; dust[i * 3 + 1] = (((y - (calm ? 0 : t * s)) % 5) + 5) % 5; dust[i * 3 + 2] = z; });
    dg.attributes.position.needsUpdate = true;
    R.render(sc, cam);
  };
  const busy = () => held || over || knocks.length > 0 || Math.abs(vel) > 0.02 || Math.abs(scroll - scrollNow) > 0.002 || open > 0.01;
  const tick = (ms: number) => {
    if (!running) return;
    raf = requestAnimationFrame(tick);
    if (!busy() && ms - drawn < 40) return; // half speed while it only floats, saves battery
    drawn = ms; const dt = Math.min(0.05, (ms - last) / 1000); last = ms; draw(dt);
  };
  const size = () => {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); draw(0);
  };
  const ro = new ResizeObserver(size); ro.observe(host);
  host.appendChild(canvas); size();

  return {
    run(on: boolean) { if (on === running) return; running = on; cancelAnimationFrame(raf); if (on) { last = performance.now(); raf = requestAnimationFrame(tick); } },
    /** is this screen point on the box? */
    hit(x: number, y: number) {
      const b = canvas.getBoundingClientRect(); v2.set(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2);
      rc.setFromCamera(v2, cam); return rc.intersectObject(target).length > 0;
    },
    excite(on: boolean) { if (on && !over) { knock(5, 1.25); nextOver = t + 1.7; } if (!on) nextIdle = t + IDLE_EVERY; over = on; },
    hold(on: boolean) { held = on; if (on) vel = 0; else lift = 0; },
    drag(dx: number, dy: number, dt: number) { turn += dx * 0.01; vel = cl((dx * 0.01) / Math.max(dt, 0.008), -9, 9); lift = cl(lift + dy * 0.004, -0.45, 0.8); },
    nudge(v: number) { vel = v; },
    look(x: number) { lookX = x; },
    /** 0 = top of the page, 1 = bottom: one full turn, so the lock faces front at both ends */
    scrollTo(k: number) { scroll = k * Math.PI * 2; },
    dispose() {
      running = false; cancelAnimationFrame(raf); ro.disconnect(); canvas.remove();
      for (const s of [sc, studio]) s.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); if (m.material) (m.material as THREE.Material).dispose(); });
      tx.dispose(); rayTx.dispose(); sc.environment?.dispose(); R.dispose(); R.forceContextLoss();
    },
  };
}
