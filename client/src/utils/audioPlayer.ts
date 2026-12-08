import type { BgmPreset, MovieProject, SfxId } from '@shared/types';
import {
  AUDIO_SAMPLE_RATE,
  synthesizeBgmSamples,
  synthesizeSfxSamples,
} from '@shared/audio/proceduralAudio';
import { getSceneBounds } from '@shared/engine/timeline';

class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private bgmSource: AudioBufferSourceNode | null = null;
  private bgmGain: GainNode | null = null;
  private lastSpeechAt = -10;
  private bgmPresetLoaded: BgmPreset | null = null;
  private bgmBuffer: AudioBuffer | null = null;
  private customBgmEl: HTMLAudioElement | null = null;
  private customBgmUrlLoaded: string | null = null;
  private sfxBuffers = new Map<SfxId, AudioBuffer>();
  private ttsElements = new Map<string, HTMLAudioElement>();
  private triggeredKeys = new Set<string>();
  private lastTickTime = -1;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public stopAll(): void {
    if (this.bgmSource) {
      try {
        this.bgmSource.stop();
      } catch {
        // ignore
      }
      this.bgmSource.disconnect();
      this.bgmSource = null;
    }
    if (this.customBgmEl) {
      this.customBgmEl.pause();
    }
    for (const el of this.ttsElements.values()) {
      el.pause();
    }
    this.triggeredKeys.clear();
    this.lastTickTime = -1;
  }

  public startPlayback(project: MovieProject, muted: boolean, speed: number): void {
    this.stopAll();
    if (muted) return;
    try {
      if (project.customBgmUrl) {
        if (!this.customBgmEl || this.customBgmUrlLoaded !== project.customBgmUrl) {
          this.customBgmEl = new Audio(project.customBgmUrl);
          this.customBgmEl.loop = true;
          this.customBgmUrlLoaded = project.customBgmUrl;
        }
        this.customBgmEl.volume = Math.min(1, Math.max(0, (project.bgmVolume ?? 0.35) * 0.55));
        this.customBgmEl.currentTime = 0;
        this.customBgmEl.play().catch(() => {});
        return;
      }

      const ctx = this.ensureContext();
      if (project.bgm && project.bgm !== 'none') {
        if (this.bgmPresetLoaded !== project.bgm || !this.bgmBuffer) {
          const samples = synthesizeBgmSamples(project.bgm, 12, AUDIO_SAMPLE_RATE);
          if (samples.length > 0) {
            const buf = ctx.createBuffer(1, samples.length, AUDIO_SAMPLE_RATE);
            buf.copyToChannel(new Float32Array(samples), 0);
            this.bgmBuffer = buf;
            this.bgmPresetLoaded = project.bgm;
          }
        }
        if (this.bgmBuffer) {
          const src = ctx.createBufferSource();
          src.buffer = this.bgmBuffer;
          src.loop = true;
          const gain = ctx.createGain();
          gain.gain.value = (project.bgmVolume ?? 0.35) * 0.45;
          src.connect(gain);
          gain.connect(ctx.destination);
          src.start();
          this.bgmSource = src;
          this.bgmGain = gain;
        }
      }
    } catch (err) {
      console.warn('StudioAudio startPlayback warning:', err);
    }
    void speed;
  }

  public tick(project: MovieProject, globalTimeSec: number, muted: boolean, speed: number): void {
    if (muted) return;
    const bounds = getSceneBounds(project);

    // Clear triggers when user scrubs backwards
    if (globalTimeSec < this.lastTickTime - 0.1) {
      this.triggeredKeys.clear();
    }
    this.lastTickTime = globalTimeSec;

    let speakingNow = false;
    for (let i = 0; i < project.scenes.length; i++) {
      const sc = project.scenes[i];
      const sb = bounds[i];
      if (!sb) continue;
      if (
        (project.transitionSfx ?? true) &&
        i > 0 &&
        (sc.transition ?? project.defaultTransition ?? 'fade') !== 'cut' &&
        globalTimeSec >= sb.startSec &&
        globalTimeSec < sb.startSec + 0.18
      ) {
        const trKey = `tr_sfx_${sc.id}`;
        if (!this.triggeredKeys.has(trKey)) {
          this.triggeredKeys.add(trKey);
          this.playSfx('whoosh');
        }
      }

      if (globalTimeSec < sb.startSec - 0.2 || globalTimeSec > sb.endSec + 0.2) continue;
      const localT = globalTimeSec - sb.startSec;

      for (const dlg of sc.dialogues) {
        const dur = dlg.audioDuration || dlg.duration || 2.5;
        if (localT >= dlg.startTime && localT <= dlg.startTime + dur) {
          speakingNow = true;
        }
        if (
          dlg.audioUrl &&
          localT >= dlg.startTime &&
          localT < dlg.startTime + 0.25
        ) {
          const key = `tts_${sc.id}_${dlg.id}`;
          if (!this.triggeredKeys.has(key)) {
            this.triggeredKeys.add(key);
            this.playTtsUrl(dlg.audioUrl, speed);
          }
        }
      }

      for (const prop of sc.props) {
        if (
          prop.sfx &&
          prop.sfx !== 'none' &&
          localT >= prop.startTime &&
          localT < prop.startTime + 0.2
        ) {
          const key = `sfx_${sc.id}_${prop.id}`;
          if (!this.triggeredKeys.has(key)) {
            this.triggeredKeys.add(key);
            this.playSfx(prop.sfx);
          }
        }
      }

      for (const tc of sc.texts) {
        if (tc.sfx && tc.sfx !== 'none' && localT >= tc.startTime && localT < tc.startTime + 0.2) {
          const key = `sfx_${sc.id}_${tc.id}`;
          if (!this.triggeredKeys.has(key)) {
            this.triggeredKeys.add(key);
            this.playSfx(tc.sfx);
          }
        }
      }
    }

    // Nén nhạc nền mượt khi xem thử: giữ nén qua khoảng nghỉ ngắn giữa câu/cảnh (giống bản xuất)
    if (speakingNow) this.lastSpeechAt = globalTimeSec;
    const ducked = speakingNow || Math.abs(globalTimeSec - this.lastSpeechAt) < 1.2;
    if (this.customBgmEl && project.customBgmUrl) {
      const targetVol = (project.bgmVolume ?? 0.35) * (ducked ? 0.16 : 0.55);
      this.customBgmEl.volume = Math.min(1, Math.max(0, targetVol));
    }
    if (this.bgmGain && this.ctx) {
      const target = (project.bgmVolume ?? 0.35) * (ducked ? 0.14 : 0.45);
      this.bgmGain.gain.setTargetAtTime(target, this.ctx.currentTime, ducked ? 0.07 : 0.4);
    }
  }

  public playSfx(sfx: SfxId): void {
    if (!sfx || sfx === 'none') return;
    try {
      const ctx = this.ensureContext();
      let buf = this.sfxBuffers.get(sfx);
      if (!buf) {
        const samples = synthesizeSfxSamples(sfx, AUDIO_SAMPLE_RATE);
        if (samples.length === 0) return;
        buf = ctx.createBuffer(1, samples.length, AUDIO_SAMPLE_RATE);
        buf.copyToChannel(new Float32Array(samples), 0);
        this.sfxBuffers.set(sfx, buf);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      gain.gain.value = 0.55;
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start();
    } catch {
      // Ignore Web Audio errors during preview
    }
  }

  public playTtsUrl(url: string, speed = 1): void {
    let el = this.ttsElements.get(url);
    if (!el) {
      if (this.ttsElements.size >= 40) {
        const oldestKey = this.ttsElements.keys().next().value;
        if (oldestKey) {
          const oldest = this.ttsElements.get(oldestKey);
          oldest?.pause();
          this.ttsElements.delete(oldestKey);
        }
      }
      el = new Audio(url);
      this.ttsElements.set(url, el);
    } else {
      // Refresh LRU position
      this.ttsElements.delete(url);
      this.ttsElements.set(url, el);
    }
    el.currentTime = 0;
    el.playbackRate = speed;
    el.play().catch(() => {});
  }
}

export const studioAudio = new StudioAudioEngine();
