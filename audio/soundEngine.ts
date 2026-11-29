const SOUND_PATHS = {
  kick: "/assets/aistudio/kick_846e58e6.wav",
  wall: "/assets/aistudio/wall2_60ec283b.wav",
  run: "/assets/aistudio/run_6d422cee.wav",
  goal: "/assets/aistudio/goalcheer_ea27015a.wav",
} as const;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private buffers: Partial<Record<keyof typeof SOUND_PATHS, AudioBuffer>> = {};
  private loadingStarted = false;

  private runAudio: HTMLAudioElement | null = null;
  private isRunningPlaying = false;

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.setRunning(false, false);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    if (!this.loadingStarted) {
      this.loadingStarted = true;
      void this.preloadBuffers();
    }
    return this.ctx;
  }

  private async preloadBuffers(): Promise<void> {
    if (!this.ctx) return;
    const entries = Object.entries(SOUND_PATHS) as Array<
      [keyof typeof SOUND_PATHS, string]
    >;
    await Promise.all(
      entries.map(async ([key, url]) => {
        if (key === "run") return; // run uses looping HTMLAudioElement for smooth continuous footsteps
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          if (this.ctx) {
            this.buffers[key] = await this.ctx.decodeAudioData(arr);
          }
        } catch {
          // Graceful fallback to synth if audio decode fails
        }
      }),
    );
  }

  public unlock(): void {
    this.ensureContext();
    if (typeof window !== "undefined" && !this.runAudio) {
      const audio = new Audio(SOUND_PATHS.run);
      audio.loop = true;
      audio.volume = 0.24;
      audio.preload = "auto";
      this.runAudio = audio;
    }
  }

  private playBuffer(
    key: keyof typeof SOUND_PATHS,
    volume: number,
    playbackRate = 1,
  ): boolean {
    const ctx = this.ensureContext();
    const buffer = this.buffers[key];
    if (!ctx || !buffer || this.muted) return false;

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = playbackRate;

    const gain = ctx.createGain();
    gain.gain.value = Math.max(0, Math.min(1, volume));

    source.connect(gain);
    gain.connect(ctx.destination);
    source.start(0);
    return true;
  }

  public setRunning(running: boolean, sprinting: boolean): void {
    if (this.muted || !running) {
      if (this.runAudio && this.isRunningPlaying) {
        this.runAudio.pause();
        this.isRunningPlaying = false;
      }
      return;
    }

    if (!this.runAudio && typeof window !== "undefined") {
      const audio = new Audio(SOUND_PATHS.run);
      audio.loop = true;
      audio.preload = "auto";
      this.runAudio = audio;
    }

    if (!this.runAudio) return;
    this.runAudio.volume = sprinting ? 0.34 : 0.22;
    this.runAudio.playbackRate = sprinting ? 1.26 : 1.0;

    if (!this.isRunningPlaying) {
      this.isRunningPlaying = true;
      this.runAudio.play().catch(() => {
        this.isRunningPlaying = false;
      });
    }
  }

  public playKick(power = 0.5): void {
    if (this.muted) return;
    const vol = Math.min(0.9, 0.42 + power * 0.48);
    const rate = 0.94 + power * 0.16;
    if (this.playBuffer("kick", vol, rate)) return;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(135 + power * 60, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
    gain.gain.setValueAtTime(Math.min(0.45, 0.16 + power * 0.28), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playWallBounce(power = 0.5): void {
    if (this.muted) return;
    const vol = Math.min(0.85, 0.3 + power * 0.55);
    const rate = 0.92 + power * 0.15;
    if (this.playBuffer("wall", vol, rate)) return;
    this.playBounce(power);
  }

  public playBounce(power = 0.3): void {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.08);

    gain.gain.setValueAtTime(Math.min(0.2, 0.06 + power * 0.12), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playPostClang(): void {
    if (this.muted) return;
    if (this.playBuffer("wall", 0.85, 1.18)) return;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [620, 940].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.94, now + 0.35);

      gain.gain.setValueAtTime(idx === 0 ? 0.22 : 0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
    });
  }

  public playWhistle(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(2680, now);

    lfo.type = "sine";
    lfo.frequency.setValueAtTime(36, now);
    lfoGain.gain.setValueAtTime(95, now);

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.03);
    gain.gain.setValueAtTime(0.14, now + 0.28);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    osc.connect(gain);
    gain.connect(ctx.destination);

    lfo.start(now);
    osc.start(now);
    lfo.stop(now + 0.43);
    osc.stop(now + 0.43);
  }

  public playGoalCheer(): void {
    if (this.muted) return;
    if (this.playBuffer("goal", 0.78, 1.0)) return;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = ctx.sampleRate * 1.4;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.7;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(650, now);
    filter.frequency.linearRampToValueAtTime(1150, now + 0.45);
    filter.frequency.linearRampToValueAtTime(750, now + 1.3);
    filter.Q.value = 0.85;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.15);
    gain.gain.setValueAtTime(0.2, now + 0.65);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.38);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 1.4);
  }
}

export const soundEngine = new SoundEngine();
