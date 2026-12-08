import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppContext, buildApp } from '../../src/app';

describe('Links CRUD e isolamento de usuários', () => {
  let ctx: AppContext;
  let tokenUserA = '';
  let tokenUserB = '';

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

    const regA = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: 'usera@example.com', senha: 'password123' }
    });
    tokenUserA = regA.json().token;

    const regB = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: 'userb@example.com', senha: 'password123' }
    });
    tokenUserB = regB.json().token;
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  it('cria, lista, edita, desativa e exclui links do usuário autenticado', async () => {
    const createRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/links',
      headers: { authorization: `Bearer ${tokenUserA}` },
      payload: {
        url_original: 'https://nodejs.org/en',
        alias: 'node-docs'
      }
    });

    expect(createRes.statusCode).toBe(201);
    const created = createRes.json().link;
    expect(created.codigo).toBe('node-docs');
    expect(created.short_url).toBe('https://short.dev/node-docs');

    // Alias duplicado deve retornar 409
    const dupAlias = await ctx.app.inject({
      method: 'POST',
      url: '/api/links',
      headers: { authorization: `Bearer ${tokenUserA}` },
      payload: {
        url_original: 'https://example.com',
        alias: 'node-docs'
      }
    });
    expect(dupAlias.statusCode).toBe(409);

    // Usuário B não pode alterar nem excluir link do Usuário A
    const patchByB = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/links/${created.id}`,
      headers: { authorization: `Bearer ${tokenUserB}` },
      payload: { ativo: false }
    });
    expect(patchByB.statusCode).toBe(404);

    const deleteByB = await ctx.app.inject({
      method: 'DELETE',
      url: `/api/links/${created.id}`,
      headers: { authorization: `Bearer ${tokenUserB}` }
    });
    expect(deleteByB.statusCode).toBe(404);

    // Usuário A atualiza destino e desativa
    const patchByA = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/links/${created.id}`,
      headers: { authorization: `Bearer ${tokenUserA}` },
      payload: { url_original: 'https://nodejs.org/en/docs', ativo: false }
    });
    expect(patchByA.statusCode).toBe(200);
    expect(patchByA.json().link.url_original).toBe('https://nodejs.org/en/docs');
    expect(patchByA.json().link.ativo).toBe(false);

    // Listagem do Usuário A contém o link; do Usuário B está vazia
    const listA = await ctx.app.inject({
      method: 'GET',
      url: '/api/links',
      headers: { authorization: `Bearer ${tokenUserA}` }
    });
    expect(listA.json().links).toHaveLength(1);

    const listB = await ctx.app.inject({
      method: 'GET',
      url: '/api/links',
      headers: { authorization: `Bearer ${tokenUserB}` }
    });
    expect(listB.json().links).toHaveLength(0);

    // Exclusão pelo Usuário A
    const delA = await ctx.app.inject({
      method: 'DELETE',
      url: `/api/links/${created.id}`,
      headers: { authorization: `Bearer ${tokenUserA}` }
    });
    expect(delA.statusCode).toBe(200);
    expect(delA.json().deleted).toBe(true);
  });

  it('bloqueia criação de links com URL SSRF ou alias reservado', async () => {
    const ssrfRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/links',
      headers: { authorization: `Bearer ${tokenUserA}` },
      payload: { url_original: 'http://127.0.0.1:5432' }
    });
    expect(ssrfRes.statusCode).toBe(400);

    const reservedRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/links',
      headers: { authorization: `Bearer ${tokenUserA}` },
      payload: { url_original: 'https://example.com', alias: 'login' }
    });
    expect(reservedRes.statusCode).toBe(400);
  });
});
