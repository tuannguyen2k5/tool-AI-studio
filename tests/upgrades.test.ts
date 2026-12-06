import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects.js';
import { CAPTION_STYLE_CATALOG } from '../shared/engine/captions.js';
import { getVietnameseViseme, renderMovieFrame } from '../shared/engine/renderFrame.js';
import { encodeWavStereo, mixMasterAudioStereo } from '../shared/audio/proceduralAudio.js';
import { generateSrt } from '../shared/utils/srt.js';
import { buildZipBuffer } from '../server/utils/zipBuilder.js';

describe('Kiểm thử nâng cấp cốt lõi & media', () => {
  it('formatSrtTime không sinh mốc 1000ms khi làm tròn biên giây', () => {
    const base = JSON.parse(JSON.stringify(DEMO_PROJECTS[0]));
    base.scenes = [
      {
        ...base.scenes[0],
        duration: 5,
        dialogues: [
          {
            id: 'd_edge',
            characterId: 'narrator',
            speakerName: 'Người kể',
            text: 'Kiểm tra mốc làm tròn mili giây',
            startTime: 1.9996,
            duration: 1.0004,
          },
        ],
      },
    ];
    const srt = generateSrt(base);
    expect(srt).not.toContain(',1000');
    expect(srt).toContain('00:00:02,000 --> 00:00:03,000');
  });

  it('getVietnameseViseme phân biệt các nguyên âm và phụ âm khép môi tiếng Việt', () => {
    expect(getVietnameseViseme('ba', 0.8)).toBe(0); // a -> mở rộng
    expect(getVietnameseViseme('cô', 0.8)).toBe(1); // ô -> tròn lớn
    expect(getVietnameseViseme('từ', 0.8)).toBe(2); // ư -> tròn nhỏ
    expect(getVietnameseViseme('đi', 0.8)).toBe(3); // i -> ngang cười
    expect(getVietnameseViseme('mẹ', 0.1)).toBe(4); // m đầu từ -> khép môi
  });

  it('mixMasterAudioStereo & encodeWavStereo tạo file WAV 2 kênh hợp lệ và lặp custom BGM', () => {
    const customBgm = new Float32Array(22050).fill(0.2);
    const dialogue = new Float32Array(11025).fill(0.4);
    const { left, right } = mixMasterAudioStereo(
      1.5,
      'lofi_study',
      0.5,
      [{ startSec: 0.3, samples: dialogue }],
      [{ startSec: 0.1, sfx: 'pop' }],
      44100,
      customBgm
    );
    expect(left.length).toBe(Math.ceil(1.5 * 44100));
    expect(right.length).toBe(left.length);

    const wav = encodeWavStereo(left, right, 44100);
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
    expect(String.fromCharCode(wav[0], wav[1], wav[2], wav[3])).toBe('RIFF');
    expect(String.fromCharCode(wav[8], wav[9], wav[10], wav[11])).toBe('WAVE');
    expect(view.getUint16(22, true)).toBe(2); // 2 kênh Stereo
    expect(wav.byteLength).toBe(44 + left.length * 4);
  });

  it('buildZipBuffer tạo cấu trúc PKZIP chuẩn với header nội bộ và EOCD', () => {
    const zip = buildZipBuffer([
      { name: 'hello.txt', data: 'Xin chào Xưởng Hoạt Hình Code! '.repeat(10) },
      { name: 'raw.bin', data: new Uint8Array([1, 2, 3, 4]), compress: false },
    ]);
    expect(zip.readUInt32LE(0)).toBe(0x04034b50);
    // Tìm chữ ký End of Central Directory 0x06054b50 ở cuối file
    expect(zip.readUInt32LE(zip.length - 22)).toBe(0x06054b50);
    expect(zip.readUInt16LE(zip.length - 12)).toBe(2); // 2 entries
  });

  it('renderMovieFrame vẽ sạch 8 kiểu phụ đề, cấu hình vị trí/cỡ chữ và kiểu riêng từng câu thoại trên 16:9 & 9:16', async () => {
    const { createCanvas } = await import('@napi-rs/canvas');
    expect(CAPTION_STYLE_CATALOG.length).toBe(8);
    for (const aspectRatio of ['16:9', '9:16'] as const) {
      const w = aspectRatio === '16:9' ? 640 : 360;
      const h = aspectRatio === '16:9' ? 360 : 640;
      const cvs = createCanvas(w, h);
      const ctx = cvs.getContext('2d');
      for (const st of CAPTION_STYLE_CATALOG) {
        const proj = JSON.parse(JSON.stringify(DEMO_PROJECTS[0]));
        proj.aspectRatio = aspectRatio;
        proj.showSubtitles = true;
        proj.captionStyle = st.id;
        proj.captionConfig = { position: 'middle', size: 'lg', accentColor: '#22d3ee' };
        proj.scenes[0].dialogues[0].captionStyle = st.id === 'classic' ? 'neon_glow' : st.id;
        expect(() =>
          renderMovieFrame(ctx as any, proj, proj.scenes[0].dialogues[0].startTime + 0.3, {
            width: w,
            height: h,
            interactive: false,
          })
        ).not.toThrow();
      }
    }
  });
});

describe('Kiểm thử tích hợp Server API (cô lập bằng XHH_DATA_DIR)', () => {
  let tmpDataDir = '';
  let baseUrl = '';
  let server: import('node:http').Server;

  beforeAll(async () => {
    tmpDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'xhh-test-'));
    process.env.XHH_DATA_DIR = tmpDataDir;
    const storageMod = await import('../server/utils/storage.js');
    await storageMod.ensureDataDirs();
    const { createApp } = await import('../server/index.js');
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server?.close(() => resolve()));
    delete process.env.XHH_DATA_DIR;
    if (tmpDataDir) {
      await fs.rm(tmpDataDir, { recursive: true, force: true }).catch(() => {});
    }
  });

  it('GET /api/health trả về ok: true', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    const data = (await res.json()) as any;
    expect(data.ok).toBe(true);
  });

  it('PUT/GET /api/settings che API key khi trả về và không ghi đè key thật bằng chuỗi che', async () => {
    const put1 = await fetch(`${baseUrl}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ geminiApiKey: 'AIzaTestSecretKey9876' }),
    });
    expect(put1.status).toBe(200);
    const d1 = (await put1.json()) as any;
    expect(d1.settings.geminiApiKey).toBe('••••••••9876');

    // Gửi lại chuỗi che kèm thay đổi model -> key thật trong file vẫn phải nguyên vẹn
    const put2 = await fetch(`${baseUrl}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ geminiApiKey: d1.settings.geminiApiKey, geminiModel: 'gemini-flash-lite-latest' }),
    });
    expect(put2.status).toBe(200);
    const storageMod = await import('../server/utils/storage.js');
    const real = await storageMod.getSettings();
    expect(real.geminiApiKey).toBe('AIzaTestSecretKey9876');
    expect(real.geminiModel).toBe('gemini-flash-lite-latest');
  });

  it('GET /api/storage/stats & POST /api/storage/clean hoạt động bình thường', async () => {
    const res1 = await fetch(`${baseUrl}/api/storage/stats`);
    expect(res1.status).toBe(200);
    const j1 = (await res1.json()) as any;
    expect(j1.stats.projects.files).toBeGreaterThanOrEqual(1);

    const res2 = await fetch(`${baseUrl}/api/storage/clean`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cleanExports: true, keepLatestExports: 5, cleanOrphanTts: true }),
    });
    expect(res2.status).toBe(200);
    const j2 = (await res2.json()) as any;
    expect(typeof j2.deletedCount).toBe('number');
  });

  it('POST /api/export/publish-kit đóng gói thành công file .zip có thể tải về', async () => {
    const res = await fetch(`${baseUrl}/api/export/publish-kit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ project: DEMO_PROJECTS[0], jobIds: [] }),
    });
    expect(res.status).toBe(200);
    const data = (await res.json()) as any;
    expect(data.zipUrl).toMatch(/^\/media\/exports\/.+\.zip$/);
    expect(data.includedFiles).toEqual(
      expect.arrayContaining(['metadata.txt', 'subtitles.srt', 'thumbnail.png'])
    );

    const dl = await fetch(`${baseUrl}${data.zipUrl}`);
    expect(dl.status).toBe(200);
    const buf = Buffer.from(await dl.arrayBuffer());
    expect(buf.readUInt32LE(0)).toBe(0x04034b50);
  });

  it('GET /api/export/events/:jobId trả SSE sạch không lỗi ReferenceError', async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 300);
    try {
      const res = await fetch(`${baseUrl}/api/export/events/non-existent-job`, {
        signal: ctrl.signal,
      });
      expect(res.status).toBe(200);
    } catch (err: any) {
      expect(err.name).toBe('AbortError');
    } finally {
      clearTimeout(timer);
    }
  });
});
