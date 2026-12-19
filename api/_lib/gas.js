"use strict";

const GAS_URL = String(process.env.GAS_API_URL || process.env.GAS_URL || "").trim();

function ensureGasUrl() {
  if (!GAS_URL) {
    const err = new Error("GAS_API_URL belum diset di environment server.");
    err.code = "GAS_URL_MISSING";
    throw err;
  }
  return GAS_URL;
}

const INTERNAL_SERVICE_TOKEN = String(process.env.EMAIL_INTERNAL_TOKEN || process.env.GAS_SERVICE_TOKEN || "").trim();

async function gasPost(action, data, token) {
  const url = ensureGasUrl();
  const payload = { action, data: data || {}, token: token || (data && data.token) || "" };
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 20000);
  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8", "Accept": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(t);
  }
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch (_) {
    const err = new Error("Respons GAS tidak valid.");
    err.code = "GAS_BAD_RESPONSE";
    err.detail = text.slice(0, 500);
    throw err;
  }
  return json;
}

async function gasGet(action, params) {
  const url = ensureGasUrl();
  const u = new URL(url);
  u.searchParams.set("action", action);
  const p = params || {};
  Object.keys(p).forEach((k) => {
    if (p[k] !== undefined && p[k] !== null) u.searchParams.set(k, String(p[k]));
  });
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 20000);
  let res;
  try {
    res = await fetch(u.toString(), { method: "GET", headers: { "Accept": "application/json" }, signal: controller.signal });
  } finally { clearTimeout(t); }
  const text = await res.text();
  try { return JSON.parse(text); } catch (_) {
    const err = new Error("Respons GAS tidak valid.");
    err.code = "GAS_BAD_RESPONSE";
    err.detail = text.slice(0, 500);
    throw err;
  }
}

async function verifyAdmin(token) {
  if (!token) return { ok: false, status: 401, message: "Token tidak ditemukan." };
  const r = await gasPost("verifyAdminSession", {}, token);
  if (r && r.success && r.data && r.data.user) {
    const role = String(r.data.user.role || "").toUpperCase().replace(/\s+/g, " ").trim();
    const allowed = ["ADMINISTRATOR", "SUPER ADMIN", "SUPER_ADMIN", "LEAD BRANCH SUPPORT"];
    if (!allowed.includes(role)) return { ok: false, status: 403, message: "Akses ditolak." };
    return { ok: true, user: r.data.user, role };
  }
  return { ok: false, status: 401, message: (r && r.message) || "Sesi tidak valid." };
}

function getServiceToken() { return INTERNAL_SERVICE_TOKEN; }

function ensureServiceToken() {
  if (!INTERNAL_SERVICE_TOKEN) {
    const err = new Error("EMAIL_INTERNAL_TOKEN belum diset di environment server.");
    err.code = "INTERNAL_TOKEN_MISSING";
    throw err;
  }
  return INTERNAL_SERVICE_TOKEN;
}

module.exports = { gasPost, gasGet, verifyAdmin, ensureGasUrl, getServiceToken, ensureServiceToken };
