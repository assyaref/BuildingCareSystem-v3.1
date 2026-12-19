// =====================================================
// Email.gs - Email Notification Module
// Display Name + CC Support + Custom Link + Credit
// Building Care System Enterprise v4.6
// Radiant Group Duri
// =====================================================

"use strict";

// =====================================================
// LOGO BCS (INLINE CID)
// Sumber: Google Drive file ID (akses memakai akun/script yang sama)
// =====================================================
var BCS_LOGO_DRIVE_FILE_ID_ = "1dPxI4jlrC9cUHe80wGvm35pMK2Qlk-ns";
var BCS_LOGO_CID_ = "bcsLogo";

function bcsGetLogoBlob_() {
  try {
    var file = DriveApp.getFileById(BCS_LOGO_DRIVE_FILE_ID_);
    var blob = file.getBlob();
    var contentType = String(blob.getContentType() || "").toLowerCase();
    var bytes = blob.getBytes();
    var size = bytes ? bytes.length : 0;
    var name = String(file.getName() || "");
    Logger.log("[MAIL][LOGO] Drive file loaded: name=" + name + ", mime=" + contentType + ", size=" + size + " bytes, id=" + BCS_LOGO_DRIVE_FILE_ID_);

    if (contentType.indexOf("image/") !== 0) {
      Logger.log("[MAIL][LOGO] INVALID: file bukan image, contentType=" + contentType);
      return null;
    }
    if (!size || size < 100) {
      Logger.log("[MAIL][LOGO] INVALID: blob kosong/terlalu kecil, size=" + size);
      return null;
    }

    var ext = ".png";
    if (contentType.indexOf("jpeg") > -1 || contentType.indexOf("jpg") > -1) ext = ".jpg";
    else if (contentType.indexOf("gif") > -1) ext = ".gif";
    else if (contentType.indexOf("png") > -1) ext = ".png";

    var safeBlob = blob.copyBlob().setName("bcs-logo" + ext).setContentTypeFromExtension();
    // Pastikan content type image tetap terjaga setelah setContentTypeFromExtension
    var finalType = String(safeBlob.getContentType() || "").toLowerCase();
    if (finalType.indexOf("image/") !== 0) {
      safeBlob = blob.copyBlob().setName("bcs-logo" + ext);
      safeBlob.setContentType(contentType);
    }
    Logger.log("[MAIL][LOGO] Blob siap: name=" + safeBlob.getName() + ", mime=" + safeBlob.getContentType() + ", size=" + safeBlob.getBytes().length);
    return safeBlob;
  } catch (e) {
    Logger.log("[MAIL][LOGO] Gagal ambil logo Drive: " + e.toString());
    return null;
  }
}

function bcsBuildInlineLogoOptions_(options) {
  var out = {
    htmlBody: options.htmlBody || "",
    name: options.name || options.senderName || "Building Care System",
    replyTo: options.replyTo || "building.management-duri@radiant-utama.com"
  };
  if (options.cc) out.cc = options.cc;
  if (options.from || options.senderEmail) out.from = String(options.from || options.senderEmail).trim();

  var logoBlob = bcsGetLogoBlob_();
  var hasCid = String(out.htmlBody || "").indexOf("cid:" + BCS_LOGO_CID_) > -1;
  Logger.log("[MAIL][LOGO] build options: hasCidInHtml=" + hasCid + ", blob=" + (logoBlob ? "YES" : "NO"));

  if (logoBlob) {
    out.inlineImages = Object.assign({}, options.inlineImages || {});
    out.inlineImages[BCS_LOGO_CID_] = logoBlob;
    Logger.log("[MAIL][LOGO] CID inline logo attached (key=" + BCS_LOGO_CID_ + ", cidRef=cid:" + BCS_LOGO_CID_ + ", mime=" + logoBlob.getContentType() + ", bytes=" + logoBlob.getBytes().length + ")");
  } else {
    // PENTING: jangan ganti CID diam-diam. Biarkan CID tetap agar masalah terlihat di log,
    // dan tambahkan fallback URL hanya jika memang tidak ada CID (bukan kasus normal).
    if (options.inlineImages) out.inlineImages = options.inlineImages;
    Logger.log("[MAIL][LOGO][WARN] Blob logo tidak tersedia. HTML tetap memakai CID; kirim tanpa inlineImages logo (akan broken jika tidak diperbaiki).");
  }
  if (options.attachments) out.attachments = options.attachments;
  return out;
}

// =====================================================
// FINAL MAIL TRANSPORT (Zimbra SMTP via Vercel API)
// - Does NOT use GmailApp/MailApp as SMTP transport.
// - Sends through configured Vercel email service (Nodemailer + Zimbra SMTP).
// - Requires Script Properties:
//     EMAIL_SERVICE_URL      = https://<your-vercel-domain>/api/email/send
//     EMAIL_INTERNAL_TOKEN   = <same value as Vercel env EMAIL_INTERNAL_TOKEN>
// =====================================================
function bcsGetEmailServiceConfig_() {
  var props = PropertiesService.getScriptProperties();
  return {
    url: String(props.getProperty("EMAIL_SERVICE_URL") || "https://bcs-radiant.vercel.app/api/email/send").trim(),
    token: String(props.getProperty("EMAIL_INTERNAL_TOKEN") || "").trim()
  };
}

function bcsBuildMailPayload_(options) {
  var senderName = options.name || options.senderName || "Building Care System";
  var senderEmail = options.from || options.senderEmail || "";
  var replyTo = options.replyTo || "building.management-duri@radiant-utama.com";
  var needsBcsLogo = !!(options.useBcsLogo || (options.htmlBody && String(options.htmlBody).indexOf("cid:" + BCS_LOGO_CID_) > -1));

  var htmlBody = options.htmlBody || "";
  var inlineImages = options.inlineImages || null;

  // Preserve existing inline-logo behavior by embedding CID image as data URI when needed.
  // This keeps templates intact and avoids GmailApp dependency.
  if (needsBcsLogo && String(htmlBody).indexOf("cid:" + BCS_LOGO_CID_) > -1 && !(inlineImages && inlineImages[BCS_LOGO_CID_])) {
    try {
      var logoBlob = bcsGetLogoBlob_();
      if (logoBlob) {
        var ct = String(logoBlob.getContentType() || "image/png");
        var b64 = Utilities.base64Encode(logoBlob.getBytes());
        var dataUri = "data:" + ct + ";base64," + b64;
        htmlBody = htmlBody.split("cid:" + BCS_LOGO_CID_).join(dataUri);
      } else {
        Logger.log("[MAIL][LOGO][WARN] Logo blob unavailable; cid logo may not render.");
      }
    } catch (logoErr) {
      Logger.log("[MAIL][LOGO][WARN] Failed to inline logo: " + logoErr);
    }
  }

  var payload = {
    module: options.module || options.moduleKey || "generic",
    to: options.to,
    cc: options.cc || "",
    subject: options.subject || "[BCS] Notification",
    html: htmlBody,
    text: options.body || "",
    from: senderEmail,
    senderName: senderName,
    replyTo: replyTo,
    context: options.context || {}
  };

  // Attachments (best-effort): pass as base64 for Nodemailer.
  if (options.attachments && options.attachments.length) {
    payload.attachments = options.attachments.map(function(a, i) {
      try {
        return {
          filename: a.getName ? a.getName() : ("attachment-" + (i + 1)),
          content: Utilities.base64Encode(a.getBytes()),
          encoding: "base64",
          contentType: a.getContentType ? a.getContentType() : undefined
        };
      } catch (e) {
        return null;
      }
    }).filter(Boolean);
  }
  return payload;
}

function bcsSendEmail_(options) {
  if (!options || !options.to || String(options.to).indexOf("@") === -1) {
    throw new Error("Alamat tujuan email tidak valid: " + (options && options.to));
  }

  var svc = bcsGetEmailServiceConfig_();
  if (!svc.token) {
    var err = new Error("EMAIL_INTERNAL_TOKEN belum diset di GAS Script Properties. Email tidak dikirim (GmailApp/MailApp tidak digunakan).");
    err.code = "EMAIL_SERVICE_NOT_CONFIGURED";
    try { logEmailEventStore_({ timestamp: new Date().toISOString(), module: options.module || "generic", recipient: String(options.to||""), cc: String(options.cc||""), subject: String(options.subject||""), status: "Configuration Missing", error: err.message, provider: "zimbra-smtp-bridge" }); } catch (_) {}
    throw err;
  }

  var payload = bcsBuildMailPayload_(options);

  var resp = UrlFetchApp.fetch(svc.url, {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify(payload),
    headers: { "Authorization": "Bearer " + svc.token },
    muteHttpExceptions: true,
    followRedirects: true
  });

  var code = resp.getResponseCode();
  var text = resp.getContentText() || "";
  var result;
  try { result = JSON.parse(text); } catch (e) {
    result = { success: false, message: "Respons email service tidak valid.", raw: text.slice(0, 500) };
  }

  if (code >= 200 && code < 300 && result && result.success) {
    Logger.log("[MAIL][SMTP_OK] TO=" + options.to + " | SUBJECT=" + options.subject + " | cid=" + (result.correlationId || ""));
    return true;
  }

  var msg = (result && (result.message || result.error)) || ("HTTP " + code);
  var diagnostic = "HTTP " + code + " - " + msg + (text ? " | raw=" + text.slice(0, 300) : "");
  Logger.log("[MAIL][SMTP_FAIL][BRIDGE] " + diagnostic);
  Logger.log("[MAIL][SMTP_FAIL] " + msg + " | TO=" + options.to + " | SUBJECT=" + options.subject);
  // Log failure to email log sheet (best effort)
  try { logEmailEventStore_({ timestamp: new Date().toISOString(), module: options.module || "generic", recipient: String(options.to||""), cc: String(options.cc||""), subject: String(options.subject||""), status: (result && result.status) || "Email Delivery Error", error: String(diagnostic).slice(0, 500), correlationId: result && result.correlationId, provider: "zimbra-smtp-bridge" }); } catch (_) {}
  throw new Error(msg);
}

/**
 * =====================================================
 * SEND REPORT NOTIFICATION EMAIL
 * =====================================================
 */
function sendReportNotification(reportData) {
  try {
    if (!reportData) {
      Logger.log("Report data kosong, email tidak dikirim.");
      return false;
    }

    var subject = generateEmailSubject(reportData);
    var htmlBody = generateEmailHTML(reportData);
    var plainText = generateEmailPlainText(reportData);

    // Default fallback recipients (actual routing resolved by Vercel Email Service config: module report_new)
    var toEmail = "building.management-duri@radiant-utama.com";
    var ccList = ["muhammad.fakhriyadi@radiant-utama.com", "ga-duri@radiant-utama.com"];

    bcsSendEmail_({
      module: "report_new",
      to: toEmail,
      subject: subject,
      body: plainText,
      htmlBody: htmlBody,
      cc: ccList.join(","),
      context: {
        reportId: reportData.reportId || reportData.id || "",
        reporterEmail: reportData.email || "",
        reporterName: reportData.nama || ""
      }
    });

    Logger.log("✅ Email laporan baru dikirim via SMTP service.");
    return true;

  } catch (err) {
    Logger.log("❌ Gagal kirim email laporan: " + err.toString());
    try { logEmailEventStore_({ timestamp: new Date().toISOString(), module: "report_new", recipient: "building.management-duri@radiant-utama.com", cc: "muhammad.fakhriyadi@radiant-utama.com,ga-duri@radiant-utama.com", subject: (reportData && (reportData.reportId||reportData.id)) ? ("[BCS] Report " + (reportData.reportId||reportData.id)) : "[BCS] Report", status: "Email Delivery Error", error: String(err).slice(0,500), provider: "zimbra-smtp-bridge" }); } catch (_) {}
    saveError("sendReportNotification", err.toString());
    return false;
  }
}

/**
 * =====================================================
 * GENERATE EMAIL SUBJECT
 * =====================================================
 */
function generateEmailSubject(data) {
  var prefix = "[BCS] Laporan Kerusakan Baru";
  try {
    if (typeof CONFIG !== "undefined" &&
        CONFIG.EMAIL &&
        CONFIG.EMAIL.SUBJECT_PREFIX) {
      prefix = CONFIG.EMAIL.SUBJECT_PREFIX;
    }
  } catch (e) {
    Logger.log("[generateEmailSubject] Menggunakan prefix default.");
  }
  var id = data.reportId || data.id || "NEW";
  var kategori = data.kategori || "Unknown";
  var prioritas = data.prioritas || "NORMAL";
  
  var priorityLabel = "[NORMAL]";
  if (prioritas === "HIGH") priorityLabel = "[HIGH]";
  if (prioritas === "URGENT") priorityLabel = "[URGENT]";
  
  return prefix + " " + priorityLabel + " [" + id + "] " + kategori + " - " + (data.lokasi || "Lokasi tidak diketahui");
}

/**
 * =====================================================
 * GENERATE EMAIL HTML
 * =====================================================
 */
function generateEmailHTML(data) {
  var id = data.reportId || data.id || "-";
  var tanggal = data.createdAt || now();
  var nama = data.nama || "-";
  var departemen = data.departemen || "-";
  var lokasi = data.lokasi || "-";
  var kategori = data.kategori || "-";
  var prioritas = data.prioritas || "NORMAL";
  var deskripsi = data.deskripsi || "-";
  var fotoUrl = data.fotoUrl || data.photoUrl || "";
  var nik = data.nik || "-";

  // 🔥 Link Dashboard baru
  var dashboardUrl = "https://bcs-radiant.vercel.app/";

  var priorityColor = "#16a34a";
  var priorityBg = "#dcfce7";
  var priorityBadge = "NORMAL";
  
  if (prioritas === "HIGH") {
    priorityColor = "#d97706";
    priorityBg = "#fef3c7";
    priorityBadge = "HIGH";
  }
  if (prioritas === "URGENT") {
    priorityColor = "#dc2626";
    priorityBg = "#fee2e2";
    priorityBadge = "URGENT";
  }

  var deskripsiSafe = deskripsi.replace(/\n/g, "<br>");

  var fotoHtml = "";
  if (fotoUrl && fotoUrl.trim() !== "") {
    fotoHtml = `
      <tr>
        <td style="padding: 0 20px 0 20px;">
          <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background: #f8fafc; border-radius: 8px; border: 2px solid #d1d5db;">
            <tr>
              <td style="padding: 16px; text-align: center;">
                <p style="margin: 0 0 12px 0; font-weight: 600; color: #0f172a; font-size: 13px;">DOKUMENTASI KERUSAKAN</p>
                <a href="${fotoUrl}" target="_blank" style="display: inline-block; text-decoration: none;">
                  <img src="${fotoUrl}" alt="Foto Kerusakan" style="max-width: 100%; max-height: 250px; border-radius: 8px; border: 2px solid #d1d5db;" />
                </a>
                <p style="margin: 10px 0 0 0; font-size: 12px;">
                  <a href="${fotoUrl}" target="_blank" style="color: #2563eb; text-decoration: none; font-weight: 500;">Lihat Foto Lengkap</a>
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    `;
  }

  var safeTitle = safeString("Laporan Kerusakan Baru Masuk");
  var safeIntro = safeString("Laporan kerusakan baru telah masuk ke sistem Building Care System.");
  var preheader = safeString(("Laporan baru masuk - " + id + " " + kategori));
  var safeNama = safeString(nama || "-");
  var safeId = safeString(id || "-");
  var safeKategori = safeString(kategori || "-");
  var safeLokasi = safeString(lokasi || "-");
  var safeDeskripsi = safeString(deskripsi || "-");
  var safeDepartemen = safeString(departemen || "-");
  var safeNik = safeString(nik || "-");
  var safePrioritas = safeString(prioritas || "NORMAL");
  var year = String((new Date()).getFullYear());
  var logoCid = "bcsLogo";
  var logoLink = "https://drive.google.com/file/d/1dPxI4jlrC9cUHe80wGvm35pMK2Qlk-ns/view?usp=sharing";
  var appUrl = "https://bcs-radiant.vercel.app";

  var priorityTheme = {
    NORMAL: { bg:"#dcfce7", border:"#bbf7d0", color:"#166534", dot:"#16a34a" },
    HIGH: { bg:"#fef3c7", border:"#fde68a", color:"#92400e", dot:"#d97706" },
    URGENT: { bg:"#fee2e2", border:"#fecaca", color:"#991b1b", dot:"#dc2626" }
  }[safePrioritas] || { bg:"#dcfce7", border:"#bbf7d0", color:"#166534", dot:"#16a34a" };

  var detailRow = function(label, value, last) {
    var bd = last ? "" : "border-bottom:1px solid #e2e8f0;";
    return '<tr>' +
      '<td width="36%" class="label-col" style="padding:12px 16px;background-color:#f8fafc;' + bd + 'font-size:12px;font-weight:600;color:#64748b;">' + label + '</td>' +
      '<td class="value-col" style="padding:12px 16px;background-color:#ffffff;' + bd + 'font-size:13px;color:#1e293b;">' + value + '</td>' +
    '</tr>';
  };

  var detailsHtml = '' +
    detailRow('ID Laporan', '<strong style="color:#0f172a;font-family:Consolas,\'Courier New\',monospace;">' + safeId + '</strong>', false) +
    detailRow('Nama Pelapor', '<strong style="color:#0f172a;">' + safeNama + '</strong>', false) +
    detailRow('Departemen', safeDepartemen, false) +
    detailRow('NIK', safeNik, false) +
    detailRow('Kategori Kerusakan', safeKategori, false) +
    detailRow('Lokasi', '<strong style="color:#091f3f;">' + safeLokasi + '</strong>', false) +
    detailRow('Prioritas', '<strong style="color:' + priorityTheme.color + ';">' + safePrioritas + '</strong>', false) +
    detailRow('Deskripsi Kerusakan', deskripsiSafe, true);

  var fotoHtml = "";
  if (fotoUrl && fotoUrl.trim() !== "") {
    fotoHtml = '' +
      '<div style="padding-top:24px;padding-bottom:8px;font-size:12px;line-height:18px;font-weight:700;letter-spacing:1.1px;text-transform:uppercase;color:#091f3f;">Dokumentasi Kerusakan</div>' +
      '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">' +
        '<tr>' +
          '<td bgcolor="#f8fafc" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px 16px;text-align:center;">' +
            '<a href="' + safeString(fotoUrl) + '" target="_blank" style="display:inline-block;text-decoration:none;">' +
              '<img src="' + safeString(fotoUrl) + '" alt="Foto Kerusakan" style="max-width:100%;max-height:250px;border-radius:8px;border:2px solid #d1d5db;">' +
            '</a>' +
            '<p style="margin:10px 0 0 0;font-size:12px;">' +
              '<a href="' + safeString(fotoUrl) + '" target="_blank" style="color:#2563eb;text-decoration:none;font-weight:500;">Lihat Foto Lengkap</a>' +
            '</p>' +
          '</td>' +
        '</tr>' +
      '</table>';
  }

  return '' +
'<!DOCTYPE html>' +
'<html lang="id" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">' +
'<head>' +
  '<meta charset="UTF-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1.0">' +
  '<meta http-equiv="X-UA-Compatible" content="IE=edge">' +
  '<meta name="x-apple-disable-message-reformatting">' +
  '<title>' + safeTitle + '</title>' +
  '<!--[if mso]>' +
  '<noscript><xml><o:OfficeDocumentSettings><o:AllowPNG/><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript>' +
  '<style type="text/css">table, td, div, a { font-family: Arial, Helvetica, sans-serif !important; } .mono-code { font-family: Consolas, "Courier New", monospace !important; }</style>' +
  '<![endif]-->' +
  '<style type="text/css">' +
    'body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }' +
    'table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; border-collapse: collapse; }' +
    'img { -ms-interpolation-mode: bicubic; border: 0; height: auto; line-height: 100%; outline: none; text-decoration: none; }' +
    '@media screen and (max-width: 620px) {' +
      '.email-container { width: 100% !important; max-width: 100% !important; }' +
      '.px-mobile { padding-left: 20px !important; padding-right: 20px !important; }' +
      '.label-col { display:block !important; width: 100% !important; padding-bottom: 4px !important; border-bottom: 0 !important; }' +
      '.value-col { display:block !important; width: 100% !important; padding-top: 0 !important; }' +
    '}' +
  '</style>' +
'</head>' +
'<body style="margin:0;padding:0;background-color:#e9eef5;font-family:\'Segoe UI\',Arial,Helvetica,sans-serif;color:#1e293b;">' +
  '<div style="display:none;font-size:1px;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;mso-hide:all;">' + preheader + '</div>' +
  '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="#e9eef5" style="background-color:#e9eef5;border-collapse:collapse;">' +
    '<tr><td align="center" style="padding:32px 12px;">' +
      '<!--[if mso]><table role="presentation" align="center" border="0" cellpadding="0" cellspacing="0" width="600"><tr><td><![endif]-->' +
      '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="600" bgcolor="#ffffff" class="email-container" style="width:600px;max-width:600px;background-color:#ffffff;border:1px solid #d8e1ec;border-radius:12px;overflow:hidden;border-collapse:collapse;">' +
        '<tr><td height="4" bgcolor="#c8a64b" style="height:4px;line-height:4px;font-size:1px;background-color:#c8a64b;">&nbsp;</td></tr>' +
        '<tr><td bgcolor="#091f3f" class="px-mobile" style="background-color:#091f3f;padding:28px 36px 26px 36px;">' +
          '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">' +
            '<tr>' +
              '<td width="74" valign="middle" style="width:74px;padding-right:16px;">' +
                '<a href="' + safeString(logoLink) + '" target="_blank" style="text-decoration:none;display:inline-block;">' +
                  '<img src="cid:' + safeString(logoCid) + '" width="64" height="64" alt="Logo Building Care System" border="0" style="display:block;width:64px;height:64px;border:1px solid rgba(217,184,95,0.45);border-radius:10px;background-color:#ffffff;outline:none;text-decoration:none;-ms-interpolation-mode:bicubic;">' +
                '</a>' +
              '</td>' +
              '<td valign="middle">' +
                '<div style="font-size:17px;line-height:22px;font-weight:700;letter-spacing:1.4px;color:#ffffff;">BUILDING CARE SYSTEM</div>' +
                '<div style="padding-top:3px;font-size:11px;line-height:16px;font-weight:700;letter-spacing:2.2px;color:#d9b85f;">RADIANT GROUP &nbsp;|&nbsp; DURI</div>' +
              '</td>' +
            '</tr>' +
          '</table>' +
          '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-top:22px;">' +
            '<tr><td style="border-top:1px solid rgba(255,255,255,0.14);padding-top:20px;">' +
              '<div style="font-size:23px;line-height:30px;font-weight:700;letter-spacing:-0.2px;color:#ffffff;">Laporan Kerusakan Baru Masuk</div>' +
              '<div style="padding-top:6px;font-size:13px;line-height:20px;color:#cbd8ea;">Notifikasi laporan kerusakan baru dari sistem Building Care System.</div>' +
            '</td></tr>' +
          '</table>' +
        '</td></tr>' +
        '<tr><td class="px-mobile" style="padding:32px 36px 24px 36px;background-color:#ffffff;">' +
          '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>' +
            '<td bgcolor="' + priorityTheme.bg + '" style="background-color:' + priorityTheme.bg + ';border:1px solid ' + priorityTheme.border + ';border-radius:999px;padding:6px 14px;font-size:11px;line-height:14px;font-weight:700;letter-spacing:0.9px;color:' + priorityTheme.color + ';">&#9679;&nbsp; ' + safePrioritas + '</td>' +
          '</tr></table>' +
          '<div style="padding-top:18px;font-size:22px;line-height:29px;font-weight:700;color:#091f3f;letter-spacing:-0.2px;">Laporan #' + safeId + '</div>' +
          '<div style="padding-top:10px;font-size:14px;line-height:23px;color:#475569;">Halo Tim Building Management,<br>' + safeIntro + '</div>' +
          '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-top:24px;">' +
            '<tr><td bgcolor="#f4f7fb" style="background-color:#f4f7fb;border:1px solid #dbe5f2;border-left:4px solid #0f4c9c;border-radius:8px;padding:16px 20px;">' +
              '<div style="font-size:10px;line-height:14px;font-weight:700;letter-spacing:1.4px;color:#64748b;">KODE LAPORAN</div>' +
              '<div class="mono-code" style="padding-top:5px;font-size:22px;line-height:28px;font-weight:700;letter-spacing:0.6px;color:#0f4c9c;font-family:Consolas,\'Courier New\',monospace;">' + safeId + '</div>' +
            '</td></tr>' +
          '</table>' +
          '<div style="padding-top:28px;padding-bottom:12px;font-size:12px;line-height:18px;font-weight:700;letter-spacing:1.1px;text-transform:uppercase;color:#091f3f;">Detail Laporan</div>' +
          '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">' + detailsHtml + '</table>' +
          fotoHtml +
          '<div style="padding-top:22px;font-size:13px;line-height:21px;color:#64748b;">Silakan segera proses laporan ini dan ubah statusnya menjadi PROGRESS ketika penanganan dimulai.</div>' +
          '<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:28px auto 14px auto;">' +
            '<tr><td align="center">' +
              '<!--[if mso]>' +
              '<v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="' + appUrl + '" style="height:46px;v-text-anchor:middle;width:270px;" arcsize="18%" stroke="f" fillcolor="#0f4c9c">' +
                '<w:anchorlock/>' +
                '<center style="color:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:bold;letter-spacing:0.6px;">BUKA DASHBOARD BCS</center>' +
              '</v:roundrect>' +
              '<![endif]-->' +
              '<!--[if !mso]><!-- -->' +
              '<a href="' + appUrl + '" target="_blank" style="display:inline-block;background-color:#0f4c9c;color:#ffffff;font-family:\'Segoe UI\',Arial,Helvetica,sans-serif;font-size:13px;line-height:18px;font-weight:700;letter-spacing:0.6px;text-decoration:none;padding:14px 28px;border-radius:8px;">BUKA DASHBOARD BCS</a>' +
              '<!--<![endif]-->' +
            '</td></tr>' +
          '</table>' +
          '<div style="padding-bottom:6px;text-align:center;font-size:11px;line-height:18px;color:#8793a3;">Tombol tidak berfungsi? Buka: <a href="' + safeString(appUrl) + '" target="_blank" style="color:#0f4c9c;text-decoration:underline;">bcs-radiant.vercel.app</a></div>' +
        '</td></tr>' +
        '<tr><td bgcolor="#091f3f" class="px-mobile" style="background-color:#091f3f;padding:24px 36px;text-align:center;border-top:3px solid #c8a64b;">' +
          '<div style="font-size:13px;line-height:19px;font-weight:700;letter-spacing:1px;color:#ffffff;">BUILDING CARE SYSTEM</div>' +
          '<div style="padding-top:3px;font-size:10px;line-height:16px;letter-spacing:1.8px;color:#d9b85f;">RADIANT GROUP &nbsp;|&nbsp; DURI</div>' +
          '<div style="padding-top:12px;font-size:11px;line-height:17px;color:#b9c9de;">Email ini dikirim secara otomatis oleh sistem BCS. Mohon tidak membalas email ini.</div>' +
          '<div style="padding-top:8px;font-size:11px;line-height:17px;color:#b9c9de;">Powered by <a href="https://api.whatsapp.com/send?phone=6282167472765&amp;text=Haii%20..%F0%9F%91%8B" target="_blank" style="color:#ffffff;text-decoration:none;font-weight:700;">assyaref.dev</a></div>' +
        '</td></tr>' +
      '</table>' +
      '<!--[if mso]></td></tr></table><![endif]-->' +
      '<div style="padding-top:14px;font-size:11px;line-height:16px;color:#7b8a9e;text-align:center;">&copy; ' + safeString(year) + ' Radiant Group. All rights reserved.</div>' +
    '</td></tr>' +
  '</table>' +
'</body>' +
'</html>';

/*
          <tr>
            <td style="padding: 28px 32px 20px;">

              <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-bottom: 16px;">
                <tr>
                  <td style="font-size: 20px; font-weight: 700; color: #0f172a;">
                    Laporan #${id}
                  </td>
                  <td align="right">
                    <span style="display: inline-block; background: ${priorityBg}; color: ${priorityColor}; padding: 5px 18px; border-radius: 20px; font-size: 13px; font-weight: 700; border: 2px solid ${priorityColor};">
                      ${priorityBadge}
                    </span>
                  </td>
                </tr>
                <tr>
                  <td colspan="2" style="color: #64748b; font-size: 13px; padding-top: 4px;">
                    Dikirim pada: <strong style="color: #0f172a;">${tanggal}</strong>
                  </td>
                </tr>
              </table>

              <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin: 4px 0 16px 0;">
                <tr><td style="border-top: 2px solid #e2e8f0;"></td></tr>
              </table>

              <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-bottom: 16px; border-collapse: collapse;">
                <tr>
                  <td width="50%" style="padding: 0 8px 12px 0; vertical-align: top;">
                    <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background: #f8fafc; border-radius: 8px; border: 2px solid #e2e8f0;">
                      <tr><td style="padding: 12px 16px;">
                        <div style="font-size: 10px; color: #94a3b8; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px;">Pelapor</div>
                        <div style="font-size: 15px; font-weight: 600; color: #0f172a; margin-top: 3px;">${nama}</div>
                      </td></tr>
                    </table>
                  </td>
                  <td width="50%" style="padding: 0 0 12px 8px; vertical-align: top;">
                    <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background: #f8fafc; border-radius: 8px; border: 2px solid #e2e8f0;">
                      <tr><td style="padding: 12px 16px;">
                        <div style="font-size: 10px; color: #94a3b8; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px;">Departemen</div>
                        <div style="font-size: 15px; font-weight: 600; color: #0f172a; margin-top: 3px;">${departemen}</div>
                      </td></tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td width="50%" style="padding: 0 8px 12px 0; vertical-align: top;">
                    <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background: #f8fafc; border-radius: 8px; border: 2px solid #e2e8f0;">
                      <tr><td style="padding: 12px 16px;">
                        <div style="font-size: 10px; color: #94a3b8; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px;">Lokasi</div>
                        <div style="font-size: 15px; font-weight: 600; color: #0f172a; margin-top: 3px;">${lokasi}</div>
                      </td></tr>
                    </table>
                  </td>
                  <td width="50%" style="padding: 0 0 12px 8px; vertical-align: top;">
                    <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background: #f8fafc; border-radius: 8px; border: 2px solid #e2e8f0;">
                      <tr><td style="padding: 12px 16px;">
                        <div style="font-size: 10px; color: #94a3b8; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px;">Kategori</div>
                        <div style="font-size: 15px; font-weight: 600; color: #0f172a; margin-top: 3px;">${kategori}</div>
                      </td></tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td width="50%" style="padding: 0 8px 0 0; vertical-align: top;">
                    <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background: #f8fafc; border-radius: 8px; border: 2px solid #e2e8f0;">
                      <tr><td style="padding: 12px 16px;">
                        <div style="font-size: 10px; color: #94a3b8; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px;">NIK</div>
                        <div style="font-size: 15px; font-weight: 600; color: #0f172a; margin-top: 3px;">${nik}</div>
                      </td></tr>
                    </table>
                  </td>
                  <td width="50%" style="padding: 0 0 0 8px; vertical-align: top;">
                    <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background: ${priorityBg}; border-radius: 8px; border: 2px solid ${priorityColor};">
                      <tr><td style="padding: 12px 16px;">
                        <div style="font-size: 10px; color: #94a3b8; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px;">Prioritas</div>
                        <div style="font-size: 15px; font-weight: 700; color: ${priorityColor}; margin-top: 3px;">${priorityBadge}</div>
                      </td></tr>
                    </table>
                  </td>
                </tr>
              </table>

              <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin: 4px 0 16px 0;">
                <tr><td style="border-top: 2px solid #e2e8f0;"></td></tr>
              </table>

              <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background: #f8fafc; border-radius: 8px; border: 2px solid #1e5eff; margin-bottom: 4px;">
                <tr><td style="padding: 16px 20px;">
                  <div style="font-weight: 700; color: #0f172a; font-size: 13px; margin-bottom: 6px;">DESKRIPSI KERUSAKAN</div>
                  <p style="margin: 0; font-size: 14px; color: #1e293b; line-height: 1.7;">${deskripsiSafe}</p>
                </td></tr>
              </table>

              ${fotoHtml}

              <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin: 20px 0 16px 0;">
                <tr><td style="border-top: 2px solid #e2e8f0;"></td></tr>
              </table>

              <!-- 🔥 BUTTON dengan link dashboard baru -->
              <table cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr><td align="center">
                  <a href="${dashboardUrl}" target="_blank" style="
                    display: inline-block; background: #1e5eff; color: #ffffff; padding: 14px 44px; border-radius: 10px; text-decoration: none; font-weight: 700; font-size: 15px; border: 2px solid #0d47a1; letter-spacing: 0.5px;
                  ">
                    BUKA DASHBOARD
                  </a>
                </td></tr>
              </table>

            </td>
          </tr>

          <!-- 🔥 FOOTER dengan credit -->
          <tr>
            <td style="background: #f8fafc; padding: 16px 32px; border-top: 2px solid #e2e8f0; border-radius: 0 0 12px 12px;">
              <table cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr><td align="center" style="color: #94a3b8; font-size: 11px; line-height: 2.0;">
                  <strong style="color: #1e5eff;">Building Care System Enterprise</strong> &bull; Radiant Group Duri
                  <br>
                  <span style="color: #94a3b8;">Email ini dikirim otomatis oleh sistem. Mohon tidak membalas email ini.</span>
                  <br>
                  <span style="color: #94a3b8; font-size: 10px;">${tanggal}</span>
                  <br>
                  <span style="color: #94a3b8; font-size: 10px; margin-top: 4px; display: inline-block;">
                    System developed by <a href="https://api.whatsapp.com/send?phone=6282167472765&text=Haii%20..%F0%9F%91%8B" target="_blank" style="color: #1e5eff; text-decoration: none; font-weight: 500;">assyaref.dev</a>
                  </span>
                </td></tr>
              </table>
            </td>
          </tr>

        </table>

      </td>
    </tr>
  </table>

</body>
</html>
  `;
*/
}

/**
 * =====================================================
 * GENERATE EMAIL PLAIN TEXT
 * =====================================================
 */
function generateEmailPlainText(data) {
  var id = data.reportId || data.id || "-";
  var tanggal = data.createdAt || now();
  var nama = data.nama || "-";
  var departemen = data.departemen || "-";
  var lokasi = data.lokasi || "-";
  var kategori = data.kategori || "-";
  var prioritas = data.prioritas || "NORMAL";
  var deskripsi = data.deskripsi || "-";
  var nik = data.nik || "-";
  var fotoUrl = data.fotoUrl || data.photoUrl || "";

  // 🔥 Link Dashboard baru untuk plain text
  var dashboardUrl = "https://bcs-radiant.vercel.app/";

  var priorityText = "NORMAL";
  if (prioritas === "HIGH") priorityText = "HIGH";
  if (prioritas === "URGENT") priorityText = "URGENT";

  var deskripsiLines = deskripsi.split("\n");
  var formattedDeskripsi = "";
  for (var i = 0; i < deskripsiLines.length; i++) {
    formattedDeskripsi += "  " + deskripsiLines[i] + "\n";
  }

  var text = "";
  text += "================================================================================\n";
  text += "                            BUILDING CARE SYSTEM                               \n";
  text += "                            ====================                               \n";
  text += "                      LAPORAN KERUSAKAN BARU MASUK                             \n";
  text += "================================================================================\n";
  text += "\n";
  text += "  ID Laporan    : " + id + "\n";
  text += "  Tanggal       : " + tanggal + "\n";
  text += "\n";
  text += "  Pelapor       : " + nama + "\n";
  text += "  NIK           : " + nik + "\n";
  text += "  Departemen    : " + departemen + "\n";
  text += "  Lokasi        : " + lokasi + "\n";
  text += "  Kategori      : " + kategori + "\n";
  text += "  Prioritas     : " + priorityText + "\n";
  text += "\n";
  text += "--------------------------------------------------------------------------------\n";
  text += "\n";
  text += "  DESKRIPSI KERUSAKAN:\n";
  text += "\n";
  text += formattedDeskripsi;
  text += "\n";

  if (fotoUrl && fotoUrl.trim() !== "") {
    text += "--------------------------------------------------------------------------------\n";
    text += "\n";
    text += "  DOKUMENTASI:\n";
    text += "  " + fotoUrl + "\n";
    text += "\n";
  }

  text += "--------------------------------------------------------------------------------\n";
  text += "\n";
  text += "  Link Dashboard:\n";
  text += "  " + dashboardUrl + "\n";
  text += "\n";
  text += "================================================================================\n";
  text += "Building Care System Enterprise • Radiant Group Duri\n";
  text += "Email ini dikirim otomatis oleh sistem. Mohon tidak membalas email ini.\n";
  text += tanggal + "\n";
  text += "System developed by assyaref.dev\n";
  text += "================================================================================\n";

  return text;
}

/**
 * =====================================================
 * SAVE EMAIL LOG
 * =====================================================
 */
function saveEmailLog(reportData, toEmail, subject, ccList) {
  try {
    var reportId = reportData.reportId || reportData.id || "-";
    var ccText = (ccList && ccList.length) ? " (CC: " + ccList.join(", ") + ")" : "";
    var description =
      "Email terkirim ke " + toEmail +
      ccText +
      " | Report: " + reportId +
      " | Subject: " + subject;

    // Urutan kolom dijaga oleh saveActivity:
    // ActivityID | Email | Action | Module | Description | Datetime
    saveActivity(
      "SYSTEM",
      "EMAIL_NOTIFICATION",
      "Email Notification",
      description
    );

    Logger.log("✅ Email log saved");
  } catch (e) {
    Logger.log("⚠️ Gagal simpan email log (tidak mempengaruhi pengiriman): " + e.toString());
  }
}

/**
 * =====================================================
 * TEST FUNCTIONS
 * =====================================================
 */
function testSendEmail() {
  var testData = {
    reportId: "BCS-TEST-001",
    createdAt: now(),
    nama: "Bowo Indratno",
    nik: "1126",
    departemen: "GA",
    lokasi: "Ruang Jayantara",
    kategori: "AC",
    prioritas: "URGENT",
    deskripsi: "AC Kurang Dingin di Bagian Depan\nSuhu ruangan sudah mencapai 30°C. Mohon segera diperbaiki karena ruangan digunakan untuk meeting penting hari ini.",
    fotoUrl: "",
    email: "test@radiant-utama.com"
  };
  
  var result = sendReportNotification(testData);
  Logger.log("Test email result: " + result);
  return result;
}

function testSendEmailWithPhoto() {
  var testData = {
    reportId: "BCS-TEST-002",
    createdAt: now(),
    nama: "Bowo Indratno",
    nik: "1126",
    departemen: "GA",
    lokasi: "Ruang Finance",
    kategori: "KONDISI GEDUNG",
    prioritas: "NORMAL",
    deskripsi: "Pintu Kamar Mandi Macet\nTidak bisa dikunci dari dalam. Mohon segera diperbaiki.",
    fotoUrl: "https://lh3.googleusercontent.com/d/example-photo-id",
    email: "test@radiant-utama.com"
  };
  
  var result = sendReportNotification(testData);
  Logger.log("Test email with photo result: " + result);
  return result;
}

/**
 * =====================================================
 * USER REPORT STATUS EMAIL
 * OPEN / PROGRESS / DONE
 * =====================================================
 */
function getReporterEmail_(reportData) {
  reportData = reportData || {};

  // 1. Prioritas utama: email langsung dari Report/History.
  var directEmail = safeString(
    reportData.email ||
    reportData.Email ||
    reportData.userEmail
  ).trim();

  if (directEmail && directEmail.indexOf("@") > 0) {
    return directEmail;
  }

  // 2. Fallback berdasarkan NIK.
  var nik = safeString(
    reportData.nik ||
    reportData.NIK
  ).trim();

  if (nik) {
    try {
      var userByNik = findUserByNik(nik);
      if (userByNik && userByNik.email) {
        return safeString(userByNik.email).trim();
      }
    } catch (nikErr) {
      Logger.log("[getReporterEmail_] Lookup NIK gagal: " + nikErr.toString());
    }
  }

  // 3. Fallback untuk Report lama yang belum menyimpan Email/NIK:
  // cari user berdasarkan nama Pelapor.
  var reporterName = safeString(
    reportData.nama ||
    reportData.Pelapor ||
    reportData.pelapor ||
    reportData.name
  ).trim().toLowerCase();

  if (reporterName) {
    try {
      var users = getSheetData(SHEET.USERS) || [];

      var matchedUser = users.find(function(user) {
        var candidateName = safeString(
          user.nama ||
          user.name ||
          user.Nama ||
          user.full_name
        ).trim().toLowerCase();

        return candidateName === reporterName;
      });

      if (matchedUser) {
        var matchedEmail = safeString(
          matchedUser.email ||
          matchedUser.Email
        ).trim();

        if (matchedEmail && matchedEmail.indexOf("@") > 0) {
          Logger.log("[getReporterEmail_] Email ditemukan dari nama pelapor: " + matchedEmail);
          return matchedEmail;
        }
      }
    } catch (nameErr) {
      Logger.log("[getReporterEmail_] Lookup nama gagal: " + nameErr.toString());
    }
  }

  Logger.log(
    "[getReporterEmail_] Email tidak ditemukan. NIK=" +
    (nik || "-") +
    ", Nama=" +
    (reporterName || "-")
  );

  return "";
}

function sendReportStatusEmail(reportData, oldStatus, newStatus) {
  try {
    if (!reportData) return false;

    oldStatus = safeString(oldStatus).toUpperCase();
    newStatus = safeString(newStatus).toUpperCase();
    if (["OPEN", "PROGRESS", "DONE"].indexOf(newStatus) === -1) return false;
    if (oldStatus && oldStatus === newStatus) return false;

    var toEmail = getReporterEmail_(reportData);
    if (!toEmail) {
      Logger.log("⚠️ Email pelapor tidak ditemukan untuk " + (reportData.id || reportData.reportId || "-"));
      try { logEmailEventStore_({ timestamp:new Date().toISOString(), module:"report_status", recipient:"", subject:"[BCS] Status "+newStatus, status:"Email Delivery Error", error:"Email pelapor tidak ditemukan", provider:"zimbra-smtp-bridge" }); } catch(_){}
      return false;
    }

    var id = reportData.id || reportData.reportId || "-";
    var nama = reportData.nama || "Pelapor";
    var kategori = reportData.kategori || "-";
    var lokasi = reportData.lokasi || "-";
    var deskripsi = reportData.deskripsi || "-";
    var teknisi = reportData.teknisi || "-";
    var catatan = reportData.catatan || reportData.catatanTeknisi || "-";

    var title = "";
    var intro = "";
    var statusTheme = {
      OPEN: { bg:"#dbeafe", border:"#bfdbfe", color:"#1e40af", dot:"#2563eb" },
      PROGRESS: { bg:"#fef3c7", border:"#fde68a", color:"#92400e", dot:"#d97706" },
      DONE: { bg:"#dcfce7", border:"#bbf7d0", color:"#166534", dot:"#16a34a" }
    }[newStatus] || { bg:"#fef6dc", border:"#ebd082", color:"#8a6109", dot:"#d97706" };

    if (newStatus === "OPEN") {
      title = "Laporan Anda Telah Diterima";
      intro = "Laporan kerusakan Anda berhasil diterima dan menunggu proses penanganan.";
    } else if (newStatus === "PROGRESS") {
      title = "Laporan Anda Sedang Diproses";
      intro = "Status laporan Anda berubah menjadi PROGRESS dan sedang ditangani.";
    } else if (newStatus === "DONE") {
      title = "Perbaikan Telah Selesai";
      intro = "Status laporan Anda berubah menjadi DONE. Proses perbaikan telah selesai.";
    }

    var subject = "[BCS] [" + newStatus + "] [" + id + "] " + kategori + " - " + lokasi;
    var historyUrl = "https://bcs-radiant.vercel.app/user-history?reportId=" + encodeURIComponent(id);
    var appUrl = "https://bcs-radiant.vercel.app";
    var year = String((new Date()).getFullYear());
    var logoCid = "bcsLogo";
    var logoLink = "https://drive.google.com/file/d/1dPxI4jlrC9cUHe80wGvm35pMK2Qlk-ns/view?usp=sharing";

    var safeTitle = safeString(title || "Notifikasi Status Laporan");
    var safeIntro = safeString(intro || "Informasi pembaruan status laporan Anda.");
    var preheader = safeString((intro || "Informasi status laporan") + " - " + (id || "") + " " + (kategori || ""));
    var safeNama = safeString(nama || "-");
    var safeId = safeString(id || "-");
    var safeKategori = safeString(kategori || "-");
    var safeLokasi = safeString(lokasi || "-");
    var safeDeskripsi = safeString(deskripsi || "-");
    var safeTeknisi = safeString(teknisi || "-");
    var safeCatatan = safeString(catatan || "-");
    var safeStatus = safeString(newStatus || "-");

    var detailRow = function(label, value, last) {
      var bd = last ? "" : "border-bottom:1px solid #e2e8f0;";
      return '<tr>' +
        '<td width="36%" class="label-col" style="padding:12px 16px;background-color:#f8fafc;' + bd + 'font-size:12px;font-weight:600;color:#64748b;">' + label + '</td>' +
        '<td class="value-col" style="padding:12px 16px;background-color:#ffffff;' + bd + 'font-size:13px;color:#1e293b;">' + value + '</td>' +
      '</tr>';
    };

    var detailsHtml = '' +
      detailRow('ID Laporan', '<strong style="color:#0f172a;font-family:Consolas,\'Courier New\',monospace;">' + safeId + '</strong>', false) +
      detailRow('Nama Pelapor', '<strong style="color:#0f172a;">' + safeNama + '</strong>', false) +
      detailRow('Kategori Kerusakan', safeKategori, false) +
      detailRow('Lokasi', '<strong style="color:#091f3f;">' + safeLokasi + '</strong>', false) +
      detailRow('Deskripsi Kerusakan', safeDeskripsi, (newStatus === "OPEN" ? true : false));

    if (newStatus !== "OPEN") {
      detailsHtml += detailRow('Teknisi Penanganan', safeTeknisi, (newStatus === "PROGRESS" ? true : false));
    }
    if (newStatus === "DONE") {
      detailsHtml += detailRow('Catatan Penyelesaian', safeCatatan, true);
    }

    var htmlBody = '<!DOCTYPE html>' +
'<html lang="id" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">' +
'<head>' +
  '<meta charset="UTF-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1.0">' +
  '<meta http-equiv="X-UA-Compatible" content="IE=edge">' +
  '<meta name="x-apple-disable-message-reformatting">' +
  '<title>' + safeTitle + '</title>' +
  '<!--[if mso]>' +
  '<noscript><xml><o:OfficeDocumentSettings><o:AllowPNG/><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript>' +
  '<style type="text/css">table, td, div, a { font-family: Arial, Helvetica, sans-serif !important; } .mono-code { font-family: Consolas, "Courier New", monospace !important; }</style>' +
  '<![endif]-->' +
  '<style type="text/css">' +
    'body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }' +
    'table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; border-collapse: collapse; }' +
    'img { -ms-interpolation-mode: bicubic; border: 0; height: auto; line-height: 100%; outline: none; text-decoration: none; }' +
    '@media screen and (max-width: 620px) {' +
      '.email-container { width: 100% !important; max-width: 100% !important; }' +
      '.px-mobile { padding-left: 20px !important; padding-right: 20px !important; }' +
      '.label-col { display:block !important; width: 100% !important; padding-bottom: 4px !important; border-bottom: 0 !important; }' +
      '.value-col { display:block !important; width: 100% !important; padding-top: 0 !important; }' +
    '}' +
  '</style>' +
'</head>' +
'<body style="margin:0;padding:0;background-color:#e9eef5;font-family:\'Segoe UI\',Arial,Helvetica,sans-serif;color:#1e293b;">' +
  '<div style="display:none;font-size:1px;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;mso-hide:all;">' + preheader + '</div>' +
  '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="#e9eef5" style="background-color:#e9eef5;border-collapse:collapse;">' +
    '<tr><td align="center" style="padding:32px 12px;">' +
      '<!--[if mso]><table role="presentation" align="center" border="0" cellpadding="0" cellspacing="0" width="600"><tr><td><![endif]-->' +
      '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="600" bgcolor="#ffffff" class="email-container" style="width:600px;max-width:600px;background-color:#ffffff;border:1px solid #d8e1ec;border-radius:12px;overflow:hidden;border-collapse:collapse;">' +
        '<tr><td height="4" bgcolor="#c8a64b" style="height:4px;line-height:4px;font-size:1px;background-color:#c8a64b;">&nbsp;</td></tr>' +
        '<tr><td bgcolor="#091f3f" class="px-mobile" style="background-color:#091f3f;padding:28px 36px 26px 36px;">' +
          '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">' +
            '<tr>' +
              '<td width="74" valign="middle" style="width:74px;padding-right:16px;">' +
                '<a href="' + safeString(logoLink) + '" target="_blank" style="text-decoration:none;display:inline-block;">' +
                  '<img src="cid:' + safeString(logoCid) + '" width="64" height="64" alt="Logo Building Care System" border="0" style="display:block;width:64px;height:64px;border:1px solid rgba(217,184,95,0.45);border-radius:10px;background-color:#ffffff;outline:none;text-decoration:none;-ms-interpolation-mode:bicubic;">' +
                '</a>' +
              '</td>' +
              '<td valign="middle">' +
                '<div style="font-size:17px;line-height:22px;font-weight:700;letter-spacing:1.4px;color:#ffffff;">BUILDING CARE SYSTEM</div>' +
                '<div style="padding-top:3px;font-size:11px;line-height:16px;font-weight:700;letter-spacing:2.2px;color:#d9b85f;">RADIANT GROUP &nbsp;|&nbsp; DURI</div>' +
              '</td>' +
            '</tr>' +
          '</table>' +
          '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-top:22px;">' +
            '<tr><td style="border-top:1px solid rgba(255,255,255,0.14);padding-top:20px;">' +
              '<div style="font-size:23px;line-height:30px;font-weight:700;letter-spacing:-0.2px;color:#ffffff;">' + safeTitle + '</div>' +
              '<div style="padding-top:6px;font-size:13px;line-height:20px;color:#cbd8ea;">Informasi dan pembaruan status laporan kerusakan Anda.</div>' +
            '</td></tr>' +
          '</table>' +
        '</td></tr>' +
        '<tr><td class="px-mobile" style="padding:32px 36px 24px 36px;background-color:#ffffff;">' +
          '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>' +
            '<td bgcolor="' + statusTheme.bg + '" style="background-color:' + statusTheme.bg + ';border:1px solid ' + statusTheme.border + ';border-radius:999px;padding:6px 14px;font-size:11px;line-height:14px;font-weight:700;letter-spacing:0.9px;color:' + statusTheme.color + ';">&#9679;&nbsp; ' + safeStatus + '</td>' +
          '</tr></table>' +
          '<div style="padding-top:18px;font-size:22px;line-height:29px;font-weight:700;color:#091f3f;letter-spacing:-0.2px;">' + safeTitle + '</div>' +
          '<div style="padding-top:10px;font-size:14px;line-height:23px;color:#475569;">Halo <strong style="color:#0f172a;">' + safeNama + '</strong>,<br>' + safeIntro + '</div>' +
          '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-top:24px;">' +
            '<tr><td bgcolor="#f4f7fb" style="background-color:#f4f7fb;border:1px solid #dbe5f2;border-left:4px solid #0f4c9c;border-radius:8px;padding:16px 20px;">' +
              '<div style="font-size:10px;line-height:14px;font-weight:700;letter-spacing:1.4px;color:#64748b;">KODE LAPORAN</div>' +
              '<div class="mono-code" style="padding-top:5px;font-size:22px;line-height:28px;font-weight:700;letter-spacing:0.6px;color:#0f4c9c;font-family:Consolas,\'Courier New\',monospace;">' + safeId + '</div>' +
            '</td></tr>' +
          '</table>' +
          '<div style="padding-top:28px;padding-bottom:12px;font-size:12px;line-height:18px;font-weight:700;letter-spacing:1.1px;text-transform:uppercase;color:#091f3f;">Detail Laporan</div>' +
          '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">' + detailsHtml + '</table>' +
          '<div style="padding-top:22px;font-size:13px;line-height:21px;color:#64748b;">' + (newStatus === "OPEN" ? "Laporan Anda akan segera diproses oleh tim teknisi. Anda akan mendapatkan notifikasi selanjutnya ketika status laporan berubah menjadi PROGRESS." : newStatus === "PROGRESS" ? "Tim teknisi sedang menangani laporan Anda. Mohon menunggu proses penyelesaian perbaikan." : "Proses perbaikan telah selesai. Jika Anda masih menemukan masalah, silakan buat laporan baru atau hubungi Building Management.") + '</div>' +
          '<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:28px auto 14px auto;">' +
            '<tr><td align="center">' +
              '<!--[if mso]>' +
              '<v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="' + historyUrl + '" style="height:46px;v-text-anchor:middle;width:270px;" arcsize="18%" stroke="f" fillcolor="#0f4c9c">' +
                '<w:anchorlock/>' +
                '<center style="color:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:bold;letter-spacing:0.6px;">LIHAT DETAIL LAPORAN</center>' +
              '</v:roundrect>' +
              '<![endif]-->' +
              '<!--[if !mso]><!-- -->' +
              '<a href="' + historyUrl + '" target="_blank" style="display:inline-block;background-color:#0f4c9c;color:#ffffff;font-family:\'Segoe UI\',Arial,Helvetica,sans-serif;font-size:13px;line-height:18px;font-weight:700;letter-spacing:0.6px;text-decoration:none;padding:14px 28px;border-radius:8px;">LIHAT DETAIL LAPORAN</a>' +
              '<!--<![endif]-->' +
            '</td></tr>' +
          '</table>' +
          '<div style="padding-bottom:6px;text-align:center;font-size:11px;line-height:18px;color:#8793a3;">Tombol tidak berfungsi? Buka: <a href="' + safeString(appUrl) + '" target="_blank" style="color:#0f4c9c;text-decoration:underline;">bcs-radiant.vercel.app</a></div>' +
        '</td></tr>' +
        '<tr><td bgcolor="#091f3f" class="px-mobile" style="background-color:#091f3f;padding:24px 36px;text-align:center;border-top:3px solid #c8a64b;">' +
          '<div style="font-size:13px;line-height:19px;font-weight:700;letter-spacing:1px;color:#ffffff;">BUILDING CARE SYSTEM</div>' +
          '<div style="padding-top:3px;font-size:10px;line-height:16px;letter-spacing:1.8px;color:#d9b85f;">RADIANT GROUP &nbsp;|&nbsp; DURI</div>' +
          '<div style="padding-top:12px;font-size:11px;line-height:17px;color:#b9c9de;">Email ini dikirim secara otomatis oleh sistem BCS. Mohon tidak membalas email ini.</div>' +
          '<div style="padding-top:8px;font-size:11px;line-height:17px;color:#b9c9de;">Powered by <a href="https://api.whatsapp.com/send?phone=6282167472765&amp;text=Haii%20..%F0%9F%91%8B" target="_blank" style="color:#ffffff;text-decoration:none;font-weight:700;">assyaref.dev</a></div>' +
        '</td></tr>' +
      '</table>' +
      '<!--[if mso]></td></tr></table><![endif]-->' +
      '<div style="padding-top:14px;font-size:11px;line-height:16px;color:#7b8a9e;text-align:center;">&copy; ' + safeString(year) + ' Radiant Group. All rights reserved.</div>' +
    '</td></tr>' +
  '</table>' +
'</body>' +
'</html>';

    var plainText = title + "\n\nID: " + id + "\nStatus: " + newStatus + "\nKategori: " + kategori + "\nLokasi: " + lokasi + "\nDeskripsi: " + deskripsi + "\n\nLihat detail: " + historyUrl;

    bcsSendEmail_({
      module: "report_status",
      to: toEmail,
      subject: subject,
      body: plainText,
      htmlBody: htmlBody,
      context: { reportId: id, reporterEmail: toEmail, reporterName: nama, status: newStatus }
    });

    Logger.log("✅ Email status " + newStatus + " terkirim ke " + toEmail);
    return true;

  } catch (err) {
    Logger.log("❌ Gagal kirim email status: " + err.toString());
    try { logEmailEventStore_({ timestamp:new Date().toISOString(), module:"report_status", recipient:String((reportData&& (reportData.email||reportData.Email))||""), subject:"[BCS] Status "+String(newStatus||""), status:"Email Delivery Error", error:String(err).slice(0,500), provider:"zimbra-smtp-bridge" }); } catch(_){ }
    saveError("sendReportStatusEmail", err.toString());
    return false;
  }
}

// =====================================================
// REQUEST OPEN STATUS EMAIL
// Menjadwalkan email OPEN beberapa detik setelah
// email laporan baru dikirim.
// =====================================================
function requestOpenStatusEmail(reportData) {

  if (!reportData || !reportData.reportId) {
    Logger.log("[MAIL] requestOpenStatusEmail gagal: reportData atau reportId kosong");
    return false;
  }

  try {
    var props = PropertiesService.getScriptProperties();

    // Simpan data report dengan prefix agar mudah diidentifikasi
    props.setProperty(
      "OPEN_MAIL_" + reportData.reportId,
      JSON.stringify(reportData)
    );

    // Buat trigger sekali jalan setelah 5 detik
    ScriptApp
      .newTrigger("processQueuedOpenEmail")
      .timeBased()
      .after(5000)     // 5 detik
      .create();

    Logger.log("[MAIL] OPEN Email dijadwalkan untuk Report " + reportData.reportId);
    return true;

  } catch (err) {
    Logger.log("[MAIL] requestOpenStatusEmail error: " + err.toString());
    saveError("requestOpenStatusEmail", err.toString());
    return false;
  }
}

/**
 * =====================================================
 * PROCESS QUEUED OPEN EMAIL
 * Dipanggil otomatis oleh Trigger.
 * =====================================================
 */
function processQueuedOpenEmail() {

  var props = PropertiesService.getScriptProperties();
  var allProps = props.getProperties();
  var processed = 0;

  // Loop semua properti yang diawali "OPEN_MAIL_"
  Object.keys(allProps).forEach(function(key) {

    if (key.indexOf("OPEN_MAIL_") !== 0) return;

    try {
      var reportData = JSON.parse(allProps[key]);

      // Kirim email status OPEN
      sendReportStatusEmail(
        reportData,
        "",           // oldStatus kosong karena ini email pertama
        "OPEN"
      );

      Logger.log("[MAIL] OPEN Email berhasil dikirim : " + reportData.reportId);
      props.deleteProperty(key);
      processed++;

    } catch (err) {
      Logger.log("[MAIL] Gagal proses OPEN email untuk key " + key + ": " + err.toString());
      // Jangan hapus property agar bisa dicoba lagi secara manual jika perlu
    }
  });

  // Hapus trigger yang baru selesai berjalan (semua trigger yang memanggil fungsi ini)
  ScriptApp.getProjectTriggers().forEach(function(trigger) {
    if (trigger.getHandlerFunction() === "processQueuedOpenEmail") {
      ScriptApp.deleteTrigger(trigger);
      Logger.log("[MAIL] Trigger processQueuedOpenEmail dihapus");
    }
  });

  Logger.log("[MAIL] processQueuedOpenEmail selesai. Jumlah email OPEN terkirim: " + processed);
}
