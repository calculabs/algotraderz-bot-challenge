// Both scenes share one slow progression. All voices stay between E1 and E3.
const bar = 4 * (60 / 72);
const chords = [
  [38, 45, 49],
  [37, 45, 52],
  [35, 42, 50],
  [31, 38, 47],
  [30, 38, 45],
  [28, 35, 43],
  [31, 38, 47],
  [33, 40, 50],
];

export function soundtrack(audio) {
  // Pure sines with long fades keep even the descent and boost in the low register.
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 165;
  filter.Q.value = -3;
  filter.connect(audio.destination);
  function layer(level) {
    const bus = audio.createGain();
    bus.gain.value = level;
    bus.connect(filter);
    return bus;
  }
  const pad = layer(1);
  const pulse = layer(0);
  const swell = layer(0);

  function tone(bus, key, at, level, attack, hold, release, stereo, cents = 0) {
    const osc = audio.createOscillator();
    const pan = audio.createStereoPanner();
    const amp = audio.createGain();
    pan.pan.value = stereo;
    osc.type = 'sine';
    osc.frequency.value = 440 * 2 ** ((key - 69 + cents / 100) / 12);
    const end = at + attack + hold + release;
    amp.gain.setValueAtTime(0, at);
    amp.gain.linearRampToValueAtTime(level, at + attack);
    amp.gain.linearRampToValueAtTime(level * 0.8, at + attack + hold);
    amp.gain.linearRampToValueAtTime(0, end);
    osc.connect(amp).connect(pan).connect(bus);
    osc.start(at);
    osc.stop(end + 0.02);
  }

  let step = 0, next = 0;
  function schedule(until = audio.currentTime + 0.35) {
    if (next <= audio.currentTime) next = audio.currentTime + 0.03;
    while (next < until) {
      const [root, middle, upper] = chords[Math.floor(step / 4) % chords.length];
      if (step % 4 === 0) {
        tone(pad, root, next, 0.11, 1.5, 3.9, 2.6, 0);
        for (const side of [-1, 1]) {
          tone(pad, middle, next, 0.048, 2.5, 3.2, 3.2, side * 0.65, side * 3);
          tone(pad, upper, next, 0.035, 3, 2.6, 3.5, side * 0.5, -side * 4);
        }
        tone(swell, root + 12, next, 0.054, 2, 3.6, 3, 0);
      }
      tone(pulse, root, next, 0.085, 0.32, 0.1, 1.2, 0);
      next += bar / 2;
      step++;
    }
  }

  let lastDeck, lastSwell;
  function mix(descent, boost, at = audio.currentTime) {
    const level = Math.sin(Math.PI * descent) + boost * 0.44;
    if (lastDeck !== descent) pulse.gain.setTargetAtTime(descent, at, 0.42);
    if (lastSwell !== level) swell.gain.setTargetAtTime(level, at, 0.25);
    lastDeck = descent;
    lastSwell = level;
  }
  return { schedule, mix };
}
