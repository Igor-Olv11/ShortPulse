import { FastifyReply, FastifyRequest } from 'fastify';
import { AppError } from '../../shared/errors/appError';
import { LinksService } from './links.service';
import { createLinkSchema, linkIdParamSchema, updateLinkSchema } from './links.schema';

export class LinksController {
  constructor(private readonly linksService: LinksService) {}

  private getUserId(request: FastifyRequest): number {
    if (!request.authUser) {
      throw new AppError('Autenticação obrigatória.', 401, 'UNAUTHORIZED');
    }
    return request.authUser.userId;
  }

  create = async (request: FastifyRequest, reply: FastifyReply) => {
    const userId = this.getUserId(request);
    const body = createLinkSchema.parse(request.body);
    const link = await this.linksService.create(userId, body);
    return reply.status(201).send({ link });
  };

  list = async (request: FastifyRequest, reply: FastifyReply) => {
    const userId = this.getUserId(request);
    const links = await this.linksService.list(userId);
    return reply.status(200).send({ links });
  };

  update = async (request: FastifyRequest, reply: FastifyReply) => {
    const userId = this.getUserId(request);
    const { id } = linkIdParamSchema.parse(request.params);
    const body = updateLinkSchema.parse(request.body);
    const link = await this.linksService.update(userId, id, body);
    return reply.status(200).send({ link });
  };

  remove = async (request: FastifyRequest, reply: FastifyReply) => {
    const userId = this.getUserId(request);
    const { id } = linkIdParamSchema.parse(request.params);
    const result = await this.linksService.remove(userId, id);
    return reply.status(200).send(result);
  };
}
