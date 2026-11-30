import { makeAccessCode, normalizeAccessCode } from './entradas-acceso.service';

describe('entradas acceso codes', () => {
  it('genera hash de 16 agrupado 4-4-4-4 sin ambiguos', () => {
    const code = makeAccessCode();
    expect(code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}(-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}){3}$/);
    expect(new Set([makeAccessCode(), makeAccessCode(), makeAccessCode()]).size).toBe(3);
  });

  it('normaliza guiones, espacios y prefijo ING:', () => {
    expect(normalizeAccessCode('  abcd-efgh-ijkl-mnop ')).toBe('ABCD-EFGH-IJKL-MNOP');
    expect(normalizeAccessCode('ing:abcd').startsWith('ING:')).toBe(true);
  });
});
