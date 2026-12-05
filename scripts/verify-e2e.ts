import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createCanvas } from '@napi-rs/canvas';
import ffmpegPath from 'ffmpeg-static';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects.js';
import { getSceneBounds, renderMovieFrame } from '../shared/engine/renderFrame.js';
import { synthesizeTts } from '../server/services/ttsService.js';
import { ensureCanvasFonts, exportManager } from '../server/services/exportService.js';
import { createApp } from '../server/index.js';
import { ensureDataDirs } from '../server/utils/storage.js';

// Thư mục tạm cho ảnh/âm thanh kiểm tra (đặt SCRATCH_DIR để đổi)
const SCRATCH_DIR = process.env.SCRATCH_DIR || path.join(os.tmpdir(), 'xuong-hoat-hinh-e2e');

function probeMedia(filePath: string): string {
  const ff = ffmpegPath as unknown as string;
  try {
    execFileSync(ff, ['-i', filePath], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return '';
  } catch (err: any) {
    // ffmpeg -i without output exits 1 and writes stream info to stderr
    return String(err.stderr || err.message || '');
  }
}

async function main() {
  await ensureDataDirs();
  ensureCanvasFonts();
  fs.mkdirSync(SCRATCH_DIR, { recursive: true });

  console.log('1) Testing real Vietnamese Edge TTS...');
  const tts = await synthesizeTts({
    text: 'Bác nông dân: Bán tôi mớ rau, trả tiền giấy nhé!',
    voiceId: 'vi-VN-NamMinhNeural',
    rate: 1.0,
    pitch: 0,
  });
  assert(fs.existsSync(tts.mp3Path), 'TTS MP3 file missing');
  const mp3Size = fs.statSync(tts.mp3Path).size;
  assert(mp3Size > 2000, `TTS MP3 too small: ${mp3Size}`);
  assert(tts.duration > 1.0, `TTS duration invalid: ${tts.duration}`);
  assert(tts.wordTimings.length >= 5, `Expected >=5 wordTimings, got ${tts.wordTimings.length}`);
  console.log(`   OK: mp3=${mp3Size} bytes, duration=${tts.duration}s, words=${tts.wordTimings.length}`);

  console.log('2) Rendering preview PNG frames for visual audit...');
  // 16:9 "Ở chợ" scene (scene index 3)
  const proj16 = DEMO_PROJECTS[0];
  const bounds16 = getSceneBounds(proj16);
  const marketTime = bounds16[3].startSec + 1.0; // 1s into scene 4 "Ở chợ"
  const c16 = createCanvas(1280, 720);
  renderMovieFrame(c16.getContext('2d') as any, proj16, marketTime, {
    width: 1280,
    height: 720,
    interactive: false,
  });
  const png16Path = path.join(SCRATCH_DIR, 'preview_16x9_cho_que.png');
  fs.writeFileSync(png16Path, c16.toBuffer('image/png'));
  console.log('   Saved', png16Path);

  // 9:16 "Hiệu ứng Mồi Nhử" scene 3 (bar chart + stamp + subtitle)
  const proj9 = DEMO_PROJECTS[1];
  const bounds9 = getSceneBounds(proj9);
  const chartTime = bounds9[2].startSec + 1.5;
  const c9 = createCanvas(720, 1280);
  renderMovieFrame(c9.getContext('2d') as any, proj9, chartTime, {
    width: 720,
    height: 1280,
    interactive: false,
  });
  const png9Path = path.join(SCRATCH_DIR, 'preview_9x16_moi_nhu.png');
  fs.writeFileSync(png9Path, c9.toBuffer('image/png'));
  console.log('   Saved', png9Path);

  console.log('3) Exporting 16:9 MP4 + SRT...');
  const exp16 = await exportManager.runExportJob('e2e-16x9', proj16, {
    resolution: '720p',
    fps: 24,
    burnSubtitles: true,
    includeAudio: true,
  });
  assert.equal(exp16.status, 'done');
  assert(exp16.mp4Path && fs.existsSync(exp16.mp4Path), '16:9 MP4 missing');
  assert(exp16.srtPath && fs.existsSync(exp16.srtPath), '16:9 SRT missing');
  const info16 = probeMedia(exp16.mp4Path);
  assert(info16.includes('h264'), '16:9 MP4 missing h264 stream');
  assert(info16.includes('1280x720'), '16:9 MP4 wrong resolution');
  assert(info16.includes('aac'), '16:9 MP4 missing aac audio');
  const srt16 = fs.readFileSync(exp16.srtPath, 'utf8');
  assert(srt16.includes('Bán tôi mớ rau'), '16:9 SRT missing Vietnamese dialogue');
  console.log(`   OK 16:9: mp4=${fs.statSync(exp16.mp4Path).size} bytes, srt=${srt16.length} chars`);

  console.log('4) Exporting 9:16 MP4 + SRT...');
  const exp9 = await exportManager.runExportJob('e2e-9x16', proj9, {
    resolution: '720p',
    fps: 24,
    burnSubtitles: true,
    includeAudio: true,
  });
  assert.equal(exp9.status, 'done');
  assert(exp9.mp4Path && fs.existsSync(exp9.mp4Path), '9:16 MP4 missing');
  assert(exp9.srtPath && fs.existsSync(exp9.srtPath), '9:16 SRT missing');
  const info9 = probeMedia(exp9.mp4Path);
  assert(info9.includes('h264'), '9:16 MP4 missing h264 stream');
  assert(info9.includes('720x1280'), '9:16 MP4 wrong resolution');
  assert(info9.includes('aac'), '9:16 MP4 missing aac audio');
  console.log(`   OK 9:16: mp4=${fs.statSync(exp9.mp4Path).size} bytes`);

  console.log('5) Probing Express HTTP API & built client/dist serving...');
  const app = createApp();
  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  try {
    const addr = server.address() as import('node:net').AddressInfo;
    const base = `http://127.0.0.1:${addr.port}`;

    const health = await (await fetch(`${base}/api/health`)).json();
    assert.equal(health.ok, true);

    const projs = await (await fetch(`${base}/api/projects`)).json();
    assert(projs.projects.length >= 3, 'Expected >=3 seeded projects');

    const chars = await (await fetch(`${base}/api/characters`)).json();
    assert(chars.characters.length >= 18, 'Expected >=18 seeded characters');

    const prof = await (await fetch(`${base}/api/channel-profile`)).json();
    assert(prof.profile.primaryNiche, 'Channel profile missing primaryNiche');

    const imported = await fetch(`${base}/api/ai/import-json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rawText: '{"title":"Test Import E2E","scenes":[{"title":"Cảnh 1","dialogues":[{"text":"Xin chào!"}]}]}',
        save: false,
      }),
    });
    assert.equal(imported.status, 200);
    const impData = await imported.json();
    assert.equal(impData.project.title, 'Test Import E2E');

    const htmlResp = await fetch(`${base}/`);
    assert.equal(htmlResp.status, 200);
    const html = await htmlResp.text();
    assert(html.includes('Xưởng Hoạt Hình Code'), 'Built index.html not served properly');

    console.log('   OK: All HTTP endpoints & client/dist verified!');
  } finally {
    server.close();
  }

  console.log('ALL E2E CHECKS PASSED!');
}

main().catch((err) => {
  console.error('E2E FAILED:', err);
  process.exit(1);
});
