import * as crypto from 'crypto';

const SALT_MULTIPLIER = 7919;
const SALT_OFFSET = 104729;

function getSecret(): string {
  return process.env.JWT_SECRET || 'sismopaz_secret_key_2026';
}

function signPayload(payload: string): string {
  return crypto
    .createHmac('sha256', getSecret())
    .update(payload)
    .digest('hex')
    .slice(0, 6)
    .toUpperCase();
}

/**
 * Codifica un id_sismo numérico en un código público opaco (ej. "SP-1A9F2-C4E1B0")
 * para evitar exponer identificadores secuenciales internos en formularios ciudadanos.
 */
export function encodeSismoCodigo(idSismo: number): string {
  const obfuscated = (idSismo * SALT_MULTIPLIER + SALT_OFFSET).toString(36).toUpperCase();
  const sig = signPayload(`${idSismo}:${obfuscated}`);
  return `SP-${obfuscated}-${sig}`;
}

/**
 * Decodifica y verifica la firma de un código público de sismo.
 * Retorna el id_sismo numérico si es válido, o null si es inválido/manipulado.
 */
export function decodeSismoCodigo(codigo: string): number | null {
  if (!codigo || typeof codigo !== 'string') return null;
  const parts = codigo.trim().toUpperCase().split('-');
  if (parts.length !== 3 || parts[0] !== 'SP') return null;

  const [, obfuscated, sig] = parts;
  const decodedNum = parseInt(obfuscated, 36);
  if (Number.isNaN(decodedNum)) return null;

  const remainder = (decodedNum - SALT_OFFSET) % SALT_MULTIPLIER;
  if (remainder !== 0) return null;

  const idSismo = (decodedNum - SALT_OFFSET) / SALT_MULTIPLIER;
  if (!Number.isInteger(idSismo) || idSismo < 1) return null;

  const expectedSig = signPayload(`${idSismo}:${obfuscated}`);
  if (sig !== expectedSig) return null;

  return idSismo;
}
