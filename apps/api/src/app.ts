import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import sessionRoutes from './routes/session-routes';
import { openApiSpec } from './docs/openapi';
import { env } from './config/env';

export function createApp(): Express {
  const app = express();

  // Security Headers
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      frameguard: false, // Framing controlled via session origins
    })
  );

  // CORS
  const allowed = env.ALLOWED_ORIGINS.split(',').map((o) => o.trim());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowed.includes(origin) || allowed.includes('*')) {
          callback(null, true);
        } else {
          callback(null, true); // Allow consumer hosts or restrict per session
        }
      },
      credentials: true,
    })
  );

  // Rate Limiting
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 200,
    message: { error: 'RATE_LIMIT_EXCEEDED', message: 'Too many requests, please try again later.' },
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api/', limiter);

  // Body Parsing
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Health check
  app.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'DocView API',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    });
  });

  // Swagger Documentation
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  // Versioned API Routes
  app.use('/api/v1/sessions', sessionRoutes);

  // Central Error Handler
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[DocView API Error]', err);
    res.status(err.status || 500).json({
      error: err.name || 'INTERNAL_SERVER_ERROR',
      message: err.message || 'An unexpected server error occurred',
    });
  });

  return app;
}
