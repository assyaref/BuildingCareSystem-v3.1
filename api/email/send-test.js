"use strict";

const { setCors, json, readJsonBody, getBearerToken } = require("../_lib/http");
const { gasPost, verifyAdmin, ensureServiceToken } = require("../_lib/gas");
const { normalizeConfig, validateConfig, sendMailWithConfig, validEmail, safeStr } = require("../_lib/email-service");

module.exports = async function handler(req, res) {
  setCors(req, res);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return json(res, 405, { success: false, message: "Method not allowed." });
  try {
    const body = await readJsonBody(req);
    const token = getBearerToken(req, body);
    const auth = await verifyAdmin(token);
    if (!auth.ok) return json(res, auth.status, { success: false, message: auth.message });

    const existingRes = await gasPost("getEmailConfig", {}, ensureServiceToken());
    const existing = (existingRes && existingRes.success && (existingRes.data?.config || existingRes.data)) || {};
    const merged = normalizeConfig(body.config || {}, existing); // allow using currently-saved config

    const to = safeStr(body.to || body.recipient, 255).toLowerCase();
    if (!to || !validEmail(to)) return json(res, 400, { success: false, message: "Alamat email tujuan test tidak valid." });

    const errors = validateConfig(merged, { requirePassword: true });
    if (errors.length) return json(res, 400, { success: false, message: errors[0], errors, status: "Configuration Missing" });

    const now = new Date();
    const wib = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "full", timeStyle: "long" }).format(now);
    const subject = `[BCS TEST] Uji Koneksi Email - ${wib}`;
    const html = `
      <div style="font-family:Arial,sans-serif;background:#f4f7fb;padding:24px">
        <div style="max-width:620px;margin:auto;background:#fff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden">
          <div style="background:#0f4c9c;color:#fff;padding:20px 24px">
            <div style="font-size:12px;opacity:.85;letter-spacing:1px">BUILDING CARE SYSTEM</div>
            <h2 style="margin:6px 0 0;font-size:20px">Test Email Berhasil</h2>
          </div>
          <div style="padding:24px;color:#334155;font-size:14px;line-height:1.7">
            <p>Ini adalah email percobaan dari modul <b>Email Configuration</b> BCS Enterprise.</p>
            <table style="width:100%;border-collapse:collapse;font-size:13px">
              <tr><td style="padding:6px 0;color:#64748b;width:160px">Waktu (WIB)</td><td><b>${wib}</b></td></tr>
              <tr><td style="padding:6px 0;color:#64748b">Pengirim</td><td>${escapeHtml(merged.sender.name)} &lt;${escapeHtml(merged.sender.email)}&gt;</td></tr>
              <tr><td style="padding:6px 0;color:#64748b">SMTP Host</td><td>${escapeHtml(merged.smtp.host)}:${escapeHtml(String(merged.smtp.port))} (${escapeHtml(merged.smtp.encryption)})</td></tr>
              <tr><td style="padding:6px 0;color:#64748b">Diminta oleh</td><td>${escapeHtml(String(auth.user.email || auth.user.nama || "ADMIN"))}</td></tr>
            </table>
            <p style="margin-top:18px;color:#64748b">Jika Anda menerima email ini, koneksi SMTP dan identitas pengirim sudah berfungsi.</p>
          </div>
          <div style="padding:14px 24px;background:#f8fafc;color:#94a3b8;font-size:12px">Email otomatis BCS Enterprise. Mohon tidak membalas.</div>
        </div>
      </div>`;
    const text = `BCS Test Email\nWaktu (WIB): ${wib}\nPengirim: ${merged.sender.name} <${merged.sender.email}>\nSMTP: ${merged.smtp.host}:${merged.smtp.port} (${merged.smtp.encryption})`;

    const result = await sendMailWithConfig(merged, { to, subject, html, text }, { module: "test_email", force: true }, token);
    if (!result.ok) return json(res, 400, { success: false, message: result.message, status: result.status, code: result.code, correlationId: result.correlationId });

    merged.meta.lastTestedAt = new Date().toISOString();
    merged.meta.lastTestStatus = "Email Sent";
    await gasPost("saveEmailConfig", { config: merged }, token).catch(() => {});

    return json(res, 200, { success: true, message: `Email test berhasil dikirim ke ${to}.`, status: "Email Sent", correlationId: result.correlationId });
  } catch (err) {
    return json(res, 400, { success: false, message: err.message || "Gagal mengirim test email.", code: err.code || "TEST_SEND_FAILED" });
  }
};

function escapeHtml(s) {
  return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
