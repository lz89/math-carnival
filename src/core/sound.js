// Web Audio API synthesizer + optional Chinese voice coach (zero external assets)

let audioCtx = null;
let soundEnabled = true;
let voiceEnabled = false;

function getCtx() {
  if (!soundEnabled) return null;
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!audioCtx) {
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, duration, { type = 'sine', gain = 0.14, delay = 0, slideTo = null } = {}) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const vol = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
  }
  vol.gain.setValueAtTime(0.0001, now);
  vol.gain.linearRampToValueAtTime(gain, now + 0.015);
  vol.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(vol);
  vol.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export const sfx = {
  setSoundEnabled(enabled) {
    soundEnabled = Boolean(enabled);
  },
  isSoundEnabled() {
    return soundEnabled;
  },
  setVoiceEnabled(enabled) {
    voiceEnabled = Boolean(enabled);
    if (!voiceEnabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  },
  isVoiceEnabled() {
    return voiceEnabled;
  },
  speak(text) {
    if (!voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'zh-CN';
      utter.rate = 1.05;
      utter.pitch = 1.1;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore synthesis errors on unsupported browsers
    }
  },
  click() {
    playTone(540, 0.06, { type: 'triangle', gain: 0.1, slideTo: 660 });
  },
  pop() {
    playTone(420, 0.09, { type: 'sine', gain: 0.14, slideTo: 780 });
  },
  tick() {
    playTone(900, 0.035, { type: 'triangle', gain: 0.07, slideTo: 620 });
  },
  cardFlip() {
    playTone(300, 0.08, { type: 'triangle', gain: 0.09, slideTo: 580 });
  },
  thud() {
    playTone(150, 0.12, { type: 'sine', gain: 0.18, slideTo: 70 });
  },
  tumble() {
    playTone(220, 0.16, { type: 'sawtooth', gain: 0.09, slideTo: 95 });
    playTone(170, 0.2, { type: 'triangle', gain: 0.1, delay: 0.08, slideTo: 65 });
  },
  correct() {
    playTone(523.25, 0.11, { type: 'triangle', gain: 0.14, delay: 0 });
    playTone(659.25, 0.12, { type: 'triangle', gain: 0.14, delay: 0.09 });
    playTone(783.99, 0.18, { type: 'triangle', gain: 0.16, delay: 0.18 });
  },
  wrong() {
    playTone(280, 0.14, { type: 'sine', gain: 0.14, delay: 0, slideTo: 210 });
    playTone(210, 0.18, { type: 'sine', gain: 0.12, delay: 0.11, slideTo: 165 });
  },
  win() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      playTone(n, i === 3 ? 0.42 : 0.14, {
        type: 'triangle',
        gain: 0.16,
        delay: i * 0.1,
      });
    });
  },
  countdownBeep(final = false) {
    playTone(final ? 880 : 660, final ? 0.22 : 0.09, { type: 'sine', gain: 0.12 });
  },
};
