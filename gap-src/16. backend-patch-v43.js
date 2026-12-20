// BCS v4.3 ACTUAL PATCH
// Tempelkan di file Patch_v43.gs pada Google Apps Script.

// Catatan: checkAuth() didefinisikan tunggal di Auth.js (header-map).
function updateWorkOrder(data) {
  try {
    data = data || {};
    var auth = checkAuth(data.token);
    if (!auth.success) return failed(auth.message);
    if (!data.id) return failed("ID Work Order diperlukan");

    var list = getSheetData(SHEET.WORK_ORDERS) || [];
    var old = list.find(function(w){return String(w.id)===String(data.id);});
    if (!old) return failed("Work Order tidak ditemukan");

    var patch = {
      title:data.title !== undefined ? data.title : old.title,
      description:data.description !== undefined ? data.description : old.description,
      category_id:data.category_id !== undefined ? data.category_id : old.category_id,
      priority:data.priority !== undefined ? data.priority : old.priority,
      assigned_to:data.assigned_to !== undefined ? data.assigned_to : old.assigned_to,
      location:data.location !== undefined ? data.location : old.location,
      floor:data.floor !== undefined ? data.floor : old.floor,
      scheduled_date:data.scheduled_date !== undefined ? data.scheduled_date : old.scheduled_date,
      notes:data.notes !== undefined ? data.notes : old.notes,
      is_emergency:data.is_emergency !== undefined ? (data.is_emergency ? "TRUE":"FALSE") : old.is_emergency,
      updated_at:now()
    };

    if (data.status && data.status !== old.status) {
      patch.status = data.status;
      addRow(SHEET.WO_TIMELINE,{id:generateId(),work_order_id:data.id,status:data.status,
        notes:"Status diubah dari "+old.status+" ke "+data.status+" oleh "+auth.user.name,
        user_id:auth.user.id,created_at:now()});
    }

    updateRow(SHEET.WORK_ORDERS,data.id,patch);

    // Sinkronkan Report hanya ketika status WO benar-benar berubah.
    if (data.status && String(data.status).toLowerCase() !== String(old.status).toLowerCase()) {
      syncReportStatusFromWO_({
        id: old.id,
        wo_number: old.wo_number,
        report_id: old.report_id,
        assigned_to: patch.assigned_to,
        notes: patch.notes
      }, data.status, auth.user.email);
    }

    saveActivity(
      auth.user.email,
      "UPDATE_WO",
      "Work Order",
      "WO " + (old.wo_number || data.id) + " diperbarui"
    );
    return success(patch,"Work Order berhasil diperbarui");
  } catch(err) {
    saveError("updateWorkOrder_v43",err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

function getWOStats(data) {
  var list = getSheetData(SHEET.WORK_ORDERS) || [];
  function count(s){return list.filter(function(w){return w.status===s;}).length;}
  return success({total:list.length,open:count("open"),assigned:count("assigned"),
    in_progress:count("in_progress"),pending_parts:count("pending_parts"),
    completed:count("completed"),cancelled:count("cancelled")});
}
