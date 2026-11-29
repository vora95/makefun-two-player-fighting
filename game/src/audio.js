// Procedural sound effects (WebAudio, no files). Created lazily on the first
// user gesture; every call is guarded, so a headless screenshot run stays silent.
let ctx = null;

function ac() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq, dur, type, gain, slideTo) {
  const c = ac();
  if (!c) return;
  try {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur);
  } catch {
    // Audio is decoration; never break the game.
  }
}

function noise(dur, gain, low) {
  const c = ac();
  if (!c) return;
  try {
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = low;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(filter);
    filter.connect(g);
    g.connect(c.destination);
    src.start();
  } catch {
    // Audio is decoration; never break the game.
  }
}

export const sfx = {
  punch() { noise(0.09, 0.5, 900); tone(180, 0.08, 'square', 0.25, 90); },
  kick() { noise(0.14, 0.6, 600); tone(120, 0.12, 'square', 0.3, 60); },
  block() { tone(320, 0.06, 'triangle', 0.2, 240); },
  special() { tone(220, 0.3, 'sawtooth', 0.25, 880); noise(0.25, 0.3, 2400); },
  ko() { noise(0.5, 0.8, 400); tone(90, 0.5, 'sine', 0.5, 40); },
  round() { tone(440, 0.12, 'square', 0.25); setTimeout(() => tone(660, 0.18, 'square', 0.25), 130); },
  select() { tone(660, 0.07, 'square', 0.2, 990); },
};
