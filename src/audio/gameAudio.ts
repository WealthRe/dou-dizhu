type SoundName =
  | "tap"
  | "call"
  | "pass"
  | "double"
  | "play"
  | "bomb"
  | "rocket"
  | "win"
  | "lose";

type AudioSnapshot = {
  musicEnabled: boolean;
  sfxEnabled: boolean;
};

const hasWindow = typeof window !== "undefined";

class GameAudio {
  private context: AudioContext | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicEnabled = hasWindow ? localStorage.getItem("doudizhu.music") !== "off" : true;
  private sfxEnabled = hasWindow ? localStorage.getItem("doudizhu.sfx") !== "off" : true;

  snapshot(): AudioSnapshot {
    return { musicEnabled: this.musicEnabled, sfxEnabled: this.sfxEnabled };
  }

  setMusicEnabled(enabled: boolean) {
    this.musicEnabled = enabled;
    if (hasWindow) localStorage.setItem("doudizhu.music", enabled ? "on" : "off");
    if (enabled) void this.startMusic();
    else this.stopMusic();
  }

  setSfxEnabled(enabled: boolean) {
    this.sfxEnabled = enabled;
    if (hasWindow) localStorage.setItem("doudizhu.sfx", enabled ? "on" : "off");
  }

  async startMusic() {
    if (!this.musicEnabled || this.musicTimer !== null) return;
    const context = await this.ensureContext();
    if (!context) return;
    this.musicTimer = window.setInterval(() => this.playMusicNote(), 640);
    this.playMusicNote();
  }

  stopMusic() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  async play(name: SoundName) {
    if (!this.sfxEnabled) return;
    const context = await this.ensureContext();
    if (!context) return;
    const patterns: Record<SoundName, Array<[number, number, number]>> = {
      tap: [[420, 0.045, 0.035]],
      call: [[520, 0.09, 0.05], [760, 0.1, 0.045]],
      pass: [[230, 0.11, 0.04]],
      double: [[520, 0.08, 0.045], [840, 0.1, 0.05], [1040, 0.1, 0.045]],
      play: [[620, 0.06, 0.045]],
      bomb: [[110, 0.18, 0.09], [92, 0.22, 0.08]],
      rocket: [[420, 0.08, 0.05], [720, 0.1, 0.05], [1180, 0.16, 0.05]],
      win: [[660, 0.08, 0.045], [880, 0.09, 0.045], [1100, 0.16, 0.045]],
      lose: [[310, 0.12, 0.045], [220, 0.18, 0.04]]
    };
    patterns[name].forEach(([frequency, duration, gain], index) => {
      this.playTone(context, frequency, duration, gain, index * 0.08, name === "bomb" ? "sawtooth" : "sine");
    });
  }

  private async ensureContext() {
    if (!hasWindow) return null;
    const AudioContextCtor = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContextCtor) return null;
    this.context ??= new AudioContextCtor();
    if (this.context.state === "suspended") await this.context.resume();
    return this.context;
  }

  private playMusicNote() {
    if (!this.context || !this.musicEnabled) return;
    const notes = [262, 330, 392, 523, 392, 330, 294, 392];
    const frequency = notes[this.musicStep % notes.length];
    this.musicStep += 1;
    this.playTone(this.context, frequency, 0.18, 0.018, 0, "triangle");
  }

  private playTone(context: AudioContext, frequency: number, duration: number, gainValue: number, delay: number, type: OscillatorType) {
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.04);
  }
}

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}

export const gameAudio = new GameAudio();
