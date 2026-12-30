// The pictures on the notes pages: one small toy scene per note, modelled and rendered here.
// tools/build-note-art.mjs opens this page in headless Chrome with { scene, w, h, n }.
// Like the pea pod (scene.js), a still is the average of many jittered lights.
import * as T from './three.module.min.js';
const q = JSON.parse(decodeURIComponent(location.hash.slice(1)));
const W = q.w, H = q.h, N = q.n, PI = Math.PI;
const C = (h) => new T.Color(h);
const vinyl = (hex, o = {}) => new T.MeshPhysicalMaterial({ color: C(hex), roughness: .5, clearcoat: .35, clearcoatRoughness: .38, envMapIntensity: .9, ...o });
const scene = new T.Scene(), root = new T.Group(); scene.add(root);
const add = (geo, mat, p = [0, 0, 0], r = [0, 0, 0], to = root) => { const m = new T.Mesh(geo, mat); m.position.set(...p); m.rotation.set(...r); to.add(m); return m; };
const group = (p, r = [0, 0, 0], to = root) => { const g = new T.Group(); g.position.set(...p); g.rotation.set(...r); to.add(g); return g; };
const ink = vinyl('#131f1b', { roughness: .3 }), white = vinyl('#fffef8', { roughness: .4 });

// ---------- shapes ----------
function rounded(w, h, d, r, bevel = Math.min(r, d / 2) * .6) { // a slab with rounded corners, centred
  // Corner points are worked out here, not with absarc: near-double points tear the bevel.
  const a = w / 2 - bevel, b = h / 2 - bevel, k = Math.max(.001, r - bevel), pts = [];
  for (const [x, y, from] of [[a - k, -b + k, -.5], [a - k, b - k, 0], [-a + k, b - k, .5], [-a + k, -b + k, 1]])
    for (let i = 0; i <= 20; i++) { const t = (from + i / 40) * PI; pts.push(new T.Vector2(x + Math.cos(t) * k, y + Math.sin(t) * k)); }
  const s = new T.Shape(pts);
  const g = new T.ExtrudeGeometry(s, { depth: d - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 8, curveSegments: 20 });
  g.translate(0, 0, -(d - bevel * 2) / 2); return g;
}
const print = (w, h, draw) => { // a flat picture to lay on a surface
  const c = document.createElement('canvas'); c.width = Math.round(w * 320); c.height = Math.round(h * 320); draw(c.getContext('2d'), c.width, c.height);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16;
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshPhysicalMaterial({ map: t, transparent: true, alphaTest: .02, roughness: .5, clearcoat: .3 })); m.userData.flat = true; return m;
};
const on = (lon, lat, r) => new T.Vector3(Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat)).multiplyScalar(r);
const put = (g, mesh, lon, lat, r) => { const p = on(lon, lat, r); mesh.position.copy(p); mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), p.clone().normalize()); g.add(mesh); return mesh; };
const stroke = (g, pts, th, m) => { const c = new T.CatmullRomCurve3(pts); add(new T.TubeGeometry(c, 60, th, 14), m, [0, 0, 0], [0, 0, 0], g); for (const p of [pts[0], pts[pts.length - 1]]) add(new T.SphereGeometry(th, 16, 12), m, p.toArray(), [0, 0, 0], g); };
function pea(p, r, color, turn = [0, 0, 0], specs = false) {
  const g = group(p, turn); g.scale.setScalar(r);
  add(new T.SphereGeometry(1, 96, 72), vinyl(color, { clearcoat: .55, roughness: .42 }), [0, 0, 0], [0, 0, 0], g);
  for (const s of [-1, 1]) {
    if (specs) { put(g, new T.Mesh(new T.CircleGeometry(.235, 48), white), s * .33, .08, 1.02); put(g, new T.Mesh(new T.TorusGeometry(.25, .042, 20, 64), vinyl('#ffd111')), s * .33, .08, 1.03); }
    const e = put(g, new T.Mesh(new T.SphereGeometry(.1, 32, 24), ink), s * .3, .05, specs ? 1.03 : .985); e.scale.set(1, 1.3, .5);
    const h = put(g, new T.Mesh(new T.SphereGeometry(.03, 16, 12), white), s * .3 - .03, .11, specs ? 1.08 : 1.035); h.scale.z = .4;
  }
  if (specs) stroke(g, [[-.1, .13], [0, .17], [.1, .13]].map(([a, b]) => on(a, b, 1.03)), .036, vinyl('#ffd111'));
  stroke(g, [[-.16, -.24], [-.08, -.32], [0, -.35], [.08, -.32], [.16, -.24]].map(([a, b]) => on(a, b, 1.005)), .028, ink);
  return g;
}

// ---------- scenes ----------
const SCENES = {
  // Cups asleep in mid-air after the ones below were knocked away
  cups() {
    const R0 = .62, R1 = .86, CH = 1.75; // upside-down paper cup: narrow end up
    const cup = (p, r, band, asleep) => {
      const g = group(p, r);
      const at = (y) => R1 + (R0 - R1) * (y / CH);
      add(new T.LatheGeometry([[R1 - .05, .03], [R1, .03], [at(CH - .06), CH - .06], [at(CH) - .05, CH], [at(CH) - .12, CH - .07], [0, CH - .07]].map((v) => new T.Vector2(...v)), 96), vinyl('#fffdf4', { side: T.DoubleSide, roughness: .7, clearcoat: .08 }), [0, 0, 0], [0, 0, 0], g);
      add(new T.TorusGeometry(R1, .06, 20, 96), vinyl('#fffdf4', { roughness: .6 }), [0, .06, 0], [PI / 2, 0, 0], g);
      add(new T.CylinderGeometry(at(1.32) + .012, at(.42) + .012, .9, 96, 1, true), vinyl(band, { side: T.DoubleSide, roughness: .6, clearcoat: .1 }), [0, .87, 0], [0, 0, 0], g);
      if (asleep) { const f = (a, y) => { const r = at(y) + .02; return new T.Vector3(Math.sin(a) * r, y, Math.cos(a) * r); };
        for (const s of [-1, 1]) stroke(g, [[-.13, .98], [-.07, .91], [0, .885], [.07, .91], [.13, .98]].map(([a, y]) => f(s * .31 + a, y)), .032, white);
        stroke(g, [[-.07, .72], [0, .69], [.07, .72]].map(([a, y]) => f(a, y)), .028, white); }
      return g;
    };
    const up = CH + .62;
    cup([-.98, up, 0], [0, .16, 0], '#ed5126', true); cup([.98, up, 0], [0, -.1, 0], '#1661ab', true); cup([0, up + CH + .03, 0], [0, .05, 0], '#1a6840', true);
    cup([-3.0, .87, .3], [.12, .5, PI / 2 + .13], '#1ba784'); cup([3.45, .87, -.25], [.1, -.55, -PI / 2 - .13], '#f8bc31');
    const g = new T.IcosahedronGeometry(.62, 5), a = g.attributes.position, v = new T.Vector3(); // the paper ball
    const cuts = Array.from({ length: 46 }, (_, i) => { const y = 1 - 2 * (i + .5) / 46, t = i * 2.39996; return [new T.Vector3(Math.cos(t) * Math.sqrt(1 - y * y), y, Math.sin(t) * Math.sqrt(1 - y * y)), .5 + .1 * Math.abs(Math.sin(i * 12.9))]; });
    for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).normalize(); let r = .62; for (const [n, d] of cuts) { const k = v.dot(n); if (k > .2) r = Math.min(r, d / k); } a.setXYZ(i, v.x * r, v.y * r, v.z * r); }
    const ball = g.toNonIndexed(); ball.computeVertexNormals(); add(ball, vinyl('#fffef8', { flatShading: true, roughness: .85, clearcoat: 0 }), [1.15, .54, 1.7], [.3, .5, .2]);
  },
  // The solver tries the deal before the player sees it
  cards() {
    const card = (rank, suit, p, r) => {
      const g = group(p, r), red = '♥♦'.includes(suit); add(rounded(1.9, 2.7, .05, .17, .02), vinyl('#fffef8', { roughness: .6 }), [0, 0, 0], [0, 0, 0], g);
      const f = print(1.9, 2.7, (x, w, h) => { x.fillStyle = red ? '#d42517' : '#131f1b'; x.textAlign = 'center'; x.textBaseline = 'middle';
        const corner = () => { x.font = '700 124px "Helvetica Neue", Arial'; x.fillText(rank, 88, 96); x.font = '100px "Apple Symbols", "Arial Unicode MS"'; x.fillText(suit + '\uFE0E', 88, 206); };
        corner(); x.save(); x.translate(w, h); x.rotate(PI); corner(); x.restore(); x.font = '400px "Apple Symbols", "Arial Unicode MS"'; x.fillText(suit + '\uFE0E', w / 2, h / 2 + 20); });
      f.position.z = .032; g.add(f); return g;
    };
    [['K', '♠'], ['Q', '♥'], ['J', '♣'], ['10', '♦'], ['9', '♠'], ['8', '♥'], ['7', '♣']].forEach(([a, s], i) => { const t = (i - 3) * .235; card(a, s, [Math.sin(t) * 4.5 + .2, Math.cos(t) * 4.5 - 1.72, -.9 + i * .07], [-.12, 0, -t]); });
    pea([.2, 1.02, 1.35], 1.02, '#96c24e', [-.12, .1, .04], true);
    card('A', '♠', [-2.75, .05, 1.9], [-PI / 2, 0, .35]); card('A', '♦', [3.0, .05, 1.8], [-PI / 2, 0, -.3]);
  },
  // Rain over one pin, whichever pin is really you
  rain() {
    const pin = (p, s, col, turn = 0) => { const g = group(p, [0, turn, 0]); g.scale.setScalar(s); const pts = []; for (let i = 0; i <= 60; i++) { const a = PI - i / 60 * (PI * .69); pts.push(new T.Vector2(Math.sin(a) * .8, 0).setY(2.1 - Math.cos(a) * -.8)); }
      const pr = [[0, 0], [.05, .02], [.3, .72], [.55, 1.3], [.74, 1.75], [.8, 2.1], [.74, 2.43], [.57, 2.67], [.3, 2.85], [0, 2.9]].map((v) => new T.Vector2(...v));
      add(new T.LatheGeometry(new T.SplineCurve(pr).getPoints(120), 96), vinyl(col, { side: T.DoubleSide, clearcoat: .6 }), [0, 0, 0], [0, 0, 0], g); add(new T.CylinderGeometry(.36, .36, .1, 64), white, [0, 2.12, .78], [PI / 2, 0, 0], g); };
    const disc = (x, z, r, col) => add(new T.CylinderGeometry(r, r, .16, 96), vinyl(col, { roughness: .7 }), [x, .08, z]);
    disc(-1.35, 0, 1.75, '#1661ab'); disc(2.95, .5, 1.15, '#96c24e');
    pin([-1.35, .16, .1], .92, '#ed3333'); pin([2.95, .16, .5], .68, '#f8bc31');
    const cl = group([-1.35, 4.62, -.1]), cm = vinyl('#fffef8', { roughness: .75, clearcoat: .1 });
    [[0, .15, 0, 1.0], [-1.0, -.08, .1, .74], [1.02, -.05, .05, .8], [-.45, .5, -.1, .72], [.52, .52, -.05, .78], [-1.62, -.28, 0, .48], [1.7, -.26, 0, .52], [-.4, -.3, .3, .62], [.5, -.3, .3, .64]].forEach(([x, y, z, r]) => add(new T.SphereGeometry(r, 64, 48), cm, [x, y, z], [0, 0, 0], cl));
    const drop = new T.LatheGeometry(new T.SplineCurve([[0, -.13], [.09, -.1], [.12, 0], [.08, .13], [.02, .28], [0, .32]].map((v) => new T.Vector2(...v))).getPoints(50), 40), dm = vinyl('#51c4d3', { clearcoat: .9, roughness: .2, side: T.DoubleSide });
    [[-2.75, 3.1, .3], [-2.2, 2.35, .7], [-2.7, 1.45, .2], [-.05, 3.15, .5], [-.35, 2.0, .9], [.1, 1.15, .1], [-1.8, 3.45, .7], [-.95, 3.4, .8], [-1.95, .95, 1.1]].forEach((p) => add(drop, dm, p));
  },
  // Icons lifted off the grid and put back in one go
  phone() {
    const g = group([-.55, 2.72, 0], [-.2, .36, .03]);
    add(rounded(3.3, 5.6, .42, .56, .13), vinyl('#1b2c33', { roughness: .35 }), [0, 0, 0], [0, 0, 0], g); add(rounded(3.0, 5.3, .06, .43, .02), vinyl('#f0f5e5', { roughness: .4, clearcoat: .7 }), [0, 0, .2], [0, 0, 0], g);
    const cs = ['#ed5126', '#1661ab', '#f8bc31', '#1ba784', '#f03752', '#51c4d3', '#8b2671', '#96c24e', '#fb8b05', '#2b73af'], tile = rounded(.52, .52, .2, .15, .06), off = { 5: 1, 10: 1, 11: 1, 14: 1, 15: 1, 19: 1 };
    for (let i = 0; i < 24; i++) if (!off[i]) add(tile, vinyl(cs[(i * 7 + (i >> 2)) % 10]), [(i % 4 - 1.5) * .68, 2.02 - (i >> 2) * .74, .32], [0, 0, 0], g);
    const f = rounded(.52, .52, .2, .15, .06);
    [[1.62, 4.75, 1.5, 0], [2.35, 3.85, 1.2, 2], [1.75, 2.85, 1.9, 4], [2.95, 2.75, .9, 7], [2.45, 1.7, 1.6, 8], [3.3, 4.6, .5, 1]].forEach(([x, y, z, c], i) => add(f, vinyl(cs[c]), [x, y, z], [-.25 + i * .09, .5 - i * .13, .35 - i * .16]).scale.setScalar(1.25));
  },
  // The published folder, volume in proportion to file size (MiB)
  blocks() {
    const cube = (mib, col, p, ry, txt = '#fffef8') => { const s = Math.cbrt(mib) * .92, g = group([p[0], p[1] + s / 2, p[2]], [0, ry, 0]); add(rounded(s, s, s, s * .09, s * .05), vinyl(col), [0, 0, 0], [0, 0, 0], g);
      const f = print(s * .9, s * .9, (x, w, h) => { x.fillStyle = txt; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${w * .36}px "Familjen Grotesk", "Helvetica Neue"`; x.fillText(mib, w / 2, h / 2); }); f.position.z = s / 2 + .004; g.add(f); return s; };
    const a = cube(31.8, '#ed5126', [-1.2, 0, 0], .2), b = cube(11.1, '#1661ab', [1.95, 0, .55], -.24);
    cube(5.1, '#f8bc31', [-1.45, a, -.1], -.12, '#1a3b32'); cube(1.7, '#1a6840', [2.0, b, .5], .22);
  },
  // Fifty waters laid out like entries in a table; each tile is built from the same parts
  waters() {
    const deck = group([0, .25, 0], [0, -.42, 0]), S = 2.35, wat = ['#51c4d3', '#1ba784', '#2b73af', '#144a74', '#51c4d3', '#1ba784', '#f3bf4c', '#2b73af', '#51c4d3'];
    const tree = (g, x, z, s, c = '#1a6840') => { const t = group([x, .16, z], [0, 0, 0], g); t.scale.setScalar(s); add(new T.CylinderGeometry(.07, .09, .3, 20), vinyl('#66462a'), [0, .15, 0], [0, 0, 0], t); [[.42, .62, .5], [.33, .55, .84], [.22, .46, 1.15]].forEach(([r, h, y]) => add(new T.ConeGeometry(r, h, 48), vinyl(c), [0, y, 0], [0, 0, 0], t)); };
    const rock = (g, x, z, r, sy = .7) => add(new T.SphereGeometry(r, 32, 24), vinyl('#9aa39c', { roughness: .8 }), [x, .18, z], [0, 0, 0], g).scale.set(1, sy, .85);
    const box = (g, w, h, d, p, col, rot) => add(rounded(w, h, d, .04, .015), vinyl(col), p, rot, g);
    const house = (g, x, z, col, k = 1) => { const h = group([x, .16, z], [0, .3, 0], g); h.scale.setScalar(k); box(h, .8, .55, .6, [0, .28, 0], col);
      const e = new T.Shape([[-.42, 0], [.42, 0], [0, .4]].map((v) => new T.Vector2(...v))), gable = new T.ExtrudeGeometry(e, { depth: .74, bevelEnabled: false }); gable.translate(0, 0, -.37); add(gable, vinyl('#fffef8'), [0, .54, 0], [0, PI / 2, 0], h).scale.set(.86, 1, 1.22);
      box(h, .16, .3, .04, [0, .16, .31], '#fffef8'); };
    const props = [
      (g) => { const red = '#ed3333'; for (const x of [-.38, .38]) add(new T.CylinderGeometry(.065, .075, 1.35, 24), vinyl(red), [x, .8, 0], [0, 0, 0], g); box(g, 1.3, .13, .17, [0, 1.48, 0], red); box(g, .98, .09, .11, [0, 1.16, 0], red); },
      (g) => { tree(g, -.45, -.35, 1); tree(g, .3, -.5, 1.2); tree(g, .6, .3, .8); },
      (g) => { rock(g, 0, 0, .5, .5); add(new T.CylinderGeometry(.17, .25, 1.35, 48), white, [0, .98, 0], [0, 0, 0], g); add(new T.CylinderGeometry(.2, .218, .3, 48), vinyl('#ed3333'), [0, .95, 0], [0, 0, 0], g); add(new T.CylinderGeometry(.14, .14, .22, 32), vinyl('#f8d86a'), [0, 1.76, 0], [0, 0, 0], g); add(new T.ConeGeometry(.23, .22, 48), vinyl('#ed3333'), [0, 1.98, 0], [0, 0, 0], g); },
      (g) => { box(g, .3, .1, 1.7, [.2, .5, .1], '#b7824c'); for (const z of [-.5, .1, .7]) for (const x of [.09, .31]) add(new T.CylinderGeometry(.035, .035, .5, 16), vinyl('#66462a'), [x, .3, z], [0, 0, 0], g); add(new T.CylinderGeometry(.03, .03, .8, 16), vinyl('#66462a'), [.3, .9, -.6], [0, 0, 0], g); add(new T.SphereGeometry(.13, 32, 24), vinyl('#f8d86a'), [.3, 1.35, -.6], [0, 0, 0], g); },
      (g) => { add(new T.TorusGeometry(.52, .2, 32, 64, PI), vinyl('#e0a06a', { roughness: .8 }), [0, .18, 0], [0, .2, 0], g); rock(g, .72, .5, .2); },
      (g) => { for (let i = 0; i < 4; i++) { const a = i * 1.7; add(new T.CylinderGeometry(.3 - i * .03, .3 - i * .03, .05, 48, 1, false, .3, 5.6), vinyl('#1a6840'), [Math.cos(a) * .55, .2, Math.sin(a) * .5], [0, a, 0], g); } add(new T.SphereGeometry(.13, 32, 24), vinyl('#f2b9b2'), [.05, .3, .1], [0, 0, 0], g); },
      (g) => { for (const [x, h, r] of [[-.3, 1.3, .5], [.38, .9, .42]]) add(new T.ConeGeometry(r, h, 7), vinyl('#ed7a4c', { roughness: .8, flatShading: true }), [x, .16 + h / 2, -.1], [0, x, 0], g); },
      (g) => { house(g, -.15, -.15, '#ed3333', 1.25); rock(g, .65, .45, .2); },
      (g) => { const hull = add(new T.SphereGeometry(.5, 48, 32, 0, PI * 2, PI / 2, PI / 2), vinyl('#f8bc31', { side: T.DoubleSide }), [0, .42, .05], [0, .5, 0], g); hull.scale.set(1.25, .55, .55); add(new T.CylinderGeometry(.03, .03, 1.05, 16), vinyl('#66462a'), [0, .9, .05], [0, 0, 0], g); const sail = new T.Shape(); sail.moveTo(0, 0); sail.lineTo(.62, .02); sail.lineTo(0, .85); add(new T.ExtrudeGeometry(sail, { depth: .03, bevelEnabled: false }), white, [.05, .5, .03], [0, -.2, 0], g); },
    ];
    for (let i = 0; i < 9; i++) { const g = group([(i % 3 - 1) * S, 0, ((i / 3 | 0) - 1) * S], [0, 0, 0], deck);
      add(rounded(2.12, 2.12, .5, .22, .06), vinyl('#fffef8'), [0, -.02, 0], [-PI / 2, 0, 0], g); add(rounded(1.86, 1.86, .1, .16, .03), vinyl(wat[i], { clearcoat: .9, roughness: .25 }), [0, .2, 0], [-PI / 2, 0, 0], g); const p = group([0, .08, 0], [0, .42, 0], g); props[i](p); }
  },
  // One code, two phones, the same fish at the same moment
  twins() {
    const fish = (to, p, r) => { const g = group(p, r, to), b = vinyl('#96c24e', { clearcoat: .7 });
      const body = add(new T.SphereGeometry(.62, 64, 48), b, [0, 0, 0], [0, 0, 0], g); body.scale.set(1.35, .66, .46); const belly = add(new T.SphereGeometry(.6, 64, 48), vinyl('#f0f5e5'), [.03, -.075, 0], [0, 0, 0], g); belly.scale.set(1.3, .58, .47);
      const fin = (pts, q, rr, c = '#1a6840') => { const s = new T.Shape(); s.moveTo(...pts[0]); for (let i = 1; i < pts.length; i++) s.quadraticCurveTo(...pts[i]); add(new T.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 5, curveSegments: 20 }), vinyl(c), q, rr, g); };
      fin([[0, 0], [-.25, .12, -.52, .46], [-.36, .1, -.4, 0], [-.36, -.1, -.52, -.46], [-.25, -.12, 0, 0]], [-.74, 0, -.025], [0, 0, 0]); fin([[-.38, 0], [-.25, .36, .02, .3], [.2, .16, .32, 0], [0, .06, -.38, 0]], [-.02, .36, -.025], [0, 0, 0]);
      const e = add(new T.SphereGeometry(.1, 32, 24), white, [.52, .1, .235], [0, 0, 0], g); e.scale.z = .5; add(new T.SphereGeometry(.058, 24, 18), ink, [.54, .1, .275], [0, 0, 0], g); };
    for (const s of [-1, 1]) { const g = group([s * 1.95, 2.25, 0], [-.2, s * -.26, 0]);
      add(rounded(2.75, 4.5, .38, .48, .12), vinyl(s < 0 ? '#1661ab' : '#f8bc31', { roughness: .4 }), [0, 0, 0], [0, 0, 0], g); add(rounded(2.46, 4.2, .06, .36, .02), vinyl('#f7e8aa'), [0, 0, .18], [0, 0, 0], g);
      const sh = new T.Shape(), n = 40, y = (x) => -.25 + .09 * Math.sin(x * 5.2); sh.moveTo(-1.2, y(-1.2)); for (let i = 1; i <= n; i++) { const x = -1.2 + 2.4 * i / n; sh.lineTo(x, y(x)); } const k = .33; sh.lineTo(1.2, -2.07 + k); sh.absarc(1.2 - k, -2.07 + k, k, 0, -PI / 2, true); sh.lineTo(-1.2 + k, -2.07); sh.absarc(-1.2 + k, -2.07 + k, k, -PI / 2, -PI, true);
      add(new T.ExtrudeGeometry(sh, { depth: .16, bevelEnabled: false }), vinyl('#51c4d3', { clearcoat: .9, roughness: .22 }), [0, 0, .2], [0, 0, 0], g); add(new T.SphereGeometry(.24, 48, 32), vinyl('#ed5126'), [.78, 1.55, .22], [0, 0, 0], g).scale.z = .4;
      fish(g, [-.02, .42, .62], [0, 0, .62]); for (const [x, yy, r] of [[-.72, .0, .09], [-.38, -.08, .065], [.62, -.06, .08], [.36, .02, .055]]) add(new T.SphereGeometry(r, 24, 18), vinyl('#fffef8', { clearcoat: .9 }), [x, yy, .5], [0, 0, 0], g); }
  },
  // Left alone, the phone dozes off
  doze() {
    const g = group([-.35, 2.42, 0], [-.22, .3, -.09]); add(rounded(3.0, 4.9, .42, .52, .13), vinyl('#f03752', { roughness: .4 }), [0, 0, 0], [0, 0, 0], g); add(rounded(2.7, 4.6, .06, .4, .02), vinyl('#51c4d3', { clearcoat: .9, roughness: .3 }), [0, 0, .2], [0, 0, 0], g);
    for (const s of [-1, 1]) stroke(g, [[-.27, .1], [-.15, -.03], [0, -.08], [.15, -.03], [.27, .1]].map(([x, y]) => new T.Vector3(s * .62 + x, .15 + y, .29)), .055, ink); stroke(g, [[-.16, 0], [0, -.09], [.16, 0]].map(([x, y]) => new T.Vector3(x, -.42 + y, .29)), .05, ink);
    for (const s of [-1, 1]) add(new T.CylinderGeometry(.17, .17, .03, 48), vinyl('#f2b9b2'), [s * .95, -.28, .24], [PI / 2, 0, 0], g);
    const hat = group([0, 2.42, 0], [0, 0, 0], g), geo = new T.ConeGeometry(1.5, 2.2, 96, 60, true), a = geo.attributes.position; for (let i = 0; i < a.count; i++) { const u = (a.getY(i) + 1.1) / 2.2; a.setXYZ(i, a.getX(i) + 1.9 * u * u, a.getY(i) + 1.1 - 1.15 * u * u, a.getZ(i) * .42 + .25 * u); } geo.computeVertexNormals(); add(geo, vinyl('#f8d86a', { side: T.DoubleSide, roughness: .75, clearcoat: .1 }), [0, 0, 0], [0, 0, 0], hat);
    const brim = add(new T.TorusGeometry(1.5, .2, 32, 128), vinyl('#fffef8', { roughness: .85, clearcoat: 0 }), [0, .02, 0], [PI / 2, 0, 0], hat); brim.scale.y = .42; add(new T.SphereGeometry(.3, 48, 32), vinyl('#fffef8', { roughness: .85, clearcoat: 0 }), [1.98, 1.0, .27], [0, 0, 0], hat);
    const z = (x, y, zz, s, r) => { const q = group([x, y, zz], [0, -.1, r]); q.scale.setScalar(s); const m = vinyl('#fffef8'); for (const yy of [.36, -.36]) add(rounded(.86, .17, .17, .07, .04), m, [0, yy, 0], [0, 0, 0], q); add(rounded(.95, .17, .17, .07, .04), m, [0, 0, 0], [0, 0, .78], q); };
    z(2.65, 2.7, .5, .75, .1); z(3.35, 3.65, .3, 1.0, -.08);
    const f = group([2.55, .42, 1.2]); add(new T.SphereGeometry(.42, 64, 32, 0, PI * 2, 0, PI / 2), vinyl('#ed5126'), [0, 0, 0], [0, 0, 0], f); add(new T.SphereGeometry(.42, 64, 32, 0, PI * 2, PI / 2, PI / 2), white, [0, 0, 0], [0, 0, 0], f); add(new T.CylinderGeometry(.045, .045, .34, 24), ink, [0, .56, 0], [0, 0, 0], f); f.rotation.z = -.5;
  },
  // Any note without a scene of its own
  notebook() {
    const g = group([-.35, .2, .3], [0, .3, 0]); add(rounded(4.6, 3.4, .34, .2, .06), vinyl('#1a6840'), [0, 0, 0], [-PI / 2, 0, 0], g); add(rounded(4.35, 3.2, .1, .14, .03), white, [.05, .2, 0], [-PI / 2, 0, 0], g);
    for (let i = 0; i < 4; i++) add(rounded([3.0, 2.5, 3.2, 1.6][i], .1, .03, .05, .01), vinyl('#93b5cf'), [-.35 - (3.2 - [3.0, 2.5, 3.2, 1.6][i]) / 2, .26, -.7 + i * .52], [-PI / 2, 0, 0], g);
    pea([-1.2, 1.55, -.35], 1.15, '#96c24e', [-.12, .22, .05]);
    const p = group([1.75, .48, 1.0], [0, .75, 0]); add(new T.CylinderGeometry(.17, .17, 2.9, 6), vinyl('#f8bc31', { flatShading: true }), [0, 0, 0], [0, 0, PI / 2], p); add(new T.CylinderGeometry(.17, .03, .5, 32), vinyl('#f6dcce'), [-1.7, 0, 0], [0, 0, -PI / 2], p); add(new T.CylinderGeometry(.062, .01, .17, 24), ink, [-1.87, 0, 0], [0, 0, -PI / 2], p); add(new T.CylinderGeometry(.18, .18, .4, 32), vinyl('#f03752'), [1.62, 0, 0], [0, 0, PI / 2], p);
  },
};
const VIEW = { cups: [.2, 2.35, 27], cards: [.15, 1.75, 24], rain: [.35, 2.55, 27], phone: [.35, 2.6, 27], blocks: [.2, 2.3, 25], notebook: [0, .95, 21], waters: [0, .55, 27.5], twins: [0, 2.15, 25], doze: [.45, 2.75, 26] };

window.result = (async () => {
  await new FontFace('Familjen Grotesk', 'url(/assets/fonts/familjen-grotesk.woff2)', { weight: '400 700' }).load().then((f) => document.fonts.add(f));
  SCENES[q.scene]();
  const ground = add(new T.PlaneGeometry(80, 80), new T.ShadowMaterial({ opacity: .34, color: 0x1c2410 }), [0, 0, 0], [-PI / 2, 0, 0], scene); ground.receiveShadow = true;
  root.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = !o.userData.flat; } });
  const [lx, ly, dist] = VIEW[q.scene], look = new T.Vector3(lx, ly, 0), camera = new T.PerspectiveCamera(18, W / H, 1, 100);
  camera.position.copy(look).addScaledVector(new T.Vector3(0, q.scene === 'waters' ? .72 : .3, 1).normalize(), dist); camera.lookAt(look);

  const renderer = new T.WebGLRenderer({ alpha: true }); renderer.setClearColor(0, 0); renderer.setSize(W, H, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  const env = new T.Scene(); env.background = C('#2a2e2a'); const panel = (x, y, z, w, h, i) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: C('#fff').multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
  panel(-6, 8, 5, 5, 4, 9); panel(8, 5, 2, 2, 6, 3); panel(0, 2, -9, 14, 3, 1.2); panel(0, -6, 0, 20, 20, .5);
  scene.environment = new T.PMREMGenerator(renderer).fromScene(env, .02).texture; scene.environmentIntensity = .55;
  const light = () => { const l = new T.DirectionalLight(0xffffff, 1), s = l.shadow.camera; l.castShadow = true; l.shadow.mapSize.set(2048, 2048); s.left = s.bottom = -8.5; s.right = s.top = 8.5; s.near = 1; s.far = 60; l.shadow.bias = -.0006; l.shadow.normalBias = .025; scene.add(l, l.target); return l; };
  const key = light(), dome = light(); scene.add(new T.HemisphereLight('#ffffff', '#e8e4d0', .85)); key.color.set('#fff6e4'); key.intensity = 1.9; dome.color.set('#eef6ff'); dome.intensity = 1.15;
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  const K = new T.Vector3(-.55, 1, .5).normalize(), t1 = new T.Vector3(0, 0, 1).cross(K).normalize(), t2 = K.clone().cross(t1);
  const rt = new T.WebGLRenderTarget(W, H, { type: T.FloatType, colorSpace: T.LinearSRGBColorSpace }), acc = new Float32Array(W * H * 4), buf = new Float32Array(W * H * 4);
  for (let i = 0; i < N; i++) {
    const a = halton(i + 1, 2) * 2 * PI, s = Math.sqrt(halton(i + 1, 3)) * .16; key.position.copy(K).addScaledVector(t1, Math.cos(a) * s).addScaledVector(t2, Math.sin(a) * s).normalize().multiplyScalar(26);
    const ph = halton(i + 1, 5) * 2 * PI, ct = Math.sqrt(1 - halton(i + 1, 7) * .97), st = Math.sqrt(1 - ct * ct); dome.position.set(Math.cos(ph) * st, ct, Math.sin(ph) * st).multiplyScalar(26);
    camera.setViewOffset(W, H, halton(i + 1, 11) - .5, halton(i + 1, 13) - .5, W, H);
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera); renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf); for (let k = 0; k < acc.length; k++) acc[k] += buf[k];
    if (i % 8 === 7) await new Promise((r) => setTimeout(r, 12)); // let the machine breathe
  }
  const c = document.createElement('canvas'); c.width = W; c.height = H; const cx = c.getContext('2d'), im = cx.createImageData(W, H);
  const enc = (v) => { v = Math.max(0, v); v = v < .7 ? v : .7 + (1 - Math.exp(-(v - .7) / .3)) * .3; return v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const s = ((H - 1 - y) * W + x) * 4, d = (y * W + x) * 4, al = acc[s + 3] / N; if (al < .002) continue;
    const e = Math.min(1, Math.min(x, y, W - 1 - x, H - 1 - y) / (H * .18)), soft = al > .5 ? 1 : e * e * (3 - 2 * e); // the shadow fades before the picture ends
    for (let k = 0; k < 3; k++) im.data[d + k] = Math.round(enc(acc[s + k] / N / al) * 255); im.data[d + 3] = Math.round(Math.min(1, al) * soft * 255);
  }
  cx.putImageData(im, 0, 0); return c.toDataURL('image/webp', .9).split(',')[1];
})();
