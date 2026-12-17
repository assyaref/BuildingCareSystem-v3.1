// =====================================================
// PUSH NOTIFICATION MODULE - FINAL
// Building Care System Enterprise v4.3
// Firebase Cloud Messaging HTTP v1
// =====================================================

"use strict";

function getPushSheet_() {
  var ss = SpreadsheetApp.openById(CONFIG.DATABASE.SS_ID);
  var name = SHEET.PUSH_TOKENS || "PUSH_TOKENS";
  var sh = ss.getSheetByName(name);

  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow([
      "token", "nik", "email", "nama", "role",
      "device", "platform", "active", "created_at", "updated_at"
    ]);
    sh.setFrozenRows(1);
  }

  return sh;
}

function registerPushToken(data) {
  try {
    data = data || {};

    var token = String(data.fcmToken || data.pushToken || data.tokenFCM || "").trim();
    if (!token) return failed("FCM token kosong.");

    var sh = getPushSheet_();
    var rows = sh.getDataRange().getValues();
    var nowValue = now();

    var record = [
      token,
      String(data.nik || "").trim(),
      String(data.email || "").trim().toLowerCase(),
      String(data.nama || data.name || "").trim(),
      String(data.role || "").trim().toUpperCase(),
      String(data.device || "").trim(),
      String(data.platform || "").trim(),
      true,
      nowValue,
      nowValue
    ];

    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).trim() === token) {
        record[8] = rows[i][8] || nowValue;
        sh.getRange(i + 1, 1, 1, record.length).setValues([record]);
        SpreadsheetApp.flush();
        return success({ registered: true, updated: true }, "Perangkat notifikasi diperbarui.");
      }
    }

    sh.appendRow(record);
    SpreadsheetApp.flush();

    return success({ registered: true, updated: false }, "Perangkat notifikasi terdaftar.");

  } catch (err) {
    saveError("registerPushToken()", err.stack || err.toString());
    return failed("Gagal menyimpan token notifikasi: " + err.toString());
  }
}

function unregisterPushToken(data) {
  try {
    data = data || {};
    var token = String(data.fcmToken || data.pushToken || "").trim();
    if (!token) return failed("FCM token kosong.");

    var sh = getPushSheet_();
    var rows = sh.getDataRange().getValues();

    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).trim() === token) {
        sh.getRange(i + 1, 8).setValue(false);
        sh.getRange(i + 1, 10).setValue(now());
        return success({ unregistered: true }, "Notifikasi perangkat dinonaktifkan.");
      }
    }

    return success({ unregistered: false }, "Token tidak ditemukan.");
  } catch (err) {
    return failed(err.toString());
  }
}

function getFcmCredentials_() {
  var props = PropertiesService.getScriptProperties();
  var projectId = props.getProperty("FCM_PROJECT_ID");
  var clientEmail = props.getProperty("FCM_CLIENT_EMAIL");
  var privateKey = props.getProperty("FCM_PRIVATE_KEY");

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error("Script Properties FCM belum lengkap.");
  }

  privateKey = privateKey.replace(/\\n/g, "\n");

  return {
    projectId: projectId,
    clientEmail: clientEmail,
    privateKey: privateKey
  };
}

function base64UrlEncode_(value) {
  var bytes = typeof value === "string"
    ? Utilities.newBlob(value).getBytes()
    : value;

  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, "");
}

function getFcmAccessToken_() {
  var cache = CacheService.getScriptCache();
  var cached = cache.get("BCS_FCM_ACCESS_TOKEN");
  if (cached) return cached;

  var cred = getFcmCredentials_();
  var nowSec = Math.floor(Date.now() / 1000);

  var header = base64UrlEncode_(JSON.stringify({
    alg: "RS256",
    typ: "JWT"
  }));

  var claim = base64UrlEncode_(JSON.stringify({
    iss: cred.clientEmail,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: nowSec,
    exp: nowSec + 3600
  }));

  var unsignedJwt = header + "." + claim;
  var signature = Utilities.computeRsaSha256Signature(
    unsignedJwt,
    cred.privateKey
  );

  var assertion = unsignedJwt + "." + base64UrlEncode_(signature);

  var response = UrlFetchApp.fetch(
    "https://oauth2.googleapis.com/token",
    {
      method: "post",
      contentType: "application/x-www-form-urlencoded",
      payload: {
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: assertion
      },
      muteHttpExceptions: true
    }
  );

  var code = response.getResponseCode();
  var body = response.getContentText();

  if (code < 200 || code >= 300) {
    throw new Error("OAuth FCM gagal (" + code + "): " + body);
  }

  var parsed = JSON.parse(body);
  cache.put("BCS_FCM_ACCESS_TOKEN", parsed.access_token, 3300);
  return parsed.access_token;
}

function getActivePushTokens_(filter) {
  filter = filter || {};

  var sh = getPushSheet_();
  var rows = sh.getDataRange().getValues();
  if (rows.length <= 1) return [];

  var headers = rows[0].map(function(h) {
    return String(h).trim().toLowerCase();
  });

  function value(row, name) {
    var idx = headers.indexOf(name);
    return idx >= 0 ? row[idx] : "";
  }

  var wantedNik = String(filter.nik || "").trim();
  var wantedEmail = String(filter.email || "").trim().toLowerCase();
  var wantedRoles = (filter.roles || []).map(function(r) {
    return String(r).trim().toUpperCase();
  });

  var seen = {};
  var tokens = [];

  rows.slice(1).forEach(function(row) {
    var token = String(value(row, "token") || "").trim();
    var active = value(row, "active");
    var nik = String(value(row, "nik") || "").trim();
    var email = String(value(row, "email") || "").trim().toLowerCase();
    var role = String(value(row, "role") || "").trim().toUpperCase();

    var isActive = active === true || String(active).toUpperCase() === "TRUE";
    if (!token || !isActive) return;

    var match = false;

    if (wantedNik && nik === wantedNik) match = true;
    if (wantedEmail && email === wantedEmail) match = true;
    if (wantedRoles.length && wantedRoles.indexOf(role) !== -1) match = true;

    if (!wantedNik && !wantedEmail && !wantedRoles.length) match = true;

    if (match && !seen[token]) {
      seen[token] = true;
      tokens.push(token);
    }
  });

  return tokens;
}

function sendFcmToToken_(token, payload) {
  var cred = getFcmCredentials_();
  var accessToken = getFcmAccessToken_();

  var url = "https://fcm.googleapis.com/v1/projects/" +
    encodeURIComponent(cred.projectId) +
    "/messages:send";

  var message = {
    message: {
      token: token,
      notification: {
        title: payload.title,
        body: payload.body
      },
      data: {
        reportId: String(payload.reportId || ""),
        status: String(payload.status || ""),
        url: String(payload.url || "./history.html")
      },
      webpush: {
        notification: {
          icon: "/BuildingCareSystem-v3.1/assets/icons/icon-192.png",
          badge: "/BuildingCareSystem-v3.1/assets/icons/icon-96.png",
          tag: "bcs-" + String(payload.reportId || payload.status || "notification"),
          renotify: true,
          requireInteraction: false
        },
        fcm_options: {
          link: String(payload.absoluteUrl || CONFIG.EMAIL.DASHBOARD_URL)
        }
      }
    }
  };

  var response = UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    headers: {
      Authorization: "Bearer " + accessToken
    },
    payload: JSON.stringify(message),
    muteHttpExceptions: true
  });

  return {
    code: response.getResponseCode(),
    body: response.getContentText()
  };
}

function deactivatePushToken_(token) {
  try {
    var sh = getPushSheet_();
    var rows = sh.getDataRange().getValues();

    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).trim() === token) {
        sh.getRange(i + 1, 8).setValue(false);
        sh.getRange(i + 1, 10).setValue(now());
        break;
      }
    }
  } catch (e) {}
}

function sendPushNotification_(filter, payload) {
  try {
    var tokens = getActivePushTokens_(filter);
    if (!tokens.length) {
      Logger.log("[PUSH] Tidak ada token aktif untuk target.");
      return { success: true, sent: 0, failed: 0 };
    }

    var sent = 0;
    var failedCount = 0;

    tokens.forEach(function(token) {
      try {
        var result = sendFcmToToken_(token, payload);

        if (result.code >= 200 && result.code < 300) {
          sent++;
        } else {
          failedCount++;
          Logger.log("[PUSH] FCM gagal " + result.code + ": " + result.body);

          if (
            result.code === 404 ||
            result.body.indexOf("UNREGISTERED") !== -1
          ) {
            deactivatePushToken_(token);
          }
        }
      } catch (err) {
        failedCount++;
        Logger.log("[PUSH] Error token: " + err.toString());
      }
    });

    return { success: failedCount === 0, sent: sent, failed: failedCount };

  } catch (err) {
    Logger.log("[PUSH] sendPushNotification_ error: " + err.toString());
    return { success: false, sent: 0, failed: 0, message: err.toString() };
  }
}

function sendReportPush_(report, status) {
  status = String(status || "").toUpperCase();

  var config = {
    OPEN: {
      title: "🔵 Laporan Baru",
      body: "Laporan " + report.id + " telah diterima dan menunggu penanganan."
    },
    PROGRESS: {
      title: "🟠 Laporan Sedang Diproses",
      body: "Laporan " + report.id + " sedang ditangani" +
        (report.teknisi ? " oleh " + report.teknisi : "") + "."
    },
    DONE: {
      title: "🟢 Pekerjaan Selesai",
      body: "Laporan " + report.id + " telah selesai ditangani."
    }
  };

  var notif = config[status];
  if (!notif) return { success: false, message: "Status push tidak didukung." };

  var filter;

  if (status === "OPEN") {
    filter = {
      roles: ["ADMINISTRATOR", "GENERAL AFFAIR", "GENERAL_AFFAIR", "ADMIN"]
    };
  } else {
    filter = {
      nik: String(report.nik || ""),
      email: String(report.email || "")
    };
  }

  return sendPushNotification_(filter, {
    title: notif.title,
    body: notif.body,
    reportId: report.id,
    status: status,
    url: "./history.html",
    absoluteUrl: CONFIG.EMAIL.DASHBOARD_URL
  });
}

function testPushToAll() {
  return sendPushNotification_({}, {
    title: "🔔 Test Building Care System",
    body: "Push notification FCM berhasil terhubung.",
    reportId: "TEST",
    status: "TEST",
    url: "./history.html",
    absoluteUrl: CONFIG.EMAIL.DASHBOARD_URL
  });
}
