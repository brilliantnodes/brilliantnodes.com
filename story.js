/* Brilliant Nodes: pinned scroll stories (own code, no libraries, no requests).
   Any <ol class="timeline" data-story="..." data-tags="A|B|..."> becomes a story: chapters play as the visitor
   scrolls, the text changes on the left and a canvas on the right draws the scene for that story.
     data-story="launch": how we prepare a launch (hubs, ribbons, the rented fleet, release watch, launch, reward check)
     data-story="agents": AI agents run our network (watcher, doctor, engineer, reviewer, oracle, improver)
   Without JavaScript, with reduced motion, or on a very short screen, the plain list stays as it is. */
{
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- shared palette and drawing helpers ---------- */
  const PAL = { coral: '#FF5E7A', amber: '#FFB547', lime: '#C6F36B', cyan: '#3DDCFF', violet: '#9C7BFF', rose: '#FF7BD5', ink: '#F7F2EC', red: '#FF4D4D' };
  const RGB = {}; for (const k in PAL) { const h = PAL[k]; RGB[k] = [1, 3, 5].map(j => parseInt(h.slice(j, j + 2), 16)); }
  const al = (k, a) => { const c = RGB[k]; return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')'; };
  const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
  const now = () => performance.now() / 1000;
  const lerp = (a, b, t) => a + (b - a) * t;
  function el(tag, cls) { const e = document.createElement(tag); if (cls) e.className = cls; return e; }

  function curve(ax, ay, bx, by, bend) {
    const mx = (ax + bx) / 2, my = (ay + by) / 2, nx = -(by - ay), ny = bx - ax, L = Math.hypot(nx, ny) || 1;
    return [mx + nx / L * L * bend, my + ny / L * L * bend];
  }
  function onCurve(ax, ay, qx, qy, bx, by, u) {
    return [(1 - u) * (1 - u) * ax + 2 * (1 - u) * u * qx + u * u * bx, (1 - u) * (1 - u) * ay + 2 * (1 - u) * u * qy + u * u * by];
  }
  function ribbon(x, ax, ay, bx, by, c1, c2, a, g) {
    const mx = (ax + bx) / 2, my = (ay + by) / 2, nx = -(by - ay), ny = bx - ax, L = Math.hypot(nx, ny) || 1;
    for (let s = -1; s <= 1; s++) {
      const qx = mx + nx / L * (L * 0.22 + s * 4), qy = my + ny / L * (L * 0.22 + s * 4);
      const gr = x.createLinearGradient(ax, ay, bx, by);
      gr.addColorStop(0, al(c1, a)); gr.addColorStop(1, al(c2, a * 0.4));
      x.strokeStyle = gr; x.lineWidth = s ? 1 : 1.6;
      x.beginPath(); x.moveTo(ax, ay);
      if (g < 1) { const n = 24; for (let i = 1; i <= n * g; i++) { const p = onCurve(ax, ay, qx, qy, bx, by, i / n); x.lineTo(p[0], p[1]); } }
      else x.quadraticCurveTo(qx, qy, bx, by);
      x.stroke();
    }
  }
  function glowDot(x, px, py, r, c, a = 1) {
    const gr = x.createRadialGradient(px, py, 0, px, py, r);
    gr.addColorStop(0, al('ink', 0.95 * a)); gr.addColorStop(0.35, al(c, 0.8 * a)); gr.addColorStop(1, al(c, 0));
    x.fillStyle = gr; x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill();
  }
  function pulse(x, ax, ay, bx, by, u, c, bend = 0.22) {
    const [qx, qy] = curve(ax, ay, bx, by, bend), [px, py] = onCurve(ax, ay, qx, qy, bx, by, u);
    glowDot(x, px, py, 9, c);
  }
  function node(x, px, py, r, c, a) {
    const gr = x.createRadialGradient(px, py, 0, px, py, r * 2.6);
    gr.addColorStop(0, al(c, 0.55 * a)); gr.addColorStop(1, al(c, 0));
    x.fillStyle = gr; x.beginPath(); x.arc(px, py, r * 2.6, 0, Math.PI * 2); x.fill();
    x.fillStyle = al(c, a); x.beginPath(); x.moveTo(px, py - r); x.lineTo(px + r, py); x.lineTo(px, py + r); x.lineTo(px - r, py); x.closePath(); x.fill();
  }
  function tick(x, px, py, c, s = 1) { x.strokeStyle = al(c, 0.95); x.lineWidth = 2; x.beginPath(); x.moveTo(px - 4 * s, py); x.lineTo(px - s, py + 3 * s); x.lineTo(px + 5 * s, py - 4 * s); x.stroke(); }
  function rrect(x, px, py, w, h, r) { x.beginPath(); if (x.roundRect) x.roundRect(px, py, w, h, r); else x.rect(px, py, w, h); }
  function text(x, W, H, px, py, s, c, a = 1, size = 13, weight = 600) {
    x.font = weight + ' ' + size + 'px AHN, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = c === 'mute' ? 'rgba(206,197,212,' + (0.9 * a).toFixed(3) + ')' : al(c, 0.95 * a);
    const w = x.measureText(s).width / 2 + 6;
    x.fillText(s, Math.max(w, Math.min(W - w, px)), Math.max(12, Math.min(H - 12, py)));
  }
  function core(x, cx, cy, r, T, glow) {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r * 3.2);
    g.addColorStop(0, al('ink', 0.35 * glow)); g.addColorStop(0.3, al('rose', 0.22 * glow)); g.addColorStop(0.6, al('violet', 0.12 * glow)); g.addColorStop(1, al('violet', 0));
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r * 3.2, 0, Math.PI * 2); x.fill();
    const n = 8, rot = T * 0.4, pts = [];
    for (let i = 0; i < n; i++) { const a = rot + i * Math.PI * 2 / n; pts.push([cx + Math.cos(a) * r, cy - r * 0.15 + Math.sin(a) * r * 0.28]); }
    const cols = ['coral', 'amber', 'lime', 'cyan', 'violet', 'rose', 'coral', 'cyan'];
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % n]; if (Math.sin(rot + (i + 0.5) * Math.PI * 2 / n) < -0.2) return;
      x.fillStyle = al(cols[i], 0.35 + 0.35 * glow);
      x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); x.lineTo(cx, cy + r * 1.05); x.closePath(); x.fill();
      x.fillStyle = al('ink', 0.12 + 0.2 * glow);
      x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); x.lineTo(cx + (p[0] + q[0] - 2 * cx) * 0.3, cy - r * 0.5); x.closePath(); x.fill();
    });
    x.strokeStyle = al('ink', 0.5 + 0.4 * glow); x.lineWidth = 1;
    x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.stroke();
  }

  /* ---------- scene: how we prepare a launch ---------- */
  function launchScene() {
    const HUBS = [{ name: 'Europe', a: -2.2, c: 'coral' }, { name: 'North America', a: 2.75, c: 'amber' }, { name: 'Asia', a: -0.55, c: 'cyan' }, { name: 'Africa', a: 1.75, c: 'lime' }, { name: 'Oceania', a: 0.55, c: 'rose' }];
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const FLEET = Array.from({ length: 108 }, (_, i) => ({ a: rnd() * Math.PI * 2, r: 0.62 + rnd() * 0.36, d: rnd(), c: ['coral', 'amber', 'lime', 'cyan', 'violet', 'rose'][i % 6] }));
    return (x, W, H, T, ch, k) => {
      const cx = W / 2, cy = H / 2, R = Math.min(W * 0.40, H * 0.46, 420);
      const P = (a, r) => [cx + Math.cos(a) * R * r, cy + Math.sin(a) * R * r * 0.82];
      x.lineWidth = 1;
      for (let i = 1; i <= 3; i++) { x.strokeStyle = al('violet', 0.07 + 0.03 * i); x.beginPath(); x.ellipse(cx, cy, R * i / 3, R * i / 3 * 0.82, 0, 0, Math.PI * 2); x.stroke(); }
      if (ch === 0) {
        x.setLineDash([3, 7]); x.lineDashOffset = -T * 18;
        for (let i = 0; i < 6; i++) {
          const [px, py] = P(-Math.PI / 2 + i * Math.PI / 3, 0.86);
          ribbon(x, px, py, cx, cy, 'violet', 'cyan', 0.35, 1);
          const done = (T * 0.9 + i * 0.4) % 3 < 1.6 + k * 1.4;
          node(x, px, py, 6, done ? 'lime' : 'violet', 0.9); if (done) tick(x, px + 12, py - 12, 'lime');
        }
        x.setLineDash([]);
        text(x, W, H, cx, cy + R * 0.98, 'Every step, end to end, on test machines', 'mute');
      }
      if (ch >= 1) HUBS.forEach((h, i) => {
        const g = ch === 1 ? ease(k * 1.6 - i * 0.18) : 1, [px, py] = P(h.a, 0.92);
        if (g > 0) { ribbon(x, px, py, cx, cy, h.c, 'violet', 0.85 * g, g); node(x, px, py, 9, h.c, g); if (ch <= 2) text(x, W, H, px, py + (py < cy ? -20 : 26), h.name + ' hub', h.c, g); }
      });
      if (ch >= 2) {
        const g = ch === 2 ? k : 1;
        for (const m of FLEET) {
          if (m.d > g) continue;
          const [px, py] = P(m.a + Math.sin(T * 0.2 + m.d * 6) * 0.01, m.r), on = ch >= 4;
          x.fillStyle = al(m.c, on ? 0.95 : 0.55); x.beginPath(); x.arc(px, py, on ? 2.4 : 1.9, 0, Math.PI * 2); x.fill();
        }
        if (ch === 2) text(x, W, H, cx, cy + R * 1.02, Math.round(g * 100) + '% set up and checked · several providers, with spares', 'mute');
      }
      if (ch === 3) {
        const s = (T % 3) / 3;
        x.strokeStyle = al('amber', 0.7 * (1 - s)); x.lineWidth = 2;
        x.beginPath(); x.ellipse(cx, cy, R * (0.25 + s * 0.85), R * (0.25 + s * 0.85) * 0.82, 0, 0, Math.PI * 2); x.stroke();
        x.strokeStyle = al('amber', 0.55); x.lineWidth = 1.5; x.beginPath(); x.moveTo(cx, cy); const [ex, ey] = P(T * 1.2, 1.05); x.lineTo(ex, ey); x.stroke();
        text(x, W, H, cx, cy + R * 1.02, 'Releases checked every five minutes', 'amber');
      }
      if (ch === 4) {
        HUBS.forEach((h, i) => { const [px, py] = P(h.a, 0.92); for (let j = 0; j < 4; j++) pulse(x, px, py, cx, cy, (T * 0.8 + j / 4 + i * 0.13) % 1, h.c); });
        for (let j = 0; j < 22; j++) {
          const m = FLEET[(j * 5) % FLEET.length], [px, py] = P(m.a, m.r), u = (T * 0.9 + j * 0.37) % 1;
          x.fillStyle = al(m.c, 1 - u); x.beginPath(); x.arc(px + (cx - px) * u, py + (cy - py) * u, 1.8, 0, Math.PI * 2); x.fill();
        }
      }
      if (ch === 5) {
        [-0.9, 0.2, 1.3, 2.4].map(a => P(a, 1.08)).forEach(([px, py], i) => {
          pulse(x, cx, cy, px, py, (T * 0.5 + i * 0.25) % 1, 'lime');
          const ok = k > 0.35 + i * 0.12;
          x.strokeStyle = al('lime', 0.9); x.lineWidth = 1.6; x.fillStyle = al('lime', ok ? 0.18 : 0.06);
          rrect(x, px - 13, py - 9, 26, 18, 4); x.fill(); x.stroke(); if (ok) tick(x, px, py, 'lime');
        });
        text(x, W, H, cx, cy + R * 1.08, k > 0.8 ? 'Checked · next check in one hour' : 'Checking the rewards reached the right wallets', 'lime');
      }
      core(x, cx, cy, R * 0.2, T, ch === 4 ? 1 : ch === 5 ? 0.75 : 0.45 + 0.1 * ch);
    };
  }

  /* ---------- scene: AI agents run our network ---------- */
  function agentsScene() {
    // a small network: inner and outer ring of nodes, each joined to its neighbours and to the ring next to it
    const NODES = [];
    for (let i = 0; i < 6; i++) NODES.push({ a: i * Math.PI / 3 + 0.3, r: 0.42 });
    for (let i = 0; i < 11; i++) NODES.push({ a: i * Math.PI * 2 / 11, r: 0.86 });
    const EDGES = [];
    for (let i = 0; i < 6; i++) EDGES.push([i, (i + 1) % 6]);
    for (let i = 0; i < 11; i++) { EDGES.push([6 + i, 6 + (i + 1) % 11]); EDGES.push([6 + i, Math.round(i * 6 / 11) % 6]); }
    const FAULT = 10, NEWBUG = 7;                    // the node with a known fault, and the one with a new problem
    const AG = {                                     // the agents: colour, role name, resting place (angle, radius)
      watcher: { c: 'cyan', name: 'Watcher', a: -Math.PI / 2, r: 0 },
      doctor: { c: 'coral', name: 'Doctor', a: 3.05, r: 1.14 },
      engineer: { c: 'amber', name: 'Engineer', a: 0.35, r: 1.14 },
      reviewer: { c: 'violet', name: 'Reviewer', a: 0.92, r: 1.2 },
      oracle: { c: 'ink', name: 'Oracle', a: -Math.PI / 2, r: 1.08 },
      improver: { c: 'lime', name: 'Improver', a: 3.6, r: 1.12 },
    };
    const ORDER = ['watcher', 'doctor', 'engineer', 'reviewer', 'oracle', 'improver'];
    return (x, W, H, T, ch, k) => {
      const cx = W / 2, cy = H / 2 + 8, R = Math.min(W * 0.36, H * 0.40, 380);
      const P = (a, r) => [cx + Math.cos(a) * R * r, cy + Math.sin(a) * R * r * 0.8];
      const NP = NODES.map(n => P(n.a, n.r));
      const fixedFault = ch > 1 || (ch === 1 && k > 0.62);
      const bugShown = ch >= 2 && !(ch >= 5 && k > 0.35);
      const spread = ch === 5 ? ease(k * 1.4) : 0;

      // edges, with small packets of traffic moving along them
      x.lineWidth = 1;
      EDGES.forEach(([a, b], i) => {
        const [ax, ay] = NP[a], [bx, by] = NP[b];
        const lit = spread > 0 && Math.min(Math.hypot(ax - cx, ay - cy), Math.hypot(bx - cx, by - cy)) / R < spread * 1.1;
        x.strokeStyle = lit ? al('lime', 0.45) : al('violet', 0.22); x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke();
        const u = (T * 0.35 + i * 0.137) % 1;
        x.fillStyle = al(lit ? 'lime' : 'cyan', 0.55); x.beginPath(); x.arc(lerp(ax, bx, u), lerp(ay, by, u), 1.6, 0, Math.PI * 2); x.fill();
      });

      // chapter 1: the watcher's sweep passes over every node
      const sweep = T * 1.1;
      NP.forEach(([px, py], i) => {
        let c = 'violet';
        if (ch === 0) { const d = Math.abs(((Math.atan2(py - cy, px - cx) - sweep) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI); if (d < 0.5) c = 'lime'; }
        if (i === FAULT && ((ch === 0 && k > 0.7) || (ch === 1 && !fixedFault))) { c = 'amber'; ring(x, px, py, T, 'amber'); }
        if (i === NEWBUG && bugShown) { c = (ch === 4 && k > 0.6) || ch === 5 ? 'amber' : 'red'; if (ch >= 2 && ch <= 4) ring(x, px, py, T, c); }
        if (spread > 0 && Math.hypot(px - cx, py - cy) / R < spread * 1.1) c = 'lime';
        node(x, px, py, 6, c, 0.85);
        if (i === FAULT && ch === 1 && fixedFault) tick(x, px + 13, py - 12, 'lime');
      });
      if (ch === 0) {
        const g = x.createConicGradient ? x.createConicGradient(sweep - 0.6, cx, cy) : null;
        if (g) { g.addColorStop(0, al('cyan', 0)); g.addColorStop(0.09, al('cyan', 0.16)); g.addColorStop(0.1, al('cyan', 0)); x.fillStyle = g; x.beginPath(); x.ellipse(cx, cy, R * 1.0, R * 0.8, 0, 0, Math.PI * 2); x.fill(); }
        x.strokeStyle = al('cyan', 0.6); x.lineWidth = 1.5; x.beginPath(); x.moveTo(cx, cy); const [ex, ey] = P(sweep, 1.0); x.lineTo(ex, ey); x.stroke();
        text(x, W, H, cx, cy + R * 0.98, k > 0.7 ? 'Alert: one node needs attention' : 'Every machine, node and validator, day and night', k > 0.7 ? 'amber' : 'mute');
      }
      if (ch === 1) text(x, W, H, cx, cy + R * 0.98, fixedFault ? 'Known fault fixed, within fixed limits' : 'The doctor takes the known fault', fixedFault ? 'lime' : 'coral');

      // agent positions for this chapter
      const pos = {};
      ORDER.forEach(id => { pos[id] = P(AG[id].a, AG[id].r); });
      pos.watcher = [cx, cy];
      if (ch === 1) { const [fx, fy] = NP[FAULT], [hx, hy] = pos.doctor, g = ease(k * 1.8); pos.doctor = [lerp(hx, fx - 16, g), lerp(hy, fy + 16, g)]; }
      const [bx, by] = NP[NEWBUG];
      const card = [Math.max(8, Math.min(W - 128, bx - 70)), Math.max(8, by - 128)];                      // the fix card, beside the new problem
      if (ch >= 2 && ch <= 4) pos.engineer = [bx + 18, by + 22];
      if (ch === 3) { const g = ease(k * 1.6), [hx, hy] = pos.reviewer; pos.reviewer = [lerp(hx, card[0] - 26, g), lerp(hy, card[1] + 40, g)]; }
      if (ch === 4) pos.reviewer = [card[0] - 26, card[1] + 40];

      // chapters 3-5: the fix card, its tests, the review stamp
      if (ch >= 2 && ch <= 4) {
        const [qx, qy] = card, show = ch === 2 ? ease(k * 2) : 1;
        x.fillStyle = 'rgba(30,23,38,' + (0.92 * show).toFixed(3) + ')'; x.strokeStyle = al('amber', 0.7 * show); x.lineWidth = 1.2;
        rrect(x, qx, qy, 120, 76, 8); x.fill(); x.stroke();
        text(x, W, H, qx + 60, qy + 14, 'Fix', 'amber', show, 12, 700);
        for (let i = 0; i < 4; i++) { x.fillStyle = al('ink', 0.18 * show); x.fillRect(qx + 12, qy + 26 + i * 10, 52 + ((i * 37) % 40), 4); }
        const tests = ch === 2 ? Math.floor(ease(k * 1.3) * 5) : 5;
        for (let i = 0; i < tests; i++) tick(x, qx + 86 + (i % 2) * 14, qy + 30 + Math.floor(i / 2) * 14, 'lime', 0.8);
        if (ch >= 3 && (ch === 4 || k > 0.72)) { x.strokeStyle = al('lime', 0.95); x.lineWidth = 2; rrect(x, qx + 22, qy + 56, 76, 16, 4); x.stroke(); text(x, W, H, qx + 60, qy + 64, 'REVIEWED', 'lime', 1, 10, 800); }
        if (ch === 3) { const s = (T * 0.8) % 1; x.fillStyle = al('violet', 0.25); x.fillRect(qx + 4, qy + 4 + s * 68, 112, 3); }
        if (ch === 2) text(x, W, H, cx, cy + R * 1.0, tests >= 5 ? 'Cause found · fix built and tested' : 'Finding the cause of a new problem', 'amber');
        if (ch === 3) text(x, W, H, cx, cy + R * 1.0, 'Reviewed by an agent that did not build it', 'violet');
      }

      // chapter 5: the agents disagree; the oracle decides the next move
      if (ch === 4) {
        const [ex, ey] = pos.engineer, [rx, ry] = pos.reviewer, [ox, oy] = pos.oracle;
        const mx = (ex + rx) / 2, my = (ey + ry) / 2;
        if (k < 0.55) {
          x.strokeStyle = al('coral', 0.7); x.lineWidth = 1.4; x.setLineDash([4, 5]); x.lineDashOffset = -T * 20;
          x.beginPath(); x.moveTo(ex, ey); x.lineTo(rx, ry); x.stroke(); x.setLineDash([]);
          text(x, W, H, mx + 16, my, '?', 'coral', 0.6 + 0.4 * Math.sin(T * 5), 20, 800);
        }
        ['Runbooks', 'Past fixes', 'Rules'].forEach((b, i) => {
          const kx = ox + (i - 1) * 92, ky = oy - 46;
          text(x, W, H, kx, ky, b, 'mute', 0.9, 12, 600);
          pulse(x, kx, ky + 8, ox, oy - 8, (T * 0.6 + i / 3) % 1, 'cyan', 0.05);
        });
        if (k > 0.3) for (let j = 0; j < 3; j++) pulse(x, ox, oy + 12, mx, my, (T * 0.7 + j / 3) % 1, 'ink', 0.12);
        if (k > 0.55) { x.strokeStyle = al('lime', 0.9); x.lineWidth = 2; x.beginPath(); x.moveTo(ex, ey); x.lineTo(rx, ry); x.stroke(); tick(x, mx + 16, my, 'lime', 1.2); }
        text(x, W, H, cx, cy + R * 1.0, k > 0.55 ? 'The oracle validates the next move' : 'The agents disagree: the question goes to the oracle', k > 0.55 ? 'lime' : 'coral');
      }

      // chapter 6: the change spreads, measured before and after
      if (ch === 5) {
        const bx0 = cx - 67, by0 = cy + R * 0.98;
        [['Before', 0.5, 'violet'], ['After', 0.5 + 0.35 * ease(k * 1.5), 'lime']].forEach(([lab, f, c], i) => {
          x.fillStyle = al(c, 0.18); rrect(x, bx0 + i * 76, by0 - 46, 58, 46, 4); x.fill();
          x.fillStyle = al(c, 0.85); rrect(x, bx0 + i * 76 + 8, by0 - 46 * f, 42, 46 * f - 6, 3); x.fill();
          text(x, W, H, bx0 + i * 76 + 29, by0 + 12, lab, 'mute', 1, 12);
        });
        text(x, W, H, cx, cy - R * 0.98, 'Measured before and after: kept, or rolled back', 'lime');
      }

      // the agents themselves
      ORDER.forEach((id, i) => {
        const [px, py] = pos[id];
        const active = i === ch || (ch === 4 && (id === 'engineer' || id === 'reviewer')) || (ch === 3 && id === 'engineer');
        agent(x, W, H, px, py, AG[id], active ? 1 : 0.38, T, id === 'oracle');
      });
    };

    function ring(x, px, py, T, c) { const s = (T * 1.2) % 1; x.strokeStyle = al(c, 0.8 * (1 - s)); x.lineWidth = 2; x.beginPath(); x.arc(px, py, 8 + s * 18, 0, Math.PI * 2); x.stroke(); }
    function agent(x, W, H, px, py, ag, a, T, big) {
      const r = big ? 15 : 10;
      const gr = x.createRadialGradient(px, py, 0, px, py, r * 2.8);
      gr.addColorStop(0, al(ag.c, 0.5 * a)); gr.addColorStop(1, al(ag.c, 0));
      x.fillStyle = gr; x.beginPath(); x.arc(px, py, r * 2.8, 0, Math.PI * 2); x.fill();
      x.fillStyle = 'rgba(30,23,38,0.95)'; x.strokeStyle = al(ag.c, a); x.lineWidth = big ? 2.2 : 1.8;
      x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill(); x.stroke();
      if (big) { x.strokeStyle = al(ag.c, 0.5 * a); x.lineWidth = 1; x.beginPath(); x.arc(px, py, r + 6 + Math.sin(T * 2) * 1.5, 0, Math.PI * 2); x.stroke(); }
      x.fillStyle = al(ag.c, a); x.beginPath(); x.arc(px, py, r * 0.36, 0, Math.PI * 2); x.fill();   // the agent's "eye"
      text(x, W, H, px, py + r + 13, ag.name, ag.c, Math.max(0.55, a), 12, 700);
    }
  }

  /* ---------- one story ---------- */
  /* ---------- optional sound (off until the visitor presses "Sound on"; browsers never allow sound before a click) ----------
     Files: /audio/bed.mp3 (music loop), /audio/<chapter>-fx.mp3 (effect) and /audio/<chapter>-vo.mp3 (narration),
     where <chapter> is the chapter's film name (launch-rehearsal, agent-watcher, ...). One switch serves both stories. */
  const Sound = (() => {
    let on = false, ac = null, bed = null, bedGain = null, timer = 0;
    let fx = null, vo = null, token = 0, speaking = false;   // one player each, started by the visitor's click: Safari refuses new players later
    const buttons = [], shown = new Set();
    const A = src => { const a = new Audio(); a.preload = 'auto'; a.src = src; return a; };
    function setBed(level, secs) {
      if (!bedGain) return;
      const g = bedGain.gain, t = ac.currentTime;
      g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(level, t + secs);
    }
    function startBed() {
      if (!bed) {
        bed = A('/audio/bed.mp3'); bed.loop = true;
        try {
          ac = ac || new (window.AudioContext || window.webkitAudioContext)();
          const src = ac.createMediaElementSource(bed); bedGain = ac.createGain(); bedGain.gain.value = 0;
          src.connect(bedGain).connect(ac.destination);
        } catch (e) { bedGain = null; bed.volume = 0.25; }
      }
      if (ac && ac.state === 'suspended') ac.resume();
      const pr = bed.play(); if (pr && pr.catch) pr.catch(() => {});
      setBed(0.28, 1.5);
    }
    function stopLine() {
      clearTimeout(timer); token++; speaking = false;
      if (fx) { fx.pause(); vo.pause(); }
      setBed(on && shown.size ? 0.28 : 0, 0.8);
    }
    function line(key, fromClick) {   // effect now, narration a moment later; the music dips under the voice
      stopLine();
      if (!on || !key) return;
      if (!fx) { fx = new Audio(); vo = new Audio(); fx.preload = vo.preload = 'auto'; fx.volume = 0.55; }
      const me = token;
      const done = () => { if (me === token && speaking) { speaking = false; setBed(on && shown.size ? 0.28 : 0, 1.2); } };
      fx.src = '/audio/' + key + '-fx.mp3'; vo.src = '/audio/' + key + '-vo.mp3';
      speaking = true; vo.onended = done; vo.onerror = done;
      const p1 = fx.play(); if (p1 && p1.catch) p1.catch(() => {});
      const speak = () => {
        if (me !== token) return;
        setBed(0.1, 0.4);
        const p2 = vo.play(); if (p2 && p2.catch) p2.catch(done);
      };
      if (fromClick) speak(); else timer = setTimeout(speak, 450);   // the first line must start inside the click itself
    }
    const stories = new Map();   // story id -> { key: current chapter, visible }
    function refresh() {
      buttons.forEach(b => { b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.classList.toggle('is-on', on); b.querySelector('span').textContent = on ? 'Sound off' : 'Sound on'; });
    }
    return {
      busy() { return speaking; },
      button() {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'story-sound';
        b.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6h3l4-3v10l-4-3H2z"/><path class="w1" d="M11 5.5a3.5 3.5 0 0 1 0 5"/><path class="w2" d="M12.8 3.6a6 6 0 0 1 0 8.8"/></svg><span>Sound on</span>';
        b.addEventListener('click', () => {
          on = !on; refresh();
          if (on) { startBed(); stories.forEach(s => { if (s.visible) line(s.key, true); }); }
          else { stopLine(); setBed(0, 0.6); setTimeout(() => { if (!on && bed) bed.pause(); }, 700); }
        });
        buttons.push(b); return b;
      },
      chapter(id, key, visible) {
        const s = stories.get(id) || {}; const changed = s.key !== key;
        s.key = key; s.visible = visible; stories.set(id, s);
        if (visible) shown.add(id); else shown.delete(id);
        if (!on) return;
        if (!shown.size) { stopLine(); setBed(0, 1.2); setTimeout(() => { if (!shown.size && bed) bed.pause(); }, 1400); return; }
        if (bed && bed.paused) startBed();
        if (visible && changed) { clearTimeout(timer); const k = key; timer = setTimeout(() => line(k), 350); }   // wait a moment so fast scrolling does not stack sounds
        
      }
    };
  })();

  function build(list) {
    const sec = list.closest('section') || list.parentElement;
    const scene = list.dataset.story === 'agents' ? agentsScene() : launchScene();
    const items = [...list.children];
    const N = items.length;
    const TAGS = (list.dataset.tags || '').split('|');

    const stage = el('div', 'story-stage');
    const copy = el('div', 'story-copy');
    const art = el('div', 'story-art');
    const cv = el('canvas', 'story-cv'); cv.setAttribute('aria-hidden', 'true');
    art.appendChild(cv);
    const chapters = items.map((li, i) => {
      const c = el('article', 'story-ch'); c.setAttribute('aria-hidden', i ? 'true' : 'false');
      const num = el('p', 'story-num'); num.textContent = String(i + 1).padStart(2, '0') + (TAGS[i] ? ' · ' + TAGS[i] : '');
      const h = el('h3', 'story-when'); h.textContent = li.querySelector('b').textContent;
      const p = el('p', 'story-text'); p.textContent = li.querySelector('p').textContent;
      c.append(num, h, p); copy.appendChild(c); return c;
    });
    const bar = el('div', 'story-bar');
    const segs = items.map((li, i) => {
      const b = el('button', 'story-seg'); b.type = 'button';
      b.setAttribute('aria-label', 'Go to step ' + (i + 1) + ': ' + li.querySelector('b').textContent);
      b.appendChild(el('i', '')); b.addEventListener('click', () => jump(i)); bar.appendChild(b); return b;
    });
    const pause = el('button', 'story-pause'); pause.type = 'button';
    pause.setAttribute('aria-pressed', 'false'); pause.setAttribute('aria-label', 'Pause the animation');
    pause.innerHTML = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><rect x="2" y="1.5" width="3.4" height="11" rx="1"/><rect x="8.6" y="1.5" width="3.4" height="11" rx="1"/></svg>';
    const soundBtn = Sound.button();
    bar.append(soundBtn, pause);
    // chapters with a film clip (data-film="/film/name", served as name.webm and name.mp4) play it behind the stage
    const vtype = (() => { const t = document.createElement('video'); return t.canPlayType('video/webm; codecs="vp9"') ? 'webm' : t.canPlayType('video/mp4; codecs="avc1.640028"') ? 'mp4' : ''; })();
    const SID = list.dataset.story || String(Math.random());
    const keys = items.map(li => (li.dataset.film || '').split('/').pop());
    const films = items.map(li => {
      const base = li.dataset.film; if (!base || !vtype) return null;
      const v = el('video', 'story-film'); v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'none';
      v.setAttribute('aria-hidden', 'true'); v.setAttribute('tabindex', '-1'); v.disablePictureInPicture = true;
      v.dataset.src = base + (window.matchMedia('(max-width: 760px)').matches ? '-m' : '') + '.' + vtype; return v;   // phones get the lighter 640x360 copy
    });
    films.forEach(v => { if (v) stage.appendChild(v); });
    if (films.some(Boolean)) stage.classList.add('has-film');
    stage.append(copy, art, bar);
    const track = el('div', 'story-track'); track.appendChild(stage);
    list.after(track);
    list.classList.add('story-src');
    sec.classList.add('story-on');
    track.style.setProperty('--n', N);

    const ctx = cv.getContext('2d');
    let W = 0, H = 0, D = 1, cur = -1, local = 0;
    let paused = false, visible = false, near = false, settled = false, lastCheck = 0, dwell = 0, lastUser = 0, autoUntil = 0, lastBusy = 0, raf = 0, last = now(), clock = 0;
    function size() {
      D = Math.min(2, window.devicePixelRatio || 1);
      W = Math.max(10, art.clientWidth); H = Math.max(10, art.clientHeight);
      cv.width = Math.round(W * D); cv.height = Math.round(H * D);
      cv.style.width = W + 'px'; cv.style.height = H + 'px';
    }
    function measure() {
      if (now() > autoUntil) { dwell = 0; lastUser = now(); }   // a scroll by the visitor restarts the countdown
      const r = track.getBoundingClientRect();
      const span = Math.max(1, track.offsetHeight - window.innerHeight);
      const prog = Math.min(1, Math.max(0, -r.top / span));
      const f = prog * N, i = Math.min(N - 1, Math.floor(f));
      local = Math.min(1, f - i);
      if (i !== cur) {
        chapters.forEach((c, j) => { c.classList.toggle('on', j === i); c.classList.toggle('past', j < i); c.setAttribute('aria-hidden', j === i ? 'false' : 'true'); });
        cur = i; showFilm(); Sound.chapter(SID, keys[cur], visible);
      }
      paintBar();
    }
    function paintBar() {
      const f = Math.max(local, Math.min(1, dwell / DWELL));
      segs.forEach((s, j) => s.style.setProperty('--f', j < cur ? 1 : j > cur ? 0 : f.toFixed(3)));
    }
    function showFilm() {
      const r = track.getBoundingClientRect();
      const close = near && settled && r.bottom > -900 && r.top < window.innerHeight + 900;   // measured now, not only the observer's flag
      films.forEach((v, j) => {
        if (!v) return;
        if (close && cur >= 0 && Math.abs(j - cur) <= 1 && !v.src) { v.preload = 'auto'; v.src = v.dataset.src; }   // preload auto: the next clip downloads ahead   // load only near the screen: the current and next clips
        const on = j === cur;
        if (on && !v.classList.contains('on') && v.readyState > 0) { try { v.currentTime = 0; } catch (e) {} }   // each chapter starts at its first frame
        v.classList.toggle('on', on);
        if (on && visible && !paused) { const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); } else v.pause();
      });
      stage.classList.toggle('film-chapter', !!films[cur]);
    }
    const DWELL = 5;   // seconds each chapter plays before the story moves on by itself
    function autoNext() {
      autoUntil = now() + 1.6; dwell = 0;
      jump(cur + 1, true);
    }
    function jump(i, auto) {
      if (!auto) { dwell = 0; lastUser = now(); }
      const top = track.getBoundingClientRect().top + window.scrollY, span = track.offsetHeight - window.innerHeight;
      window.scrollTo({ top: top + span * (i + 0.15) / N, behavior: 'smooth' });
    }
    function draw() {
      ctx.setTransform(D, 0, 0, D, 0, 0); ctx.clearRect(0, 0, W, H);
      scene(ctx, W, H, clock, cur < 0 ? 0 : cur, ease(local * 1.6));
    }
    function frame() {
      raf = 0;
      const t = now(); if (!paused) clock += Math.min(0.05, t - last); last = t;
      if (Math.abs(art.clientWidth - W) > 1 || Math.abs(art.clientHeight - H) > 1) size();
      draw();
      {   // auto-advance: only while the story fills the screen, the visitor is not scrolling, and it is not paused
        const r = track.getBoundingClientRect();
        const pinned = r.top <= 2 && r.bottom >= window.innerHeight - 2;
        if (pinned && cur >= 0 && cur < N - 1 && t - lastUser > 0.3) {
          dwell += Math.min(1.2, t - (frame.prev || t));   // real time, so slow devices also get 5 seconds
          if (Sound.busy()) lastBusy = t;
          if (dwell >= DWELL && (t - lastBusy > 0.8 || dwell > 12)) autoNext();   // never wait more than 12 s for a voice line
          paintBar();
        }
        frame.prev = t;
      }
      const fv = films[cur];   // self-check about twice a second: the current clip is loaded and playing
      if (fv && visible && !paused && settled && (t - lastCheck) > 0.5) { lastCheck = t; if (!fv.src || fv.paused) showFilm(); }
      if (visible && !paused && !document.hidden) raf = requestAnimationFrame(frame);
    }
    function kick() { if (!raf && visible) { last = frame.prev = now(); raf = requestAnimationFrame(frame); } }

    const userAct = () => { dwell = 0; lastUser = now(); autoUntil = 0; };
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(ev => window.addEventListener(ev, userAct, { passive: true }));
    size();
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', () => { size(); measure(); });
    new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) { measure(); kick(); } showFilm(); if (cur >= 0) Sound.chapter(SID, keys[cur], visible); }, { rootMargin: '100px' }).observe(track);
    // Safari can report wrong positions while the page is still settling, so clips wait until shortly after load
    const settle = () => setTimeout(() => { settled = true; showFilm(); }, 700);
    if (document.readyState === 'complete') settle(); else window.addEventListener('load', settle, { once: true });
    if (films.some(Boolean)) new IntersectionObserver(es => { near = es[0].isIntersecting; if (near) showFilm(); }, { rootMargin: '900px 0px' }).observe(track);
    document.addEventListener('visibilitychange', kick);
    pause.addEventListener('click', () => {
      paused = !paused; pause.setAttribute('aria-pressed', String(paused));
      pause.setAttribute('aria-label', paused ? 'Play the animation' : 'Pause the animation');
      pause.classList.toggle('is-paused', paused); if (!paused) kick(); else draw(); showFilm();
    });
    const heroPause = document.getElementById('pause');      // the hero's pause button pauses the stories too
    if (heroPause) heroPause.addEventListener('click', () => { const p = heroPause.getAttribute('aria-pressed') === 'true'; if (p !== paused) pause.click(); });
    if (reduce.addEventListener) reduce.addEventListener('change', e => { if (e.matches && !paused) pause.click(); });
    measure(); draw();
  }

  /* ---------- start ---------- */
  if (!reduce.matches && window.innerHeight >= 480 && 'IntersectionObserver' in window)
    document.querySelectorAll('ol.timeline[data-story]').forEach(build);
}
