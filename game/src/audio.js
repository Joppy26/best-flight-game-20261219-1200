// Synthesised sound only: engine hum that follows throttle, wind noise, ring chimes that climb
// with the combo, stall horn, splash/crash thump and a landing fanfare. No audio files.
export function createAudio() {
  let ctx = null, master = null, engine = null, engineGain = null, windGain = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
    engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 72;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filter); filter.connect(engineGain); engineGain.connect(master);
    engine.start();
    const noise = ctx.createBufferSource();
    const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buf; noise.loop = true;
    const windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 700;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    noise.connect(windFilter); windFilter.connect(windGain); windGain.connect(master);
    noise.start();
    return true;
  }
  function tone(freq, dur, type = 'sine', vol = 0.22, delay = 0, slide = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain); gain.connect(master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  return {
    unlock() { ensure(); },
    setMuted(value) { muted = value; if (master) master.gain.value = muted ? 0 : 0.5; },
    get muted() { return muted; },
    update(state, flying) {
      if (!ctx) return;
      const t = ctx.currentTime;
      engine.frequency.setTargetAtTime(58 + state.throttle * 86 + state.speed * 0.22, t, 0.08);
      engineGain.gain.setTargetAtTime(flying ? 0.05 + state.throttle * 0.075 : 0, t, 0.1);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.11, state.speed / 1500 + state.windPush / 900) : 0, t, 0.15);
    },
    ring(combo) {
      const base = 523 * Math.pow(1.059, Math.min(11, combo - 1));
      tone(base, 0.22, 'sine', 0.26); tone(base * 1.5, 0.3, 'sine', 0.2, 0.07); tone(base * 2, 0.36, 'triangle', 0.16, 0.14);
    },
    comboLost() { tone(392, 0.24, 'triangle', 0.18, 0, -160); },
    stall() { tone(880, 0.16, 'square', 0.07); },
    crash(splash) {
      tone(splash ? 220 : 120, 0.7, 'sawtooth', 0.3, 0, splash ? -150 : -80);
      tone(64, 0.8, 'sine', 0.34, 0.02, -30);
    },
    win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.42, 'triangle', 0.24, i * 0.14)); },
    click() { tone(660, 0.08, 'triangle', 0.14); },
  };
}
