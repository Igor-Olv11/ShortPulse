import Fastify, { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { ZodError } from 'zod';
import { DbClient, createDbClient } from './db/client';
import { runMigrations } from './db/migrate';
import { seedDemoData } from './db/seed';
import { env, Env } from './config/env';
import { AppError } from './shared/errors/appError';
import { LinkCache, createLinkCache } from './shared/cache/linkCache';
import { AuthRepository } from './modules/auth/auth.repository';
import { AuthService } from './modules/auth/auth.service';
import { AuthController } from './modules/auth/auth.controller';
import { registerAuthRoutes } from './modules/auth/auth.routes';
import { LinksRepository } from './modules/links/links.repository';
import { LinksService } from './modules/links/links.service';
import { LinksController } from './modules/links/links.controller';
import { registerLinksRoutes } from './modules/links/links.routes';
import { AnalyticsRepository } from './modules/analytics/analytics.repository';
import { AnalyticsService } from './modules/analytics/analytics.service';
import { AnalyticsController } from './modules/analytics/analytics.controller';
import { registerAnalyticsRoutes } from './modules/analytics/analytics.routes';
import { ClickQueue } from './modules/redirect/clickQueue';
import { RedirectService } from './modules/redirect/redirect.service';
import { RedirectController } from './modules/redirect/redirect.controller';
import { registerRedirectRoutes } from './modules/redirect/redirect.routes';

export interface AppContext {
  app: FastifyInstance;
  db: DbClient;
  linkCache: LinkCache;
  clickQueue: ClickQueue;
}

export interface BuildAppOptions {
  config?: Partial<Env>;
  db?: DbClient;
  linkCache?: LinkCache;
  runSeed?: boolean;
  logger?: boolean;
}

export async function buildApp(options: BuildAppOptions = {}): Promise<AppContext> {
  const config: Env = { ...env, ...options.config };
  const app = Fastify({
    logger: options.logger ?? config.NODE_ENV === 'development',
    trustProxy: true
  });

  await app.register(helmet, {
    contentSecurityPolicy: false
  });

  await app.register(cors, {
    origin: config.CORS_ORIGIN === '*' ? true : config.CORS_ORIGIN.split(',').map((o) => o.trim()),
    credentials: true
  });

  await app.register(rateLimit, {
    global: false
  });

  const db = options.db ?? createDbClient(config.DATABASE_URL);
  await runMigrations(db);

  if (options.runSeed ?? config.SEED_DEMO) {
    await seedDemoData(db, config.IP_HASH_SALT);
  }

  const linkCache =
    options.linkCache ??
    createLinkCache({
      enabled: config.CACHE_ENABLED,
      redisUrl: config.REDIS_URL,
      ttlSeconds: config.CACHE_TTL_SECONDS
    });

  const authRepo = new AuthRepository(db);
  const authService = new AuthService(authRepo);
  const authController = new AuthController(authService);

  const linksRepo = new LinksRepository(db);
  const linksService = new LinksService(linksRepo, linkCache, config.APP_BASE_URL);
  const linksController = new LinksController(linksService);

  const analyticsRepo = new AnalyticsRepository(db);
  const analyticsService = new AnalyticsService(analyticsRepo, linksRepo, config.APP_BASE_URL);
  const analyticsController = new AnalyticsController(analyticsService);

  const clickQueue = new ClickQueue(analyticsRepo, config.IP_HASH_SALT, (err) => {
    app.log.error({ err }, 'Erro ao registrar clique assíncrono');
  });
  const redirectService = new RedirectService(linksRepo, linkCache, clickQueue);
  const redirectController = new RedirectController(redirectService);

  app.get('/api/health', async () => ({
    status: 'ok',
    db: db.isInMemory ? 'in-memory' : 'postgresql',
    cache: linkCache.getBackendName()
  }));

  registerAuthRoutes(app, authController);
  registerLinksRoutes(app, linksController);
  registerAnalyticsRoutes(app, analyticsController);
  registerRedirectRoutes(app, redirectController);

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        error: error.code,
        message: error.message
      });
    }

    if (error instanceof ZodError) {
      return reply.status(400).send({
        error: 'VALIDATION_ERROR',
        message: error.issues[0]?.message || 'Dados inválidos.',
        details: error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message
        }))
      });
    }

    const fastifyErr = error as { statusCode?: number; code?: string; message?: string };
    if (fastifyErr?.statusCode === 429) {
      return reply.status(429).send({
        error: 'RATE_LIMIT_EXCEEDED',
        message: 'Muitas requisições. Aguarde um momento e tente novamente.'
      });
    }

    app.log.error(error);
    return reply.status(500).send({
      error: 'INTERNAL_SERVER_ERROR',
      message: 'Erro interno do servidor.'
    });
  });

  app.addHook('onClose', async () => {
    await clickQueue.flush();
    await linkCache.close();
    await db.close();
  });

  return { app, db, linkCache, clickQueue };
}
