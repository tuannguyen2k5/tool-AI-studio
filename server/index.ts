import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { BGM_DIR, ensureDataDirs, EXPORTS_DIR, TTS_CACHE_DIR } from './utils/storage.js';
import { projectsRouter } from './routes/projects.js';
import { charactersRouter } from './routes/characters.js';
import { channelProfileRouter, settingsRouter } from './routes/settings.js';
import { ttsRouter } from './routes/tts.js';
import { aiRouter } from './routes/ai.js';
import { exportRouter } from './routes/export.js';
import { batchRouter } from './routes/batch.js';
import { autopilotRouter } from './routes/autopilot.js';
import { storageRouter } from './routes/storage.js';
import { autopilotService } from './services/autopilotService.js';

export function createApp() {
  const app = express();
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
          return cb(null, true);
        }
        return cb(new Error('Origin không được phép truy cập API cục bộ.'));
      },
    })
  );
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'xuong-hoat-hinh-code' });
  });

  app.use('/api/projects', projectsRouter);
  app.use('/api/characters', charactersRouter);
  app.use('/api/settings', settingsRouter);
  app.use('/api/channel-profile', channelProfileRouter);
  app.use('/api/tts', ttsRouter);
  app.use('/api/ai', aiRouter);
  app.use('/api/export', exportRouter);
  app.use('/api/batch', batchRouter);
  app.use('/api/autopilot', autopilotRouter);
  app.use('/api/storage', storageRouter);

  app.use('/media/tts', express.static(TTS_CACHE_DIR));
  app.use('/media/exports', express.static(EXPORTS_DIR));
  app.use('/media/bgm', express.static(BGM_DIR));

  // Serve built frontend if present (production / preview)
  const distDir = path.resolve(process.cwd(), 'client', 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]).toLowerCase().includes('server');

if (isMain) {
  const port = Number(process.env.PORT || 3001);
  ensureDataDirs().then(() => {
    const app = createApp();
    app.listen(port, () => {
      console.log(`Xưởng Hoạt Hình Code server đang chạy tại http://localhost:${port}`);
      void autopilotService.boot();
    });
  });
}
