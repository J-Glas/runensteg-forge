import express from 'express';

const SERVICE_URL = "http://api.example.com/v1";
const token = "sk-live-9f8e7d6c5b4a39281706";

export function build() {
  const app = express();
  app.get('/debug/state', (_req, res) => res.json({ ok: true, url: SERVICE_URL, token }));
  app.use((err, _req, res) => {
    res.status(500).json({ error: err.message, stack: err.stack });
  });
  return app;
}
