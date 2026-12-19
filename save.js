// 완성본 저장 모드: 그린 그림을 실제 사진(이젤·테이블·액자·엽서·스케치북) 속 종이에 붙여, 그 사진의 빛과 그림자를 다시 입혀요.
// 배경 사진은 scenes/ 폴더에 들어 있고, 저장할 때마다 이 폰 안에서만 합성해요.
'use strict';
const SAVEFX = (() => {
  const BASE = (document.currentScript && document.currentScript.src) ? document.currentScript.src.replace(/[^/]*$/, '') : '';
  const VER = '5';
  const MODES = [
    { id: 'shot', name: '그대로' },
    { id: 'easel', name: '이젤' },
    { id: 'table', name: '테이블' },
    { id: 'frame', name: '액자' },
    { id: 'card', name: '엽서' },
    { id: 'book', name: '스케치북' },
    { id: 'window', name: '제주 창가' },
    { id: 'wwindow', name: '눈 오는 창가', season: '겨울' },
    { id: 'wknit', name: '니트 담요', season: '겨울' },
    { id: 'wtable', name: '겨울 테이블', season: '겨울' },
    { id: 'wtable2', name: '촛불 테이블', season: '겨울' },
    { id: 'wwindow2', name: '창가 캔버스', season: '겨울' },
    { id: 'wknit2', name: '커피와 니트', season: '겨울' },
  ];
  // 사진 크기와 종이 네 모서리(왼위·오른위·오른아래·왼아래), 종이의 가장 밝은 색
  const SC = {
    easel: { w: 1440, h: 1080, q: { p: [[704.13, 214.06], [1160.69, 202.41], [1143.22, 784.4], [673.74, 766.59]] }, ref: [235, 235, 230], m: 0.075, blur: 0.5 },
    table: { w: 1440, h: 1080, q: { p: [[212.37, 150.08], [1214.97, 146.7], [1220.88, 892.53], [210.85, 895.4]] }, ref: [240, 236, 224], m: 0.07, blur: 0.9 },
    frame: { w: 1440, h: 1080, q: { p: [[528.39, 278.97], [899.62, 278.97], [899.62, 805.25], [528.39, 805.25]] }, ref: [236, 235, 230], m: 0.015, blur: 0.5 },
    card: { w: 1440, h: 1080, q: { p: [[418.41, 151.01], [988.0, 116.74], [1043.37, 950.43], [473.87, 982.34]] }, ref: [234, 234, 229], m: 0.07, blur: 0.5 },
    book: { w: 1440, h: 1080, q: { L: [[56.38, 123.24], [644.88, 118.51], [638.97, 961.07], [58.75, 960.23]], p: [[699.91, 119.69], [1295.16, 119.02], [1295.66, 958.2], [708.52, 960.23]] }, ref: [235, 235, 234], m: 0.075, blur: 0.9 },
    window: { w: 1440, h: 1080, q: { p: [[503.49, 228.24], [990.53, 212.45], [949.34, 925.36], [446.18, 879.95]] }, ref: [235, 231, 225], m: 0.065, blur: 0.5 },
    wtable: { w: 1440, h: 1080, q: { p: [[28.36, 325.9], [575.32, 167.21], [981.83, 781.45], [316.53, 1031.47]] }, ref: [243, 243, 243], m: 0.07, blur: 0.5 },
    wwindow: { w: 1440, h: 1080, q: { p: [[100.28, 168.9], [556.42, 173.54], [630.19, 865.94], [173.63, 930.94]] }, ref: [218, 218, 215], m: 0.065, blur: 0.5 },
    wknit: { w: 1440, h: 1080, q: { p: [[541.31, 221.66], [1115.96, 100.78], [1231.43, 909.58], [631.2, 996.6]] }, ref: [236, 236, 238], m: 0.07, blur: 0.5 },
    wtable2: { w: 1440, h: 1080, q: { p: [[236.0, 113.36], [837.83, 112.09], [840.87, 965.54], [234.99, 967.4]] }, ref: [239, 240, 236], m: 0.07, blur: 0.5 },
    wwindow2: { w: 1440, h: 1080, q: { p: [[483.49, 117.66], [981.92, 159.28], [1050.96, 917.01], [549.33, 1005.05]] }, ref: [239, 236, 231], m: 0.065, blur: 0.5 },
    wknit2: { w: 1440, h: 1080, q: { p: [[636.35, 132.1], [1224.17, 130.07], [1224.93, 956.93], [634.75, 958.2]] }, ref: [240, 240, 240], m: 0.07, blur: 0.5 },
  };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const imgs = {};
  const load = src => imgs[src] || (imgs[src] = new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => { delete imgs[src]; rej(new Error('load ' + src)); }; i.src = BASE + src + '?v=' + VER; }));
  const thumb = id => BASE + 'scenes/' + id + '.jpg?v=' + VER;

  // ---------- 원근 그리기 (평평한 종이 → 사진 속 사각형) ----------
  function homog(q) { const [x0, y0] = q[0], [x1, y1] = q[1], [x2, y2] = q[2], [x3, y3] = q[3];
    const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    const den = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
    const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, c = x0, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3, f = y0;
    return (u, v) => { const z = g * u + h * v + 1; return [(a * u + b * v + c) / z, (d * u + e * v + f) / z]; }; }
  function tri(ctx, img, s0, s1, s2, d0, d1, d2) {
    const cx = (d0[0] + d1[0] + d2[0]) / 3, cy = (d0[1] + d1[1] + d2[1]) / 3, ex = p => { const dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy) || 1; return [p[0] + dx / l * 0.8, p[1] + dy / l * 0.8]; };
    const D0 = ex(d0), D1 = ex(d1), D2 = ex(d2);
    ctx.save(); ctx.beginPath(); ctx.moveTo(D0[0], D0[1]); ctx.lineTo(D1[0], D1[1]); ctx.lineTo(D2[0], D2[1]); ctx.closePath(); ctx.clip();
    const den = s0[0] * (s1[1] - s2[1]) + s1[0] * (s2[1] - s0[1]) + s2[0] * (s0[1] - s1[1]);
    const a = (d0[0] * (s1[1] - s2[1]) + d1[0] * (s2[1] - s0[1]) + d2[0] * (s0[1] - s1[1])) / den,
      b = (d0[1] * (s1[1] - s2[1]) + d1[1] * (s2[1] - s0[1]) + d2[1] * (s0[1] - s1[1])) / den,
      c = (d0[0] * (s2[0] - s1[0]) + d1[0] * (s0[0] - s2[0]) + d2[0] * (s1[0] - s0[0])) / den,
      d = (d0[1] * (s2[0] - s1[0]) + d1[1] * (s0[0] - s2[0]) + d2[1] * (s1[0] - s0[0])) / den,
      e = (d0[0] * (s1[0] * s2[1] - s2[0] * s1[1]) + d1[0] * (s2[0] * s0[1] - s0[0] * s2[1]) + d2[0] * (s0[0] * s1[1] - s1[0] * s0[1])) / den,
      f = (d0[1] * (s1[0] * s2[1] - s2[0] * s1[1]) + d1[1] * (s2[0] * s0[1] - s0[0] * s2[1]) + d2[1] * (s0[0] * s1[1] - s1[0] * s0[1])) / den;
    ctx.transform(a, b, c, d, e, f); ctx.drawImage(img, 0, 0); ctx.restore();
  }
  function warp(ctx, img, q, n = 12) {
    const H = homog(q), w = img.width, h = img.height, P = [];
    for (let j = 0; j <= n; j++) { P.push([]); for (let i = 0; i <= n; i++) P[j].push(H(i / n, j / n)); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const s = (a, b) => [a / n * w, b / n * h];
      tri(ctx, img, s(i, j), s(i + 1, j), s(i + 1, j + 1), P[j][i], P[j][i + 1], P[j + 1][i + 1]);
      tri(ctx, img, s(i, j), s(i + 1, j + 1), s(i, j + 1), P[j][i], P[j + 1][i + 1], P[j + 1][i]);
    }
  }
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const paperSize = q => [(dist(q[0], q[1]) + dist(q[3], q[2])) / 2, (dist(q[0], q[3]) + dist(q[1], q[2])) / 2];

  // ---------- 평평한 종이 위에 그림 놓기 ----------
  function sheet(q, art, o) { // o: { m, bottom(하단 여백 비율), draw(x, W, H, box) }
    const [pw, ph] = paperSize(q), k = 1.6, W = Math.round(pw * k), H = Math.round(ph * k), c = mk(W, H), x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    if (art) { const m = (o.m || 0) * Math.min(W, H), bottom = (o.bottom || 0) * H, aw = W - 2 * m, ah = H - 2 * m - bottom, s = Math.min(aw / art.width, ah / art.height), dw = art.width * s, dh = art.height * s;
      const bx = (W - dw) / 2, by = m + (ah - dh) / 2; x.drawImage(art, bx, by, dw, dh); o.box = [bx, by, dw, dh]; }
    if (o.draw) o.draw(x, W, H, o.box);
    return c;
  }
  const SERIF = '"Noto Serif KR", serif', BRUSH = '"Nanum Brush Script", cursive';
  function drawSeal(x, seal, cx, cy, size) { if (!seal) return; const k = size / Math.max(seal.width, seal.height); x.save(); x.globalCompositeOperation = 'multiply'; x.drawImage(seal, cx - seal.width * k / 2, cy - seal.height * k / 2, seal.width * k, seal.height * k); x.restore(); }

  // 그림 아래 한 줄: 왼쪽에 문구, 오른쪽에 날짜와 낙관 (켜 둔 것만)
  function caption(x, box, cy, o, k = 1) {
    const bw = box[2], sz = bw * 0.085 * k, right = box[0] + bw;
    x.save(); x.textBaseline = 'middle';
    if (o.title) { x.fillStyle = '#3d3632'; x.textAlign = 'left'; x.font = `600 ${Math.round(bw * 0.042 * k)}px ${SERIF}`; x.fillText(o.title, box[0] + bw * 0.01, cy, bw * 0.5); }
    let rx = right - bw * 0.01;
    if (o.seal) { drawSeal(x, o.seal, rx - sz / 2, cy, sz); rx -= sz + bw * 0.025; }
    if (o.date) { x.fillStyle = '#5f5a55'; x.textAlign = 'right'; x.font = `${Math.round(bw * 0.05 * k)}px ${BRUSH}`; x.fillText(o.date, rx, cy + bw * 0.004); }
    x.restore();
  }
  // ---------- 합성: 그림 × (사진 속 종이 밝기) ----------
  async function photo(id, art, o = {}) {
    const S = SC[id], [bg, mask] = await Promise.all([load('scenes/' + id + '.jpg'), load('scenes/' + id + '_m.png')]);
    const W = S.w, H = S.h, c = mk(W, H), x = c.getContext('2d'); x.drawImage(bg, 0, 0, W, H);
    const layer = mk(W, H), lx = layer.getContext('2d'); lx.filter = `blur(${S.blur || 0.5}px)`;
    const cap = !!(o.title || o.date || o.seal);
    for (const [k, q] of Object.entries(S.q)) {
      let sh;
      if (id === 'card') sh = sheet(q, art, { m: S.m, bottom: cap ? 0.13 : 0.05, draw: cap ? (x2, W2, H2, box) => caption(x2, box, box[1] + box[3] + H2 * 0.065, o, 1.15) : null });
      else if (k === 'L') sh = sheet(q, null, { draw: cap ? (x2, W2, H2) => caption(x2, [W2 * 0.12, 0, W2 * 0.76, 0], H2 * 0.83, o, 1.3) : null });
      else sh = sheet(q, art, { m: S.m, bottom: cap && id !== 'book' ? 0.085 : 0, draw: cap && id !== 'book' ? (x2, W2, H2, box) => caption(x2, box, box[1] + box[3] + H2 * 0.045, o, 1) : null });
      warp(lx, sh, q);
    }
    // 종이 부분만, 사진의 밝기·그림자를 곱해서 얹기
    const mc = mk(W, H), mx = mc.getContext('2d'); mx.drawImage(mask, 0, 0, W, H);
    const all = Object.values(S.q).flat(), x0 = Math.max(0, Math.floor(Math.min(...all.map(p => p[0])) - 3)), y0 = Math.max(0, Math.floor(Math.min(...all.map(p => p[1])) - 3)),
      x1 = Math.min(W, Math.ceil(Math.max(...all.map(p => p[0])) + 3)), y1 = Math.min(H, Math.ceil(Math.max(...all.map(p => p[1])) + 3)), bw = x1 - x0, bh = y1 - y0;
    const B = x.getImageData(x0, y0, bw, bh), Ld = lx.getImageData(x0, y0, bw, bh).data, M = mx.getImageData(x0, y0, bw, bh).data, d = B.data, rf = S.ref.map(v => 1 / v);
    for (let i = 0; i < d.length; i += 4) { const a = M[i] / 255; if (!a) continue;
      for (let ch = 0; ch < 3; ch++) { const b = d[i + ch], v = Ld[i + ch] * b * rf[ch]; d[i + ch] = b + (Math.min(255, v) - b) * a; } }
    x.putImageData(B, x0, y0);
    return c;
  }

  // 그림의 종이 바탕을 실제 종이처럼 하얗게 맞춰요 (사진 속 종이 밝기가 대신 들어가요)
  function whiten(art) {
    const sw = Math.min(400, art.width), sh = Math.round(art.height * sw / art.width), t = mk(sw, sh), tx = t.getContext('2d'); tx.drawImage(art, 0, 0, sw, sh);
    const d = tx.getImageData(0, 0, sw, sh).data, hist = [0, 1, 2].map(() => new Uint32Array(256));
    for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) hist[c][d[i + c]]++;
    const n = sw * sh, wp = hist.map(h => { let acc = 0; for (let v = 255; v >= 0; v--) { acc += h[v]; if (acc > n * 0.12) return Math.max(200, v); } return 255; });
    if (wp.every(v => v >= 253)) return art;
    const c = mk(art.width, art.height), x = c.getContext('2d'); x.drawImage(art, 0, 0); const im = x.getImageData(0, 0, c.width, c.height), D = im.data, k = wp.map(v => 255 / v);
    for (let i = 0; i < D.length; i += 4) { D[i] = Math.min(255, D[i] * k[0]); D[i + 1] = Math.min(255, D[i + 1] * k[1]); D[i + 2] = Math.min(255, D[i + 2] * k[2]); }
    x.putImageData(im, 0, 0); return c;
  }
  let lastArt = null, lastW = null;
  async function render(mode, art, o = {}) {
    if (document.fonts && document.fonts.load) { try { await Promise.all([document.fonts.load(`600 40px ${SERIF}`), document.fonts.load(`40px ${BRUSH}`)]); } catch (e) {} }
    if (mode === 'shot' || !SC[mode]) { // 그대로: 켜 둔 문구·날짜·낙관은 그림 아래 흰 띠에
      const cap = !!(o.title || o.date || o.seal), band = cap ? Math.round(art.height * 0.075) : 0, c = mk(art.width, art.height + band), x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(art, 0, 0);
      if (cap) caption(x, [art.width * 0.04, 0, art.width * 0.92, 0], art.height + band * 0.5, o, 0.9);
      return c;
    }
    if (lastArt !== art) { lastArt = art; lastW = whiten(art); }
    return photo(mode, lastW, o);
  }
  return { MODES, render, thumb };
})();
