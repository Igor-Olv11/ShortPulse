import { FastifyReply, FastifyRequest } from 'fastify';
import { RedirectService } from './redirect.service';
import { AppError } from '../../shared/errors/appError';

export class RedirectController {
  constructor(private readonly redirectService: RedirectService) {}

  handleRedirect = async (request: FastifyRequest, reply: FastifyReply) => {
    const { codigo } = request.params as { codigo: string };

    if (codigo === 'favicon.ico' || codigo === 'robots.txt') {
      throw new AppError('Recurso não encontrado.', 404, 'NOT_FOUND');
    }

    const forwardedFor = request.headers['x-forwarded-for'];
    const rawIp =
      typeof forwardedFor === 'string'
        ? forwardedFor
        : Array.isArray(forwardedFor)
          ? forwardedFor[0]
          : request.ip;

    const targetUrl = await this.redirectService.resolveAndTrack({
      codigo,
      ip: rawIp || '0.0.0.0',
      userAgent: request.headers['user-agent'],
      referer: request.headers.referer
    });

    return reply
      .header('Cache-Control', 'no-store, no-cache, must-revalidate')
      .header('Location', targetUrl)
      .status(302)
      .send();
  };
}
