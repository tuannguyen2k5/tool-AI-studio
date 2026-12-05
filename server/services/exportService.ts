import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import ffmpegPath from 'ffmpeg-static';
import type { ExportJobState, MovieProject } from '../../shared/types.js';
import {
  AUDIO_SAMPLE_RATE,
  type DialogueMixTrack,
  encodeWav,
  mixMasterAudio,
  type SfxMixEvent,
} from '../../shared/audio/proceduralAudio.js';
import {
  getProjectDuration,
  getSceneBounds,
  locateSceneAtTime,
  renderMovieFrame,
} from '../../shared/engine/renderFrame.js';
import { getResolution } from '../../shared/engine/styleUtils.js';
import { generateSrt } from '../../shared/utils/srt.js';
import { EXPORTS_DIR, TTS_CACHE_DIR } from '../utils/storage.js';
import { decodeMp3ToMonoFloat32, synthesizeProjectTts } from './ttsService.js';

let fontsRegistered = false;
export function ensureCanvasFonts(): void {
  if (fontsRegistered) return;
  fontsRegistered = true;
  const candidates: [string, string][] = [
    ['C:/Windows/Fonts/segoeui.ttf', 'Segoe UI'],
    ['C:/Windows/Fonts/segoeuib.ttf', 'Segoe UI'],
    ['C:/Windows/Fonts/arial.ttf', 'Arial'],
    ['C:/Windows/Fonts/arialbd.ttf', 'Arial'],
    ['C:/Windows/Fonts/tahoma.ttf', 'Tahoma'],
    ['C:/Windows/Fonts/tahomabd.ttf', 'Tahoma'],
  ];
  for (const [fontPath, family] of candidates) {
    try {
      GlobalFonts.registerFromPath(fontPath, family);
    } catch {
      // Ignore missing font file
    }
  }
}

export interface ExportOptions {
  resolution?: '1080p' | '720p';
  fps?: 30 | 24;
  burnSubtitles?: boolean;
  includeAudio?: boolean;
}

type ProgressListener = (state: ExportJobState) => void;

class ExportManager {
  private jobs = new Map<string, ExportJobState>();
  private cancelled = new Set<string>();
  private listeners = new Map<string, Set<ProgressListener>>();
  /** Xuất lần lượt từng video (render song song làm máy quá tải và chậm cả hai) */
  private chain: Promise<unknown> = Promise.resolve();

  getJob(jobId: string): ExportJobState | undefined {
    return this.jobs.get(jobId);
  }

  subscribe(jobId: string, fn: ProgressListener): () => void {
    let set = this.listeners.get(jobId);
    if (!set) {
      set = new Set();
      this.listeners.set(jobId, set);
    }
    set.add(fn);
    const current = this.jobs.get(jobId);
    if (current) fn(current);
    return () => {
      set?.delete(fn);
    };
  }

  cancel(jobId: string): boolean {
    if (!this.jobs.has(jobId)) return false;
    this.cancelled.add(jobId);
    return true;
  }

  private emit(state: ExportJobState) {
    this.jobs.set(state.id, state);
    const set = this.listeners.get(state.id);
    if (set) {
      for (const fn of set) fn(state);
    }
  }

  async startExport(
    rawProject: MovieProject,
    opts: ExportOptions = {}
  ): Promise<ExportJobState> {
    const jobId = `exp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const initial: ExportJobState = {
      id: jobId,
      projectId: rawProject.id,
      status: 'queued',
      percent: 0,
      currentSceneIndex: 0,
      totalScenes: rawProject.scenes.length,
      currentSceneTitle: rawProject.scenes[0]?.title || '',
      fps: opts.fps ?? 30,
      etaSec: 0,
      aspectRatio: rawProject.aspectRatio,
    };
    this.emit(initial);

    // Run asynchronously so HTTP caller gets jobId immediately; jobs are queued one after another
    this.chain = this.chain.then(() => {
      if (this.cancelled.has(jobId)) {
        this.emit({ ...(this.jobs.get(jobId) || initial), status: 'cancelled' });
        return;
      }
      return this.runExportJob(jobId, rawProject, opts).catch((err) => {
        const cur = this.jobs.get(jobId) || initial;
        this.emit({
          ...cur,
          status: 'error',
          error: err?.message || String(err),
        });
      });
    });

    return initial;
  }

  async runExportJob(
    jobId: string,
    rawProject: MovieProject,
    opts: ExportOptions = {}
  ): Promise<ExportJobState> {
    ensureCanvasFonts();
    await fs.mkdir(EXPORTS_DIR, { recursive: true });

    if (!ffmpegPath) throw new Error('Không tìm thấy ffmpeg-static.');

    const resScale = opts.resolution === '720p' ? 2 / 3 : 1;
    const { width, height } = getResolution(rawProject.aspectRatio, resScale);
    const fps = opts.fps ?? 30;
    const burnSubtitles = opts.burnSubtitles ?? rawProject.showSubtitles;
    const includeAudio = opts.includeAudio ?? true;

    // Step 1: Ensure TTS audio is synthesized for all dialogues (gracefully skip if offline and already missing)
    this.emit({
      ...(this.jobs.get(jobId)!),
      status: 'preparing_audio',
      percent: 4,
      currentSceneTitle: 'Đang chuẩn bị giọng đọc & âm thanh...',
    });

    let project = JSON.parse(JSON.stringify(rawProject)) as MovieProject;
    if (includeAudio) {
      try {
        project = await synthesizeProjectTts(project, true, undefined, false);
      } catch {
        // Fallback: keep existing cached/estimated durations if TTS service fails
      }
    }
    project.showSubtitles = burnSubtitles;

    if (this.cancelled.has(jobId)) {
      const st: ExportJobState = { ...this.jobs.get(jobId)!, status: 'cancelled' };
      this.emit(st);
      return st;
    }

    const totalDuration = Math.max(0.5, getProjectDuration(project));
    const bounds = getSceneBounds(project);

    // Step 2: Mix master_audio.wav (TTS + Procedural BGM with Auto-Ducking + SFX)
    const masterWavPath = path.join(EXPORTS_DIR, `${jobId}_master.wav`);
    const dialogueTracks: DialogueMixTrack[] = [];
    const sfxEvents: SfxMixEvent[] = [];

    if (includeAudio) {
      for (let si = 0; si < project.scenes.length; si++) {
        const sc = project.scenes[si];
        const sb = bounds[si];
        if (!sb) continue;

        for (const dlg of sc.dialogues) {
          if (dlg.audioHash) {
            const mp3Path = path.join(TTS_CACHE_DIR, `${dlg.audioHash}.mp3`);
            try {
              const samples = await decodeMp3ToMonoFloat32(mp3Path, AUDIO_SAMPLE_RATE);
              dialogueTracks.push({
                startSec: sb.startSec + dlg.startTime,
                samples,
              });
            } catch {
              // Ignore missing audio clip
            }
          }
        }

        for (const prop of sc.props) {
          if (prop.sfx && prop.sfx !== 'none') {
            sfxEvents.push({
              startSec: sb.startSec + prop.startTime,
              sfx: prop.sfx,
            });
          }
        }
        for (const tc of sc.texts) {
          if (tc.sfx && tc.sfx !== 'none') {
            sfxEvents.push({ startSec: sb.startSec + tc.startTime, sfx: tc.sfx });
          }
        }
      }
    }

    const mixedSamples = mixMasterAudio(
      totalDuration,
      includeAudio ? project.bgm : 'none',
      project.bgmVolume ?? 0.35,
      dialogueTracks,
      sfxEvents,
      AUDIO_SAMPLE_RATE
    );
    await fs.writeFile(masterWavPath, encodeWav(mixedSamples, AUDIO_SAMPLE_RATE));

    // Step 3: Write companion .srt subtitle file
    const safeSlug =
      project.id.replace(/[^a-zA-Z0-9_-]/g, '') || 'video';
    const baseOutName = `${safeSlug}_${jobId}`;
    const mp4Filename = `${baseOutName}.mp4`;
    const srtFilename = `${baseOutName}.srt`;
    const mp4Path = path.join(EXPORTS_DIR, mp4Filename);
    const srtPath = path.join(EXPORTS_DIR, srtFilename);

    await fs.writeFile(srtPath, generateSrt(project), 'utf8');

    // Step 4: Spawn FFmpeg streaming raw RGBA frames + master WAV -> H.264 MP4
    const ffArgs = [
      '-y',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      '-s',
      `${width}x${height}`,
      '-r',
      String(fps),
      '-i',
      'pipe:0',
      '-i',
      masterWavPath,
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-preset',
      'fast',
      '-crf',
      '20',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-shortest',
      '-movflags',
      '+faststart',
      mp4Path,
    ];

    const ff = spawn(ffmpegPath, ffArgs, { windowsHide: true });
    let ffStderr = '';
    ff.stderr.on('data', (d) => {
      ffStderr += d.toString();
      if (ffStderr.length > 4000) ffStderr = ffStderr.slice(-4000);
    });

    const ffExitPromise = new Promise<void>((resolve, reject) => {
      ff.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`FFmpeg thoát với mã ${code}: ${ffStderr.slice(-400)}`));
      });
      ff.on('error', reject);
    });

    const totalFrames = Math.max(1, Math.ceil(totalDuration * fps));
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');
    const startWallMs = Date.now();

    for (let frame = 0; frame < totalFrames; frame++) {
      if (this.cancelled.has(jobId)) {
        ff.kill('SIGKILL');
        await fs.unlink(masterWavPath).catch(() => {});
        const st: ExportJobState = { ...this.jobs.get(jobId)!, status: 'cancelled' };
        this.emit(st);
        return st;
      }

      const globalT = frame / fps;
      renderMovieFrame(ctx as any, project, globalT, {
        width,
        height,
        interactive: false,
      });

      const rawRgba = canvas.data();
      const canContinue = ff.stdin.write(rawRgba);
      if (!canContinue) {
        await new Promise<void>((res) => ff.stdin.once('drain', res));
      }

      if (frame % Math.max(1, Math.floor(fps / 2)) === 0 || frame === totalFrames - 1) {
        const elapsedSec = Math.max(0.1, (Date.now() - startWallMs) / 1000);
        const renderFps = Number(((frame + 1) / elapsedSec).toFixed(1));
        const pct = Math.min(98, 10 + Math.round(((frame + 1) / totalFrames) * 88));
        const etaSec = Math.max(0, Math.round((totalFrames - frame - 1) / Math.max(0.5, renderFps)));
        const loc = locateSceneAtTime(project, globalT);
        this.emit({
          id: jobId,
          projectId: project.id,
          status: frame === totalFrames - 1 ? 'encoding' : 'rendering',
          percent: pct,
          currentSceneIndex: loc.sceneIndex,
          totalScenes: project.scenes.length,
          currentSceneTitle: loc.scene?.title || '',
          fps: renderFps,
          etaSec,
          aspectRatio: project.aspectRatio,
        });
      }
    }

    ff.stdin.end();
    await ffExitPromise;
    await fs.unlink(masterWavPath).catch(() => {});

    const doneState: ExportJobState = {
      id: jobId,
      projectId: project.id,
      status: 'done',
      percent: 100,
      currentSceneIndex: project.scenes.length - 1,
      totalScenes: project.scenes.length,
      currentSceneTitle: 'Hoàn tất xuất video!',
      fps,
      etaSec: 0,
      mp4Url: `/media/exports/${mp4Filename}`,
      srtUrl: `/media/exports/${srtFilename}`,
      mp4Path,
      srtPath,
      aspectRatio: project.aspectRatio,
    };
    this.emit(doneState);
    return doneState;
  }
}

export const exportManager = new ExportManager();
