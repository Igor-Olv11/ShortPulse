import { AppError } from '../../shared/errors/appError';
import { LinksRepository } from '../links/links.repository';
import { AnalyticsRepository } from './analytics.repository';
import { StatsQueryInput } from './analytics.schema';

export class AnalyticsService {
  constructor(
    private readonly analyticsRepo: AnalyticsRepository,
    private readonly linksRepo: LinksRepository,
    private readonly appBaseUrl: string
  ) {}

  async getLinkStats(userId: number, linkId: number, query: StatsQueryInput) {
    const link = await this.linksRepo.findByIdAndUser(linkId, userId);
    if (!link) {
      throw new AppError('Link não encontrado.', 404, 'LINK_NOT_FOUND');
    }

    const today = new Date();
    const defaultFrom = new Date(today.getTime() - 29 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const defaultTo = today.toISOString().slice(0, 10);

    const from = query.from ?? defaultFrom;
    const to = query.to ?? defaultTo;

    if (from > to) {
      throw new AppError(
        'A data inicial "from" não pode ser maior que "to".',
        400,
        'INVALID_DATE_RANGE'
      );
    }

    const fromIso = `${from}T00:00:00.000Z`;
    const toIso = `${to}T23:59:59.999Z`;

    const [totalCliques, cliquesPeriodo, porDia, porPais, porDispositivo, porNavegador, porOrigem] =
      await Promise.all([
        this.analyticsRepo.getTotalClicksAllTime(linkId),
        this.analyticsRepo.getTotalClicksInRange(linkId, from, to),
        this.analyticsRepo.getDailyStats(linkId, from, to),
        this.analyticsRepo.getBreakdown(linkId, 'pais', fromIso, toIso),
        this.analyticsRepo.getBreakdown(linkId, 'dispositivo', fromIso, toIso),
        this.analyticsRepo.getBreakdown(linkId, 'navegador', fromIso, toIso),
        this.analyticsRepo.getBreakdown(linkId, 'referer', fromIso, toIso)
      ]);

    const base = this.appBaseUrl.replace(/\/+$/, '');
    return {
      link: {
        id: link.id,
        codigo: link.codigo,
        short_url: `${base}/${link.codigo}`,
        url_original: link.url_original,
        ativo: link.ativo,
        expira_em: link.expira_em,
        criado_em: link.criado_em
      },
      periodo: { from, to },
      total_cliques: totalCliques,
      cliques_periodo: cliquesPeriodo,
      por_dia: porDia,
      por_pais: porPais,
      por_dispositivo: porDispositivo,
      por_navegador: porNavegador,
      por_origem: porOrigem
    };
  }
}
