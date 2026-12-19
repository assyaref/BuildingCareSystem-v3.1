// =====================================================
// EmailConfig.gs - Email Configuration Storage & Logs
// Building Care System Enterprise
// - Stores ONLY encrypted config blob (password encrypted by Vercel/AES-GCM)
// - No encryption key stored here
// - Admin-only access enforced via checkAdminAccess_ / checkAuth
// =====================================================

"use strict";

var EMAIL_CONFIG_PROP_KEY_ = "BCS_EMAIL_CONFIG_V1";
var EMAIL_LOG_SHEET_ = "EMAIL_LOGS";
var EMAIL_LOG_HEADERS_ = ["Timestamp", "Module", "Recipient", "CC", "Subject", "Status", "Error", "CorrelationId", "MessageId", "Provider"];

function _emailNowIso_() {
  return new Date().toISOString();
}

function _emailNowWib_() {
  return Utilities.formatDate(new Date(), (typeof CONFIG !== "undefined" && CONFIG.TIMEZONE) || "Asia/Jakarta", "yyyy-MM-dd HH:mm:ss");
}

function _getScriptProp_() {
  return PropertiesService.getScriptProperties();
}

function getEmailConfigStore_() {
  try {
    var raw = _getScriptProp_().getProperty(EMAIL_CONFIG_PROP_KEY_);
    if (!raw) return { success: true, data: { config: null } };
    var parsed = JSON.parse(raw);
    return { success: true, data: { config: parsed } };
  } catch (e) {
    return { success: false, message: "Gagal membaca konfigurasi email: " + e.toString() };
  }
}

function saveEmailConfigStore_(config) {
  try {
    if (!config || typeof config !== "object") return { success: false, message: "Config tidak valid." };
    // Safety: never store plaintext password field; only passwordEnc allowed
    var toStore = JSON.parse(JSON.stringify(config));
    if (toStore.smtp) {
      delete toStore.smtp.password; // ensure plaintext never persisted
    }
    toStore._storedAt = _emailNowIso_();
    _getScriptProp_().setProperty(EMAIL_CONFIG_PROP_KEY_, JSON.stringify(toStore));
    return { success: true, data: { saved: true } };
  } catch (e) {
    return { success: false, message: "Gagal menyimpan konfigurasi email: " + e.toString() };
  }
}

function ensureEmailLogSheet_() {
  var ss = SpreadsheetApp.openById(CONFIG.DATABASE.SS_ID);
  var sh = ss.getSheetByName(EMAIL_LOG_SHEET_);
  if (!sh) {
    sh = ss.insertSheet(EMAIL_LOG_SHEET_);
    sh.getRange(1, 1, 1, EMAIL_LOG_HEADERS_.length).setValues([EMAIL_LOG_HEADERS_]);
    sh.setFrozenRows(1);
  } else {
    // ensure headers
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, EMAIL_LOG_HEADERS_.length).setValues([EMAIL_LOG_HEADERS_]);
      sh.setFrozenRows(1);
    }
  }
  return sh;
}

function logEmailEventStore_(entry) {
  try {
    var sh = ensureEmailLogSheet_();
    var e = entry || {};
    var ts = e.timestamp ? e.timestamp : _emailNowIso_();
    // store WIB display too in Timestamp column as ISO? We'll store ISO + WIB readable
    var wib = "";
    try { wib = Utilities.formatDate(new Date(ts), (CONFIG && CONFIG.TIMEZONE) || "Asia/Jakarta", "yyyy-MM-dd HH:mm:ss"); } catch (_) { wib = _emailNowWib_(); }
    var row = [
      wib,
      safeString(e.module || ""),
      safeString(e.recipient || e.to || ""),
      safeString(e.cc || ""),
      safeString(e.subject || ""),
      safeString(e.status || ""),
      safeString(e.error || ""),
      safeString(e.correlationId || e.id || ""),
      safeString(e.messageId || ""),
      safeString(e.provider || "zimbra-smtp")
    ];
    sh.appendRow(row);
    return { success: true };
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function getEmailLogsStore_(params) {
  try {
    var sh = ensureEmailLogSheet_();
    var values = sh.getDataRange().getValues();
    if (values.length <= 1) return { success: true, data: { logs: [], total: 0, page: 1, limit: 20 } };
    var headers = values[0].map(function(h){ return String(h || "").trim(); });
    var rows = [];
    for (var i = 1; i < values.length; i++) {
      var obj = {};
      for (var c = 0; c < headers.length; c++) obj[headers[c]] = values[i][c];
      // normalize
      rows.push({
        timestamp: obj["Timestamp"] || "",
        module: obj["Module"] || "",
        recipient: obj["Recipient"] || "",
        cc: obj["CC"] || "",
        subject: obj["Subject"] || "",
        status: obj["Status"] || "",
        error: obj["Error"] || "",
        correlationId: obj["CorrelationId"] || "",
        messageId: obj["MessageId"] || "",
        provider: obj["Provider"] || ""
      });
    }
    // newest first
    rows.reverse();

    var q = safeString(params.q).toLowerCase();
    var module = safeString(params.module).toLowerCase();
    var status = safeString(params.status).toLowerCase();
    var since = safeString(params.since);
    if (since) {
      var sinceWib = since;
      // Jika since dalam format ISO, konversi ke WIB agar cocok dengan format kolom Timestamp (yyyy-MM-dd HH:mm:ss)
      if (/^\d{4}-\d{2}-\d{2}T/.test(since)) {
        try { sinceWib = Utilities.formatDate(new Date(since), (typeof CONFIG !== "undefined" && CONFIG.TIMEZONE) || "Asia/Jakarta", "yyyy-MM-dd HH:mm:ss"); } catch (_) { sinceWib = since; }
      }
      if (sinceWib) rows = rows.filter(function(r){ return String(r.timestamp || "") > sinceWib; });
    }
    if (q) {
      rows = rows.filter(function(r){
        var hay = [r.module,r.recipient,r.cc,r.subject,r.status,r.error,r.correlationId].join(" ").toLowerCase();
        return hay.indexOf(q) !== -1;
      });
    }
    if (module) rows = rows.filter(function(r){ return String(r.module).toLowerCase() === module; });
    if (status) rows = rows.filter(function(r){ return String(r.status).toLowerCase() === status; });

    var total = rows.length;
    var page = Math.max(1, Number(params.page) || 1);
    var limit = Math.min(100, Math.max(1, Number(params.limit) || 20));
    var start = (page - 1) * limit;
    var paged = rows.slice(start, start + limit);
    return { success: true, data: { logs: paged, total: total, page: page, limit: limit } };
  } catch (e) {
    return { success: false, message: "Gagal mengambil log email: " + e.toString() };
  }
}

// ========== API-facing wrappers (admin protected) ==========

function verifyAdminSession(data) {
  var auth = checkAdminAccess_(data || {});
  if (!auth || !auth.success) return auth || failed("Unauthorized");
  // return minimal user, never secrets
  return success({ user: { email: auth.user.email, nama: auth.user.nama, role: auth.user.role, nik: auth.user.nik } }, "OK");
}

function _isInternalEmailToken_(data){
  var token = String((data && data.token) || "").trim();
  var internal = String(PropertiesService.getScriptProperties().getProperty("EMAIL_INTERNAL_TOKEN") || "").trim();
  return !!(internal && token && token === internal);
}

function getEmailConfig(data) {
  // Allow admin session OR internal service token (read-only)
  // passwordEnc is stored encrypted, but we still never return it to admin browser clients.
  var isInternal = _isInternalEmailToken_(data || {});
  if (!isInternal) {
    var auth = checkAdminAccess_(data || {});
    if (!auth || !auth.success) return auth || failed("Unauthorized");
  }
  var res = getEmailConfigStore_();
  if (res && res.success && res.data && res.data.config) {
    var cfg = JSON.parse(JSON.stringify(res.data.config));
    if (!isInternal) {
      if (cfg.smtp) { delete cfg.smtp.passwordEnc; delete cfg.smtp.password; cfg.smtp.hasPassword = !!(res.data.config.smtp && res.data.config.smtp.passwordEnc); }
    }
    res.data.config = cfg;
  }
  return res;
}

function saveEmailConfig(data) {
  var auth = checkAdminAccess_(data || {});
  if (!auth || !auth.success) return auth || failed("Unauthorized");
  var config = (data && data.config) ? data.config : data;
  // never allow plaintext password
  if (config && config.smtp && config.smtp.password) {
    delete config.smtp.password;
  }
  var res = saveEmailConfigStore_(config);
  if (res && res.success) {
    try { saveActivity(auth.user.email, "UPDATE_EMAIL_CONFIG", "Email Configuration", "Memperbarui konfigurasi email"); } catch (_) {}
  }
  return res;
}

function getEmailLogs(data) {
  var auth = checkAdminAccess_(data || {});
  if (!auth || !auth.success) return auth || failed("Unauthorized");
  return getEmailLogsStore_(data || {});
}

function logEmailEvent(data) {
  // Allow admin session OR internal service token
  var token = String((data && data.token) || "").trim();
  var internal = String(PropertiesService.getScriptProperties().getProperty("EMAIL_INTERNAL_TOKEN") || "").trim();
  var authorized = false;
  if (internal && token && token === internal) authorized = true;
  if (!authorized) {
    var auth = checkAdminAccess_(data || {});
    if (auth && auth.success) authorized = true;
  }
  if (!authorized) return { success: false, message: "Unauthorized" };
  var entry = (data && data.entry) ? data.entry : data;
  return logEmailEventStore_(entry);
}

function saveActivityLog(data) {
  var auth = checkAdminAccess_(data || {});
  if (!auth || !auth.success) return auth || failed("Unauthorized");
  try {
    saveActivity(auth.user.email, safeString(data.action || "EMAIL_CONFIG"), safeString(data.module || "Email Configuration"), safeString(data.description || ""));
    return success({}, "Logged");
  } catch (e) {
    return failed(e.toString());
  }
}
