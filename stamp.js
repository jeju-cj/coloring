// 낙관 · 날짜 · 이모티콘 스탬프, 그리고 '내 설정'(작가 이름, 낙관)
// 그림 위에 찍으면 먼저 '찍을 자리 고르기' 상태가 돼요: 끌어서 옮기고, 모서리나 두 손가락으로 크기를 바꾼 뒤 '찍기'를 누르면 그림에 들어가요.
'use strict';
const STAMP = (() => {
  const A = window.APPX, stage = A.stage, toDoc = (...a) => A.toDoc(...a), clampR = r => A.clampR(r), pushUndo = r => A.pushUndo(r), draw = r => A.draw(r), changed = () => A.changed(), toast = (...a) => A.toast(...a), renderTools = () => A.renderTools(), applyT = () => A.applyT();
  const RED = '#c8312b', INK = '#24242c';
  const SHAPES = [['sqz', '정사각 주문'], ['sqb', '정사각 백문'], ['ciz', '원형 주문'], ['cib', '원형 백문'], ['oval', '타원'], ['rnd', '둥근 사각'], ['vert', '세로형'], ['gourd', '조롱박']];
  const SERIF = '"Noto Serif KR", serif', BRUSH = '"Nanum Brush Script", cursive', SANS = 'Pretendard, "Noto Sans KR", sans-serif';
  // ---------- 내 설정 ----------
  let ME = { name: '', kind: 'seal', script: 'ko', hanja: '', shape: 'sqz', sign: null, gemini: '' };
  try { Object.assign(ME, JSON.parse(localStorage.getItem('jc-me') || '{}')); } catch (e) {}
  const saveMe = () => { try { localStorage.setItem('jc-me', JSON.stringify(ME)); } catch (e) {} };
  const sealText = (m = ME) => ((m.script === 'hanja' && m.hanja.trim()) ? m.hanja : m.name).replace(/\s+/g, '').slice(0, 4);

  // ---------- 그리기 도우미 ----------
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  async function fonts(text) {
    try { await Promise.all([document.fonts.load(`900 60px ${SERIF}`, text || '귤'), document.fonts.load(`60px ${BRUSH}`, text || '귤 2026. 12. 19')]); } catch (e) {}
  }
  function glyph(x, ch, cx, cy, w, h, font) { // 글자를 칸(w×h)에 꽉 차게
    x.save(); x.font = `900 100px ${font}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    const m = x.measureText(ch), gw = Math.max(1, m.actualBoundingBoxLeft + m.actualBoundingBoxRight), gh = Math.max(1, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
    const s = Math.min(w / gw, h / gh), oy = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2, ox = (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2;
    x.translate(cx, cy); x.scale(Math.min(s * 1.6, w / gw), s); x.fillText(ch, ox, oy); x.restore();
  }
  function layout(x, chars, bx, by, bw, bh, vertical) { // 오른쪽 세로줄부터 위→아래로 읽어요
    const n = chars.length; if (!n) return;
    if (vertical || n === 1) { const ch = bh / n; chars.forEach((c, i) => glyph(x, c, bx + bw / 2, by + ch * (i + 0.5), bw * 0.9, ch * 0.88, SERIF)); return; }
    const cols = 2, cw = bw / cols, right = chars.slice(0, Math.ceil(n / 2)), left = chars.slice(Math.ceil(n / 2));
    [right, left].forEach((col, ci) => { const cx = bx + bw - cw * (ci + 0.5), rh = bh / col.length; col.forEach((c, i) => glyph(x, c, cx, by + rh * (i + 0.5), cw * 0.86, rh * 0.86, SERIF)); });
  }
  function inkTexture(c, seed = 7) { // 도장 찍은 듯 군데군데 빈 곳
    const x = c.getContext('2d'), w = c.width, h = c.height; let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    x.save(); x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < w * h / 70; i++) { x.globalAlpha = 0.15 + r() * 0.55; x.beginPath(); x.arc(r() * w, r() * h, 0.4 + r() * 1.6 * w / 300, 0, 6.283); x.fill(); }
    for (let i = 0; i < 6; i++) { x.globalAlpha = 0.12; x.beginPath(); x.arc(r() * w, r() * h, w * (0.06 + r() * 0.1), 0, 6.283); x.fill(); }
    x.restore();
  }
  function seal(m = ME, S0 = 360) { // 도장 그림 (투명 배경)
    const chars = [...sealText(m)], shape = m.shape, vert = shape === 'vert';
    const W = vert ? Math.round(S0 * 0.55) : S0, H = S0, c = mk(W, H), x = c.getContext('2d'), lw = S0 * 0.055;
    x.fillStyle = RED; x.strokeStyle = RED; x.lineJoin = 'round';
    const solid = shape === 'sqb' || shape === 'cib' || shape === 'rnd' || shape === 'gourd';
    const pathOf = () => { x.beginPath();
      if (shape === 'sqz' || shape === 'sqb') x.roundRect(lw, lw, W - 2 * lw, H - 2 * lw, S0 * 0.02);
      else if (shape === 'ciz' || shape === 'cib') x.arc(W / 2, H / 2, W / 2 - lw, 0, 6.283);
      else if (shape === 'oval') x.ellipse(W / 2, H / 2, W * 0.32, H / 2 - lw, 0, 0, 6.283);
      else if (shape === 'rnd') x.roundRect(lw, lw, W - 2 * lw, H - 2 * lw, S0 * 0.2);
      else if (shape === 'vert') x.roundRect(lw, lw, W - 2 * lw, H - 2 * lw, S0 * 0.015);
      else if (shape === 'gourd') { const k = S0 / 100; x.moveTo(50 * k, 6 * k); x.bezierCurveTo(65 * k, 6 * k, 71 * k, 19 * k, 64 * k, 31 * k); x.bezierCurveTo(81 * k, 37 * k, 90 * k, 52 * k, 88 * k, 67 * k); x.bezierCurveTo(86 * k, 85 * k, 67 * k, 95 * k, 50 * k, 95 * k); x.bezierCurveTo(33 * k, 95 * k, 14 * k, 85 * k, 12 * k, 67 * k); x.bezierCurveTo(10 * k, 52 * k, 19 * k, 37 * k, 36 * k, 31 * k); x.bezierCurveTo(29 * k, 19 * k, 35 * k, 6 * k, 50 * k, 6 * k); x.closePath(); } };
    pathOf(); if (solid) x.fill(); else { x.lineWidth = lw; x.stroke(); }
    if (shape === 'sqz') { x.lineWidth = lw * 0.3; x.strokeRect(lw * 2.4, lw * 2.4, W - lw * 4.8, H - lw * 4.8); }
    // 글자: 백문(바탕이 빨강)은 글자를 비워요
    if (solid) x.globalCompositeOperation = 'destination-out'; x.fillStyle = RED;
    let bx, by, bw, bh;
    if (shape === 'ciz' || shape === 'cib') { bw = bh = W * 0.58; bx = by = (W - bw) / 2; }
    else if (shape === 'oval') { bw = W * 0.42; bh = H * 0.66; bx = (W - bw) / 2; by = (H - bh) / 2; }
    else if (shape === 'gourd') { bw = bh = S0 * 0.44; bx = (W - bw) / 2; by = S0 * 0.42; }
    else if (shape === 'vert') { bw = W * 0.62; bh = H * 0.84; bx = (W - bw) / 2; by = (H - bh) / 2; }
    else { const p = shape === 'sqz' ? lw * 3.6 : lw * 2.4; bx = by = p; bw = W - 2 * p; bh = H - 2 * p; }
    layout(x, chars.length ? chars : ['印'], bx, by, bw, bh, vert);
    x.globalCompositeOperation = 'source-over';
    inkTexture(c, 11 + chars.join('').length);
    return c;
  }
  function signImg(m = ME) { return new Promise(res => { if (!m.sign) return res(null); const i = new Image(); i.onload = () => { const c = mk(i.width, i.height); c.getContext('2d').drawImage(i, 0, 0); res(c); }; i.onerror = () => res(null); i.src = m.sign; }); }
  // ---------- 날짜 ----------
  const STEM = '甲乙丙丁戊己庚辛壬癸', BR = '子丑寅卯辰巳午未申酉戌亥';
  function dates(d = new Date()) {
    const y = d.getFullYear(), mo = d.getMonth() + 1, da = d.getDate(), p = n => String(n).padStart(2, '0');
    const gz = STEM[(y - 4) % 10] + BR[(y - 4) % 12], season = mo >= 3 && mo <= 5 ? '春' : mo <= 8 && mo >= 6 ? '夏' : mo >= 9 && mo <= 11 ? '秋' : '冬';
    const txt = (t, font, col, H = 90) => { const c0 = mk(10, 10).getContext('2d'); c0.font = font; const w = Math.ceil(c0.measureText(t).width) + 20, c = mk(w, H), x = c.getContext('2d'); x.font = font; x.fillStyle = col; x.textBaseline = 'middle'; x.fillText(t, 10, H / 2 + 2); return c; };
    const round = () => { const S0 = 300, c = mk(S0, S0), x = c.getContext('2d'); x.strokeStyle = RED; x.fillStyle = RED; x.lineWidth = 12; x.beginPath(); x.arc(150, 150, 138, 0, 6.283); x.stroke();
      x.lineWidth = 5; x.beginPath(); x.moveTo(26, 112); x.lineTo(274, 112); x.moveTo(26, 192); x.lineTo(274, 192); x.stroke();
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = `700 44px ${SANS}`; x.fillText(String(y), 150, 72); x.font = `900 64px ${SERIF}`; x.fillText(`${mo}.${da}`, 150, 154);
      x.font = `900 44px ${SERIF}`; x.fillText((ME.name || '').slice(0, 4) || '★', 150, 234); inkTexture(c, 5); return c; };
    return [
      { id: 'd1', label: `${y}.${p(mo)}.${p(da)}`, make: () => txt(`${y}.${p(mo)}.${p(da)}`, `700 56px ${SANS}`, '#4a4a52'), w: 0.26, blend: 'multiply' },
      { id: 'd2', label: '둥근 날짜 도장', make: round, w: 0.14, blend: 'multiply' },
      { id: 'd3', label: `${gz}年 ${season}`, make: () => txt(`${gz}年 ${season}`, `900 60px ${SERIF}`, '#3a3a40'), w: 0.24, blend: 'multiply' },
      { id: 'd4', label: `${y}. ${mo}. ${da}`, make: () => txt(`${y}. ${mo}. ${da}`, `86px ${BRUSH}`, '#3a3a40', 110), w: 0.3, blend: 'multiply' },
    ];
  }
  // ---------- 이모티콘 (직접 그린 그림) ----------
  const ST = 'stroke="#2a2a2a" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  const petal = (n, r, R, fill) => Array.from({ length: n }, (_, k) => { const a = (k * 360 / n - 90) * Math.PI / 180; return `<circle cx="${(50 + R * Math.cos(a)).toFixed(1)}" cy="${(50 + R * Math.sin(a)).toFixed(1)}" r="${r}" fill="${fill}" ${ST}/>`; }).join('');
  const EMO = [
    ['귤', `<circle cx="50" cy="56" r="32" fill="#ff9a2e" ${ST}/><path d="M50,24 C56,12 70,10 78,14 C72,26 60,28 50,24 Z" fill="#6bb54a" ${ST}/><circle cx="40" cy="48" r="3" fill="#ffc27a"/><circle cx="60" cy="62" r="2.5" fill="#ffc27a"/>`],
    ['하트', `<path d="M50,84 C20,62 12,46 18,32 C24,18 42,18 50,32 C58,18 76,18 82,32 C88,46 80,62 50,84 Z" fill="#ff5e7a" ${ST}/>`],
    ['별', `<path d="M50,10 L61,38 L90,38 L66,56 L75,86 L50,68 L25,86 L34,56 L10,38 L39,38 Z" fill="#ffd23f" ${ST}/>`],
    ['꽃', `${petal(5, 17, 20, '#ff8fb1')}<circle cx="50" cy="50" r="10" fill="#ffd23f" ${ST}/>`],
    ['돌하르방', `<rect x="30" y="42" width="40" height="48" rx="10" fill="#9aa3ad" ${ST}/><path d="M28,42 C28,18 72,18 72,42 Z" fill="#9aa3ad" ${ST}/><rect x="25" y="20" width="50" height="9" rx="4.5" fill="#7d8690" ${ST}/><circle cx="42" cy="47" r="5.5" fill="#fff" ${ST}/><circle cx="58" cy="47" r="5.5" fill="#fff" ${ST}/><path d="M50,51 L45,65 L55,65 Z" fill="#7d8690" ${ST}/><path d="M36,76 L64,76" ${ST}/>`],
    ['동백', `${petal(5, 18, 18, '#e83a4a')}<circle cx="50" cy="50" r="9" fill="#ffd23f" ${ST}/>`],
    ['고래', `<path d="M12,58 C12,36 40,28 62,36 C76,41 84,50 84,58 C84,72 64,80 44,80 C24,80 12,72 12,58 Z" fill="#5aa0e6" ${ST}/><path d="M84,56 L96,44 L94,64 L84,62" fill="#5aa0e6" ${ST}/><circle cx="30" cy="54" r="3.5" fill="#2a2a2a"/><path d="M40,24 C38,16 44,12 46,20 M40,24 C42,16 50,16 48,22" fill="none" ${ST}/><path d="M22,66 C34,72 52,72 64,66" fill="none" ${ST}/>`],
    ['나비', `<path d="M50,50 C40,22 14,18 14,38 C14,52 32,56 50,52 Z" fill="#b07ee8" ${ST}/><path d="M50,50 C60,22 86,18 86,38 C86,52 68,56 50,52 Z" fill="#b07ee8" ${ST}/><path d="M50,54 C36,58 24,70 30,80 C36,88 48,74 50,58 Z" fill="#ffb3d1" ${ST}/><path d="M50,54 C64,58 76,70 70,80 C64,88 52,74 50,58 Z" fill="#ffb3d1" ${ST}/><path d="M50,30 L50,76" ${ST}/><path d="M50,32 C46,22 42,18 38,16 M50,32 C54,22 58,18 62,16" fill="none" ${ST}/>`],
    ['해', `${Array.from({ length: 8 }, (_, k) => { const a = k * Math.PI / 4; return `<path d="M${(50 + 30 * Math.cos(a)).toFixed(1)},${(50 + 30 * Math.sin(a)).toFixed(1)} L${(50 + 42 * Math.cos(a)).toFixed(1)},${(50 + 42 * Math.sin(a)).toFixed(1)}" ${ST}/>`; }).join('')}<circle cx="50" cy="50" r="22" fill="#ffc83d" ${ST}/>`],
    ['구름', `<path d="M24,70 C10,70 10,50 24,50 C24,34 44,28 52,40 C58,30 78,32 78,48 C92,48 92,70 78,70 Z" fill="#dff1ff" ${ST}/>`],
  ];
  const emoImg = svg => new Promise(res => { const i = new Image(); i.onload = () => { const c = mk(240, 240); c.getContext('2d').drawImage(i, 0, 0, 240, 240); res(c); }; i.src = URL.createObjectURL(new Blob([`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${svg}</svg>`], { type: 'image/svg+xml' })); });

  // ---------- 스탬프 패널 ----------
  let on = false, tab = 'seal', pick = null, pend = null, look = { tint: '', fx: '' };
  const $ = id => document.getElementById(id);
  async function renderRow() {
    const row = $('stRow'); row.innerHTML = '';
    [...$('stTabs').children].forEach(b => b.classList.toggle('sel', b.dataset.t === tab));
    const add = (canvasOrNode, item, label) => { const b = document.createElement('button'); b.className = 'st' + (pick && pick.key === item.key ? ' sel' : ''); b.setAttribute('aria-label', label);
      if (canvasOrNode) { const im = document.createElement('img'); im.src = canvasOrNode.toDataURL(); im.alt = ''; b.appendChild(im); } b.onclick = () => { pick = item; [...row.children].forEach(x => x.classList.toggle('sel', x === b)); $('stHint').textContent = '그림 위를 누르면 그 자리에 놓여요.'; }; row.appendChild(b); return b; };
    const setBtn = label => { const b = document.createElement('button'); b.className = 'st txt'; b.textContent = label; b.onclick = openMe; row.appendChild(b); };
    if (tab === 'seal') {
      await fonts(sealText() + ME.name);
      if (ME.kind === 'sign' && ME.sign) { const c = await signImg(); if (c) add(c, { key: 'sign', make: () => c, w: 0.22, blend: 'multiply' }, '내 서명'); }
      if (ME.name || ME.hanja) { for (const [s] of [[ME.shape], ...SHAPES.filter(([k]) => k !== ME.shape)]) { const m = { ...ME, shape: s }; const c = seal(m, 160); add(c, { key: 'seal-' + s, make: () => seal(m, 420), w: s === 'vert' ? 0.08 : 0.13, blend: 'multiply' }, '낙관 ' + s); } }
      else { const p = document.createElement('p'); p.className = 'sthint'; p.textContent = '내 설정에서 작가 이름을 정하면 낙관이 생겨요.'; row.appendChild(p); }
      setBtn('내 설정');
    } else if (tab === 'date') { await fonts('0123456789.年' + ME.name); for (const d of dates()) add(d.make(), { key: d.id, make: d.make, w: d.w, blend: d.blend }, d.label); }
    else { for (const [n, svg] of EMO) { const c = await emoImg(svg); add(c, { key: 'e-' + n, make: () => c, w: 0.12, blend: 'source-over' }, n); } }
  }
  function setOn(v) {
    if (on === v) return; on = v; if (!v) commit();
    $('stampBox').hidden = !v; document.querySelector('#panel .opts').hidden = v; $('tin').hidden = v; $('cname').hidden = v;
    renderTools(); if (v) renderRow();
  }
  // ---------- 찍을 자리 (화면 위 상자) ----------
  const ov = () => $('stampOv');
  function place() {
    const o = ov(); if (!pend || !A.S) { o.hidden = true; return; }
    const w = pend.w * A.T.s, h = pend.h * A.T.s, a = pend.a || 0, c = Math.abs(Math.cos(a)), sn = Math.abs(Math.sin(a)), bw = w * c + h * sn, bh = w * sn + h * c;
    const x = pend.x * A.T.s + A.T.x - bw / 2, y = pend.y * A.T.s + A.T.y - bh / 2;
    o.hidden = false; o.style.transform = `translate(${x}px,${y}px)`; o.style.width = bw + 'px'; o.style.height = bh + 'px';
    const bx = o.querySelector('.bx'); bx.style.width = w + 'px'; bx.style.height = h + 'px'; bx.style.transform = `translate(-50%,-50%) rotate(${a}rad)`;
    o.classList.toggle('below', y < 96); // 위쪽이 좁으면 버튼을 아래에
  }
  // 고른 스탬프의 미리보기 그림 (색·음영 포함)
  function preview() {
    if (!pend) return; const im = ov().querySelector('img'), lk = A.stampLook(pend);
    if (lk) { im.src = lk.c.toDataURL(); Object.assign(im.style, { position: 'absolute', width: lk.sx * 100 + '%', height: lk.sy * 100 + '%', left: -(lk.sx - 1) * 50 + '%', top: -(lk.sy - 1) * 50 + '%' }); }
    else { im.src = pend.src || pend.img.toDataURL(); Object.assign(im.style, { position: '', width: '', height: '', left: '', top: '' }); }
  }
  function showLook() {
    [...$('stCol').children].forEach(b => b.setAttribute('aria-pressed', String((b.dataset.c || '') === (look.tint || ''))));
    [...$('stFx').children].forEach(b => b.classList.toggle('sel', (b.dataset.f || '') === (look.fx || '')));
  }
  function setLook(k, v) {
    look[k] = v; showLook(); if (!pend) return;
    const S = A.S, st = pend.id && S.stamps.find(t => t.id === pend.id), old = st ? A.stampRect(st) : null;
    pend[k] = v; pend._lk = null; preview();
  }
  function setBar(edit) { const o = ov(); o.querySelector('[data-a=ok]').textContent = edit ? '완료' : '찍기'; o.querySelector('[data-a=no]').hidden = !!edit; o.querySelector('[data-a=del]').hidden = !edit; }
  async function create(p) {
    const img = pick.make(), W = A.S.W, w = Math.max(30, W * pick.w * (pick.scale || 1)), h = w * img.height / img.width;
    pend = { img, x: p[0], y: p[1], w, h, a: 0, blend: pick.blend, tint: look.tint, fx: look.fx }; preview(); setBar(false); place();
    $('stHint').textContent = '끌어서 옮기고, 모서리로 크기, 위 동그라미로 돌린 뒤 찍기를 눌러요. 두 손가락으로도 크기와 각도를 바꿀 수 있어요.';
  }
  // 이미 찍은 스탬프를 다시 골라요: 옮기기·크기·회전·지우기
  function edit(st) {
    if (!A.S) return; if (pend) commit(); if (!on) setOn(true);
    pend = { img: st.img, src: st.src, x: st.x, y: st.y, w: st.w, h: st.h, a: st.a || 0, blend: st.blend, id: st.id, tint: st.tint || '', fx: st.fx || '' };
    look = { tint: pend.tint, fx: pend.fx }; showLook();
    A.S.editId = st.id; draw(A.stampRect(st)); preview(); setBar(true); place();
    $('stHint').textContent = '고른 스탬프를 옮기거나, 크기·각도를 바꾸거나, 지울 수 있어요. 다 되면 완료를 눌러요.';
  }
  const rectOf = p => A.stampRect(p);
  const union = (r1, r2) => { const x0 = Math.min(r1[0], r2[0]), y0 = Math.min(r1[1], r2[1]); return [x0, y0, Math.max(r1[0] + r1[2], r2[0] + r2[2]) - x0, Math.max(r1[1] + r1[3], r2[1] + r2[3]) - y0]; };
  function commit() {
    if (!pend || !A.S) { pend = null; if (ov()) ov().hidden = true; if (A.S) A.S.editId = null; return; }
    const p = pend; pend = null; ov().hidden = true; const S = A.S;
    if (p.id) {
      const st = S.stamps.find(t => t.id === p.id); S.editId = null; if (!st) return;
      const old = rectOf(st), same = ['x', 'y', 'w', 'h', 'a'].every(k => Math.abs((st[k] || 0) - (p[k] || 0)) < 0.01) && (st.tint || '') === (p.tint || '') && (st.fx || '') === (p.fx || '');
      if (!same) { const before = A.cloneStamps(); Object.assign(st, { x: p.x, y: p.y, w: p.w, h: p.h, a: p.a, tint: p.tint || '', fx: p.fx || '', _lk: null }); A.stampUndo(before); changed(); }
      draw(union(old, rectOf(st))); return;
    }
    const before = A.cloneStamps(), st = { id: 's' + Math.random().toString(36).slice(2, 9), img: p.img, src: p.src || p.img.toDataURL('image/png'), x: p.x, y: p.y, w: p.w, h: p.h, a: p.a || 0, blend: p.blend || 'source-over', tint: p.tint || '', fx: p.fx || '' };
    S.stamps.push(st); A.stampUndo(before); draw(rectOf(st)); changed();
    toast('찍었어요. 나중에 눌러서 다시 옮기거나 지울 수 있어요');
  }
  function cancel() { if (pend && pend.id && A.S) { const st = A.S.stamps.find(t => t.id === pend.id); A.S.editId = null; if (st) draw(rectOf(st)); } pend = null; ov().hidden = true; }
  function remove() {
    if (!pend) return; if (!pend.id) { cancel(); return; }
    const S = A.S, i = S.stamps.findIndex(t => t.id === pend.id); if (i < 0) { cancel(); return; }
    const before = A.cloneStamps(), r = rectOf(S.stamps[i]); S.stamps.splice(i, 1); S.editId = null; pend = null; ov().hidden = true; A.stampUndo(before); draw(r); changed(); toast('스탬프를 지웠어요');
  }
  // 손가락 처리 (스탬프를 고른 동안만)
  const P = new Map(); let g = null;
  const local = q => { const a = -(pend.a || 0), dx = q[0] - pend.x, dy = q[1] - pend.y; return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)]; };
  const snap = a => { const st = Math.PI / 2, k = Math.round(a / st); return Math.abs(a - k * st) < 0.09 ? k * st : a; }; // 0·90·180·270도 근처에서 살짝 붙어요
  const ang2 = () => { const [a, b] = [...P.values()]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
  function down(e) {
    if (!on || !A.S) return false;
    if (e.target.closest && e.target.closest('#stampOv .sbtn')) return false;
    P.set(e.pointerId, [e.clientX, e.clientY]); stage.setPointerCapture(e.pointerId);
    if (P.size === 2 && pend) { const [a, b] = [...P.values()]; g = { k: 'pinch', d: Math.hypot(a[0] - b[0], a[1] - b[1]), w: pend.w, h: pend.h, a0: pend.a || 0, t0: ang2() }; return true; }
    if (P.size === 2) { const [a, b] = [...P.values()]; g = { k: 'zoom', d: Math.hypot(a[0] - b[0], a[1] - b[1]), cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, T: { ...A.T } }; return true; }
    if (P.size > 2) return true;
    const q = toDoc(e.clientX, e.clientY);
    if (pend) {
      const L = local(q), tol = 26 / A.T.s, ry = -pend.h / 2 - 44 / A.T.s;
      const inside = Math.abs(L[0]) <= pend.w / 2 && Math.abs(L[1]) <= pend.h / 2, dc = Math.hypot(L[0] - pend.w / 2, L[1] - pend.h / 2), inner = Math.min(pend.w, pend.h) * 0.3;
      if (!inside && Math.hypot(L[0], L[1] - ry) < tol * 1.1) { g = { k: 'rot' }; return true; }
      if (dc < tol && (!inside || dc < inner)) { g = { k: 'size', w: pend.w, h: pend.h, d0: Math.hypot(q[0] - pend.x, q[1] - pend.y) }; return true; }
      if (Math.abs(L[0]) < pend.w / 2 + tol / 2 && Math.abs(L[1]) < pend.h / 2 + tol / 2) { g = { k: 'move', dx: pend.x - q[0], dy: pend.y - q[1] }; return true; }
      const other = A.hitStamp(q); if (other && other.id !== pend.id) { commit(); edit(other); g = { k: 'move', dx: other.x - q[0], dy: other.y - q[1] }; return true; }
      pend.x = q[0]; pend.y = q[1]; place(); g = { k: 'move', dx: 0, dy: 0 }; return true;
    }
    { const other = A.hitStamp(q); if (other) { edit(other); g = { k: 'move', dx: other.x - q[0], dy: other.y - q[1] }; return true; } }
    if (!pick) { $('stHint').textContent = '먼저 아래에서 찍을 것을 골라요.'; g = null; return true; }
    create(q); g = { k: 'move', dx: 0, dy: 0 }; return true;
  }
  function move(e) {
    if (!on || !A.S || !P.has(e.pointerId)) return false; P.set(e.pointerId, [e.clientX, e.clientY]);
    if (g && g.k === 'zoom' && P.size >= 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, r = stage.getBoundingClientRect();
      const sc = Math.min(A.T.fit * 8, Math.max(A.T.fit * 0.7, g.T.s * d / g.d)), k = sc / g.T.s; A.T.s = sc; A.T.x = (cx - r.left) - ((g.cx - r.left) - g.T.x) * k; A.T.y = (cy - r.top) - ((g.cy - r.top) - g.T.y) * k; applyT(); return true; }
    if (!g || !pend) return true;
    if (g.k === 'pinch' && P.size >= 2) { const [a, b] = [...P.values()], k = Math.max(0.15, Math.hypot(a[0] - b[0], a[1] - b[1]) / g.d); pend.w = Math.min(A.S.W, g.w * k); pend.h = pend.w * g.h / g.w; pend.a = snap(g.a0 + ang2() - g.t0); place(); return true; }
    const q = toDoc(e.clientX, e.clientY);
    if (g.k === 'move') { pend.x = q[0] + g.dx; pend.y = q[1] + g.dy; place(); }
    if (g.k === 'rot') { pend.a = snap(Math.atan2(q[1] - pend.y, q[0] - pend.x) + Math.PI / 2); place(); }
    if (g.k === 'size') { const k = Math.max(0.15, Math.hypot(q[0] - pend.x, q[1] - pend.y) / Math.max(1, g.d0)); pend.w = Math.min(A.S.W, g.w * k); pend.h = pend.w * g.h / g.w; place(); }
    return true;
  }
  function up(e) { if (!on || !P.has(e.pointerId)) return false; P.delete(e.pointerId); if (P.size < 2 && g && (g.k === 'pinch' || g.k === 'zoom')) g = null; if (!P.size) g = null; return true; }
  ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'].forEach(t => stage.addEventListener(t, e => {
    if (e.target.closest && e.target.closest('#stampOv .sbtn')) { e.stopImmediatePropagation(); return; } // 찍기·취소 버튼은 그냥 눌리게
    const f = t === 'pointerdown' ? down : t === 'pointermove' ? move : up; if (f(e)) { e.stopImmediatePropagation(); e.preventDefault(); }
  }, { capture: true }));

  // ---------- 내 설정 시트 ----------
  let draft = null, padDirty = false;
  function openMe() {
    draft = { ...ME }; padDirty = false; $('meSheet').hidden = false;
    $('meName').value = draft.name; $('meHanja').value = draft.hanja; $('meKey').value = draft.gemini || ''; $('meKey').type = 'password'; $('meKeyShow').textContent = '보기'; syncMe();
    const pad = $('mePad'), x = pad.getContext('2d'); x.clearRect(0, 0, pad.width, pad.height);
    if (draft.sign) { const i = new Image(); i.onload = () => { x.drawImage(i, 0, 0, pad.width, pad.height); }; i.src = draft.sign; }
  }
  async function syncMe() {
    [...$('meKind').children].forEach(b => b.classList.toggle('sel', b.dataset.v === draft.kind));
    [...$('meScript').children].forEach(b => b.classList.toggle('sel', b.dataset.v === draft.script));
    $('meHanjaRow').hidden = draft.script !== 'hanja'; $('meSealPart').hidden = draft.kind !== 'seal'; $('meSignPart').hidden = draft.kind !== 'sign';
    await fonts(sealText(draft) || '귤');
    const grid = $('meShapes'); grid.innerHTML = '';
    for (const [k, n] of SHAPES) { const b = document.createElement('button'); b.className = 'shp' + (k === draft.shape ? ' sel' : ''); b.setAttribute('aria-pressed', k === draft.shape);
      const im = document.createElement('img'); im.alt = ''; im.src = seal({ ...draft, name: draft.name || '귤', shape: k }, 180).toDataURL(); b.append(im, n);
      b.onclick = () => { draft.shape = k; syncMe(); }; grid.appendChild(b); }
  }
  function initMe() {
    $('meName').addEventListener('input', e => { draft.name = e.target.value.slice(0, 8); clearTimeout(initMe.t); initMe.t = setTimeout(syncMe, 250); });
    $('meKey').addEventListener('input', e => { draft.gemini = e.target.value.trim(); });
    $('meKeyShow').onclick = () => { const k = $('meKey'); k.type = k.type === 'password' ? 'text' : 'password'; $('meKeyShow').textContent = k.type === 'password' ? '보기' : '숨기기'; };
    $('meHanja').addEventListener('input', e => { draft.hanja = e.target.value.slice(0, 4); clearTimeout(initMe.t); initMe.t = setTimeout(syncMe, 250); });
    $('meKind').onclick = e => { const b = e.target.closest('button'); if (b) { draft.kind = b.dataset.v; syncMe(); } };
    $('meScript').onclick = e => { const b = e.target.closest('button'); if (b) { draft.script = b.dataset.v; syncMe(); } };
    const pad = $('mePad'), x = pad.getContext('2d'); let last = null;
    const pt = e => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) * pad.width / r.width, (e.clientY - r.top) * pad.height / r.height]; };
    pad.addEventListener('pointerdown', e => { pad.setPointerCapture(e.pointerId); last = pt(e); padDirty = true; });
    pad.addEventListener('pointermove', e => { if (!last) return; const p = pt(e); x.strokeStyle = INK; x.lineWidth = 7; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(...last); x.lineTo(...p); x.stroke(); last = p; });
    const end = () => { last = null; }; pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
    $('mePadClear').onclick = () => { x.clearRect(0, 0, pad.width, pad.height); padDirty = true; draft.sign = null; };
    $('meCancel').onclick = () => { $('meSheet').hidden = true; };
    $('meSave').onclick = () => {
      if (padDirty) { // 서명: 그린 부분만 잘라서 저장
        const d = x.getImageData(0, 0, pad.width, pad.height).data; let x0 = pad.width, y0 = pad.height, x1 = -1, y1 = -1;
        for (let y = 0; y < pad.height; y++) for (let i = 0; i < pad.width; i++) if (d[(y * pad.width + i) * 4 + 3] > 10) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 > x0) { const c = mk(x1 - x0 + 16, y1 - y0 + 16); c.getContext('2d').drawImage(pad, x0 - 8, y0 - 8, c.width, c.height, 0, 0, c.width, c.height); draft.sign = c.toDataURL('image/png'); } else draft.sign = null;
      }
      ME = { ...draft }; saveMe(); $('meSheet').hidden = true; toast('내 설정을 저장했어요'); if (on && tab === 'seal') renderRow();
    };
    $('stCol').onclick = e => { const b = e.target.closest('button'); if (b) setLook('tint', b.dataset.c || ''); };
    $('stFx').onclick = e => { const b = e.target.closest('button'); if (b) setLook('fx', b.dataset.f || ''); };
    showLook();
    $('stTabs').onclick = e => { const b = e.target.closest('button'); if (b) { tab = b.dataset.t; renderRow(); } };
    ov().querySelector('[data-a=ok]').onclick = commit; ov().querySelector('[data-a=no]').onclick = cancel; ov().querySelector('[data-a=del]').onclick = remove;
  }
  initMe();
  return { me: () => ME, setOn, get on() { return on; }, place, commit, cancel, edit, remove, openMe, seal, dates, EMO };
})();
