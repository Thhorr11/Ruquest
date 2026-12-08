export type AudioCueLanguage = "id" | "en";
export type AudioCueInterval = "1km" | "500m" | "5min";

export interface AudioCoachPreferences {
  enabled: boolean;
  language: AudioCueLanguage;
  interval: AudioCueInterval;
}

export const DEFAULT_AUDIO_PREFS: AudioCoachPreferences = {
  enabled: true,
  language: "id",
  interval: "1km",
};

const STORAGE_KEY = "runquest-audio-coach-prefs";

export function loadAudioCoachPrefs(): AudioCoachPreferences {
  if (typeof window === "undefined") return DEFAULT_AUDIO_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_AUDIO_PREFS;
    const parsed = JSON.parse(raw) as Partial<AudioCoachPreferences>;
    return {
      enabled: typeof parsed.enabled === "boolean" ? parsed.enabled : DEFAULT_AUDIO_PREFS.enabled,
      language: parsed.language === "en" || parsed.language === "id" ? parsed.language : "id",
      interval:
        parsed.interval === "1km" || parsed.interval === "500m" || parsed.interval === "5min"
          ? parsed.interval
          : "1km",
    };
  } catch {
    return DEFAULT_AUDIO_PREFS;
  }
}

export function saveAudioCoachPrefs(prefs: AudioCoachPreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Storage quota or private mode may reject writes; ignore safely.
  }
}

export function triggerHaptic(pattern: number | number[] = 40): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore if vibration is blocked.
    }
  }
}

export function playChime(kind: "start" | "milestone" | "complete" = "milestone"): void {
  if (typeof window === "undefined") return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const notes =
      kind === "complete"
        ? [523.25, 659.25, 783.99]
        : kind === "start"
          ? [440, 587.33]
          : [587.33, 783.99];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const startTime = ctx.currentTime + idx * 0.11;
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, startTime);
      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.exponentialRampToValueAtTime(0.14, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + 0.2);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Web Audio may require prior user gesture.
  }
}

export function formatSpokenPace(
  paceSecondsPerKm: number | null,
  language: AudioCueLanguage
): string | null {
  if (!paceSecondsPerKm || !Number.isFinite(paceSecondsPerKm) || paceSecondsPerKm <= 0) {
    return null;
  }
  const rounded = Math.round(paceSecondsPerKm);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  if (language === "id") {
    return secs > 0
      ? `${mins} menit ${secs} detik per kilometer`
      : `${mins} menit per kilometer`;
  }
  return secs > 0
    ? `${mins} minutes ${secs} seconds per kilometer`
    : `${mins} minutes per kilometer`;
}

export function formatSplitAnnouncement(params: {
  distanceMeters: number;
  elapsedSeconds: number;
  paceSecondsPerKm: number | null;
  language: AudioCueLanguage;
  zoneStatus?: "on_target" | "too_fast" | "relaxed" | null;
}): string {
  const kmText = (params.distanceMeters / 1000).toFixed(1).replace(/\.0$/, "");
  const totalMins = Math.floor(params.elapsedSeconds / 60);
  const spokenPace = formatSpokenPace(params.paceSecondsPerKm, params.language);

  if (params.language === "id") {
    const parts = [`Jarak ${kmText} kilometer selesai.`];
    if (spokenPace) parts.push(`Pace rata-rata ${spokenPace}.`);
    else if (totalMins > 0) parts.push(`Waktu berjalan ${totalMins} menit.`);

    if (params.zoneStatus === "too_fast") {
      parts.push("Pace sedikit terlalu cepat, pelankan agar napas tetap nyaman.");
    } else if (params.zoneStatus === "on_target") {
      parts.push("Zona usaha pas, pertahankan ritme.");
    }
    return parts.join(" ");
  }

  const parts = [`${kmText} kilometers complete.`];
  if (spokenPace) parts.push(`Average pace ${spokenPace}.`);
  else if (totalMins > 0) parts.push(`Elapsed time ${totalMins} minutes.`);

  if (params.zoneStatus === "too_fast") {
    parts.push("Slightly faster than target, ease back to stay conversational.");
  } else if (params.zoneStatus === "on_target") {
    parts.push("Right in your target effort zone.");
  }
  return parts.join(" ");
}

export function speakAudioCue(text: string, language: AudioCueLanguage): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return false;
  }
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language === "id" ? "id-ID" : "en-US";
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    synth.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function announceTestCue(language: AudioCueLanguage): void {
  playChime("milestone");
  triggerHaptic([35, 50, 35]);
  const sample =
    language === "id"
      ? "Runquest audio coach aktif. Pace rata-rata 6 menit 15 detik per kilometer. Zona usaha pas."
      : "Runquest audio coach ready. Average pace 6 minutes 15 seconds per kilometer. Right in your target effort zone.";
  speakAudioCue(sample, language);
}
