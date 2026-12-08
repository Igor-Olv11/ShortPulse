import { DbClient } from '../../db/client';

export interface LinkRecord {
  id: number;
  user_id: number;
  codigo: string;
  url_original: string;
  ativo: boolean;
  expira_em: string | Date | null;
  criado_em: string | Date;
}

export interface LinkWithClicks extends LinkRecord {
  total_cliques: number;
}

export class LinksRepository {
  constructor(private readonly db: DbClient) {}

  async findByCode(codigo: string): Promise<LinkRecord | null> {
    const result = await this.db.query<LinkRecord>(
      `SELECT id, user_id, codigo, url_original, ativo, expira_em, criado_em
       FROM links
       WHERE codigo = $1`,
      [codigo]
    );
    return result.rows[0] ?? null;
  }

  async findByIdAndUser(id: number, userId: number): Promise<LinkWithClicks | null> {
    const result = await this.db.query<LinkWithClicks & { total_cliques: string | number }>(
      `SELECT l.id, l.user_id, l.codigo, l.url_original, l.ativo, l.expira_em, l.criado_em,
              COALESCE(SUM(ds.cliques), 0) AS total_cliques
       FROM links l
       LEFT JOIN daily_stats ds ON ds.link_id = l.id
       WHERE l.id = $1 AND l.user_id = $2
       GROUP BY l.id, l.user_id, l.codigo, l.url_original, l.ativo, l.expira_em, l.criado_em`,
      [id, userId]
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      ...row,
      total_cliques: Number(row.total_cliques)
    };
  }

  async listByUser(userId: number): Promise<LinkWithClicks[]> {
    const result = await this.db.query<LinkWithClicks & { total_cliques: string | number }>(
      `SELECT l.id, l.user_id, l.codigo, l.url_original, l.ativo, l.expira_em, l.criado_em,
              COALESCE(SUM(ds.cliques), 0) AS total_cliques
       FROM links l
       LEFT JOIN daily_stats ds ON ds.link_id = l.id
       WHERE l.user_id = $1
       GROUP BY l.id, l.user_id, l.codigo, l.url_original, l.ativo, l.expira_em, l.criado_em
       ORDER BY l.criado_em DESC`,
      [userId]
    );
    return result.rows.map((row) => ({
      ...row,
      total_cliques: Number(row.total_cliques)
    }));
  }

  async create(params: {
    userId: number;
    codigo: string;
    urlOriginal: string;
    expiraEm: Date | null;
  }): Promise<LinkRecord> {
    const result = await this.db.query<LinkRecord>(
      `INSERT INTO links (user_id, codigo, url_original, expira_em)
       VALUES ($1, $2, $3, $4)
       RETURNING id, user_id, codigo, url_original, ativo, expira_em, criado_em`,
      [params.userId, params.codigo, params.urlOriginal, params.expiraEm]
    );
    return result.rows[0];
  }

  async update(params: {
    id: number;
    userId: number;
    urlOriginal?: string;
    ativo?: boolean;
    expiraEm?: Date | null;
    hasExpiraEm: boolean;
  }): Promise<LinkRecord | null> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let idx = 1;

    if (params.urlOriginal !== undefined) {
      fields.push(`url_original = $${idx++}`);
      values.push(params.urlOriginal);
    }
    if (params.ativo !== undefined) {
      fields.push(`ativo = $${idx++}`);
      values.push(params.ativo);
    }
    if (params.hasExpiraEm) {
      fields.push(`expira_em = $${idx++}`);
      values.push(params.expiraEm ?? null);
    }

    if (fields.length === 0) {
      return null;
    }

    values.push(params.id, params.userId);
    const result = await this.db.query<LinkRecord>(
      `UPDATE links
       SET ${fields.join(', ')}
       WHERE id = $${idx++} AND user_id = $${idx}
       RETURNING id, user_id, codigo, url_original, ativo, expira_em, criado_em`,
      values
    );

    return result.rows[0] ?? null;
  }

  async delete(id: number, userId: number): Promise<LinkRecord | null> {
    const result = await this.db.query<LinkRecord>(
      `DELETE FROM links
       WHERE id = $1 AND user_id = $2
       RETURNING id, user_id, codigo, url_original, ativo, expira_em, criado_em`,
      [id, userId]
    );
    return result.rows[0] ?? null;
  }
}
