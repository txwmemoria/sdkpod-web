// The pea pod on the home page, modelled and rendered here. tools/build-peas.mjs opens this page
// in headless Chrome with a job: which peas go in the pod, wide (desktop) or tall (phone), or one
// pea alone. Every still is the average of many jittered lights, so shadows come out soft.
import * as T from './three.module.min.js';
const q = JSON.parse(decodeURIComponent(location.hash.slice(1)));
const MODE = q.mode, N = q.n || 24, W = q.w, H = q.h;
const C = h => new T.Color(h);
const vinyl = (hex, o = {}) => new T.MeshPhysicalMaterial({ color: C(hex), roughness: .5, clearcoat: .35, clearcoatRoughness: .38, envMapIntensity: .9, ...o });
const scene = new T.Scene(), root = new T.Group(); scene.add(root);

// ---------- pod ----------
const L = 5.6, R = 1.0;
const SLOTS = [[-.675, .64], [-.425, .75], [-.145, .81], [.145, .81], [.425, .75], [.675, .64]]; // place along the pod, radius
const PEAS = q.items.slice(0, 6).map((p, i) => ({ ...p, t: MODE === 'tall' ? -SLOTS[i][0] : SLOTS[i][0], r: SLOTS[i][1], turn: [.1, -.08, .07, -.1, .06, -.08][i], yaw: [.1, .06, .02, -.05, -.06, -.1][i] }));
const rad = t => R * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.7)), .62) + .015;
const spine = t => new T.Vector3(L * t, .62 * t * t + .16 * Math.pow(Math.max(0, t), 6), 0);
const bump = t => SLOTS.reduce((s, p) => s + Math.exp(-Math.pow((t - p[0]) / .075, 2)), 0);
const TILT = MODE === 'tall' ? 0 : .42;        // opening leans towards the viewer
const gap = t => (1.18 + .05 * bump(t)) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 5)), .8) + .02;
const pt = (t, a, k) => { // a: angle measured from the opening direction
  const r = rad(t) * k, c = spine(t), th = a + TILT;
  return new T.Vector3(c.x, c.y + Math.cos(th) * r * 1.0, Math.sin(th) * r * .98);
};
function sheet(a0f, a1f, k, flip, nu = 260, nv = 60) {
  const pos = [], idx = [];
  for (let i = 0; i <= nu; i++) { const t = -1 + 2 * i / nu;
    for (let j = 0; j <= nv; j++) { const a = a0f(t) + (a1f(t) - a0f(t)) * j / nv; const kk = k * (k >= 1 ? 1 + .06 * (bump(t) - .5) * Math.sin(Math.min(Math.PI, Math.abs(a) * .8)) : 1); const p = pt(t, a, kk); pos.push(p.x, p.y, p.z); } }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; flip ? idx.push(a, a + 1, b, b, a + 1, b + 1) : idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const outerM = vinyl('#5bb53a', { side: T.DoubleSide }), innerM = vinyl('#c3dc7c', { side: T.DoubleSide, roughness: .6, clearcoat: .15 }), rimM = vinyl('#a3d65a');
const tube = (f, r, m, n = 240) => { const c = new T.CatmullRomCurve3(Array.from({ length: 90 }, (_, i) => f(-1 + 2 * i / 89))); return new T.Mesh(new T.TubeGeometry(c, n, r, 14), m); };
const back = new T.Group(), front = new T.Group();
const PI = Math.PI;
front.add(new T.Mesh(sheet(gap, () => PI, 1, false), outerM), new T.Mesh(sheet(gap, () => PI, .94, true), innerM), tube(t => pt(t, gap(t), .97), .062, rimM));
back.add(new T.Mesh(sheet(t => -gap(t), () => -PI, 1, true), outerM), new T.Mesh(sheet(t => -gap(t), () => -PI, .94, false), innerM), tube(t => pt(t, -gap(t), .97), .062, rimM));
root.add(back, front);
// stem, calyx, tip, tendrils, leaves
const trim = new T.Group(); root.add(trim);
const curve = (pts, r0, r1, m) => { const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))); const g = new T.TubeGeometry(c, 220, 1, 16); const p = g.attributes.position, uv = g.attributes.uv; const v = new T.Vector3();
  for (let i = 0; i < p.count; i++) { const u = uv.getX(i), o = c.getPointAt(Math.min(1, u)); v.fromBufferAttribute(p, i).sub(o).setLength(r0 + (r1 - r0) * u).add(o); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return new T.Mesh(g, m); };
const e0 = spine(-1), e1 = spine(1), stemM = vinyl('#3f8a34');
trim.add(curve([[e1.x - .2, e1.y - .04, 0], [e1.x + .3, e1.y + .12, 0], [e1.x + .75, e1.y + .55, -.1], [e1.x + .95, e1.y + 1.25, -.3], [e1.x + .75, e1.y + 1.9, -.5]], .15, .1, stemM));
trim.add(curve([[e0.x + .12, e0.y - .02, 0], [e0.x - .22, e0.y + .08, 0], [e0.x - .44, e0.y + .3, 0], [e0.x - .42, e0.y + .52, .02]], .07, .022, rimM));
function leafGeo(len, wid, curl) { const pos = [], idx = [], nu = 40, nv = 16; for (let i = 0; i <= nu; i++) { const u = i / nu, w = wid * Math.pow(Math.sin(PI * Math.pow(u, .72)), .85); for (let j = 0; j <= nv; j++) { const v = j / nv * 2 - 1; pos.push(u * len, curl * Math.sin(u * PI) * .6 - .5 * curl * u * u + Math.abs(v) * w * .32 - .02 * Math.cos(v * 8), v * w); } }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
const leafM = vinyl('#5fae43', { side: T.DoubleSide }), leafM2 = vinyl('#3f9440', { side: T.DoubleSide });
for (let i = 0; i < 6; i++) { const a0 = i / 6 * PI * 2 + .2, pos = [], idx = [], nu = 36, nv = 12; for (let k = 0; k <= nu; k++) { const u = k / nu, t = 1.0 - u * .2, w = .56 * Math.pow(1 - u, .6) + .0, c = spine(Math.min(1, t)), rr = Math.max(.15, rad(Math.min(t, 1)) + .05) + .16 * Math.pow(u, 5); for (let j = 0; j <= nv; j++) { const v = j / nv * 2 - 1, th = a0 + v * w, r = rr + .03 * (1 - v * v); pos.push(c.x + .02, c.y + Math.cos(th) * r, Math.sin(th) * r); } }
  for (let k = 0; k < nu; k++) for (let j = 0; j < nv; j++) { const a = k * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); trim.add(new T.Mesh(g, vinyl('#3f9440', { side: T.DoubleSide }))); }
const lf = (x, y, z, ry, rz, len, wid, m) => { const l = new T.Mesh(leafGeo(len, wid, .5), m); l.position.set(x, y, z); l.rotation.set(.25, ry, rz, 'YXZ'); trim.add(l); };
lf(e1.x + .92, e1.y + 1.2, -.3, .25, .25, 1.9, .7, leafM2); lf(e1.x + .8, e1.y + 1.75, -.45, 2.75, .32, 2.3, .82, leafM);
const spiral = (x, y, z, s, turns, dir) => Array.from({ length: 44 }, (_, i) => { const u = i / 43, a = u * turns * PI * 2, r = s * (1 - .72 * u); return [x + dir * (u * s * 1.4 + Math.sin(a) * r * .55), y + u * s * 1.1 + (1 - Math.cos(a)) * r * .5, z + Math.sin(a * .5) * .2]; });
trim.add(curve([[e1.x + .78, e1.y + 1.85, -.5], [e1.x + .55, e1.y + 2.3, -.5], ...spiral(e1.x + .5, e1.y + 2.6, -.5, .62, 2.4, 1)], .055, .022, rimM));

// ---------- peas ----------
const peaGroups = {};
const camDir = MODE === 'tall' ? new T.Vector3(0, 1, .16).normalize() : new T.Vector3(0, .5, 1).normalize();
const ink = vinyl('#131f1b', { roughness: .3 }), white = vinyl('#fffef8', { roughness: .35 }), gold = new T.MeshPhysicalMaterial({ color: C('#f2b81c'), metalness: .55, roughness: .3, clearcoat: .5 });
function colorsTex() { const c = document.createElement('canvas'); c.width = 2048; c.height = 512; const x = c.getContext('2d'); const cs = ['#ed5126', '#ffd111', '#1ba784', '#1661ab', '#f8f4ed', '#f03752', '#0eb0c9', '#fb8b05', '#8b2671', '#96c24e']; cs.forEach((k, i) => { x.fillStyle = k; x.fillRect(i * 204.8, 0, 206, 512); }); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
const on = (lon, lat, r) => new T.Vector3(Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat)).multiplyScalar(r);
const put = (g, mesh, lon, lat, r) => { const p = on(lon, lat, r); mesh.position.copy(p); mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), p.clone().normalize()); g.add(mesh); return mesh; };
const line = (g, pts, th, m) => { const c = new T.CatmullRomCurve3(pts.map(([a, b]) => on(a, b, 1.005)), false, 'catmullrom', .3); g.add(new T.Mesh(new T.TubeGeometry(c, 60, th, 14), m)); for (const p of [pts[0], pts[pts.length - 1]]) { const s = new T.Mesh(new T.SphereGeometry(th, 16, 12), m); s.position.copy(on(p[0], p[1], 1.005)); g.add(s); } };
const eye = (g, lon, lat, s = .1) => { const e = put(g, new T.Mesh(new T.SphereGeometry(s, 32, 24), ink), lon, lat, .985); e.scale.set(1, 1.35, .5); const h = put(g, new T.Mesh(new T.SphereGeometry(s * .3, 16, 12), white), lon - s * .3, lat + s * .55, 1.035); h.scale.z = .4; };
const smile = (g, lat, w, d, m = ink) => line(g, [[-w, lat], [-w * .5, lat - d * .8], [0, lat - d], [w * .5, lat - d * .8], [w, lat]], .028, m);
const cheek = (g, col) => [-.52, .52].forEach(l => { const c = put(g, new T.Mesh(new T.CircleGeometry(.11, 32), new T.MeshStandardMaterial({ color: C(col), roughness: .8 })), l, -.1, 1.004); c.renderOrder = 1; });
for (const { id, t, r, color, look: kind, glyph } of PEAS) {
  const o = new T.Group(), g = new T.Group(); o.add(g); const c = spine(t); const open = new T.Vector3(0, Math.cos(TILT), Math.sin(TILT));
  o.position.copy(c).addScaledVector(open, MODE === 'tall' ? .2 : .26); o.scale.setScalar(r);
  const body = new T.Mesh(new T.SphereGeometry(1, 128, 96), vinyl(color, { clearcoat: .55, roughness: .42 })); g.add(body);
  if (kind === 'prompt') { const m = vinyl('#96c24e'); line(g, [[-.5, .34], [-.12, .08], [-.5, -.18]].flatMap((p, i, a) => i < 2 ? [p, [(p[0] + a[i + 1][0]) / 2, (p[1] + a[i + 1][1]) / 2]] : [p]), .068, m); line(g, [[.1, -.2], [.32, -.2], [.55, -.2]], .068, m); }
  if (kind === 'glasses') { [-.33, .33].forEach(l => { put(g, new T.Mesh(new T.CircleGeometry(.235, 48), white), l, .08, 1.02); put(g, new T.Mesh(new T.TorusGeometry(.25, .042, 20, 64), vinyl('#ffd111')), l, .08, 1.03); const e = put(g, new T.Mesh(new T.SphereGeometry(.095, 32, 24), ink), l * .9, .06, 1.03); e.scale.set(1, 1.25, .45); }); line(g, [[-.1, .13], [0, .17], [.1, .13]], .036, vinyl('#ffd111')); smile(g, -.34, .15, .07, white); }
  if (kind === 'nap') { [-1, 1].forEach(s => line(g, [[s * .3 - .13, -.02], [s * .3 - .07, -.09], [s * .3, -.115], [s * .3 + .07, -.09], [s * .3 + .13, -.02]], .03, ink)); cheek(g, '#e8a13c'); smile(g, -.3, .09, .045);
    const straw = vinyl('#f3cf6b', { side: T.DoubleSide, roughness: .8, clearcoat: 0 }); const prof = [[0, .62], [.2, .615], [.4, .56], [.5, .42], [.55, .2], [.58, .08], [.7, .03], [.95, -.03], [1.2, -.07], [1.22, -.1], [1.2, -.12], [.95, -.09], [.6, -.02]].map(p => new T.Vector2(...p)); const hat = new T.Group(); hat.add(new T.Mesh(new T.LatheGeometry(new T.SplineCurve(prof).getPoints(90), 96), straw)); const band = new T.Mesh(new T.CylinderGeometry(.56, .595, .17, 96, 1, true), vinyl('#ed5126', { side: T.DoubleSide })); band.position.y = .15; hat.add(band);
    hat.position.set(.13, .66, -.02); hat.rotation.set(-.16, 0, -.2); g.add(hat); }
  if (kind === 'lens') { const dark = vinyl('#1b1f24', { roughness: .3 }); const ring = (r1, r2, h, z, m) => { const x = new T.Mesh(new T.CylinderGeometry(r1, r2, h, 96), m); x.rotation.x = PI / 2; x.position.z = z; g.add(x); }; ring(.6, .64, .3, .92, white); ring(.5, .54, .16, 1.1, dark); ring(.4, .4, .05, 1.18, vinyl('#2b3a55', { roughness: .12, clearcoat: 1, clearcoatRoughness: .05 })); ring(.22, .22, .02, 1.212, vinyl('#101826', { roughness: .08, clearcoat: 1, clearcoatRoughness: .03 }));
    const h = new T.Mesh(new T.SphereGeometry(.07, 24, 16), white); h.position.set(-.16, .17, 1.2); h.scale.z = .3; g.add(h); const h2 = h.clone(); h2.scale.set(.45, .45, .2); h2.position.set(.13, -.14, 1.21); g.add(h2);
    const fl = put(g, new T.Mesh(new T.BoxGeometry(.34, .2, .16), white), .0, .93, 1.0); const btn = put(g, new T.Mesh(new T.CylinderGeometry(.09, .09, .16, 32), vinyl('#ffd111')), .62, .92, 1.0); btn.rotateX(PI / 2); }
  if (kind === 'stripes') { body.material.map = colorsTex(); body.rotation.set(.35, -.3, .42); }
  if (kind === 'coin') { eye(g, -.3, .02, .095); eye(g, .3, .02, .095); smile(g, -.22, .15, .1); const slot = put(g, new T.Mesh(new T.BoxGeometry(.62, .12, .1), ink), 0, 1.0, .985); const coin = new T.Group(); const cy = new T.Mesh(new T.CylinderGeometry(.36, .36, .075, 72), gold); const cr = new T.Mesh(new T.TorusGeometry(.31, .03, 16, 72), gold); cy.rotation.x = PI / 2; cr.position.z = .035; coin.add(cy, cr); coin.position.set(0, 1.1, .42); coin.rotation.x = -.12; g.add(coin); }
  // for new works: a plain smiling pea, or one with a character or two printed on it
  if (kind === 'smile') { eye(g, -.3, .04, .1); eye(g, .3, .04, .1); smile(g, -.2, .16, .11); }
  if (kind === 'glyph') { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${glyph.length > 1 ? 250 : 360}px "PingFang SC", sans-serif`; x.fillText(glyph, 256, 268); const tx = new T.CanvasTexture(c); tx.anisotropy = 8; g.add(new T.Mesh(new T.SphereGeometry(1.006, 64, 64, PI / 2 - .65, 1.3, PI / 2 - .65, 1.3), vinyl('#fffef8', { alphaMap: tx, transparent: true, alphaTest: .02 }))); }
  peaGroups[id] = o; root.add(o); o.userData.r = r;
}
scene.updateMatrixWorld(true);
const box = new T.Box3().setFromObject(front); const ground = new T.Mesh(new T.PlaneGeometry(80, 80), new T.ShadowMaterial({ opacity: 1, color: 0x000000 }));
ground.rotation.x = -PI / 2; ground.position.y = box.min.y + .01; ground.receiveShadow = true; scene.add(ground);
scene.traverse(o => { if (o.isMesh && o !== ground) { o.castShadow = o.receiveShadow = true; } });
if (MODE === 'tall') root.rotation.y = -PI / 2 + PI; else { root.rotation.y = .05; root.rotation.z = .055; }
scene.updateMatrixWorld(true);
// face the camera in world space (after the root turned)
const camera = new T.PerspectiveCamera(MODE === 'tall' ? 16 : 17, W / H, 1, 200); const D = q.dist || (MODE === 'tall' ? 48 : 23); const look = new T.Vector3(...(q.look || (MODE === 'tall' ? [0, 0, 0] : [-.25, .52, 0])));
camera.position.copy(look).addScaledVector(camDir, D); if (MODE === 'tall') camera.up.set(0, 0, -1); camera.lookAt(look); camera.updateMatrixWorld(true);
const face = (solo) => { for (const id in peaGroups) { const o = peaGroups[id], g = o.children[0]; const wp = o.getWorldPosition(new T.Vector3()); const m = new T.Matrix4().lookAt(camera.position, wp, camera.up); const wq = new T.Quaternion().setFromRotationMatrix(m); const pq = o.getWorldQuaternion(new T.Quaternion()); g.quaternion.copy(pq.invert().multiply(wq)); const p = PEAS.find((x) => x.id === id); if (p.look !== 'stripes') { g.rotateY(solo ? .24 : p.yaw); g.rotateZ(solo ? -.06 : p.turn); } } };
face(false);
scene.updateMatrixWorld(true);

// ---------- renderer: average many jittered lights for soft shadows and occlusion ----------
const renderer = new T.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true }); renderer.setClearColor(0, 0); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
const envS = new T.Scene(); envS.background = C('#20241f'); const panel = (x, y, z, w, h, i, col = '#fff') => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: C(col).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); envS.add(m); };
panel(-6, 8, 5, 5, 4, 9); panel(8, 5, 2, 2, 6, 3); panel(0, 2, -9, 14, 3, 1.2); panel(0, -6, 0, 20, 20, .5, '#f3d778');
const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(envS, .02).texture; scene.environmentIntensity = .55;
const mk = () => { const l = new T.DirectionalLight(0xffffff, 1); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); const s = l.shadow.camera; s.left = -8.5; s.right = 8.5; s.top = 8.5; s.bottom = -8.5; s.near = 1; s.far = 60; l.shadow.bias = -.0006; l.shadow.normalBias = .025; scene.add(l, l.target); return l; };
const key = mk(), dome = mk(); const fill = new T.HemisphereLight('#ffffff', '#ffe08a', .85); scene.add(fill);
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const KEY = MODE === 'tall' ? new T.Vector3(-.5, 1, -.42).normalize() : new T.Vector3(-.55, 1, .42).normalize();
const vis = (list) => { const set = new Set(); list.forEach(g => g.traverse(o => o.isMesh && set.add(o))); scene.traverse(o => { if (o.isMesh) { if (!o.userData.m) o.userData.m = o.material; const v = set.has(o); if (v) o.material = o.userData.m; else { if (!o.userData.h) { const k = o.userData.m.clone(); k.colorWrite = false; k.depthWrite = false; o.userData.h = k; } o.material = o.userData.h; } } }); };
async function shoot(list, x, y, w, h, fade = 0) { // fade: soften the ground shadow towards the picture's edges
  vis(list); renderer.setSize(w, h, false); const rt = new T.WebGLRenderTarget(w, h, { type: T.FloatType, colorSpace: T.LinearSRGBColorSpace }); const acc = new Float32Array(w * h * 4), buf = new Float32Array(w * h * 4);
  for (let i = 0; i < N; i++) {
    const u = halton(i + 1, 2), v = halton(i + 1, 3), a = u * 2 * PI, s = Math.sqrt(v) * .16; const t1 = new T.Vector3(0, 0, 1).cross(KEY).normalize(), t2 = KEY.clone().cross(t1);
    key.position.copy(KEY).addScaledVector(t1, Math.cos(a) * s).addScaledVector(t2, Math.sin(a) * s).normalize().multiplyScalar(26); key.intensity = 1.9; key.color.set('#fff6e4');
    const u2 = halton(i + 1, 5), v2 = halton(i + 1, 7), ph = u2 * 2 * PI, ct = Math.sqrt(1 - v2 * .97), st = Math.sqrt(1 - ct * ct); dome.position.set(Math.cos(ph) * st, ct, Math.sin(ph) * st).multiplyScalar(26); dome.intensity = 1.15; dome.color.set('#eef6ff');
    camera.setViewOffset(W, H, x + halton(i + 1, 11) - .5, y + halton(i + 1, 13) - .5, w, h);
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera); renderer.readRenderTargetPixels(rt, 0, 0, w, h, buf); for (let k = 0; k < acc.length; k++) acc[k] += buf[k];
    if (i % 8 === 7) await new Promise(r => setTimeout(r, 12)); // let the machine breathe
  }
  renderer.setRenderTarget(null); rt.dispose();
  const c = document.createElement('canvas'); c.width = w; c.height = h; const cx = c.getContext('2d'), im = cx.createImageData(w, h);
  const enc = v => { v = Math.max(0, v); v = v < .7 ? v : .7 + (1 - Math.exp(-(v - .7) / .3)) * .3; return v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055; };
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) { const s = ((h - 1 - yy) * w + xx) * 4, d = (yy * w + xx) * 4, al = acc[s + 3] / N; if (al < .002) continue; const edge = fade ? Math.min(xx, yy, w - 1 - xx, h - 1 - yy) / (Math.min(w, h) * fade) : 1; const soft = al > .5 || edge >= 1 ? 1 : edge * edge * (3 - 2 * edge); for (let k = 0; k < 3; k++) im.data[d + k] = Math.round(enc(acc[s + k] / N / al) * 255); im.data[d + 3] = Math.round(Math.min(1, al) * soft * 255); }
  cx.putImageData(im, 0, 0); return c;
}
const out = { files: {} }; const save = (c, name, ql = .9) => { out.files[name] = c.toDataURL('image/webp', ql).split(',')[1]; };
const peaBox = (id, pad = 1.62) => { const o = peaGroups[id], p = o.getWorldPosition(new T.Vector3()); camera.clearViewOffset(); camera.updateMatrixWorld(true); const s = p.clone().project(camera), r = o.userData.r; const up = p.clone().add(new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 1).multiplyScalar(r)).project(camera); const cx = (s.x + 1) / 2 * W, cy = (1 - s.y) / 2 * H, pr = Math.abs(up.y - s.y) / 2 * H; return { x: Math.round(cx - pr * pad), y: Math.round(cy - pr * pad), w: Math.round(pr * pad * 2), h: Math.round(pr * pad * 2), cx, cy, r: pr }; };
// where each name sits on the pod's front wall: centre, slope and wall height, in picture pixels
const label = (t) => { camera.clearViewOffset(); camera.updateMatrixWorld(true); root.updateMatrixWorld(true); const pj = (p) => { const s = root.localToWorld(p).project(camera); return [(s.x + 1) / 2 * W, (1 - s.y) / 2 * H]; };
  const at = (tt) => { const top = pj(pt(tt, gap(tt), 1.05)); let bot = top; for (let a = gap(tt); a < PI; a += .03) { const p = pj(pt(tt, a, 1)); if (p[1] > bot[1]) bot = p; } return [(top[0] + bot[0]) / 2, (top[1] + bot[1]) / 2, bot[1] - top[1]]; };
  const m = at(t), l = at(t - .07), r = at(t + .07); return { x: m[0], y: m[1], h: m[2], a: Math.atan2(r[1] - l[1], r[0] - l[0]) * 180 / PI }; };
window.result = (async () => {
  ground.material.opacity = .34; ground.material.color.set('#3a3206');
  if (MODE === 'solo') { // the pod is taken away; the pea sits on the ground
    const p = PEAS[0], o = peaGroups[p.id]; root.remove(back, front, trim); root.rotation.set(0, 0, 0); o.position.set(0, 0, 0); ground.position.y = -p.r + .005; scene.updateMatrixWorld(true); face(true); scene.updateMatrixWorld(true);
    save(await shoot([o, ground], 0, 0, W, H, .2), `${p.id}.webp`, .92); return out;
  }
  out.W = W; out.H = H; out.peas = {};
  save(await shoot([back, front, trim, ground], 0, 0, W, H, .16), `${MODE}-pod.webp`, .88);
  if (MODE === 'wide') save(await shoot([front], 0, 0, W, H), `${MODE}-lip.webp`, .88); // seen from above, nothing covers the peas
  for (const p of PEAS) { const b = peaBox(p.id); out.peas[p.id] = { ...b, label: label(p.t) }; save(await shoot([peaGroups[p.id]], b.x, b.y, b.w, b.h), `${MODE}-${p.id}.webp`); }
  return out;
})();
