/**
 * =====================================================
 * CREATE ASSET
 * Sprint 18.0 Stable
 * =====================================================
 */
function createAsset(data) {
  try {
    if (!data) {
      return failed("Data asset kosong.");
    }

    const sh = getSheet("ASSET");
    const assetId = generateAssetId();

    sh.appendRow([
      assetId,
      safeString(data.nama),
      safeString(data.kategori),
      safeString(data.lokasi),
      safeString(data.merk),
      safeString(data.serialNumber),
      safeString(data.tahun),
      safeString(data.status || "ACTIVE")
    ]);

    SpreadsheetApp.flush();
    saveAssetHistory(assetId, "CREATE", "Asset baru dibuat");

    try {
      saveActivity("SYSTEM", "CREATE_ASSET", assetId);
    } catch (e) {
      Logger.log(e);
    }

    return success({ id: assetId }, "Asset berhasil dibuat.");

  } catch (err) {
    saveError("createAsset()", err.stack || err.toString());
    return failed("Gagal membuat asset.");
  }
}

/**
 * =====================================================
 * GET ASSETS
 * =====================================================
 */
function getAssets() {
  try {
    const sh = getSheet("ASSET");
    const rows = sh.getDataRange().getValues();

    if (rows.length <= 1) {
      return success({ assets: [], total: 0 });
    }

    const assets = rows.slice(1).map(r => ({
      id: r[0] || "",
      nama: r[1] || "",
      kategori: r[2] || "",
      lokasi: r[3] || "",
      merk: r[4] || "",
      serialNumber: r[5] || "",
      tahun: r[6] || "",
      status: r[7] || "ACTIVE"
    }));

    return success({
      assets: assets,
      total: assets.length
    });

  } catch (err) {
    saveError("getAssets()", err.stack || err.toString());
    return failed("Gagal mengambil data asset.");
  }
}

/**
 * =====================================================
 * GET ASSET BY ID
 * =====================================================
 */
function getAssetById(id) {
  try {
    if (!id) {
      return failed("ID asset kosong.");
    }

    const response = getAssets();

    if (!response.success) {
      return response;
    }

    const asset = response.data.assets.find(x => x.id == id);

    if (!asset) {
      return failed("Asset tidak ditemukan.");
    }

    return success(asset);

  } catch (err) {
    saveError("getAssetById()", err.stack || err.toString());
    return failed("Gagal mengambil asset.");
  }
}

/**
 * =====================================================
 * UPDATE ASSET
 * =====================================================
 */
function updateAsset(data) {
  try {
    if (!data || !data.id) {
      return failed("ID asset kosong.");
    }

    const sh = getSheet("ASSET");
    const rows = sh.getDataRange().getValues();

    for (let i = 1; i < rows.length; i++) {
      if (rows[i][0] == data.id) {
        const row = i + 1;

        sh.getRange(row, 2).setValue(safeString(data.nama));
        sh.getRange(row, 3).setValue(safeString(data.kategori));
        sh.getRange(row, 4).setValue(safeString(data.lokasi));
        sh.getRange(row, 5).setValue(safeString(data.merk));
        sh.getRange(row, 6).setValue(safeString(data.serialNumber));
        sh.getRange(row, 7).setValue(safeString(data.tahun));
        sh.getRange(row, 8).setValue(safeString(data.status));

        SpreadsheetApp.flush();
        saveAssetHistory(data.id, "UPDATE", "Asset diperbarui");

        try {
          saveActivity("SYSTEM", "UPDATE_ASSET", data.id);
        } catch (e) {
          Logger.log(e);
        }

        return success({}, "Asset berhasil diperbarui.");
      }
    }

    return failed("Asset tidak ditemukan.");

  } catch (err) {
    saveError("updateAsset()", err.stack || err.toString());
    return failed("Gagal memperbarui asset.");
  }
}

/**
 * =====================================================
 * DELETE ASSET
 * =====================================================
 */
function deleteAsset(id) {
  try {
    if (!id) {
      return failed("ID asset kosong.");
    }

    const sh = getSheet("ASSET");
    const rows = sh.getDataRange().getValues();

    for (let i = 1; i < rows.length; i++) {
      if (rows[i][0] == id) {
        saveAssetHistory(id, "DELETE", "Asset dihapus");
        
        sh.deleteRow(i + 1);
        SpreadsheetApp.flush();

        try {
          saveActivity("SYSTEM", "DELETE_ASSET", id);
        } catch (e) {
          Logger.log(e);
        }

        return success({}, "Asset berhasil dihapus.");
      }
    }

    return failed("Asset tidak ditemukan.");

  } catch (err) {
    saveError("deleteAsset()", err.stack || err.toString());
    return failed("Gagal menghapus asset.");
  }
}

/**
 * =====================================================
 * SAVE ASSET HISTORY
 * Sprint 18.1
 * =====================================================
 */
function saveAssetHistory(assetId, jenis, deskripsi) {
  try {
    const sh = getSheet("ASSET_HISTORY");

    sh.appendRow([
      Utilities.getUuid(),
      safeString(assetId),
      safeString(jenis),
      safeString(deskripsi),
      now()
    ]);

  } catch (err) {
    Logger.log(err);
  }
}

/**
 * =====================================================
 * GET ASSET HISTORY
 * Sprint 18.1
 * =====================================================
 */
function getAssetHistory(assetId) {
  try {
    const sh = getSheet("ASSET_HISTORY");
    const rows = sh.getDataRange().getValues();

    if (rows.length <= 1) {
      return success({ history: [], total: 0 });
    }

    const history = rows
      .slice(1)
      .filter(r => r[1] == assetId)
      .map(r => ({
        id: r[0],
        assetId: r[1],
        jenis: r[2],
        deskripsi: r[3],
        tanggal: r[4] ? formatDate(r[4]) : ""
      }));

    return success({
      history: history,
      total: history.length
    });

  } catch (err) {
    saveError("getAssetHistory()", err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}
