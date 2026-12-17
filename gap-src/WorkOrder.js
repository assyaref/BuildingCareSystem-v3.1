// =====================================================
// WORK ORDER MODULE v4.3 FINAL SYNC FIX
// Menggunakan sheet WORK_ORDER (bukan REPORT)
// Radiant Group Duri
// =====================================================

"use strict";

/**
 * GET WORK ORDERS - FINAL v4.3
 * Sheet: WORK_ORDER
 */
function getWorkOrders(data) {
  try {
    data = data || {};

    var workOrders = getSheetData(SHEET.WORK_ORDERS) || [];
    var costMap = buildWorkOrderCostMap_();

    var result = workOrders.map(function(wo) {

      // Normalisasi kategori
      var categoryValue = String(
        wo.category_id ||
        wo.category ||
        ""
      ).trim();

      // Bersihkan data lama yang sempat tersimpan "undefined"
      if (
        categoryValue.toLowerCase() === "undefined" ||
        categoryValue.toLowerCase() === "null"
      ) {
        categoryValue = "";
      }

      // Normalisasi emergency
      var emergencyValue =
        wo.is_emergency === true ||
        String(wo.is_emergency).toUpperCase() === "TRUE";

      return {
        id: wo.id || "",

        report_id: wo.report_id || "",

        wo_number: wo.wo_number || wo.id || "",

        title: wo.title || "",

        // Penting: kirim dua field agar kompatibel
        category_id: categoryValue,
        category: categoryValue,

        priority: String(
          wo.priority || "medium"
        ).toLowerCase(),

        description: wo.description || "",

        location: wo.location || "",

        floor: wo.floor || "",

        status: String(
          wo.status || "open"
        ).toLowerCase(),

        assigned_to: wo.assigned_to || "",

        scheduled_date: wo.scheduled_date || "",

        is_emergency: emergencyValue,

        notes: wo.notes || "",

        created_by: wo.created_by || "",

        created_at: wo.created_at || "",

        updated_at: wo.updated_at || "",

        completed_date:
          wo.completed_date ||
          wo.completed_at ||
          "",

        total_biaya: costMap[String(wo.id)]
          ? Number(costMap[String(wo.id)].total_biaya || 0)
          : 0,

        total_item_biaya: costMap[String(wo.id)]
          ? Number(costMap[String(wo.id)].total_item_biaya || 0)
          : 0
      };
    });

    // Data terbaru tampil paling atas
    result.sort(function(a, b) {
      var dateA = new Date(a.created_at).getTime() || 0;
      var dateB = new Date(b.created_at).getTime() || 0;

      return dateB - dateA;
    });

    return success(
      result,
      result.length + " Work Order ditemukan"
    );

  } catch (err) {

    saveError(
      "getWorkOrders",
      err.toString()
    );

    return failed(
      "Gagal mengambil Work Order: " +
      err.toString()
    );
  }
}

function getWorkOrder(data) {
  try {
    var id = data.id;
    if (!id) return failed('ID Work Order diperlukan');

    var woList = getSheetData(SHEET.WORK_ORDERS) || [];
    var w = woList.find(function(item) { return item.id == id; });
    if (!w) return failed('Work Order tidak ditemukan');

    var reports = getSheetData(SHEET.REPORT) || [];
    var users = getSheetData(SHEET.USERS) || [];
    var categories = getSheetData(SHEET.WO_CATEGORIES) || [];
    var timeline = getSheetData(SHEET.WO_TIMELINE) || [];

    var report = reports.find(function(r) { return r.id == w.report_id; });
    var assigned = users.find(function(u) { return u.id == w.assigned_to; });
    var category = categories.find(function(c) { return c.id == w.category_id; });
    var woTimeline = timeline
      .filter(function(t) { return t.work_order_id == id; })
      .sort(function(a, b) { return new Date(a.created_at) - new Date(b.created_at); });

    var costResponse = getWorkOrderCosts({ work_order_id: id });
    var summaryResponse = getWorkOrderCostSummary({ work_order_id: id });

    var costs = costResponse && costResponse.success
      ? (costResponse.data.costs || [])
      : [];

    var costSummary = summaryResponse && summaryResponse.success
      ? summaryResponse.data
      : {
          material: 0,
          jasa: 0,
          transport: 0,
          sewa: 0,
          lainnya: 0,
          total_biaya: 0,
          total_item: 0
        };

    var result = {
      id: w.id,
      wo_number: w.wo_number || '',
      report_id: w.report_id || '',
      title: w.title || (report ? report.deskripsi : '') || '-',
      description: w.description || '',
      category: category ? category.name : '-',
      category_id: w.category_id || '',
      priority: w.priority || 'medium',
      status: w.status || 'open',
      assigned_to: assigned ? assigned.nama : '-',
      assigned_to_id: w.assigned_to || '',
      location: w.location || '',
      floor: w.floor || '',
      scheduled_date: w.scheduled_date || '',
      completed_date: w.completed_date || '',
      created_at: w.created_at || '',
      updated_at: w.updated_at || '',
      is_emergency: w.is_emergency === 'TRUE' || w.is_emergency === true,
      notes: w.notes || '',
      timeline: woTimeline,
      costs: costs,
      cost_summary: costSummary,
      total_biaya: Number(costSummary.total_biaya || 0),
      total_item_biaya: Number(costSummary.total_item || costs.length || 0)
    };

    return success(result);

  } catch (err) {
    saveError("getWorkOrder", err.toString());
    return failed(err.toString());
  }
}

function createWorkOrder(data) {
  try {
    var auth = checkAuth(data.token);
    if (!auth.success) return failed(auth.message);

    var required = ['title', 'description', 'category_id'];
    for (var i = 0; i < required.length; i++) {
      if (!data[required[i]]) {
        return failed('Field ' + required[i] + ' wajib diisi');
      }
    }

    var nowStr = now();
    var reportId = data.report_id || '';

    var newWO = {
      id: generateId(),
      wo_number: generateWO(),
      report_id: reportId,
      title: data.title,
      description: data.description,
      category_id: data.category_id,
      priority: data.priority || 'medium',
      status: data.status || 'open',
      assigned_to: data.assigned_to || '',
      location: data.location || '',
      floor: data.floor || '',
      scheduled_date: data.scheduled_date || '',
      is_emergency: data.is_emergency ? 'TRUE' : 'FALSE',
      notes: data.notes || '',
      created_at: nowStr,
      updated_at: nowStr,
      created_by: auth.user.id
    };

    addRow(SHEET.WORK_ORDERS, newWO);

    addRow(SHEET.WO_TIMELINE, {
      id: generateId(),
      work_order_id: newWO.id,
      status: 'open',
      notes: 'Work Order dibuat oleh ' + (auth.user.name || 'System'),
      user_id: auth.user.id,
      created_at: nowStr
    });

    // Sinkronkan status awal WO ke Report.
    // open -> OPEN, assigned/in_progress/pending_parts -> PROGRESS, completed -> DONE.
    syncReportStatusFromWO_({
      id: newWO.id,
      wo_number: newWO.wo_number,
      report_id: newWO.report_id,
      assigned_to: newWO.assigned_to,
      notes: newWO.notes
    }, newWO.status, auth.user.email);

    saveActivity(auth.user.email, "CREATE_WO", "Work Order", "WO " + newWO.wo_number + " dibuat dari Report " + (reportId || "-"));

    return success(newWO, 'Work Order berhasil dibuat');

  } catch (err) {
    saveError("createWorkOrder", err.toString());
    return failed(err.toString());
  }
}

function updateWorkOrder(data) {
  try {
    data = data || {};
    var auth = checkAuth(data.token);
    if (!auth.success) return failed(auth.message);
    if (!data.id) return failed("ID Work Order diperlukan");

    var woList = getSheetData(SHEET.WORK_ORDERS) || [];
    var existing = woList.find(function(w) {
      return String(w.id) === String(data.id);
    });
    if (!existing) return failed("Work Order tidak ditemukan");

    var oldStatus = String(existing.status || "open").toLowerCase();
    var newStatus = String(
      data.status !== undefined ? data.status : oldStatus
    ).toLowerCase();

    var updateData = {
      id: data.id,
      title: data.title !== undefined ? data.title : existing.title,
      description: data.description !== undefined ? data.description : existing.description,
      category_id: data.category_id !== undefined ? data.category_id : existing.category_id,
      priority: data.priority !== undefined ? data.priority : existing.priority,
      assigned_to: data.assigned_to !== undefined ? data.assigned_to : existing.assigned_to,
      location: data.location !== undefined ? data.location : existing.location,
      floor: data.floor !== undefined ? data.floor : existing.floor,
      scheduled_date: data.scheduled_date !== undefined ? data.scheduled_date : existing.scheduled_date,
      notes: data.notes !== undefined ? data.notes : existing.notes,
      is_emergency: data.is_emergency !== undefined
        ? (data.is_emergency ? "TRUE" : "FALSE")
        : existing.is_emergency,
      status: newStatus,
      updated_at: now()
    };

    updateRow(SHEET.WORK_ORDERS, data.id, updateData);

    if (newStatus !== oldStatus) {
      addRow(SHEET.WO_TIMELINE, {
        id: generateId(),
        work_order_id: data.id,
        status: newStatus,
        notes: "Status diubah dari " + oldStatus + " ke " + newStatus +
          " oleh " + (auth.user.name || "System"),
        user_id: auth.user.id,
        created_at: now()
      });

    }

    // SELALU sinkronkan status WO -> Report, bukan hanya saat status WO berubah.
    // Ini juga memperbaiki data lama yang sudah berstatus Assigned/In Progress/Pending Parts
    // tetapi History masih OPEN akibat mapping versi sebelumnya.
    syncReportStatusFromWO_({
      id: existing.id,
      wo_number: existing.wo_number,
      report_id: existing.report_id,
      assigned_to: updateData.assigned_to,
      notes: updateData.notes
    }, newStatus, auth.user.email);

    saveActivity(
      auth.user.email,
      "UPDATE_WO",
      "Work Order",
      "WO " + (existing.wo_number || data.id) + " diperbarui"
    );

    return success(updateData, "Work Order berhasil diperbarui");

  } catch (err) {
    saveError("updateWorkOrder", err.toString());
    return failed(err.toString());
  }
}

function deleteWorkOrder(data) {
  try {
    var auth = checkAuth(data.token);
    if (!auth.success) return failed(auth.message);

    if (!data.id) return failed('ID Work Order diperlukan');

    var woList = getSheetData(SHEET.WORK_ORDERS) || [];
    var w = woList.find(function(item) { return item.id == data.id; });
    if (!w) return failed('Work Order tidak ditemukan');

    var deletedCosts = deleteWorkOrderCostsByWO_(data.id);

    deleteRow(SHEET.WORK_ORDERS, data.id);

    var timeline = getSheetData(SHEET.WO_TIMELINE) || [];
    var timelineIds = timeline.filter(function(t) { return t.work_order_id == data.id; }).map(function(t) { return t.id; });
    timelineIds.forEach(function(id) {
      try { deleteRow(SHEET.WO_TIMELINE, id); } catch (e) {}
    });

    saveActivity(auth.user.email, "DELETE_WO", "WO " + w.wo_number + " dihapus");

    return success({
      id: data.id,
      deleted_costs: deletedCosts
    }, 'Work Order berhasil dihapus');

  } catch (err) {
    saveError("deleteWorkOrder", err.toString());
    return failed(err.toString());
  }
}

function completeWorkOrder(data) {
  try {
    var auth = checkAuth(data.token);
    if (!auth.success) return failed(auth.message);

    if (!data.id) return failed('ID Work Order diperlukan');

    var woList = getSheetData(SHEET.WORK_ORDERS) || [];
    var existing = woList.find(function(w) { return String(w.id) === String(data.id); });
    if (!existing) return failed('Work Order tidak ditemukan');

    var nowStr = now();
    updateRow(SHEET.WORK_ORDERS, data.id, {
      status: 'completed',
      completed_date: nowStr,
      updated_at: nowStr
    });

    addRow(SHEET.WO_TIMELINE, {
      id: generateId(),
      work_order_id: data.id,
      status: 'completed',
      notes: 'Work Order selesai oleh ' + (auth.user.name || 'System'),
      user_id: auth.user.id,
      created_at: nowStr
    });

    // WO selesai -> Report DONE -> email DONE ke user + CC management.
    syncReportStatusFromWO_({
      id: existing.id,
      wo_number: existing.wo_number,
      report_id: existing.report_id,
      assigned_to: existing.assigned_to,
      notes: data.notes || existing.notes || "Work Order selesai"
    }, "completed", auth.user.email);

    saveActivity(
      auth.user.email,
      "COMPLETE_WO",
      "Work Order",
      "WO " + (existing.wo_number || data.id) + " selesai"
    );

    return success(null, 'Work Order selesai dan status Report disinkronkan');

  } catch (err) {
    saveError("completeWorkOrder", err.toString());
    return failed(err.toString());
  }
}

function getWOCategories(data) {
  try {
    var categories = getSheetData(SHEET.WO_CATEGORIES) || [];
    var active = categories.filter(function(c) { return c.is_active !== 'FALSE'; });
    return success(active);
  } catch (err) {
    saveError("getWOCategories", err.toString());
    return failed(err.toString());
  }
}

function getTechnicians(data) {
  try {
    var users = getSheetData(SHEET.USERS) || [];
    var techs = users.filter(function(u) {
      var role = (u.role || '').toUpperCase();
      return role === 'TECHNICIAN' || role === 'SUPERVISOR' || role === 'TEKNISI';
    });
    return success(techs);
  } catch (err) {
    saveError("getTechnicians", err.toString());
    return failed(err.toString());
  }
}

function getWOStats(data) {
  try {
    var woList = getSheetData(SHEET.WORK_ORDERS) || [];

    var costMap = buildWorkOrderCostMap_();

    var totalBiaya = Object.keys(costMap).reduce(function(sum, woId) {
      return sum + Number(costMap[woId].total_biaya || 0);
    }, 0);

    var totalItemBiaya = Object.keys(costMap).reduce(function(sum, woId) {
      return sum + Number(costMap[woId].total_item_biaya || 0);
    }, 0);

    var stats = {
      total: woList.length,
      open: woList.filter(function(w) { return String(w.status).toLowerCase() === 'open'; }).length,
      assigned: woList.filter(function(w) { return String(w.status).toLowerCase() === 'assigned'; }).length,
      in_progress: woList.filter(function(w) { return String(w.status).toLowerCase() === 'in_progress'; }).length,
      pending_parts: woList.filter(function(w) { return String(w.status).toLowerCase() === 'pending_parts'; }).length,
      completed: woList.filter(function(w) { return String(w.status).toLowerCase() === 'completed'; }).length,
      cancelled: woList.filter(function(w) { return String(w.status).toLowerCase() === 'cancelled'; }).length,
      critical: woList.filter(function(w) { return String(w.priority).toLowerCase() === 'critical'; }).length,
      total_biaya: totalBiaya,
      total_item_biaya: totalItemBiaya
    };

    return success(stats);

  } catch (err) {
    saveError("getWOStats", err.toString());
    return failed(err.toString());
  }
}


/**
 * Sinkronisasi status Work Order ke Report.
 *
 * PENTING:
 * WO TIDAK mengirim email langsung.
 * Semua perubahan status diteruskan ke updateReport().
 * Dengan demikian Report/History menjadi satu-satunya pemicu email.
 *
 * Mapping:
 * open                        -> OPEN
 * assigned / in_progress /
 * pending_parts                -> PROGRESS
 * completed                    -> DONE
 * cancelled                    -> tidak mengubah Report
 */
function syncReportStatusFromWO_(woData, woStatus, actorEmail) {
  try {
    woData = woData || {};

    var reportId = String(woData.report_id || "").trim();
    if (!reportId) {
      Logger.log("[WO SYNC] WO tidak memiliki report_id. Sinkronisasi dilewati.");
      return false;
    }

    var statusMap = {
      open: "OPEN",
      assigned: "PROGRESS",
      in_progress: "PROGRESS",
      pending_parts: "PROGRESS",
      completed: "DONE"
    };

    var normalizedWOStatus = String(woStatus || "").toLowerCase().trim();
    var reportStatus = statusMap[normalizedWOStatus];

    if (!reportStatus) {
      Logger.log("[WO SYNC] Status " + normalizedWOStatus + " tidak mengubah Report.");
      return false;
    }

    // Ambil status Report saat ini untuk mencegah proses yang tidak perlu.
    var reports = getSheetData(SHEET.REPORT) || [];
    var report = reports.find(function(r) {
      return String(r.id || r.reportId || r.report_id || "").trim() === reportId;
    });

    if (!report) {
      Logger.log("[WO SYNC] Report " + reportId + " tidak ditemukan.");
      return false;
    }

    var oldReportStatus = String(
      report.status || report.Status || ""
    ).toUpperCase().trim();

    if (oldReportStatus === reportStatus) {
      Logger.log(
        "[WO SYNC] Report " + reportId +
        " sudah berstatus " + reportStatus +
        ". Tidak ada email duplikat."
      );
      return true;
    }

    // SATU-SATUNYA jalur perubahan status Report.
    // updateReport() yang menyimpan status dan memicu email History.
    var result = updateReport({
      id: reportId,
      status: reportStatus,
      teknisi: woData.assigned_to || report.teknisi || report.Teknisi || "",
      catatan: woData.notes ||
        report.catatanTeknisi ||
        report["Catatan Teknisi"] ||
        ""
    });

    if (!result || !result.success) {
      Logger.log(
        "[WO SYNC] Gagal update Report " + reportId + ": " +
        (result && result.message ? result.message : "Unknown error")
      );
      return false;
    }

    saveActivity(
      actorEmail || "SYSTEM",
      "SYNC_WO_REPORT",
      "Work Order",
      "WO mengubah Report " + reportId +
      " dari " + (oldReportStatus || "-") +
      " ke " + reportStatus
    );

    Logger.log(
      "[WO SYNC] Berhasil: " + reportId +
      " " + oldReportStatus + " -> " + reportStatus
    );

    return true;

  } catch (err) {
    saveError("syncReportStatusFromWO_", err.toString());
    Logger.log("[WO SYNC] ERROR: " + err.toString());
    return false;
  }
}

// =====================================================
// WORK ORDER COST MODULE v4.3 FINAL
// Sheet: WO_COSTS
// Header:
// id | work_order_id | kategori | deskripsi | qty |
// harga_satuan | subtotal | vendor | bukti_url |
// catatan | created_by | created_at | updated_at
// =====================================================

function normalizeWOCostCategory_(value) {
  var v = String(value || "").trim().toUpperCase();

  if (v === "MATERIAL / SPAREPART" || v === "MATERIAL/SPAREPART" || v === "SPAREPART") {
    return "MATERIAL";
  }
  if (v === "JASA / SERVICE" || v === "SERVICE") {
    return "JASA";
  }
  if (v === "TRANSPORTASI") {
    return "TRANSPORT";
  }
  if (v === "RENTAL") {
    return "SEWA";
  }
  if (v === "OTHER" || v === "LAIN-LAIN") {
    return "LAINNYA";
  }

  return v || "LAINNYA";
}

function getWorkOrderCosts(data) {
  try {
    data = data || {};

    var woId = String(
      data.work_order_id ||
      data.workOrderId ||
      data.wo_id ||
      data.id ||
      ""
    ).trim();

    if (!woId) {
      return failed("ID Work Order diperlukan.");
    }

    var rows = getSheetData(SHEET.WO_COSTS) || [];

    var costs = rows
      .filter(function(item) {
        return String(item.work_order_id || "").trim() === woId;
      })
      .map(function(item) {
        var qty = safeNumber(item.qty);
        var harga = safeNumber(item.harga_satuan);
        var subtotal = safeNumber(item.subtotal);

        if (!subtotal && qty && harga) {
          subtotal = qty * harga;
        }

        return {
          id: item.id || "",
          work_order_id: item.work_order_id || "",
          kategori: normalizeWOCostCategory_(item.kategori),
          deskripsi: item.deskripsi || "",
          qty: qty,
          harga_satuan: harga,
          subtotal: subtotal,
          vendor: item.vendor || "",
          bukti_url: item.bukti_url || "",
          catatan: item.catatan || "",
          created_by: item.created_by || "",
          created_at: item.created_at || "",
          updated_at: item.updated_at || ""
        };
      })
      .sort(function(a, b) {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });

    var total = costs.reduce(function(sum, item) {
      return sum + safeNumber(item.subtotal);
    }, 0);

    return success({
      costs: costs,
      total: costs.length,
      total_biaya: total
    });

  } catch (err) {
    saveError("getWorkOrderCosts", err.stack || err.toString());
    return failed("Gagal mengambil biaya Work Order: " + err.toString());
  }
}

function getWorkOrderCostSummary(data) {
  try {
    var response = getWorkOrderCosts(data);
    if (!response.success) return response;

    var costs = response.data.costs || [];

    var summary = {
      material: 0,
      jasa: 0,
      transport: 0,
      sewa: 0,
      lainnya: 0,
      total_biaya: 0,
      total_item: costs.length
    };

    costs.forEach(function(item) {
      var subtotal = safeNumber(item.subtotal);
      var kategori = normalizeWOCostCategory_(item.kategori);

      if (kategori === "MATERIAL") summary.material += subtotal;
      else if (kategori === "JASA") summary.jasa += subtotal;
      else if (kategori === "TRANSPORT") summary.transport += subtotal;
      else if (kategori === "SEWA") summary.sewa += subtotal;
      else summary.lainnya += subtotal;

      summary.total_biaya += subtotal;
    });

    return success(summary);

  } catch (err) {
    saveError("getWorkOrderCostSummary", err.stack || err.toString());
    return failed("Gagal menghitung ringkasan biaya: " + err.toString());
  }
}

function saveWorkOrderCost(data) {
  try {
    data = data || {};

    var auth = checkAuth(data.token);
    if (!auth.success) return failed(auth.message);

    var woId = String(
      data.work_order_id ||
      data.workOrderId ||
      data.wo_id ||
      ""
    ).trim();

    if (!woId) return failed("ID Work Order diperlukan.");
    if (!String(data.deskripsi || "").trim()) return failed("Deskripsi biaya wajib diisi.");

    var woList = getSheetData(SHEET.WORK_ORDERS) || [];
    var wo = woList.find(function(item) {
      return String(item.id || "").trim() === woId;
    });

    if (!wo) return failed("Work Order tidak ditemukan.");

    var qty = safeNumber(data.qty);
    var hargaSatuan = safeNumber(data.harga_satuan);

    if (qty <= 0) return failed("Qty harus lebih dari 0.");
    if (hargaSatuan < 0) return failed("Harga satuan tidak valid.");

    var subtotal = qty * hargaSatuan;
    var nowStr = now();

    var item = {
      id: "WOC-" + Utilities.getUuid(),
      work_order_id: woId,
      kategori: normalizeWOCostCategory_(data.kategori),
      deskripsi: safeString(data.deskripsi),
      qty: qty,
      harga_satuan: hargaSatuan,
      subtotal: subtotal,
      vendor: safeString(data.vendor),
      bukti_url: safeString(data.bukti_url),
      catatan: safeString(data.catatan),
      created_by: auth.user.email || auth.user.id || "SYSTEM",
      created_at: nowStr,
      updated_at: nowStr
    };

    addRow(SHEET.WO_COSTS, item);

    saveActivity(
      auth.user.email || "SYSTEM",
      "CREATE_WO_COST",
      "Work Order",
      "Biaya Rp " + subtotal + " ditambahkan ke WO " + (wo.wo_number || woId)
    );

    return success({
      cost: item,
      summary: getWorkOrderCostSummary({ work_order_id: woId }).data
    }, "Biaya Work Order berhasil ditambahkan.");

  } catch (err) {
    saveError("saveWorkOrderCost", err.stack || err.toString());
    return failed("Gagal menyimpan biaya Work Order: " + err.toString());
  }
}

// Alias agar bisa dipanggil langsung jika diperlukan.
function createWorkOrderCost(data) {
  return saveWorkOrderCost(data);
}

function updateWorkOrderCost(data) {
  try {
    data = data || {};

    var auth = checkAuth(data.token);
    if (!auth.success) return failed(auth.message);

    if (!data.id) return failed("ID biaya diperlukan.");

    var costs = getSheetData(SHEET.WO_COSTS) || [];
    var existing = costs.find(function(item) {
      return String(item.id || "") === String(data.id);
    });

    if (!existing) return failed("Data biaya tidak ditemukan.");

    var qty = data.qty !== undefined ? safeNumber(data.qty) : safeNumber(existing.qty);
    var hargaSatuan = data.harga_satuan !== undefined
      ? safeNumber(data.harga_satuan)
      : safeNumber(existing.harga_satuan);

    if (qty <= 0) return failed("Qty harus lebih dari 0.");
    if (hargaSatuan < 0) return failed("Harga satuan tidak valid.");

    var updateData = {
      kategori: data.kategori !== undefined
        ? normalizeWOCostCategory_(data.kategori)
        : normalizeWOCostCategory_(existing.kategori),
      deskripsi: data.deskripsi !== undefined ? safeString(data.deskripsi) : existing.deskripsi,
      qty: qty,
      harga_satuan: hargaSatuan,
      subtotal: qty * hargaSatuan,
      vendor: data.vendor !== undefined ? safeString(data.vendor) : existing.vendor,
      bukti_url: data.bukti_url !== undefined ? safeString(data.bukti_url) : existing.bukti_url,
      catatan: data.catatan !== undefined ? safeString(data.catatan) : existing.catatan,
      updated_at: now()
    };

    updateRow(SHEET.WO_COSTS, data.id, updateData);

    saveActivity(
      auth.user.email || "SYSTEM",
      "UPDATE_WO_COST",
      "Work Order",
      "Biaya " + data.id + " diperbarui"
    );

    return success({
      id: data.id,
      work_order_id: existing.work_order_id,
      summary: getWorkOrderCostSummary({
        work_order_id: existing.work_order_id
      }).data
    }, "Biaya Work Order berhasil diperbarui.");

  } catch (err) {
    saveError("updateWorkOrderCost", err.stack || err.toString());
    return failed("Gagal memperbarui biaya Work Order: " + err.toString());
  }
}

function deleteWorkOrderCost(data) {
  try {
    data = data || {};

    var auth = checkAuth(data.token);
    if (!auth.success) return failed(auth.message);

    if (!data.id) return failed("ID biaya diperlukan.");

    var costs = getSheetData(SHEET.WO_COSTS) || [];
    var existing = costs.find(function(item) {
      return String(item.id || "") === String(data.id);
    });

    if (!existing) return failed("Data biaya tidak ditemukan.");

    deleteRow(SHEET.WO_COSTS, data.id);

    saveActivity(
      auth.user.email || "SYSTEM",
      "DELETE_WO_COST",
      "Work Order",
      "Biaya " + data.id + " dihapus"
    );

    return success({
      id: data.id,
      work_order_id: existing.work_order_id,
      summary: getWorkOrderCostSummary({
        work_order_id: existing.work_order_id
      }).data
    }, "Biaya Work Order berhasil dihapus.");

  } catch (err) {
    saveError("deleteWorkOrderCost", err.stack || err.toString());
    return failed("Gagal menghapus biaya Work Order: " + err.toString());
  }
}

function buildWorkOrderCostMap_() {
  var rows = getSheetData(SHEET.WO_COSTS) || [];
  var map = {};

  rows.forEach(function(item) {
    var woId = String(item.work_order_id || "").trim();
    if (!woId) return;

    if (!map[woId]) {
      map[woId] = {
        total_biaya: 0,
        total_item_biaya: 0
      };
    }

    var subtotal = safeNumber(item.subtotal);
    if (!subtotal) {
      subtotal = safeNumber(item.qty) * safeNumber(item.harga_satuan);
    }

    map[woId].total_biaya += subtotal;
    map[woId].total_item_biaya += 1;
  });

  return map;
}

function deleteWorkOrderCostsByWO_(workOrderId) {
  var sheet = getSheet(SHEET.WO_COSTS);
  var values = sheet.getDataRange().getValues();

  if (values.length <= 1) return 0;

  var headers = values[0].map(function(h) {
    return String(h || "").trim().toLowerCase();
  });

  var woIndex = headers.indexOf("work_order_id");
  if (woIndex < 0) {
    throw new Error("Header work_order_id tidak ditemukan di WO_COSTS.");
  }

  var deleted = 0;

  for (var i = values.length - 1; i >= 1; i--) {
    if (String(values[i][woIndex] || "").trim() === String(workOrderId).trim()) {
      sheet.deleteRow(i + 1);
      deleted++;
    }
  }

  return deleted;
}

