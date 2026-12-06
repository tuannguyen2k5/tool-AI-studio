import { Router } from 'express';
import { autopilotService } from '../services/autopilotService.js';

export const autopilotRouter = Router();

autopilotRouter.get('/', async (_req, res) => {
  try {
    const status = await autopilotService.getStatus();
    res.json(status);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Không đọc được trạng thái Autopilot.' });
  }
});

autopilotRouter.put('/config', async (req, res) => {
  try {
    const status = await autopilotService.updateConfig(req.body || {});
    res.json(status);
  } catch (err: any) {
    res.status(400).json({ error: err?.message || 'Cấu hình Autopilot không hợp lệ.' });
  }
});

autopilotRouter.post('/run-now', async (req, res) => {
  try {
    const { topic } = (req.body || {}) as { topic?: string };
    const status = await autopilotService.getStatus();
    if (status.isRunning) {
      return res.status(409).json({ error: 'Autopilot đang chạy một tập khác.' });
    }
    void autopilotService.runCycle({ trigger: 'manual', overrideTopic: topic }).catch((err) => {
      console.error('[Autopilot] Lỗi run-now:', err);
    });
    res.json({ ok: true, message: 'Đã kích hoạt chu trình tự động hóa khép kín.' });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Không thể khởi chạy Autopilot.' });
  }
});

autopilotRouter.post('/stop', (_req, res) => {
  const result = autopilotService.stop();
  res.json(result);
});

autopilotRouter.post('/ideate', async (req, res) => {
  try {
    const { count } = (req.body || {}) as { count?: number };
    const result = await autopilotService.replenishIdeasNow(count);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Không thể sinh thêm ý tưởng tự động.' });
  }
});

autopilotRouter.post('/runs/:id/approve', async (req, res) => {
  try {
    const updated = await autopilotService.approveAndDeliver(req.params.id);
    res.json({ run: updated });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || 'Không duyệt được phiên chạy này.' });
  }
});

autopilotRouter.post('/test-webhook', async (_req, res) => {
  try {
    const result = await autopilotService.testWebhook();
    if (!result.ok) {
      return res.status(400).json(result);
    }
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Lỗi thử Webhook.' });
  }
});

autopilotRouter.delete('/runs/:id', async (req, res) => {
  try {
    const ok = await autopilotService.deleteRun(req.params.id);
    res.json({ ok });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || 'Không xóa được lịch sử phiên chạy.' });
  }
});
