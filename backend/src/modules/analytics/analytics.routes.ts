import { FastifyInstance } from 'fastify';
import { authenticateRequest } from '../../shared/auth/jwt';
import { AnalyticsController } from './analytics.controller';

export function registerAnalyticsRoutes(app: FastifyInstance, controller: AnalyticsController) {
  app.get('/api/links/:id/stats', {
    preHandler: [authenticateRequest],
    handler: controller.getStats
  });
}
