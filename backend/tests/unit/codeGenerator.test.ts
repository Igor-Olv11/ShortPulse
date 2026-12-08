import { describe, expect, it } from 'vitest';
import {
  encodeBase62,
  generateRandomCode,
  isReservedCode,
  validateAlias
} from '../../src/shared/validators/codeGenerator';

describe('codeGenerator', () => {
  it('codifica números inteiros em Base62 corretamente', () => {
    expect(encodeBase62(0)).toBe('0');
    expect(encodeBase62(9)).toBe('9');
    expect(encodeBase62(10)).toBe('a');
    expect(encodeBase62(61)).toBe('Z');
    expect(encodeBase62(62)).toBe('10');
    expect(encodeBase62(123456)).toBe('w7e');
  });

  it('rejeita números negativos ou não inteiros no Base62', () => {
    expect(() => encodeBase62(-1)).toThrow();
    expect(() => encodeBase62(1.5)).toThrow();
  });

  it('gera código aleatório Base62 de 7 caracteres sem nomes reservados', () => {
    for (let i = 0; i < 50; i++) {
      const code = generateRandomCode(7);
      expect(code).toMatch(/^[0-9a-zA-Z]{7}$/);
      expect(isReservedCode(code)).toBe(false);
    }
  });

  it('valida alias personalizado e bloqueia nomes reservados', () => {
    expect(validateAlias('meu-link_2026')).toBe('meu-link_2026');
    expect(() => validateAlias('ab')).toThrow();
    expect(() => validateAlias('link/invalido')).toThrow();
    expect(() => validateAlias('api')).toThrow();
    expect(() => validateAlias('LOGIN')).toThrow();
    expect(() => validateAlias('health')).toThrow();
  });
});
