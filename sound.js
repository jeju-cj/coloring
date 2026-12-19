// 필기도구 소리: sounds/ 폴더의 실제 녹음 파일을 써요 (합성음 없음).
// 파일 이름: sounds/pencil.mp3, cpencil.mp3, crayon.mp3, marker.mp3, water.mp3, paint.mp3, eraser.mp3
// 파일이 없는 도구는 소리 없이 동작해요. 긋는 속도에 따라 크기·빠르기가 바뀌고, 매번 다른 지점부터 재생해 반복이 덜 들려요.
'use strict';
const SND = (() => {
  let ac = null, master = null, live = null; const bufs = {}, tried = {};
  let on = true; try { on = localStorage.getItem('jc-sound') !== 'off'; } catch (e) {}
  const VOL = { pencil: 0.9, cpencil: 1, crayon: 1, marker: 0.8, water: 0.8, paint: 0.9, eraser: 0.9 };
  function init() {
    if (ac) return ac; const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    ac = new C(); master = ac.createGain(); master.gain.value = 1; master.connect(ac.destination); return ac;
  }
  function load(tool) {
    if (tried[tool]) return; tried[tool] = 1;
    fetch(`sounds/${tool}.mp3`).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => ac.decodeAudioData(b)).then(d => { bufs[tool] = d; }).catch(() => {});
  }
  function preload() { if (!init()) return; for (const t in VOL) load(t); }
  function src(tool, at) {
    const b = bufs[tool]; if (!b) return null;
    const s = ac.createBufferSource(); s.buffer = b; s.loop = true; const g = ac.createGain(); g.gain.value = 0; s.connect(g); g.connect(master);
    s.start(0, at != null ? at : Math.random() * b.duration); return { s, g, tool };
  }
  function start(tool) { if (!on || !init()) return; if (ac.state === 'suspended') ac.resume(); load(tool); stop(); live = src(tool); }
  function move(speed) { // screen px per ms
    if (!live) return; const v = Math.min(1, speed / 1.2), t = ac.currentTime;
    live.g.gain.setTargetAtTime(VOL[live.tool] * Math.pow(v, 0.7), t, 0.02);
    live.s.playbackRate.setTargetAtTime(0.88 + 0.3 * v, t, 0.06);
  }
  function stop() { if (!live) return; const l = live, t = ac.currentTime; live = null; l.g.gain.setTargetAtTime(0, t, 0.025); try { l.s.stop(t + 0.15); } catch (e) {} }
  function scribble(tool) {
    if (!on || !init()) return; if (ac.state === 'suspended') ac.resume(); load(tool);
    const l = src(tool); if (!l) return; const t = ac.currentTime, g = l.g.gain, dur = 0.6;
    g.setValueAtTime(0, t); for (let i = 0; i < 5; i++) { const a = t + i * dur / 5; g.linearRampToValueAtTime(VOL[tool] * 0.9, a + 0.05); g.linearRampToValueAtTime(VOL[tool] * 0.3, a + dur / 5); }
    g.linearRampToValueAtTime(0, t + dur + 0.05); l.s.stop(t + dur + 0.1);
  }
  function has(tool) { return !!bufs[tool]; }
  function setOn(v) { on = v; try { localStorage.setItem('jc-sound', v ? 'on' : 'off'); } catch (e) {} if (!v) stop(); }
  return { start, move, stop, scribble, setOn, preload, has, get on() { return on; } };
})();
