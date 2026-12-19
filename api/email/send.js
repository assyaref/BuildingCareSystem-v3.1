"use strict";

const { setCors, json, readJsonBody, getBearerToken } = require("../_lib/http");
const { gasPost, getServiceToken } = require("../_lib/gas");
const { normalizeConfig, sendMailWithConfig, resolveRecipients, validEmail, safeStr, uniqEmails, parseEmailList } = require("../_lib/email-service");

const INTERNAL_TOKEN = String(process.env.EMAIL_INTERNAL_TOKEN || "").trim();

module.exports = async function handler(req, res) {
  setCors(req, res);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return json(res, 405, { success: false, message: "Method not allowed." });
  try {
    const body = await readJsonBody(req);
    const token = getBearerToken(req, body);
    const internal = INTERNAL_TOKEN && token && token === INTERNAL_TOKEN;

    // Auth: either internal service token OR a valid admin/user session verified by GAS action gate
    // For app notifications from GAS, use internal token. For manual/admin calls, verify admin.
    if (!internal) {
      // allow only admin for direct calls
      const { verifyAdmin } = require("../_lib/gas");
      const auth = await verifyAdmin(token);
      if (!auth.ok) return json(res, auth.status, { success: false, message: auth.message });
    }

    const existingRes = await gasPost("getEmailConfig", {}, token || getServiceToken() || "");
    const existing = (existingRes && existingRes.success && (existingRes.data?.config || existingRes.data)) || null;
    if (!existing) return json(res, 400, { success: false, message: "Konfigurasi email belum tersedia.", status: "Configuration Missing" });
    // Existing GAS config is the source of truth. Passing it as `src` but empty
    // `existing` caused passwordEnc to be discarded during normalization.
    const cfg = normalizeConfig({}, existing);

    const moduleKey = safeStr(body.module || body.moduleKey || "generic", 60);
    const context = body.context || {};
    let to = uniqEmails(parseEmailList(body.to));
    let cc = uniqEmails(parseEmailList(body.cc));

    if (moduleKey && cfg.routing && cfg.routing[moduleKey]) {
      const resolved = resolveRecipients(cfg, moduleKey, context);
      if (!resolved.enabled) {
        return json(res, 200, { success: true, skipped: true, message: "Modul email nonaktif.", status: "Skipped" });
      }
      // Central config is source of truth when routing has recipients configured.
      // Fallback to explicit recipients passed by caller for backward compatibility.
      if (resolved.to.length > 0) to = resolved.to;
      else if (to.length === 0) to = resolved.to;
      if (resolved.cc.length > 0 || body.cc === undefined || body.cc === null || body.cc === "") {
        // prefer configured CC; if config CC empty but caller provided CC and no config override was intended, keep caller only when config has no cc set
        if (resolved.cc.length > 0) cc = resolved.cc;
        else if (body.cc === undefined || body.cc === null || body.cc === "") cc = resolved.cc;
      }
    }

    // sanitize
    to = uniqEmails(to.filter(validEmail));
    cc = uniqEmails(cc.filter(validEmail));
    if (to.length === 0) return json(res, 400, { success: false, message: "Penerima email tidak valid/kosong.", status: "Configuration Missing" });

    const subject = safeStr(body.subject, 300) || "(No Subject)";
    const html = body.html !== undefined ? String(body.html || "") :
      (body.htmlBody !== undefined ? String(body.htmlBody || "") : undefined);
    const text = body.text !== undefined ? String(body.text || "") :
      (body.textBody !== undefined ? String(body.textBody || "") : (html ? htmlToTextLite(html) : ""));
    const attachments = normalizeAttachments(body.attachments);
    const inlineAttachments = normalizeInlineAttachments(body.inlineImages);

    const result = await sendMailWithConfig(cfg, {
      to: to.join(","),
      cc: cc.join(","),
      subject,
      html,
      text,
      attachments: [...attachments, ...inlineAttachments],
      replyTo: body.replyTo || undefined
    }, { module: moduleKey, force: !!body.force }, token || getServiceToken() || "");
    if (!result.ok) return json(res, 400, { success: false, message: result.message, status: result.status, code: result.code, correlationId: result.correlationId });
    return json(res, 200, { success: true, message: "Email dikirim.", status: "Email Sent", correlationId: result.correlationId, accepted: result.accepted });
  } catch (err) {
    return json(res, 400, { success: false, message: err.message || "Gagal mengirim email.", code: err.code || "SEND_FAILED" });
  }
};

function decodeAttachmentData_(item) {
  if (!item) return null;
  if (item.content) {
    if (item.encoding === "base64") return Buffer.from(String(item.content), "base64");
    if (Buffer.isBuffer(item.content) || Array.isArray(item.content)) return Buffer.from(item.content);
  }
  if (Array.isArray(item.bytes)) return Buffer.from(item.bytes);
  if (typeof item.bytes === "string") return Buffer.from(item.bytes, "base64");
  return null;
}

function normalizeAttachments(items) {
  if (!Array.isArray(items)) return [];
  return items.map((item, index) => {
    const content = decodeAttachmentData_(item);
    if (!content) return null;
    return {
      filename: item.filename || item.name || `attachment-${index + 1}`,
      content,
      contentType: item.contentType || undefined
    };
  }).filter(Boolean);
}

function normalizeInlineAttachments(inlineImages) {
  if (!inlineImages || typeof inlineImages !== "object") return [];
  return Object.keys(inlineImages).map((cid) => {
    const item = inlineImages[cid];
    const content = decodeAttachmentData_(item);
    if (!content) return null;
    return {
      filename: item.name || `${cid}.bin`,
      content,
      contentType: item.contentType || undefined,
      cid
    };
  }).filter(Boolean);
}

function htmlToTextLite(html) {
  return String(html || "").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
