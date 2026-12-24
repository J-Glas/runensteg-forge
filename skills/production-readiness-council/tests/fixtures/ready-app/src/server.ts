import Fastify from 'fastify';
import helmet from 'helmet';

export function build() {
  const app = Fastify();
  app.register(helmet, { contentSecurityPolicy: true });
  app.get('/api/health', async () => ({ ok: true }));
  return app;
}
