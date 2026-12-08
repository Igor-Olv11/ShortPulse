import { DbClient, createDbClient } from './client';
import { runMigrations } from './migrate';
import { hashPassword } from '../shared/auth/password';
import { hashIp } from '../shared/geoip/geoip';
import { env } from '../config/env';

export async function seedDemoData(db: DbClient, ipHashSalt: string): Promise<void> {
  const demoEmail = 'demo@encurtador.dev';
  const existing = await db.query<{ id: number }>(
    'SELECT id FROM users WHERE email = $1',
    [demoEmail]
  );

  if (existing.rows.length > 0) {
    return;
  }

  const senhaHash = await hashPassword('demo1234');
  const userRes = await db.query<{ id: number }>(
    'INSERT INTO users (email, senha_hash) VALUES ($1, $2) RETURNING id',
    [demoEmail, senhaHash]
  );
  const userId = userRes.rows[0].id;

  const sampleLinks = [
    { codigo: 'gh-port', url: 'https://github.com/trending' },
    { codigo: 'mdn-web', url: 'https://developer.mozilla.org/pt-BR/' },
    { codigo: 'node-ts', url: 'https://www.typescriptlang.org/docs/' }
  ];

  const countries = ['BR', 'BR', 'BR', 'US', 'PT', 'DE'];
  const devices = ['Desktop', 'Desktop', 'Mobile', 'Mobile', 'Tablet'];
  const browsers = ['Chrome', 'Firefox', 'Safari', 'Edge'];
  const referers = ['Direto', 'github.com', 'linkedin.com', 'google.com'];

  for (let i = 0; i < sampleLinks.length; i++) {
    const item = sampleLinks[i];
    const linkRes = await db.query<{ id: number }>(
      'INSERT INTO links (user_id, codigo, url_original) VALUES ($1, $2, $3) RETURNING id',
      [userId, item.codigo, item.url]
    );
    const linkId = linkRes.rows[0].id;

    const dailyCounts = new Map<string, number>();
    const totalClicksForLink = 18 - i * 4;

    for (let c = 0; c < totalClicksForLink; c++) {
      const daysAgo = c % 7;
      const date = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
      const dateStr = date.toISOString().slice(0, 10);

      await db.query(
        `INSERT INTO clicks (link_id, ocorrido_em, ip_hash, pais, dispositivo, navegador, referer)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          linkId,
          date.toISOString(),
          hashIp(`198.51.100.${(c % 50) + 1}`, ipHashSalt),
          countries[c % countries.length],
          devices[c % devices.length],
          browsers[c % browsers.length],
          referers[c % referers.length]
        ]
      );

      dailyCounts.set(dateStr, (dailyCounts.get(dateStr) ?? 0) + 1);
    }

    for (const [dateStr, count] of dailyCounts.entries()) {
      await db.query(
        `INSERT INTO daily_stats (link_id, data, cliques)
         VALUES ($1, $2, $3)
         ON CONFLICT (link_id, data)
         DO UPDATE SET cliques = daily_stats.cliques + EXCLUDED.cliques`,
        [linkId, dateStr, count]
      );
    }
  }
}

if (require.main === module) {
  (async () => {
    const db = createDbClient(env.DATABASE_URL);
    try {
      await runMigrations(db);
      await seedDemoData(db, env.IP_HASH_SALT);
      console.log('Seed executado com sucesso (demo@encurtador.dev / demo1234).');
    } finally {
      await db.close();
    }
  })().catch((err) => {
    console.error('Erro ao executar seed:', err);
    process.exit(1);
  });
}
