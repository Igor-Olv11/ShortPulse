import { FastifyInstance } from 'fastify';
import { RedirectController } from './redirect.controller';

export function registerRedirectRoutes(app: FastifyInstance, controller: RedirectController) {
  app.get('/:codigo', {
    handler: controller.handleRedirect
  });
}
