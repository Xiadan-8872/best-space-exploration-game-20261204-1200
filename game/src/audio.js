// Synthesized sound, no audio files: a few oscillator blips for scans,
// charts, pickups, hits and the tether. The context is created lazily on the
// first gesture and every call is a no-op when there is none, so headless
// runs and muted play never throw.

export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    muted: false,

    /** Create the context on a user gesture; safe to call any time. */
    ensure() {
      if (audio.ctx) {
        if (audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
        return;
      }
      try {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return;
        audio.ctx = new Ctor();
        audio.master = audio.ctx.createGain();
        audio.master.gain.value = 0.4;
        audio.master.connect(audio.ctx.destination);
      } catch {
        audio.ctx = null;
        audio.master = null;
      }
    },

    setMuted(muted) {
      audio.muted = muted;
      if (audio.master) audio.master.gain.value = muted ? 0 : 0.4;
    },

    /** One short tone: frequency, seconds, wave, volume, optional slide. */
    tone(freq, dur, type, vol, slideTo) {
      if (!audio.ctx || !audio.master || audio.muted) return;
      try {
        const now = audio.ctx.currentTime;
        const osc = audio.ctx.createOscillator();
        const gain = audio.ctx.createGain();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(freq, now);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(vol || 0.2, now + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(gain);
        gain.connect(audio.master);
        osc.start(now);
        osc.stop(now + dur + 0.05);
      } catch {
        // Sound is garnish; a failed blip never breaks the game.
      }
    },

    scan() {
      audio.tone(880, 0.12, 'sine', 0.16, 1320);
    },
    chart() {
      audio.tone(523, 0.14, 'triangle', 0.2);
      setTimeout(() => audio.tone(659, 0.14, 'triangle', 0.2), 90);
      setTimeout(() => audio.tone(784, 0.22, 'triangle', 0.22), 180);
    },
    pickup() {
      audio.tone(660, 0.09, 'sine', 0.16, 990);
    },
    hit() {
      audio.tone(120, 0.25, 'square', 0.22, 55);
    },
    tether() {
      audio.tone(220, 0.1, 'triangle', 0.14, 330);
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => {
        setTimeout(() => audio.tone(f, 0.3, 'triangle', 0.2), i * 110);
      });
    },
    lose() {
      audio.tone(392, 0.3, 'sawtooth', 0.12, 196);
      setTimeout(() => audio.tone(262, 0.45, 'sawtooth', 0.12, 131), 220);
    },
  };
  return audio;
}
