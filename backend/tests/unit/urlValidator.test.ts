import { describe, expect, it } from 'vitest';
import { validateTargetUrl } from '../../src/shared/validators/urlValidator';

const APP_BASE_URL = 'https://short.dev';

describe('urlValidator', () => {
  it('aceita URLs válidas http e https', () => {
    expect(validateTargetUrl('https://github.com/trending?since=weekly', APP_BASE_URL)).toBe(
      'https://github.com/trending?since=weekly'
    );
    expect(validateTargetUrl('http://example.com/artigo', APP_BASE_URL)).toBe(
      'http://example.com/artigo'
    );
  });

  it('rejeita protocolos inseguros ou inválidos', () => {
    expect(() => validateTargetUrl('javascript:alert(1)', APP_BASE_URL)).toThrow();
    expect(() => validateTargetUrl('ftp://example.com/file', APP_BASE_URL)).toThrow();
    expect(() => validateTargetUrl('file:///etc/passwd', APP_BASE_URL)).toThrow();
    expect(() => validateTargetUrl('nao-e-uma-url', APP_BASE_URL)).toThrow();
  });

  it('rejeita URLs acima do limite de tamanho', () => {
    const longUrl = `https://example.com/${'a'.repeat(2050)}`;
    expect(() => validateTargetUrl(longUrl, APP_BASE_URL)).toThrow();
  });

  it('bloqueia localhost e IPs privados (proteção anti-SSRF)', () => {
    const blocked = [
      'http://localhost:8080/admin',
      'http://127.0.0.1:3000',
      'http://0.0.0.0:8000',
      'http://[::1]:8080',
      'http://[::ffff:127.0.0.1]/secret',
      'http://10.0.0.5/internal',
      'http://192.168.1.1/router',
      'http://172.16.10.2/db',
      'http://169.254.169.254/latest/meta-data/',
      'http://service.internal/health',
      'http://printer.local'
    ];

    for (const url of blocked) {
      expect(() => validateTargetUrl(url, APP_BASE_URL)).toThrow();
    }
  });

  it('impede loop de redirecionamento para o próprio domínio', () => {
    expect(() => validateTargetUrl('https://short.dev/abc123', APP_BASE_URL)).toThrow();
    expect(() =>
      validateTargetUrl('https://SHORT.DEV/outro', 'https://short.dev')
    ).toThrow();
  });
});
