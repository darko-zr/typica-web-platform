import { describe, it, expect } from 'vitest';
import * as totp from '../../src/utils/totp.js';
import { cifrar, descifrar } from '../../src/utils/cifrado.js';
import { calcularHash, canonico, HASH_GENESIS } from '../../src/services/AuditoriaService.js';
import { super_ } from '../../src/validators/esquemas.js';

describe('TOTP (RFC 6238)', () => {
  // Vector de prueba del RFC 6238: secreto ASCII "12345678901234567890", SHA-1.
  const secreto = totp.base32Codificar(Buffer.from('12345678901234567890'));

  it('coincide con los vectores del RFC (6 dígitos)', () => {
    expect(totp.codigoParaPaso(secreto, Math.floor(59 / 30))).toBe('287082');
    expect(totp.codigoParaPaso(secreto, Math.floor(1111111109 / 30))).toBe('081804');
    expect(totp.codigoParaPaso(secreto, Math.floor(1234567890 / 30))).toBe('005924');
  });

  it('base32 ida y vuelta', () => {
    const s = totp.generarSecreto();
    expect(s).toMatch(/^[A-Z2-7]{32}$/);
    expect(totp.base32Codificar(totp.base32Decodificar(s))).toBe(s);
  });

  it('acepta ±1 paso y rechaza códigos ya usados', () => {
    const ahora = 1_800_000_000_000;
    const paso = totp.pasoActual(ahora);
    const codigo = totp.codigoParaPaso(secreto, paso - 1);
    expect(totp.verificar(secreto, codigo, { ahora })).toMatchObject({ ok: true, paso: paso - 1 });
    expect(totp.verificar(secreto, codigo, { ahora, ultimoPaso: paso - 1 })).toEqual({ ok: false, reutilizado: true });
    expect(totp.verificar(secreto, totp.codigoParaPaso(secreto, paso - 3), { ahora }).ok).toBe(false);
    expect(totp.verificar(secreto, 'abc123', { ahora }).ok).toBe(false);
  });

  it('URL otpauth para el QR', () => {
    expect(totp.urlOtpauth({ secreto: 'ABC', cuenta: 'a@b.bo' })).toBe('otpauth://totp/Typica%20Super%20Admin%3Aa%40b.bo?secret=ABC&issuer=Typica%20Super%20Admin&algorithm=SHA1&digits=6&period=30');
  });
});

describe('Cifrado AES-256-GCM', () => {
  it('cifra y descifra; detecta alteraciones', () => {
    const c = cifrar('JBSWY3DPEHPK3PXP');
    expect(c).not.toContain('JBSWY3DPEHPK3PXP');
    expect(descifrar(c)).toBe('JBSWY3DPEHPK3PXP');
    const partes = c.split(':');
    partes[3] = Buffer.from('otro').toString('base64');
    expect(() => descifrar(partes.join(':'))).toThrow();
  });
});

describe('Auditoría encadenada', () => {
  it('el hash no depende del orden de las claves y cambia con cualquier dato', () => {
    expect(canonico({ b: 1, a: { d: 2, c: 3 } })).toBe(canonico({ a: { c: 3, d: 2 }, b: 1 }));
    const e = { seq: 1, fecha: new Date('2026-12-01T00:00:00Z'), accion: 'x', resultado: 'ok', detalles: { a: 1 }, hash_prev: HASH_GENESIS };
    const h1 = calcularHash(e);
    expect(h1).toMatch(/^[a-f0-9]{64}$/);
    expect(calcularHash({ ...e, detalles: { a: 2 } })).not.toBe(h1);
  });
});

describe('Validación del portal', () => {
  it('contraseña de super admin: 12+ caracteres con mayúsculas, minúsculas y números', () => {
    expect(super_.cambiarClave.safeParse({ actual: 'x', nueva: 'corta1A' }).success).toBe(false);
    expect(super_.cambiarClave.safeParse({ actual: 'x', nueva: 'sinnumerosNiNada' }).success).toBe(false);
    expect(super_.cambiarClave.safeParse({ actual: 'x', nueva: 'ClaveSegura2026' }).success).toBe(true);
  });
  it('no se puede asignar el rol superadmin por la API', () => {
    expect(super_.crearUsuario.safeParse({ nombre: 'A', email: 'a@b.bo', rol: 'superadmin' }).success).toBe(false);
  });
  it('2FA: código o código de recuperación, no ambos', () => {
    expect(super_.dosPasos.safeParse({ token_temporal: 'x'.repeat(20), codigo: '123456' }).success).toBe(true);
    expect(super_.dosPasos.safeParse({ token_temporal: 'x'.repeat(20), codigo: '123456', codigo_recuperacion: 'ABCDE-12345' }).success).toBe(false);
  });
});
