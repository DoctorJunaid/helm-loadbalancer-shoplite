// Lightweight tactile feedback helper:
// - Mobile: subtle Web Vibration API pulse on confirmed actions (never spammed)
// - Desktop/All: ultra-subtle Web Audio mechanical tap (respects reduced-motion & user toggle)

let audioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone({ freq = 520, duration = 0.025, gain = 0.03, type = 'sine' }) {
  try {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // Ignore audio context restrictions
  }
}

export const haptics = {
  tap() {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(8);
    }
    playTone({ freq: 440, duration: 0.02, gain: 0.018, type: 'triangle' });
  },
  success() {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([12, 30, 18]);
    }
    playTone({ freq: 587, duration: 0.05, gain: 0.025, type: 'sine' });
    setTimeout(() => playTone({ freq: 880, duration: 0.07, gain: 0.022, type: 'sine' }), 55);
  },
  error() {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([25, 40, 25]);
    }
    playTone({ freq: 220, duration: 0.09, gain: 0.028, type: 'triangle' });
  },
};
