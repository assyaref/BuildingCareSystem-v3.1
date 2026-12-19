"use strict";

const { setCors, json, readJsonBody, getBearerToken } = require("../_lib/http");
const { gasPost, verifyAdmin, ensureServiceToken } = require("../_lib/gas");
const { normalizeConfig, validateConfig, publicConfig } = require("../_lib/email-service");

module.exports = async function handler(req, res) {
  setCors(req, res);
  if (req.method === "OPTIONS") return res.status(204).end();
  try {
    const token = getBearerToken(req, {});
    const auth = await verifyAdmin(token);
    if (!auth.ok) return json(res, auth.status, { success: false, message: auth.message });

    if (req.method === "GET") {
      const r = await gasPost("getEmailConfig", {}, ensureServiceToken());
      if (!r || !r.success) return json(res, 400, { success: false, message: (r && r.message) || "Gagal mengambil konfigurasi." });
      const cfg = normalizeConfig({}, r.data && r.data.config ? r.data.config : r.data || {});
      return json(res, 200, { success: true, data: publicConfig(cfg) });
    }

    if (req.method === "POST") {
      const body = await readJsonBody(req);
      // load existing (contains encrypted passwordEnc) using internal service token (server-side only)
      const existingRes = await gasPost("getEmailConfig", {}, ensureServiceToken());
      const existing = (existingRes && existingRes.success && (existingRes.data?.config || existingRes.data)) || {};
      const merged = normalizeConfig(body.config || body, existing);
      merged.meta.lastUpdatedAt = new Date().toISOString();
      merged.meta.lastUpdatedBy = String(auth.user.email || auth.user.nama || "ADMIN");

      const hardErrors = validateConfig(merged, { requirePassword: merged.smtp.authEnabled });
      if (hardErrors.length) {
        return json(res, 400, { success: false, message: hardErrors[0], errors: hardErrors });
      }

      const saveRes = await gasPost("saveEmailConfig", { config: merged }, token);
      if (!saveRes || !saveRes.success) {
        return json(res, 400, { success: false, message: (saveRes && saveRes.message) || "Gagal menyimpan konfigurasi." });
      }
      await gasPost("saveActivityLog", { action: "UPDATE_EMAIL_CONFIG", module: "Email Configuration", description: `Konfigurasi email diperbarui oleh ${merged.meta.lastUpdatedBy}` }, token).catch(() => {});
      return json(res, 200, { success: true, message: "Konfigurasi email berhasil disimpan.", data: publicConfig(merged) });
    }

    return json(res, 405, { success: false, message: "Method not allowed." });
  } catch (err) {
    const status = err.code === "GAS_URL_MISSING" || err.code === "EMAIL_CONFIG_KEY_MISSING" ? 500 : 400;
    return json(res, status, { success: false, message: err.message || "Terjadi kesalahan server.", code: err.code || "SERVER_ERROR" });
  }
};
