/**
 * =====================================================
 * CREATE PM
 * Sprint 17.0
 * =====================================================
 */
function createPM(data) {
  try {
    if (!data) {
      return failed("Data PM kosong.");
    }

    const sh = getSheet("PM");

    sh.appendRow([
      generatePMId(),
      safeString(data.asset),
      safeString(data.lokasi),
      safeString(data.schedule),
      safeString(data.teknisi),
      "OPEN",
      data.nextPM
    ]);

    return success({}, "PM berhasil dibuat.");

  } catch (err) {
    saveError("createPM()", err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

/**
 * =====================================================
 * GET PM LIST
 * =====================================================
 */
function getPMList() {
  try {
    const sh = getSheet("PM");
    const rows = sh.getDataRange().getValues();

    if (rows.length <= 1) {
      return success({ pm: [], total: 0 });
    }

    const list = rows.slice(1).map(r => ({
      id: r[0],
      asset: r[1],
      lokasi: r[2],
      schedule: r[3],
      teknisi: r[4],
      status: r[5],
      nextPM: r[6] || "",
      nextPMText: r[6] ? formatDate(r[6]) : ""
    }));

    return success({
      pm: list,
      total: list.length
    });

  } catch (err) {
    saveError("getPMList()", err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

/**
 * =====================================================
 * UPDATE PM
 * Sprint 17.3 Stable
 * =====================================================
 */
function updatePM(data) {

  try {

    if (!data || !data.id) {
      return failed("ID PM kosong.");
    }

    const sh = getSheet("PM");
    const rows = sh.getDataRange().getValues();

    for (let i = 1; i < rows.length; i++) {

      if (rows[i][0] == data.id) {

        const row = i + 1;

        // =====================================
        // UPDATE STATUS
        // =====================================
        sh.getRange(row, 6)
          .setValue(
            safeString(data.status)
          );

        // =====================================
        // AUTO NEXT PM
        // =====================================
        if (data.status === "DONE") {

          const nextDate = generateNextPM(
            rows[i][3],     // Schedule
            new Date()
          );

          sh.getRange(row, 7)
            .setValue(nextDate);

        }

        // =====================================
        // MANUAL NEXT PM
        // =====================================
        else {

          sh.getRange(row, 7)
            .setValue(data.nextPM);

        }

        SpreadsheetApp.flush();

        // =====================================
        // ACTIVITY LOG
        // =====================================
        try {

          saveActivity(
            data.teknisi || "SYSTEM",
            "UPDATE_PM",
            data.id
          );

        } catch (e) {

          Logger.log(e);

        }

        return success({

          id: data.id,

          status: data.status

        }, "PM berhasil diperbarui.");

      }

    }

    return failed("PM tidak ditemukan.");

  }

  catch (err) {

    saveError(
      "updatePM()",
      err.stack || err.toString()
    );

    return failed(
      "Gagal memperbarui PM."
    );

  }

}

/**
 * =====================================================
 * GENERATE NEXT PM DATE
 * Sprint 17.3
 * =====================================================
 */
function generateNextPM(schedule, date) {
  let next = new Date(date);

  switch (schedule) {
    case "WEEKLY":
      next.setDate(next.getDate() + 7);
      break;
    case "MONTHLY":
      next.setMonth(next.getMonth() + 1);
      break;
    case "QUARTERLY":
      next.setMonth(next.getMonth() + 3);
      break;
    case "YEARLY":
      next.setFullYear(next.getFullYear() + 1);
      break;
  }

  return next;
}

/**
 * =====================================================
 * DELETE PM
 * =====================================================
 */
function deletePM(id) {
  try {
    if (!id) {
      return failed("ID PM kosong.");
    }

    const sh = getSheet("PM");
    const rows = sh.getDataRange().getValues();

    for (let i = 1; i < rows.length; i++) {
      if (rows[i][0] == id) {
        sh.deleteRow(i + 1);
        return success({}, "PM berhasil dihapus.");
      }
    }

    return failed("PM tidak ditemukan.");

  } catch (err) {
    saveError("deletePM()", err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

/**
 * =====================================================
 * GET DUE PM
 * Sprint 17.1
 * =====================================================
 */
function getDuePM() {
  try {
    const response = getPMList();

    if (!response.success) {
      return response;
    }

    const pm = response.data.pm || [];
    const today = new Date();

    const due = pm.filter(item => {
      if (!item.nextPM) return false;
      return new Date(item.nextPM) <= today && item.status !== "DONE";
    });

    return success({
      total: due.length,
      pm: due
    });

  } catch (err) {
    saveError("getDuePM()", err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

/**
 * =====================================================
 * GET PM DASHBOARD
 * Sprint 17.2
 * =====================================================
 */
function getPMDashboard() {
  try {
    const response = getPMList();

    if (!response.success) {
      return response;
    }

    const pm = response.data.pm || [];

    return success({
      total: pm.length,
      open: pm.filter(x => x.status === "OPEN").length,
      done: pm.filter(x => x.status === "DONE").length,
      monthly: getPMMonthlyTrend()
    });

  } catch (err) {
    saveError("getPMDashboard()", err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

/**
 * =====================================================
 * PM MONTHLY TREND
 * Sprint 17.2
 * =====================================================
 */
function getPMMonthlyTrend() {
  const trend = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const response = getPMList();

  if (!response.success) {
    return trend;
  }

  response.data.pm.forEach(item => {
    if (item.nextPM) {
      const bulan = new Date(item.nextPM).getMonth();
      trend[bulan]++;
    }
  });

  return trend;
}

/**
 * =====================================================
 * TEST PM SUITE
 * =====================================================
 */
function testPM() {
  const result = createPM({
    asset: "AC Ruang Server",
    lokasi: "Server Room",
    schedule: "MONTHLY",
    teknisi: "Syarif",
    nextPM: new Date()
  });

  Logger.log(JSON.stringify(result));
}
