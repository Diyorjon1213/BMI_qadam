import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { apiLimiter } from './middlewares/rateLimit.middleware.js';
import apiRoutes from './routes/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const app = express();

app.set('trust proxy', 1);
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);

app.use(express.json({ limit: '3mb' }));

// CORS only on /api routes, always allowing same-origin and configured ALLOWED_ORIGINS
app.use('/api', (req, res, next) => {
  const selfOrigin = `${req.protocol}://${req.get('host')}`;
  return cors({
    origin: (origin, cb) => {
      if (
        !origin ||
        origin === selfOrigin ||
        env.ALLOWED_ORIGINS.includes(origin) ||
        env.NODE_ENV !== 'production'
      ) {
        return cb(null, true);
      }
      return cb(new Error('CORS: Ushbu domenga ruxsat berilmagan'));
    },
    credentials: true,
  })(req, res, next);
});

app.use('/api', apiLimiter, apiRoutes);

// Serve built React frontend in production / single-service deploy
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    return res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Global error fallback
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Ichki server xatoligi' });
});
