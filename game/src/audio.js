// audio.js — every sound is synthesized with WebAudio, no audio files.
// One job: give thrust, scans, discoveries and alarms a voice.

export function createAudio() {
  return {
    context: null,
    muted: false,
    thrustOsc: null,
    thrustGain: null,
    thrustFilter: null,
  };
}

// Browsers only allow audio after a user gesture; call this from a click or key.
export function ensureAudio(audio) {
  if (audio.context) {
    if (audio.context.state === 'suspended') audio.context.resume();
    return;
  }
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    audio.context = new Ctor();
    // Thrust hum: a low sawtooth through a low-pass filter, gain follows thrust.
    audio.thrustOsc = audio.context.createOscillator();
    audio.thrustOsc.type = 'sawtooth';
    audio.thrustOsc.frequency.value = 52;
    audio.thrustFilter = audio.context.createBiquadFilter();
    audio.thrustFilter.type = 'lowpass';
    audio.thrustFilter.frequency.value = 220;
    audio.thrustGain = audio.context.createGain();
    audio.thrustGain.gain.value = 0;
    audio.thrustOsc.connect(audio.thrustFilter);
    audio.thrustFilter.connect(audio.thrustGain);
    audio.thrustGain.connect(audio.context.destination);
    audio.thrustOsc.start();
  } catch {
    audio.context = null;
  }
}

function tone(audio, frequency, duration, type, volume, when = 0) {
  if (!audio.context || audio.muted) return;
  const now = audio.context.currentTime + when;
  const osc = audio.context.createOscillator();
  const gain = audio.context.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(audio.context.destination);
  osc.start(now);
  osc.stop(now + duration + 0.05);
}

export function setThrustSound(audio, thrusting) {
  if (!audio.context || !audio.thrustGain) return;
  const target = audio.muted || !thrusting ? 0 : 0.05;
  audio.thrustGain.gain.setTargetAtTime(target, audio.context.currentTime, 0.08);
}

export function playScanPing(audio) {
  tone(audio, 1180, 0.18, 'sine', 0.12);
  tone(audio, 1760, 0.14, 'sine', 0.06, 0.09);
}

export function playDiscovery(audio) {
  // A small rising arpeggio: the discovery landing.
  [523, 659, 784, 1046].forEach((freq, i) => tone(audio, freq, 0.5, 'triangle', 0.14, i * 0.09));
}

export function playClick(audio) {
  tone(audio, 880, 0.07, 'square', 0.06);
}

export function playAlarm(audio) {
  tone(audio, 330, 0.22, 'square', 0.08);
  tone(audio, 247, 0.3, 'square', 0.08, 0.24);
}

export function playDock(audio) {
  tone(audio, 392, 0.3, 'sine', 0.1);
  tone(audio, 587, 0.4, 'sine', 0.1, 0.12);
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.context && audio.thrustGain) {
    audio.thrustGain.gain.value = 0;
  }
  return audio.muted;
}
