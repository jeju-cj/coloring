'use strict';
const APP_VERSION = '1.10.1'; // 고칠 때마다 sw.js VERSION, index.html ?v= 도 같이 올려요
{
const ITEM = {}; for (const c of CATALOG) for (const it of c.items) ITEM[it.id] = { ...it, cat: c.id };
const PAL = [['흰색','#f7f6ee'],['크림','#fdf6b0'],['레몬','#ffeb4f'],['노랑','#fed52c'],['개나리','#f5be1a'],['황토','#d39a2c'],['귤색','#fb9d3a'],['주황','#f07838'],['살구','#f5a683'],['다홍','#e2553a'],
  ['빨강','#e33b44'],['진빨강','#b1222e'],['자주','#7f2632'],['연분홍','#f7b9c3'],['분홍','#fe72a6'],['진분홍','#e84d88'],['코랄','#e3767c'],
  ['살색','#f1caa9'],['연갈색','#d4a58a'],['베이지','#dcae7a'],['황갈색','#b5650f'],['갈색','#8a4a2b'],['고동','#5a2e1b'],['적갈색','#70452f'],
  ['연두','#9fd067'],['풀색','#55a650'],['초록','#2f8a3e'],['진초록','#1d5a31'],['청록','#2f8a80'],['에메랄드','#17876a'],['올리브','#98903f'],['국방','#4e634c'],
  ['하늘','#7ac3f0'],['바다','#3d7dab'],['파랑','#4b78d0'],['코발트','#3a58ae'],['남색','#2f3570'],['군청','#1c2a68'],['프러시안','#26575e'],
  ['연보라','#b393d6'],['보라','#815497'],['진보라','#58307a'],['자두','#8b4964'],['와인','#632b50'],
  ['회색','#9895a6'],['진회색','#5e606d'],['고동검정','#3b2a22'],['검정','#1e1e22']];
const ORDER = ['cpencil', 'pencil', 'crayon', 'marker', 'water', 'paint', 'eraser'];
const $ = id => document.getElementById(id);

/* ---------- 저장소 (이 폰 안, IndexedDB) ---------- */
const DB = (() => {
  let dbp = null; const mem = new Map();
  function open() {
    if (dbp) return dbp;
    dbp = new Promise((res) => {
      try { const r = indexedDB.open('jeju-coloring', 1);
        r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('works')) d.createObjectStore('works', { keyPath: 'id' }); };
        r.onsuccess = () => res(r.result); r.onerror = () => res(null);
      } catch (e) { res(null); } });
    return dbp;
  }
  async function tx(mode, fn) { const d = await open(); if (!d) return fn(null); return new Promise((res, rej) => { const t = d.transaction('works', mode), s = t.objectStore('works'); const out = fn(s); t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error); }); }
  return {
    put: w => tx('readwrite', s => s ? s.put(w) : mem.set(w.id, w)),
    del: id => tx('readwrite', s => s ? s.delete(id) : mem.delete(id)),
    get: id => tx('readonly', s => s ? s.get(id) : mem.get(id)),
    all: () => tx('readonly', s => s ? s.getAll() : [...mem.values()]),
    ok: async () => !!(await open()),
  };
})();

function toast(t, ms = 2200) { const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('show'), ms); }
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
const blobOf = (c, type = 'image/png', q) => new Promise(r => c.toBlob(r, type, q));
const fmtDate = t => { const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

/* ---------- 화면: 처음 / 카테고리 / 이어하기 ---------- */
const camIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="4"/></svg>';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let backTo = 'home', curCat = null, carIdx = 0;
function show(v) { for (const id of ['home', 'catView', 'worksView', 'editor']) $(id).hidden = id !== v; }
async function renderHome() {
  let list = []; try { list = (await DB.all()) || []; } catch (e) {}
  list.sort((a, b) => b.updated - a.updated);
  const chev = '<svg class="chev" viewBox="0 0 9 15" aria-hidden="true"><path d="M1.5 1.5l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const row = (attrs, media, title, sub) => `<button class="row" ${attrs}>${media}<span class="rt"><b>${title}</b><small>${sub}</small></span>${chev}</button>`;
  const season = CATALOG.filter(c => c.season), cats = CATALOG.filter(c => !c.season);
  const feat = season.map(c => `<button class="feat" data-cat="${c.id}"><span class="fimg"><img src="${DOJAN_URL[c.cover || c.items[0].id]}" alt="" loading="lazy"></span><span class="ftx"><em>시즌 도안</em><b>${esc(c.name)}</b><small>${esc(c.desc || '')}<br>도안 ${c.items.length}장</small></span></button>`).join('');
  const works = row('id="tWorks"', `<span class="ic go">${list[0] && list[0].thumb ? `<img src="${list[0].thumb}" alt="">` : '<svg viewBox="0 0 24 24" fill="#fff"><path d="M8 5v14l11-7z"/></svg>'}</span>`, '이어하기', list.length ? `그리다 만 그림 ${list.length}장` : '아직 그리다 만 그림이 없어요');
  const catRows = cats.map(c => row(`data-cat="${c.id}"`, `<span class="th"><img src="${DOJAN_URL[c.cover || c.items[0].id]}" alt="" loading="lazy"></span>`, esc(c.name), `${esc(c.desc || '')} · ${c.items.length}장`)).join('');
  const make = row('id="tPhoto"', `<span class="ic cam">${camIcon}</span>`, '내 사진으로 만들기', '사진을 색칠 도안으로 바꿔요') +
    row('id="tBlank"', `<span class="ic sk">${skIcon}</span>`, '빈 스케치북', '도안 없이 마음대로 그려요');
  const me = row('id="tMe"', '<span class="ic me"><svg viewBox="0 0 48 48"><rect x="10" y="10" width="28" height="28" rx="4" fill="#fff" stroke="#c8312b" stroke-width="3"/><text x="24" y="31" text-anchor="middle" font-size="16" font-weight="900" fill="#c8312b">印</text></svg></span>', '내 설정', '작가 이름과 낙관(도장·서명)');
  $('menu').innerHTML = feat + `<div class="grp">${works}</div><h2 class="gh">도안</h2><div class="grp">${catRows}</div><h2 class="gh">만들기</h2><div class="grp">${make}</div><div class="grp">${me}</div>`;
}
$('home').addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.id === 'tPhoto') return openPhoto();
  if (t.id === 'tWorks') return openWorks();
  if (t.id === 'tBlank') return openBlank();
  if (t.id === 'tMe') return STAMP.openMe();
  if (t.dataset.cat) return openCat(t.dataset.cat);
});
document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', goHome));
function goHome() { show('home'); backTo = 'home'; renderHome(); }
/* 카테고리: 옆으로 넘기기 (가운데 크게, 양옆 흐리게) */
const LVN = { 1: '쉬움', 2: '보통', 3: '어려움' };
function stars(lv) { lv = lv || 1; return '★'.repeat(lv) + '☆'.repeat(3 - lv); }
function openCat(id, idx = 0) {
  curCat = CATALOG.find(c => c.id === id); if (!curCat) return;
  $('catTtl').textContent = curCat.name; show('catView'); backTo = 'catView';
  $('car').innerHTML = curCat.items.map((it, i) => `<button class="slide" data-i="${i}" aria-label="${esc(it.name)} ${LVN[it.lv] || ''}"><img src="${DOJAN_URL[it.id]}" alt="" loading="lazy"><span class="lvb lv${it.lv || 1}">${stars(it.lv)}</span></button>`).join('');
  requestAnimationFrame(() => { goSlide(idx, false); carFx(); });
}
function goSlide(i, smooth = true) { const sl = $('car').children[Math.max(0, Math.min(curCat.items.length - 1, i))]; if (sl) sl.scrollIntoView({ behavior: smooth ? 'smooth' : 'instant', inline: 'center', block: 'nearest' }); }
let carRaf = 0;
function carFx() {
  carRaf = 0; const car = $('car'); if (!curCat || car.offsetParent === null && $('catView').hidden) return;
  const r = car.getBoundingClientRect(), mid = r.left + r.width / 2; let best = 0, bd = 1e9;
  [...car.children].forEach((sl, i) => { const b = sl.getBoundingClientRect(), d = (b.left + b.width / 2 - mid) / b.width, a = Math.min(1, Math.abs(d));
    sl.style.transform = `scale(${1 - a * 0.2})`; sl.style.filter = a > 0.02 ? `blur(${(a * 3.5).toFixed(1)}px)` : 'none'; sl.style.opacity = 1 - a * 0.45; if (Math.abs(d) < bd) { bd = Math.abs(d); best = i; } });
  carIdx = best; $('carName').textContent = curCat.items[best].name; $('carLv').textContent = `${stars(curCat.items[best].lv)} ${LVN[curCat.items[best].lv] || ''}`; $('carNo').textContent = `${best + 1} / ${curCat.items.length}`;
}
$('car').addEventListener('scroll', () => { if (!carRaf) carRaf = requestAnimationFrame(carFx); }, { passive: true });
$('car').addEventListener('click', e => { const s = e.target.closest('.slide'); if (!s) return; const i = +s.dataset.i; if (i === carIdx) openItem(curCat.items[i]); else goSlide(i); });
$('car').addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { e.preventDefault(); goSlide(carIdx - 1); } if (e.key === 'ArrowRight') { e.preventDefault(); goSlide(carIdx + 1); } if (e.key === 'Enter') openItem(curCat.items[carIdx]); });
$('carPrev').addEventListener('click', () => goSlide(carIdx - 1));
$('carNext').addEventListener('click', () => goSlide(carIdx + 1));
$('carGo').addEventListener('click', () => openItem(curCat.items[carIdx]));
addEventListener('resize', () => { if (!$('catView').hidden) carFx(); });
function openItem(it) { openEditor({ kind: 'dojan', dojan: it.id, name: it.name }); }
/* 이어하기 */
async function openWorks() { show('worksView'); backTo = 'worksView'; renderWorks(); }
async function renderWorks() {
  let list = []; try { list = (await DB.all()) || []; } catch (e) {}
  list.sort((a, b) => b.updated - a.updated);
  $('noWork').hidden = list.length > 0;
  $('workGrid').innerHTML = list.map(w => `<div class="tile work"><button data-w="${w.id}" style="text-align:left;padding:0"><img src="${w.thumb || ''}" alt=""></button><b>${esc(w.name)}</b><small>${fmtDate(w.updated)}</small><button data-del="${w.id}" style="font-size:13px;color:var(--sub);text-align:left;padding:6px 4px;min-height:36px">삭제</button></div>`).join('');
}
$('worksView').addEventListener('click', async e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.w) { const w = await DB.get(t.dataset.w); if (w) openEditor(w); return; }
  if (t.dataset.del) { if (delArm === t.dataset.del) { await DB.del(t.dataset.del); delArm = null; toast('지웠어요'); renderWorks(); } else { delArm = t.dataset.del; toast('한 번 더 누르면 지워져요'); setTimeout(() => { delArm = null; }, 3000); } }
});
let delArm = null;

/* ---------- 편집기 ---------- */
const view = $('view'), vx = view.getContext('2d'), stage = $('stage'), wrap = $('wrap');
let S = null;               // current document
let tool = 'cpencil', color = '#fb9d3a', cname = '귤색', sizeMul = 1, clip = true;
let picking = false, custom = null;
try { const p = JSON.parse(localStorage.getItem('jc-pref') || '{}'); if (p.custom) custom = p.custom; if (p.tool && E.TOOLS[p.tool]) tool = p.tool; if (p.color) { color = p.color; cname = p.cname || ''; } if (p.size) sizeMul = p.size; if (p.clip === false) clip = false; } catch (e) {}
const savePref = () => { try { localStorage.setItem('jc-pref', JSON.stringify({ tool, color, cname, size: sizeMul, clip, custom })); } catch (e) {} };

const TIP = { cpencil: -13, pencil: -13, crayon: -10.5, marker: -11, water: -16, paint: -12, eraser: -10 };
function toolIcon(t, c, rot = 35) {
  const body = {
    cpencil: `<rect x="-4" y="-2" width="8" height="26" fill="${c}" stroke="#2a2a2a"/><path d="M-4,-2 L0,-13 L4,-2 Z" fill="#f2d7ae" stroke="#2a2a2a"/><path d="M-1.6,-8.5 L0,-13 L1.6,-8.5 Z" fill="${c}"/>`,
    pencil: `<rect x="-4" y="-2" width="8" height="26" fill="#f4c430" stroke="#2a2a2a"/><rect x="-4" y="20" width="8" height="5" fill="#f19cb0" stroke="#2a2a2a"/><path d="M-4,-2 L0,-13 L4,-2 Z" fill="#f2d7ae" stroke="#2a2a2a"/><path d="M-1.6,-8.5 L0,-13 L1.6,-8.5 Z" fill="#333"/>`,
    crayon: `<path d="M-6,-4 C-6,-12 6,-12 6,-4 L6,20 L-6,20 Z" fill="${c}" stroke="#2a2a2a"/><rect x="-6" y="2" width="12" height="13" fill="#fff" stroke="#2a2a2a"/><rect x="-6" y="5" width="12" height="7" fill="${c}" opacity=".55"/>`,
    marker: `<rect x="-6" y="-2" width="12" height="24" rx="3" fill="#f3f3f3" stroke="#2a2a2a"/><rect x="-6" y="-2" width="12" height="8" rx="2" fill="${c}" stroke="#2a2a2a"/><path d="M-3,-2 L-2,-11 L2,-11 L3,-2 Z" fill="${c}" stroke="#2a2a2a"/>`,
    water: `<rect x="-2.5" y="2" width="5" height="22" fill="#c88a4a" stroke="#2a2a2a"/><rect x="-3.5" y="-3" width="7" height="6" fill="#ccc" stroke="#2a2a2a"/><path d="M-3.5,-3 C-5,-9 -2,-14 0,-16 C2,-14 5,-9 3.5,-3 Z" fill="${c}" stroke="#2a2a2a"/>`,
    paint: `<rect x="-2.5" y="4" width="5" height="20" fill="#7a4a2a" stroke="#2a2a2a"/><rect x="-5" y="-2" width="10" height="7" fill="#ccc" stroke="#2a2a2a"/><path d="M-5,-2 L-5,-11 C-2,-13 2,-13 5,-11 L5,-2 Z" fill="${c}" stroke="#2a2a2a"/>`,
    eraser: `<rect x="-7" y="-10" width="14" height="30" rx="3" fill="#fff" stroke="#2a2a2a"/><rect x="-7" y="6" width="14" height="14" rx="2" fill="#5b8fd6" stroke="#2a2a2a"/>`,
  }[t];
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><g transform="translate(20 21) rotate(${rot})" stroke-width="1.3">${body}</g></svg>`;
}
/* 스포이드: 그림에서 색을 골라 그 색으로 칠해요 */
function setPicking(v) { picking = v; if (v && typeof STAMP !== 'undefined') STAMP.setOn(false); renderTools(); if (v) toast('색을 가져올 곳을 눌러요'); }
const hex2 = n => n.toString(16).padStart(2, '0');
function pickColor(p) {
  picking = false; const X = Math.round(p[0]), Y = Math.round(p[1]), R = 3, x0 = Math.max(0, X - R), y0 = Math.max(0, Y - R), w = Math.min(S.W, X + R + 1) - x0, h = Math.min(S.H, Y + R + 1) - y0;
  if (w <= 0 || h <= 0) { renderTools(); return; }
  const c = S.cx.getImageData(x0, y0, w, h).data, l = S.line.getContext('2d').getImageData(x0, y0, w, h).data; let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < c.length; i += 4) { const a = c[i + 3] / 255, k = [0, 1, 2].map(j => (c[i + j] * a + 255 * (1 - a)) * l[i + j] / 255); r += k[0]; g += k[1]; b += k[2]; n++; }
  const hx = '#' + hex2(Math.round(r / n)) + hex2(Math.round(g / n)) + hex2(Math.round(b / n)), inPal = PAL.find(([, c2]) => c2.toLowerCase() === hx);
  color = inPal ? inPal[1] : hx; cname = inPal ? inPal[0] : '고른 색'; if (!inPal) custom = hx;
  if (tool === 'eraser') tool = 'cpencil'; savePref(); renderTools(); renderTin(); syncPanel(); updSize(); toast(inPal ? `${cname}을 골랐어요` : '이 색으로 칠할 수 있어요');
}
function renderTools() {
  const st = (typeof STAMP !== 'undefined') && STAMP.on;
  $('tools').innerHTML = ORDER.map(t => `<button class="tool${t === tool && !st && !picking ? ' sel' : ''}" data-t="${t}" aria-pressed="${t === tool && !st && !picking}">${toolIcon(t, color)}<span>${E.TOOLS[t].name}</span></button>`).join('') +
    `<button class="tool stamp${st ? ' sel' : ''}" id="bStamp" aria-pressed="${!!st}"><svg viewBox="0 0 40 40" aria-hidden="true"><rect x="14" y="5" width="12" height="15" rx="5" fill="#8a5a3c" stroke="#2a2a2a" stroke-width="1.3"/><rect x="8" y="20" width="24" height="7" rx="2" fill="#d9b48a" stroke="#2a2a2a" stroke-width="1.3"/><rect x="10" y="27" width="20" height="6" fill="#c8312b" stroke="#2a2a2a" stroke-width="1.3"/></svg><span>스탬프</span></button>` +
    `<button class="tool pick${picking ? ' sel' : ''}" id="bPick" aria-pressed="${picking}"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M27 6l7 7-4 4-2-2-11 11-5 1 1-5 11-11-2-2z" fill="#e9eef3" stroke="#2a2a2a" stroke-width="1.6" stroke-linejoin="round"/><path d="M11 28l-4 5" stroke="#2a2a2a" stroke-width="2" stroke-linecap="round"/><circle cx="7" cy="34" r="3" fill="${color}" stroke="#2a2a2a" stroke-width="1.2"/></svg><span>스포이드</span></button>`;
}
function renderTin() {
  $('tin').innerHTML = (custom ? `<button class="pc${custom === color ? ' sel' : ''}" style="--c:${custom}" data-c="${custom}" data-n="고른 색" role="option" aria-selected="${custom === color}" aria-label="스포이드로 고른 색"><span style="background-color:${custom}"></span></button>` : '') + PAL.map(([n, c]) => `<button class="pc${c === color ? ' sel' : ''}" style="--c:${c}" data-c="${c}" data-n="${n}" role="option" aria-selected="${c === color}" aria-label="${n}"><span style="background-color:${c}"></span></button>`).join('');
  $('cname').textContent = `${E.TOOLS[tool].name} · ${tool === 'eraser' ? '지우개' : cname}`;
}
$('tools').addEventListener('click', e => { const b = e.target.closest('.tool'); if (!b) return; if (b.id === 'bPick') { setPicking(!picking); return; } picking = false; if (b.id === 'bStamp') { STAMP.setOn(!STAMP.on); return; } if ((typeof STAMP !== 'undefined')) STAMP.setOn(false); tool = b.dataset.t; savePref(); renderTools(); renderTin(); syncPanel(); updSize(); });
$('tin').addEventListener('click', e => { const b = e.target.closest('.pc'); if (!b) return; picking = false; if ((typeof STAMP !== 'undefined')) STAMP.setOn(false); color = b.dataset.c; cname = b.dataset.n; if (tool === 'eraser') tool = 'cpencil'; savePref(); renderTools(); renderTin(); syncPanel(); updSize(); });
/* 굵기 보기: 슬라이더 옆 동그라미, 움직이는 동안 화면 가운데 실제 크기, 칠하는 동안 손가락 위치에 붓 크기 */
function brushPx() { return S ? E.TOOLS[tool].size * sizeMul * S.unit * T.s : 10 * sizeMul; }
function tint() { return tool === 'eraser' ? '#ffffff' : color; }
function updSize() {
  const d = Math.max(3, brushPx()), i = $('szp').firstChild, k = Math.min(34, d);
  i.style.width = i.style.height = k + 'px'; i.style.background = tint(); i.style.boxShadow = 'inset 0 0 0 1px rgba(0,0,0,.25)';
  $('szp').title = d > 34 ? '실제로는 더 커요' : '';
}
let szT = 0;
$('size').addEventListener('input', e => { sizeMul = +e.target.value; savePref(); updSize();
  const b = $('szBig'), d = Math.max(4, brushPx()); b.style.width = b.style.height = d + 'px'; b.style.background = tint() + 'aa'; b.style.display = 'block';
  clearTimeout(szT); szT = setTimeout(() => { b.style.display = 'none'; }, 900); });
const ring = $('ring');
function showRing(cx, cy) { const r = stage.getBoundingClientRect(), d = Math.max(4, brushPx()), i = ring.firstChild, ic = ring.lastChild;
  ring.style.transform = `translate(${cx - r.left}px,${cy - r.top}px)`; i.style.width = i.style.height = d + 'px';
  ring.style.display = 'block'; }
const CUR = 78; // 손에 쥔 크기 느낌으로
function ringIcon() { // 필기도구 끝이 칠해지는 점(고리 가운데)에 닿게, 오른손으로 쥔 각도로
  const ic = ring.lastChild, a = -35 * Math.PI / 180, ty = TIP[tool] || -13;
  const tx = 20 - ty * Math.sin(a), tyy = 21 + ty * Math.cos(a);
  ic.innerHTML = toolIcon(tool, color, -35); ic.style.width = ic.style.height = CUR + 'px';
  ic.style.left = (-tx / 40 * CUR) + 'px'; ic.style.top = (-tyy / 40 * CUR) + 'px'; }
function hideRing() { ring.style.display = 'none'; }
$('bClip').addEventListener('click', () => { clip = !clip; $('bClip').setAttribute('aria-pressed', clip); savePref(); toast(clip ? '선 밖으로 안 나가게 칠해요' : '자유롭게 칠해요'); });
let panelMin = false; try { panelMin = localStorage.getItem('jc-panel') === 'min'; } catch (e) {}
function syncPanel() { $('panel').classList.toggle('min', panelMin); $('bHide').setAttribute('aria-expanded', !panelMin); $('hideTxt').textContent = panelMin ? `도구 펼치기 · ${E.TOOLS[tool].name} · ${tool === 'eraser' ? '지우개' : cname}` : '도구 숨기기'; }
$('bHide').addEventListener('click', () => { panelMin = !panelMin; try { localStorage.setItem('jc-panel', panelMin ? 'min' : 'open'); } catch (e) {} syncPanel(); });
new ResizeObserver(() => { if (S) fit(); }).observe(stage);

const skIcon = '<svg viewBox="0 0 48 48" width="40" height="40" fill="none" stroke="#2a2a2a" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><rect x="9" y="10" width="30" height="32" rx="3" fill="#fff"/><path d="M14 6v8M20 6v8M26 6v8M32 6v8"/><path d="M16 33c4-7 8 2 12-5s5-3 6-1" stroke="#ff8a1f"/></svg>';
async function openBlank() {
  backTo = 'home'; const n = (await DB.all() || []).filter(w => w.kind === 'blank').length + 1;
  openEditor({ kind: 'blank', name: `스케치북 ${n}` });
}
async function openEditor(w) {
  show('editor'); $('ttl').textContent = w.name; toast('도안 준비 중…', 1200);
  await new Promise(r => setTimeout(r, 30));
  let line;
  if (w.kind === 'photo') { const img = await loadImg(URL.createObjectURL(w.line)); line = E.mk(img.width, img.height); line.getContext('2d').drawImage(img, 0, 0); }
  else if (w.kind === 'blank') { line = E.mk(1200, 1600); const lx = line.getContext('2d'); lx.fillStyle = '#fff'; lx.fillRect(0, 0, 1200, 1600); }
  else { const img = await loadImg(DOJAN_URL[w.dojan]); line = E.mk(1200, 1600); const lx = line.getContext('2d'); lx.fillStyle = '#fff'; lx.fillRect(0, 0, 1200, 1600); lx.drawImage(img, 0, 0, 1200, 1600); }
  const W = line.width, H = line.height, col = E.mk(W, H);
  if (w.color) { try { const ci = await loadImg(URL.createObjectURL(w.color)); col.getContext('2d').drawImage(ci, 0, 0, W, H); } catch (e) {} }
  S = { rec: w, id: w.id || null, W, H, line, col, cx: col.getContext('2d'), raw: E.mk(W, H), R: E.regions(line), masks: new Map(), undo: [], redo: [], unit: Math.max(W, H) / 1600, dirty: false };
  S.rx = S.raw.getContext('2d'); S.stamps = []; S.editId = null;
  for (const st of (w.stamps || [])) { try { const im = await loadImg(st.src); S.stamps.push({ ...st, id: 's' + Math.random().toString(36).slice(2, 9), img: im }); } catch (e) {} }
  view.width = W; view.height = H; view.style.width = W + 'px'; view.style.height = H + 'px';
  paperPat = vx.createPattern(E.grains().paper, 'repeat');
  draw([0, 0, W, H]); fit(); updUndo();
}
let paperPat = null;
async function closeEditor() { if ((typeof STAMP !== 'undefined')) { STAMP.commit(); STAMP.setOn(false); } await saveNow(); S = null; if (backTo === 'catView' && curCat) { show('catView'); requestAnimationFrame(() => { goSlide(carIdx, false); carFx(); }); } else if (backTo === 'worksView') openWorks(); else goHome(); if (pendingReload) location.reload(); }
$('bBack').addEventListener('click', closeEditor);

/* view transform */
let T = { x: 0, y: 0, s: 1, fit: 1 };
function applyT() { wrap.style.transform = `translate(${T.x}px,${T.y}px) scale(${T.s})`; if (typeof updSize === 'function') updSize(); if ((typeof STAMP !== 'undefined')) STAMP.place(); }
function fit() { if (!S) return; const r = stage.getBoundingClientRect(); const s = Math.min(r.width / S.W, r.height / S.H) * 0.95; T = { s, fit: s, x: (r.width - S.W * s) / 2, y: (r.height - S.H * s) / 2 }; applyT(); }
$('bFit').addEventListener('click', fit);
addEventListener('resize', () => { if (S) fit(); });
function toDoc(cx, cy) { const r = stage.getBoundingClientRect(); return [(cx - r.left - T.x) / T.s, (cy - r.top - T.y) / T.s]; }

/* drawing the screen */
let pend = null, raf = 0;
function draw(rc) { if (!pend) pend = rc.slice(); else { const x0 = Math.min(pend[0], rc[0]), y0 = Math.min(pend[1], rc[1]); pend = [x0, y0, Math.max(pend[0] + pend[2], rc[0] + rc[2]) - x0, Math.max(pend[1] + pend[3], rc[1] + rc[3]) - y0]; } if (!raf) raf = requestAnimationFrame(flush); }
function clampR(r) { const x = Math.max(0, Math.floor(r[0])), y = Math.max(0, Math.floor(r[1])), x2 = Math.min(S.W, Math.ceil(r[0] + r[2])), y2 = Math.min(S.H, Math.ceil(r[1] + r[3])); return x2 > x && y2 > y ? [x, y, x2 - x, y2 - y] : null; }
function liveTex(r) { // masked live stroke for rect r
  const [x, y, w, h] = r, c = E.mk(w, h), t = c.getContext('2d'); t.drawImage(S.raw, x, y, w, h, 0, 0, w, h);
  E.applyGrain(c, live.tool, x, y);
  if (live.mask) { t.globalCompositeOperation = 'destination-in'; t.drawImage(live.mask.c, live.mask.bx - x, live.mask.by - y); t.globalCompositeOperation = 'source-over'; }
  return c;
}
function flush() {
  raf = 0; if (!S || !pend) return; const r = clampR(pend); pend = null; if (!r) return; const [x, y, w, h] = r;
  vx.save(); vx.globalCompositeOperation = 'source-over'; vx.fillStyle = '#fff'; vx.fillRect(x, y, w, h); vx.fillStyle = paperPat; vx.fillRect(x, y, w, h);
  if (live && live.drawn) {
    const tex = liveTex(r), T2 = E.TOOLS[live.tool];
    if (live.tool === 'eraser') { const c = E.mk(w, h), t = c.getContext('2d'); t.drawImage(S.col, x, y, w, h, 0, 0, w, h); t.globalCompositeOperation = 'destination-out'; t.drawImage(tex, 0, 0); vx.drawImage(c, x, y); }
    else { vx.drawImage(S.col, x, y, w, h, x, y, w, h); vx.globalAlpha = T2.op; vx.globalCompositeOperation = T2.blend; vx.drawImage(tex, x, y); }
  } else vx.drawImage(S.col, x, y, w, h, x, y, w, h);
  vx.globalAlpha = 1; vx.globalCompositeOperation = 'multiply'; vx.drawImage(S.line, x, y, w, h, x, y, w, h); vx.restore();
  if (S.stamps.length) { vx.save(); vx.beginPath(); vx.rect(x, y, w, h); vx.clip(); drawStamps(vx, 1, S.editId); vx.restore(); }
}
/* 찍은 스탬프: 그림과 따로 떠 있어서, 다시 눌러 옮기거나 지울 수 있어요 (지우개는 스탬프를 건드리지 않아요) */
// 스탬프 색·음영: 원래 그림 대신 색을 입히거나(tint) 흰 테두리·그림자(fx)를 두른 그림을 만들어 둬요
function stampLook(st) {
  if (!st || !st.img || (!st.tint && !st.fx)) return null;
  const key = (st.tint || '') + '|' + (st.fx || '');
  if (st._lk && st._lk.key === key && st._lk.img === st.img) return st._lk;
  const im = st.img, iw = im.width || im.naturalWidth, ih = im.height || im.naturalHeight, pad = Math.round(Math.max(iw, ih) * 0.09);
  const mkc = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const sil = col => { const c = mkc(iw, ih), x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, iw, ih); return c; };
  const base = st.tint ? sil(st.tint) : im, c = mkc(iw + pad * 2, ih + pad * 2), x = c.getContext('2d');
  if (st.fx === 'halo') { const w = sil(st.tint && /^#f/i.test(st.tint) ? '#222' : '#fff'), r = pad * 0.55; for (let i = 0; i < 16; i++) { const t = i * Math.PI / 8; x.drawImage(w, pad + r * Math.cos(t), pad + r * Math.sin(t)); } }
  if (st.fx === 'shadow') { x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = pad * 0.55; x.shadowOffsetX = pad * 0.18; x.shadowOffsetY = pad * 0.28; }
  x.drawImage(base, pad, pad);
  st._lk = { key, img: im, c, sx: c.width / iw, sy: c.height / ih };
  return st._lk;
}
function drawStamps(ctx, k = 1, skip = null) {
  for (const st of S.stamps) { if (st.id === skip || !st.img) continue; const lk = stampLook(st); ctx.save(); ctx.globalCompositeOperation = lk ? 'source-over' : (st.blend || 'source-over'); ctx.translate(st.x * k, st.y * k); ctx.rotate(st.a || 0);
    if (lk) ctx.drawImage(lk.c, -st.w * lk.sx * k / 2, -st.h * lk.sy * k / 2, st.w * lk.sx * k, st.h * lk.sy * k); else ctx.drawImage(st.img, -st.w * k / 2, -st.h * k / 2, st.w * k, st.h * k); ctx.restore(); }
}
function stampRect(st) { const a = st.a || 0, e = (st.tint || st.fx) ? 1.3 : 1, bw = (st.w * Math.abs(Math.cos(a)) + st.h * Math.abs(Math.sin(a))) * e, bh = (st.w * Math.abs(Math.sin(a)) + st.h * Math.abs(Math.cos(a))) * e; return [st.x - bw / 2 - 3, st.y - bh / 2 - 3, bw + 6, bh + 6]; }
function hitStamp(p, tol = 0) { for (let i = S.stamps.length - 1; i >= 0; i--) { const st = S.stamps[i], a = -(st.a || 0), dx = p[0] - st.x, dy = p[1] - st.y, lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a); if (Math.abs(lx) <= st.w / 2 + tol && Math.abs(ly) <= st.h / 2 + tol) return st; } return null; }
const cloneStamps = () => S.stamps.map(st => ({ ...st, _lk: null }));
function stampUndo(before) { S.undo.push({ k: 'st', st: before }); if (S.undo.length > 40) S.undo.shift(); S.redo = []; updUndo(); }
function redrawAll() { draw([0, 0, S.W, S.H]); }

/* regions */
function regionAt(p) {
  const R = S.R, X = Math.round(p[0]), Y = Math.round(p[1]);
  for (let rr = 0; rr <= 8; rr += 2) for (let dy = -rr; dy <= rr; dy += 2) for (let dx = -rr; dx <= rr; dx += 2) { const x = X + dx, y = Y + dy; if (x < 0 || y < 0 || x >= R.W || y >= R.H) continue; const id = R.lab[y * R.W + x]; if (id >= 0) return id; }
  return -1;
}
function maskOf(id) { let m = S.masks.get(id); if (!m) { m = E.regionMask(S.R, id); if (S.masks.size > 60) S.masks.clear(); S.masks.set(id, m); } return m; }

/* undo */
function pushUndo(r) { const [x, y, w, h] = r; S.undo.push({ x, y, d: S.cx.getImageData(x, y, w, h) }); let px = 0; for (let i = S.undo.length - 1; i >= 0; i--) { px += S.undo[i].d ? S.undo[i].d.width * S.undo[i].d.height : 0; if (px > 16e6 || S.undo.length - i > 40) { S.undo.splice(0, i); break; } } S.redo = []; updUndo(); }
function swap(from, to) { const u = from.pop(); if (!u) return;
  if (u.k === 'st') { if (typeof STAMP !== 'undefined') STAMP.cancel(); to.push({ k: 'st', st: cloneStamps() }); S.stamps = u.st.map(st => ({ ...st })); redrawAll(); changed(); updUndo(); return; }
  to.push({ x: u.x, y: u.y, d: S.cx.getImageData(u.x, u.y, u.d.width, u.d.height) }); S.cx.putImageData(u.d, u.x, u.y); draw([u.x, u.y, u.d.width, u.d.height]); changed(); updUndo(); }
$('bUndo').addEventListener('click', () => S && swap(S.undo, S.redo));
$('bRedo').addEventListener('click', () => S && swap(S.redo, S.undo));
function updUndo() { $('bUndo').disabled = !S || !S.undo.length; $('bRedo').disabled = !S || !S.redo.length; }

/* tap fill */
function tapFill(p) {
  const id = regionAt(p); if (id < 0) return;
  const m = maskOf(id), s = E.TOOLS[tool].size * sizeMul * S.unit;
  const tex = E.fillTexture(tool, color, m.c, m.bx, m.by, s), r = clampR([m.bx, m.by, m.w, m.h]); if (!r) return;
  pushUndo(r); const T2 = E.TOOLS[tool];
  S.cx.save(); S.cx.globalAlpha = T2.op; S.cx.globalCompositeOperation = T2.blend; S.cx.drawImage(tex, m.bx, m.by); S.cx.restore();
  draw(r); changed();
}

/* strokes */
let live = null;
function startStroke(pts) {
  const s = E.TOOLS[tool].size * sizeMul * S.unit;
  live = { tool, st: E.newState(tool, tool === 'eraser' ? '#000' : color, s), s, pts: [], box: null, drawn: false, mask: null };
  if (clip) { // 처음 닿은 점들 중 가장 많이 들어간 칸 (선 위에서 시작해도 엉뚱한 칸이 안 잡히게)
    const cnt = new Map(); for (const q of pts) { const X = Math.round(q[0]), Y = Math.round(q[1]); if (X < 0 || Y < 0 || X >= S.R.W || Y >= S.R.H) continue; const l = S.R.lab[Y * S.R.W + X]; if (l >= 0) cnt.set(l, (cnt.get(l) || 0) + 1); }
    let id = -1, bc = 0; for (const [l, c] of cnt) if (c > bc) { bc = c; id = l; } if (id < 0) id = regionAt(pts[0]);
    if (id >= 0) live.mask = maskOf(id); }
  for (const p of pts) addPoint(p);
}
function isLight(c) { const h = c.replace('#', ''); if (h.length !== 6) return false; return [0, 2, 4].every(i => parseInt(h.substr(i, 2), 16) > 232); }
function grow(r) { live.box = live.box ? [Math.min(live.box[0], r[0]), Math.min(live.box[1], r[1]), Math.max(live.box[0] + live.box[2], r[0] + r[2]) - Math.min(live.box[0], r[0]), Math.max(live.box[1] + live.box[3], r[1] + r[3]) - Math.min(live.box[1], r[1])] : r; }
function addPoint(p, last = false) {
  const P = live.pts; if (P.length && !last && Math.hypot(p[0] - P[P.length - 1][0], p[1] - P[P.length - 1][1]) < 1.5 * S.unit) return;
  if (!last) P.push(p); const n = P.length; if (n < 2 && !last) return;
  E.segment(S.rx, live.st, P, Math.max(1, n - 1), last); live.drawn = true;
  const q = P.slice(Math.max(0, n - 3)), m = live.s * 1.2 + 10;
  const x0 = Math.min(...q.map(a => a[0])) - m, y0 = Math.min(...q.map(a => a[1])) - m, x1 = Math.max(...q.map(a => a[0])) + m, y1 = Math.max(...q.map(a => a[1])) + m;
  const r = [x0, y0, x1 - x0, y1 - y0]; grow(r); draw(r);
}
function endStroke(commit) { if (!live) return; const L = live;
  if (commit && L.pts.length === 1) { L.pts.push([L.pts[0][0] + 0.5, L.pts[0][1] + 0.3]); }
  if (commit && L.pts.length >= 2) addPoint(L.pts[L.pts.length - 1], true);
  const r = L.box && clampR(L.box);
  if (commit && r) {
    const tex = liveTex(r); if (L.tool === 'water') E.waterRim(tex, L.st.color);
    pushUndo(r); const T2 = E.TOOLS[L.tool], lift = L.tool === 'water' && isLight(L.st.color);
    S.cx.save(); S.cx.globalAlpha = lift ? 0.45 : T2.op; S.cx.globalCompositeOperation = lift ? 'source-over' : T2.blend; S.cx.drawImage(tex, r[0], r[1]); S.cx.restore(); changed();
  }
  if (r) S.rx.clearRect(r[0], r[1], r[2], r[3]);
  live = null; if (r) draw(r);
}

/* pointers: 한 손가락 = 칠하기, 두 손가락 = 확대/이동 */
const ptrs = new Map(); let gest = null, pinch = null, lock = false;
stage.addEventListener('pointerdown', e => {
  if (!S) return; stage.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptrs.size === 1 && !lock && picking) { gest = { x0: e.clientX, y0: e.clientY, pts: [toDoc(e.clientX, e.clientY)], started: false }; return; }
  if (ptrs.size === 1 && !lock) { gest = { x0: e.clientX, y0: e.clientY, t0: performance.now(), lt: performance.now(), lx: e.clientX, ly: e.clientY, pts: [toDoc(e.clientX, e.clientY)], started: false }; ringIcon(); showRing(e.clientX, e.clientY); }
  else if (ptrs.size === 2) {
    if (live) endStroke(false); gest = null; lock = true; hideRing();
    const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, T: { ...T } };
  }
});
stage.addEventListener('pointermove', e => {
  if (!S || !ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (picking && !pinch) { hideRing(); return; }
  if (pinch && ptrs.size >= 2) {
    const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, r = stage.getBoundingClientRect();
    const s = Math.min(T.fit * 8, Math.max(T.fit * 0.7, pinch.T.s * d / pinch.d)), k = s / pinch.T.s;
    T.s = s; T.x = (cx - r.left) - ((pinch.cx - r.left) - pinch.T.x) * k; T.y = (cy - r.top) - ((pinch.cy - r.top) - pinch.T.y) * k; applyT(); return;
  }
  if (!gest) return;
  showRing(e.clientX, e.clientY);
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  for (const ev of evs) {
    const p = toDoc(ev.clientX, ev.clientY);
    if (!gest.started) { gest.pts.push(p); if (Math.hypot(ev.clientX - gest.x0, ev.clientY - gest.y0) > 7) { gest.started = true; startStroke(gest.pts); } }
    else addPoint(p);
  }
  const now = performance.now(), sp = Math.hypot(e.clientX - gest.lx, e.clientY - gest.ly) / Math.max(1, now - gest.lt); gest.lt = now; gest.lx = e.clientX; gest.ly = e.clientY;
});
function up(e) {
  if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId); hideRing();
  if (pinch) { if (ptrs.size < 2) pinch = null; if (ptrs.size === 0) lock = false; return; }
  if (ptrs.size === 0) lock = false;
  if (!gest) return; const g = gest; gest = null;
  if (e.type === 'pointercancel') { endStroke(false); return; }
  if (picking) { pickColor(g.pts[0]); return; }
  if (!g.started) { const st = hitStamp(g.pts[0]); if (st && typeof STAMP !== 'undefined') { STAMP.edit(st); return; } } // 찍은 스탬프를 누르면 다시 고를 수 있어요
  if (g.started) endStroke(true); else { startStroke(g.pts.slice(0, 1)); endStroke(true); } // 탭은 작은 점 하나
}
stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
stage.addEventListener('wheel', e => { if (!S) return; e.preventDefault(); const r = stage.getBoundingClientRect(), s = Math.min(T.fit * 8, Math.max(T.fit * 0.7, T.s * Math.exp(-e.deltaY / 400))), k = s / T.s; T.x = (e.clientX - r.left) - (e.clientX - r.left - T.x) * k; T.y = (e.clientY - r.top) - (e.clientY - r.top - T.y) * k; T.s = s; applyT(); }, { passive: false });

/* 자동 저장 */
let saveT = 0;
function changed() { S.dirty = true; clearTimeout(saveT); saveT = setTimeout(saveNow, 1500); }
async function composite(maxSide) {
  const sc = maxSide ? Math.min(1, maxSide / Math.max(S.W, S.H)) : 1, w = Math.round(S.W * sc), h = Math.round(S.H * sc), c = E.mk(w, h), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(S.col, 0, 0, w, h); x.globalCompositeOperation = 'multiply'; x.drawImage(S.line, 0, 0, w, h); x.globalCompositeOperation = 'source-over';
  if (S.stamps.length) drawStamps(x, sc); return c;
}
async function saveNow() {
  clearTimeout(saveT); if (!S || !S.dirty) return; S.dirty = false;
  try {
    const rec = S.rec; if (!S.id) { S.id = 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
    if (rec.kind === 'photo' && !rec.line) rec.line = await blobOf(S.line);
    const out = { v: 1, id: S.id, kind: rec.kind, dojan: rec.dojan || null, name: rec.name, line: rec.kind === 'photo' ? rec.line : null, color: await blobOf(S.col), thumb: (await composite(320)).toDataURL('image/jpeg', 0.8), stamps: S.stamps.map(st => ({ src: st.src, x: st.x, y: st.y, w: st.w, h: st.h, a: st.a || 0, blend: st.blend || 'source-over', tint: st.tint || '', fx: st.fx || '' })), updated: Date.now() };
    S.rec = out; await DB.put(out);
  } catch (e) { toast('이 화면에서는 저장이 안 돼요'); }
}
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNow(); });

/* 이미지로 저장 */
// 저장 진행 표시: 누르자마자 원형 게이지가 뜨고, 끝날 때까지 다시 못 눌러요
const SAVING = (() => {
  const el = $('saving'), arc = el.querySelector('.arc'), pct = el.querySelector('.pct'), lab = el.querySelector('.lab'), C = 2 * Math.PI * 52;
  let shown = 0, target = 0, raf = 0;
  const paint = () => { arc.style.strokeDashoffset = C * (1 - shown / 100); pct.textContent = Math.round(shown) + '%'; };
  const tick = () => { shown += (target - shown) * 0.25 + (target > shown ? 0.4 : 0); if (shown > target) shown = target; paint(); raf = shown < target ? requestAnimationFrame(tick) : 0; };
  return {
    busy: false,
    start(t = '저장하는 중') { this.busy = true; shown = 0; target = 0; arc.style.strokeDasharray = C; paint(); lab.textContent = t; el.classList.remove('done'); el.hidden = false; },
    set(v) { target = Math.max(target, v); if (!raf) raf = requestAnimationFrame(tick); },
    frame: () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))),
    async done(t = '저장됐어요') { this.set(100); await new Promise(r => setTimeout(r, 260)); shown = 100; paint(); el.classList.add('done'); lab.textContent = t; await new Promise(r => setTimeout(r, 900)); el.hidden = true; this.busy = false; },
    fail(t = '저장하지 못했어요') { el.hidden = true; this.busy = false; toast(t); },
  };
})();
const readURL = blob => new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(f.result); f.onerror = rej; f.readAsDataURL(blob); });
async function saveImage(c, name) { // c: 저장할 캔버스. 진행 게이지는 이미 떠 있어요
  SAVING.set(55); await SAVING.frame();
  const blob = await blobOf(c); SAVING.set(75); await SAVING.frame();
  if (window.JejuApp && window.JejuApp.saveImage) { try { const url = await readURL(blob); SAVING.set(88); await SAVING.frame(); window.JejuApp.saveImage(url, name); await SAVING.done('사진첩에 저장됐어요'); return; } catch (e) {} }
  if (window.claude && window.claude.use) {
    try { const dl = await Promise.race([window.claude.use('downloads'), new Promise(r => setTimeout(() => r(null), 4000))]);
      if (dl) { SAVING.set(88); await dl.save({ filename: name, data: blob }); await SAVING.done(); return; } } catch (e) {}
    SAVING.fail(''); showSave(c, '그림을 길게 누르면 사진첩에 저장할 수 있어요.'); return;
  }
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); await SAVING.done('다운로드 폴더에 저장됐어요'); }
  catch (e) { SAVING.fail(''); showSave(c, '그림을 길게 누르면 사진첩에 저장할 수 있어요.'); }
}
/* 저장 모드 고르기: 그대로 / 이젤 / 테이블 / 액자 / 엽서 / 스케치북 */
const MODE = { art: null, cache: {}, cur: 'shot', job: 0, opts: null, base: null, show: { title: true, date: true, seal: true } };
try { MODE.cur = localStorage.getItem('jc-savemode') || 'shot'; Object.assign(MODE.show, JSON.parse(localStorage.getItem('jc-saveopts') || '{}')); } catch (e) {}
function modeOpts() { const b = MODE.base, sh = MODE.show; return { title: sh.title ? ($('mTitle').value.trim() || '') : '', date: sh.date ? b.date : '', seal: sh.seal ? b.seal : null }; }
function syncOpt() { $('mOpt').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', !!MODE.show[b.dataset.o] && !(b.dataset.o === 'seal' && !MODE.base.seal))); $('mTitle').hidden = !MODE.show.title; }
function optChanged() { try { localStorage.setItem('jc-saveopts', JSON.stringify(MODE.show)); } catch (e) {} MODE.opts = modeOpts(); MODE.cache = {}; syncOpt(); showMode(MODE.cur); }
$('mOpt').addEventListener('click', e => { const b = e.target.closest('button[data-o]'); if (!b) return; const k = b.dataset.o;
  if (k === 'seal' && !MODE.base.seal) { toast('내 설정에서 작가 이름이나 서명을 넣으면 낙관을 쓸 수 있어요', 3000); return; }
  MODE.show[k] = !MODE.show[k]; optChanged(); });
let titleT = 0; $('mTitle').addEventListener('input', () => { clearTimeout(titleT); titleT = setTimeout(() => { MODE.opts = modeOpts(); MODE.cache = {}; showMode(MODE.cur); }, 450); });
async function sealImg() {
  if (typeof STAMP === 'undefined') return null; const me = STAMP.me(); if (!me) return null;
  if (me.kind === 'sign' && me.sign) { try { const i = new Image(); i.src = me.sign; await i.decode(); return i; } catch (e) { return null; } }
  if (!(me.name || '').trim() && !(me.hanja || '').trim()) return null;
  try { return STAMP.seal(me, 300); } catch (e) { return null; }
}
async function modeCanvas(id) { if (!MODE.cache[id]) MODE.cache[id] = SAVEFX.render(id, MODE.art, MODE.opts); return MODE.cache[id]; }
async function showMode(id) {
  MODE.cur = id; try { localStorage.setItem('jc-savemode', id); } catch (e) {}
  $('mRow').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === id));
  const job = ++MODE.job; $('mWait').classList.add('on');
  try { const c = await modeCanvas(id); if (job !== MODE.job) return; const sc = Math.min(1, 900 / Math.max(c.width, c.height)), t = E.mk(Math.round(c.width * sc), Math.round(c.height * sc)); t.getContext('2d').drawImage(c, 0, 0, t.width, t.height); $('mPrev').src = t.toDataURL('image/jpeg', .85); }
  catch (e) { delete MODE.cache[id]; if (job === MODE.job) toast('이 모습은 지금 만들 수 없어요. 인터넷 연결을 확인해 주세요'); }
  if (job === MODE.job) $('mWait').classList.remove('on');
}
$('bSave').addEventListener('click', async () => {
  if (!S || SAVING.busy || !$('modeSheet').hidden) return;
  if ((typeof STAMP !== 'undefined')) STAMP.commit(); saveNow();
  MODE.art = await composite(); MODE.cache = {};
  const d = new Date(), me = (typeof STAMP !== 'undefined') ? STAMP.me() : null;
  MODE.base = { date: `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}`, seal: await sealImg() };
  $('mTitle').value = S.rec.name || ''; MODE.opts = modeOpts(); syncOpt();
  const th = MODE.art, tc = E.mk(124, Math.round(124 * th.height / th.width)); tc.getContext('2d').drawImage(th, 0, 0, tc.width, tc.height); const artThumb = tc.toDataURL('image/jpeg', .8);
  $('mRow').innerHTML = SAVEFX.MODES.map(m => `<button data-m="${m.id}" aria-pressed="false"${m.season ? ' class="season"' : ''}><span class="mt"><img src="${m.id === 'shot' ? artThumb : SAVEFX.thumb(m.id)}" alt="">${m.season ? `<i>${m.season}</i>` : ''}</span>${m.name}</button>`).join('');
  if (!SAVEFX.MODES.some(m => m.id === MODE.cur)) MODE.cur = 'shot';
  $('mPrev').removeAttribute('src'); $('modeSheet').hidden = false; showMode(MODE.cur);
});
$('mRow').addEventListener('click', e => { const b = e.target.closest('button[data-m]'); if (b) showMode(b.dataset.m); });
$('mClose').addEventListener('click', () => { $('modeSheet').hidden = true; MODE.job++; });
$('mGo').addEventListener('click', async () => {
  if (!S || SAVING.busy) return; clearTimeout(titleT); const o = modeOpts(); if (o.title !== MODE.opts.title) { MODE.opts = o; MODE.cache = {}; }
  const id = MODE.cur, nm = (SAVEFX.MODES.find(m => m.id === id) || {}).name || '';
  $('modeSheet').hidden = true; SAVING.start(); SAVING.set(15); await SAVING.frame();
  try { const c = await modeCanvas(id); SAVING.set(40);
    await saveImage(c, `컬러링_${S.rec.name}_${new Date().toISOString().slice(0, 10)}${id === 'shot' ? '' : '_' + nm}.png`); }
  catch (e) { SAVING.fail(); }
});
function showSave(c, msg) { $('saveMsg').textContent = msg; $('saveImg').src = c.toDataURL('image/png'); $('saveSheet').hidden = false; }
$('saveClose').addEventListener('click', () => { $('saveSheet').hidden = true; });

/* 사진 도안 */
let pImg = null, pLine = null, pSess = null, pRun = 0;
function openPhoto() { $('photoSheet').hidden = false; $('pBody').hidden = true; $('pMsg').textContent = ''; $('pClose').hidden = false; }
function closePhoto() { $('photoSheet').hidden = true; $('pFile').value = ''; if (pSess) { pSess.close(); pSess = null; } pRun++; }
$('pClose').addEventListener('click', closePhoto); $('pCancel').addEventListener('click', closePhoto);
$('pFile').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  try { pImg = await PHOTO.open(f); } catch (err) { $('pMsg').textContent = /hei[cf]/i.test(f.type + f.name) ? '이 사진 형식(HEIC)은 열 수 없어요. 카메라 설정에서 JPG로 바꾸거나, 사진을 캡처해서 골라 주세요.' : '이 사진은 열 수 없어요. 다른 사진을 골라 주세요.'; return; }
  $('pBody').hidden = false; $('pClose').hidden = true; pAiLine = null; pTraceLine = null; pLine = null; setPMode('trace'); runPhoto();
});
async function runPhoto() {
  if (!pImg) return; const my = ++pRun; if (pSess) { pSess.close(); pSess = null; }
  $('pGo').disabled = true; $('pDet').disabled = true; $('pMsg').textContent = '사진을 살펴보는 중…';
  const pv = $('pPrev'); pv.getContext('2d').clearRect(0, 0, pv.width, pv.height);
  try { const s = await PHOTO.prepare(pImg, p => { if (my === pRun) $('pMsg').textContent = `물체 윤곽을 찾는 중… ${Math.round(p * 100)}%`; }); if (my !== pRun) { s.close(); return; } pSess = s; }
  catch (err) { if (my === pRun) $('pMsg').textContent = '도안을 만들지 못했어요. 처음 한 번은 인터넷이 연결돼 있어야 해요. 다시 골라 주세요.'; return; }
  $('pDet').disabled = false; await redrawPhoto();
}
let pBusy = false, pAgain = false;
async function redrawPhoto() {
  if (!pSess) return; if (pBusy) { pAgain = true; return; } pBusy = true;
  try { do { pAgain = false; const c = await pSess.draw(+$('pDet').value / 100); if (c) { pTraceLine = c; if (pMode !== 'trace') continue; pLine = c; const pv = $('pPrev'); pv.width = c.width / 2; pv.height = c.height / 2; pv.getContext('2d').drawImage(c, 0, 0, pv.width, pv.height); } } while (pAgain && pSess); }
  catch (e) { $('pMsg').textContent = '선을 그리지 못했어요. 사진을 다시 골라 주세요.'; }
  pBusy = false; if (pLine && pMode === 'trace') { $('pMsg').textContent = '막대를 왼쪽으로 밀면 큰 윤곽만, 오른쪽으로 밀면 더 자세해져요.'; $('pGo').disabled = false; }
}
$('pDet').addEventListener('input', redrawPhoto);
let pMode = 'trace', pAiLv = 2, pAiLine = null, pTraceLine = null;
function setPMode(m) { pMode = m; [...$('pMode').children].forEach(b => b.classList.toggle('sel', b.dataset.m === m)); $('pAi').hidden = m !== 'ai'; $('pTrace').hidden = m !== 'trace';
  const show = c => { const pv = $('pPrev'); if (!c) { pv.width = 1; pv.height = 1; return; } pv.width = c.width / 2; pv.height = c.height / 2; pv.getContext('2d').drawImage(c, 0, 0, pv.width, pv.height); };
  if (m === 'ai') { if (pLine && pLine !== pAiLine) pTraceLine = pLine; pLine = pAiLine; show(pAiLine); $('pGo').disabled = !pAiLine; $('pMsg').textContent = pAiLine ? '마음에 들면 아래 버튼을 눌러요.' : (typeof STAMP !== 'undefined' && STAMP.me().gemini ? '단계를 고르고 일러스트로 바꾸기를 눌러요.' : '먼저 내 설정에 Gemini API 키를 넣어 주세요.'); }
  else { pLine = pTraceLine || pLine; show(pLine); $('pGo').disabled = !pLine; $('pMsg').textContent = pLine ? '막대를 왼쪽으로 밀면 큰 윤곽만, 오른쪽으로 밀면 더 자세해져요.' : ''; } }
$('pMode').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setPMode(b.dataset.m); });
$('pAiLv').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; pAiLv = +b.dataset.l; [...$('pAiLv').children].forEach(x => x.classList.toggle('sel', x === b)); });
let pAiBusy = false;
$('pAiGo').addEventListener('click', async () => {
  if (!pImg || pAiBusy) return; const key = typeof STAMP !== 'undefined' ? STAMP.me().gemini : '';
  if (!key) { $('pMsg').textContent = '먼저 내 설정에 Gemini API 키를 넣어 주세요.'; STAMP.openMe(); return; }
  pAiBusy = true; $('pAiGo').disabled = true; $('pGo').disabled = true; const my = pRun;
  try {
    const r = await PHOTO.illustrate(pImg, { key, level: pAiLv, onStep: s => { $('pMsg').textContent = s === 'send' ? 'Gemini가 일러스트로 그리는 중… (10~30초)' : '칠할 칸이 닫히게 선을 정리하는 중…'; } });
    if (my !== pRun) return; pAiLine = r.draw(1600); if (pMode === 'ai') setPMode('ai');
  } catch (e) {
    const st = e.status, msg = String(e.message || '');
    $('pMsg').textContent = st === 'nokey' ? '먼저 내 설정에 Gemini API 키를 넣어 주세요.'
      : (st === 400 && /key|API_KEY/i.test(msg)) || st === 401 || st === 403 ? 'API 키가 맞지 않거나 이 키로는 그림 AI를 쓸 수 없어요. 내 설정에서 키를 확인해 주세요.'
      : st === 429 ? 'Gemini 사용 한도에 걸렸어요. 잠시 뒤에 다시 하거나, Google AI Studio에서 결제 설정을 확인해 주세요.'
      : st === 'noimage' ? 'Gemini가 그림을 보내지 않았어요. 다시 눌러 보거나 다른 사진으로 해 주세요.'
      : !navigator.onLine ? '인터넷 연결이 필요해요.' : `일러스트로 바꾸지 못했어요. (${msg.slice(0, 80)})`;
  } finally { pAiBusy = false; $('pAiGo').disabled = false; }
});
$('pGo').addEventListener('click', async () => {
  if (!pLine) return; const line = await blobOf(pLine); closePhoto(); pLine = null;
  const n = (await DB.all() || []).filter(w => w.kind === 'photo').length + 1;
  openEditor({ kind: 'photo', name: `내 사진 도안 ${n}`, line });
});

/* 앱 설치/업데이트: 새 버전이 오면 바로 적용 */
// 릴리스노트: 새 버전을 올릴 때 맨 위에 한 줄 추가해요 (최신이 맨 위, x.y.0 은 굵게)
const RELEASES = [
  ["1.10.1", "12월 20일", "스탬프 색(6가지)과 음영(테두리·그림자) 바꾸기, 찍은 스탬프도 다시 눌러 바꾸기"],
  ["1.10.0", "12월 20일", "애플 느낌 디자인: 그룹 목록 첫 화면, 겨울 시즌 큰 카드, 반투명 막대·도구판, 다크 모드 정리"],
  ["1.9.4", "12월 20일", "겨울 시즌에 하르방 가족의 크리스마스 도안 추가, 새해 일출 도안 막대·손 최종 모양 반영"],
  ["1.9.3", "12월 20일", "첫 화면 맨 아래에 릴리스노트 추가"],
  ["1.9.2", "12월 20일", "새해 일출 도안: 막대를 '복' 글자에 다시 잇고, 글자와 막대는 따로 칠하게"],
  ["1.9.1", "12월 20일", "새해 일출 도안: '복' 글자와 막대 칸 나누기"],
  ["1.9.0", "12월 20일", "새해 일출 도안: 막대를 손가락으로 쥔 모양으로, 소매 시보리 다시 그림"],
  ["1.8.9", "12월 20일", "새해 일출 도안: 검지 선 정리"],
  ["1.8.8", "12월 20일", "새해 일출 도안: 손가락 끝 선 정리 (손톱은 엄지만)"],
  ["1.8.7", "12월 20일", "겨울 시즌에 새해 일출 도안 추가"],
  ["1.8.6", "12월 20일", "겨울 저장 모드 6가지 (촛불 테이블·창가 캔버스·커피와 니트 추가)"],
  ["1.8.5", "12월 19일", "겨울 저장 모드 사진 교체 (눈 오는 창가·니트 담요·겨울 테이블)"],
  ["1.8.4", "12월 19일", "겨울 저장 모드 사진 교체"],
  ["1.8.3", "12월 19일", "겨울 시즌 저장 모드 3가지 추가"],
  ["1.8.2", "12월 19일", "저장 모드에서 문구·날짜·낙관 켜고 끄기, 문구 직접 쓰기"],
  ["1.8.1", "12월 19일", "찍은 스탬프를 다시 눌러 옮기기·크기·회전·지우기, 스포이드로 색 고르기"],
  ["1.8.0", "12월 19일", "겨울 시즌 카테고리 (도안 8장)"],
  ["1.7.1", "12월 19일", "저장 모드 배경을 템플릿 사진으로 교체, 제주 창가 추가"],
  ["1.7.0", "12월 19일", "완성본 저장 모드 (그대로·이젤·테이블·액자·엽서·스케치북)"],
  ["1.6.3", "12월 19일", "스탬프 회전"],
  ["1.6.2", "12월 19일", "저장할 때 % 게이지, 여러 번 눌러도 한 장만 저장"],
  ["1.6.1", "12월 19일", "제주에 목장 산책, 비양도 노을 도안 추가"],
  ["1.6.0", "12월 19일", "내 사진을 일러스트 도안으로 바꾸기 (Gemini, 키는 내 설정에)"],
  ["1.5.2", "12월 19일", "제주에 한라산이 보이는 집 도안 추가"],
  ["1.5.1", "12월 19일", "사진 도안 선 따기 개선"],
  ["1.5.0", "12월 19일", "낙관·날짜·이모티콘 스탬프, 내 설정 (작가 이름, 도장, 손글씨 서명)"],
  ["1.4.0", "12월 19일", "동물·풍경·아트·명화 카테고리와 도안 48장, 빈 스케치북, 사진 도안 자세함 조절"],
  ["1.3.0", "12월 19일", "사진 도안 선 따기 개선, 필기도구 굵기 미리보기"],
  ["1.2.0", "12월 19일", "새 버전이 바로 적용되게, 사진 도안 새 방식, 덧칠로 칠하기"],
  ["1.1.0", "12월 19일", "앱 이름 컬러링, 첫 화면 메뉴·카테고리 넘기기·이어하기, 필기도구 숨기기"],
  ["1.0.0", "12월 19일", "첫 버전: 제주 도안, 필기도구 7가지, 48색, 내 사진으로 도안 만들기"],
];
$('ver').textContent = `버전 ${APP_VERSION} · ${RELEASES[0][1]}`;
$('rnLink').addEventListener('click', e => {
  e.preventDefault(); const ul = $('rnList');
  if (!ul.children.length) for (const [v, d, t] of RELEASES) {
    const li = document.createElement('li'); if (/\.0$/.test(v)) li.className = 'major';
    const b = document.createElement('b'); b.textContent = v; const sp = document.createElement('span'); sp.textContent = d;
    const p = document.createElement('p'); p.textContent = t; li.append(b, sp, p); ul.append(li);
  }
  $('rnSheet').hidden = false;
});
$('rnClose').addEventListener('click', () => { $('rnSheet').hidden = true; });
$('rnSheet').addEventListener('click', e => { if (e.target.id === 'rnSheet') $('rnSheet').hidden = true; });
let pendingReload = false;
if ('serviceWorker' in navigator && !(window.claude)) {
  const hadSW = !!navigator.serviceWorker.controller; let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadSW || reloaded) return; reloaded = true;
    if (S) { saveNow(); toast('새 버전이 왔어요. 처음 화면으로 돌아가면 적용돼요', 4000); pendingReload = true; } else location.reload();
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => { reg.update().catch(() => {}); setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000); }).catch(() => {});
}

show('home'); renderHome(); renderTools(); renderTin(); syncPanel();
$('size').value = sizeMul; $('bClip').setAttribute('aria-pressed', clip);
// 안드로이드 앱(APK)에서 뒤로 가기·저장
window.__appBack = () => { if (!$('rnSheet').hidden) { $('rnSheet').hidden = true; return true; } if (!$('meSheet').hidden) { $('meSheet').hidden = true; return true; } if (!$('saveSheet').hidden) { $('saveSheet').hidden = true; return true; } if (!$('modeSheet').hidden) { $('modeSheet').hidden = true; MODE.job++; return true; } if (!$('photoSheet').hidden) { closePhoto(); return true; } if (S) { closeEditor(); return true; } if ($('home').hidden) { goHome(); return true; } return false; };
window.__appSave = () => { saveNow(); };
window.__app = { openEditor, tapFill: p => tapFill(p), get S() { return S; } };
// 스탬프(stamp.js)에서 쓰는 것들
window.APPX = { get S() { return S; }, get T() { return T; }, stage, toDoc, clampR, pushUndo, draw, changed, toast, renderTools, applyT, hitStamp, stampRect, cloneStamps, stampUndo, stampLook };
}
