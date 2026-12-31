import dotenv from 'dotenv';
dotenv.config();

import express, { type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '256kb' }));

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'QueueEase API' });
});

app.get('/api/notifications/provider-status', (_req: Request, res: Response) => {
  const emailConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
  const smsConfigured = Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN);

  res.json({
    inApp: true,
    emailConfigured,
    smsConfigured,
    note:
      emailConfigured || smsConfigured
        ? 'External delivery channel configured.'
        : 'In-app notifications are active. Email (SMTP) and SMS (Twilio) providers are not configured in this environment, so no external emails or SMS messages are sent.',
  });
});

interface AnalyticsPayload {
  centreName?: string;
  totalVisitorsToday?: number;
  totalAppointments?: number;
  completedTokens?: number;
  cancelledCount?: number;
  waitingCount?: number;
  avgWaitMin?: number;
  avgServiceMin?: number;
  noShowPercent?: number;
  peakHour?: string;
  serviceBreakdown?: Array<{
    name: string;
    waiting: number;
    completed: number;
    avgServiceMin: number;
  }>;
}

app.post('/api/analytics/summary', async (req: Request, res: Response) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Gemini API key is not configured. Please check Settings > Secrets to enable AI analytics summaries.',
    });
    return;
  }

  const body = (req.body || {}) as AnalyticsPayload;
  const metrics = {
    centreName: String(body.centreName || 'CityCare Service Centre').slice(0, 120),
    totalVisitorsToday: Number(body.totalVisitorsToday || 0),
    totalAppointments: Number(body.totalAppointments || 0),
    completedTokens: Number(body.completedTokens || 0),
    cancelledCount: Number(body.cancelledCount || 0),
    waitingCount: Number(body.waitingCount || 0),
    avgWaitMin: Number(body.avgWaitMin || 0),
    avgServiceMin: Number(body.avgServiceMin || 0),
    noShowPercent: Number(body.noShowPercent || 0),
    peakHour: String(body.peakHour || 'N/A').slice(0, 32),
    serviceBreakdown: Array.isArray(body.serviceBreakdown)
      ? body.serviceBreakdown.slice(0, 10).map((s) => ({
          name: String(s.name || '').slice(0, 80),
          waiting: Number(s.waiting || 0),
          completed: Number(s.completed || 0),
          avgServiceMin: Number(s.avgServiceMin || 0),
        }))
      : [],
  };

  const prompt = `Analyze these live queue operations metrics for ${metrics.centreName} and return a concise operational summary:\n${JSON.stringify(metrics, null, 2)}`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are an operations analyst for QueueEase, a smart queue management system. Write a crisp, practical JSON brief grounded strictly in the provided metrics. Never invent numbers.',
      input: prompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            headline: { type: 'string', description: 'One concise sentence summarizing current queue flow.' },
            bottlenecks: {
              type: 'array',
              items: { type: 'string' },
              description: 'Up to 3 factual observations about load or wait times.',
            },
            recommendations: {
              type: 'array',
              items: { type: 'string' },
              description: 'Up to 3 concrete staffing or counter actions.',
            },
          },
          required: ['headline', 'bottlenecks', 'recommendations'],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: 'Empty response received from analytics summary model.' });
      return;
    }

    const parsed = JSON.parse(raw);
    res.json({ summary: parsed });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to generate analytics summary.';
    console.error('Gemini summary error:', message);
    res.status(502).json({ error: message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`QueueEase server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start QueueEase server:', err);
  process.exit(1);
});
