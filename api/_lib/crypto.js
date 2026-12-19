"use strict";

const crypto = require("crypto");

const PREFIX = "enc:v1:";
const ALGO = "aes-256-gcm";
const IV_LEN = 12;

function getKey() {
  const raw = String(process.env.EMAIL_CONFIG_ENCRYPTION_KEY || "").trim();
  if (!raw) {
    const err = new Error("EMAIL_CONFIG_ENCRYPTION_KEY belum diset di environment server.");
    err.code = "EMAIL_CONFIG_KEY_MISSING";
    throw err;
  }
  // Accept base64 (recommended), hex, or passphrase (derived).
  let key;
  if (/^[A-Fa-f0-9]{64}$/.test(raw)) {
    key = Buffer.from(raw, "hex");
  } else {
    try {
      const b = Buffer.from(raw, "base64");
      if (b.length === 32) key = b;
    } catch (_) { /* ignore */ }
  }
  if (!key) {
    key = crypto.createHash("sha256").update(raw, "utf8").digest();
  }
  if (key.length !== 32) {
    const err = new Error("EMAIL_CONFIG_ENCRYPTION_KEY harus 32 byte (base64/hex/passphrase).");
    err.code = "EMAIL_CONFIG_KEY_INVALID";
    throw err;
  }
  return key;
}

function encryptString(plain) {
  const text = String(plain ?? "");
  if (!text) return "";
  const key = getKey();
  const iv = crypto.randomBytes(IV_LEN);
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  const enc = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return PREFIX + Buffer.concat([iv, tag, enc]).toString("base64");
}

function decryptString(payload) {
  const raw = String(payload ?? "");
  if (!raw) return "";
  if (!raw.startsWith(PREFIX)) {
    const err = new Error("Format credential terenkripsi tidak dikenali.");
    err.code = "EMAIL_CONFIG_CRYPT_FORMAT";
    throw err;
  }
  const key = getKey();
  const buf = Buffer.from(raw.slice(PREFIX.length), "base64");
  if (buf.length < IV_LEN + 16 + 1) {
    const err = new Error("Payload credential terenkripsi rusak.");
    err.code = "EMAIL_CONFIG_CRYPT_CORRUPT";
    throw err;
  }
  const iv = buf.subarray(0, IV_LEN);
  const tag = buf.subarray(IV_LEN, IV_LEN + 16);
  const data = buf.subarray(IV_LEN + 16);
  const decipher = crypto.createDecipheriv(ALGO, key, iv);
  decipher.setAuthTag(tag);
  const dec = Buffer.concat([decipher.update(data), decipher.final()]);
  return dec.toString("utf8");
}

function isEncrypted(payload) {
  return String(payload || "").startsWith(PREFIX);
}

function maskSecret(secret) {
  const s = String(secret || "");
  if (!s) return "";
  if (s.length <= 4) return "****";
  return "*".repeat(Math.min(8, s.length - 2)) + s.slice(-2);
}

module.exports = { encryptString, decryptString, isEncrypted, maskSecret };
