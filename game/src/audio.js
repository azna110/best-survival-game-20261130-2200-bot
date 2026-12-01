// Sound with no audio files: every effect is a small WebAudio synth.
// Nothing loads over the network and silence is the fallback when the
// browser has not unlocked audio yet (first click or keypress does that).
export function createAudio() {
  let ctx = null;
  let muted = false;
  let wind = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      // A soft looped wind bed, built from filtered noise.
      const len = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i += 1) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.2;
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      const gain = ctx.createGain();
      gain.gain.value = 0.05;
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start();
      wind = { filter, gain };
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    try {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, c.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
      gain.gain.setValueAtTime(vol, c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
      osc.connect(gain).connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + dur + 0.02);
    } catch { /* a failed blip never stops the game */ }
  }

  function noiseBurst(dur, vol, freq) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    try {
      const len = Math.floor(c.sampleRate * dur);
      const buffer = c.createBuffer(1, len, c.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const source = c.createBufferSource();
      source.buffer = buffer;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      const gain = c.createGain();
      gain.gain.value = vol;
      source.connect(filter).connect(gain).connect(c.destination);
      source.start();
    } catch { /* ignore */ }
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() { return muted; },
    chop() { noiseBurst(0.09, 0.5, 900); tone(140, 0.08, 'triangle', 0.25, 70); },
    pickup() { tone(660, 0.09, 'sine', 0.22, 990); },
    craft() { tone(392, 0.12, 'triangle', 0.25); setTimeout(() => tone(523, 0.16, 'triangle', 0.25), 90); },
    eat() { tone(520, 0.1, 'sine', 0.2, 760); },
    hurt() { tone(180, 0.25, 'sawtooth', 0.3, 60); noiseBurst(0.15, 0.3, 300); },
    wolfDie() { tone(320, 0.3, 'sawtooth', 0.22, 90); },
    growl() { tone(85, 0.5, 'sawtooth', 0.16, 55); },
    dawn() { tone(523, 0.3, 'sine', 0.18); setTimeout(() => tone(784, 0.4, 'sine', 0.18), 160); },
    night() { tone(220, 0.5, 'sine', 0.16, 110); },
    win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.22), i * 140)); },
    /** Night wind rises a little; the fire's crackle is a periodic burst. */
    setNight(isNight) {
      if (wind) {
        try {
          wind.gain.gain.linearRampToValueAtTime(isNight ? 0.08 : 0.045, ctx.currentTime + 1.5);
        } catch { /* ignore */ }
      }
    },
  };
}
