// 사진 → 색칠 도안 (선 그림) 바꾸기
'use strict';
const PHOTO = (() => {
  const LV = { 1: { K: 5, Lw: 0.3, minA: 0.012, edge: 0 }, 2: { K: 7, Lw: 0.2, minA: 0.004, edge: 0.22 }, 3: { K: 10, Lw: 0.12, minA: 0.0012, edge: 0.14 } };
  function toLab(r, g, b) {
    const f = c => { c /= 255; return c > 0.04045 ? Math.pow((c + 0.055) / 1.055, 2.4) : c / 12.92; };
    const R = f(r), G = f(g), B = f(b);
    let X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047, Y = R * 0.2126 + G * 0.7152 + B * 0.0722, Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
    const h = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; X = h(X); Y = h(Y); Z = h(Z);
    return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
  }
  // img: ImageBitmap or HTMLImageElement. returns line canvas (white bg, dark lines), long side outLong
  async function convert(img, level, outLong = 1600, onStep = () => {}) {
    const L = LV[level] || LV[2];
    const iw = img.width, ih = img.height, sc = 460 / Math.max(iw, ih), w = Math.round(iw * sc), h = Math.round(ih * sc);
    const c = E.mk(w, h), x = c.getContext('2d', { willReadFrequently: true });
    x.filter = 'blur(2.2px)'; x.drawImage(img, 0, 0, w, h); x.filter = 'none';
    const d = x.getImageData(0, 0, w, h).data, N = w * h, F = new Float32Array(N * 3), gray = new Float32Array(N);
    for (let i = 0; i < N; i++) { const [l, a, b] = toLab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); F[i * 3] = l * L.Lw; F[i * 3 + 1] = a; F[i * 3 + 2] = b; gray[i] = l; }
    onStep(1); await new Promise(r => setTimeout(r, 0));
    // k-means (k-means++ init on a sample)
    const K = L.K, C = new Float32Array(K * 3), samp = []; for (let i = 0; i < 4000; i++) samp.push(Math.floor(Math.random() * N));
    let s0 = samp[0]; C[0] = F[s0 * 3]; C[1] = F[s0 * 3 + 1]; C[2] = F[s0 * 3 + 2];
    const dist = (i, k) => { const a = F[i * 3] - C[k * 3], b = F[i * 3 + 1] - C[k * 3 + 1], e = F[i * 3 + 2] - C[k * 3 + 2]; return a * a + b * b + e * e; };
    for (let k = 1; k < K; k++) { let best = -1, bi = 0; for (const i of samp) { let m = 1e9; for (let j = 0; j < k; j++) m = Math.min(m, dist(i, j)); const v = m * Math.random(); if (v > best) { best = v; bi = i; } } C[k * 3] = F[bi * 3]; C[k * 3 + 1] = F[bi * 3 + 1]; C[k * 3 + 2] = F[bi * 3 + 2]; }
    const lab = new Uint8Array(N);
    for (let it = 0; it < 10; it++) {
      const S = new Float64Array(K * 4);
      for (let i = 0; i < N; i++) { let m = 1e12, mk = 0; for (let k = 0; k < K; k++) { const v = dist(i, k); if (v < m) { m = v; mk = k; } } lab[i] = mk; S[mk * 4] += F[i * 3]; S[mk * 4 + 1] += F[i * 3 + 1]; S[mk * 4 + 2] += F[i * 3 + 2]; S[mk * 4 + 3]++; }
      for (let k = 0; k < K; k++) if (S[k * 4 + 3]) { C[k * 3] = S[k * 4] / S[k * 4 + 3]; C[k * 3 + 1] = S[k * 4 + 1] / S[k * 4 + 3]; C[k * 3 + 2] = S[k * 4 + 2] / S[k * 4 + 3]; }
    }
    onStep(2); await new Promise(r => setTimeout(r, 0));
    // mode filter
    let cur = lab; for (let pass = 0; pass < 2; pass++) { const nx = new Uint8Array(N), hist = new Int32Array(K); const R = 3;
      for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) { hist.fill(0); for (let dy = -R; dy <= R; dy++) { const yy = Math.min(h - 1, Math.max(0, y + dy)); for (let dx = -R; dx <= R; dx++) { const x2 = Math.min(w - 1, Math.max(0, xx + dx)); hist[cur[yy * w + x2]]++; } } let b = 0; for (let k = 1; k < K; k++) if (hist[k] > hist[b]) b = k; nx[y * w + xx] = b; }
      cur = nx; }
    // merge small pieces
    const minA = Math.max(20, Math.round(N * L.minA));
    for (let round = 0; round < 3; round++) {
      const cc = new Int32Array(N).fill(-1), st = new Int32Array(N); let changed = 0;
      for (let s = 0; s < N; s++) { if (cc[s] >= 0) continue; const k = cur[s]; let sp = 0, members = []; st[sp++] = s; cc[s] = s;
        const nb = new Int32Array(K);
        while (sp) { const i = st[--sp]; members.push(i); const x0 = i % w, y0 = (i / w) | 0;
          for (const j of [x0 > 0 ? i - 1 : -1, x0 < w - 1 ? i + 1 : -1, y0 > 0 ? i - w : -1, y0 < h - 1 ? i + w : -1]) { if (j < 0) continue; if (cur[j] === k) { if (cc[j] < 0) { cc[j] = s; st[sp++] = j; } } else nb[cur[j]]++; } }
        if (members.length < minA) { let b = -1, bv = 0; for (let q = 0; q < K; q++) if (nb[q] > bv) { bv = nb[q]; b = q; } if (b >= 0) { for (const i of members) cur[i] = b; changed++; } }
      }
      if (!changed) break;
    }
    onStep(3); await new Promise(r => setTimeout(r, 0));
    // boundaries + strong edges
    const e = new Uint8Array(N);
    for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) { const i = y * w + xx; if ((xx < w - 1 && cur[i] !== cur[i + 1]) || (y < h - 1 && cur[i] !== cur[i + w])) e[i] = 1; }
    if (L.edge) {
      const sob = new Float32Array(N); let mx = 0;
      for (let y = 1; y < h - 1; y++) for (let xx = 1; xx < w - 1; xx++) { const i = y * w + xx; const gx = gray[i - w + 1] + 2 * gray[i + 1] + gray[i + w + 1] - gray[i - w - 1] - 2 * gray[i - 1] - gray[i + w - 1]; const gy = gray[i + w - 1] + 2 * gray[i + w] + gray[i + w + 1] - gray[i - w - 1] - 2 * gray[i - w] - gray[i - w + 1]; sob[i] = Math.hypot(gx, gy); if (sob[i] > mx) mx = sob[i]; }
      const thr = mx * L.edge, ed = new Uint8Array(N); for (let i = 0; i < N; i++) ed[i] = sob[i] > thr ? 1 : 0;
      // thin a little (keep local maxima-ish) & drop short bits
      const seen = new Uint8Array(N), st = new Int32Array(N), minLen = Math.round(Math.max(w, h) * 0.05);
      for (let s = 0; s < N; s++) { if (!ed[s] || seen[s]) continue; let sp = 0; const mem = []; st[sp++] = s; seen[s] = 1; let x0 = w, x1 = 0, y0 = h, y1 = 0;
        while (sp) { const i = st[--sp]; mem.push(i); const xa = i % w, ya = (i / w) | 0; if (xa < x0) x0 = xa; if (xa > x1) x1 = xa; if (ya < y0) y0 = ya; if (ya > y1) y1 = ya;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xb = xa + dx, yb = ya + dy; if (xb < 0 || yb < 0 || xb >= w || yb >= h) continue; const j = yb * w + xb; if (ed[j] && !seen[j]) { seen[j] = 1; st[sp++] = j; } } }
        if (Math.max(x1 - x0, y1 - y0) >= minLen) for (const i of mem) e[i] = 1; }
    }
    // output at full size
    const os = outLong / Math.max(w, h), OW = Math.round(w * os), OH = Math.round(h * os);
    const m = E.mk(w, h), mx2 = m.getContext('2d'), im = mx2.createImageData(w, h);
    for (let i = 0; i < N; i++) if (e[i]) im.data[i * 4 + 3] = 255;
    mx2.putImageData(im, 0, 0);
    const big = E.mk(OW, OH), bx = big.getContext('2d', { willReadFrequently: true }); bx.imageSmoothingEnabled = true; bx.drawImage(m, 0, 0, OW, OH);
    const bd = bx.getImageData(0, 0, OW, OH), out = E.mk(OW, OH), ox = out.getContext('2d'), od = ox.createImageData(OW, OH);
    for (let i = 0; i < OW * OH; i++) { const a = bd.data[i * 4 + 3]; const v = a > 70 ? 42 : 255; od.data[i * 4] = od.data[i * 4 + 1] = od.data[i * 4 + 2] = v; od.data[i * 4 + 3] = 255; }
    ox.putImageData(od, 0, 0);
    ox.strokeStyle = '#2a2a2a'; ox.lineWidth = 6; ox.strokeRect(3, 3, OW - 6, OH - 6);
    onStep(4);
    return out;
  }
  return { convert };
})();
