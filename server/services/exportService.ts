import { buildSoundPlan } from '../../shared/audio/soundDesign.js';
import { spawn, type ChildProcess } from 'node:child_process';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import ffmpegPath from 'ffmpeg-static';
import type { ExportJobState, MovieProject } from '../../shared/types.js';
import {
  AUDIO_SAMPLE_RATE,
  type DialogueMixTrack,
  encodeWavStereo,
  mixMasterAudioStereo,
  type SoundDesignMix,
  type SfxMixEvent,
} from '../../shared/audio/proceduralAudio.js';
import {
  getProjectDuration,
  getSceneBounds,
  locateSceneAtTime,
  renderMovieFrame,
} from '../../shared/engine/renderFrame.js';
import { getFontString, getResolution, wrapVietnameseText } from '../../shared/engine/styleUtils.js';
import { generateSrt } from '../../shared/utils/srt.js';
import { BGM_DIR, EXPORTS_DIR, TTS_CACHE_DIR } from '../utils/storage.js';
import { decodeMp3ToMonoFloat32, synthesizeProjectTts } from './ttsService.js';

let fontsRegistered = false;
export function ensureCanvasFonts(): void {
  if (fontsRegistered) return;
  fontsRegistered = true;

  const bundledDir = path.resolve(process.cwd(), 'assets', 'fonts');
  try {
    if (fsSync.existsSync(bundledDir)) {
      for (const file of fsSync.readdirSync(bundledDir)) {
        if (/\.(ttf|otf|woff2?)$/i.test(file)) {
          try {
            GlobalFonts.registerFromPath(path.join(bundledDir, file));
          } catch {
            // ignore
          }
        }
      }
    }
  } catch {
    // ignore
  }

  const candidates: [string, string][] = [
    ['C:/Windows/Fonts/segoeui.ttf', 'Segoe UI'],
    ['C:/Windows/Fonts/segoeuib.ttf', 'Segoe UI'],
    ['C:/Windows/Fonts/arial.ttf', 'Arial'],
    ['C:/Windows/Fonts/arialbd.ttf', 'Arial'],
    ['C:/Windows/Fonts/tahoma.ttf', 'Tahoma'],
    ['C:/Windows/Fonts/tahomabd.ttf', 'Tahoma'],
    ['/System/Library/Fonts/Supplemental/Arial.ttf', 'Arial'],
    ['/System/Library/Fonts/Supplemental/Arial Bold.ttf', 'Arial'],
    ['/Library/Fonts/Arial.ttf', 'Arial'],
    ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 'Segoe UI'],
    ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 'Segoe UI'],
    ['/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf', 'Segoe UI'],
    ['/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf', 'Segoe UI'],
  ];
  for (const [fontPath, family] of candidates) {
    try {
      if (fsSync.existsSync(fontPath)) {
        GlobalFonts.registerFromPath(fontPath, family);
      }
    } catch {
      // Ignore missing font file
    }
  }
}

export async function preloadProjectImages(
  project: MovieProject
): Promise<{ imageCache: Map<string, unknown>; dataUrls: string[] }> {
  const urls = new Set<string>();
  if (project.brand?.logoImageDataUrl) urls.add(project.brand.logoImageDataUrl);
  for (const sc of project.scenes) {
    for (const p of sc.props) {
      if (p.imageDataUrl) urls.add(p.imageDataUrl);
    }
  }
  const imageCache = new Map<string, unknown>();
  for (const u of urls) {
    try {
      imageCache.set(u, await loadImage(u));
    } catch {
      // ignore invalid dataUrl
    }
  }
  return { imageCache, dataUrls: Array.from(urls) };
}

/** Tạo ảnh bìa PNG 1280x720 (hoặc 720x1280) cho gói đăng bài */
export async function renderPublishThumbnailPng(project: MovieProject): Promise<Buffer> {
  ensureCanvasFonts();
  const { imageCache } = await preloadProjectImages(project);
  const w = project.aspectRatio === '9:16' ? 720 : 1280;
  const h = project.aspectRatio === '9:16' ? 1280 : 720;
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const cleanProject: MovieProject = { ...project, showSubtitles: false };
  renderMovieFrame(ctx as any, cleanProject, 0.4, {
    width: w,
    height: h,
    interactive: false,
    imageCache,
  });

  // Phủ gradient tối nhẹ để chữ tiêu đề nổi bật
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.12)');
  grad.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const fontSize = project.aspectRatio === '9:16' ? Math.round(w * 0.085) : Math.round(h * 0.095);
  ctx.font = getFontString(fontSize, '800', project.artStyle);
  const lines = wrapVietnameseText(ctx as any, project.title.toUpperCase(), w * 0.84).slice(0, 3);
  const lineH = fontSize * 1.18;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  lines.forEach((line, idx) => {
    const y = h * 0.16 + idx * lineH;
    ctx.strokeStyle = 'rgba(10,10,15,0.95)';
    ctx.lineWidth = Math.max(8, fontSize * 0.22);
    ctx.strokeText(line, w / 2, y);
    ctx.fillStyle = '#fde047';
    ctx.fillText(line, w / 2, y);
  });

  return canvas.toBuffer('image/png');
}

let cachedHwEncoder: string | null = null;

async function detectHardwareEncoder(ffBin: string): Promise<string> {
  if (cachedHwEncoder) return cachedHwEncoder;

  const listText = await new Promise<string>((resolve) => {
    const p = spawn(ffBin, ['-hide_banner', '-encoders'], { windowsHide: true });
    let out = '';
    p.stdout.on('data', (d) => (out += d.toString()));
    p.on('close', () => resolve(out));
    p.on('error', () => resolve(''));
  });

  const candidates = ['h264_nvenc', 'h264_qsv', 'h264_amf'].filter((enc) => listText.includes(enc));
  for (const enc of candidates) {
    const ok = await new Promise<boolean>((resolve) => {
      const p = spawn(
        ffBin,
        ['-y', '-f', 'lavfi', '-i', 'color=c=black:s=64x64:d=0.05', '-c:v', enc, '-f', 'null', '-'],
        { windowsHide: true }
      );
      p.on('close', (code) => resolve(code === 0));
      p.on('error', () => resolve(false));
    });
    if (ok) {
      cachedHwEncoder = enc;
      return enc;
    }
  }
  cachedHwEncoder = 'libx264';
  return 'libx264';
}

export interface ExportOptions {
  resolution?: '1080p' | '720p';
  fps?: 30 | 24;
  burnSubtitles?: boolean;
  includeAudio?: boolean;
  normalizeLoudness?: boolean;
  transitionSfx?: boolean;
  encoder?: 'cpu' | 'auto';
}

class RenderWorkerPool {
  private workers: Worker[] = [];
  private idle: Worker[] = [];
  private waiting: ((w: Worker) => void)[] = [];
  private closed = false;

  static async create(
    count: number,
    project: MovieProject,
    width: number,
    height: number,
    imageDataUrls: string[]
  ): Promise<RenderWorkerPool> {
    const workerUrl = new URL('./renderWorker.js', import.meta.url);
    const pool = new RenderWorkerPool();
    try {
      const initPromises: Promise<void>[] = [];
      for (let i = 0; i < count; i++) {
        const w = new Worker(workerUrl);
        pool.workers.push(w);
        initPromises.push(
          new Promise<void>((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error('Worker init timeout')), 3500);
            const onMsg = (msg: any) => {
              if (msg?.type === 'ready') {
                clearTimeout(timer);
                w.off('message', onMsg);
                w.off('error', onErr);
                pool.idle.push(w);
                resolve();
              }
            };
            const onErr = (err: unknown) => {
              clearTimeout(timer);
              reject(err);
            };
            w.on('message', onMsg);
            w.once('error', onErr);
            w.postMessage({ type: 'init', project, width, height, imageDataUrls });
          })
        );
      }
      await Promise.all(initPromises);
      return pool;
    } catch (err) {
      await pool.close();
      throw err;
    }
  }

  private acquire(): Promise<Worker> {
    if (this.closed) return Promise.reject(new Error('Worker pool closed'));
    const w = this.idle.pop();
    if (w) return Promise.resolve(w);
    return new Promise((resolve) => this.waiting.push(resolve));
  }

  private release(w: Worker) {
    if (this.closed) return;
    const next = this.waiting.shift();
    if (next) next(w);
    else this.idle.push(w);
  }

  async renderFrame(frameIndex: number, globalT: number): Promise<Uint8Array> {
    const w = await this.acquire();
    try {
      return await new Promise<Uint8Array>((resolve, reject) => {
        const onMsg = (msg: any) => {
          if (msg?.frameIndex !== frameIndex) return;
          w.off('message', onMsg);
          w.off('error', onErr);
          if (msg.type === 'frame') {
            resolve(new Uint8Array(msg.buffer));
          } else {
            reject(new Error(msg?.error || 'Worker render error'));
          }
        };
        const onErr = (err: Error) => {
          w.off('message', onMsg);
          reject(err);
        };
        w.on('message', onMsg);
        w.once('error', onErr);
        w.postMessage({ type: 'render', frameIndex, globalT });
      });
    } finally {
      this.release(w);
    }
  }

  async close(): Promise<void> {
    this.closed = true;
    await Promise.all(this.workers.map((w) => w.terminate().catch(() => {})));
    this.workers = [];
    this.idle = [];
    this.waiting = [];
  }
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

  private pruneOldJobs() {
    if (this.jobs.size <= 30) return;
    for (const [id, st] of this.jobs) {
      if (this.jobs.size <= 30) break;
      if (st.status === 'done' || st.status === 'error' || st.status === 'cancelled') {
        this.jobs.delete(id);
        this.cancelled.delete(id);
        this.listeners.delete(id);
      }
    }
  }

  private emit(state: ExportJobState) {
    this.jobs.set(state.id, state);
    const set = this.listeners.get(state.id);
    if (set) {
      for (const fn of set) fn(state);
    }
    if (state.status === 'done' || state.status === 'error' || state.status === 'cancelled') {
      this.pruneOldJobs();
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
    const normalizeLoudness = opts.normalizeLoudness ?? true;
    const transitionSfx = opts.transitionSfx ?? rawProject.transitionSfx ?? true;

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

    // Step 2: Mix master_audio.wav (Stereo + Custom BGM + Transition SFX + Auto-Ducking)
    const masterWavPath = path.join(EXPORTS_DIR, `${jobId}_master.wav`);
    const dialogueTracks: DialogueMixTrack[] = [];
    const sfxEvents: SfxMixEvent[] = [];
    let customBgmSamples: Float32Array | undefined;

    if (includeAudio) {
      if (project.customBgmUrl?.startsWith('/media/bgm/')) {
        const bgmFile = decodeURIComponent(path.basename(project.customBgmUrl));
        const bgmPath = path.join(BGM_DIR, bgmFile);
        try {
          customBgmSamples = await decodeMp3ToMonoFloat32(bgmPath, AUDIO_SAMPLE_RATE);
        } catch {
          // Fallback to preset BGM if file missing
        }
      }

      for (let si = 0; si < project.scenes.length; si++) {
        const sc = project.scenes[si];
        const sb = bounds[si];
        if (!sb) continue;

        if (transitionSfx && si > 0) {
          const tr = sc.transition ?? project.defaultTransition ?? 'fade';
          if (tr !== 'cut') {
            sfxEvents.push({ startSec: sb.startSec, sfx: 'whoosh' });
          }
        }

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

    // Thiết kế âm thanh theo cảm xúc: nhạc đổi theo trường đoạn, tiếng nền, tiếng động theo hành động
    let design: SoundDesignMix | undefined;
    if (includeAudio) {
      const plan = buildSoundPlan(project);
      for (const e of plan.sfx) sfxEvents.push({ startSec: e.startSec, sfx: e.sfx, gain: e.gain, pan: e.pan });
      design = { bgmSegments: plan.bgmSegments, ambience: plan.ambience };
    }

    const stereo = mixMasterAudioStereo(
      totalDuration,
      includeAudio ? project.bgm : 'none',
      project.bgmVolume ?? 0.35,
      dialogueTracks,
      sfxEvents,
      AUDIO_SAMPLE_RATE,
      customBgmSamples,
      design
    );
    await fs.writeFile(masterWavPath, encodeWavStereo(stereo.left, stereo.right, AUDIO_SAMPLE_RATE));

    // Step 3: Write companion .srt subtitle file
    const safeSlug = project.id.replace(/[^a-zA-Z0-9_-]/g, '') || 'video';
    const baseOutName = `${safeSlug}_${jobId}`;
    const mp4Filename = `${baseOutName}.mp4`;
    const srtFilename = `${baseOutName}.srt`;
    const mp4Path = path.join(EXPORTS_DIR, mp4Filename);
    const srtPath = path.join(EXPORTS_DIR, srtFilename);

    await fs.writeFile(srtPath, generateSrt(project), 'utf8');

    const videoCodec =
      opts.encoder === 'auto' ? await detectHardwareEncoder(ffmpegPath) : 'libx264';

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
      videoCodec,
      '-pix_fmt',
      'yuv420p',
      ...(videoCodec === 'libx264' ? ['-preset', 'fast', '-crf', '20'] : ['-b:v', '5M']),
      ...(includeAudio && normalizeLoudness ? ['-af', 'loudnorm=I=-14:TP=-1.5:LRA=11'] : []),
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
    let ffExited = false;
    let ffExitErr: Error | null = null;
    ff.stdin.on('error', () => {});
    ff.stderr.on('data', (d) => {
      ffStderr += d.toString();
      if (ffStderr.length > 4000) ffStderr = ffStderr.slice(-4000);
    });

    const ffExitPromise = new Promise<void>((resolve, reject) => {
      ff.on('close', (code) => {
        ffExited = true;
        if (code === 0) resolve();
        else {
          const err = new Error(`FFmpeg thoát với mã ${code}: ${ffStderr.slice(-400)}`);
          ffExitErr = err;
          reject(err);
        }
      });
      ff.on('error', (err) => {
        ffExited = true;
        ffExitErr = err;
        reject(err);
      });
    });

    const waitForDrainOrExit = (proc: ChildProcess) =>
      new Promise<void>((resolve, reject) => {
        if (ffExited) {
          reject(ffExitErr || new Error('FFmpeg đã đóng bất ngờ.'));
          return;
        }
        const onDrain = () => {
          cleanup();
          resolve();
        };
        const onClose = () => {
          cleanup();
          reject(ffExitErr || new Error('FFmpeg đã đóng khi đang ghi frame.'));
        };
        const cleanup = () => {
          proc.stdin?.off('drain', onDrain);
          proc.off('close', onClose);
          proc.off('error', onClose);
        };
        proc.stdin?.once('drain', onDrain);
        proc.once('close', onClose);
        proc.once('error', onClose);
      });

    const totalFrames = Math.max(1, Math.ceil(totalDuration * fps));
    const { imageCache, dataUrls } = await preloadProjectImages(project);
    const startWallMs = Date.now();

    const reportFrameProgress = (frame: number) => {
      if (frame % Math.max(1, Math.floor(fps / 2)) === 0 || frame === totalFrames - 1) {
        const elapsedSec = Math.max(0.1, (Date.now() - startWallMs) / 1000);
        const renderFps = Number(((frame + 1) / elapsedSec).toFixed(1));
        const pct = Math.min(98, 10 + Math.round(((frame + 1) / totalFrames) * 88));
        const etaSec = Math.max(0, Math.round((totalFrames - frame - 1) / Math.max(0.5, renderFps)));
        const loc = locateSceneAtTime(project, frame / fps);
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
    };

    let workerPool: RenderWorkerPool | null = null;
    if (!process.env.VITEST && totalFrames >= 60) {
      const workerCount = Math.min(4, Math.max(1, os.cpus().length - 1));
      if (workerCount >= 2) {
        try {
          workerPool = await RenderWorkerPool.create(workerCount, project, width, height, dataUrls);
        } catch {
          workerPool = null;
        }
      }
    }

    try {
      if (workerPool) {
        const windowSize = Math.min(8, Math.max(2, os.cpus().length));
        const inflight = new Map<number, Promise<Uint8Array>>();
        for (let i = 0; i < Math.min(windowSize, totalFrames); i++) {
          inflight.set(i, workerPool.renderFrame(i, i / fps));
        }

        for (let frame = 0; frame < totalFrames; frame++) {
          if (this.cancelled.has(jobId)) {
            ff.kill('SIGKILL');
            await fs.unlink(masterWavPath).catch(() => {});
            const st: ExportJobState = { ...this.jobs.get(jobId)!, status: 'cancelled' };
            this.emit(st);
            return st;
          }
          if (ffExited) throw ffExitErr || new Error('FFmpeg thoát sớm khi đang xuất.');

          const rawRgba = await inflight.get(frame)!;
          inflight.delete(frame);
          const nextToQueue = frame + windowSize;
          if (nextToQueue < totalFrames) {
            inflight.set(nextToQueue, workerPool.renderFrame(nextToQueue, nextToQueue / fps));
          }

          const canContinue = ff.stdin.write(rawRgba);
          if (!canContinue) await waitForDrainOrExit(ff);
          reportFrameProgress(frame);
        }
      } else {
        const canvas = createCanvas(width, height);
        const ctx = canvas.getContext('2d');
        for (let frame = 0; frame < totalFrames; frame++) {
          if (this.cancelled.has(jobId)) {
            ff.kill('SIGKILL');
            await fs.unlink(masterWavPath).catch(() => {});
            const st: ExportJobState = { ...this.jobs.get(jobId)!, status: 'cancelled' };
            this.emit(st);
            return st;
          }
          if (ffExited) throw ffExitErr || new Error('FFmpeg thoát sớm khi đang xuất.');

          renderMovieFrame(ctx as any, project, frame / fps, {
            width,
            height,
            interactive: false,
            imageCache,
          });

          const rawRgba = canvas.data();
          const canContinue = ff.stdin.write(rawRgba);
          if (!canContinue) await waitForDrainOrExit(ff);
          reportFrameProgress(frame);

          if (frame % 4 === 3) {
            await new Promise<void>((r) => setImmediate(r));
          }
        }
      }
    } finally {
      if (workerPool) await workerPool.close();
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
