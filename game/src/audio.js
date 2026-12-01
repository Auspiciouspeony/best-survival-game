// Synthesised sound: every effect is built from oscillators and filtered noise, so the
// game ships no audio files and makes no network request. The context is created on the
// first user gesture; before that every call is a no-op.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let noiseBuf = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    const c = ensure();
    if (!c || muted) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, type = 'lowpass') {
    const c = ensure();
    if (!c || muted || !noiseBuf) return;
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const filter = c.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(gain).connect(c.destination);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  return {
    unlock() { ensure(); },
    setMuted(value) { muted = value; },
    isMuted() { return muted; },
    chop() { noise(0.09, 0.5, 900); tone(140, 0.08, 'triangle', 0.25, 70); },
    pickup() { tone(660, 0.09, 'sine', 0.22, 990); },
    eat() { noise(0.12, 0.3, 500); tone(300, 0.1, 'sine', 0.15, 180); },
    drink() { tone(420, 0.09, 'sine', 0.18, 300); setTimeout(() => tone(380, 0.09, 'sine', 0.16, 260), 110); setTimeout(() => tone(340, 0.12, 'sine', 0.14, 240), 220); },
    hurt() { tone(110, 0.25, 'sawtooth', 0.3, 55); noise(0.15, 0.25, 400); },
    growl() { tone(70, 0.5, 'sawtooth', 0.22, 45); tone(93, 0.5, 'square', 0.1, 60); },
    craft() { tone(520, 0.08, 'triangle', 0.2); setTimeout(() => tone(780, 0.1, 'triangle', 0.2), 90); },
    cook() { tone(440, 0.12, 'sine', 0.18, 660); noise(0.2, 0.12, 2400, 'highpass'); },
    chime() { tone(523, 0.3, 'sine', 0.16); setTimeout(() => tone(784, 0.4, 'sine', 0.14), 140); },
    nightfall() { tone(392, 0.4, 'sine', 0.14, 311); setTimeout(() => tone(311, 0.6, 'sine', 0.12), 200); },
    wolfDie() { tone(180, 0.3, 'sawtooth', 0.2, 50); },
    boarDie() { tone(90, 0.35, 'sawtooth', 0.25, 40); noise(0.2, 0.2, 300); },
    rain() { noise(1.2, 0.1, 3000, 'highpass'); },
    crackle() { noise(0.05, 0.07, 1800, 'highpass'); },
    click() { tone(800, 0.05, 'square', 0.1); },
    gameOver() {
      tone(330, 0.4, 'triangle', 0.2, 262);
      setTimeout(() => tone(262, 0.5, 'triangle', 0.2, 196), 220);
      setTimeout(() => tone(196, 0.9, 'triangle', 0.18), 480);
    },
  };
}
