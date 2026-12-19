// Small synthesized sounds, so there are no audio files to load.
let audio = null, muted = false, streak = 0, lastCoin = 0;

/** Browsers allow sound only after a tap or key press. */
export function unlock() {
  audio ??= new AudioContext();
  if (audio.state === 'suspended') audio.resume();
}
export function toggle() { muted = !muted; return muted; }

function tone(from, to, length, { type = 'triangle', volume = 0.16, delay = 0 } = {}) {
  const start = audio.currentTime + delay, wave = audio.createOscillator(), gain = audio.createGain();
  wave.type = type;
  wave.frequency.setValueAtTime(from, start);
  wave.frequency.exponentialRampToValueAtTime(to, start + length);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + length);
  wave.connect(gain).connect(audio.destination);
  wave.start(start);
  wave.stop(start + length);
}
function noise(length, pitch, volume) {
  const buffer = audio.createBuffer(1, audio.sampleRate * length, audio.sampleRate), data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
  source.buffer = buffer;
  filter.type = 'lowpass';
  filter.frequency.value = pitch;
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(audio.destination);
  source.start();
}

const SOUNDS = {
  coin() {
    streak = audio.currentTime - lastCoin < 0.6 ? Math.min(streak + 1, 12) : 0; // a run of coins climbs in pitch
    lastCoin = audio.currentTime;
    const pitch = 880 * 2 ** (streak / 12);
    tone(pitch, pitch, 0.07, { volume: 0.09 });
    tone(pitch * 1.5, pitch * 1.5, 0.16, { volume: 0.09, delay: 0.05 });
  },
  turn: () => noise(0.12, 900, 0.14),
  jump: () => tone(260, 560, 0.2),
  roll: () => noise(0.3, 500, 0.3),
  land: () => noise(0.1, 260, 0.4),
  stumble() { noise(0.2, 400, 0.6); tone(200, 90, 0.2, { type: 'square', volume: 0.08 }); },
  crash() { noise(0.5, 900, 0.8); tone(220, 50, 0.6, { type: 'sawtooth', volume: 0.14 }); },
  horn() { for (const f of [370, 466]) tone(f, f, 0.5, { type: 'square', volume: 0.06 }); },
  power: () => [392, 587, 880].forEach((f, i) => tone(f, f * 1.1, 0.16, { delay: i * 0.06 })),
  save() { noise(0.3, 2400, 0.5); tone(700, 180, 0.35); },
  buy: () => [659, 988].forEach((f, i) => tone(f, f, 0.2, { delay: i * 0.09 })),
  win: () => [659, 880, 1175].forEach((f, i) => tone(f, f, 0.16, { delay: i * 0.06 })),
  lose() { noise(0.25, 500, 0.5); tone(260, 90, 0.35, { type: 'square', volume: 0.08 }); },
  bank: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.25, { delay: i * 0.08 })),
};
export function sound(name) { if (audio && !muted) SOUNDS[name]?.(); }
