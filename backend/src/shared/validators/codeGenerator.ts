import crypto from 'crypto';
import { AppError } from '../errors/appError';

const BASE62_ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

export const RESERVED_CODES = new Set([
  'api',
  'auth',
  'login',
  'register',
  'logout',
  'links',
  'link',
  'stats',
  'analytics',
  'health',
  'docs',
  'swagger',
  'openapi',
  'dashboard',
  'admin',
  'assets',
  'static',
  'public',
  'app',
  'favicon.ico',
  'robots.txt'
]);

const ALIAS_REGEX = /^[a-zA-Z0-9_-]{3,32}$/;

export function encodeBase62(num: number): string {
  if (!Number.isInteger(num) || num < 0) {
    throw new AppError('Número inválido para codificação Base62.', 400, 'INVALID_BASE62_INPUT');
  }
  if (num === 0) return '0';

  let value = num;
  let result = '';
  while (value > 0) {
    result = BASE62_ALPHABET[value % 62] + result;
    value = Math.floor(value / 62);
  }
  return result;
}

export function generateRandomCode(length = 7): string {
  let code = '';
  for (let i = 0; i < length; i++) {
    const idx = crypto.randomInt(0, BASE62_ALPHABET.length);
    code += BASE62_ALPHABET[idx];
  }
  if (isReservedCode(code)) {
    return generateRandomCode(length);
  }
  return code;
}

export function isReservedCode(code: string): boolean {
  return RESERVED_CODES.has(code.trim().toLowerCase());
}

export function validateAlias(alias: string): string {
  const trimmed = alias.trim();
  if (!ALIAS_REGEX.test(trimmed)) {
    throw new AppError(
      'O alias deve ter entre 3 e 32 caracteres usando apenas letras, números, "-" ou "_".',
      400,
      'INVALID_ALIAS'
    );
  }
  if (isReservedCode(trimmed)) {
    throw new AppError(
      `O alias "${trimmed}" é reservado pelo sistema.`,
      400,
      'RESERVED_ALIAS'
    );
  }
  return trimmed;
}
