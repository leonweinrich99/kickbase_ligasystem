// ============================================================================
// Synthetisches Web-Audio-Sounddesign & Haptik für das TCG-Pack-Opening
// (0 KB externe Audio-Assets, 100 % fail-safe, mit persistentem Mute-Schalter)
// ============================================================================

const MUTE_KEY = 'kb_tcg_sound_muted_v1';

let audioCtx = null;

export function isTcgSoundMuted() {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setTcgSoundMuted(muted) {
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // ignore
  }
}

function getCtx() {
  if (typeof window === 'undefined' || isTcgSoundMuted()) return null;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export function triggerHaptic(pattern) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore
  }
}

// Knackiger Metallic-Folien-Aufreiß-Sound (gefiltertes Rauschen + luftiger Pop)
export function playFoilRipSound() {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const duration = 0.34;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      // Körniges Folien-Knistern
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * (0.65 + 0.35 * Math.sin(i * 0.09));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(5200, now + duration);
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    // Sanfter Druck-Pop am Ende des Aufreißens
    const popOsc = ctx.createOscillator();
    const popGain = ctx.createGain();
    popOsc.type = 'sine';
    popOsc.frequency.setValueAtTime(220, now + 0.22);
    popOsc.frequency.exponentialRampToValueAtTime(68, now + 0.36);
    popGain.gain.setValueAtTime(0.001, now + 0.22);
    popGain.gain.linearRampToValueAtTime(0.16, now + 0.24);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    popOsc.connect(popGain);
    popGain.connect(ctx.destination);
    popOsc.start(now + 0.22);
    popOsc.stop(now + 0.4);
  } catch {
    // ignore
  }
}

// Weicher Karten-Wisch-Sound beim Wegwischen zur nächsten Karte
export function playCardSwipeSound() {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const duration = 0.14;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1200, now);
    filter.frequency.exponentialRampToValueAtTime(3400, now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  } catch {
    // ignore
  }
}

// Karten-Flip-Sound je nach Seltenheit: knackiger Flip + edler Akkord für Hits/Holos!
export function playCardFlipSound(tier = 'standard') {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;

    // 1. Subtiler Karten-Schnipp-Whoosh
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.09);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);

    // 2. Harmonischer Glanz-Chime je Seltenheit
    const chords = {
      standard: [523.25], // C5
      star: [587.33, 880.0], // D5 + A5
      crest: [523.25, 659.25, 783.99], // C5 E5 G5
      manager: [523.25, 659.25, 783.99, 1046.5], // C major 8va
      holo: [587.33, 739.99, 880.0, 1174.66], // D major shimmer
      trophy: [523.25, 659.25, 783.99, 987.77, 1318.51], // Cmaj9 Mythic
    };
    const notes = chords[tier] || chords.standard;
    const isBig = tier === 'holo' || tier === 'trophy' || tier === 'manager';

    notes.forEach((freq, idx) => {
      const start = now + 0.08 + idx * (isBig ? 0.048 : 0.035);
      const dur = isBig ? 0.62 : 0.34;
      const o = ctx.createOscillator();
      const ng = ctx.createGain();
      o.type = isBig ? 'sine' : 'triangle';
      o.frequency.setValueAtTime(freq, start);
      ng.gain.setValueAtTime(0.0001, start);
      ng.gain.linearRampToValueAtTime(isBig ? 0.068 : 0.045, start + 0.018);
      ng.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      o.connect(ng);
      ng.connect(ctx.destination);
      o.start(start);
      o.stop(start + dur + 0.02);
    });
  } catch {
    // ignore
  }
}
