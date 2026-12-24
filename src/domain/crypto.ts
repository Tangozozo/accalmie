import { z } from 'zod';
import { ExportBundleSchema, type ExportBundle } from './types';

const PBKDF2_ITERATIONS = 210_000;

export const EncryptedBackupSchema = z.object({
  app: z.literal('accalmie'),
  encrypted: z.literal(true),
  kdf: z.literal('PBKDF2-SHA256'),
  iterations: z.number().int().min(100_000),
  cipher: z.literal('AES-GCM-256'),
  salt: z.string().min(1),
  iv: z.string().min(1),
  ciphertext: z.string().min(1),
  exportedAt: z.string().datetime(),
});
export type EncryptedBackup = z.infer<typeof EncryptedBackupSchema>;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(
  passphrase: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
  usage: KeyUsage[],
): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    usage,
  );
}

export async function encryptExportBundle(
  bundle: ExportBundle,
  passphrase: string,
): Promise<EncryptedBackup> {
  if (passphrase.trim().length < 6) {
    throw new Error('Choisissez un mot de passe d’au moins 6 caractères.');
  }

  const validBundle = ExportBundleSchema.parse(bundle);
  const salt = new Uint8Array(new ArrayBuffer(16));
  const iv = new Uint8Array(new ArrayBuffer(12));
  crypto.getRandomValues(salt);
  crypto.getRandomValues(iv);

  const key = await deriveAesKey(passphrase, salt, PBKDF2_ITERATIONS, ['encrypt']);
  const plaintext = new TextEncoder().encode(JSON.stringify(validBundle));
  const cipherBuffer = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);

  return EncryptedBackupSchema.parse({
    app: 'accalmie',
    encrypted: true,
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    cipher: 'AES-GCM-256',
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
    exportedAt: validBundle.exportedAt,
  });
}

export async function decryptExportBundle(
  encrypted: EncryptedBackup,
  passphrase: string,
): Promise<ExportBundle> {
  const parsed = EncryptedBackupSchema.parse(encrypted);
  const salt = base64ToBytes(parsed.salt);
  const iv = base64ToBytes(parsed.iv);
  const ciphertext = base64ToBytes(parsed.ciphertext);

  const key = await deriveAesKey(passphrase, salt, parsed.iterations, ['decrypt']);
  try {
    const plainBuffer = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
    const jsonText = new TextDecoder().decode(plainBuffer);
    const raw: unknown = JSON.parse(jsonText);
    return ExportBundleSchema.parse(raw);
  } catch {
    throw new Error('Mot de passe incorrect ou fichier chiffré endommagé.');
  }
}

export function isEncryptedBackupPayload(raw: unknown): raw is EncryptedBackup {
  return EncryptedBackupSchema.safeParse(raw).success;
}
