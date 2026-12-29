let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

/**
 * Feedback sensorial ao bipar um item:
 * - Bip sonoro leve via Web Audio API
 * - Vibração curta (navigator.vibrate) em dispositivos móveis
 */
export function triggerScanFeedback(type: "success" | "new" = "success") {
  // 1. Vibração curta
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(type === "success" ? 55 : [45, 45, 45]);
    } catch {
      // ignore unsupported
    }
  }

  // 2. Bip sonoro leve via Web Audio API
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(type === "success" ? 1040 : 720, now);
    if (type === "success") {
      oscillator.frequency.exponentialRampToValueAtTime(1320, now + 0.06);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    oscillator.connect(gain);
    gain.connect(ctx.destination);

    oscillator.start(now);
    oscillator.stop(now + 0.12);
  } catch {
    // ignore autoplay restriction
  }
}
