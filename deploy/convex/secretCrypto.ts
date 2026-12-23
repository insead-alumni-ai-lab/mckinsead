/**
 * Application-level encryption for stored API keys (sprint 6).
 *
 * AES-256-GCM via WebCrypto, key from BYOK_ENCRYPTION_KEY env var
 * (32 random bytes, base64: `openssl rand -base64 32`). Stored format:
 * `enc:v1:<base64 iv>.<base64 ciphertext+tag>`. Values without the
 * prefix are legacy plaintext: they still decrypt (returned as-is) so
 * existing users keep working, and callers migrate them on read/save.
 * Encryption fails closed: no/invalid env key => throw, never store
 * plaintext silently. Keys are never logged.
 */

declare const process: { env: Record<string, string | undefined> };

export const ENCRYPTED_PREFIX = "enc:v1:";

export function isEncryptedSecret(stored: string): boolean {
  return stored.startsWith(ENCRYPTED_PREFIX);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function importKey(keyB64: string): Promise<CryptoKey> {
  let raw: Uint8Array;
  try {
    raw = base64ToBytes(keyB64.trim());
  } catch {
    throw new Error(
      "BYOK_ENCRYPTION_KEY is not valid base64. Generate one with: openssl rand -base64 32",
    );
  }
  if (raw.length !== 32) {
    throw new Error(
      "BYOK_ENCRYPTION_KEY must decode to 32 bytes. Generate one with: openssl rand -base64 32",
    );
  }
  return crypto.subtle.importKey("raw", raw as BufferSource, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}

export function encryptionKeyFromEnv(
  env: Record<string, string | undefined> = process.env,
): string | undefined {
  const key = env.BYOK_ENCRYPTION_KEY;
  return key?.trim() ? key : undefined;
}

export async function encryptSecret(
  plaintext: string,
  keyB64: string | undefined = encryptionKeyFromEnv(),
): Promise<string> {
  if (!keyB64) {
    throw new Error(
      "BYOK_ENCRYPTION_KEY is not set in the Convex environment, so API keys cannot be stored securely. Set it (openssl rand -base64 32) and try again.",
    );
  }
  const key = await importKey(keyB64);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as BufferSource },
    key,
    new TextEncoder().encode(plaintext),
  );
  return `${ENCRYPTED_PREFIX}${bytesToBase64(iv)}.${bytesToBase64(new Uint8Array(ciphertext))}`;
}

/**
 * Decrypt a stored secret. Legacy plaintext (no prefix) is returned
 * unchanged for backward compatibility. Encrypted values require the
 * env key; a missing/wrong key throws a clear error.
 */
export async function decryptSecret(
  stored: string,
  keyB64: string | undefined = encryptionKeyFromEnv(),
): Promise<string> {
  if (!isEncryptedSecret(stored)) return stored;
  if (!keyB64) {
    throw new Error(
      "A stored API key is encrypted but BYOK_ENCRYPTION_KEY is not set in the Convex environment. Set it to the key used when the API key was saved.",
    );
  }
  const payload = stored.slice(ENCRYPTED_PREFIX.length);
  const [ivB64, ciphertextB64] = payload.split(".");
  if (!ivB64 || !ciphertextB64) {
    throw new Error(
      "Stored API key is corrupted; please re-save it in Settings.",
    );
  }
  const key = await importKey(keyB64);
  try {
    const plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: base64ToBytes(ivB64) as BufferSource },
      key,
      base64ToBytes(ciphertextB64) as BufferSource,
    );
    return new TextDecoder().decode(plaintext);
  } catch {
    throw new Error(
      "Could not decrypt a stored API key (wrong BYOK_ENCRYPTION_KEY?). Re-save the key in Settings.",
    );
  }
}
