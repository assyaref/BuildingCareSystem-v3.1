// BCS v4.3 ACTUAL PATCH
// Tempelkan di file Patch_v43.gs pada Google Apps Script.

function checkAuth(token) {
  try {
    token = String(token || "").trim();
    if (!token) return {success:false,message:"Token diperlukan",user:null};

    var sh = getSessionSheet();
    var rows = sh.getDataRange().getValues();
    var email = "";

    for (var i=1; i<rows.length; i++) {
      if (String(rows[i][2]) === token && String(rows[i][7]).toUpperCase() === "ACTIVE") {
        email = String(rows[i][1] || "").trim();
        sh.getRange(i+1, 5).setValue(now());
        break;
      }
    }

    if (!email) return {success:false,message:"Token tidak valid atau session expired",user:null};

    var u = findUserByEmail(email);
    if (!u) return {success:false,message:"User session tidak ditemukan",user:null};

    return {success:true,message:"Authenticated",user:{
      id:u.email,email:u.email,nik:u.nik,name:u.nama,nama:u.nama,role:u.role
    }};
  } catch(err) {
    saveError("checkAuth_v43", err.toString());
    return {success:false,message:err.toString(),user:null};
  }
}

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
    return failed(err.toString());
  }
}

function getWOStats(data) {
  var list = getSheetData(SHEET.WORK_ORDERS) || [];
  function count(s){return list.filter(function(w){return w.status===s;}).length;}
  return success({total:list.length,open:count("open"),assigned:count("assigned"),
    in_progress:count("in_progress"),pending_parts:count("pending_parts"),
    completed:count("completed"),cancelled:count("cancelled")});
}
