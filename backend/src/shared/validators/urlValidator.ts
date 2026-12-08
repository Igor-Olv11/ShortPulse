import net from 'net';
import { AppError } from '../errors/appError';

const MAX_URL_LENGTH = 2048;

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal'
]);

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return false;
  }

  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a >= 224) return true; // multicast & reserved

  return false;
}

function isPrivateIpv6(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().replace(/^\[|\]$/g, '');

  if (ip === '::' || ip === '::1') return true;
  if (ip.startsWith('fe80:') || ip.startsWith('fc') || ip.startsWith('fd')) return true;

  // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1)
  if (ip.startsWith('::ffff:')) {
    const tail = ip.slice('::ffff:'.length);
    if (net.isIPv4(tail)) {
      return isPrivateIpv4(tail);
    }
    const hexGroups = tail.split(':');
    if (hexGroups.length === 2) {
      const high = parseInt(hexGroups[0], 16);
      const low = parseInt(hexGroups[1], 16);
      if (!Number.isNaN(high) && !Number.isNaN(low)) {
        const ipv4 = `${(high >> 8) & 0xff}.${high & 0xff}.${(low >> 8) & 0xff}.${low & 0xff}`;
        return isPrivateIpv4(ipv4);
      }
    }
  }

  return false;
}

export function isBlockedHost(hostname: string): boolean {
  const cleanHost = hostname.toLowerCase().replace(/^\[|\]$/g, '');

  if (BLOCKED_HOSTNAMES.has(cleanHost)) {
    return true;
  }

  if (
    cleanHost.endsWith('.localhost') ||
    cleanHost.endsWith('.local') ||
    cleanHost.endsWith('.internal')
  ) {
    return true;
  }

  const ipVersion = net.isIP(cleanHost);
  if (ipVersion === 4) {
    return isPrivateIpv4(cleanHost);
  }
  if (ipVersion === 6) {
    return isPrivateIpv6(cleanHost);
  }

  return false;
}

export function validateTargetUrl(rawUrl: string, appBaseUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new AppError('A URL de destino é obrigatória.', 400, 'EMPTY_URL');
  }

  if (trimmed.length > MAX_URL_LENGTH) {
    throw new AppError(
      `A URL não pode ultrapassar ${MAX_URL_LENGTH} caracteres.`,
      400,
      'URL_TOO_LONG'
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new AppError('URL inválida. Informe uma URL completa com http:// ou https://.', 400, 'INVALID_URL');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new AppError('Apenas URLs http e https são permitidas.', 400, 'INVALID_PROTOCOL');
  }

  if (isBlockedHost(parsed.hostname)) {
    throw new AppError(
      'Não é permitido encurtar URLs apontando para localhost ou endereços privados.',
      400,
      'BLOCKED_HOST'
    );
  }

  try {
    const appUrl = new URL(appBaseUrl);
    if (parsed.host.toLowerCase() === appUrl.host.toLowerCase()) {
      throw new AppError(
        'Não é permitido redirecionar para o próprio domínio do encurtador.',
        400,
        'SELF_REDIRECT_LOOP'
      );
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
  }

  return parsed.toString();
}
