// ALLENG 3D scenes (Three.js r128). One renderer, moved between the home hero and field pages.
window.Scene3D = (() => {
  const T = window.THREE;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let R, scene, cam, stage, host, labelsEl, mode = null, items = [], spin = 0.6, tilt = 0.32;
  let drag = null, vel = 0, raf = 0, visible = true, t0 = performance.now();
  const M = {}, grid = [];

  // resolved theme colours from CSS variables
  const probe = document.createElement("i");
  probe.style.display = "none";
  function col(v) { probe.style.color = `var(${v})`; return new T.Color(getComputedStyle(probe).color); }
  function paint() {
    M.main.color = col("--main"); M.acc.color = col("--acc"); M.ink.color = col("--steel");
    M.paper.color = col("--panel"); M.glass.color = col("--main"); M.line.color = col("--edge");
    M.grid.color = col("--line"); M.shadow.color = col("--ink");
  }

  function initMats() {
    const std = (r, m) => new T.MeshStandardMaterial({ roughness: r, metalness: m });
    M.main = std(0.55, 0.15); M.acc = std(0.45, 0.1); M.ink = std(0.5, 0.35); M.paper = std(0.8, 0);
    M.glass = new T.MeshStandardMaterial({ roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.35 });
    M.line = new T.LineBasicMaterial({ transparent: true, opacity: 0.55 });
    M.grid = new T.LineBasicMaterial({ transparent: true, opacity: 0.5 });
    M.shadow = new T.MeshBasicMaterial({ transparent: true, opacity: 0.1, depthWrite: false });
  }

  // ---------- helpers ----------
  function mesh(geo, mat, x = 0, y = 0, z = 0, edges = true) {
    const m = new T.Mesh(geo, mat); m.position.set(x, y, z);
    if (edges) m.add(new T.LineSegments(new T.EdgesGeometry(geo, 28), M.line));
    return m;
  }
  const box = (w, h, d, mat, x, y, z, e) => mesh(new T.BoxGeometry(w, h, d), mat, x, y, z, e);
  const cyl = (r1, r2, h, mat, x, y, z, seg = 20, e = true) => mesh(new T.CylinderGeometry(r1, r2, h, seg), mat, x, y, z, e);
  const ball = (r, mat, x, y, z) => mesh(new T.SphereGeometry(r, 18, 12), mat, x, y, z, false);
  const up = new T.Vector3(0, 1, 0);
  function bar(a, b, r, mat, seg = 6) {
    const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), len = d.length();
    const m = new T.Mesh(new T.CylinderGeometry(r, r, len, seg), mat);
    m.position.copy(A).add(B).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(up, d.normalize());
    return m;
  }
  function gearGeo(teeth, r, depth, hole) {
    const s = new T.Shape(), n = teeth * 4;
    for (let i = 0; i <= n; i++) {
      const a = i / n * Math.PI * 2, rr = (i % 4 < 2) ? r : r * 0.84;
      i ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    const h = new T.Path(); h.absarc(0, 0, hole, 0, Math.PI * 2, true); s.holes.push(h);
    const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 12 });
    g.translate(0, 0, -depth / 2); return g;
  }
  const G = () => new T.Group();

  // ---------- models ----------
  const B = {
    civil() {
      const g = G(), L = 6, n = 6, h = 1.1, w = 1.3;
      g.add(box(L + 0.4, 0.16, w, M.paper, 0, 0, 0));
      for (const z of [-w / 2, w / 2]) {
        for (let i = 0; i <= n; i++) {
          const x = -L / 2 + i * L / n;
          g.add(bar([x, 0.08, z], [x, h, z], 0.04, M.main));
          if (i < n) {
            const x2 = x + L / n;
            g.add(bar([x, h, z], [x2, h, z], 0.06, M.main));
            g.add(bar([x, 0.08, z], [x2, 0.08, z], 0.05, M.main));
            g.add(bar(i < n / 2 ? [x, 0.08, z] : [x, h, z], i < n / 2 ? [x2, h, z] : [x2, 0.08, z], 0.035, M.acc));
          }
        }
      }
      for (let i = 1; i < n; i++) { const x = -L / 2 + i * L / n; g.add(bar([x, h, -w / 2], [x, h, w / 2], 0.03, M.main)); }
      for (const x of [-L / 2 + 0.2, L / 2 - 0.2]) g.add(box(0.5, 1.2, w + 0.3, M.ink, x, -0.68, 0));
      g.add(box(0.6, 1.6, w * 0.8, M.ink, 0, -0.9, 0));
      return g;
    },
    mechanical() {
      const g = G();
      const a = mesh(gearGeo(16, 1.2, 0.4, 0.25), M.main, -0.75, 0.2, 0);
      const b = mesh(gearGeo(10, 0.78, 0.4, 0.18), M.acc, 1.22, 0.2, 0);
      b.rotation.z = Math.PI / 10;
      const sa = cyl(0.22, 0.22, 1.6, M.ink, -0.75, 0.2, 0); sa.rotation.x = Math.PI / 2;
      const sb = cyl(0.16, 0.16, 1.6, M.ink, 1.22, 0.2, 0); sb.rotation.x = Math.PI / 2;
      g.add(a, b, sa, sb, box(3.6, 0.15, 1.6, M.paper, 0.2, -1.15, 0));
      g.add(box(0.15, 1.35, 1.2, M.paper, -0.75, -0.48, -0.6), box(0.15, 1.35, 1.2, M.paper, 1.22, -0.48, -0.6));
      g.userData.tick = t => { a.rotation.z = t * 0.5; b.rotation.z = -t * 0.5 * 1.6 + Math.PI / 10; };
      return g;
    },
    electrical() {
      const g = G();
      const tower = (x, s) => {
        const t = G(), H = 4 * s, w0 = 0.9 * s, w1 = 0.22 * s;
        const leg = (sx, sz) => t.add(bar([sx * w0, 0, sz * w0], [sx * w1, H, sz * w1], 0.035, M.main));
        leg(1, 1); leg(-1, 1); leg(1, -1); leg(-1, -1);
        for (let k = 0; k < 6; k++) {
          const y1 = k * H / 6, y2 = (k + 1) * H / 6, r1 = w0 + (w1 - w0) * k / 6, r2 = w0 + (w1 - w0) * (k + 1) / 6;
          for (const sz of [-1, 1]) { t.add(bar([-r1, y1, sz * r1], [r2, y2, sz * r2], 0.018, M.main)); t.add(bar([sz * r1, y1, -r1], [sz * r2, y2, r2], 0.018, M.main)); }
        }
        for (const [y, w] of [[H * 0.72, 1.2 * s], [H * 0.9, 0.85 * s]]) {
          t.add(box(w * 2, 0.08, 0.1, M.main, 0, y, 0));
          for (const sx of [-1, 1]) t.add(cyl(0.05, 0.05, 0.35 * s, M.acc, sx * w * 0.92, y - 0.2 * s, 0, 8, false));
        }
        t.position.x = x; return t;
      };
      g.add(tower(-2, 1), tower(2.2, 0.85));
      for (const [y1, y2, w1, w2] of [[4 * 0.72 - 0.37, 3.4 * 0.72 - 0.32, 1.1, 0.94], [4 * 0.9 - 0.37, 3.4 * 0.9 - 0.32, 0.78, 0.66]]) {
        for (const sx of [-1, 1]) {
          const c = new T.QuadraticBezierCurve3(new T.Vector3(-2 + sx * w1, y1, 0), new T.Vector3(0.1, Math.min(y1, y2) - 0.5, 0), new T.Vector3(2.2 + sx * w2, y2, 0));
          g.add(new T.Line(new T.BufferGeometry().setFromPoints(c.getPoints(30)), M.line));
        }
      }
      return g;
    },
    electronics() {
      const g = G();
      g.add(box(4, 0.12, 3, M.main, 0, 0, 0));
      g.add(box(1, 0.22, 1, M.ink, -0.6, 0.17, -0.3));
      g.add(box(0.6, 0.18, 0.35, M.ink, 0.9, 0.15, -0.8), box(0.6, 0.18, 0.35, M.ink, 0.9, 0.15, 0.1));
      for (const [x, z, r, h] of [[1.4, 0.9, 0.18, 0.55], [0.8, 0.95, 0.13, 0.4], [-1.5, 1.0, 0.16, 0.5]]) g.add(cyl(r, r, h, M.acc, x, 0.06 + h / 2, z));
      for (let i = 0; i < 6; i++) g.add(box(0.28, 0.1, 0.1, M.paper, -1.6 + i * 0.32, 0.11, 0.55));
      for (let i = 0; i < 7; i++) g.add(box(0.03, 0.02, 1.1 + (i % 3) * 0.3, M.acc, -1.7 + i * 0.12, 0.07, -0.6, false));
      g.add(box(0.5, 0.35, 0.55, M.paper, -1.65, 0.24, -1.1));
      return g;
    },
    chip() {
      const g = G();
      g.add(box(3, 0.14, 3, M.main, 0, 0, 0), box(2.1, 0.16, 2.1, M.paper, 0, 0.15, 0), box(1.1, 0.12, 1.1, M.acc, 0, 0.28, 0));
      const pins = new T.InstancedMesh(new T.CylinderGeometry(0.03, 0.03, 0.22, 6), M.ink, 196), o = new T.Object3D();
      let k = 0;
      for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) { o.position.set(-1.3 + i * 0.2, -0.18, -1.3 + j * 0.2); o.updateMatrix(); pins.setMatrixAt(k++, o.matrix); }
      g.add(pins);
      g.userData.tick = t => { g.children[2].position.y = 0.28 + Math.sin(t * 2) * 0.02; };
      return g;
    },
    tree() {
      const g = G(), nodes = [];
      const place = (lvl, i) => [(i + 0.5) / 2 ** lvl * 5 - 2.5, 3 - lvl * 1, 0];
      for (let l = 0; l < 4; l++) for (let i = 0; i < 2 ** l; i++) {
        const p = place(l, i), m = new T.Mesh(new T.SphereGeometry(0.22, 18, 12), M.main.clone());
        m.position.set(...p); g.add(m); nodes.push(m);
        if (l) g.add(bar(place(l - 1, i >> 1), p, 0.03, M.ink));
      }
      g.userData.tick = t => {
        const k = Math.floor(t * 2) % (nodes.length + 4);
        nodes.forEach((n, i) => { n.material.color.copy(i <= k ? M.acc.color : M.main.color); n.scale.setScalar(i === k ? 1.3 : 1); });
      };
      return g;
    },
    stack() {
      const g = G(), layers = [];
      [M.main, M.paper, M.main, M.ink].forEach((mat, i) => {
        const L = G(); L.add(box(3.2, 0.18, 2.2, mat, 0, 0, 0));
        for (let k = 0; k < 4; k++) L.add(box(0.6 + ((k * 7 + i * 3) % 5) * 0.3, 0.05, 0.12, M.acc, -0.6 + ((k + i) % 3) * 0.3, 0.12, -0.6 + k * 0.4, false));
        L.position.y = i * 0.75; g.add(L); layers.push(L);
      });
      for (const [x, z] of [[-1.4, -0.9], [1.4, -0.9], [-1.4, 0.9], [1.4, 0.9]]) g.add(cyl(0.02, 0.02, 2.25, M.ink, x, 1.12, z, 6, false));
      g.userData.tick = t => layers.forEach((L, i) => { L.position.y = i * 0.75 + Math.sin(t * 1.2 + i) * 0.06; });
      return g;
    },
    arm() {
      const g = G();
      g.add(cyl(0.9, 1.0, 0.3, M.ink, 0, 0.15, 0));
      const turret = G(); turret.position.y = 0.3; g.add(turret);
      turret.add(cyl(0.45, 0.55, 0.5, M.main, 0, 0.25, 0));
      const sh = G(); sh.position.y = 0.6; turret.add(sh);
      sh.add(ball(0.3, M.acc, 0, 0, 0), box(0.3, 1.8, 0.3, M.main, 0, 0.9, 0));
      const el = G(); el.position.y = 1.8; sh.add(el);
      el.add(ball(0.24, M.acc, 0, 0, 0), box(0.24, 1.4, 0.24, M.main, 0, 0.7, 0));
      const wr = G(); wr.position.y = 1.4; el.add(wr);
      wr.add(cyl(0.16, 0.16, 0.22, M.ink, 0, 0.1, 0), box(0.45, 0.08, 0.2, M.ink, 0, 0.24, 0), box(0.06, 0.32, 0.14, M.acc, -0.18, 0.42, 0), box(0.06, 0.32, 0.14, M.acc, 0.18, 0.42, 0));
      g.userData.tick = t => { turret.rotation.y = Math.sin(t * 0.5) * 1.2; sh.rotation.z = 0.35 + Math.sin(t * 0.8) * 0.25; el.rotation.z = 0.9 + Math.sin(t * 0.8 + 1) * 0.35; wr.rotation.z = Math.sin(t) * 0.4; };
      return g;
    },
    column() {
      const g = G();
      g.add(cyl(0.55, 0.55, 4.2, M.paper, 0, 2.1, 0, 24));
      for (let i = 0; i < 8; i++) g.add(mesh(new T.TorusGeometry(0.57, 0.04, 6, 24), M.main, 0, 0.5 + i * 0.47, 0, false)).children.at(-1).rotation.x = Math.PI / 2;
      g.add(cyl(0.3, 0.3, 1.2, M.acc, 1.5, 3.9, 0, 16)).children.at(-1).rotation.z = Math.PI / 2;
      g.add(bar([0, 4.3, 0], [0, 4.6, 0], 0.08, M.ink), bar([0, 4.6, 0], [1.0, 4.6, 0], 0.08, M.ink), bar([1.0, 4.6, 0], [1.0, 4.2, 0], 0.08, M.ink));
      g.add(cyl(0.45, 0.45, 0.8, M.ink, -1.4, 0.4, 0.3, 16), bar([-0.55, 0.3, 0], [-1.0, 0.3, 0.2], 0.08, M.ink));
      const mols = [];
      for (let i = 0; i < 3; i++) {
        const m = G(); m.add(ball(0.18, M.acc, 0, 0, 0), ball(0.12, M.main, 0.3, 0.1, 0), ball(0.12, M.main, -0.25, 0.15, 0.1), bar([0, 0, 0], [0.3, 0.1, 0], 0.03, M.ink), bar([0, 0, 0], [-0.25, 0.15, 0.1], 0.03, M.ink));
        g.add(m); mols.push(m);
      }
      g.userData.tick = t => mols.forEach((m, i) => { const a = t * 0.4 + i * 2.1; m.position.set(Math.cos(a) * 1.7, 1.2 + i * 1.1 + Math.sin(t + i) * 0.2, Math.sin(a) * 1.7); m.rotation.y = t + i; });
      return g;
    },
    rocket() {
      const g = G();
      g.add(cyl(0.42, 0.42, 3, M.paper, 0, 1.9, 0, 24), cyl(0.0, 0.42, 1, M.acc, 0, 3.9, 0, 24), cyl(0.3, 0.42, 0.4, M.ink, 0, 0.2, 0, 20));
      g.add(cyl(0.43, 0.43, 0.15, M.main, 0, 2.6, 0, 24), cyl(0.43, 0.43, 0.15, M.main, 0, 1.2, 0, 24));
      for (let i = 0; i < 4; i++) { const f = box(0.06, 0.9, 0.6, M.main, 0, 0.75, 0); const p = G(); p.add(f); f.position.z = 0.6; p.rotation.y = i * Math.PI / 2; g.add(p); }
      const ring = mesh(new T.TorusGeometry(2.1, 0.025, 6, 80), M.acc, 0, 2, 0, false); ring.rotation.x = Math.PI / 2.4; g.add(ring);
      const sat = box(0.25, 0.25, 0.25, M.main, 0, 0, 0); g.add(sat);
      g.userData.tick = t => { const a = t * 0.8; sat.position.set(Math.cos(a) * 2.1, 2 + Math.sin(a) * 2.1 * Math.cos(Math.PI / 2.4), Math.sin(a) * 2.1 * Math.sin(Math.PI / 2.4) * -1); sat.rotation.y = a; };
      return g;
    },
    dna() {
      const g = G(), n = 22;
      for (let i = 0; i < n; i++) {
        const y = i * 0.2, a = i * 0.5, r = 0.85;
        const p1 = [Math.cos(a) * r, y, Math.sin(a) * r], p2 = [-Math.cos(a) * r, y, -Math.sin(a) * r];
        g.add(ball(0.13, M.main, ...p1), ball(0.13, M.acc, ...p2));
        g.add(bar(p1, [0, y, 0], 0.035, i % 2 ? M.ink : M.main), bar([0, y, 0], p2, 0.035, i % 2 ? M.acc : M.ink));
      }
      g.userData.tick = t => { g.rotation.y = t * 0.4; };
      return g;
    },
    conveyor() {
      const g = G();
      g.add(box(5, 0.12, 1.1, M.ink, 0, 0.9, 0));
      for (let i = 0; i < 9; i++) { const r = cyl(0.12, 0.12, 1.2, M.paper, -2.4 + i * 0.6, 0.76, 0, 12); r.rotation.x = Math.PI / 2; g.add(r); }
      for (const x of [-2.2, 0, 2.2]) for (const z of [-0.45, 0.45]) g.add(box(0.1, 0.8, 0.1, M.main, x, 0.4, z));
      const boxes = [0, 1, 2, 3].map(i => { const b = box(0.55, 0.45, 0.55, i % 2 ? M.acc : M.paper, 0, 1.19, 0); g.add(b); return b; });
      g.add(box(0.15, 1.8, 0.15, M.main, 0.6, 1.8, -0.8), box(0.15, 0.15, 1.2, M.main, 0.6, 2.65, -0.25), box(0.6, 0.25, 0.6, M.ink, 0.6, 2.45, 0.2));
      g.userData.tick = t => boxes.forEach((b, i) => { b.position.x = ((t * 0.5 + i * 1.25) % 5) - 2.5; });
      return g;
    },
    turbine() {
      const g = G();
      g.add(cyl(0.12, 0.28, 4.5, M.paper, 0, 2.25, 0, 20), box(0.5, 0.4, 0.9, M.main, 0, 4.6, -0.1));
      const hub = G(); hub.position.set(0, 4.6, 0.45); g.add(hub);
      hub.add(ball(0.18, M.acc, 0, 0, 0));
      for (let i = 0; i < 3; i++) { const p = G(); p.rotation.z = i * Math.PI * 2 / 3; const bl = box(0.22, 2.2, 0.05, M.paper, 0, 1.15, 0); p.add(bl); hub.add(p); }
      g.add(mesh(new T.CylinderGeometry(1.4, 1.8, 0.3, 24), M.main, 0, 0.15, 0));
      g.userData.tick = t => { hub.rotation.z = -t * 1.4; };
      return g;
    },
    pumpjack() {
      const g = G();
      g.add(box(4.6, 0.2, 1.2, M.ink, 0, 0.1, 0));
      g.add(bar([-0.5, 0.2, 0.4], [0, 2.6, 0], 0.07, M.main), bar([-0.5, 0.2, -0.4], [0, 2.6, 0], 0.07, M.main), bar([0.6, 0.2, 0], [0, 2.6, 0], 0.07, M.main));
      const beam = G(); beam.position.set(0, 2.7, 0); g.add(beam);
      beam.add(box(3.6, 0.22, 0.25, M.main, 0, 0, 0), box(0.4, 0.9, 0.35, M.acc, -1.9, -0.25, 0));
      const crank = G(); crank.position.set(1.4, 0.9, 0); g.add(crank);
      crank.add(box(0.2, 1.1, 0.5, M.acc, 0, -0.3, 0.3));
      g.add(box(0.5, 0.7, 0.4, M.ink, 1.4, 0.55, -0.3));
      const rod = cyl(0.03, 0.03, 2, M.ink, -2.05, 1.2, 0, 6, false); g.add(rod);
      g.add(cyl(0.18, 0.22, 0.4, M.paper, -2.05, 0.4, 0, 12));
      g.userData.tick = t => { const a = t * 1.2; crank.rotation.z = a; beam.rotation.z = Math.sin(a) * 0.22; rod.position.y = 1.2 + Math.sin(a) * 0.38; };
      return g;
    },
    headframe() {
      const g = G();
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(bar([sx * 1, 0, sz * 0.7], [sx * 0.35, 4, sz * 0.35], 0.07, M.main));
      for (let k = 1; k < 4; k++) { const r = 1 - 0.65 * k / 4, y = k; g.add(box(r * 2 + 0.1, 0.07, 0.07, M.main, 0, y, 0.7 - 0.35 * k / 4)); g.add(box(r * 2 + 0.1, 0.07, 0.07, M.main, 0, y, -(0.7 - 0.35 * k / 4))); }
      g.add(bar([1.9, 0, 0], [0.35, 4, 0], 0.08, M.ink));
      g.add(box(1, 0.15, 1, M.ink, 0, 4.05, 0));
      const wheel = mesh(new T.TorusGeometry(0.55, 0.06, 8, 32), M.acc, 0, 4.55, 0, false); g.add(wheel);
      for (let i = 0; i < 4; i++) { const s = box(1.05, 0.04, 0.04, M.acc, 0, 0, 0, false); s.rotation.z = i * Math.PI / 4; wheel.add(s); }
      const cage = box(0.45, 0.6, 0.45, M.paper, -0.55, 1.5, 0); g.add(cage);
      const rope = cyl(0.015, 0.015, 1, M.ink, -0.55, 3, 0, 4, false); g.add(rope);
      g.add(box(3.4, 0.1, 2, M.paper, 0.3, -0.05, 0));
      g.userData.tick = t => { const y = 1.2 + (Math.sin(t * 0.6) + 1) * 0.9; cage.position.y = y; rope.scale.y = 4.5 - y - 0.3; rope.position.y = y + 0.3 + (4.5 - y - 0.3) / 2; wheel.rotation.z = Math.sin(t * 0.6) * 3; };
      return g;
    },
    lattice() {
      const g = G(), a = 1.2, pts = [];
      for (let i = 0; i <= 2; i++) for (let j = 0; j <= 2; j++) for (let k = 0; k <= 2; k++) pts.push([i * a, j * a, k * a, 0]);
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) pts.push([(i + 0.5) * a, (j + 0.5) * a, (k + 0.5) * a, 1]);
      const geo = new T.SphereGeometry(0.17, 16, 10);
      const A = new T.InstancedMesh(geo, M.main, 27), C = new T.InstancedMesh(new T.SphereGeometry(0.21, 16, 10), M.acc, 8), o = new T.Object3D();
      let ia = 0, ic = 0;
      for (const p of pts) { o.position.set(p[0] - a, p[1], p[2] - a); o.updateMatrix(); (p[3] ? C : A).setMatrixAt(p[3] ? ic++ : ia++, o.matrix); }
      g.add(A, C);
      const lines = [];
      for (let i = 0; i <= 2; i++) for (let j = 0; j <= 2; j++) {
        lines.push([-a, i * a, j * a - a], [a, i * a, j * a - a], [i * a - a, 0, j * a - a], [i * a - a, 2 * a, j * a - a], [i * a - a, j * a, -a], [i * a - a, j * a, a]);
      }
      g.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(lines.map(p => new T.Vector3(...p))), M.line));
      return g;
    }
  };

  // ---------- scene ----------
  function fit(obj, size) {
    const b = new T.Box3().setFromObject(obj), s = new T.Vector3(); b.getSize(s);
    const k = size / Math.max(s.x, s.y, s.z); obj.scale.setScalar(k);
    const b2 = new T.Box3().setFromObject(obj), c = new T.Vector3(); b2.getCenter(c);
    obj.position.x -= c.x; obj.position.z -= c.z; obj.position.y -= b2.min.y;
    return obj;
  }
  function shadowDisc(r) {
    const m = new T.Mesh(new T.CircleGeometry(r, 40), M.shadow); m.rotation.x = -Math.PI / 2; m.position.y = 0.01; return m;
  }
  function gridPlane(size, div) {
    const pts = [], h = size / 2;
    for (let i = 0; i <= div; i++) { const p = -h + i * size / div; pts.push(new T.Vector3(p, 0, -h), new T.Vector3(p, 0, h), new T.Vector3(-h, 0, p), new T.Vector3(h, 0, p)); }
    return new T.LineSegments(new T.BufferGeometry().setFromPoints(pts), M.grid);
  }

  function init() {
    if (R) return true;
    try {
      R = new T.WebGLRenderer({ antialias: true, alpha: true });
    } catch (e) { return false; }
    R.setPixelRatio(Math.min(devicePixelRatio, 2));
    R.domElement.className = "gl";
    document.body.append(probe);
    initMats(); paint();
    scene = new T.Scene();
    cam = new T.PerspectiveCamera(35, 1, 0.1, 200);
    scene.add(new T.HemisphereLight(0xffffff, 0x8a8a90, 0.95));
    const d = new T.DirectionalLight(0xffffff, 0.75); d.position.set(-5, 9, 6); scene.add(d);
    stage = G(); scene.add(stage);
    const el = R.domElement;
    el.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, s: spin, t: tilt }; vel = 0; el.setPointerCapture(e.pointerId); });
    el.addEventListener("pointermove", e => {
      if (!drag) return;
      const ns = drag.s + (e.clientX - drag.x) * 0.008; vel = ns - spin; spin = ns;
      tilt = Math.max(0.05, Math.min(0.9, drag.t + (e.clientY - drag.y) * 0.004)); kick();
    });
    const end = () => { drag = null; };
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
    new ResizeObserver(resize).observe(document.documentElement);
    new MutationObserver(() => { paint(); kick(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { paint(); kick(); });
    document.addEventListener("visibilitychange", kick);
    return true;
  }

  function clear() {
    while (stage.children.length) stage.remove(stage.children[0]);
    items = []; if (labelsEl) labelsEl.innerHTML = "";
  }

  function resize() {
    if (!host || !R) return;
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); place(); kick();
  }

  function place() {
    const hf = Math.tan(17.5 * Math.PI / 180) * cam.aspect; // tan of half horizontal fov
    if (mode === "ring") {
      const d = Math.max(16.5, 7.6 / hf);
      cam.position.set(0, d * 0.4, d); cam.lookAt(0, 0.6, 0);
    } else {
      const d = Math.max(8.6, 3.3 / hf);
      cam.position.set(0, d * 0.36, d); cam.lookAt(0, 2, 0);
    }
  }

  // ring: all fields orbiting on a drafting table
  function ring(fields, onPick) {
    clear(); mode = "ring";
    const n = fields.length, r = 6.4;
    stage.add(gridPlane(17, 17), shadowDisc(7.4));
    fields.forEach((f, i) => {
      const m = fit(B[f.model](), 1.75), holder = G(), a = i / n * Math.PI * 2;
      holder.add(m); holder.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); holder.userData.a = a;
      stage.add(holder);
      const b = document.createElement("a");
      b.href = window.ALLENG_LINK ? window.ALLENG_LINK(f.id) : "#" + f.id; b.className = "tag3d"; b.textContent = f.name.replace(" Engineering", "").replace("& Metallurgical", "& Metal.");
      labelsEl.append(b);
      items.push({ holder, model: m, label: b });
    });
    resize();
  }

  function single(f) {
    clear(); mode = "single";
    stage.add(gridPlane(10, 10), shadowDisc(3.1));
    const m = fit(B[f.model](), 4.6); stage.add(m); items.push({ model: m });
    resize();
  }

  const v3 = new T.Vector3();
  function frame(now) {
    raf = 0;
    if (!host || !host.isConnected) return;
    const t = (now - t0) / 1000;
    if (!drag && !still) { spin += vel; vel *= 0.94; if (Math.abs(vel) < 0.0004) spin += mode === "ring" ? 0.0018 : 0.004; }
    stage.rotation.y = spin;
    const camTilt = tilt;
    stage.rotation.x = (camTilt - 0.32) * 0.6;
    items.forEach(it => {
      if (!still && it.model.userData.tick) it.model.userData.tick(t);
      if (it.holder) it.holder.rotation.y = -spin + (still ? 0 : Math.sin(t * 0.5 + it.holder.userData.a) * 0.4);
    });
    R.render(scene, cam);
    if (mode === "ring") {
      const w = host.clientWidth, h = host.clientHeight;
      items.forEach(it => {
        it.holder.getWorldPosition(v3); const z = v3.z; v3.y += 2.05; v3.project(cam);
        const front = (z + 6.4) / 12.8;
        it.label.style.transform = `translate(${(v3.x + 1) / 2 * w}px,${(1 - v3.y) / 2 * h}px) translate(-50%,-100%)`;
        const cut = w < 560 ? 0.55 : 0.3, op = front < cut ? 0 : Math.min(1, (front - cut) / 0.25);
        it.label.style.opacity = op.toFixed(2);
        it.label.style.pointerEvents = op > 0.4 ? "auto" : "none";
        it.label.style.zIndex = Math.round(front * 100);
        it.label.tabIndex = op > 0.4 ? 0 : -1;
      });
    }
    if (!still && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf && R && host) raf = requestAnimationFrame(frame); }

  function mount(el, what, fields) {
    if (!init()) { el.classList.add("nogl"); el.textContent = "The 3D view needs WebGL, which this browser has turned off."; return; }
    host = el; el.append(R.domElement);
    labelsEl = document.createElement("div"); labelsEl.className = "tags3d"; el.append(labelsEl);
    if (what === "ring") ring(fields); else single(what);
    new IntersectionObserver(es => { visible = es[0].isIntersecting; kick(); }).observe(el);
    kick();
  }
  return { mount };
})();
