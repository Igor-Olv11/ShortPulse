import { AppError } from '../../shared/errors/appError';
import { LinkCache } from '../../shared/cache/linkCache';
import { LinksRepository } from '../links/links.repository';
import { ClickQueue } from './clickQueue';

export interface RedirectContext {
  codigo: string;
  ip: string;
  userAgent?: string;
  referer?: string;
}

export class RedirectService {
  constructor(
    private readonly linksRepo: LinksRepository,
    private readonly linkCache: LinkCache,
    private readonly clickQueue: ClickQueue
  ) {}

  async resolveAndTrack(ctx: RedirectContext): Promise<string> {
    let link = await this.linkCache.get(ctx.codigo);

    if (!link) {
      const dbLink = await this.linksRepo.findByCode(ctx.codigo);
      if (!dbLink) {
        throw new AppError('Link curto não encontrado.', 404, 'LINK_NOT_FOUND');
      }

      link = {
        id: dbLink.id,
        codigo: dbLink.codigo,
        url_original: dbLink.url_original,
        ativo: dbLink.ativo,
        expira_em: dbLink.expira_em ? new Date(dbLink.expira_em).toISOString() : null
      };

      if (link.ativo) {
        await this.linkCache.set(ctx.codigo, link);
      }
    }

    if (!link.ativo) {
      throw new AppError('Este link foi desativado pelo criador.', 410, 'LINK_DISABLED');
    }

    if (link.expira_em && new Date(link.expira_em).getTime() <= Date.now()) {
      throw new AppError('Este link expirou.', 410, 'LINK_EXPIRED');
    }

    // Enfileira gravação assíncrona (execução adiada via setImmediate) sem bloquear o redirect 302
    this.clickQueue.enqueue({
      linkId: link.id,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      referer: ctx.referer,
      ocorridoEm: new Date()
    });

    return link.url_original;
  }
}
