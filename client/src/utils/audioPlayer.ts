import type { AmbienceKind, BgmPreset, MovieProject, SfxId } from '@shared/types';
import {
  AUDIO_SAMPLE_RATE,
  BGM_CROSSFADE_SEC,
  synthesizeAmbience,
  synthesizeBgmSamples,
  synthesizeSfxSamples,
} from '@shared/audio/proceduralAudio';
import { buildSoundPlan, soundAt, type SoundPlan } from '@shared/audio/soundDesign';
import { getSceneBounds } from '@shared/engine/timeline';

interface LoopVoice {
  src: AudioBufferSourceNode;
  gain: GainNode;
}

class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private bgmSource: AudioBufferSourceNode | null = null;
  private bgmGain: GainNode | null = null;
  private lastSpeechAt = -10;
  /** Bản nhạc đang phát (nhạc đổi theo tâm trạng trường đoạn) */
  private bgmPresetPlaying: BgmPreset | null = null;
  private bgmSegmentGain = 1;
  private bgmBuffers = new Map<BgmPreset, AudioBuffer>();
  private ambienceBuffers = new Map<AmbienceKind, AudioBuffer>();
  private ambienceVoices = new Map<AmbienceKind, LoopVoice>();
  private plan: SoundPlan | null = null;
  private planFor: MovieProject | null = null;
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
    this.bgmPresetPlaying = null;
    for (const v of this.ambienceVoices.values()) this.stopVoice(v, 0);
    this.ambienceVoices.clear();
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

      // Nhạc mã sinh: bắt đầu ở nhịp tick đầu tiên theo đoạn nhạc của thời điểm đang xem
      this.ensureContext();
      this.getPlan(project);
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

    // Thiết kế âm thanh: nhạc theo đoạn, tiếng nền, tiếng động theo hành động
    const plan = this.getPlan(project);
    for (const e of plan.sfx) {
      if (globalTimeSec >= e.startSec && globalTimeSec < e.startSec + 0.2 && !this.triggeredKeys.has(e.key)) {
        this.triggeredKeys.add(e.key);
        this.playSfx(e.sfx, e.gain ?? 1, e.pan ?? 0);
      }
    }
    if (!project.customBgmUrl) this.updateMusic(project, plan, globalTimeSec);
    this.updateAmbience(plan, globalTimeSec, ducked);
    if (this.customBgmEl && project.customBgmUrl) {
      const targetVol = (project.bgmVolume ?? 0.35) * (ducked ? 0.16 : 0.55);
      this.customBgmEl.volume = Math.min(1, Math.max(0, targetVol));
    }
    if (this.bgmGain && this.ctx) {
      const target = (project.bgmVolume ?? 0.35) * (ducked ? 0.14 : 0.45) * this.bgmSegmentGain;
      this.bgmGain.gain.setTargetAtTime(target, this.ctx.currentTime, ducked ? 0.07 : 0.4);
    }
  }

  public playSfx(sfx: SfxId, volume = 1, pan = 0): void {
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
      gain.gain.value = 0.55 * volume;
      src.connect(gain);
      if (pan && typeof ctx.createStereoPanner === 'function') {
        const p = ctx.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, pan));
        gain.connect(p);
        p.connect(ctx.destination);
      } else {
        gain.connect(ctx.destination);
      }
      src.start();
    } catch {
      // Ignore Web Audio errors during preview
    }
  }

  private getPlan(project: MovieProject): SoundPlan {
    if (this.planFor !== project || !this.plan) {
      this.plan = buildSoundPlan(project);
      this.planFor = project;
    }
    return this.plan;
  }

  private loopBuffer(samples: Float32Array): AudioBuffer {
    const ctx = this.ensureContext();
    const buf = ctx.createBuffer(1, samples.length, AUDIO_SAMPLE_RATE);
    buf.copyToChannel(new Float32Array(samples), 0);
    return buf;
  }

  private startLoop(buf: AudioBuffer, volume: number, fadeSec: number): LoopVoice {
    const ctx = this.ensureContext();
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const gain = ctx.createGain();
    // Mở dần theo hằng số thời gian (cùng kiểu với nén nhạc ở tick → không giật)
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.setTargetAtTime(volume, ctx.currentTime, Math.max(0.05, fadeSec / 3));
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    return { src, gain };
  }

  private stopVoice(v: LoopVoice, fadeSec: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    try {
      v.gain.gain.cancelScheduledValues(ctx.currentTime);
      v.gain.gain.setValueAtTime(v.gain.gain.value, ctx.currentTime);
      v.gain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + Math.max(0.02, fadeSec));
      v.src.stop(ctx.currentTime + Math.max(0.03, fadeSec) + 0.05);
    } catch {
      // ignore
    }
  }

  /** Đổi bản nhạc khi sang đoạn có tâm trạng khác (crossfade như bản xuất) */
  private updateMusic(project: MovieProject, plan: SoundPlan, t: number): void {
    const seg = soundAt(plan, t).segment;
    const preset: BgmPreset = seg?.preset ?? project.bgm;
    this.bgmSegmentGain = seg?.gain ?? 1;
    if (preset === this.bgmPresetPlaying) return;
    const hadPrev = !!this.bgmSource;
    if (this.bgmSource && this.bgmGain) this.stopVoice({ src: this.bgmSource, gain: this.bgmGain }, BGM_CROSSFADE_SEC);
    this.bgmSource = null;
    this.bgmGain = null;
    this.bgmPresetPlaying = preset;
    if (preset === 'none') return;
    let buf = this.bgmBuffers.get(preset);
    if (!buf) {
      buf = this.loopBuffer(synthesizeBgmSamples(preset, 12, AUDIO_SAMPLE_RATE));
      this.bgmBuffers.set(preset, buf);
    }
    const v = this.startLoop(buf, (project.bgmVolume ?? 0.35) * 0.45 * this.bgmSegmentGain, hadPrev ? BGM_CROSSFADE_SEC : 0.6);
    this.bgmSource = v.src;
    this.bgmGain = v.gain;
  }

  /** Bật/tắt dần tiếng nền theo cảnh */
  private updateAmbience(plan: SoundPlan, t: number, ducked: boolean): void {
    const active = soundAt(plan, t).ambience;
    for (const [kind, v] of this.ambienceVoices) {
      if (!active.some((a) => a.kind === kind)) {
        this.stopVoice(v, 0.6);
        this.ambienceVoices.delete(kind);
      }
    }
    for (const a of active) {
      const vol = a.gain * 0.5 * (ducked ? 0.45 : 1);
      const cur = this.ambienceVoices.get(a.kind);
      if (cur && this.ctx) {
        cur.gain.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.3);
        continue;
      }
      let buf = this.ambienceBuffers.get(a.kind);
      if (!buf) {
        buf = this.loopBuffer(synthesizeAmbience(a.kind, 8, AUDIO_SAMPLE_RATE));
        this.ambienceBuffers.set(a.kind, buf);
      }
      this.ambienceVoices.set(a.kind, this.startLoop(buf, vol, 0.6));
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
