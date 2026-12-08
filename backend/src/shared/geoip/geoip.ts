import crypto from 'crypto';
import geoip from 'geoip-lite';

export function hashIp(ip: string, salt: string): string {
  const normalized = normalizeIp(ip);
  return crypto.createHash('sha256').update(`${salt}:${normalized}`).digest('hex');
}

export function normalizeIp(rawIp: string): string {
  const first = rawIp.split(',')[0]?.trim() || '0.0.0.0';
  if (first.startsWith('::ffff:')) {
    return first.slice('::ffff:'.length);
  }
  return first;
}

export function lookupCountry(rawIp: string): string {
  const ip = normalizeIp(rawIp);
  if (
    ip === '127.0.0.1' ||
    ip === '::1' ||
    ip === '0.0.0.0' ||
    ip.startsWith('10.') ||
    ip.startsWith('192.168.') ||
    ip.startsWith('172.16.')
  ) {
    return 'Local';
  }

  const geo = geoip.lookup(ip);
  if (!geo || !geo.country) {
    return 'Desconhecido';
  }
  return geo.country;
}
