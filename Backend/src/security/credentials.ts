import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import type { Config } from "../config.js";
import { ServiceUnavailableError } from "../errors.js";

const KEY_ID = "aes-256-gcm:v1";

export interface EncryptedSecret {
  key_id: string;
  iv: Buffer;
  tag: Buffer;
  ciphertext: Buffer;
}

export interface StoredCredential {
  key_id: string;
  iv: Buffer | Uint8Array;
  tag: Buffer | Uint8Array;
  ciphertext: Buffer | Uint8Array;
}

function encryptionKey(config: Config) {
  if (config.ENCRYPTION_KEY_B64) {
    const key = Buffer.from(config.ENCRYPTION_KEY_B64, "base64");
    if (key.length !== 32) {
      throw new ServiceUnavailableError(
        "ENCRYPTION_KEY_B64 debe ser una clave base64 de 32 bytes",
        "encryption_not_configured",
      );
    }
    return key;
  }
  if (config.NODE_ENV === "production") {
    throw new ServiceUnavailableError(
      "ENCRYPTION_KEY_B64 no está configurada",
      "encryption_not_configured",
    );
  }
  return createHash("sha256").update(`lever-dev-encryption:${config.SESSION_SECRET}`).digest();
}

export function encryptSecret(config: Config, plaintext: string): EncryptedSecret {
  const key = encryptionKey(config);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(KEY_ID, "utf8"));
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return { key_id: KEY_ID, iv, tag, ciphertext };
}

export function decryptSecret(config: Config, record: StoredCredential): string {
  const key = encryptionKey(config);
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(record.iv));
  decipher.setAAD(Buffer.from(record.key_id || KEY_ID, "utf8"));
  decipher.setAuthTag(Buffer.from(record.tag));
  return Buffer.concat([decipher.update(Buffer.from(record.ciphertext)), decipher.final()]).toString(
    "utf8",
  );
}
