// =====================================================
// APPROVAL MODULE v4.2
// Report approval + Budget approval
// Radiant Group Duri
// =====================================================

"use strict";

// ========== REPORT APPROVAL (LAMA) ==========
function approveReport(data) {
  try {
    var approvalAuth = checkAdminAccess_(data || {});
    if (!approvalAuth || !approvalAuth.success) return approvalAuth || failed("Unauthorized");

    if (!data || !data.id) return failed("ID laporan kosong.");
    const sh = getSheet(SHEET.REPORT);
    const rows = sh.getDataRange().getValues();
    const headers = rows[0];

    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) == String(data.id)) {
        const row = i + 1;
        sh.getRange(row, headers.indexOf("Approved By") + 1).setValue(safeString(data.approvedBy));
        sh.getRange(row, headers.indexOf("Approval Date") + 1).setValue(new Date());
        sh.getRange(row, headers.indexOf("Approval Status") + 1).setValue("APPROVED");
        SpreadsheetApp.flush();
        saveActivity(data.approvedBy, "APPROVE_REPORT", data.id);
        return success({}, "Report berhasil diapprove.");
      }
    }
    return failed("Report tidak ditemukan.");
  } catch (err) {
    saveError("approveReport()", err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

function rejectReport(data) {
  try {
    var approvalAuth = checkAdminAccess_(data || {});
    if (!approvalAuth || !approvalAuth.success) return approvalAuth || failed("Unauthorized");

    if (!data || !data.id) return failed("ID laporan kosong.");
    const sh = getSheet(SHEET.REPORT);
    const rows = sh.getDataRange().getValues();
    const headers = rows[0];

    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) == String(data.id)) {
        const row = i + 1;
        sh.getRange(row, headers.indexOf("Approved By") + 1).setValue(safeString(data.approvedBy));
        sh.getRange(row, headers.indexOf("Approval Date") + 1).setValue(new Date());
        sh.getRange(row, headers.indexOf("Approval Status") + 1).setValue("REJECTED");
        SpreadsheetApp.flush();
        saveActivity(data.approvedBy, "REJECT_REPORT", data.id);
        return success({}, "Report ditolak.");
      }
    }
    return failed("Report tidak ditemukan.");
  } catch (err) {
    saveError("rejectReport()", err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

function getPendingApproval(data) {
  try {
    var approvalAuth = checkAdminAccess_(data || {});
    if (!approvalAuth || !approvalAuth.success) return approvalAuth || failed("Unauthorized");

    const response = getReports();
    if (!response.success) return response;
    const reports = response.data.reports;
    const pending = reports.filter(r => r.status === CONFIG.STATUS.DONE && r.approvalStatus === "PENDING");
    return success({ reports: pending, total: pending.length });
  } catch (err) {
    saveError("getPendingApproval()", err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

// ========== BUDGET APPROVAL (BARU) ==========
// Fungsi-fungsi ini sebenarnya sudah ada di Budget.gs,
// tapi kita export ulang di sini agar router bisa memanggilnya.
// Atau bisa langsung panggil dari Budget.gs di router.
// Untuk memudahkan, kita buat wrapper.

function getPendingBudgetApprovalsWrapper(data) {
  return getPendingBudgetApprovals(data);
}

function approveBudgetWrapper(data) {
  return approveBudget(data);
}

function rejectBudgetWrapper(data) {
  return rejectBudget(data);
}
