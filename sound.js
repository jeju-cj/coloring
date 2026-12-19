// 필기도구 소리: 녹음 파일 없이 그때그때 만들어 냄 (종이 위 마찰음)
'use strict';
const SND = (() => {
  let ac = null, master = null, bufs = {}, live = null;
  let on = true; try { on = localStorage.getItem('jc-sound') !== 'off'; } catch (e) {}
  // per-tool character: grain rate(/s), grain len(ms), grain depth, base level, filters
  const P = {
    pencil: { rate: 170, len: 3, depth: 1.0, base: 0.25, f: [['highpass', 1800, 0.7], ['peaking', 4800, 1.2, 6]], vol: 0.55 },
    cpencil: { rate: 140, len: 4, depth: 0.9, base: 0.35, f: [['bandpass', 2600, 0.8], ['lowpass', 7000, 0.7]], vol: 0.75 },
    crayon: { rate: 70, len: 9, depth: 1.0, base: 0.4, f: [['bandpass', 950, 0.7], ['lowpass', 3500, 0.7]], vol: 0.9 },
    marker: { rate: 20, len: 25, depth: 0.25, base: 0.85, f: [['bandpass', 1300, 0.6], ['lowpass', 2600, 0.7]], vol: 0.45 },
    water: { rate: 8, len: 60, depth: 0.3, base: 0.8, f: [['lowpass', 900, 0.6], ['highpass', 150, 0.7]], vol: 0.5 },
    paint: { rate: 45, len: 14, depth: 0.6, base: 0.6, f: [['bandpass', 1500, 0.45], ['lowpass', 3200, 0.7]], vol: 0.6 },
    eraser: { rate: 60, len: 10, depth: 0.8, base: 0.5, f: [['bandpass', 650, 0.8], ['lowpass', 2000, 0.7]], vol: 0.7 },
  };
  function init() {
    if (ac) return ac;
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    ac = new C(); master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
    return ac;
  }
  function buf(tool) {
    if (bufs[tool]) return bufs[tool];
    const p = P[tool], sr = ac.sampleRate, n = Math.floor(sr * 2.5), b = ac.createBuffer(1, n, sr), d = b.getChannelData(0);
    const env = new Float32Array(n).fill(p.base);
    const cnt = Math.floor(p.rate * 2.5);
    for (let g = 0; g < cnt; g++) { const t0 = Math.floor(Math.random() * n), L = Math.floor(sr * p.len / 1000 * (0.5 + Math.random())), a = p.depth * (0.4 + Math.random());
      for (let i = 0; i < L * 4 && t0 + i < n; i++) env[t0 + i] += a * Math.exp(-i / L); }
    let lp = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; lp = lp * 0.6 + w * 0.4; d[i] = (tool === 'water' || tool === 'marker' ? lp : w) * env[i] * 0.5; }
    // fade loop edges
    const f = Math.floor(sr * 0.02); for (let i = 0; i < f; i++) { d[i] *= i / f; d[n - 1 - i] *= i / f; }
    return bufs[tool] = b;
  }
  function chain(tool) {
    const p = P[tool], src = ac.createBufferSource(); src.buffer = buf(tool); src.loop = true;
    let node = src;
    for (const [type, fr, q, gain] of p.f) { const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = fr; f.Q.value = q; if (gain) f.gain.value = gain; node.connect(f); node = f; }
    const g = ac.createGain(); g.gain.value = 0; node.connect(g); g.connect(master);
    src.start(0, Math.random() * 2);
    return { src, g, p };
  }
  function start(tool) { if (!on || !init()) return; if (ac.state === 'suspended') ac.resume(); stop(); live = chain(tool); }
  // speed in screen px per ms
  function move(speed) {
    if (!live) return; const v = Math.min(1, speed / 1.4), t = ac.currentTime;
    live.g.gain.setTargetAtTime(live.p.vol * Math.pow(v, 0.6), t, 0.025);
    live.src.playbackRate.setTargetAtTime(0.8 + 0.45 * v, t, 0.05);
  }
  function stop() { if (!live) return; const l = live, t = ac.currentTime; live = null; l.g.gain.setTargetAtTime(0, t, 0.03); try { l.src.stop(t + 0.2); } catch (e) {} }
  // short scribble for tap-fill
  function scribble(tool) {
    if (!on || !init()) return; if (ac.state === 'suspended') ac.resume();
    const l = chain(tool), t = ac.currentTime, g = l.g.gain, dur = 0.55;
    g.setValueAtTime(0, t);
    for (let i = 0; i < 6; i++) { const a = t + i * dur / 6; g.linearRampToValueAtTime(l.p.vol * 0.85, a + 0.04); g.linearRampToValueAtTime(l.p.vol * 0.25, a + dur / 6); }
    g.linearRampToValueAtTime(0, t + dur + 0.05); l.src.stop(t + dur + 0.1);
  }
  function setOn(v) { on = v; try { localStorage.setItem('jc-sound', v ? 'on' : 'off'); } catch (e) {} if (!v) stop(); }
  return { start, move, stop, scribble, setOn, get on() { return on; } };
})();
