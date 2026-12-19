"use strict";

const { setCors, json, readJsonBody, getBearerToken } = require("../_lib/http");
const { gasPost, verifyAdmin, ensureServiceToken, getServiceToken } = require("../_lib/gas");
const { normalizeConfig, validateConfig, verifyConnection, classifyError } = require("../_lib/email-service");

module.exports = async function handler(req, res) {
  setCors(req, res);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return json(res, 405, { success: false, message: "Method not allowed." });
  let token = "";
  try {
    const body = await readJsonBody(req);
    token = getBearerToken(req, body);
    const auth = await verifyAdmin(token);
    if (!auth.ok) return json(res, auth.status, { success: false, message: auth.message });

    const existingRes = await gasPost("getEmailConfig", {}, ensureServiceToken());
    const existing = (existingRes && existingRes.success && (existingRes.data?.config || existingRes.data)) || {};
    const merged = normalizeConfig(body.config || body, existing);

    const errors = validateConfig(merged, { requirePassword: true });
    if (errors.length) return json(res, 400, { success: false, message: errors[0], errors, status: "Configuration Missing" });

    await verifyConnection(merged);
    const nowIso = new Date().toISOString();
    merged.meta.lastTestedAt = nowIso;
    merged.meta.lastTestStatus = "Connection Successful";
    await gasPost("saveEmailConfig", { config: merged }, token).catch(() => {});
    await gasPost("logEmailEvent", { entry: {
      id: "test_" + Date.now(),
      timestamp: nowIso,
      module: "config_test",
      recipient: "-",
      subject: "SMTP Connection Test",
      status: "Connection Successful",
      error: "",
    } }, token).catch(() => {});

    return json(res, 200, { success: true, message: "Koneksi SMTP berhasil diverifikasi.", status: "Connection Successful", testedAt: nowIso });
  } catch (err) {
    const diag = classifyError(err);
    try {
      await gasPost("logEmailEvent", { entry: {
        id: "test_" + Date.now(),
        timestamp: new Date().toISOString(),
        module: "config_test",
        recipient: "-",
        subject: "SMTP Connection Test",
        status: diag.status,
        error: diag.safe,
      } }, getServiceToken() || "").catch(() => {});
    } catch (_) {}
    return json(res, 400, { success: false, message: diag.safe, status: diag.status, code: err.code || "SMTP_TEST_FAILED" });
  }
};
