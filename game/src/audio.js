// audio.js — one job: the game's sounds, all synthesised in code with
// WebAudio. No audio files, no borrowed music: a ping, a chime, a clunk
// and a beacon tone, each built from plain oscillators.

export function createSfx() {
  let ctx = null;
  let enabled = true;

  function audio() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null) {
    if (!enabled) return;
    const ac = audio();
    if (!ac) return;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    amp.gain.setValueAtTime(gain, ac.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    osc.connect(amp).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur + 0.02);
  }

  return {
    get enabled() {
      return enabled;
    },
    toggle() {
      enabled = !enabled;
      return enabled;
    },
    // Scanner pulse: a short sonar ping that slides down.
    ping() {
      tone(1180, 0.5, 'sine', 0.10, 620);
    },
    // A discovery lands: two-note chime, low then high.
    discover() {
      tone(523, 0.35, 'triangle', 0.12);
      setTimeout(() => tone(784, 0.6, 'triangle', 0.12), 130);
    },
    // Docking clunk: a low thud.
    dock() {
      tone(140, 0.25, 'square', 0.08, 70);
    },
    // Distress beacon: three slow pulses.
    beacon() {
      tone(660, 0.3, 'sine', 0.10);
      setTimeout(() => tone(660, 0.3, 'sine', 0.10), 350);
      setTimeout(() => tone(660, 0.45, 'sine', 0.10), 700);
    },
    // Survey complete: a small rising arpeggio.
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'triangle', 0.11), i * 140));
    },
  };
}
