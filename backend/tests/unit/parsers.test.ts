import { describe, expect, it } from 'vitest';
import { hashIp, lookupCountry } from '../../src/shared/geoip/geoip';
import { extractRefererHost, parseUserAgent } from '../../src/shared/geoip/userAgent';

describe('geoip e userAgent parsers', () => {
  it('gera hash irreversível do IP com salt', () => {
    const h1 = hashIp('200.150.10.20', 'salt-1');
    const h2 = hashIp('::ffff:200.150.10.20', 'salt-1');
    const h3 = hashIp('200.150.10.20', 'salt-2');

    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
    expect(h1).not.toContain('200.150.10.20');
  });

  it('identifica IPs locais e consulta base GeoIP local', () => {
    expect(lookupCountry('127.0.0.1')).toBe('Local');
    expect(lookupCountry('192.168.0.10')).toBe('Local');
    expect(lookupCountry('8.8.8.8')).toBe('US');
  });

  it('extrai dispositivo e navegador do User-Agent', () => {
    const chromeDesktop = parseUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
    );
    expect(chromeDesktop.dispositivo).toBe('Desktop');
    expect(chromeDesktop.navegador).toBe('Chrome');

    const iphoneSafari = parseUserAgent(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
    );
    expect(iphoneSafari.dispositivo).toBe('Mobile');
    expect(iphoneSafari.navegador).toBe('Mobile Safari');

    const curl = parseUserAgent('curl/8.5.0');
    expect(curl.dispositivo).toBe('Bot/CLI');
  });

  it('extrai o domínio de origem (referer) corretamente', () => {
    expect(extractRefererHost(undefined)).toBe('Direto');
    expect(extractRefererHost('https://www.linkedin.com/feed/')).toBe('www.linkedin.com');
  });
});
