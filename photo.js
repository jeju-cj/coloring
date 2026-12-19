// 사진 → 색칠 도안 (선 그림)
// 1) 사진을 줄여 경계를 살린 채 부드럽게  2) 비슷한 색끼리 묶어 칸 나누기
// 3) 너무 작은 칸은 가장 비슷한 이웃 칸에 합치기  4) 칸과 칸의 경계만 따라 선을 그려요.
// 경계선은 두 칸이 함께 쓰는 한 줄이라 끊기지 않고(칸이 항상 닫혀요), 같은 굵기로 매끄럽게 그려요.
'use strict';
const PHOTO = (() => {
  const LV = {
    1: { K: 7, minA: 0.006, merge: 8, mode: 3 },
    2: { K: 11, minA: 0.0035, merge: 7, mode: 2 },
    3: { K: 16, minA: 0.0012, merge: 5, mode: 2 },
  };
  const tick = () => new Promise(r => setTimeout(r, 0));
  function lab(r, g, b) {
    const f = c => { c /= 255; return c > 0.04045 ? Math.pow((c + 0.055) / 1.055, 2.4) : c / 12.92; };
    const R = f(r), G = f(g), B = f(b);
    let X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047, Y = R * 0.2126 + G * 0.7152 + B * 0.0722, Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
    const h = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; X = h(X); Y = h(Y); Z = h(Z);
    return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
  }
  // edge-preserving smoothing (bilateral) on Lab planes
  function bilateral(P, w, h, r, ss, sr) {
    const [L, A, B] = P, oL = new Float32Array(w * h), oA = new Float32Array(w * h), oB = new Float32Array(w * h);
    const sw = []; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) sw.push([dx, dy, Math.exp(-(dx * dx + dy * dy) / (2 * ss * ss))]);
    const rt = new Float32Array(4096); for (let i = 0; i < 4096; i++) rt[i] = Math.exp(-i / 4 / (2 * sr * sr));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, l0 = L[i], a0 = A[i], b0 = B[i]; let s = 0, sl = 0, sa = 0, sb = 0;
      for (const [dx, dy, ws] of sw) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const j = yy * w + xx;
        const dl = L[j] - l0, da = A[j] - a0, db = B[j] - b0, d2 = dl * dl + da * da + db * db, k = ws * rt[Math.min(4095, (d2 * 4) | 0)];
        s += k; sl += k * L[j]; sa += k * A[j]; sb += k * B[j]; }
      oL[i] = sl / s; oA[i] = sa / s; oB[i] = sb / s;
    }
    return [oL, oA, oB];
  }
  function kmeans(P, N, K) {
    const [L, A, B] = P, wl = 0.7, C = new Float32Array(K * 3), samp = [];
    for (let i = 0; i < 6000; i++) samp.push(Math.floor(Math.random() * N));
    const d = (i, k) => { const a = (L[i] - C[k * 3]) * wl, b = A[i] - C[k * 3 + 1], c = B[i] - C[k * 3 + 2]; return a * a + b * b + c * c; };
    let s0 = samp[0]; C[0] = L[s0]; C[1] = A[s0]; C[2] = B[s0];
    for (let k = 1; k < K; k++) { let best = -1, bi = 0; for (const i of samp) { let m = 1e9; for (let j = 0; j < k; j++) m = Math.min(m, d(i, j)); const v = m * Math.random(); if (v > best) { best = v; bi = i; } } C[k * 3] = L[bi]; C[k * 3 + 1] = A[bi]; C[k * 3 + 2] = B[bi]; }
    for (let it = 0; it < 12; it++) { const S = new Float64Array(K * 4); for (const i of samp) { let m = 1e12, mk = 0; for (let k = 0; k < K; k++) { const v = d(i, k); if (v < m) { m = v; mk = k; } } S[mk * 4] += L[i]; S[mk * 4 + 1] += A[i]; S[mk * 4 + 2] += B[i]; S[mk * 4 + 3]++; }
      for (let k = 0; k < K; k++) if (S[k * 4 + 3]) { C[k * 3] = S[k * 4] / S[k * 4 + 3]; C[k * 3 + 1] = S[k * 4 + 1] / S[k * 4 + 3]; C[k * 3 + 2] = S[k * 4 + 2] / S[k * 4 + 3]; } }
    const lab_ = new Uint8Array(N); for (let i = 0; i < N; i++) { let m = 1e12, mk = 0; for (let k = 0; k < K; k++) { const v = d(i, k); if (v < m) { m = v; mk = k; } } lab_[i] = mk; }
    return lab_;
  }
  function modeFilter(lb, w, h, K, R) {
    const out = new Uint8Array(w * h), hist = new Int32Array(K);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { hist.fill(0); for (let dy = -R; dy <= R; dy++) { const yy = y + dy < 0 ? 0 : y + dy >= h ? h - 1 : y + dy; for (let dx = -R; dx <= R; dx++) { const xx = x + dx < 0 ? 0 : x + dx >= w ? w - 1 : x + dx; hist[lb[yy * w + xx]]++; } } let b = lb[y * w + x]; for (let k = 0; k < K; k++) if (hist[k] > hist[b]) b = k; out[y * w + x] = b; }
    return out;
  }
  // connected regions + merge small / similar ones (by colour)
  function regions(lb, P, w, h, minArea, mergeDE) {
    // edge strength (how sharp the colour change is) on the smoothed photo
    const G = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; let g = 0;
      for (let c = 0; c < 3; c++) { const Q = P[c], gx = Q[i + 1] - Q[i - 1], gy = Q[i + w] - Q[i - w]; g += gx * gx + gy * gy * 1; }
      G[i] = Math.sqrt(g); }
    const N = w * h, id = new Int32Array(N).fill(-1), st = new Int32Array(N); let n = 0;
    for (let s = 0; s < N; s++) { if (id[s] >= 0) continue; const k = lb[s]; let sp = 0; st[sp++] = s; id[s] = n;
      while (sp) { const i = st[--sp], x = i % w; if (x > 0 && id[i - 1] < 0 && lb[i - 1] === k) { id[i - 1] = n; st[sp++] = i - 1; } if (x < w - 1 && id[i + 1] < 0 && lb[i + 1] === k) { id[i + 1] = n; st[sp++] = i + 1; } if (i >= w && id[i - w] < 0 && lb[i - w] === k) { id[i - w] = n; st[sp++] = i - w; } if (i < N - w && id[i + w] < 0 && lb[i + w] === k) { id[i + w] = n; st[sp++] = i + w; } }
      n++; }
    const area = new Float64Array(n), sL = new Float64Array(n), sA = new Float64Array(n), sB = new Float64Array(n);
    for (let i = 0; i < N; i++) { const r = id[i]; area[r]++; sL[r] += P[0][i]; sA[r] += P[1][i]; sB[r] += P[2][i]; }
    const adj = Array.from({ length: n }, () => new Map());   // neighbour -> [shared border length, summed edge strength]
    const add = (m, k, c, g) => { const v = m.get(k); if (v) { v[0] += c; v[1] += g; } else m.set(k, [c, g]); };
    const link = (a, b, g) => { if (a === b) return; add(adj[a], b, 1, g); add(adj[b], a, 1, g); };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (x < w - 1) link(id[i], id[i + 1], (G[i] + G[i + 1]) / 2); if (y < h - 1) link(id[i], id[i + w], (G[i] + G[i + w]) / 2); }
    const eg = v => v[1] / v[0];
    const par = new Int32Array(n); for (let i = 0; i < n; i++) par[i] = i;
    const find = a => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
    const de = (a, b) => { const l = sL[a] / area[a] - sL[b] / area[b], aa = sA[a] / area[a] - sA[b] / area[b], bb = sB[a] / area[a] - sB[b] / area[b]; return Math.sqrt(l * l * 0.6 + aa * aa + bb * bb); };
    const join = (a, b) => { // merge a into b
      par[a] = b; area[b] += area[a]; sL[b] += sL[a]; sA[b] += sA[a]; sB[b] += sB[a];
      for (const [c, v] of adj[a]) { const cr = find(c); if (cr === b) continue; add(adj[b], cr, v[0], v[1]); adj[cr].delete(a); add(adj[cr], b, v[0], v[1]); }
      adj[b].delete(a); adj[a] = new Map(); };
    const alive = () => { const r = []; for (let i = 0; i < n; i++) if (find(i) === i) r.push(i); return r; };
    // pass 1: merge neighbours that look almost the same
    let changed = true;
    while (changed) { changed = false; for (const a of alive()) { if (find(a) !== a) continue; let best = -1, bd = mergeDE; for (const [c, e] of adj[a]) { const cr = find(c); if (cr === a || eg(e) > mergeDE * 1.6) continue; const v = de(a, cr); if (v < bd) { bd = v; best = cr; } } if (best >= 0) { if (area[a] < area[best]) join(a, best); else join(best, a); changed = true; } } }
    // pass 2: small regions go into the most similar neighbour (smallest first)
    const minA = Math.max(12, N * minArea);
    for (let round = 0; round < 6; round++) { let any = false; const list = alive().filter(r => area[r] < minA).sort((a, b) => area[a] - area[b]);
      for (const a of list) { if (find(a) !== a || area[a] >= minA) continue; let best = -1, bs = 1e9; for (const [c, v] of adj[a]) { const cr = find(c); if (cr === a) continue; const sc = de(a, cr) + eg(v) * 0.6 - Math.min(15, v[0] * 0.1); if (sc < bs) { bs = sc; best = cr; } } if (best >= 0) { join(a, best); any = true; } }
      if (!any) break; }
    const out = new Int32Array(N); for (let i = 0; i < N; i++) out[i] = find(id[i]);
    return out;
  }
  // boundary graph on pixel corners -> chains shared by two regions
  function chains(R, w, h) {
    const W1 = w + 1, H1 = h + 1, hasH = new Uint8Array(W1 * H1), hasV = new Uint8Array(W1 * H1);
    for (let y = 1; y < h; y++) for (let x = 0; x < w; x++) if (R[(y - 1) * w + x] !== R[y * w + x]) hasH[y * W1 + x] = 1;
    for (let y = 0; y < h; y++) for (let x = 1; x < w; x++) if (R[y * w + x - 1] !== R[y * w + x]) hasV[y * W1 + x] = 1;
    const nb = (c) => { const x = c % W1, y = (c / W1) | 0, o = []; if (hasH[c]) o.push([c + 1, 'h', c]); if (x > 0 && hasH[c - 1]) o.push([c - 1, 'h', c - 1]); if (hasV[c]) o.push([c + W1, 'v', c]); if (y > 0 && hasV[c - W1]) o.push([c - W1, 'v', c - W1]); return o; };
    const vH = new Uint8Array(W1 * H1), vV = new Uint8Array(W1 * H1), out = [];
    const used = (t, k) => t === 'h' ? vH[k] : vV[k], mark = (t, k) => { if (t === 'h') vH[k] = 1; else vV[k] = 1; };
    const walk = (start, first) => { const pts = [start]; let cur = first[0]; mark(first[1], first[2]); pts.push(cur);
      while (true) { const ns = nb(cur); if (ns.length !== 2) break; const nx = ns.find(e => !used(e[1], e[2])); if (!nx) break; mark(nx[1], nx[2]); cur = nx[0]; pts.push(cur); if (cur === start) break; }
      return pts.map(c => [c % W1, (c / W1) | 0]); };
    for (let c = 0; c < W1 * H1; c++) { if (!hasH[c] && !hasV[c] && !(c % W1 > 0 && hasH[c - 1]) && !(c >= W1 && hasV[c - W1])) continue; const ns = nb(c); if (ns.length === 2) continue; for (const e of ns) if (!used(e[1], e[2])) out.push(walk(c, e)); }
    for (let c = 0; c < W1 * H1; c++) { const ns = nb(c); if (ns.length !== 2) continue; for (const e of ns) if (!used(e[1], e[2])) out.push(walk(c, e)); }
    return out;
  }
  function simplify(pts, eps) { // Douglas-Peucker, keeps ends
    if (pts.length < 3) return pts; const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const st = [[0, pts.length - 1]];
    while (st.length) { const [a, b] = st.pop(); const [x1, y1] = pts[a], [x2, y2] = pts[b], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1; let m = -1, mi = -1;
      for (let i = a + 1; i < b; i++) { const d = L > 1e-6 ? Math.abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / L : Math.hypot(pts[i][0] - x1, pts[i][1] - y1); if (d > m) { m = d; mi = i; } }
      if (m > eps) { keep[mi] = 1; st.push([a, mi], [mi, b]); } }
    return pts.filter((_, i) => keep[i]);
  }
  function chaikin(pts, it, closed) {
    for (let k = 0; k < it; k++) { if (pts.length < 3) return pts; const o = closed ? [] : [pts[0]]; const n = pts.length;
      for (let i = 0; i < (closed ? n : n - 1); i++) { const a = pts[i], b = pts[(i + 1) % n]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); }
      if (!closed) o.push(pts[n - 1]); pts = o; }
    return pts;
  }
  async function convert(img, level, outLong = 1600, onStep = () => {}) {
    const C = LV[level] || LV[2];
    const iw = img.width, ih = img.height, sc = 560 / Math.max(iw, ih), w = Math.max(8, Math.round(iw * sc)), h = Math.max(8, Math.round(ih * sc));
    const c = E.mk(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data, N = w * h, P = [new Float32Array(N), new Float32Array(N), new Float32Array(N)];
    for (let i = 0; i < N; i++) { const v = lab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); P[0][i] = v[0]; P[1][i] = v[1]; P[2][i] = v[2]; }
    onStep(1); await tick();
    let Q = bilateral(P, w, h, 3, 3, 10); Q = bilateral(Q, w, h, 3, 3, 10); Q = bilateral(Q, w, h, 2, 2, 8);
    onStep(2); await tick();
    let lb = kmeans(Q, N, C.K); for (let p = 0; p < 2; p++) lb = modeFilter(lb, w, h, C.K, C.mode);
    const R = regions(lb, Q, w, h, C.minA, C.merge);
    onStep(3); await tick();
    const os = outLong / Math.max(w, h), OW = Math.round(w * os), OH = Math.round(h * os);
    const out = E.mk(OW, OH), o = out.getContext('2d'); o.fillStyle = '#fff'; o.fillRect(0, 0, OW, OH);
    o.strokeStyle = '#2a2a2a'; o.lineWidth = Math.max(3, outLong / 230); o.lineCap = 'round'; o.lineJoin = 'round';
    for (const ch of chains(R, w, h)) {
      const closed = ch.length > 3 && ch[0][0] === ch[ch.length - 1][0] && ch[0][1] === ch[ch.length - 1][1];
      let p = simplify(ch, 0.9); if (closed && p.length > 3) p = p.slice(0, -1);
      p = chaikin(p, 3, closed);
      o.beginPath(); o.moveTo(p[0][0] * os, p[0][1] * os); for (let i = 1; i < p.length; i++) o.lineTo(p[i][0] * os, p[i][1] * os); if (closed) o.closePath(); o.stroke();
    }
    o.lineWidth = Math.max(3, outLong / 230) * 1.4; o.strokeRect(o.lineWidth / 2, o.lineWidth / 2, OW - o.lineWidth, OH - o.lineWidth);
    onStep(4);
    return out;
  }
  // 사진 파일 열기: 회전 정보 반영, 큰 사진은 줄여서
  async function open(file) {
    if (window.createImageBitmap) { try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) {} }
    return await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  }
  return { convert, open };
})();
