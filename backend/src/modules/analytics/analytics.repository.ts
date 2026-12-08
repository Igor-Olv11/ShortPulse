import { DbClient } from '../../db/client';

export interface DailyClickPoint {
  data: string;
  cliques: number;
}

export interface BreakdownItem {
  label: string;
  cliques: number;
}

export class AnalyticsRepository {
  constructor(private readonly db: DbClient) {}

  async recordClick(params: {
    linkId: number;
    ocorridoEm: Date;
    ipHash: string;
    pais: string;
    dispositivo: string;
    navegador: string;
    referer: string;
  }): Promise<void> {
    const dateKey = params.ocorridoEm.toISOString().slice(0, 10);

    await this.db.query(
      `INSERT INTO clicks (link_id, ocorrido_em, ip_hash, pais, dispositivo, navegador, referer)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        params.linkId,
        params.ocorridoEm.toISOString(),
        params.ipHash,
        params.pais,
        params.dispositivo,
        params.navegador,
        params.referer
      ]
    );

    await this.db.query(
      `INSERT INTO daily_stats (link_id, data, cliques)
       VALUES ($1, $2, 1)
       ON CONFLICT (link_id, data)
       DO UPDATE SET cliques = daily_stats.cliques + 1`,
      [params.linkId, dateKey]
    );
  }

  async getTotalClicksAllTime(linkId: number): Promise<number> {
    const res = await this.db.query<{ total: string | number }>(
      `SELECT COALESCE(SUM(cliques), 0) AS total
       FROM daily_stats
       WHERE link_id = $1`,
      [linkId]
    );
    return Number(res.rows[0]?.total ?? 0);
  }

  async getTotalClicksInRange(linkId: number, from: string, to: string): Promise<number> {
    const res = await this.db.query<{ total: string | number }>(
      `SELECT COALESCE(SUM(cliques), 0) AS total
       FROM daily_stats
       WHERE link_id = $1 AND data >= $2 AND data <= $3`,
      [linkId, from, to]
    );
    return Number(res.rows[0]?.total ?? 0);
  }

  async getDailyStats(linkId: number, from: string, to: string): Promise<DailyClickPoint[]> {
    const res = await this.db.query<{ data: Date | string; cliques: string | number }>(
      `SELECT data, cliques
       FROM daily_stats
       WHERE link_id = $1 AND data >= $2 AND data <= $3
       ORDER BY data ASC`,
      [linkId, from, to]
    );

    return res.rows.map((row) => ({
      data:
        row.data instanceof Date
          ? row.data.toISOString().slice(0, 10)
          : String(row.data).slice(0, 10),
      cliques: Number(row.cliques)
    }));
  }

  async getBreakdown(
    linkId: number,
    column: 'pais' | 'dispositivo' | 'navegador' | 'referer',
    fromIso: string,
    toIso: string,
    limit = 10
  ): Promise<BreakdownItem[]> {
    // Coluna validada estritamente pelo tipo literal acima para evitar SQL injection
    const res = await this.db.query<{ label: string; cliques: string | number }>(
      `SELECT ${column} AS label, COUNT(*) AS cliques
       FROM clicks
       WHERE link_id = $1 AND ocorrido_em >= $2 AND ocorrido_em <= $3
       GROUP BY ${column}
       ORDER BY cliques DESC, ${column} ASC
       LIMIT $4`,
      [linkId, fromIso, toIso, limit]
    );

    return res.rows.map((row) => ({
      label: row.label,
      cliques: Number(row.cliques)
    }));
  }
}
