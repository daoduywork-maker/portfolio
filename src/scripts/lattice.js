// Hero animation: iodine-vacancy migration in CsPbI3, a 27-second loop.
//   1. Cubic alpha phase: the lattice rotates while an iodine vacancy hops between sites.
//   2. The PbI6 octahedra tilt (a-a-c+) and the crystal becomes orthorhombic gamma-CsPbI3.
//   3. In-plane tensile strain stretches the gamma lattice.
//   4. The strain and the tilts relax, and the loop starts again.
// It is an illustration: tilt angles are approximate, the strain is exaggerated, and the
// hops are random, not simulation results.
//
// Lengths are in units of the cubic lattice parameter (the Pb-Pb distance).

const canvas = document.getElementById('lattice');
if (canvas) start(canvas);

function start(canvas) {
  const host = canvas.closest('.hero-visual');
  const ctx = canvas.getContext('2d');
  const css = getComputedStyle(document.documentElement);
  const ACCENT = css.getPropertyValue('--accent').trim() || '#1f4fd8';
  const INK = css.getPropertyValue('--ink').trim() || '#0e1116';
  const CS = '#8f9bab';

  const N = 3;                             // octahedra along each edge
  const TILT = (8 * Math.PI) / 180;        // out-of-phase tilt about both in-plane axes
  const TWIST = (11 * Math.PI) / 180;      // in-phase rotation about c
  const CS_SHIFT = [0.03, 0.04];           // Cs displacement along the a and b axes of gamma
  const STRAIN = [0.09, -0.06];            // in plane, along c

  const clamp01 = (t) => Math.min(1, Math.max(0, t));
  const ease = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const sign = (n) => (n % 2 ? -1 : 1);

  // ---------- structure ----------
  const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const lead = [], cesium = [], iodine = [], bonds = [], faces = [];
  const byKey = new Map();
  const iodineAt = (cell, axis, dir) => {
    const site = cell.map((c, n) => c + (n === axis ? dir / 2 : 0));
    const key = site.join();
    if (!byKey.has(key)) {
      byKey.set(key, { cell, axis, dir, owners: [], fill: 1 });
      iodine.push(byKey.get(key));
    }
    return byKey.get(key);
  };
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) {
    const pb = { cell: [i, j, k], corners: [] };
    lead.push(pb);
    AXES.forEach((_, axis) => [-1, 1].forEach((dir) => {
      const atom = iodineAt(pb.cell, axis, dir);
      atom.owners.push(pb);
      pb.corners.push(atom);
      bonds.push([pb, atom]);
    }));
    for (const x of [0, 1]) for (const y of [2, 3]) for (const z of [4, 5]) {
      faces.push([pb.corners[x], pb.corners[y], pb.corners[z]]);
    }
    if (i < N - 1 && j < N - 1 && k < N - 1) cesium.push({ cell: [i, j, k] });
  }

  // The vacancy moves only between iodines shared by two octahedra, one octahedron edge at a time.
  const shared = iodine.filter((a) => a.owners.length === 2);
  const neighbours = (a) => shared.filter((b) => b !== a && b.axis !== a.axis && b.owners.some((o) => a.owners.includes(o)));
  let vacancy = shared.find((a) => a.axis === 0 && a.cell.join() === '1,1,1') || shared[0];
  let previous = null, hop = null, waited = 0;
  const HOP = 0.9, WAIT = 0.9;

  function advanceHops(dt) {
    if (hop) {
      hop.t += dt / HOP;
      if (hop.t >= 1) { previous = vacancy; vacancy = hop.atom; hop = null; waited = 0; }
    } else if ((waited += dt) > WAIT) {
      const options = neighbours(vacancy).filter((a) => a !== previous);
      const atom = options[Math.floor(Math.random() * options.length)];
      hop = { atom, over: atom.owners.find((o) => vacancy.owners.includes(o)), t: 0 };
    }
  }

  // ---------- atom positions for a given tilt (0..1) and strain (0..1) ----------
  function layOut(tilt, strain) {
    const t = TILT * tilt, p = TWIST * tilt;
    const st = Math.sin(t), sp = Math.sin(p);
    const inPlane = Math.cos(t) * Math.cos(p) * (1 + STRAIN[0] * strain);
    const alongC = Math.cos(t) ** 2 * (1 + STRAIN[1] * strain);
    const spacing = [inPlane, inPlane, alongC];
    const middle = (N - 1) / 2;
    const at = (cell, d = [0, 0, 0]) => cell.map((c, n) => (c - middle + d[n]) * spacing[n]);

    lead.forEach((a) => { a.pos = at(a.cell); });
    iodine.forEach((a) => {
      const [i, j, k] = a.cell;
      const s = sign(i + j + k) * st, w = sign(i + j) * sp;
      const h = a.dir / 2;
      // Half a bond vector turned by the octahedron's rotation (s, s, w).
      const shift = [[0, w * h, -s * h], [-w * h, 0, s * h], [s * h, -s * h, 0]][a.axis];
      const d = [0, 0, 0];
      d[a.axis] = h;
      a.pos = at(a.cell, d).map((c, n) => c + shift[n]);
    });
    cesium.forEach((a) => {
      const [i, j, k] = a.cell;
      const u = -sign(i + j + k) * CS_SHIFT[0] * tilt, v = -sign(k) * CS_SHIFT[1] * tilt;
      const c = at(a.cell, [0.5, 0.5, 0.5]);
      a.pos = [c[0] + u + v, c[1] - u + v, c[2]];
    });
    return spacing;
  }

  // The hopping iodine bows away from the Pb it moves around.
  function hopPosition() {
    const e = ease(hop.t), from = hop.atom.pos, to = vacancy.pos, pb = hop.over.pos;
    const p = from.map((c, n) => lerp(c, to[n], e));
    const out = p.map((c, n) => c - pb[n]);
    const length = Math.hypot(...out) || 1;
    const bow = 0.12 * Math.sin(Math.PI * e);
    return p.map((c, n) => c + (out[n] / length) * bow);
  }

  // ---------- drawing ----------
  let size = 0;
  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    size = canvas.clientWidth;
    canvas.width = canvas.height = Math.round(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const LOOK_DOWN = 0.36;                  // camera height above the layers, in radians
  function draw(tilt, strain, angle) {
    const spacing = layOut(tilt, strain);
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const cl = Math.cos(LOOK_DOWN), sl = Math.sin(LOOK_DOWN);
    const unit = size * 0.205;
    const project = ([x, y, c]) => {
      const rx = x * ca - y * sa, back = x * sa + y * ca;
      const z = -back * cl + c * sl;       // towards the viewer
      const up = c * cl + back * sl;
      const k = 1 / (1 - z * 0.07);
      return { x: size / 2 + unit * rx * k, y: size / 2 - unit * up * k, z, k };
    };
    const near = (z) => clamp01((z + 2.2) / 4.4);

    iodine.forEach((a) => { a.fill = 1; });
    vacancy.fill = hop ? ease(hop.t * 2 - 1) : 0;
    if (hop) hop.atom.fill = 1 - ease(hop.t * 2);
    [...lead, ...iodine, ...cesium].forEach((a) => { a.at = project(a.pos); });

    const items = [];
    const ball = (at, radius, color, alpha = 1) => items.push({ z: at.z + 0.02, paint() {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(at.x, at.y, radius * unit * at.k, 0, Math.PI * 2);
      ctx.fill();
    } });
    const fade = (at) => 0.45 + 0.55 * near(at.z);

    faces.forEach((corners) => {
      const fill = Math.min(...corners.map((a) => a.fill));
      if (fill < 0.01) return;
      const [p, q, r] = corners.map((a) => a.at);
      const z = (p.z + q.z + r.z) / 3;
      items.push({ z, paint() {
        ctx.beginPath();
        ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.lineTo(r.x, r.y);
        ctx.closePath();
        ctx.fillStyle = ctx.strokeStyle = ACCENT;
        ctx.globalAlpha = fill * lerp(0.03, 0.1, near(z));
        ctx.fill();
        ctx.globalAlpha = fill * lerp(0.08, 0.3, near(z));
        ctx.stroke();
      } });
    });
    bonds.forEach(([pb, a]) => {
      if (a.fill < 0.01) return;
      const z = Math.min(pb.at.z, a.at.z);  // behind both of its atoms
      items.push({ z, paint() {
        ctx.globalAlpha = a.fill * lerp(0.1, 0.4, near(z));
        ctx.strokeStyle = INK;
        ctx.beginPath();
        ctx.moveTo(pb.at.x, pb.at.y); ctx.lineTo(a.at.x, a.at.y);
        ctx.stroke();
      } });
    });
    lead.forEach((a) => ball(a.at, 0.085, INK, fade(a.at)));
    cesium.forEach((a) => ball(a.at, 0.13, CS, fade(a.at)));
    iodine.forEach((a) => { if (a !== vacancy && a !== hop?.atom) ball(a.at, 0.06, ACCENT, fade(a.at)); });

    ctx.clearRect(0, 0, size, size);
    ctx.lineWidth = Math.max(1, size / 700);
    items.sort((a, b) => a.z - b.z).forEach((item) => item.paint());

    // The vacancy and the iodine moving into it stay on top, so the hop is always visible.
    const ring = (at, alpha) => {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = Math.max(1.5, size / 350);
      ctx.setLineDash([size / 130, size / 170]);
      ctx.beginPath();
      ctx.arc(at.x, at.y, 0.11 * unit * at.k, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    };
    ring(vacancy.at, hop ? 1 - ease(hop.t) : 1);
    if (hop) {
      ring(hop.atom.at, ease(hop.t));
      const at = project(hopPosition());
      ctx.globalAlpha = 1;
      ctx.fillStyle = ACCENT;
      ctx.beginPath();
      ctx.arc(at.x, at.y, (0.06 + 0.035 * Math.sin(Math.PI * hop.t)) * unit * at.k, 0, Math.PI * 2);
      ctx.fill();
    }

    // Arrows along the two strained axes, shown only for the axis lying across the view.
    if (strain > 0.01) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(1.5, size / 330);
      const edge = (N / 2) * spacing[0];
      for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const tail = project([x * (edge + 0.14), y * (edge + 0.14), 0]);
        const tip = project([x * (edge + 0.14 + 0.36 * strain), y * (edge + 0.14 + 0.36 * strain), 0]);
        ctx.globalAlpha = strain * ease((Math.abs(x * ca - y * sa) - 0.72) / 0.12);
        const dir = Math.atan2(tip.y - tail.y, tip.x - tail.x);
        const head = Math.min(0.12 * unit, Math.hypot(tip.x - tail.x, tip.y - tail.y) * 0.6);
        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y); ctx.lineTo(tip.x, tip.y);
        for (const side of [-1, 1]) {
          ctx.moveTo(tip.x, tip.y);
          ctx.lineTo(tip.x - head * Math.cos(dir + side * 0.55), tip.y - head * Math.sin(dir + side * 0.55));
        }
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    host.dataset.phase = strain > 0.5 ? 'strain' : tilt > 0.5 ? 'gamma' : 'alpha';
  }

  // ---------- timeline (seconds) ----------
  const CYCLE = 27;
  const tiltAt = (t) => ease((t - 7) / 3) - ease((t - 24) / 3);
  const strainAt = (t) => ease((t - 16) / 1.5) - ease((t - 22.5) / 1.5);

  let time = 0, angle = 0.5;
  const render = () => draw(tiltAt(time % CYCLE), strainAt(time % CYCLE), angle);
  new ResizeObserver(() => { fit(); render(); }).observe(canvas);
  fit();
  // With reduced motion, show the gamma phase as a still picture.
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { time = 12; render(); return; }
  render();

  let last = 0;
  requestAnimationFrame(function step(now) {
    requestAnimationFrame(step);
    const dt = last ? Math.min(now - last, 100) / 1000 : 0;
    last = now;
    time += dt;
    angle += dt * 0.2;
    advanceHops(dt);
    render();
  });
}
