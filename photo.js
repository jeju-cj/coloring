// 사진 → 색칠 도안 (선 그림)
// 물체 윤곽선 모델(TEED, MIT 라이선스)로 경계만 고르고, 굵기를 고르게 다듬어요. 계산은 폰 안에서만 해요.
'use strict';
const PHOTO = (() => {
  const tick = () => new Promise(r => setTimeout(r, 0));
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
  const BASE = (document.currentScript && document.currentScript.src) || location.href;
  const VER = (typeof APP_VERSION !== 'undefined' ? APP_VERSION : '1');
  // 사진 → 물체 윤곽선. 사람이 그린 윤곽선으로 학습한 작은 모델(TEED)이 물체 경계를 찾고,
  // 사진을 닫힌 칸들로 나눠서 칸과 칸의 경계를 선으로 그려요. 그래서 선이 끊기지 않아요.
  // prepare()는 모델을 한 번만 돌리고, draw(t)는 자세함(t: 0~1)에 맞춰 선만 다시 그려요(빠름).
  async function prepare(img, onProg = () => {}) {
    const iw = img.width, ih = img.height, sc = 600 / Math.max(iw, ih);
    const w = Math.max(16, Math.round(iw * sc / 8) * 8), h = Math.max(16, Math.round(ih * sc / 8) * 8);
    const c = E.mk(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, w, h);
    const rgba = new Uint8ClampedArray(x.getImageData(0, 0, w, h).data);
    const wk = new Worker(new URL('lineart.js?v=' + VER, BASE)); let seq = 0; const wait = new Map();
    await new Promise((res, rej) => {
      wk.onmessage = ev => { const d = ev.data;
        if (d.type === 'prog') onProg(d.p); else if (d.type === 'model') res();
        else if (d.type === 'lines') { const f = wait.get(d.id); if (f) { wait.delete(d.id); f[0](d.r); } }
        else if (d.type === 'err') { rej(new Error(d.msg)); for (const f of wait.values()) f[1](new Error(d.msg)); wait.clear(); } };
      wk.onerror = e => rej(e);
      wk.postMessage({ cmd: 'model', rgba: rgba.buffer, w, h, weights: new URL('teed.bin?v=' + VER, BASE).href }, [rgba.buffer]);
    });
    return {
      w, h,
      async draw(t, outLong = 1600) {
        const id = ++seq; const r = await new Promise((res, rej) => { wait.set(id, [res, rej]); wk.postMessage({ cmd: 'lines', id, t }); });
        if (id !== seq) return null; // 더 새 요청이 있으면 버려요
        return render(r, outLong);
      },
      close() { wk.terminate(); },
    };
  }
  // ---- 일러스트로 바꾸기: 구글 Gemini 그림 AI (내 설정의 내 API 키로, 사진은 구글로 보내져요) ----
  const MODELS = ['gemini-2.5-flash-image', 'gemini-2.5-flash-image-preview', 'gemini-2.0-flash-preview-image-generation'];
  const LEVEL_TXT = {
    1: 'Very simple: only the main subjects and big background shapes, about 15-30 areas to color, large shapes, no small details.',
    2: 'Moderate detail: main subjects with their key features, simplified background, about 40-90 areas to color.',
    3: 'Detailed: keep more of the scene and features, still clean, about 100-180 areas to color.',
  };
  const PROMPT = lv => `Redraw this photo as a printed coloring book page illustration. Keep the composition, the main subjects and the mood of the photo, but turn it into a friendly hand-drawn illustration, not a tracing. ${LEVEL_TXT[lv] || LEVEL_TXT[2]} Rules: bold black outlines of even thickness on a pure white background; every area is a closed shape that can be colored; simplify busy textures like leaves, grass, rocks or crowds into a few rounded shapes; no shading, no gray, no hatching, no solid black fills, no color, no text, no watermark, no frame. Same aspect ratio as the photo.`;
  async function toJpeg(img, maxSide = 1024) {
    const sc = Math.min(1, maxSide / Math.max(img.width, img.height)), w = Math.round(img.width * sc), h = Math.round(img.height * sc);
    const c = E.mk(w, h), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
    return c.toDataURL('image/jpeg', 0.88).split(',')[1];
  }
  async function askGemini(key, model, b64, lv) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: PROMPT(lv) }, { inline_data: { mime_type: 'image/jpeg', data: b64 } }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } }),
    });
    let j = null; try { j = await res.json(); } catch (e) {}
    if (!res.ok) { const err = new Error((j && j.error && j.error.message) || ('HTTP ' + res.status)); err.status = res.status; err.reason = j && j.error && j.error.status; throw err; }
    const parts = (((j || {}).candidates || [])[0] || {}).content?.parts || [];
    const im = parts.find(p => (p.inlineData || p.inline_data));
    if (!im) { const err = new Error('그림이 오지 않았어요'); err.status = 'noimage'; err.text = parts.map(p => p.text || '').join(' ').slice(0, 200); throw err; }
    const d = im.inlineData || im.inline_data; return `data:${d.mimeType || d.mime_type || 'image/png'};base64,${d.data}`;
  }
  async function illustrate(img, { key, model, level = 2, onStep = () => {} } = {}) {
    if (!key) { const e = new Error('nokey'); e.status = 'nokey'; throw e; }
    onStep('send'); const b64 = await toJpeg(img);
    const list = model ? [model, ...MODELS.filter(m => m !== model)] : MODELS; let url = null, last = null;
    for (const m of list) { try { url = await askGemini(key, m, b64, level); break; } catch (e) { last = e; if (!(e.status === 404 || (e.status === 400 && /model|not found|not supported|modalit/i.test(e.message)))) throw e; } }
    if (!url) throw last || new Error('모델을 찾지 못했어요');
    onStep('clean');
    const art = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const sc = 800 / Math.max(art.width, art.height), w = Math.round(art.width * sc), h = Math.round(art.height * sc);
    const c = E.mk(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(art, 0, 0, w, h);
    const rgba = new Uint8ClampedArray(x.getImageData(0, 0, w, h).data);
    const r = await new Promise((res, rej) => { const wk = new Worker(new URL('lineart.js?v=' + VER, BASE));
      wk.onmessage = ev => { wk.terminate(); ev.data.type === 'clean' ? res(ev.data.r) : rej(new Error(ev.data.msg || 'clean')); }; wk.onerror = e => { wk.terminate(); rej(e); };
      wk.postMessage({ cmd: 'clean', rgba: rgba.buffer, w, h }, [rgba.buffer]); });
    return { draw: (outLong = 1600) => render(r, outLong, 0.9), raw: art };
  }
  function render(r, outLong, eps = 1.9) {
    const { w, h } = r, os = outLong / Math.max(w, h), OW = Math.round(w * os), OH = Math.round(h * os);
    const out = E.mk(OW, OH), o = out.getContext('2d'); o.fillStyle = '#fff'; o.fillRect(0, 0, OW, OH);
    const lw = Math.max(3, outLong / 230);
    o.strokeStyle = '#2a2a2a'; o.lineWidth = lw; o.lineCap = 'round'; o.lineJoin = 'round';
    o.beginPath();
    for (const ch of r.lines) {
      const closed = ch.length > 4 && Math.hypot(ch[0][0] - ch[ch.length - 1][0], ch[0][1] - ch[ch.length - 1][1]) < 1.5;
      let p = simplify(ch, eps); if (closed && p.length > 3) p = p.slice(0, -1);
      p = chaikin(p, 2, closed);
      o.moveTo(p[0][0] * os, p[0][1] * os); for (let i = 1; i < p.length; i++) o.lineTo(p[i][0] * os, p[i][1] * os); if (closed) o.closePath();
    }
    o.stroke();
    o.lineWidth = lw * 1.4; o.strokeRect(o.lineWidth / 2, o.lineWidth / 2, OW - o.lineWidth, OH - o.lineWidth);
    return out;
  }
  // 사진 파일 열기: 회전 정보 반영, 큰 사진은 줄여서
  async function open(file) {
    if (window.createImageBitmap) { try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) {} }
    return await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  }
  return { prepare, open, illustrate };
})();
