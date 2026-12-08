import { AppError } from '../../shared/errors/appError';
import { LinkCache } from '../../shared/cache/linkCache';
import { generateRandomCode, validateAlias } from '../../shared/validators/codeGenerator';
import { validateTargetUrl } from '../../shared/validators/urlValidator';
import { LinksRepository, LinkRecord } from './links.repository';
import { CreateLinkInput, UpdateLinkInput } from './links.schema';

const MAX_COLLISION_RETRIES = 5;

export class LinksService {
  constructor(
    private readonly linksRepo: LinksRepository,
    private readonly linkCache: LinkCache,
    private readonly appBaseUrl: string
  ) {}

  private serializeLink(link: LinkRecord, totalCliques = 0) {
    const base = this.appBaseUrl.replace(/\/+$/, '');
    return {
      ...link,
      short_url: `${base}/${link.codigo}`,
      total_cliques: totalCliques
    };
  }

  private async warmCache(link: LinkRecord) {
    await this.linkCache.set(link.codigo, {
      id: link.id,
      codigo: link.codigo,
      url_original: link.url_original,
      ativo: link.ativo,
      expira_em: link.expira_em ? new Date(link.expira_em).toISOString() : null
    });
  }

  async create(userId: number, input: CreateLinkInput) {
    const urlOriginal = validateTargetUrl(input.url_original, this.appBaseUrl);

    let expiraEm: Date | null = null;
    if (input.expira_em) {
      expiraEm = new Date(input.expira_em);
      if (expiraEm.getTime() <= Date.now()) {
        throw new AppError(
          'A data de expiração deve estar no futuro.',
          400,
          'INVALID_EXPIRATION'
        );
      }
    }

    if (input.alias) {
      const codigo = validateAlias(input.alias);
      const existing = await this.linksRepo.findByCode(codigo);
      if (existing) {
        throw new AppError('Este alias já está em uso.', 409, 'ALIAS_ALREADY_EXISTS');
      }

      const created = await this.linksRepo.create({
        userId,
        codigo,
        urlOriginal,
        expiraEm
      });
      await this.warmCache(created);
      return this.serializeLink(created, 0);
    }

    for (let attempt = 0; attempt < MAX_COLLISION_RETRIES; attempt++) {
      const codigo = generateRandomCode(7);
      const existing = await this.linksRepo.findByCode(codigo);
      if (existing) {
        continue;
      }

      try {
        const created = await this.linksRepo.create({
          userId,
          codigo,
          urlOriginal,
          expiraEm
        });
        await this.warmCache(created);
        return this.serializeLink(created, 0);
      } catch (err: unknown) {
        const pgErr = err as { code?: string };
        if (pgErr?.code === '23505') {
          continue;
        }
        throw err;
      }
    }

    throw new AppError(
      'Não foi possível gerar um código único. Tente novamente.',
      500,
      'CODE_GENERATION_FAILED'
    );
  }

  async list(userId: number) {
    const links = await this.linksRepo.listByUser(userId);
    return links.map((link) => this.serializeLink(link, link.total_cliques));
  }

  async update(userId: number, linkId: number, input: UpdateLinkInput) {
    const current = await this.linksRepo.findByIdAndUser(linkId, userId);
    if (!current) {
      throw new AppError('Link não encontrado.', 404, 'LINK_NOT_FOUND');
    }

    const urlOriginal =
      input.url_original !== undefined
        ? validateTargetUrl(input.url_original, this.appBaseUrl)
        : undefined;

    let expiraEm: Date | null | undefined;
    const hasExpiraEm = input.expira_em !== undefined;
    if (hasExpiraEm) {
      expiraEm = input.expira_em ? new Date(input.expira_em) : null;
      if (expiraEm && expiraEm.getTime() <= Date.now()) {
        throw new AppError(
          'A data de expiração deve estar no futuro.',
          400,
          'INVALID_EXPIRATION'
        );
      }
    }

    const updated = await this.linksRepo.update({
      id: linkId,
      userId,
      urlOriginal,
      ativo: input.ativo,
      expiraEm,
      hasExpiraEm
    });

    if (!updated) {
      throw new AppError('Link não encontrado.', 404, 'LINK_NOT_FOUND');
    }

    await this.linkCache.del(updated.codigo);
    if (updated.ativo) {
      await this.warmCache(updated);
    }

    return this.serializeLink(updated, current.total_cliques);
  }

  async remove(userId: number, linkId: number) {
    const deleted = await this.linksRepo.delete(linkId, userId);
    if (!deleted) {
      throw new AppError('Link não encontrado.', 404, 'LINK_NOT_FOUND');
    }
    await this.linkCache.del(deleted.codigo);
    return { deleted: true, id: deleted.id, codigo: deleted.codigo };
  }
}
