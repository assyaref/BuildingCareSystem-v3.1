// =====================================================
// REPORT MODULE - FINAL
// Building Care System Enterprise v4.1
// Radiant Group Duri
// =====================================================

"use strict";

// =====================================================
// SAVE REPORT - Dengan header mapping & Prioritas
// =====================================================
function saveReport(data) {
  try {
    Logger.log("[saveReport] START");
    if (!data) return failed("Data report tidak ditemukan.");

    var required = ["nama", "departemen", "lokasi", "kategori", "deskripsi"];
    for (var i = 0; i < required.length; i++) {
      if (!data[required[i]]) {
        return failed(required[i] + " wajib diisi.");
      }
    }

    var sh = getSheet(SHEET.REPORT);
    var headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];

    var createdAt = now();
    var reportId = "BCS-" + Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyyMMdd-HHmmss");
    Logger.log("[saveReport] Report ID: " + reportId);

    var photoUrl = "";
    var uploadedPhotoUrl = data.photoUrl || "";
    if (!uploadedPhotoUrl && data.photo && /^https?:\/\//i.test(String(data.photo))) {
      uploadedPhotoUrl = String(data.photo);
    }
    if (uploadedPhotoUrl) {
      photoUrl = uploadedPhotoUrl;
      Logger.log("[saveReport] Memakai URL foto yang sudah diupload: " + photoUrl);
    } else if (data.photo && data.photo.trim() !== "") {
      try {
        var upload = uploadPhoto(data.photo, data.filename);
        if (!upload.success) {
          return failed("Upload foto gagal: " + upload.message);
        }
        photoUrl = upload.url;
        Logger.log("[saveReport] Foto berhasil diupload: " + photoUrl);
      } catch (uploadErr) {
        saveError("saveReport.uploadPhoto", uploadErr.toString()); return failed("Upload foto gagal. Silakan coba lagi.");
      }
    }

    var record = {
      "ID": reportId,
      "Tanggal": createdAt,
      "Pelapor": data.nama || "",
      "Email": data.email || "",
      "NIK": data.nik || "",
      "Departemen": data.departemen || "",
      "Lokasi": data.lokasi || "",
      "Kategori": data.kategori || "",
      "Prioritas": data.prioritas || "NORMAL",
      "Deskripsi": data.deskripsi || "",
      "Foto": photoUrl,
      "Status": "OPEN",
      "Last Update": createdAt,
      "Teknisi": "",
      "Catatan Teknisi": "",
      "Tgl Selesai": "",
      "Durasi": "",
      "SLA": "",
      "Score": "",
      "WO Number": "",
      "Approved By": "",
      "Approval Date": "",
      "Approval Status": "",
      "Before Photo": "",
      "After Photo": "",
      "Latitude": "",
      "Longitude": ""
    };

    var rowData = headers.map(function(h) {
      return record[h] || "";
    });

    sh.appendRow(rowData);
    SpreadsheetApp.flush();

    // PUSH OPEN ke Admin / General Affair
    try {
      var openPushResult = sendReportPush_({
        id: reportId,
        nik: data.nik || "",
        email: data.email || "",
        nama: data.nama || "",
        lokasi: data.lokasi || "",
        kategori: data.kategori || ""
      }, "OPEN");

      Logger.log("[saveReport] PUSH OPEN: " + JSON.stringify(openPushResult));
    } catch (pushOpenErr) {
      Logger.log("[saveReport] PUSH OPEN gagal: " + pushOpenErr.toString());
    }

    // 1. Email laporan baru ke Management
    try {
      Logger.log("[saveReport] MULAI kirim email laporan baru ke management");
      var managementEmailSent = sendReportNotification({
        reportId: reportId,
        createdAt: createdAt,
        nama: data.nama || "",
        nik: data.nik || "",
        departemen: data.departemen || "",
        lokasi: data.lokasi || "",
        kategori: data.kategori || "",
        prioritas: data.prioritas || "NORMAL",
        deskripsi: data.deskripsi || "",
        fotoUrl: photoUrl,
        email: data.email || ""
      });

      Logger.log(
        managementEmailSent
          ? "[saveReport] Email laporan baru terkirim ke management."
          : "[saveReport] Email laporan baru GAGAL / tidak terkirim."
      );
    } catch (emailErr) {
      Logger.log("[saveReport] Email notification failed: " + emailErr);
    }

    // =====================================================
    // REQUEST EMAIL STATUS OPEN (dijadwalkan via Email.gs)
    // =====================================================
    try {
      Logger.log("[saveReport] Queue OPEN Email via requestOpenStatusEmail");
      
      requestOpenStatusEmail({
        id          : reportId,
        reportId    : reportId,
        email       : data.email || "",
        nik         : data.nik || "",
        nama        : data.nama || "",
        kategori    : data.kategori || "",
        lokasi      : data.lokasi || "",
        deskripsi   : data.deskripsi || "",
        teknisi     : "",
        catatan     : ""
      });

      Logger.log("[saveReport] OPEN Email berhasil dijadwalkan.");
    } catch (queueErr) {
      Logger.log("[saveReport] Gagal menjadwalkan OPEN Email: " + queueErr.toString());
      // Tetap lanjutkan, jangan sampai gagal total
    }

    return success({
      reportId: reportId,
      status: "OPEN",
      createdAt: createdAt,
      photoUrl: photoUrl
    }, "Report berhasil disimpan");

  } catch (err) {
    Logger.log("[saveReport] ERROR: " + err.toString());
    saveError("saveReport()", err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

// =====================================================
// GET REPORTS
// =====================================================
function getReports() {
  try {
    const sh = getSheet(SHEET.REPORT);
    const rows = sh.getDataRange().getValues();

    if (rows.length <= 1) {
      return success({ reports: [], total: 0 });
    }

    const headers = rows[0];
    const reports = rows.slice(1).map(row => {
      const obj = {};
      headers.forEach((h, i) => {
        obj[h] = row[i];
      });

      let sla = "OPEN";
      const tglLapor = obj["Tanggal"] ? new Date(obj["Tanggal"]) : null;
      const tglSelesai = obj["Tgl Selesai"] ? new Date(obj["Tgl Selesai"]) : null;
      if (tglLapor && tglSelesai) {
        const diffHour = (tglSelesai - tglLapor) / 3600000;
        if (diffHour <= 4) sla = "FAST";
        else if (diffHour <= 24) sla = "NORMAL";
        else sla = "LATE";
      }

      return {
        id: obj["ID"] || "",
        tanggal: obj["Tanggal"] ? formatDate(obj["Tanggal"]) : "",
        nama: obj["Pelapor"] || "",
        departemen: obj["Departemen"] || "",
        lokasi: obj["Lokasi"] || "",
        kategori: obj["Kategori"] || "",
        prioritas: obj["Prioritas"] || "NORMAL",
        deskripsi: obj["Deskripsi"] || "",
        foto: obj["Foto"] || "",
        status: obj["Status"] || CONFIG.STATUS.OPEN,
        teknisi: obj["Teknisi"] || "",
        tglSelesai: obj["Tgl Selesai"] ? formatDate(obj["Tgl Selesai"]) : "",
        catatanTeknisi: obj["Catatan Teknisi"] || "",
        durasi: obj["Durasi"] || "",
        sla: sla,
        score: parseFloat(obj["Score"]) || 0,
        workOrder: obj["WO Number"] || "",
        approvedBy: obj["Approved By"] || "",
        approvalDate: obj["Approval Date"] ? formatDate(obj["Approval Date"]) : "",
        approvalStatus: obj["Approval Status"] || "",
        afterPhoto: obj["After Photo"] || ""
      };
    });

    reports.sort((a, b) => {
      return new Date(b.tanggal.replace(" ", "T")) - new Date(a.tanggal.replace(" ", "T"));
    });

    return success({
      reports: reports,
      total: reports.length,
      summary: {
        total: reports.length,
        open: reports.filter(x => x.status === CONFIG.STATUS.OPEN).length,
        progress: reports.filter(x => x.status === CONFIG.STATUS.PROGRESS).length,
        done: reports.filter(x => x.status === CONFIG.STATUS.DONE).length,
        fast: reports.filter(x => x.sla === "FAST").length,
        normal: reports.filter(x => x.sla === "NORMAL").length,
        late: reports.filter(x => x.sla === "LATE").length
      }
    });

  } catch (err) {
    saveError("getReports()", err.stack || err.toString());
    return failed("Gagal mengambil data laporan.");
  }
}

function getReport(data) {
  return getReports();
}

// =====================================================
// GET TECHNICIAN KPI
// =====================================================
function getTechnicianKPI() {
  try {
    const response = getReports();
    if (!response.success) return response;

    const reports = response.data.reports || [];
    const teknisiMap = {};

    reports.forEach(r => {
      if (r.status === CONFIG.STATUS.DONE && r.teknisi) {
        if (!teknisiMap[r.teknisi]) {
          teknisiMap[r.teknisi] = {
            nama: r.teknisi,
            total: 0,
            fast: 0,
            normal: 0,
            late: 0,
            totalScore: 0
          };
        }
        teknisiMap[r.teknisi].total++;
        teknisiMap[r.teknisi].totalScore += Number(r.score || 0);
        if (r.sla === "FAST") teknisiMap[r.teknisi].fast++;
        else if (r.sla === "NORMAL") teknisiMap[r.teknisi].normal++;
        else if (r.sla === "LATE") teknisiMap[r.teknisi].late++;
      }
    });

    const ranking = Object.values(teknisiMap)
      .map(x => ({
        nama: x.nama,
        total: x.total,
        fast: x.fast,
        normal: x.normal,
        late: x.late,
        averageScore: x.total > 0 ? Math.round(x.totalScore / x.total) : 0
      }))
      .sort((a, b) => b.averageScore - a.averageScore);

    return success({ teknisi: ranking });

  } catch (err) {
    saveError("getTechnicianKPI()", err.stack || err.toString());
    return failed("Gagal mengambil KPI Teknisi.");
  }
}

// =====================================================
// UPDATE REPORT - FINAL SINGLE EMAIL TRIGGER
// History menjadi satu-satunya pemicu email perubahan status.
// =====================================================
function updateReport(data) {
  try {
    if (!data || !data.id) {
      return failed("ID laporan kosong.");
    }

    var sh = getSheet(SHEET.REPORT);
    var rows = sh.getDataRange().getValues();

    if (!rows || rows.length <= 1) {
      return failed("Data laporan kosong.");
    }

    var headers = rows[0];

    function col(name) {
      var idx = headers.indexOf(name);
      return idx >= 0 ? idx + 1 : 0;
    }

    function rowValue(sourceRow, name) {
      var idx = headers.indexOf(name);
      return idx >= 0 ? sourceRow[idx] : "";
    }

    function setIfColumn(rowNumber, name, value) {
      var column = col(name);
      if (column > 0) {
        sh.getRange(rowNumber, column).setValue(value);
      }
    }

    for (var i = 1; i < rows.length; i++) {
      var sourceRow = rows[i];
      var reportId = safeString(rowValue(sourceRow, "ID"));

      if (reportId === safeString(data.id)) {
        var row = i + 1;

        var oldStatus = safeString(
          rowValue(sourceRow, "Status") || CONFIG.STATUS.OPEN
        ).toUpperCase().trim();

        var newStatus = safeString(
          data.status || oldStatus
        ).toUpperCase().trim();

        var allowedStatus = ["OPEN", "PROGRESS", "DONE"];
        if (allowedStatus.indexOf(newStatus) === -1) {
          return failed("Status tidak valid: " + newStatus);
        }

        var oldTeknisi = safeString(rowValue(sourceRow, "Teknisi"));
        var oldCatatan = safeString(rowValue(sourceRow, "Catatan Teknisi"));

        var teknisi = data.teknisi !== undefined
          ? safeString(data.teknisi)
          : oldTeknisi;

        var catatan = data.catatan !== undefined
          ? safeString(data.catatan)
          : oldCatatan;

        setIfColumn(row, "Status", newStatus);
        setIfColumn(row, "Teknisi", teknisi);
        setIfColumn(row, "Catatan Teknisi", catatan);
        setIfColumn(row, "Last Update", now());

        var tglLaporRaw = rowValue(sourceRow, "Tanggal");
        var tglLapor = tglLaporRaw ? new Date(tglLaporRaw) : null;

        if (newStatus === CONFIG.STATUS.DONE || newStatus === "DONE") {
          var tglSelesaiRaw = rowValue(sourceRow, "Tgl Selesai");
          var tglSelesai = tglSelesaiRaw
            ? new Date(tglSelesaiRaw)
            : new Date();

          if (!tglSelesaiRaw) {
            setIfColumn(row, "Tgl Selesai", tglSelesai);
          }

          if (tglLapor && !isNaN(tglLapor.getTime()) && !isNaN(tglSelesai.getTime())) {
            var diffMs = Math.max(0, tglSelesai.getTime() - tglLapor.getTime());
            var totalMenit = Math.floor(diffMs / 60000);
            var hari = Math.floor(totalMenit / 1440);
            var jam = Math.floor((totalMenit % 1440) / 60);
            var menit = totalMenit % 60;

            var durasiParts = [];
            if (hari > 0) durasiParts.push(hari + " Hari");
            if (jam > 0) durasiParts.push(jam + " Jam");
            durasiParts.push(menit + " Menit");

            setIfColumn(row, "Durasi", durasiParts.join(" "));

            var diffHour = diffMs / 3600000;
            var sla = "LATE";
            var score = 50;

            if (diffHour <= 4) {
              sla = "FAST";
              score = 100;
            } else if (diffHour <= 24) {
              sla = "NORMAL";
              score = 80;
            }

            setIfColumn(row, "SLA", sla);
            setIfColumn(row, "Score", score);
          }
        }

        SpreadsheetApp.flush();

        saveActivity(
          teknisi || "SYSTEM",
          "UPDATE_REPORT",
          "Report",
          "Laporan " + data.id + " berubah dari " + oldStatus + " ke " + newStatus
        );

        var emailTriggered = false;

        // Hanya History/updateReport yang mengirim email perubahan status.
        // Tidak mengirim jika status sebenarnya tidak berubah.
        if (oldStatus !== newStatus) {

          // PUSH PROGRESS / DONE ke pelapor
          try {
            var statusPushResult = sendReportPush_({
              id: reportId,
              nik: safeString(rowValue(sourceRow, "NIK")),
              email: safeString(rowValue(sourceRow, "Email")),
              nama: safeString(
                rowValue(sourceRow, "Pelapor") ||
                rowValue(sourceRow, "Nama")
              ),
              lokasi: safeString(rowValue(sourceRow, "Lokasi")),
              kategori: safeString(rowValue(sourceRow, "Kategori")),
              teknisi: teknisi,
              catatan: catatan
            }, newStatus);

            Logger.log(
              "[updateReport] PUSH " + newStatus + ": " +
              JSON.stringify(statusPushResult)
            );
          } catch (statusPushErr) {
            Logger.log("[updateReport] Status push failed: " + statusPushErr.toString());
          }

          try {
            emailTriggered = sendReportStatusEmail({
              id: reportId,
              reportId: reportId,
              email: safeString(rowValue(sourceRow, "Email")),
              nik: safeString(rowValue(sourceRow, "NIK")),
              nama: safeString(
                rowValue(sourceRow, "Pelapor") ||
                rowValue(sourceRow, "Nama")
              ),
              kategori: safeString(rowValue(sourceRow, "Kategori")),
              lokasi: safeString(rowValue(sourceRow, "Lokasi")),
              deskripsi: safeString(rowValue(sourceRow, "Deskripsi")),
              teknisi: teknisi,
              catatan: catatan,
              catatanTeknisi: catatan
            }, oldStatus, newStatus) !== false;

            Logger.log(
              emailTriggered
                ? "[updateReport] Email status terkirim: " + oldStatus + " -> " + newStatus
                : "[updateReport] Email status tidak terkirim."
            );
          } catch (statusEmailErr) {
            Logger.log("[updateReport] Status email failed: " + statusEmailErr.toString());
          }
        }

        return success({
          id: reportId,
          oldStatus: oldStatus,
          status: newStatus,
          emailTriggered: emailTriggered
        }, "Status berhasil diperbarui.");
      }
    }

    return failed("Laporan tidak ditemukan.");

  } catch (err) {
    saveError("updateReport()", err.stack || err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

// =====================================================
// GET SLA ANALYTICS
// =====================================================
function getSLAAnalytics() {
  try {
    const response = getReports();
    if (!response.success) return response;
    const reports = response.data.reports;
    const totalDone = reports.filter(r => r.status === CONFIG.STATUS.DONE).length;
    const fast = reports.filter(r => r.sla === "FAST").length;
    const normal = reports.filter(r => r.sla === "NORMAL").length;
    const late = reports.filter(r => r.sla === "LATE").length;

    return success({
      total: totalDone,
      fast, normal, late,
      fastPercent: totalDone ? Math.round(fast / totalDone * 100) : 0,
      normalPercent: totalDone ? Math.round(normal / totalDone * 100) : 0,
      latePercent: totalDone ? Math.round(late / totalDone * 100) : 0
    });
  } catch (err) {
    saveError("getSLAAnalytics()", err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

// =====================================================
// UPLOAD AFTER PHOTO
// =====================================================
function uploadAfterPhoto(data) {
  try {
    if (!data.id || !data.photo) return failed("Data tidak lengkap.");
    const sh = getSheet(SHEET.REPORT);
    const rows = sh.getDataRange().getValues();
    const headers = rows[0];

    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) == String(data.id)) {
        const upload = uploadPhoto(data.photo, data.filename);
        if (!upload.success) return upload;
        sh.getRange(i + 1, headers.indexOf("After Photo") + 1).setValue(upload.url);
        SpreadsheetApp.flush();
        return success({ afterPhoto: upload.url });
      }
    }
    return failed("Report tidak ditemukan.");
  } catch (err) {
    saveError("uploadAfterPhoto()", err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

// =====================================================
// GET NOTIFICATIONS
// =====================================================
function getNotifications() {
  try {
    const response = getReports();
    if (!response.success) return response;
    const reports = response.data.reports;
    return success({
      pendingApproval: reports.filter(r => r.approvalStatus === "PENDING").length,
      lateReport: reports.filter(r => r.sla === "LATE").length,
      openReport: reports.filter(r => r.status === CONFIG.STATUS.OPEN).length,
      progressReport: reports.filter(r => r.status === CONFIG.STATUS.PROGRESS).length
    });
  } catch (err) {
    saveError("getNotifications()", err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

// =====================================================
// GET MY TASK (untuk teknisi)
// =====================================================
function getMyTask(teknisi) {
  try {
    const response = getReports();
    if (!response.success) return response;
    const reports = response.data.reports.filter(r =>
      r.teknisi === teknisi && r.status !== CONFIG.STATUS.DONE
    );
    return success({ reports: reports, total: reports.length });
  } catch (err) {
    saveError("getMyTask()", err.toString());
    return failed("Gagal mengambil task teknisi.");
  }
}

// =====================================================
// GET MY WORK ORDER
// =====================================================
function getMyWorkOrder(teknisi) {
  try {
    const response = getReports();
    if (!response.success) return response;
    const workOrders = response.data.reports.filter(r =>
      r.teknisi === teknisi && r.workOrder
    );
    return success({ workOrders: workOrders, total: workOrders.length });
  } catch (err) {
    saveError("getMyWorkOrder()", err.toString());
    return failed("Gagal mengambil Work Order.");
  }
}