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
const LV = { // 작업 크기, 강한선/약한선 기준, 혼자 떨어진 짧은 선, 잔가지, 끊긴 곳 잇기 거리
  1: { size: 480, hi: .55, lo: .28, minLen: 36, spur: 10, gap: 12 },
  2: { size: 560, hi: .45, lo: .21, minLen: 24, spur: 8, gap: 11 },
  3: { size: 640, hi: .36, lo: .16, minLen: 14, spur: 6, gap: 9 },
};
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
function clean(m, w, h, C) {
  for (let it = 0; it < 3; it++) {
    const { chains, deg } = trace(m, w, h); let rm = 0;
    for (const c of chains) { const a = deg[c[0]], b = deg[c[c.length - 1]], L = c.length, loop = c[0] === c[c.length - 1];
      const iso = !loop && a <= 1 && b <= 1, spur = !loop && ((a <= 1) !== (b <= 1));
      if ((iso || loop) && L < C.minLen || spur && L < C.spur && it < 2) { for (const i of c) if (deg[i] <= 2) { m[i] = 0; rm++; } else if (iso) m[i] = 0; } }
    if (!rm) break; thin(m, w, h);
  }
  // 외톨이 점
  for (let i = 0; i < w * h; i++) if (m[i]) { const x = i % w, y = (i / w) | 0; let n = 0; for (const [dx, dy] of NB) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && m[yy * w + xx]) n++; } if (!n) m[i] = 0; }
  return m;
}
function bridges(m, w, h, C) { // 끊긴 끝을 가까운 선이나 테두리에 잇기
  const { chains, deg } = trace(m, w, h), owner = new Int32Array(w * h).fill(-1), idx = new Int32Array(w * h);
  chains.forEach((c, k) => c.forEach((i, t) => { if (deg[i] <= 2) { owner[i] = k; idx[i] = t; } }));
  const add = [];
  chains.forEach((c, k) => { if (c[0] === c[c.length - 1]) return;
    for (const end of [0, 1]) { const p = end ? c[c.length - 1] : c[0]; if (deg[p] !== 1) continue;
      const back = end ? c[Math.max(0, c.length - 6)] : c[Math.min(c.length - 1, 5)];
      const px = p % w, py = (p / w) | 0; let dx = px - back % w, dy = py - ((back / w) | 0); const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
      const G = C.gap; let best = null, bs = 1e9;
      for (let yy = Math.max(0, py - G); yy <= Math.min(h - 1, py + G); yy++) for (let xx = Math.max(0, px - G); xx <= Math.min(w - 1, px + G); xx++) {
        const q = yy * w + xx; if (!m[q] || q === p) continue; const vx = xx - px, vy = yy - py, d = Math.hypot(vx, vy); if (d > G || d < 1.5) continue;
        if (owner[q] === k && Math.abs(idx[q] - (end ? c.length - 1 : 0)) < G * 3) continue;
        const cos = (vx * dx + vy * dy) / d; if (cos < .3) continue; const s = d * (2 - cos); if (s < bs) { bs = s; best = [xx, yy]; } }
      // 테두리
      const bd = [[px, -1, px], [px, h, px]]; const toB = [[px / Math.max(.2, -dx), 0, py], [(w - 1 - px) / Math.max(.2, dx), w - 1, py], [py / Math.max(.2, -dy), px, 0], [(h - 1 - py) / Math.max(.2, dy), px, h - 1]];
      for (const [d, bx, by] of toB) if (d <= G && d * 1.2 < bs) { bs = d * 1.2; best = [bx, by]; }
      if (best) add.push([px, py, best[0], best[1]]); } });
  return add;
}
function polylines(m, w, h) {
  const { chains } = trace(m, w, h);
  return chains.filter(c => c.length >= 2).map(c => c.map(i => [i % w + .5, ((i / w) | 0) + .5]));
}
function photoToLines(rgba, w, h, lv, prog) {
  const C = LV[lv] || LV[2], N = w * h;
  let R = new Float32Array(N), G = new Float32Array(N), B = new Float32Array(N);
  for (let i = 0; i < N; i++) { R[i] = rgba[i * 4]; G[i] = rgba[i * 4 + 1]; B[i] = rgba[i * 4 + 2]; }
  [R, G, B] = bilateral(R, G, B, w, h, 4, 3, 30); [R, G, B] = bilateral(R, G, B, w, h, 4, 3, 30); prog(.1);
  const x = new Float32Array(3 * N); for (let i = 0; i < N; i++) { x[i] = B[i] - 103.939; x[N + i] = G[i] - 116.779; x[2 * N + i] = R[i] - 123.68; }
  const e = teed(x, h, w, p => prog(.1 + p * .75));
  let m = hysteresis(e, w, h, C.hi, C.lo); thin(m, w, h); clean(m, w, h, C);
  const br = bridges(m, w, h, C); prog(.95);
  return { lines: polylines(m, w, h), bridges: br, w, h };
}
self.LINEART.photoToLines = photoToLines; self.LINEART.LV = LV;
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  let ready = null;
  self.onmessage = async ev => { const d = ev.data;
    try { if (!ready) ready = fetch(d.weights).then(r => { if (!r.ok) throw new Error('weights'); return r.arrayBuffer(); }).then(b => self.LINEART.setWeights(b));
      await ready; const r = photoToLines(new Uint8ClampedArray(d.rgba), d.w, d.h, d.lv, p => self.postMessage({ type: 'prog', p }));
      self.postMessage({ type: 'done', r });
    } catch (err) { ready = null; self.postMessage({ type: 'err', msg: String(err && err.message || err) }); } };
}
