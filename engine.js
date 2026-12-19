// 붓 엔진: 필기도구별 질감, 탭 채우기, 칸 나누기
'use strict';
const E = (() => {
  let _s = 12345;
  const rnd = () => { _s = (_s * 1664525 + 1013904223) >>> 0; return _s / 4294967296; };
  const seed = n => { _s = n >>> 0; };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };
  const cl = v => Math.max(0, Math.min(1, v));

  function noiseCanvas(w, h, cell, oct, fn, sx = 1) {
    const c = mk(w, h), x = c.getContext('2d'), im = x.createImageData(w, h), d = im.data, vals = new Float32Array(w * h);
    let amp = 1, tot = 0;
    for (let o = 0; o < oct; o++) {
      const cs = Math.max(1, cell / (1 << o)), csx = cs * sx, gw = Math.ceil(w / csx) + 2, gh = Math.ceil(h / cs) + 2, g = new Float32Array(gw * gh);
      for (let i = 0; i < g.length; i++) g[i] = rnd();
      for (let y = 0; y < h; y++) {
        const gy = y / cs, y0 = Math.floor(gy), fy = gy - y0, sy = fy * fy * (3 - 2 * fy);
        for (let xx = 0; xx < w; xx++) {
          const gx = xx / csx, x0 = Math.floor(gx), fx = gx - x0, s2 = fx * fx * (3 - 2 * fx);
          const a = g[y0 * gw + x0], b = g[y0 * gw + x0 + 1], c2 = g[(y0 + 1) * gw + x0], e = g[(y0 + 1) * gw + x0 + 1];
          vals[y * w + xx] += amp * ((a * (1 - s2) + b * s2) * (1 - sy) + (c2 * (1 - s2) + e * s2) * sy);
        }
      }
      tot += amp; amp *= 0.55;
    }
    for (let i = 0; i < w * h; i++) { d[i * 4 + 3] = cl(fn(vals[i] / tot)) * 255; }
    x.putImageData(im, 0, 0); return c;
  }
  let G = null;
  function grains() {
    if (G) return G; seed(99);
    G = {
      pencil: noiseCanvas(256, 256, 2, 3, v => (v - 0.36) * 4.0),
      cpencil: noiseCanvas(256, 256, 2, 3, v => (v - 0.30) * 2.4),
      crayon: noiseCanvas(256, 256, 6, 4, v => v > 0.34 ? 1 : Math.pow(v / 0.34, 4)),
      water: noiseCanvas(256, 256, 48, 5, v => 0.5 + 0.7 * v),
      paper: noiseCanvas(256, 256, 3, 3, v => 0.05 * v),
    };
    return G;
  }
  const hexRGB = h => { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); };
  function shade(h, f) { const m = v => Math.round(cl(f > 0 ? v / 255 + (1 - v / 255) * f : v / 255 * (1 + f)) * 255); const [r, g, b] = hexRGB(h); return `rgb(${m(r)},${m(g)},${m(b)})`; }

  const TOOLS = {
    pencil: { name: '연필', size: 3, op: 0.9, blend: 'multiply', grain: 'pencil' },
    cpencil: { name: '색연필', size: 10, op: 0.95, blend: 'multiply', grain: 'cpencil' },
    crayon: { name: '크레파스', size: 22, op: 1, blend: 'source-over', grain: 'crayon' },
    marker: { name: '마커', size: 18, op: 0.75, blend: 'multiply' },
    water: { name: '수채화', size: 28, op: 0.72, blend: 'multiply', grain: 'water' },
    paint: { name: '물감 붓', size: 22, op: 1, blend: 'source-over' },
    eraser: { name: '지우개', size: 26, op: 1, blend: 'destination-out' },
  };

  function patIn(ctx, img, bx, by) { const p = ctx.createPattern(img, 'repeat'); if (p.setTransform) p.setTransform(new DOMMatrix([1, 0, 0, 1, -bx, -by])); return p; }
  function applyGrain(c, tool, bx, by) {
    const t = TOOLS[tool]; if (!t.grain) return;
    const x = c.getContext('2d'); x.save(); x.globalCompositeOperation = 'destination-in'; x.fillStyle = patIn(x, grains()[t.grain], bx, by); x.fillRect(0, 0, c.width, c.height); x.restore();
  }
  // stroke state keeps per-stroke randomness (bristle colours etc.)
  function newState(tool, color, s) {
    const st = { tool, color, s, bundles: [] };
    if (tool === 'cpencil') { const nb = 4; for (let k = 0; k < nb; k++) st.bundles.push({ o: (k - (nb - 1) / 2) * s / nb, a: 0.55 + 0.3 * rnd(), w: s / 3 }); }
    if (tool === 'paint') { const nb = Math.max(4, Math.round(s / 1.6)); for (let b = 0; b < nb; b++) st.bundles.push({ o: (b / (nb - 1) - 0.5) * s, c: shade(color, (rnd() - 0.5) * 0.28), w: 2.4 + rnd() * 1.2, a: 0.85 + 0.15 * rnd() }); for (let k = 0; k < 3; k++) st.bundles.push({ o: (rnd() - 0.5) * s * 0.7, c: '#ffffff', w: 1.2, a: 0.22 }); }
    return st;
  }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  function nrm(a, b) { let dx = b[0] - a[0], dy = b[1] - a[1]; const L = Math.hypot(dx, dy) || 1; return [-dy / L, dx / L]; }
  // draw one piece of a stroke: from m0 via p1 to m2 (quadratic), points already in ctx coords
  function piece(x, st, m0, p1, m2) {
    const { tool, color, s } = st; const n = nrm(m0, m2);
    const q = (o, j = 0) => { x.beginPath(); x.moveTo(m0[0] + n[0] * o + j, m0[1] + n[1] * o); x.quadraticCurveTo(p1[0] + n[0] * o, p1[1] + n[1] * o, m2[0] + n[0] * o, m2[1] + n[1] * o); x.stroke(); };
    x.lineCap = 'round'; x.lineJoin = 'round';
    if (tool === 'pencil') { x.strokeStyle = color; x.lineWidth = s; x.globalAlpha = 1; q(-0.5); q(0.5); }
    else if (tool === 'cpencil') { x.strokeStyle = color; for (const b of st.bundles) { x.globalAlpha = b.a; x.lineWidth = b.w; q(b.o + (rnd() - 0.5) * 0.6); } x.globalAlpha = 1; }
    else if (tool === 'marker' || tool === 'eraser') { x.strokeStyle = color; x.lineWidth = s; q(0); }
    else if (tool === 'water') { x.strokeStyle = color; x.filter = 'blur(' + Math.max(1.5, s * 0.08).toFixed(1) + 'px)'; x.lineWidth = s; q(0); x.filter = 'none'; }
    else if (tool === 'paint') { for (const b of st.bundles) { x.strokeStyle = b.c; x.globalAlpha = b.a * (rnd() < 0.04 ? 0.3 : 1); x.lineWidth = b.w; q(b.o); } x.globalAlpha = 1; }
    else if (tool === 'crayon' && st.fill) { x.strokeStyle = color; x.lineWidth = s; q(0); }
    else if (tool === 'crayon') {
      x.fillStyle = color; const L = Math.hypot(m2[0] - m0[0], m2[1] - m0[1]); const n2 = Math.max(1, Math.ceil(L / 2.5));
      for (let i = 0; i <= n2; i++) { const t = i / n2, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t; const px = a * m0[0] + b * p1[0] + c * m2[0], py = a * m0[1] + b * p1[1] + c * m2[1];
        x.beginPath(); const rot = rnd() * 6.28; for (let k = 0; k < 7; k++) { const ang = rot + k * 6.283 / 7, r = s / 2 * (0.78 + 0.22 * rnd()); x.lineTo(px + r * Math.cos(ang), py + r * Math.sin(ang) * 0.85); } x.fill();
        if (rnd() < 0.25) { x.save(); x.globalAlpha = 0.35; x.fillStyle = shade(color, -0.18); x.beginPath(); x.arc(px + (rnd() - 0.5) * s, py + (rnd() - 0.5) * s, 1 + rnd() * 2, 0, 6.28); x.fill(); x.restore(); } }
    }
  }
  // draw segment i of point list (i>=1): uses p[i-2..i]
  function segment(x, st, p, i, last) {
    if (p.length === 1) { const a = p[0]; piece(x, st, a, a, [a[0] + 0.1, a[1]]); return; }
    const a = p[Math.max(0, i - 2)], b = p[i - 1], c = p[i];
    const m0 = i === 1 ? b : mid(a, b), m2 = mid(b, c);
    piece(x, st, m0, b, m2);
    if (last) piece(x, st, m2, c, c);
  }
  function drawPolyline(x, st, pts) { for (let i = 1; i < pts.length; i++) segment(x, st, pts, i, i === pts.length - 1); if (pts.length === 1) segment(x, st, pts, 0, true); }
  function resample(pts, step) { const out = [pts[0]]; let prev = pts[0], acc = 0; for (let i = 1; i < pts.length; i++) { let [x0, y0] = prev; const [x1, y1] = pts[i]; let d = Math.hypot(x1 - x0, y1 - y0); while (acc + d >= step) { const t = (step - acc) / d; x0 += (x1 - x0) * t; y0 += (y1 - y0) * t; out.push([x0, y0]); d = Math.hypot(x1 - x0, y1 - y0); acc = 0; } acc += d; prev = pts[i]; } if (out.length < 2) out.push(pts[pts.length - 1]); return out; }

  function hatch(tool, w, h, s) {
    const out = [], M = s * 1.5;
    if (tool === 'cpencil' || tool === 'pencil') {
      const sp = tool === 'pencil' ? s * 2.4 : s * 0.55, L = w + h; let dir = 1;
      for (let t = -M; t <= L + M; t += sp) { const j = (rnd() - 0.5) * 6; const a = [t + j, -M], b = [t - h - 2 * M - j, h + M]; out.push(dir > 0 ? [a, b] : [b, a]); dir *= -1; }
      if (tool === 'pencil') return [out.flat()];
      return out;
    }
    const sp = s * (tool === 'crayon' ? 0.55 : tool === 'water' ? 0.5 : 0.78); const zig = []; let dir = 1;
    for (let y = -M; y <= h + M; y += sp) { const a = [-M, y + (rnd() - 0.5) * 2], b = [w + M, y + (rnd() - 0.5) * 2]; if (tool === 'paint') out.push(dir > 0 ? [a, b] : [b, a]); else if (dir > 0) zig.push(a, b); else zig.push(b, a); dir *= -1; }
    if (tool !== 'paint') out.push(zig);
    return out;
  }
  function waterRim(c, color) { // darken edges of a wash
    const w = c.width, h = c.height, r = mk(w, h), x = r.getContext('2d');
    x.drawImage(c, 0, 0); x.globalCompositeOperation = 'destination-out'; x.filter = 'blur(5px)'; x.drawImage(c, 0, 0); x.drawImage(c, 0, 0); x.filter = 'none';
    x.globalCompositeOperation = 'source-in'; x.fillStyle = shade(color, -0.3); x.fillRect(0, 0, w, h);
    const cx = c.getContext('2d'); cx.save(); cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = 0.8; cx.drawImage(r, 0, 0); cx.restore();
  }
  // make a textured fill canvas of size w,h for page offset bx,by, masked by mask canvas (same size)
  function fillTexture(tool, color, mask, bx, by, s) {
    const w = mask.width, h = mask.height, c = mk(w, h), x = c.getContext('2d');
    if (tool === 'eraser') { x.drawImage(mask, 0, 0); return c; }
    if (tool === 'water') {
      x.fillStyle = color; x.globalAlpha = 0.6; x.fillRect(0, 0, w, h); x.globalAlpha = 1;
      x.globalCompositeOperation = 'destination-in'; x.fillStyle = patIn(x, grains().water, bx, by); x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over';
      x.filter = 'blur(10px)'; for (let i = 0; i < 5; i++) { x.globalAlpha = 0.2; x.fillStyle = shade(color, -0.15); x.beginPath(); x.arc(rnd() * w, rnd() * h, 20 + rnd() * Math.min(60, w / 2), 0, 6.28); x.fill(); }
      x.filter = 'none'; x.globalAlpha = 1;
      x.globalCompositeOperation = 'destination-in'; x.drawImage(mask, 0, 0); x.globalCompositeOperation = 'source-over';
      waterRim(c, color); return c;
    }
    const st = newState(tool, color, s); st.fill = true;
    for (const line of hatch(tool, w, h, s)) drawPolyline(x, st, line);
    applyGrain(c, tool, bx, by);
    x.globalCompositeOperation = 'destination-in'; x.drawImage(mask, 0, 0);
    return c;
  }
  // regions: label all non-wall pixels of the line art
  function regions(lineCanvas) {
    const W = lineCanvas.width, H = lineCanvas.height, d = lineCanvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
    const wall = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) wall[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) < 600 ? 1 : 0;
    const lab = new Int32Array(W * H).fill(-1), box = []; const stack = new Int32Array(W * H); let n = 0;
    for (let s0 = 0; s0 < W * H; s0++) {
      if (wall[s0] || lab[s0] >= 0) continue;
      let sp = 0, x0 = W, y0 = H, x1 = 0, y1 = 0; stack[sp++] = s0; lab[s0] = n;
      while (sp) { const i = stack[--sp], x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (x > 0 && !wall[i - 1] && lab[i - 1] < 0) { lab[i - 1] = n; stack[sp++] = i - 1; }
        if (x < W - 1 && !wall[i + 1] && lab[i + 1] < 0) { lab[i + 1] = n; stack[sp++] = i + 1; }
        if (y > 0 && !wall[i - W] && lab[i - W] < 0) { lab[i - W] = n; stack[sp++] = i - W; }
        if (y < H - 1 && !wall[i + W] && lab[i + W] < 0) { lab[i + W] = n; stack[sp++] = i + W; } }
      box.push([x0, y0, x1, y1]); n++;
    }
    return { W, H, wall, lab, box };
  }
  // mask canvas for a region (expanded 3px under the lines)
  function regionMask(R, id) {
    const P = 3, [x0, y0, x1, y1] = R.box[id], bx = Math.max(0, x0 - P), by = Math.max(0, y0 - P), ex = Math.min(R.W - 1, x1 + P), ey = Math.min(R.H - 1, y1 + P), w = ex - bx + 1, h = ey - by + 1;
    const on = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (R.lab[(by + y) * R.W + bx + x] === id) on[y * w + x] = 1;
    const tmp = on.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (on[y * w + x]) continue; if (!R.wall[(by + y) * R.W + bx + x]) continue; for (let k = -P; k <= P; k++) { const xx = x + k; if (xx >= 0 && xx < w && on[y * w + xx]) { tmp[y * w + x] = 2; break; } } }
    const out = tmp.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (tmp[y * w + x]) continue; if (!R.wall[(by + y) * R.W + bx + x]) continue; for (let k = -P; k <= P; k++) { const yy = y + k; if (yy >= 0 && yy < h && tmp[yy * w + x]) { out[y * w + x] = 2; break; } } }
    const c = mk(w, h), x = c.getContext('2d'), im = x.createImageData(w, h);
    for (let i = 0; i < w * h; i++) if (out[i]) im.data[i * 4 + 3] = 255;
    x.putImageData(im, 0, 0); return { c, bx, by, w, h };
  }
  return { rnd, seed, mk, grains, shade, TOOLS, applyGrain, newState, segment, drawPolyline, waterRim, fillTexture, regions, regionMask, patIn };
})();
