/* LuisRast – Synthetischer Ton (WebAudio, keine Audiodateien nötig): E-Motor-Surren, Wind, Effekte */
(function (root) {
  'use strict';
  const L = (root.LUIS = root.LUIS || {});
  let ctx = null, master = null, enabled = true, eng = null, noiseBuf = null, engineOn = false;

  function makeNoise() {
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function noiseSrc() { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; return s; }

  function buildEngine() {
    const mix = ctx.createGain(); mix.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    lp.connect(mix); mix.connect(master);
    const osc = [['sine', 0.16], ['triangle', 0.09], ['sawtooth', 0.025]].map(([type, vol]) => {
      const o = ctx.createOscillator(); o.type = type;
      const g = ctx.createGain(); g.gain.value = vol; o.connect(g); g.connect(lp); o.start(); return o;
    });
    const wind = noiseSrc(), bp = ctx.createBiquadFilter(), wg = ctx.createGain();
    bp.type = 'bandpass'; bp.frequency.value = 600; bp.Q.value = 0.6; wg.gain.value = 0;
    wind.connect(bp); bp.connect(wg); wg.connect(master); wind.start();
    const rum = noiseSrc(), rl = ctx.createBiquadFilter(), rg = ctx.createGain();
    rl.type = 'lowpass'; rl.frequency.value = 260; rg.gain.value = 0;
    rum.connect(rl); rl.connect(rg); rg.connect(master); rum.start();
    eng = { osc, mix, bp, wg, rg };
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ctx || !enabled) return;
    const t = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function burst(dur, vol, freq) {
    if (!ctx || !enabled) return;
    const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.value = freq || 800;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur);
  }

  L.audio = {
    init() {
      if (!ctx) {
        const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return;
        ctx = new AC(); master = ctx.createGain(); master.gain.value = enabled ? 0.55 : 0;
        master.connect(ctx.destination); noiseBuf = makeNoise(); buildEngine();
      }
      if (ctx.state === 'suspended') ctx.resume();
    },
    setEnabled(v) { enabled = v; if (master) master.gain.value = v ? 0.55 : 0; },
    engine(on) { engineOn = on; if (eng && !on) { eng.mix.gain.setTargetAtTime(0, ctx.currentTime, 0.1); eng.wg.gain.setTargetAtTime(0, ctx.currentTime, 0.1); eng.rg.gain.setTargetAtTime(0, ctx.currentTime, 0.1); } },
    /* sp 0..1.3, gas: bool, offroad: bool, boost: bool */
    update(sp, gas, offroad, boost) {
      if (!eng || !engineOn) return;
      const t = ctx.currentTime, f = 110 + sp * 760 + (boost ? 160 : 0);
      eng.osc[0].frequency.setTargetAtTime(f, t, 0.06);
      eng.osc[1].frequency.setTargetAtTime(f * 2, t, 0.06);
      eng.osc[2].frequency.setTargetAtTime(f * 3.01, t, 0.06);
      eng.mix.gain.setTargetAtTime(0.18 + (gas ? 0.22 : 0.06) + sp * 0.12, t, 0.08);
      eng.wg.gain.setTargetAtTime(Math.min(0.4, sp * sp * 0.4), t, 0.1);
      eng.bp.frequency.setTargetAtTime(400 + sp * 1600, t, 0.1);
      eng.rg.gain.setTargetAtTime(offroad ? 0.35 * Math.min(1, sp * 2) : 0, t, 0.05);
    },
    click() { tone(660, 0.07, 'square', 0.12); },
    beep() { tone(520, 0.18, 'sine', 0.3); },
    go() { tone(1040, 0.5, 'sine', 0.35); tone(1560, 0.5, 'triangle', 0.15); },
    boost() { tone(300, 0.5, 'sawtooth', 0.12, 1500); burst(0.5, 0.18, 2500); },
    crash() { burst(0.35, 0.5, 600); tone(160, 0.3, 'square', 0.25, 50); },
    finish(medal) {
      const n = [523, 659, 784, 1046, 1319];
      n.slice(0, medal ? 3 + medal : 3).forEach((f, i) => tone(f, 0.3, 'triangle', 0.28, null, i * 0.13));
    },
    unlock() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.25, 'square', 0.15, null, i * 0.09)); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
