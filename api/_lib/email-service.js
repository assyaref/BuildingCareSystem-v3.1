"use strict";

const nodemailer = require("nodemailer");
const { encryptString, decryptString, isEncrypted } = require("./crypto");
const { gasPost } = require("./gas");

const DEFAULTS = {
  enabled: false,
  smtp: {
    host: "",
    port: 587,
    encryption: "STARTTLS", // STARTTLS | SSL_TLS | NONE
    authEnabled: true,
    username: "",
    passwordEnc: "",
    timeoutMs: 20000,
  },
  sender: {
    name: "Building Management - Duri",
    email: "building.management-duri@radiant-utama.com",
    replyTo: "building.management-duri@radiant-utama.com",
  },
  routing: {
    report_new: { enabled: true, to: ["building.management-duri@radiant-utama.com"], cc: ["muhammad.fakhriyadi@radiant-utama.com", "ga-duri@radiant-utama.com"] },
    report_status: { enabled: true, to: [], cc: ["building.management-duri@radiant-utama.com", "muhammad.fakhriyadi@radiant-utama.com", "ga-duri@radiant-utama.com"], useReporterAsTo: true },
    meeting_new: { enabled: true, to: ["building.management-duri@radiant-utama.com"], cc: ["muhammad.fakhriyadi@radiant-utama.com", "ga-duri@radiant-utama.com"] },
    meeting_new_user: { enabled: true, to: [], cc: [], useRequesterAsTo: true },
    meeting_approved: { enabled: true, to: [], cc: [], useRequesterAsTo: true },
    meeting_rejected: { enabled: true, to: [], cc: [], useRequesterAsTo: true },
    meeting_cancelled: { enabled: true, to: [], cc: [], useRequesterAsTo: true },
    meeting_expired: { enabled: true, to: [], cc: [], useRequesterAsTo: true },
    meeting_cancelled_admin: { enabled: true, to: ["building.management-duri@radiant-utama.com"], cc: ["muhammad.fakhriyadi@radiant-utama.com", "ga-duri@radiant-utama.com"] },
    meeting_expired_admin: { enabled: true, to: ["building.management-duri@radiant-utama.com"], cc: ["muhammad.fakhriyadi@radiant-utama.com", "ga-duri@radiant-utama.com"] },
    workorder: { enabled: true, to: [], cc: [] },
  },
  meta: { lastTestedAt: "", lastTestStatus: "", lastUpdatedAt: "", lastUpdatedBy: "" },
};

const MODULE_LABELS = {
  report_new: "Building Damage Report (New)",
  report_status: "Report Status (Open/Progress/Done)",
  meeting_new: "Meeting Room Booking (New - Admin)",
  meeting_new_user: "Meeting Room Booking (Confirmation to Requester)",
  meeting_approved: "Meeting Booking Approved",
  meeting_rejected: "Meeting Booking Rejected",
  meeting_cancelled: "Meeting Booking Cancelled (to Requester)",
  meeting_expired: "Meeting Booking Expired (to Requester)",
  meeting_cancelled_admin: "Meeting Booking Cancelled (Admin Copy)",
  meeting_expired_admin: "Meeting Booking Expired (Admin Copy)",
  workorder: "Work Order Notification",
};

function safeStr(v, max) {
  const s = String(v == null ? "" : v).trim();
  return typeof max === "number" ? s.slice(0, max) : s;
}

function parseEmailList(v) {
  if (Array.isArray(v)) return v.map((x) => safeStr(x).toLowerCase()).filter(Boolean);
  return String(v || "")
    .split(/[,;\n\r]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

function uniqEmails(list) {
  const out = [];
  const seen = new Set();
  for (const e of list || []) {
    const v = safeStr(e).toLowerCase();
    if (!v || seen.has(v)) continue;
    seen.add(v);
    out.push(v);
  }
  return out;
}

function validEmail(e) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || "").trim());
}

function normalizeConfig(input, existing) {
  const src = input || {};
  const prev = existing || {};
  const prevSmtp = prev.smtp || {};
  const enc = (src.smtp && (src.smtp.encryption || src.smtp.secureMode)) || (prev.smtp && prev.smtp.encryption) || DEFAULTS.smtp.encryption;
  const encryption = ["STARTTLS", "SSL_TLS", "NONE"].includes(String(enc).toUpperCase().replace(/[-\s]/g, "_"))
    ? String(enc).toUpperCase().replace(/[-\s]/g, "_").replace("SSLTLS", "SSL_TLS") : "STARTTLS";
  const srcPortNum = Number(src.smtp && src.smtp.port);
  const prevPortNum = Number(prevSmtp.port);
  const port = Number.isFinite(srcPortNum) && srcPortNum > 0
    ? srcPortNum
    : (Number.isFinite(prevPortNum) && prevPortNum > 0
      ? prevPortNum
      : (encryption === "SSL_TLS" ? 465 : 587));

  const routing = {};
  for (const k of Object.keys(DEFAULTS.routing)) {
    const r = (src.routing && src.routing[k]) || {};
    const pr = (prev.routing && prev.routing[k]) || DEFAULTS.routing[k] || {};
    routing[k] = {
      enabled: r.enabled !== undefined ? !!r.enabled : (pr.enabled !== undefined ? !!pr.enabled : true),
      to: uniqEmails(r.to !== undefined ? parseEmailList(r.to) : (pr.to || [])),
      cc: uniqEmails(r.cc !== undefined ? parseEmailList(r.cc) : (pr.cc || [])),
      useReporterAsTo: r.useReporterAsTo !== undefined ? !!r.useReporterAsTo : !!pr.useReporterAsTo,
      useRequesterAsTo: r.useRequesterAsTo !== undefined ? !!r.useRequesterAsTo : !!pr.useRequesterAsTo,
    };
  }

  let passwordEnc = prevSmtp.passwordEnc || "";
  const incomingPass = src.smtp && src.smtp.password;
  const clearPass = src.smtp && (src.smtp.clearPassword === true || src.smtp.password === "__CLEAR__");
  if (clearPass) {
    passwordEnc = "";
  } else if (incomingPass !== undefined && incomingPass !== null && String(incomingPass) !== "") {
    const s = String(incomingPass);
    // never accept masked placeholder from UI
    if (s !== "********" && s !== "__UNCHANGED__") {
      passwordEnc = isEncrypted(s) ? s : encryptString(s);
    }
  }

  return {
    enabled: src.enabled !== undefined ? !!src.enabled : (prev.enabled !== undefined ? !!prev.enabled : DEFAULTS.enabled),
    smtp: {
      host: safeStr(src.smtp && src.smtp.host, 255) || safeStr(prevSmtp.host, 255),
      port,
      encryption: encryption === "SSLTLS" ? "SSL_TLS" : encryption,
      authEnabled: src.smtp && src.smtp.authEnabled !== undefined ? !!src.smtp.authEnabled : (prevSmtp.authEnabled !== undefined ? !!prevSmtp.authEnabled : true),
      username: safeStr(src.smtp && src.smtp.username, 255) || safeStr(prevSmtp.username, 255),
      passwordEnc,
      timeoutMs: Math.min(60000, Math.max(5000, Number(src.smtp && src.smtp.timeoutMs) || Number(prevSmtp.timeoutMs) || 20000)),
    },
    sender: {
      name: safeStr(src.sender && src.sender.name, 120) || safeStr((prev.sender || {}).name, 120) || DEFAULTS.sender.name,
      email: safeStr((src.sender && src.sender.email) || "", 255).toLowerCase() || safeStr((prev.sender || {}).email, 255).toLowerCase() || DEFAULTS.sender.email,
      replyTo: safeStr((src.sender && src.sender.replyTo) || "", 255).toLowerCase() || safeStr((prev.sender || {}).replyTo, 255).toLowerCase() || DEFAULTS.sender.replyTo,
    },
    routing,
    meta: {
      lastTestedAt: prev.meta?.lastTestedAt || "",
      lastTestStatus: prev.meta?.lastTestStatus || "",
      lastUpdatedAt: prev.meta?.lastUpdatedAt || "",
      lastUpdatedBy: prev.meta?.lastUpdatedBy || "",
    },
  };
}

function validateConfig(cfg, { requirePassword = true } = {}) {
  const errors = [];
  if (!cfg.smtp.host) errors.push("SMTP Host wajib diisi.");
  if (!cfg.smtp.port || cfg.smtp.port < 1 || cfg.smtp.port > 65535) errors.push("SMTP Port tidak valid.");
  if (!["STARTTLS", "SSL_TLS", "NONE"].includes(cfg.smtp.encryption)) errors.push("Encryption tidak valid.");
  if (cfg.smtp.authEnabled) {
    if (!cfg.smtp.username) errors.push("SMTP Username wajib diisi saat autentikasi aktif.");
    if (requirePassword && !cfg.smtp.passwordEnc) errors.push("SMTP Password belum dikonfigurasi.");
  }
  if (!cfg.sender.email || !validEmail(cfg.sender.email)) errors.push("Sender Email tidak valid.");
  if (cfg.sender.replyTo && !validEmail(cfg.sender.replyTo)) errors.push("Reply-To Email tidak valid.");
  for (const k of Object.keys(cfg.routing || {})) {
    const r = cfg.routing[k];
    for (const e of [...(r.to || []), ...(r.cc || [])]) {
      if (!validEmail(e)) errors.push(`Email tidak valid pada routing ${k}: ${e}`);
    }
  }
  return errors;
}

function publicConfig(cfg) {
  const smtp = cfg.smtp || {};
  return {
    enabled: !!cfg.enabled,
    smtp: {
      host: smtp.host || "",
      port: smtp.port || (smtp.encryption === "SSL_TLS" ? 465 : 587),
      encryption: smtp.encryption || "STARTTLS",
      authEnabled: smtp.authEnabled !== false,
      username: smtp.username || "",
      hasPassword: !!smtp.passwordEnc,
      timeoutMs: smtp.timeoutMs || 20000,
    },
    sender: cfg.sender || DEFAULTS.sender,
    routing: cfg.routing || DEFAULTS.routing,
    meta: cfg.meta || {},
    modules: MODULE_LABELS,
  };
}

function buildTransportOptions(cfg) {
  const enc = cfg.smtp.encryption;
  const secure = enc === "SSL_TLS"; // implicit TLS (465)
  const opts = {
    host: cfg.smtp.host,
    port: cfg.smtp.port,
    secure,
    connectionTimeout: cfg.smtp.timeoutMs || 20000,
    greetingTimeout: cfg.smtp.timeoutMs || 20000,
    socketTimeout: cfg.smtp.timeoutMs || 20000,
    tls: { minVersion: "TLSv1.2", servername: cfg.smtp.host },
  };
  if (enc === "STARTTLS") {
    opts.requireTLS = true;
    opts.secure = false;
  } else if (enc === "NONE") {
    opts.secure = false;
    opts.ignoreTLS = true;
  }
  if (cfg.smtp.authEnabled) {
    opts.auth = {
      user: cfg.smtp.username,
      pass: decryptString(cfg.smtp.passwordEnc),
    };
  }
  return opts;
}

function createTransport(cfg) {
  return nodemailer.createTransport(buildTransportOptions(cfg));
}

function classifyError(err) {
  const msg = String((err && (err.response || err.message)) || err || "").toLowerCase();
  const code = String((err && err.code) || "").toUpperCase();
  if (code === "EMAIL_CONFIG_KEY_MISSING" || code === "EMAIL_CONFIG_CRYPT_FORMAT" || code === "EMAIL_CONFIG_CRYPT_CORRUPT") {
    return { status: "Configuration Missing", safe: "Konfigurasi enkripsi/kredensial server belum benar." };
  }
  if (code === "EAUTH" || /auth|535|5\.7\.8|invalid login|authentication/.test(msg)) {
    return { status: "Authentication Failed", safe: "Autentikasi SMTP gagal. Periksa username/password SMTP." };
  }
  if (/sender|from address|550.*not allowed|5\.7\.1.*not authorized|relay/.test(msg)) {
    return { status: "Sender Not Authorized", safe: "Server SMTP menolak alamat pengirim. Pastikan akun SMTP diizinkan mengirim sebagai alamat From yang dikonfigurasi." };
  }
  if (code === "ECONNECTION" || code === "ETIMEDOUT" || code === "ESOCKET" || code === "ECONNREFUSED" || /connect|timeout|greeting|tls|socket/.test(msg)) {
    return { status: "Connection Failed", safe: "Koneksi ke server SMTP gagal. Periksa host, port, encryption, dan jaringan server." };
  }
  return { status: "Email Delivery Error", safe: "Pengiriman email gagal. Lihat detail diagnostik server." };
}

async function verifyConnection(cfg) {
  const transport = createTransport(cfg);
  await transport.verify();
  return true;
}

function correlationId() {
  return "em_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
}

async function logDelivery(entry, token) {
  try {
    await gasPost("logEmailEvent", { entry }, token || process.env.GAS_SERVICE_TOKEN || "");
  } catch (_) {
    // logging failure must not break main flow
  }
}

async function sendMailWithConfig(cfg, message, meta, token) {
  const cid = correlationId();
  const baseLog = {
    id: cid,
    timestamp: new Date().toISOString(),
    module: meta.module || "unknown",
    recipient: (message.to || "").toString(),
    cc: (message.cc || "").toString(),
    subject: message.subject || "",
    status: "",
    error: "",
    provider: "zimbra-smtp",
  };
  try {
    const errs = validateConfig(cfg, { requirePassword: true });
    if (errs.length) {
      const err = new Error(errs[0]);
      err.code = "CONFIG_INVALID";
      throw err;
    }
    if (!cfg.enabled && !meta.force) {
      const err = new Error("Layanan email dinonaktifkan.");
      err.code = "EMAIL_DISABLED";
      throw err;
    }

    const transport = createTransport(cfg);
    const mail = {
      from: cfg.sender.name ? `"${cfg.sender.name.replace(/"/g, "")}" <${cfg.sender.email}>` : cfg.sender.email,
      to: message.to,
      cc: message.cc || undefined,
      bcc: message.bcc || undefined,
      replyTo: message.replyTo || cfg.sender.replyTo || cfg.sender.email,
      subject: message.subject || "(No Subject)",
      text: message.text || "",
      html: message.html || undefined,
      attachments: Array.isArray(message.attachments) ? message.attachments : undefined,
      headers: { "X-BCS-Module": meta.module || "unknown", "X-BCS-Correlation-Id": cid },
    };
    // Safety: avoid accidental mass sends
    const totalRecipients = uniqEmails([...parseEmailList(mail.to), ...parseEmailList(mail.cc), ...parseEmailList(mail.bcc)]);
    if (totalRecipients.length === 0) throw Object.assign(new Error("Penerima email kosong."), { code: "NO_RECIPIENT" });
    if (totalRecipients.length > 30 && !meta.allowBulk) throw Object.assign(new Error("Terlalu banyak penerima."), { code: "TOO_MANY_RECIPIENTS" });

    const info = await transport.sendMail(mail);
    baseLog.status = "Email Sent";
    baseLog.error = "";
    baseLog.messageId = safeStr(info && info.messageId, 200);
    baseLog.accepted = Array.isArray(info && info.accepted) ? info.accepted.join(",") : "";
    baseLog.rejected = Array.isArray(info && info.rejected) ? info.rejected.join(",") : "";
    baseLog.response = safeStr(info && info.response, 300);
    await logDelivery(baseLog, token);
    return { ok: true, correlationId: cid, accepted: info.accepted || [], rejected: info.rejected || [], response: baseLog.response };
  } catch (err) {
    const diag = classifyError(err);
    baseLog.status = diag.status;
      baseLog.error = safeStr((err && err.code === "CONFIG_INVALID" && err.message ? err.message : diag.safe) + (err && err.code ? ` (${err.code})` : ""), 500);
    await logDelivery(baseLog, token);
    return {
      ok: false,
      correlationId: cid,
      status: diag.status,
      message: err && err.code === "CONFIG_INVALID" ? err.message : diag.safe,
      code: err && err.code,
    };
  }
}

function resolveRecipients(cfg, moduleKey, context) {
  const routing = (cfg.routing && cfg.routing[moduleKey]) || { to: [], cc: [], enabled: true };
  if (routing.enabled === false) return { enabled: false, to: [], cc: [] };
  let to = uniqEmails(routing.to || []);
  let cc = uniqEmails(routing.cc || []);
  if (moduleKey === "report_status" && routing.useReporterAsTo !== false) {
    const reporter = safeStr(context && (context.reporterEmail || context.email), 255).toLowerCase();
    if (reporter && validEmail(reporter)) to = uniqEmails([reporter, ...to]);
  }
  if (["meeting_approved", "meeting_rejected", "meeting_cancelled", "meeting_expired"].includes(moduleKey) && routing.useRequesterAsTo !== false) {
    const reqEmail = safeStr(context && (context.requesterEmail || context.email), 255).toLowerCase();
    if (reqEmail && validEmail(reqEmail)) to = uniqEmails([reqEmail, ...to]);
  }
  // never send to empty; caller decides fallback
  return { enabled: true, to, cc };
}

module.exports = {
  DEFAULTS,
  MODULE_LABELS,
  normalizeConfig,
  validateConfig,
  publicConfig,
  createTransport,
  verifyConnection,
  sendMailWithConfig,
  resolveRecipients,
  parseEmailList,
  uniqEmails,
  validEmail,
  safeStr,
  classifyError,
};
