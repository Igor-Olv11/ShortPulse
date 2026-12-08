import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppContext, buildApp } from '../../src/app';

describe('Auth integration', () => {
  let ctx: AppContext;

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
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  it('registra, realiza login e retorna o usuário autenticado', async () => {
    const registerRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        email: 'igor@example.com',
        senha: 'password123'
      }
    });

    expect(registerRes.statusCode).toBe(201);
    const regBody = registerRes.json();
    expect(regBody.token).toBeTruthy();
    expect(regBody.user.email).toBe('igor@example.com');

    // E-mail duplicado deve retornar 409
    const dupRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        email: 'igor@example.com',
        senha: 'password123'
      }
    });
    expect(dupRes.statusCode).toBe(409);

    // Login com senha errada deve falhar
    const badLogin = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: {
        email: 'igor@example.com',
        senha: 'wrong-password'
      }
    });
    expect(badLogin.statusCode).toBe(401);

    // Login válido
    const loginRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: {
        email: 'igor@example.com',
        senha: 'password123'
      }
    });
    expect(loginRes.statusCode).toBe(200);
    const { token } = loginRes.json();

    // /me protegido
    const unauthMe = await ctx.app.inject({ method: 'GET', url: '/api/auth/me' });
    expect(unauthMe.statusCode).toBe(401);

    const meRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { authorization: `Bearer ${token}` }
    });
    expect(meRes.statusCode).toBe(200);
    expect(meRes.json().user.email).toBe('igor@example.com');
  });
});
