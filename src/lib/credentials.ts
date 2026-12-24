import "server-only";
import crypto from "node:crypto";

const PREFIX = "v1";

function getKey(): Buffer {
  const raw = process.env.CREDENTIALS_ENC_KEY?.trim();
  if (!raw) {
    throw new Error(
      "CREDENTIALS_ENC_KEY belum dikonfigurasi di server. Isi env dengan key 32-byte (base64 atau hex) untuk fitur tampilan kredensial."
    );
  }
  // accept base64, hex, or raw utf8 (must be 32 bytes)
  let buf: Buffer | null = null;
  if (/^[0-9a-fA-F]{64}$/.test(raw)) buf = Buffer.from(raw, "hex");
  else {
    try {
      const b = Buffer.from(raw, "base64");
      if (b.length === 32) buf = b;
    } catch { /* ignore */ }
  }
  if (!buf) {
    const b = Buffer.from(raw, "utf8");
    if (b.length === 32) buf = b;
  }
  if (!buf || buf.length !== 32) {
    throw new Error("CREDENTIALS_ENC_KEY tidak valid. Gunakan 32-byte key (base64/hex).");
  }
  return buf;
}

export function encryptPassword(plaintext: string): string {
  const key = getKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [PREFIX, iv.toString("base64"), tag.toString("base64"), ciphertext.toString("base64")].join(":");
}

export function decryptPassword(payload: string): string {
  const key = getKey();
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== PREFIX) {
    throw new Error("Format kredensial terenkripsi tidak dikenal.");
  }
  const [, ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, "base64");
  const tag = Buffer.from(tagB64, "base64");
  const data = Buffer.from(dataB64, "base64");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  const plaintext = Buffer.concat([decipher.update(data), decipher.final()]);
  return plaintext.toString("utf8");
}

export function canUseCredentialEncryption(): boolean {
  try { getKey(); return true; } catch { return false; }
}
