import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import * as dotenv from 'dotenv';
import uploadRoutes from './routes/upload.routes';
import queryRoutes from './routes/query.routes';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';

dotenv.config();

const app = new Hono();

app.use('*', logger());
app.use('*', cors());

app.get('/', (c) => {
  return c.json({
    name: 'Jurista AI Backend',
    version: '1.0.0',
    status: 'running',
    endpoints: {
      health: '/health',
      documents: '/api/documents',
      query: '/api/query',
    },
  });
});

app.get('/health', (c) => {
  return c.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
  });
});

app.route('/api/documents', uploadRoutes);
app.route('/api/query', queryRoutes);

app.notFound(notFoundHandler);
app.onError(errorHandler);

export default app;
