/* 사진 → 윤곽선. TEED(MIT, xavysp/TEED) 모델을 순수 자바스크립트로 실행.
   Worker로 실행: postMessage({rgb:Float32Array(HxWx3 BGR-mean), w, h, level}) */
'use strict';
const MAN = [["block_1.conv1.weight",[16,3,3,3],0],["block_1.conv1.bias",[16],432],["block_1.conv2.weight",[16,16,3,3],448],["block_1.conv2.bias",[16],2752],["block_2.conv1.weight",[32,16,3,3],2768],["block_2.conv1.bias",[32],7376],["block_2.conv2.weight",[32,32,3,3],7408],["block_2.conv2.bias",[32],16624],["dblock_3.denselayer1.conv1.weight",[48,32,3,3],16656],["dblock_3.denselayer1.conv1.bias",[48],30480],["dblock_3.denselayer1.conv2.weight",[48,48,3,3],30528],["dblock_3.denselayer1.conv2.bias",[48],51264],["side_1.conv.weight",[32,16,1,1],51312],["side_1.conv.bias",[32],51824],["pre_dense_3.conv.weight",[48,32,1,1],51856],["pre_dense_3.conv.bias",[48],53392],["up_block_1.features.0.weight",[1,16,1,1],53440],["up_block_1.features.0.bias",[1],53456],["up_block_1.features.2.weight",[1,1,2,2],53457],["up_block_1.features.2.bias",[1],53461],["up_block_2.features.0.weight",[1,32,1,1],53462],["up_block_2.features.0.bias",[1],53494],["up_block_2.features.2.weight",[1,1,2,2],53495],["up_block_2.features.2.bias",[1],53499],["up_block_3.features.0.weight",[16,48,1,1],53500],["up_block_3.features.0.bias",[16],54268],["up_block_3.features.2.weight",[16,16,4,4],54284],["up_block_3.features.2.bias",[16],58380],["up_block_3.features.3.weight",[1,16,1,1],58396],["up_block_3.features.3.bias",[1],58412],["up_block_3.features.5.weight",[1,1,4,4],58413],["up_block_3.features.5.bias",[1],58429],["block_cat.DWconv1.weight",[24,1,3,3],58430],["block_cat.DWconv1.bias",[24],58646],["block_cat.DWconv2.weight",[24,1,3,3],58670],["block_cat.DWconv2.bias",[24],58886]];
let W = null;
function wt(n){ const m = MAN.find(e=>e[0]===n); const sz = m[1].reduce((a,b)=>a*b,1); return W.subarray(m[2], m[2]+sz); }
const sm = x => x*Math.tanh(Math.log(1+1/(1+Math.exp(-x))));
function act(a){ for(let i=0;i<a.length;i++) a[i]=sm(a[i]); return a; }
// conv2d: x [C,H,Wd], weight [O, C/g, k, k]
function conv(x,C,H,Wd,wn,O,k,st,pad,g){
  const w=wt(wn+'.weight'), b=wt(wn+'.bias');
  const Ho=Math.floor((H+2*pad-k)/st)+1, Wo=Math.floor((Wd+2*pad-k)/st)+1;
  const y=new Float32Array(O*Ho*Wo); const cg=C/g, og=O/g;
  for(let o=0;o<O;o++){
    const yo=y.subarray(o*Ho*Wo,(o+1)*Ho*Wo); yo.fill(b[o]);
    const gi=Math.floor(o/og);
    for(let ci=0;ci<cg;ci++){
      const c=gi*cg+ci, xc=x.subarray(c*H*Wd,(c+1)*H*Wd);
      for(let ky=0;ky<k;ky++) for(let kx=0;kx<k;kx++){
        const wv=w[((o*cg+ci)*k+ky)*k+kx]; if(wv===0) continue;
        // valid ox: 0<= ox*st+kx-pad < Wd
        const ox0=Math.max(0,Math.ceil((pad-kx)/st)), ox1=Math.min(Wo-1,Math.floor((Wd-1+pad-kx)/st));
        if(ox1<ox0) continue;
        for(let oy=0;oy<Ho;oy++){
          const iy=oy*st+ky-pad; if(iy<0||iy>=H) continue;
          const ro=oy*Wo, ri=iy*Wd+kx-pad;
          if(st===1){ for(let ox=ox0;ox<=ox1;ox++) yo[ro+ox]+=wv*xc[ri+ox]; }
          else { for(let ox=ox0;ox<=ox1;ox++) yo[ro+ox]+=wv*xc[ri+ox*st]; }
        }
      }
    }
  }
  return [y,O,Ho,Wo];
}
// conv transpose, weight [Cin, Cout, k, k], stride 2
function convT(x,C,H,Wd,wn,O,k,pad){
  const w=wt(wn+'.weight'), b=wt(wn+'.bias'); const st=2;
  const Ho=(H-1)*st-2*pad+k, Wo=(Wd-1)*st-2*pad+k;
  const y=new Float32Array(O*Ho*Wo);
  for(let o=0;o<O;o++) y.subarray(o*Ho*Wo,(o+1)*Ho*Wo).fill(b[o]);
  for(let c=0;c<C;c++){ const xc=x.subarray(c*H*Wd,(c+1)*H*Wd);
    for(let o=0;o<O;o++){ const yo=y.subarray(o*Ho*Wo,(o+1)*Ho*Wo);
      for(let ky=0;ky<k;ky++) for(let kx=0;kx<k;kx++){ const wv=w[((c*O+o)*k+ky)*k+kx];
        for(let iy=0;iy<H;iy++){ const oy=iy*st+ky-pad; if(oy<0||oy>=Ho) continue; const ro=oy*Wo, ri=iy*Wd;
          for(let ix=0;ix<Wd;ix++){ const ox=ix*st+kx-pad; if(ox>=0&&ox<Wo) yo[ro+ox]+=wv*xc[ri+ix]; } } } } }
  return [y,O,Ho,Wo];
}
function maxpool(x,C,H,Wd){ const Ho=Math.floor((H+2-3)/2)+1, Wo=Math.floor((Wd+2-3)/2)+1; const y=new Float32Array(C*Ho*Wo);
  for(let c=0;c<C;c++) for(let oy=0;oy<Ho;oy++) for(let ox=0;ox<Wo;ox++){ let m=-Infinity;
    for(let ky=0;ky<3;ky++){ const iy=oy*2+ky-1; if(iy<0||iy>=H) continue; for(let kx=0;kx<3;kx++){ const ix=ox*2+kx-1; if(ix<0||ix>=Wd) continue; const v=x[(c*H+iy)*Wd+ix]; if(v>m) m=v; } }
    y[(c*Ho+oy)*Wo+ox]=m; }
  return [y,C,Ho,Wo];
}
function up(x,C,H,Wd,name,n){ // UpConvBlock
  const pads=[0,0,1,3,7]; let t=[x,C,H,Wd];
  for(let i=0;i<n;i++){ const o=i===n-1?1:16;
    t=conv(t[0],t[1],t[2],t[3],`${name}.features.${i*3}`,o,1,1,0,1); act(t[0]);
    t=convT(t[0],t[1],t[2],t[3],`${name}.features.${i*3+2}`,o,2**n,pads[n]); }
  return t;
}
function conv3(x,C,H,Wd,wn,O,pad){ // 3x3 stride1 groups1 fast path
  const w=wt(wn+'.weight'), b=wt(wn+'.bias'); const Hp=H+2*pad, Wp=Wd+2*pad, Ho=Hp-2, Wo=Wp-2;
  const xp=new Float32Array(C*Hp*Wp);
  for(let c=0;c<C;c++) for(let y=0;y<H;y++) xp.set(x.subarray((c*H+y)*Wd,(c*H+y+1)*Wd),(c*Hp+y+pad)*Wp+pad);
  const y=new Float32Array(O*Ho*Wo);
  for(let o=0;o<O;o++){ const yb=o*Ho*Wo; for(let i=0;i<Ho*Wo;i++) y[yb+i]=b[o];
    for(let c=0;c<C;c++){ const k=(o*C+c)*9;
      const w0=w[k],w1=w[k+1],w2=w[k+2],w3=w[k+3],w4=w[k+4],w5=w[k+5],w6=w[k+6],w7=w[k+7],w8=w[k+8];
      const cb=c*Hp*Wp;
      for(let oy=0;oy<Ho;oy++){ let r0=cb+oy*Wp, r1=r0+Wp, r2=r1+Wp, ro=yb+oy*Wo;
        for(let ox=0;ox<Wo;ox++,r0++,r1++,r2++){
          y[ro+ox]+=w0*xp[r0]+w1*xp[r0+1]+w2*xp[r0+2]+w3*xp[r1]+w4*xp[r1+1]+w5*xp[r1+2]+w6*xp[r2]+w7*xp[r2+1]+w8*xp[r2+2]; } } } }
  return [y,O,Ho,Wo];
}
function teed(x,H,Wd,prog){
  let b1=conv(x,3,H,Wd,'block_1.conv1',16,3,2,1,1); act(b1[0]); b1=conv3(...b1,'block_1.conv2',16,1); act(b1[0]); prog(.2);
  const b1s=conv(...b1,'side_1.conv',32,1,2,0,1);
  let b2=conv3(...b1,'block_2.conv1',32,1); act(b2[0]); b2=conv3(...b2,'block_2.conv2',32,1); prog(.5);
  const b2d=maxpool(...b2); const add=new Float32Array(b2d[0]); for(let i=0;i<add.length;i++) add[i]+=b1s[0][i];
  const pre=conv(...b2d,'pre_dense_3.conv',48,1,1,0,1);
  act(add); let d=conv3(add,32,b2d[2],b2d[3],'dblock_3.denselayer1.conv1',48,2); act(d[0]);
  d=conv3(...d,'dblock_3.denselayer1.conv2',48,0); for(let i=0;i<d[0].length;i++) d[0][i]=0.5*(d[0][i]+pre[0][i]); prog(.75);
  const o1=up(...b1,'up_block_1',1), o2=up(...b2,'up_block_2',1), o3=up(...d,'up_block_3',2);
  const N=H*Wd, cat=new Float32Array(3*N); cat.set(o1[0],0); cat.set(o2[0],N); cat.set(o3[0],2*N);
  act(cat); const a=conv(cat,3,H,Wd,'block_cat.DWconv1',24,3,1,1,3)[0];
  const a2=new Float32Array(a); act(a2); const bb=conv(a2,24,H,Wd,'block_cat.DWconv2',24,3,1,1,24)[0];
  const out=new Float32Array(N); for(let c=0;c<24;c++) for(let i=0;i<N;i++) out[i]+=a[c*N+i]+bb[c*N+i];
  for(let i=0;i<N;i++){ const s=1/(1+Math.exp(-sm(out[i]))); out[i]=Math.max(0,(s-0.43782)/0.56218); }
  prog(.9); return out;
}
self.LINEART = { teed, setWeights(buf){ W=new Float32Array(buf); } };

// ---------- 앞뒤 처리 ----------

function bilateral(R, G, B, w, h, r, ss, sr) {
  const N = w * h, oR = new Float32Array(N), oG = new Float32Array(N), oB = new Float32Array(N);
  const sw = []; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const g = Math.exp(-(dx * dx + dy * dy) / (2 * ss * ss)); if (g > .02) sw.push(dx, dy, g); }
  const rt = new Float32Array(2048); for (let i = 0; i < 2048; i++) rt[i] = Math.exp(-(i * 32) / (2 * sr * sr));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, r0 = R[i], g0 = G[i], b0 = B[i]; let s = 0, a = 0, b = 0, c = 0;
    for (let k = 0; k < sw.length; k += 3) { const xx = x + sw[k], yy = y + sw[k + 1]; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const j = yy * w + xx;
      const dr = R[j] - r0, dg = G[j] - g0, db = B[j] - b0, q = sw[k + 2] * rt[Math.min(2047, ((dr * dr + dg * dg + db * db) / 32) | 0)];
      s += q; a += q * R[j]; b += q * G[j]; c += q * B[j]; }
    oR[i] = a / s; oG[i] = b / s; oB[i] = c / s;
  }
  return [oR, oG, oB];
}
const NB = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
function hysteresis(e, w, h, hi, lo) {
  const N = w * h, m = new Uint8Array(N), st = [];
  for (let i = 0; i < N; i++) if (e[i] >= hi) { m[i] = 1; st.push(i); }
  while (st.length) { const i = st.pop(), x = i % w, y = (i / w) | 0;
    for (const [dx, dy] of NB) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const j = yy * w + xx; if (!m[j] && e[j] >= lo) { m[j] = 1; st.push(j); } } }
  return m;
}
function thin(m, w, h) { // Zhang-Suen
  let ch = true; const del = [];
  const P = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? 0 : m[y * w + x];
  while (ch) { ch = false;
    for (let pass = 0; pass < 2; pass++) { del.length = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!m[y * w + x]) continue;
        const p2 = P(x, y - 1), p3 = P(x + 1, y - 1), p4 = P(x + 1, y), p5 = P(x + 1, y + 1), p6 = P(x, y + 1), p7 = P(x - 1, y + 1), p8 = P(x - 1, y), p9 = P(x - 1, y - 1);
        const B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9; if (B < 2 || B > 6) continue;
        const A = (!p2 && p3) + (!p3 && p4) + (!p4 && p5) + (!p5 && p6) + (!p6 && p7) + (!p7 && p8) + (!p8 && p9) + (!p9 && p2); if (A !== 1) continue;
        if (pass === 0 ? (p2 * p4 * p6 || p4 * p6 * p8) : (p2 * p4 * p8 || p2 * p6 * p8)) continue;
        del.push(y * w + x); }
      if (del.length) { ch = true; for (const i of del) m[i] = 0; } } }
  return m;
}
function trace(m, w, h) { // 뼈대 → 선 조각들 (점 번호 배열)
  const deg = new Uint8Array(w * h), nb = i => { const x = i % w, y = (i / w) | 0, o = []; for (const [dx, dy] of NB) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && m[yy * w + xx]) o.push(yy * w + xx); } return o; };
  for (let i = 0; i < w * h; i++) if (m[i]) deg[i] = nb(i).length;
  const seen = new Uint8Array(w * h), out = [], pair = new Set();
  const walk = (a, b) => { const c = [a, b]; let prev = a, cur = b;
    while (deg[cur] === 2 && !seen[cur]) { seen[cur] = 1; const n = nb(cur).filter(j => j !== prev); if (!n.length) break; prev = cur; cur = n[0]; c.push(cur); if (cur === a) break; }
    return c; };
  for (let i = 0; i < w * h; i++) { if (!m[i] || deg[i] === 2) continue; seen[i] = 1;
    if (deg[i] === 0) continue;
    for (const j of nb(i)) { if (deg[j] === 2 && seen[j]) continue; if (deg[j] !== 2) { const k = Math.min(i, j) + ',' + Math.max(i, j); if (pair.has(k)) continue; pair.add(k); out.push([i, j]); continue; }
      out.push(walk(i, j)); } }
  for (let i = 0; i < w * h; i++) if (m[i] && deg[i] === 2 && !seen[i]) { seen[i] = 1; const n = nb(i); const c = walk(i, n[0]); out.push(c); }
  return { chains: out, deg };
}
// 끝점: 고리 둘레에서 선이 한 번만 이어지는 점
function isEnd(m, w, h, i) {
  const x = i % w, y = (i / w) | 0; let B = 0, A = 0, prev = 0, first = -1;
  for (let k = 0; k < 8; k++) { const [dx, dy] = NB[k], xx = x + dx, yy = y + dy, v = (xx >= 0 && yy >= 0 && xx < w && yy < h && m[yy * w + xx]) ? 1 : 0;
    if (k === 0) first = v; else if (!prev && v) A++; prev = v; B += v; }
  if (!prev && first) A++;
  return B === 0 || (A === 1 && B <= 3);
}
function pruneEnds(m, w, h) { // 끝이 열린 가지를 모두 지워서 닫힌 선만 남겨요
  let q = []; for (let i = 0; i < w * h; i++) if (m[i] && isEnd(m, w, h, i)) q.push(i);
  while (q.length) { const nq = [];
    for (const i of q) { if (!m[i] || !isEnd(m, w, h, i)) continue; m[i] = 0; const x = i % w, y = (i / w) | 0;
      for (const [dx, dy] of NB) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && m[yy * w + xx]) nq.push(yy * w + xx); } }
    q = nq; }
}
function drawSeg(m, w, h, x0, y0, x1, y1) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0; for (let k = 0; k <= n; k++) { const t = n ? k / n : 0, x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t); if (x >= 0 && y >= 0 && x < w && y < h) m[y * w + x] = 1; } }
function link(m, w, h, R) { // 끊긴 끝을 가까운 선이나 테두리에 이어요
  const ends = []; for (let i = 0; i < w * h; i++) if (m[i] && isEnd(m, w, h, i)) ends.push(i);
  const dist = new Int32Array(w * h).fill(-1), segs = [];
  for (const p of ends) {
    // 자기 선을 따라 2R 안쪽 점들 (제외 대상) + 방향
    const own = [p]; dist[p] = 0; let sx = 0, sy = 0, sn = 0;
    for (let qi = 0; qi < own.length; qi++) { const i = own[qi], d = dist[i]; if (d >= R * 2) continue; const x = i % w, y = (i / w) | 0;
      if (d > 0 && d <= 6) { sx += x; sy += y; sn++; }
      for (const [dx, dy] of NB) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const j = yy * w + xx; if (m[j] && dist[j] < 0) { dist[j] = d + 1; own.push(j); } } }
    const px = p % w, py = (p / w) | 0; let dx = 0, dy = 0; if (sn) { dx = px - sx / sn; dy = py - sy / sn; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; }
    let best = null, bs = 1e9;
    for (let yy = Math.max(0, py - R); yy <= Math.min(h - 1, py + R); yy++) for (let xx = Math.max(0, px - R); xx <= Math.min(w - 1, px + R); xx++) {
      const q = yy * w + xx; if (!m[q] || dist[q] >= 0) continue; const vx = xx - px, vy = yy - py, d = Math.hypot(vx, vy); if (d > R) continue;
      const cos = sn ? (vx * dx + vy * dy) / d : 1; if (cos < (d < R * .45 ? -.3 : .25)) continue; const sc = d * (1.7 - cos); if (sc < bs) { bs = sc; best = [xx, yy]; } }
    for (const [d, bx, by] of [[px, 0, py], [w - 1 - px, w - 1, py], [py, px, 0], [h - 1 - py, px, h - 1]]) {
      if (d > R) continue; const vx = bx - px, vy = by - py, l = Math.hypot(vx, vy) || 1, cos = sn ? (vx * dx + vy * dy) / l : 1; if (cos < .2) continue; const sc = d * (1.7 - cos) * .9; if (sc < bs) { bs = sc; best = [bx, by]; } }
    for (const i of own) dist[i] = -1;
    if (best) segs.push([px, py, best[0], best[1]]);
  }
  for (const s of segs) drawSeg(m, w, h, ...s);
  return segs.length;
}
function labelRegions(m, w, h) { // 선이 아닌 칸에 번호 (4방향)
  const lab = new Int32Array(w * h).fill(-1), area = []; let n = 0; const st = [];
  for (let i = 0; i < w * h; i++) { if (m[i] || lab[i] >= 0) continue; lab[i] = n; st.push(i); let a = 0;
    while (st.length) { const j = st.pop(); a++; const x = j % w, y = (j / w) | 0;
      if (x > 0 && !m[j - 1] && lab[j - 1] < 0) { lab[j - 1] = n; st.push(j - 1); } if (x < w - 1 && !m[j + 1] && lab[j + 1] < 0) { lab[j + 1] = n; st.push(j + 1); }
      if (y > 0 && !m[j - w] && lab[j - w] < 0) { lab[j - w] = n; st.push(j - w); } if (y < h - 1 && !m[j + w] && lab[j + w] < 0) { lab[j + w] = n; st.push(j + w); } }
    area.push(a); n++; }
  return { lab, area };
}
function mergeSmall(m, e, w, h, minA) { // 너무 작은 칸은 옆 칸과 합쳐요 (사이 선을 지움)
  for (let it = 0; it < 6; it++) {
    const { lab, area } = labelRegions(m, w, h); const small = []; area.forEach((a, k) => { if (a < minA) small.push(k); }); if (!small.length) return;
    small.sort((a, b) => area[a] - area[b]);
    // 선 픽셀마다 이웃 칸 목록
    const pairs = new Map(); const done = new Set(); const smallSet = new Set(small);
    for (let i = 0; i < w * h; i++) { if (!m[i]) continue; const x = i % w, y = (i / w) | 0, ls = new Set();
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const l = lab[yy * w + xx]; if (l >= 0) ls.add(l); }
      const arr = [...ls]; for (const a of arr) { if (!smallSet.has(a)) continue; for (const b of arr) if (b !== a) { const k = a + ',' + b; let v = pairs.get(k); if (!v) pairs.set(k, v = []); v.push(i); } } }
    let changed = false;
    for (const a of small) { if (done.has(a)) continue; let best = null, bs = -1;
      for (const [k, px] of pairs) { const [x, y] = k.split(','); if (+x !== a || done.has(+y)) continue; let es = 0; for (const i of px) es += e[i]; const sc = px.length / (1 + es / px.length * 3); if (sc > bs) { bs = sc; best = [+y, px]; } }
      if (!best) continue; for (const i of best[1]) m[i] = 0; done.add(a); done.add(best[0]); changed = true; }
    if (!changed) return; thin(m, w, h); dropSpurs(m, w, h, 12);
  }
}
function lerp(a, b, t) { return a + (b - a) * t; }
function endDir(m, w, h, p, k) { // 끝점에서 선을 따라 k칸 거슬러 간 방향
  const seen = new Set([p]); let cur = p, sx = 0, sy = 0, n = 0;
  for (let s = 0; s < k; s++) { const x = cur % w, y = (cur / w) | 0; let nx = -1;
    for (const [dx, dy] of NB) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const j = yy * w + xx; if (m[j] && !seen.has(j)) { nx = j; break; } }
    if (nx < 0) break; seen.add(nx); cur = nx; sx += cur % w; sy += (cur / w) | 0; n++; }
  if (!n) return null; const px = p % w, py = (p / w) | 0; let dx = px - sx / n, dy = py - sy / n; const l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l, seen];
}
function extend(m, w, h, L) { // 남은 끝을 가던 방향으로 늘려 선이나 테두리에 닿게
  const ends = []; for (let i = 0; i < w * h; i++) if (m[i] && isEnd(m, w, h, i)) ends.push(i); let n = 0;
  for (const p of ends) { const d = endDir(m, w, h, p, 8); if (!d) continue; const [dx, dy, own] = d, px = p % w, py = (p / w) | 0;
    for (let s = 2; s <= L; s++) { const x = Math.round(px + dx * s), y = Math.round(py + dy * s);
      if (x <= 0 || y <= 0 || x >= w - 1 || y >= h - 1) { drawSeg(m, w, h, px, py, Math.max(0, Math.min(w - 1, x)), Math.max(0, Math.min(h - 1, y))); n++; break; }
      let hit = false; for (const [ox, oy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = (y + oy) * w + x + ox; if (m[j] && !own.has(j)) { hit = true; break; } }
      if (hit) { drawSeg(m, w, h, px, py, x, y); n++; break; } } }
  return n;
}
function dropSpurs(m, w, h, maxLen) { // 끝이 열린 짧은 조각 지우기
  for (let it = 0; it < 3; it++) { const { chains, deg } = trace(m, w, h); let rm = 0;
    for (const c of chains) { const a = c[0], b = c[c.length - 1]; if (a === b) continue; const ea = isEnd(m, w, h, a), eb = isEnd(m, w, h, b);
      if ((ea || eb) && c.length < maxLen) { for (const i of c) if (deg[i] <= 2 || isEnd(m, w, h, i)) { m[i] = 0; rm++; } } }
    if (!rm) break; thin(m, w, h); }
}
// ---- 닫힌 칸 나누기 (워터셰드): 선이 칸과 칸의 경계라서 절대 끊기지 않아요 ----
function blur1(e, w, h) { const o = new Float32Array(w * h), t = new Float32Array(w * h), k = [.25, .5, .25];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let d = -1; d <= 1; d++) s += k[d + 1] * e[y * w + Math.min(w - 1, Math.max(0, x + d))]; t[y * w + x] = s; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let d = -1; d <= 1; d++) s += k[d + 1] * t[Math.min(h - 1, Math.max(0, y + d)) * w + x]; o[y * w + x] = s; }
  return o; }
function chamfer(B, w, h) { // 선(B=1)까지 거리
  const D = new Float32Array(w * h); for (let i = 0; i < w * h; i++) D[i] = B[i] ? 0 : 1e6;
  const r2 = Math.SQRT2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let d = D[i];
    if (x > 0) d = Math.min(d, D[i - 1] + 1); if (y > 0) { d = Math.min(d, D[i - w] + 1); if (x > 0) d = Math.min(d, D[i - w - 1] + r2); if (x < w - 1) d = Math.min(d, D[i - w + 1] + r2); } D[i] = d; }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; let d = D[i];
    if (x < w - 1) d = Math.min(d, D[i + 1] + 1); if (y < h - 1) { d = Math.min(d, D[i + w] + 1); if (x < w - 1) d = Math.min(d, D[i + w + 1] + r2); if (x > 0) d = Math.min(d, D[i + w - 1] + r2); } D[i] = d; }
  return D;
}
function toLab(R, G, B, N) {
  const L = new Float32Array(N), A = new Float32Array(N), Bb = new Float32Array(N), f = c => { c /= 255; return c > 0.04045 ? Math.pow((c + 0.055) / 1.055, 2.4) : c / 12.92; }, g = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  for (let i = 0; i < N; i++) { const r = f(R[i]), gg = f(G[i]), b = f(B[i]); const X = g((r * .4124 + gg * .3576 + b * .1805) / .95047), Y = g(r * .2126 + gg * .7152 + b * .0722), Z = g((r * .0193 + gg * .1192 + b * .9505) / 1.08883);
    L[i] = 116 * Y - 16; A[i] = 500 * (X - Y); Bb[i] = 200 * (Y - Z); }
  return [L, A, Bb];
}
function boxMean(a, w, h, r) { const I = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += a[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; } }
  const o = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    o[y * w + x] = (I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0)); }
  return o; }
function watershed(e0, w, h, rgb) {
  const N = w * h, eb = blur1(e0, w, h), lab = new Int32Array(N), q = new Uint8Array(N);
  // 색 차이(하늘과 구름, 산과 하늘처럼 선이 흐린 경계)도 경계로 봐요
  const [L, A, Bb] = rgb ? toLab(rgb.R, rgb.G, rgb.B, N) : [new Float32Array(N), new Float32Array(N), new Float32Array(N)];
  const gr = new Float32Array(N);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; let s = 0;
    for (const C of [L, A, Bb]) { const gx = (C[i - w + 1] + 2 * C[i + 1] + C[i + w + 1]) - (C[i - w - 1] + 2 * C[i - 1] + C[i + w - 1]), gy = (C[i + w - 1] + 2 * C[i + w] + C[i + w + 1]) - (C[i - w - 1] + 2 * C[i - w] + C[i - w + 1]); s += gx * gx + gy * gy; }
    gr[i] = Math.min(1, Math.sqrt(s) / 70); }
  // 결이 많은 곳(덤불, 풀, 자갈)은 안쪽 선을 약하게
  const raw = new Float32Array(N); for (let i = 0; i < N; i++) raw[i] = Math.max(eb[i], gr[i]);
  const tex = boxMean(raw, w, h, Math.round(Math.max(w, h) / 36));
  const e = new Float32Array(N); for (let i = 0; i < N; i++) { const tn = Math.min(1, Math.max(0, (tex[i] - .12) / .16)); e[i] = raw[i] * (1 - .6 * tn); }
  const Bm = new Uint8Array(N); for (let i = 0; i < N; i++) Bm[i] = e[i] > .2 ? 1 : 0;
  // 테두리도 선으로 봐요
  const D = chamfer(Bm, w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; D[i] = Math.min(D[i], x + 1, y + 1, w - x, h - y); }
  // 씨앗: 선에서 가장 먼 곳들 (틈으로 이어진 칸도 따로 씨앗이 생겨 경계가 닫혀요)
  const mk = new Uint8Array(N), Rr = 4;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, d = D[i]; if (d < 2) continue; let ok = true;
    for (let dy = -Rr; dy <= Rr && ok; dy++) { const yy = y + dy; if (yy < 0 || yy >= h) continue; for (let dx = -Rr; dx <= Rr; dx++) { const xx = x + dx; if (xx < 0 || xx >= w) continue; if (D[yy * w + xx] > d) { ok = false; break; } } }
    if (ok) mk[i] = 1; }
  let n = 0; const st = [];
  for (let i = 0; i < N; i++) { if (!mk[i] || lab[i]) continue; n++; lab[i] = n; st.push(i);
    while (st.length) { const j = st.pop(), x = j % w, y = (j / w) | 0;
      for (const [dx, dy] of NB) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const k = yy * w + xx; if (mk[k] && !lab[k]) { lab[k] = n; st.push(k); } } } }
  if (!n) { lab.fill(1); return { lab, n: 1, e, L, A, Bb }; }
  const pr = new Float32Array(N); for (let i = 0; i < N; i++) pr[i] = Math.min(1, e[i] * .8 + .2 * (1 - Math.min(D[i], 24) / 24));
  const B = 512, bk = Array.from({ length: B }, () => []), lv = v => Math.min(B - 1, (v * (B - 1)) | 0);
  const nbs = j => { const x = j % w, y = (j / w) | 0; return [x > 0 ? j - 1 : -1, x < w - 1 ? j + 1 : -1, y > 0 ? j - w : -1, y < h - 1 ? j + w : -1]; };
  for (let i = 0; i < N; i++) if (lab[i] > 0) for (const k of nbs(i)) if (k >= 0 && !lab[k] && !q[k]) { q[k] = 1; bk[lv(pr[k])].push(k); }
  for (let b = 0; b < B; b++) { const L = bk[b];
    for (let ix = 0; ix < L.length; ix++) { const j = L[ix]; let l = 0; for (const k of nbs(j)) if (k >= 0 && lab[k] > 0) { l = lab[k]; break; }
      lab[j] = l; for (const k of nbs(j)) if (k >= 0 && !lab[k] && !q[k]) { q[k] = 1; bk[Math.max(b, lv(pr[k]))].push(k); } } }
  return { lab, n, e, L, A, Bb };
}
function regionsAt(W, w, h, t) {
  const { lab, n, e, L, A, Bb } = W, N = w * h, area = new Float64Array(n + 1), par = new Int32Array(n + 1), sL = new Float64Array(n + 1), sA = new Float64Array(n + 1), sB = new Float64Array(n + 1);
  for (let i = 0; i < N; i++) { const l = lab[i]; area[l]++; sL[l] += L[i]; sA[l] += A[i]; sB[l] += Bb[i]; } for (let i = 0; i <= n; i++) par[i] = i;
  const find = a => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  const adj = Array.from({ length: n + 1 }, () => new Map());
  const addE = (a, b, v) => { if (a === b) return; let r = adj[a].get(b); if (!r) { r = [0, 0]; adj[a].set(b, r); adj[b].set(a, r); } r[0] += v; r[1]++; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, a = lab[i];
    if (x < w - 1 && lab[i + 1] !== a) addE(a, lab[i + 1], Math.max(e[i], e[i + 1]));
    if (y < h - 1 && lab[i + w] !== a) addE(a, lab[i + w], Math.max(e[i], e[i + w])); }
  const merge = (a, b) => { if (adj[a].size < adj[b].size) [a, b] = [b, a];
    par[b] = a; area[a] += area[b]; sL[a] += sL[b]; sA[a] += sA[b]; sB[a] += sB[b]; adj[a].delete(b);
    for (const [c, r] of adj[b]) { if (c === a) continue; adj[c].delete(b); const ex = adj[a].get(c); if (ex) { ex[0] += r[0]; ex[1] += r[1]; } else { adj[a].set(c, r); adj[c].set(a, r); } }
    adj[b] = new Map(); return a; };
  const tau = .5 - .2 * t, minA = N * (.014 * Math.pow(1 - t, 2) + .0004), minLen = 8 + 34 * (1 - t);
  const dE = (a, b) => { const dl = sL[a] / area[a] - sL[b] / area[b], da = sA[a] / area[a] - sA[b] / area[b], db = sB[a] / area[a] - sB[b] / area[b]; return Math.sqrt(dl * dl + da * da + db * db); };
  const str = (a, b) => { const r = adj[a].get(b); if (!r) return 9; return .5 * (r[0] / r[1]) + .5 * Math.min(1, dE(a, b) / 28) - (r[1] < minLen ? .15 * (1 - r[1] / minLen) : 0); };
  let heap = []; const push = (s, a, b) => { heap.push([s, a, b]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  for (let a = 1; a <= n; a++) for (const [b] of adj[a]) if (a < b) push(str(a, b), a, b);
  while (heap.length) { const [s, a, b] = pop(); if (s >= tau) break; if (find(a) !== a || find(b) !== b || !adj[a].has(b)) continue; const s2 = str(a, b); if (Math.abs(s2 - s) > 1e-6) { push(s2, a, b); continue; }
    const c = merge(a, b); for (const [d] of adj[c]) push(str(c, d), Math.min(c, d), Math.max(c, d)); }
  for (let it = 0; it < 8; it++) { let ch = false; const roots = []; for (let a = 1; a <= n; a++) if (find(a) === a && area[a] < minA) roots.push(a);
    roots.sort((a, b) => area[a] - area[b]);
    for (const a0 of roots) { const a = find(a0); if (a !== a0 || area[a] >= minA) continue; let best = -1, bs = 1e9; for (const [b] of adj[a]) { const s = str(a, b); if (s < bs) { bs = s; best = b; } } if (best > 0) { merge(best, a); ch = true; } }
    if (!ch) break; }
  const fl = new Int32Array(N); for (let i = 0; i < N; i++) fl[i] = find(lab[i]);
  return fl;
}
function linesAt(W, w, h, t) { // t: 0 = 배경과 큰 윤곽만, 1 = 찾은 선 모두
  const fl = regionsAt(W, w, h, t), m = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if ((x < w - 1 && fl[i + 1] !== fl[i]) || (y < h - 1 && fl[i + w] !== fl[i])) m[i] = 1; }
  thin(m, w, h);
  let open = 0; for (let i = 0; i < w * h; i++) if (m[i] && isEnd(m, w, h, i)) { const x = i % w, y = (i / w) | 0; if (x > 1 && y > 1 && x < w - 2 && y < h - 2) open++; }
  return { lines: polylines(m, w, h), w, h, open };
}
function polylines(m, w, h) {
  const { chains } = trace(m, w, h);
  return chains.filter(c => c.length >= 2).map(c => c.map(i => [i % w + .5, ((i / w) | 0) + .5]));
}
function edgeMap(rgba, w, h, prog) {
  const N = w * h;
  let R = new Float32Array(N), G = new Float32Array(N), B = new Float32Array(N);
  for (let i = 0; i < N; i++) { R[i] = rgba[i * 4]; G[i] = rgba[i * 4 + 1]; B[i] = rgba[i * 4 + 2]; }
  [R, G, B] = bilateral(R, G, B, w, h, 4, 3, 30); [R, G, B] = bilateral(R, G, B, w, h, 4, 3, 30); prog(.1);
  const x = new Float32Array(3 * N); for (let i = 0; i < N; i++) { x[i] = B[i] - 103.939; x[N + i] = G[i] - 116.779; x[2 * N + i] = R[i] - 123.68; }
  const e = teed(x, h, w, p => prog(.1 + p * .85)); return { e, R, G, B };
}
// AI가 그려 준 선 그림을 칠하기 좋게: 굵기 고르게, 끊긴 곳 잇기, 작은 점 지우기
function cleanArt(rgba, w, h) {
  const N = w * h, d = new Float32Array(N);
  for (let i = 0; i < N; i++) { const a = rgba[i * 4 + 3] / 255, g = (rgba[i * 4] * .3 + rgba[i * 4 + 1] * .59 + rgba[i * 4 + 2] * .11) / 255; d[i] = 1 - (g * a + (1 - a)); }
  const sc = Math.max(w, h) / 800;
  const m = hysteresis(d, w, h, .55, .35); thin(m, w, h);
  { const { chains, deg } = trace(m, w, h); for (const c of chains) { const loop = c[0] === c[c.length - 1]; if ((loop || (deg[c[0]] <= 1 && deg[c[c.length - 1]] <= 1)) && c.length < 10 * sc) for (const i of c) m[i] = 0; } }
  for (let k = 0; k < 2; k++) { if (!link(m, w, h, Math.round(9 * sc))) break; thin(m, w, h); }
  dropSpurs(m, w, h, Math.round(5 * sc));
  return { lines: polylines(m, w, h), w, h };
}
self.LINEART.cleanArt = cleanArt;
self.LINEART.edgeMap = edgeMap; self.LINEART.linesAt = linesAt; self.LINEART.watershed = watershed;
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  let ready = null, E0 = null;
  self.onmessage = async ev => { const d = ev.data;
    try {
      if (d.cmd === 'model') {
        if (!ready) ready = fetch(d.weights).then(r => { if (!r.ok) throw new Error('weights'); return r.arrayBuffer(); }).then(b => self.LINEART.setWeights(b));
        await ready; { const m = edgeMap(new Uint8ClampedArray(d.rgba), d.w, d.h, p => self.postMessage({ type: 'prog', p })); E0 = { W: watershed(m.e, d.w, d.h, m), w: d.w, h: d.h }; }
        self.postMessage({ type: 'model' });
      } else if (d.cmd === 'clean') { self.postMessage({ type: 'clean', r: cleanArt(new Uint8ClampedArray(d.rgba), d.w, d.h) });
      } else if (d.cmd === 'lines') { self.postMessage({ type: 'lines', id: d.id, r: linesAt(E0.W, E0.w, E0.h, d.t) }); }
    } catch (err) { ready = null; self.postMessage({ type: 'err', msg: String(err && err.message || err) }); } };
}
