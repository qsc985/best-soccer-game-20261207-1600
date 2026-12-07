// All sound is synthesised with WebAudio: no audio files, nothing fetched.
// A kick is a low sine thump, a whistle is two piercing tones, a goal is a
// horn plus a swell of crowd noise, and a save is a short glove smack.

export function createSound() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext ?? window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = false;
      }
    }
    if (context && context.state === 'suspended') void context.resume();
    return context || null;
  }

  function tone(frequency, duration, type, gainValue, slideTo) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  function noise(duration, gainValue, filterFrequency) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFrequency;
    filter.Q.value = 0.6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(now);
  }

  return {
    /** Call once from a user gesture so the browser unlocks audio. */
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    muted() {
      return muted;
    },
    kick(power) {
      tone(160 + power * 60, 0.12, 'sine', 0.25 + power * 0.3, 55);
      noise(0.05, 0.12, 900);
    },
    pass() {
      tone(300, 0.07, 'triangle', 0.14, 180);
    },
    bounce() {
      tone(120, 0.06, 'sine', 0.1, 70);
    },
    save() {
      noise(0.09, 0.22, 500);
      tone(220, 0.08, 'square', 0.08, 140);
    },
    whistle(long) {
      tone(2350, long ? 0.7 : 0.25, 'square', 0.07);
      tone(2480, long ? 0.7 : 0.25, 'square', 0.05);
      if (long) tone(2350, 0.4, 'square', 0.07);
    },
    goal() {
      tone(392, 0.5, 'sawtooth', 0.12);
      tone(523, 0.5, 'sawtooth', 0.12);
      tone(659, 0.7, 'sawtooth', 0.14);
      noise(1.6, 0.28, 1100);
      noise(1.2, 0.18, 700);
    },
    cheer() {
      noise(0.9, 0.14, 1000);
    },
  };
}
