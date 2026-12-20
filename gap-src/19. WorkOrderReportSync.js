/**
 * Sinkronisasi status Work Order ke Report.
 *
 * Alur:
 * Report baru       -> Report OPEN
 * WO dibuat         -> WO OPEN, Report tetap OPEN
 * WO progress       -> Report PROGRESS
 * WO completed/done -> Report DONE
 *
 * updateReport() akan mengirim email status hanya jika status Report berubah.
 */
function syncReportStatusFromWO_(workOrder, woStatus, actorEmail) {
  try {
    if (!workOrder || !workOrder.report_id) return { success: true, skipped: true };

    var normalized = safeString(woStatus).toUpperCase();
    var reportStatus = "";

    if (normalized === "PROGRESS" || normalized === "IN_PROGRESS" || normalized === "IN PROGRESS") {
      reportStatus = "PROGRESS";
    } else if (normalized === "DONE" || normalized === "COMPLETED" || normalized === "COMPLETE") {
      reportStatus = "DONE";
    } else {
      // WO OPEN tidak mengubah Report. Report tetap OPEN.
      return { success: true, skipped: true };
    }

    var result = updateReport({
      id: workOrder.report_id,
      status: reportStatus,
      teknisi: workOrder.assigned_to || actorEmail || "SYSTEM",
      catatan: workOrder.notes || ("Status diperbarui otomatis dari WO " + (workOrder.wo_number || workOrder.id))
    });

    Logger.log("[WO->REPORT] " + workOrder.report_id + " => " + reportStatus);
    return result;

  } catch (err) {
    saveError("syncReportStatusFromWO_", err.stack || err.toString());
    return { success: false, message: SERVER_ERROR_MESSAGE_ };
  }
}
