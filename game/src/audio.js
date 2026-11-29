// Tiny synthesized sound effects (WebAudio, no assets): a punch thud, a kick thump, a block
// tick, a fireball whoosh, a round bell and the KO sting. The context is created lazily on the
// first user gesture; every call is guarded so a muted tab or a screenshot run stays silent.

let context = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function unlockAudio() {
  try {
    if (!context) context = new (window.AudioContext || window.webkitAudioContext)();
    if (context.state === 'suspended') void context.resume();
  } catch {
    // No audio on this browser: the game plays on silently.
  }
}

function tone(freq, dur, type, gain, slideTo) {
  if (!context || muted || context.state !== 'running') return;
  try {
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, context.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), context.currentTime + dur);
    amp.gain.setValueAtTime(gain, context.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, context.currentTime + dur);
    osc.connect(amp).connect(context.destination);
    osc.start();
    osc.stop(context.currentTime + dur);
  } catch {
    // A failed blip never stops the game.
  }
}

function noise(dur, gain, cutoff) {
  if (!context || muted || context.state !== 'running') return;
  try {
    const len = Math.max(1, Math.floor(context.sampleRate * dur));
    const buffer = context.createBuffer(1, len, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = context.createBufferSource();
    src.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const amp = context.createGain();
    amp.gain.setValueAtTime(gain, context.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, context.currentTime + dur);
    src.connect(filter).connect(amp).connect(context.destination);
    src.start();
  } catch {
    // A failed blip never stops the game.
  }
}

export const sfx = {
  punch() { tone(160, 0.09, 'square', 0.16, 70); noise(0.06, 0.12, 900); },
  kick() { tone(110, 0.14, 'square', 0.2, 45); noise(0.1, 0.16, 600); },
  block() { tone(420, 0.05, 'triangle', 0.1, 300); },
  fireball() { noise(0.28, 0.14, 2400); tone(520, 0.25, 'sawtooth', 0.05, 180); },
  jump() { tone(300, 0.08, 'sine', 0.06, 520); },
  bell() { tone(880, 0.5, 'sine', 0.14); tone(1320, 0.4, 'sine', 0.07); },
  ko() { tone(90, 0.5, 'sawtooth', 0.2, 40); noise(0.4, 0.2, 500); },
};
