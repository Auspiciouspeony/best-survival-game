// Fernhollow — tiny synthesized sounds: no audio files, just a few WebAudio
// blips for chops, pickups, hits and the campfire's crackle.
export function newAudio() {
  return { ctx: null, muted: false, crackleT: 0 };
}

/** Start the audio context on the first user gesture. */
export function ensureAudio(audio) {
  if (audio.ctx || audio.muted) return;
  try {
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return;
    audio.ctx = new AC();
  } catch {
    audio.ctx = null;
  }
}

/** One short tone: frequency, length in seconds, and a simple envelope. */
function blip(audio, freq, dur, type, gain) {
  if (!audio.ctx || audio.muted) return;
  try {
    const t = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const g = audio.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(audio.ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  } catch {
    // Sound is garnish: a failed blip never stops the game.
  }
}

export function playChop(audio) { blip(audio, 180, 0.09, 'square', 0.08); }
export function playPickup(audio) { blip(audio, 660, 0.12, 'sine', 0.1); blip(audio, 880, 0.14, 'sine', 0.07); }
export function playSwing(audio) { blip(audio, 320, 0.08, 'sawtooth', 0.05); }
export function playHit(audio) { blip(audio, 120, 0.12, 'square', 0.1); }
export function playHurt(audio) { blip(audio, 90, 0.25, 'sawtooth', 0.12); }
export function playBuild(audio) { blip(audio, 440, 0.1, 'triangle', 0.1); blip(audio, 550, 0.12, 'triangle', 0.08); }
export function playCook(audio) { blip(audio, 520, 0.15, 'sine', 0.09); }
