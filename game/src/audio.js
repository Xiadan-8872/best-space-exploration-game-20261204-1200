// TETHERLIGHT — synthesized sound, no audio files. A few short WebAudio blips:
// tether latch, release whoosh, scan tick, discovery chime, rock hit, win arpeggio.
// Everything is guarded: no gesture yet, or no AudioContext, means silence.
export function createAudio() {
  let context = null;
  let muted = false;
  let hum = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function blip(frequency, seconds, type = 'sine', gain = 0.12, slideTo = null) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx || ctx.state === 'suspended') return;
    try {
      const oscillator = ctx.createOscillator();
      const amp = ctx.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
      if (slideTo !== null) oscillator.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
      amp.gain.setValueAtTime(gain, ctx.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
      oscillator.connect(amp);
      amp.connect(ctx.destination);
      oscillator.start();
      oscillator.stop(ctx.currentTime + seconds + 0.02);
    } catch {
      // Sound is garnish; a failure never breaks the game.
    }
  }

  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (muted) this.stopHum();
      return muted;
    },
    unlock() {
      ensure();
    },
    tether() {
      blip(220, 0.12, 'triangle', 0.14, 440);
    },
    release() {
      blip(520, 0.22, 'sine', 0.1, 180);
    },
    scanTick() {
      blip(880, 0.05, 'square', 0.04);
    },
    discover() {
      blip(660, 0.1, 'sine', 0.12);
      setTimeout(() => blip(990, 0.16, 'sine', 0.12), 90);
    },
    chart() {
      [523, 659, 784].forEach((freq, i) => setTimeout(() => blip(freq, 0.18, 'sine', 0.12), i * 110));
    },
    hit() {
      blip(140, 0.25, 'sawtooth', 0.16, 60);
    },
    pod() {
      blip(740, 0.1, 'triangle', 0.1, 980);
    },
    win() {
      [523, 659, 784, 1046].forEach((freq, i) => setTimeout(() => blip(freq, 0.3, 'sine', 0.12), i * 140));
    },
    startHum() {
      if (muted) return;
      const ctx = ensure();
      if (!ctx || hum) return;
      try {
        const oscillator = ctx.createOscillator();
        const amp = ctx.createGain();
        oscillator.type = 'sawtooth';
        oscillator.frequency.setValueAtTime(52, ctx.currentTime);
        amp.gain.setValueAtTime(0.03, ctx.currentTime);
        oscillator.connect(amp);
        amp.connect(ctx.destination);
        oscillator.start();
        hum = { oscillator, amp };
      } catch {
        hum = null;
      }
    },
    stopHum() {
      if (!hum) return;
      try {
        hum.oscillator.stop();
      } catch {
        // Already stopped.
      }
      hum = null;
    },
  };
}
