import { FastifyReply, FastifyRequest } from 'fastify';
import { AppError } from '../../shared/errors/appError';
import { linkIdParamSchema } from '../links/links.schema';
import { statsQuerySchema } from './analytics.schema';
import { AnalyticsService } from './analytics.service';

export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  getStats = async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.authUser) {
      throw new AppError('Autenticação obrigatória.', 401, 'UNAUTHORIZED');
    }
    const { id } = linkIdParamSchema.parse(request.params);
    const query = statsQuerySchema.parse(request.query);
    const stats = await this.analyticsService.getLinkStats(request.authUser.userId, id, query);
    return reply.status(200).send(stats);
  };
}
