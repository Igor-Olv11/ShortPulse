import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppContext, buildApp } from '../../src/app';

describe('Redirect 302 e Analytics', () => {
  let ctx: AppContext;
  let token = '';

  beforeAll(async () => {
    ctx = await buildApp({
      config: {
        DATABASE_URL: '',
        REDIS_URL: '',
        APP_BASE_URL: 'https://short.dev',
        SEED_DEMO: false
      },
      runSeed: false,
      logger: false
    });

    const reg = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: 'analytics@example.com', senha: 'password123' }
    });
    token = reg.json().token;
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  it('redireciona com 302 e contabiliza cliques assincronamente no painel', async () => {
    const createRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/links',
      headers: { authorization: `Bearer ${token}` },
      payload: { url_original: 'https://www.typescriptlang.org/' }
    });

    expect(createRes.statusCode).toBe(201);
    const link = createRes.json().link;

    // 1º clique (Desktop Chrome via github.com)
    const r1 = await ctx.app.inject({
      method: 'GET',
      url: `/${link.codigo}`,
      headers: {
        'user-agent':
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        referer: 'https://github.com/igor',
        'x-forwarded-for': '8.8.8.8'
      }
    });
    expect(r1.statusCode).toBe(302);
    expect(r1.headers.location).toBe('https://www.typescriptlang.org/');
    expect(r1.headers['cache-control']).toContain('no-store');

    // 2º clique (Mobile Safari direto)
    const r2 = await ctx.app.inject({
      method: 'GET',
      url: `/${link.codigo}`,
      headers: {
        'user-agent':
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
        'x-forwarded-for': '127.0.0.1'
      }
    });
    expect(r2.statusCode).toBe(302);

    // Aguarda a fila assíncrona finalizar gravação em clicks + daily_stats
    await ctx.clickQueue.flush();

    const statsRes = await ctx.app.inject({
      method: 'GET',
      url: `/api/links/${link.id}/stats`,
      headers: { authorization: `Bearer ${token}` }
    });

    expect(statsRes.statusCode).toBe(200);
    const stats = statsRes.json();
    expect(stats.total_cliques).toBe(2);
    expect(stats.cliques_periodo).toBe(2);
    expect(stats.por_dia).toHaveLength(1);
    expect(stats.por_dia[0].cliques).toBe(2);
    expect(stats.por_pais).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ label: 'US', cliques: 1 }),
        expect.objectContaining({ label: 'Local', cliques: 1 })
      ])
    );
    expect(stats.por_dispositivo).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ label: 'Desktop', cliques: 1 }),
        expect.objectContaining({ label: 'Mobile', cliques: 1 })
      ])
    );
    expect(stats.por_origem).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ label: 'github.com', cliques: 1 }),
        expect.objectContaining({ label: 'Direto', cliques: 1 })
      ])
    );

    // Desativar link invalida o cache e retorna 410 Gone no redirect
    await ctx.app.inject({
      method: 'PATCH',
      url: `/api/links/${link.id}`,
      headers: { authorization: `Bearer ${token}` },
      payload: { ativo: false }
    });

    const disabledRes = await ctx.app.inject({
      method: 'GET',
      url: `/${link.codigo}`
    });
    expect(disabledRes.statusCode).toBe(410);

    // Código inexistente retorna 404
    const notFoundRes = await ctx.app.inject({
      method: 'GET',
      url: '/naoexiste999'
    });
    expect(notFoundRes.statusCode).toBe(404);
  });
});
