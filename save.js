// 완성본 저장 모드: 그린 그림을 실제 사진(이젤·테이블·액자·엽서·스케치북) 속 종이에 붙여, 그 사진의 빛과 그림자를 다시 입혀요.
// 배경 사진은 scenes/ 폴더에 들어 있고, 저장할 때마다 이 폰 안에서만 합성해요.
'use strict';
const SAVEFX = (() => {
  const BASE = (document.currentScript && document.currentScript.src) ? document.currentScript.src.replace(/[^/]*$/, '') : '';
  const VER = '1';
  const MODES = [
    { id: 'shot', name: '그대로' },
    { id: 'easel', name: '이젤' },
    { id: 'table', name: '테이블' },
    { id: 'frame', name: '액자' },
    { id: 'card', name: '엽서' },
    { id: 'book', name: '스케치북' },
  ];
  // 사진 크기와 종이 네 모서리(왼위·오른위·오른아래·왼아래), 종이의 가장 밝은 색
  const SC = {
    easel: { w: 1156, h: 1440, q: { p: [[297.82, 228.87], [850.06, 215.18], [853.23, 769.06], [277.42, 769.69]] }, ref: [236, 236, 236], m: 0.075 },
    table: { w: 1156, h: 1440, q: { p: [[111.93, 204.59], [883.71, 135.63], [970.16, 1170.63], [195.72, 1227.87]] }, ref: [242, 242, 245], m: 0.06 },
    frame: { w: 1156, h: 1440, q: { p: [[367.35, 398.79], [781.16, 393.02], [781.16, 978.34], [377.94, 978.21]] }, ref: [235, 236, 240], m: 0.015 },
    card: { w: 1156, h: 1440, q: { p: [[230.01, 314.49], [831.99, 263.54], [907.42, 1154.6], [305.81, 1202.07]] }, ref: [234, 233, 228], m: 0.07 },
    book: { w: 1440, h: 1156, q: { L: [[158.77, 181.2], [653.83, 176.51], [652.94, 925.48], [160.92, 922.82]], p: [[701.24, 179.43], [1185.21, 177.53], [1193.2, 922.25], [709.48, 926.43]] }, ref: [233, 233, 234], m: 0.075 },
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
    if (art) { const m = (o.m || 0) * W, bottom = (o.bottom || 0) * H, aw = W - 2 * m, ah = H - 2 * m - bottom, s = Math.min(aw / art.width, ah / art.height), dw = art.width * s, dh = art.height * s;
      const bx = (W - dw) / 2, by = m + (ah - dh) / 2; x.drawImage(art, bx, by, dw, dh); o.box = [bx, by, dw, dh]; }
    if (o.draw) o.draw(x, W, H, o.box);
    return c;
  }
  const SERIF = '"Noto Serif KR", serif', BRUSH = '"Nanum Brush Script", cursive';
  function drawSeal(x, seal, cx, cy, size) { if (!seal) return; const k = size / Math.max(seal.width, seal.height); x.save(); x.globalCompositeOperation = 'multiply'; x.drawImage(seal, cx - seal.width * k / 2, cy - seal.height * k / 2, seal.width * k, seal.height * k); x.restore(); }

  // ---------- 합성: 그림 × (사진 속 종이 밝기) ----------
  async function photo(id, art, o = {}) {
    const S = SC[id], [bg, mask] = await Promise.all([load('scenes/' + id + '.jpg'), load('scenes/' + id + '_m.png')]);
    const W = S.w, H = S.h, c = mk(W, H), x = c.getContext('2d'); x.drawImage(bg, 0, 0, W, H);
    const layer = mk(W, H), lx = layer.getContext('2d'); lx.filter = 'blur(0.45px)';
    for (const [k, q] of Object.entries(S.q)) {
      let sh;
      if (id === 'card') sh = sheet(q, art, { m: S.m, bottom: 0.15, draw: (x2, W2, H2, box) => {
        const by = box[1] + box[3] + H2 * 0.03, lx0 = box[0] + W2 * 0.005;
        x2.fillStyle = '#3d3632'; x2.textBaseline = 'top'; x2.font = `600 ${Math.round(H2 * 0.034)}px ${SERIF}`; x2.fillText(o.title || '', lx0, by);
        x2.fillStyle = '#6a6058'; x2.font = `${Math.round(H2 * 0.042)}px ${BRUSH}`; x2.fillText(o.date || '', lx0, by + H2 * 0.05);
        const sz = H2 * 0.085, sx = box[0] + box[2] - sz / 2; drawSeal(x2, o.seal, sx, by + sz * 0.55, sz);
        if (o.author) { x2.fillStyle = '#5a5048'; x2.font = `500 ${Math.round(H2 * 0.024)}px ${SERIF}`; x2.textAlign = 'right'; x2.fillText(o.author, sx - sz * 0.62, by + sz * 0.35); x2.textAlign = 'left'; }
      } });
      else if (k === 'L') sh = sheet(q, null, { draw: (x2, W2, H2) => {
        const r = W2 * 0.12, by = H2 * 0.83;
        x2.fillStyle = '#55555e'; x2.globalAlpha = .9; x2.font = `${Math.round(H2 * 0.05)}px ${BRUSH}`; x2.textAlign = 'right'; x2.textBaseline = 'middle'; x2.fillText(o.date || '', W2 - r - H2 * 0.09, by); x2.globalAlpha = 1;
        drawSeal(x2, o.seal, W2 - r - H2 * 0.03, by, H2 * 0.075);
      } });
      else sh = sheet(q, art, { m: S.m });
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
    if (mode === 'shot' || !SC[mode]) { const c = mk(art.width, art.height); c.getContext('2d').drawImage(art, 0, 0); return c; }
    if (document.fonts && document.fonts.load) { try { await Promise.all([document.fonts.load(`600 40px ${SERIF}`), document.fonts.load(`40px ${BRUSH}`)]); } catch (e) {} }
    if (lastArt !== art) { lastArt = art; lastW = whiten(art); }
    return photo(mode, lastW, o);
  }
  return { MODES, render, thumb };
})();
