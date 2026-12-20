// =====================================================
// BUDGET MODULE v4.2
// Berbasis WORK_ORDER, dengan status approval
// Radiant Group Duri
// =====================================================

"use strict";

/**
 * GET BUDGETS - FINAL v4.3
 * Join: BUDGET → WORK_ORDER
 */
function getBudgets(data) {
  try {
    data = data || {};

    var budgets = getSheetData(SHEET.BUDGETS) || [];
    var workOrders = getSheetData(SHEET.WORK_ORDERS) || [];

    // Buat index WO agar pencarian cepat
    var woMap = {};

    workOrders.forEach(function(wo) {
      if (wo.id) {
        woMap[String(wo.id).trim()] = wo;
      }
    });

    var result = budgets.map(function(budget) {

      var woId = String(
        budget.wo_id || ""
      ).trim();

      var wo = woMap[woId] || {};

      // Parse items jika tersimpan sebagai JSON string
      var items = [];

      if (Array.isArray(budget.items)) {
        items = budget.items;
      } else if (budget.items) {
        try {
          items = JSON.parse(budget.items);
        } catch (e) {
          items = [];
        }
      }

      return {
        // =========================
        // BUDGET
        // =========================
        id: budget.id || "",

        wo_id: woId,

        report_id:
          budget.report_id ||
          wo.report_id ||
          "",

        description:
          budget.description ||
          "",

        total:
          Number(budget.total) ||
          0,

        status: String(
          budget.status || "pending"
        ).toLowerCase(),

        priority: String(
          budget.priority || "medium"
        ).toLowerCase(),

        payment_method:
          budget.payment_method ||
          "cash",

        notes:
          budget.notes ||
          "",

        items: items,

        created_by:
          budget.created_by ||
          "",

        created_at:
          budget.created_at ||
          "",

        updated_at:
          budget.updated_at ||
          "",

        approved_by:
          budget.approved_by ||
          "",

        approved_at:
          budget.approved_at ||
          "",

        rejected_by:
          budget.rejected_by ||
          "",

        rejected_at:
          budget.rejected_at ||
          "",

        approval_notes:
          budget.approval_notes ||
          "",

        // =========================
        // WORK ORDER JOIN
        // =========================
        wo_number:
          wo.wo_number ||
          woId,

        wo_title:
          wo.title ||
          "",

        wo_category:
          wo.category_id ||
          wo.category ||
          "",

        wo_status:
          wo.status ||
          "",

        wo_location:
          wo.location ||
          "",

        wo_floor:
          wo.floor ||
          ""
      };
    });

    // Budget terbaru di atas
    result.sort(function(a, b) {
      var dateA =
        new Date(a.created_at).getTime() || 0;

      var dateB =
        new Date(b.created_at).getTime() || 0;

      return dateB - dateA;
    });

    return success(
      result,
      result.length +
      " Budget ditemukan"
    );

  } catch (err) {

    saveError(
      "getBudgets",
      err.toString()
    );

    return failed(
      "Gagal mengambil Budget: " +
      err.toString()
    );
  }
}
function createBudget(data) {
  try {
    var auth = checkAuth(data.token);
    if (!auth.success) return failed(auth.message);

    var required = ['wo_id', 'description'];
    for (var i = 0; i < required.length; i++) {
      if (!data[required[i]]) {
        return failed('Field ' + required[i] + ' wajib diisi');
      }
    }

    var items = data.items || [];
    if (items.length === 0) {
      return failed('Tambahkan minimal 1 item');
    }

    var total = items.reduce(function(sum, item) {
      return sum + ((item.qty || 0) * (item.price || 0));
    }, 0);

    var nowStr = now();
    var newBudget = {
      id: generateId(),
      wo_id: data.wo_id,
      report_id: data.report_id || '',
      description: data.description,
      total: total,
      status: data.status || 'pending',
      priority: data.priority || 'medium',
      payment_method: data.payment_method || 'cash',
      notes: data.notes || '',
      items: JSON.stringify(items),
      created_by: auth.user.id,
      created_at: nowStr,
      updated_at: nowStr,
      approved_by: '',
      approved_at: '',
      rejected_by: '',
      rejected_at: '',
      approval_notes: ''
    };

    addRow(SHEET.BUDGETS, newBudget);

    saveActivity(auth.user.email, "CREATE_BUDGET", "Budget untuk WO " + data.wo_id + " dibuat");

    return success(newBudget, 'Budget berhasil dibuat, menunggu persetujuan');

  } catch (err) {
    saveError("createBudget", err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

function updateBudget(data) {
  try {
    var auth = checkAuth(data.token);
    if (!auth.success) return failed(auth.message);

    if (!data.id) return failed('ID Budget diperlukan');

    var budgets = getSheetData(SHEET.BUDGETS) || [];
    var existing = budgets.find(function(b) { return b.id == data.id; });
    if (!existing) return failed('Budget tidak ditemukan');

    if (existing.status === 'approved' || existing.status === 'rejected') {
      return failed('Budget sudah ' + existing.status + ', tidak dapat diubah');
    }

    var items = data.items || [];
    var total = items.reduce(function(sum, item) {
      return sum + ((item.qty || 0) * (item.price || 0));
    }, 0);

    var updateData = {
      id: data.id,
      description: data.description || existing.description,
      total: total || existing.total,
      priority: data.priority || existing.priority,
      payment_method: data.payment_method || existing.payment_method,
      notes: data.notes || existing.notes,
      items: JSON.stringify(items),
      updated_at: now()
    };

    updateRow(SHEET.BUDGETS, data.id, updateData);

    saveActivity(auth.user.email, "UPDATE_BUDGET", "Budget " + data.id + " diperbarui");

    return success(updateData, 'Budget berhasil diperbarui');

  } catch (err) {
    saveError("updateBudget", err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

function deleteBudget(data) {
  try {
    var auth = checkAuth(data.token);
    if (!auth.success) return failed(auth.message);

    if (!data.id) return failed('ID Budget diperlukan');

    var budgets = getSheetData(SHEET.BUDGETS) || [];
    var b = budgets.find(function(item) { return item.id == data.id; });
    if (!b) return failed('Budget tidak ditemukan');

    if (b.status === 'approved' || b.status === 'rejected') {
      return failed('Budget sudah ' + b.status + ', tidak dapat dihapus');
    }

    deleteRow(SHEET.BUDGETS, data.id);

    saveActivity(auth.user.email, "DELETE_BUDGET", "Budget " + data.id + " dihapus");

    return success(null, 'Budget berhasil dihapus');

  } catch (err) {
    saveError("deleteBudget", err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

function approveBudget(data) {
  try {
    var auth = checkAdminAccess_(data || {});
    if (!auth || !auth.success) return auth || failed("Unauthorized");

    if (!data.id) return failed('ID Budget diperlukan');

    var budgets = getSheetData(SHEET.BUDGETS) || [];
    var b = budgets.find(function(item) { return item.id == data.id; });
    if (!b) return failed('Budget tidak ditemukan');

    if (b.status === 'approved') return failed('Budget sudah disetujui');
    if (b.status === 'rejected') return failed('Budget sudah ditolak, tidak bisa disetujui');

    var nowStr = now();
    updateRow(SHEET.BUDGETS, data.id, {
      status: 'approved',
      approved_by: auth.user.email,
      approved_at: nowStr,
      approval_notes: data.notes || '',
      updated_at: nowStr
    });

    addRow(SHEET.APPROVAL_LOG, {
      id: generateId(),
      budget_id: data.id,
      action: 'APPROVED',
      actor: auth.user.email,
      notes: data.notes || '',
      created_at: nowStr
    });

    saveActivity(auth.user.email, "APPROVE_BUDGET", "Budget " + data.id + " disetujui");

    return success({ id: data.id, status: 'approved' }, 'Budget berhasil disetujui');

  } catch (err) {
    saveError("approveBudget", err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

function rejectBudget(data) {
  try {
    var auth = checkAdminAccess_(data || {});
    if (!auth || !auth.success) return auth || failed("Unauthorized");

    if (!data.id) return failed('ID Budget diperlukan');

    var budgets = getSheetData(SHEET.BUDGETS) || [];
    var b = budgets.find(function(item) { return item.id == data.id; });
    if (!b) return failed('Budget tidak ditemukan');

    if (b.status === 'rejected') return failed('Budget sudah ditolak');
    if (b.status === 'approved') return failed('Budget sudah disetujui, tidak bisa ditolak');

    var nowStr = now();
    updateRow(SHEET.BUDGETS, data.id, {
      status: 'rejected',
      rejected_by: auth.user.email,
      rejected_at: nowStr,
      approval_notes: data.notes || '',
      updated_at: nowStr
    });

    addRow(SHEET.APPROVAL_LOG, {
      id: generateId(),
      budget_id: data.id,
      action: 'REJECTED',
      actor: auth.user.email,
      notes: data.notes || '',
      created_at: nowStr
    });

    saveActivity(auth.user.email, "REJECT_BUDGET", "Budget " + data.id + " ditolak");

    return success({ id: data.id, status: 'rejected' }, 'Budget ditolak');

  } catch (err) {
    saveError("rejectBudget", err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

function getPendingBudgetApprovals(data) {
  try {
    var budgets = getSheetData(SHEET.BUDGETS) || [];
    var woList = getSheetData(SHEET.WORK_ORDERS) || [];
    var users = getSheetData(SHEET.USERS) || [];

    var pending = budgets.filter(function(b) {
      return b.status === 'pending' || b.status === 'estimated';
    });

    var result = pending.map(function(b) {
      var wo = woList.find(function(w) { return w.id == b.wo_id; });
      var creator = users.find(function(u) { return u.id == b.created_by; });
      return {
        id: b.id,
        wo_id: b.wo_id,
        wo_number: wo ? wo.wo_number : '-',
        description: b.description || '',
        total: parseFloat(b.total) || 0,
        priority: b.priority || 'medium',
        created_by: creator ? creator.nama : '-',
        created_at: b.created_at || '',
        notes: b.notes || '',
        items: b.items ? JSON.parse(b.items) : []
      };
    });

    result.sort(function(a, b) {
      return new Date(b.created_at) - new Date(a.created_at);
    });

    return success({ approvals: result, total: result.length });

  } catch (err) {
    saveError("getPendingBudgetApprovals", err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

function getBudgetStats(data) {
  try {
    var budgets = getSheetData(SHEET.BUDGETS) || [];

    var stats = {
      total: budgets.length,
      total_estimated: 0,
      total_approved: 0,
      total_pending: 0,
      total_rejected: 0,
      count_estimated: 0,
      count_approved: 0,
      count_pending: 0,
      count_rejected: 0
    };

    budgets.forEach(function(b) {
      var val = parseFloat(b.total) || 0;
      var status = b.status || 'estimated';
      if (status === 'estimated') {
        stats.total_estimated += val;
        stats.count_estimated++;
      } else if (status === 'pending') {
        stats.total_pending += val;
        stats.count_pending++;
      } else if (status === 'approved') {
        stats.total_approved += val;
        stats.count_approved++;
      } else if (status === 'rejected') {
        stats.total_rejected += val;
        stats.count_rejected++;
      }
    });

    return success(stats);

  } catch (err) {
    saveError("getBudgetStats", err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}
