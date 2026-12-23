let ctx = null;
let wind = null;
let windGain = null;
let windFilter = null;

function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (C) ctx = new C();
  }
  return ctx;
}

export function unlockAudio() {
  const c = ac();
  if (c && c.state === 'suspended') c.resume();
  if (!c || wind) return;
  const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  wind = c.createBufferSource();
  wind.buffer = buf;
  wind.loop = true;
  windFilter = c.createBiquadFilter();
  windFilter.type = 'bandpass';
  windFilter.frequency.value = 420;
  windGain = c.createGain();
  windGain.gain.value = 0;
  wind.connect(windFilter);
  windFilter.connect(windGain);
  windGain.connect(c.destination);
  wind.start();
}

export function setWind(kmh, playing) {
  if (!windGain || !windFilter) return;
  const t = Math.max(0, Math.min(1, (kmh - 30) / 90));
  windGain.gain.value = playing ? t * 0.06 : 0;
  windFilter.frequency.value = 280 + t * 900;
}

function tone(freq, dur, gain, type = 'sine') {
  const c = ac();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.value = gain;
  o.connect(g);
  g.connect(c.destination);
  o.start();
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  o.stop(c.currentTime + dur + 0.02);
}

export const sfx = {
  jump() { tone(420, 0.16, 0.05, 'triangle'); },
  land() { tone(140, 0.12, 0.05, 'sine'); },
  pickup() { tone(740, 0.12, 0.05); tone(980, 0.16, 0.04); },
  crash() { tone(90, 0.22, 0.07, 'sawtooth'); },
  scoop() { tone(220, 0.2, 0.05, 'triangle'); tone(330, 0.28, 0.04); },
};
