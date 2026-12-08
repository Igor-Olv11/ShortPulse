import { FastifyInstance } from 'fastify';
import { authenticateRequest } from '../../shared/auth/jwt';
import { LinksController } from './links.controller';

export function registerLinksRoutes(app: FastifyInstance, controller: LinksController) {
  app.post('/api/links', {
    preHandler: [authenticateRequest],
    config: {
      rateLimit: {
        max: 60,
        timeWindow: '1 minute'
      }
    },
    handler: controller.create
  });

  app.get('/api/links', {
    preHandler: [authenticateRequest],
    handler: controller.list
  });

  app.patch('/api/links/:id', {
    preHandler: [authenticateRequest],
    handler: controller.update
  });

  app.delete('/api/links/:id', {
    preHandler: [authenticateRequest],
    handler: controller.remove
  });
}
