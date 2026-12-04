/**
 * Procedural Web Audio synthesizer for subtle Canyon Kingdom tactile sounds
 * plus a non-overlapping browser SpeechSynthesis voice callout manager.
 */

class WarCouncilAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private voiceMuted = false;
  private musicVolume = 0.22;
  private ambience: HTMLAudioElement | null = null;
  private musicFadeTimer: number | null = null;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** Looping kingdom ambience. Only starts from a user gesture; fades in and out. */
  public setMusicEnabled(enabled: boolean) {
    if (typeof window === 'undefined') return;
    if (!this.ambience) {
      this.ambience = new Audio('/assets/audio/kingdom-ambience.mp3');
      this.ambience.loop = true;
      this.ambience.preload = 'metadata';
    }
    const audio = this.ambience;
    if (this.musicFadeTimer) window.clearInterval(this.musicFadeTimer);
    const started = window.performance.now();
    if (enabled) {
      audio.volume = 0;
      audio.play().catch(() => {});
      this.musicFadeTimer = window.setInterval(() => {
        const elapsed = window.performance.now() - started;
        audio.volume = Math.min(this.musicVolume, (elapsed / 900) * this.musicVolume);
        if (elapsed >= 900 && this.musicFadeTimer) {
          window.clearInterval(this.musicFadeTimer);
          this.musicFadeTimer = null;
        }
      }, 50);
    } else {
      const startVol = audio.volume;
      this.musicFadeTimer = window.setInterval(() => {
        const elapsed = window.performance.now() - started;
        audio.volume = Math.max(0, startVol * (1 - elapsed / 450));
        if (elapsed >= 450 && this.musicFadeTimer) {
          window.clearInterval(this.musicFadeTimer);
          this.musicFadeTimer = null;
          audio.pause();
        }
      }, 30);
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.stopSpeech();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVoiceMuted(muted: boolean) {
    this.voiceMuted = muted;
    if (muted) {
      this.stopSpeech();
    }
  }

  public isVoiceMuted(): boolean {
    return this.voiceMuted;
  }

  public playClick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.055);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playMessage() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.09);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playReject() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Low war drum thud + descending brass buzz
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(72, now + 0.35);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playApprove() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.085;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }

  public playCalloutPing() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.setValueAtTime(880, now + 0.08);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  /**
   * Speaks a short callout using Browser SpeechSynthesis.
   * Always cancels any active utterance first so voices NEVER overlap.
   */
  public speak(text: string, options?: { rate?: number; pitch?: number }) {
    if (
      this.muted ||
      this.voiceMuted ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = options?.rate ?? 1.05;
      utterance.pitch = options?.pitch ?? 1.0;
      utterance.volume = 0.9;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Speech synthesis may be unavailable in some browsers; fail silently.
    }
  }

  public stopSpeech() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }
}

export const warAudio = new WarCouncilAudio();
