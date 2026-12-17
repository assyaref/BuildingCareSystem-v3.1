// =====================================================
// WORK ORDER COST MODULE v1.0
// Actual Repair Cost Management
// Building Care System Enterprise
// Radiant Group Duri
// =====================================================

"use strict";

// =====================================================
// HELPER
// =====================================================

function normalizeWOCostNumber_(value) {
  var number = Number(value);

  if (!isFinite(number) || number < 0) {
    return 0;
  }

  return number;
}

function normalizeWOCostCategory_(value) {
  var category = safeString(value).toUpperCase();

  var allowed = [
    "MATERIAL",
    "JASA",
    "TRANSPORT",
    "SEWA",
    "LAINNYA"
  ];

  if (allowed.indexOf(category) === -1) {
    return "LAINNYA";
  }

  return category;
}

function getWOCostRows_() {
  try {
    return getSheetData(SHEET.WO_COSTS) || [];
  } catch (err) {
    throw new Error(
      "Sheet WO_COSTS belum tersedia atau header belum sesuai."
    );
  }
}

function getWOCostById_(id) {
  var costs = getWOCostRows_();

  return costs.find(function(item) {
    return String(item.id) === String(id);
  }) || null;
}

function getWorkOrderByIdForCost_(workOrderId) {
  var workOrders = getSheetData(SHEET.WORK_ORDERS) || [];

  return workOrders.find(function(item) {
    return String(item.id) === String(workOrderId);
  }) || null;
}

// =====================================================
// GET WORK ORDER COSTS
// =====================================================

function getWorkOrderCosts(data) {
  try {
    data = data || {};

    var workOrderId = safeString(
      data.work_order_id ||
      data.workOrderId ||
      data.wo_id ||
      data.id
    );

    var costs = getWOCostRows_();

    if (workOrderId) {
      costs = costs.filter(function(item) {
        return String(item.work_order_id) === String(workOrderId);
      });
    }

    var result = costs.map(function(item) {
      var qty = normalizeWOCostNumber_(item.qty);
      var hargaSatuan = normalizeWOCostNumber_(item.harga_satuan);

      var subtotal = normalizeWOCostNumber_(
        item.subtotal
      );

      if (!subtotal) {
        subtotal = qty * hargaSatuan;
      }

      return {
        id: item.id || "",
        work_order_id: item.work_order_id || "",
        kategori: normalizeWOCostCategory_(item.kategori),
        deskripsi: item.deskripsi || "",
        qty: qty,
        harga_satuan: hargaSatuan,
        subtotal: subtotal,
        vendor: item.vendor || "",
        bukti_url: item.bukti_url || "",
        catatan: item.catatan || "",
        created_by: item.created_by || "",
        created_at: item.created_at || "",
        updated_at: item.updated_at || ""
      };
    });

    result.sort(function(a, b) {
      var dateA = new Date(a.created_at).getTime() || 0;
      var dateB = new Date(b.created_at).getTime() || 0;

      return dateB - dateA;
    });

    var total = result.reduce(function(sum, item) {
      return sum + Number(item.subtotal || 0);
    }, 0);

    return success({
      costs: result,
      total_item: result.length,
      total_biaya: total
    }, result.length + " biaya ditemukan");

  } catch (err) {
    saveError(
      "getWorkOrderCosts",
      err.stack || err.toString()
    );

    return failed(
      "Gagal mengambil biaya Work Order: " +
      err.toString()
    );
  }
}

// =====================================================
// GET COST SUMMARY
// =====================================================

function getWorkOrderCostSummary(data) {
  try {
    data = data || {};

    var workOrderId = safeString(
      data.work_order_id ||
      data.workOrderId ||
      data.wo_id ||
      data.id
    );

    var response = getWorkOrderCosts({
      work_order_id: workOrderId
    });

    if (!response.success) {
      return response;
    }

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
      var subtotal = Number(item.subtotal || 0);

      summary.total_biaya += subtotal;

      switch (item.kategori) {
        case "MATERIAL":
          summary.material += subtotal;
          break;

        case "JASA":
          summary.jasa += subtotal;
          break;

        case "TRANSPORT":
          summary.transport += subtotal;
          break;

        case "SEWA":
          summary.sewa += subtotal;
          break;

        default:
          summary.lainnya += subtotal;
          break;
      }
    });

    return success(summary);

  } catch (err) {
    saveError(
      "getWorkOrderCostSummary",
      err.stack || err.toString()
    );

    return failed(
      "Gagal menghitung total biaya Work Order."
    );
  }
}

// =====================================================
// SAVE COST
// =====================================================

function saveWorkOrderCost(data) {
  try {
    data = data || {};

    var auth = checkAuth(data.token);

    if (!auth.success) {
      return failed(auth.message);
    }

    var workOrderId = safeString(
      data.work_order_id ||
      data.workOrderId ||
      data.wo_id
    );

    if (!workOrderId) {
      return failed("Work Order wajib dipilih.");
    }

    var workOrder = getWorkOrderByIdForCost_(workOrderId);

    if (!workOrder) {
      return failed("Work Order tidak ditemukan.");
    }

    var deskripsi = safeString(data.deskripsi);

    if (!deskripsi) {
      return failed("Deskripsi biaya wajib diisi.");
    }

    var qty = normalizeWOCostNumber_(data.qty);
    var hargaSatuan = normalizeWOCostNumber_(
      data.harga_satuan
    );

    if (qty <= 0) {
      return failed("Qty harus lebih besar dari 0.");
    }

    if (hargaSatuan < 0) {
      return failed("Harga satuan tidak valid.");
    }

    var subtotal = qty * hargaSatuan;
    var nowStr = now();

    var costId =
      "COST-" +
      Utilities.formatDate(
        new Date(),
        CONFIG.TIMEZONE,
        "yyyyMMdd-HHmmss"
      ) +
      "-" +
      Math.floor(Math.random() * 1000)
        .toString()
        .padStart(3, "0");

    var newCost = {
      id: costId,
      work_order_id: workOrderId,
      kategori: normalizeWOCostCategory_(
        data.kategori
      ),
      deskripsi: deskripsi,
      qty: qty,
      harga_satuan: hargaSatuan,
      subtotal: subtotal,
      vendor: safeString(data.vendor),
      bukti_url: safeString(data.bukti_url),
      catatan: safeString(data.catatan),
      created_by:
        auth.user.email ||
        auth.user.name ||
        "SYSTEM",
      created_at: nowStr,
      updated_at: nowStr
    };

    addRow(SHEET.WO_COSTS, newCost);

    saveActivity(
      auth.user.email,
      "CREATE_WO_COST",
      "Work Order",
      "Biaya Rp " +
        subtotal +
        " ditambahkan ke WO " +
        (workOrder.wo_number || workOrderId)
    );

    return success(
      newCost,
      "Biaya Work Order berhasil ditambahkan."
    );

  } catch (err) {
    saveError(
      "saveWorkOrderCost",
      err.stack || err.toString()
    );

    return failed(
      "Gagal menyimpan biaya: " +
      err.toString()
    );
  }
}

// =====================================================
// UPDATE COST
// =====================================================

function updateWorkOrderCost(data) {
  try {
    data = data || {};

    var auth = checkAuth(data.token);

    if (!auth.success) {
      return failed(auth.message);
    }

    var id = safeString(data.id);

    if (!id) {
      return failed("ID biaya diperlukan.");
    }

    var existing = getWOCostById_(id);

    if (!existing) {
      return failed("Data biaya tidak ditemukan.");
    }

    var qty = data.qty !== undefined
      ? normalizeWOCostNumber_(data.qty)
      : normalizeWOCostNumber_(existing.qty);

    var hargaSatuan =
      data.harga_satuan !== undefined
        ? normalizeWOCostNumber_(data.harga_satuan)
        : normalizeWOCostNumber_(
            existing.harga_satuan
          );

    if (qty <= 0) {
      return failed("Qty harus lebih besar dari 0.");
    }

    var subtotal = qty * hargaSatuan;

    var updateData = {
      kategori:
        data.kategori !== undefined
          ? normalizeWOCostCategory_(
              data.kategori
            )
          : existing.kategori,

      deskripsi:
        data.deskripsi !== undefined
          ? safeString(data.deskripsi)
          : existing.deskripsi,

      qty: qty,
      harga_satuan: hargaSatuan,
      subtotal: subtotal,

      vendor:
        data.vendor !== undefined
          ? safeString(data.vendor)
          : existing.vendor,

      bukti_url:
        data.bukti_url !== undefined
          ? safeString(data.bukti_url)
          : existing.bukti_url,

      catatan:
        data.catatan !== undefined
          ? safeString(data.catatan)
          : existing.catatan,

      updated_at: now()
    };

    if (!updateData.deskripsi) {
      return failed("Deskripsi biaya wajib diisi.");
    }

    updateRow(
      SHEET.WO_COSTS,
      id,
      updateData
    );

    saveActivity(
      auth.user.email,
      "UPDATE_WO_COST",
      "Work Order",
      "Biaya " + id + " diperbarui"
    );

    return success(
      {
        id: id,
        subtotal: subtotal
      },
      "Biaya Work Order berhasil diperbarui."
    );

  } catch (err) {
    saveError(
      "updateWorkOrderCost",
      err.stack || err.toString()
    );

    return failed(
      "Gagal memperbarui biaya: " +
      err.toString()
    );
  }
}

// =====================================================
// DELETE COST
// =====================================================

function deleteWorkOrderCost(data) {
  try {
    data = data || {};

    var auth = checkAuth(data.token);

    if (!auth.success) {
      return failed(auth.message);
    }

    var id = safeString(data.id);

    if (!id) {
      return failed("ID biaya diperlukan.");
    }

    var existing = getWOCostById_(id);

    if (!existing) {
      return failed("Data biaya tidak ditemukan.");
    }

    deleteRow(SHEET.WO_COSTS, id);

    saveActivity(
      auth.user.email,
      "DELETE_WO_COST",
      "Work Order",
      "Biaya " + id + " dihapus"
    );

    return success(
      {
        id: id,
        work_order_id:
          existing.work_order_id || ""
      },
      "Biaya Work Order berhasil dihapus."
    );

  } catch (err) {
    saveError(
      "deleteWorkOrderCost",
      err.stack || err.toString()
    );

    return failed(
      "Gagal menghapus biaya: " +
      err.toString()
    );
  }
}

// =====================================================
// DELETE ALL COSTS BY WO
// Dipanggil otomatis saat Work Order dihapus
// =====================================================

function deleteWorkOrderCostsByWO_(workOrderId) {
  try {
    var sh = getSheet(SHEET.WO_COSTS);
    var rows = sh.getDataRange().getValues();

    if (rows.length <= 1) {
      return 0;
    }

    var headers = rows[0];
    var woIndex = headers.indexOf(
      "work_order_id"
    );

    if (woIndex === -1) {
      throw new Error(
        "Header work_order_id tidak ditemukan."
      );
    }

    var deleted = 0;

    for (var i = rows.length - 1; i >= 1; i--) {
      if (
        String(rows[i][woIndex]) ===
        String(workOrderId)
      ) {
        sh.deleteRow(i + 1);
        deleted++;
      }
    }

    return deleted;

  } catch (err) {
    saveError(
      "deleteWorkOrderCostsByWO_",
      err.stack || err.toString()
    );

    return 0;
  }
}

// =====================================================
// BUILD COST MAP
// Dipakai getWorkOrders agar tidak query berulang
// =====================================================

function buildWorkOrderCostMap_() {
  var costs = getWOCostRows_();
  var map = {};

  costs.forEach(function(item) {
    var workOrderId = String(
      item.work_order_id || ""
    );

    if (!workOrderId) {
      return;
    }

    if (!map[workOrderId]) {
      map[workOrderId] = {
        total_biaya: 0,
        total_item_biaya: 0
      };
    }

    var subtotal = normalizeWOCostNumber_(
      item.subtotal
    );

    if (!subtotal) {
      subtotal =
        normalizeWOCostNumber_(item.qty) *
        normalizeWOCostNumber_(
          item.harga_satuan
        );
    }

    map[workOrderId].total_biaya += subtotal;
    map[workOrderId].total_item_biaya++;
  });

  return map;
}