import fs from 'node:fs';
import path from 'node:path';
import { parentPort } from 'node:worker_threads';
import { createCanvas, GlobalFonts, loadImage, type Canvas } from '@napi-rs/canvas';
import type { MovieProject } from '../../shared/types.js';
import { renderMovieFrame } from '../../shared/engine/renderFrame.js';

function registerWorkerFonts() {
  const dirs = [
    path.resolve(process.cwd(), 'assets', 'fonts'),
    'C:/Windows/Fonts',
    '/System/Library/Fonts',
    '/Library/Fonts',
    '/usr/share/fonts',
  ];
  const explicit: [string, string][] = [
    ['C:/Windows/Fonts/segoeui.ttf', 'Segoe UI'],
    ['C:/Windows/Fonts/segoeuib.ttf', 'Segoe UI'],
    ['C:/Windows/Fonts/arial.ttf', 'Arial'],
    ['C:/Windows/Fonts/arialbd.ttf', 'Arial'],
    ['C:/Windows/Fonts/tahoma.ttf', 'Tahoma'],
    ['C:/Windows/Fonts/tahomabd.ttf', 'Tahoma'],
  ];
  for (const [fp, fam] of explicit) {
    try {
      if (fs.existsSync(fp)) GlobalFonts.registerFromPath(fp, fam);
    } catch {
      // ignore
    }
  }
  const bundledDir = dirs[0];
  try {
    if (fs.existsSync(bundledDir)) {
      for (const file of fs.readdirSync(bundledDir)) {
        if (/\.(ttf|otf|woff2?)$/i.test(file)) {
          GlobalFonts.registerFromPath(path.join(bundledDir, file));
        }
      }
    }
  } catch {
    // ignore
  }
}

let project: MovieProject | null = null;
let width = 1920;
let height = 1080;
let canvas: Canvas | null = null;
let imageCache = new Map<string, unknown>();

if (parentPort) {
  registerWorkerFonts();
  parentPort.on('message', async (msg: any) => {
    try {
      if (msg.type === 'init') {
        project = msg.project as MovieProject;
        width = Number(msg.width) || 1920;
        height = Number(msg.height) || 1080;
        canvas = createCanvas(width, height);
        imageCache = new Map<string, unknown>();
        const urls: string[] = Array.isArray(msg.imageDataUrls) ? msg.imageDataUrls : [];
        for (const u of urls) {
          try {
            imageCache.set(u, await loadImage(u));
          } catch {
            // ignore broken image
          }
        }
        parentPort!.postMessage({ type: 'ready' });
        return;
      }

      if (msg.type === 'render' && project && canvas) {
        const ctx = canvas.getContext('2d');
        renderMovieFrame(ctx as any, project, msg.globalT, {
          width,
          height,
          interactive: false,
          imageCache,
        });
        const raw = canvas.data();
        const copy = new Uint8Array(raw.length);
        copy.set(raw);
        parentPort!.postMessage(
          { type: 'frame', frameIndex: msg.frameIndex, buffer: copy.buffer },
          [copy.buffer]
        );
      }
    } catch (err: any) {
      parentPort!.postMessage({
        type: 'error',
        frameIndex: msg?.frameIndex,
        error: err?.message || String(err),
      });
    }
  });
}
