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
// FINAL MAIL TRANSPORT
// GmailApp utama, MailApp sebagai fallback otomatis.
// Mendukung inlineImages (CID) dan attachments.
// =====================================================
function bcsSendEmail_(options) {
  if (!options || !options.to || String(options.to).indexOf("@") === -1) {
    throw new Error("Alamat tujuan email tidak valid: " + (options && options.to));
  }

  var senderName = options.name || options.senderName || "Building Care System";
  var senderEmail = options.from || options.senderEmail || "";
  var replyTo = options.replyTo || "building.management-duri@radiant-utama.com";

  var needsBcsLogo = !!(options.useBcsLogo || (options.htmlBody && String(options.htmlBody).indexOf("cid:" + BCS_LOGO_CID_) > -1));
  var gmailOptions;

  if (needsBcsLogo && !(options.inlineImages && options.inlineImages[BCS_LOGO_CID_])) {
    gmailOptions = bcsBuildInlineLogoOptions_(options);
    gmailOptions.name = senderName;
    gmailOptions.replyTo = replyTo;
    if (options.cc) gmailOptions.cc = options.cc;
    if (senderEmail) gmailOptions.from = String(senderEmail).trim();
  } else {
    gmailOptions = {
      htmlBody: options.htmlBody || "",
      name: senderName,
      replyTo: replyTo
    };
    if (options.cc) gmailOptions.cc = options.cc;
    if (senderEmail) gmailOptions.from = String(senderEmail).trim();
    if (options.inlineImages) gmailOptions.inlineImages = options.inlineImages;
    if (options.attachments) gmailOptions.attachments = options.attachments;
  }

  // Diagnostic log (penting untuk audit Outlook CID)
  try {
    var html = String(gmailOptions.htmlBody || "");
    var hasCid = html.indexOf("cid:" + BCS_LOGO_CID_) > -1;
    var imgKeys = gmailOptions.inlineImages ? Object.keys(gmailOptions.inlineImages) : [];
    var logoKey = !!(gmailOptions.inlineImages && gmailOptions.inlineImages[BCS_LOGO_CID_]);
    var logoMeta = "none";
    if (logoKey) {
      var b = gmailOptions.inlineImages[BCS_LOGO_CID_];
      logoMeta = String(b.getContentType && b.getContentType() || "?") + ":" + String((b.getBytes && b.getBytes().length) || 0) + "b";
    }
    Logger.log("[MAIL][CID] needsLogo=" + needsBcsLogo + ", hasCidInHtml=" + hasCid + ", hasLogoInlineKey=" + logoKey + ", inlineKeys=[" + imgKeys.join(",") + "], logo=" + logoMeta);
    if (hasCid && !logoKey) Logger.log("[MAIL][CID][WARN] HTML punya cid:" + BCS_LOGO_CID_ + " tapi inlineImages key TIDAK ADA. Outlook akan broken image.");
  } catch (diagErr) {
    Logger.log("[MAIL][CID] diag error: " + diagErr.toString());
  }

  function sendViaGmail(opts) {
    GmailApp.sendEmail(
      String(options.to).trim(),
      String(options.subject || "[BCS] Notification"),
      String(options.body || "Building Care System Notification"),
      opts
    );
  }

  try {
    try {
      sendViaGmail(gmailOptions);
      Logger.log("[MAIL][GMAIL_OK] FROM=" + (senderEmail || "default") + " TO=" + options.to + " | SUBJECT=" + options.subject);
      return true;
    } catch (fromErr) {
      if (!gmailOptions.from) throw fromErr;
      Logger.log("[MAIL][GMAIL_FROM_FAIL] " + fromErr.toString() + " | retry tanpa alamat pengirim custom");
      // PENTING: clone dari gmailOptions (yang sudah berisi inlineImages/logo), bukan dari options mentah.
      var retryOptions = {
        htmlBody: gmailOptions.htmlBody || "",
        name: senderName,
        replyTo: replyTo
      };
      if (gmailOptions.cc) retryOptions.cc = gmailOptions.cc;
      if (gmailOptions.inlineImages) retryOptions.inlineImages = gmailOptions.inlineImages;
      if (gmailOptions.attachments) retryOptions.attachments = gmailOptions.attachments;
      try {
        var rk = retryOptions.inlineImages ? Object.keys(retryOptions.inlineImages) : [];
        Logger.log("[MAIL][RETRY] inlineKeys=[" + rk.join(",") + "], hasCid=" + (String(retryOptions.htmlBody||"").indexOf("cid:"+BCS_LOGO_CID_)>-1));
      } catch(_re){}
      sendViaGmail(retryOptions);
      Logger.log("[MAIL][GMAIL_OK_FALLBACK_FROM] TO=" + options.to + " | SUBJECT=" + options.subject);
      return true;
    }
  } catch (gmailErr) {
    Logger.log("[MAIL][GMAIL_FAIL] " + gmailErr.toString());

    // PENTING: clone dari gmailOptions agar inlineImages CID tidak hilang saat fallback.
    var mailOptions = {
      to: String(options.to).trim(),
      subject: String(options.subject || "[BCS] Notification"),
      body: String(options.body || "Building Care System Notification"),
      htmlBody: gmailOptions.htmlBody || options.htmlBody || "",
      name: senderName,
      replyTo: replyTo
    };

    if (gmailOptions.cc) mailOptions.cc = gmailOptions.cc;
    else if (options.cc) mailOptions.cc = options.cc;
    if (gmailOptions.inlineImages) mailOptions.inlineImages = gmailOptions.inlineImages;
    else if (options.inlineImages) mailOptions.inlineImages = options.inlineImages;
    if (gmailOptions.attachments) mailOptions.attachments = gmailOptions.attachments;
    else if (options.attachments) mailOptions.attachments = options.attachments;
    try {
      var mk = mailOptions.inlineImages ? Object.keys(mailOptions.inlineImages) : [];
      Logger.log("[MAIL][MAILAPP_FALLBACK] inlineKeys=[" + mk.join(",") + "], hasCid=" + (String(mailOptions.htmlBody||"").indexOf("cid:"+BCS_LOGO_CID_)>-1));
    } catch(_me){}

    MailApp.sendEmail(mailOptions);
    Logger.log("[MAIL][MAILAPP_OK] TO=" + options.to + " | SUBJECT=" + options.subject);
    return true;
  }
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

    // ROUTING KHUSUS LAPORAN KERUSAKAN BARU
    // Jangan bergantung pada CONFIG agar tidak salah alamat / kosong.
    var toEmail = "building.management-duri@radiant-utama.com";
    var subject = generateEmailSubject(reportData);
    var htmlBody = generateEmailHTML(reportData);
    var plainText = generateEmailPlainText(reportData);

    // 🔥 Konfigurasi display name & CC
    var fromName = "Building Care System";
    var fromDisplay = fromName + " <bcs.duri@bcs.com>";
    var replyTo = "building.management-duri@radiant-utama.com";

    // 🔥 Daftar CC
    var ccList = [
      "muhammad.fakhriyadi@radiant-utama.com",
      "ga-duri@radiant-utama.com"
    ];

    Logger.log("Mengirim email dari: " + fromDisplay);
    Logger.log("Ke: " + toEmail);
    Logger.log("CC: " + ccList.join(", "));
    Logger.log("Subject: " + subject);

    if (!toEmail || toEmail.indexOf("@") === -1) {
      throw new Error("Alamat TO laporan kerusakan tidak valid: " + toEmail);
    }

    // EMAIL LAPORAN KERUSAKAN BARU:
    // TO  = Building Management
    // CC  = Muhammad Fakhriyadi + GA Duri
    bcsSendEmail_({
      to: toEmail,
      subject: subject,
      body: plainText,
      htmlBody: htmlBody,
      cc: ccList.join(","),
      replyTo: replyTo
    });

    Logger.log("✅ Email terkirim dengan display name: " + fromDisplay + " dan CC");
    try {
      saveEmailLog(reportData, toEmail, subject, ccList);
    } catch (logErr) {
      Logger.log("[MAIL] Email terkirim, tetapi saveEmailLog gagal: " + logErr.toString());
    }
    return true;

  } catch (err) {
    Logger.log("❌ Gagal kirim email: " + err.toString());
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

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Laporan Kerusakan Baru</title>
</head>
<body style="margin: 0; padding: 20px; font-family: 'Segoe UI', Arial, Helvetica, sans-serif; background: #e8ecf1;">

  <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background: #e8ecf1; padding: 30px 0;">
    <tr>
      <td align="center">
        
        <table cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width: 620px; background: #ffffff; border-radius: 16px; border: 4px solid #1e5eff; box-shadow: 0 8px 40px rgba(0,0,0,0.12);">
          
          <tr>
            <td style="background: #1e5eff; padding: 30px 36px 26px; border-radius: 12px 12px 0 0;">
              <table cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td style="color: #ffffff; font-size: 22px; font-weight: 700; letter-spacing: 1px;">
                    BUILDING CARE SYSTEM
                  </td>
                  <td align="right" style="color: rgba(255,255,255,0.8); font-size: 12px; font-weight: 500;">
                    #${id}
                  </td>
                </tr>
                <tr>
                  <td colspan="2" style="color: rgba(255,255,255,0.9); font-size: 15px; font-weight: 400; padding-top: 4px;">
                    LAPORAN KERUSAKAN BARU MASUK
                  </td>
                </tr>
              </table>
            </td>
          </tr>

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

    // Jangan kirim ulang bila status tidak berubah, kecuali OPEN saat laporan baru dibuat.
    if (oldStatus && oldStatus === newStatus) return false;

    var toEmail = getReporterEmail_(reportData);
    if (!toEmail) {
      Logger.log("⚠️ Email pelapor tidak ditemukan untuk " + (reportData.id || reportData.reportId || "-"));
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
    var badgeColor = "#2563eb";
    var badgeBg = "#dbeafe";

    if (newStatus === "OPEN") {
      title = "Laporan Anda Telah Diterima";
      intro = "Laporan kerusakan Anda berhasil diterima dan menunggu proses penanganan.";
    } else if (newStatus === "PROGRESS") {
      title = "Laporan Anda Sedang Diproses";
      intro = "Status laporan Anda berubah menjadi PROGRESS dan sedang ditangani.";
      badgeColor = "#d97706";
      badgeBg = "#fef3c7";
    } else if (newStatus === "DONE") {
      title = "Perbaikan Telah Selesai";
      intro = "Status laporan Anda berubah menjadi DONE. Proses perbaikan telah selesai.";
      badgeColor = "#16a34a";
      badgeBg = "#dcfce7";
    }

    var subject = "[BCS] [" + newStatus + "] [" + id + "] " + kategori + " - " + lokasi;
    var historyUrl = "https://bcs-radiant.vercel.app/user-history?reportId=" + encodeURIComponent(id);

    var htmlBody =
      '<div style="font-family:Arial,sans-serif;background:#f4f7fb;padding:24px">' +
        '<div style="max-width:620px;margin:auto;background:#fff;border-radius:18px;overflow:hidden;border:1px solid #e5e7eb">' +
          '<div style="background:#1e5eff;color:#fff;padding:24px">' +
            '<div style="font-size:12px;opacity:.85">BUILDING CARE SYSTEM</div>' +
            '<h2 style="margin:6px 0 0">' + title + '</h2>' +
          '</div>' +
          '<div style="padding:24px;color:#334155">' +
            '<p>Hai <b>' + nama + '</b>,</p>' +
            '<p>' + intro + '</p>' +
            '<div style="margin:18px 0">' +
              '<span style="display:inline-block;padding:7px 12px;border-radius:999px;background:' + badgeBg + ';color:' + badgeColor + ';font-weight:700">' + newStatus + '</span>' +
            '</div>' +
            '<table style="width:100%;border-collapse:collapse;font-size:14px">' +
              '<tr><td style="padding:8px 0;color:#64748b;width:145px">ID Laporan</td><td><b>' + id + '</b></td></tr>' +
              '<tr><td style="padding:8px 0;color:#64748b">Kategori</td><td>' + kategori + '</td></tr>' +
              '<tr><td style="padding:8px 0;color:#64748b">Lokasi</td><td>' + lokasi + '</td></tr>' +
              '<tr><td style="padding:8px 0;color:#64748b">Deskripsi</td><td>' + deskripsi + '</td></tr>' +
              (newStatus !== "OPEN" ? '<tr><td style="padding:8px 0;color:#64748b">Teknisi</td><td>' + teknisi + '</td></tr>' : '') +
              (newStatus === "DONE" ? '<tr><td style="padding:8px 0;color:#64748b">Catatan</td><td>' + catatan + '</td></tr>' : '') +
            '</table>' +
            '<div style="margin-top:24px">' +
              '<a href="' + historyUrl + '" style="display:inline-block;background:#1e5eff;color:#fff;text-decoration:none;padding:12px 18px;border-radius:10px;font-weight:700">Lihat Detail Laporan</a>' +
            '</div>' +
          '</div>' +
          '<div style="padding:16px 24px;background:#f8fafc;color:#94a3b8;font-size:12px">System developed by <a href="https://api.whatsapp.com/send?phone=6282167472765&text=Haii%20..%F0%9F%91%8B" target="_blank" style="color:#1e5eff;text-decoration:none;font-weight:700">assyaref.dev</a></div>' +
        '</div>' +
      '</div>';

    var plainText =
      title + "\n\n" +
      "ID: " + id + "\n" +
      "Status: " + newStatus + "\n" +
      "Kategori: " + kategori + "\n" +
      "Lokasi: " + lokasi + "\n" +
      "Deskripsi: " + deskripsi + "\n\n" +
      "Lihat detail: " + historyUrl;

    // EMAIL STATUS OPEN / PROGRESS / DONE:
    // TO hanya user/pelapor, management masuk sebagai CC.
    var statusCc = [
      "building.management-duri@radiant-utama.com",
      "muhammad.fakhriyadi@radiant-utama.com",
      "ga-duri@radiant-utama.com"
    ].join(",");

    bcsSendEmail_({
      to: toEmail,
      subject: subject,
      body: plainText,
      htmlBody: htmlBody,
      cc: statusCc,
      replyTo: "building.management-duri@radiant-utama.com"
    });

    try {
      saveActivity(
        "SYSTEM",
        "EMAIL_STATUS_" + newStatus,
        "Email Notification",
        "Email status " + newStatus +
        " dikirim ke user " + toEmail +
        " (CC: " + statusCc + ")" +
        " | Report: " + id
      );
    } catch (activityErr) {
      Logger.log("[MAIL] Email status terkirim, tetapi saveActivity gagal: " + activityErr.toString());
    }

    Logger.log("✅ Email status " + newStatus + " terkirim ke " + toEmail);
    return true;

  } catch (err) {
    Logger.log("❌ Gagal kirim email status: " + err.toString());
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