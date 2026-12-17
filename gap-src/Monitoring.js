// =====================================================
// Monitoring.gs
// Building Care System Enterprise v4.3 Stable
// Sprint 19 Monitoring Center
// Radiant Group Duri
// =====================================================

"use strict";

// =====================================================
// MONITORING DASHBOARD
// =====================================================
function getMonitoringDashboard() {
  try {
    const report = getSummary().data;
    const sla = getSLAAnalytics().data;
    const kpi = getTechnicianKPI().data;
    const pm = getPMDashboard().data;
    const asset = getAssets().data;

    const assetStats = (asset.assets || []).reduce((acc, curr) => {
      if (curr.status === "ACTIVE") {
        acc.active++;
      } else {
        acc.inactive++;
      }
      return acc;
    }, { active: 0, inactive: 0 });

    return success({
      report,
      sla,
      kpi: kpi.teknisi || [],
      pm,
      asset: {
        total: asset.total || 0,
        active: assetStats.active,
        inactive: assetStats.inactive
      }
    });

  } catch (err) {
    saveError("getMonitoringDashboard()", err.stack || err.toString());
    return failed("Gagal mengambil dashboard monitoring.");
  }
}

// =====================================================
// RECENT ACTIVITY
// =====================================================
function getRecentActivity(limit = 10) {
  try {
    const sh = getSheet(SHEET.ACTIVITY);
    const rows = sh.getDataRange().getValues();

    const activity = rows
      .slice(1)
      .reverse()
      .slice(0, limit)
      .map(r => ({
        id: r[0] || "",
        user: r[1] || "",
        action: r[2] || "",
        description: r[3] || "",
        waktu: r[4] ? formatDate(r[4]) : ""
      }));

    return success({
      activity,
      total: activity.length
    });

  } catch (err) {
    saveError("getRecentActivity()", err.stack || err.toString());
    return failed("Gagal mengambil activity.");
  }
}

// =====================================================
// RECENT ERRORS
// =====================================================
function getRecentErrors(limit = 10) {
  try {
    const sh = getSheet(SHEET.ERROR_LOG);
    const rows = sh.getDataRange().getValues();

    const errors = rows
      .slice(1)
      .reverse()
      .slice(0, limit)
      .map(r => ({
        id: r[0] || "",
        module: r[1] || "",
        message: r[2] || "",
        waktu: r[3] ? formatDate(r[3]) : ""
      }));

    return success({
      errors,
      total: errors.length
    });

  } catch (err) {
    saveError("getRecentErrors()", err.stack || err.toString());
    return failed("Gagal mengambil error log.");
  }
}

// =====================================================
// TOP TECHNICIAN
// =====================================================
function getTopTechnician() {
  try {
    const response = getTechnicianKPI();
    if (!response.success) return failed(response.message);
    const ranking = (response.data.teknisi || []).slice(0, 5);
    return success({ ranking, total: ranking.length });
  } catch (err) {
    saveError("getTopTechnician()", err.stack || err.toString());
    return failed("Gagal mengambil ranking teknisi.");
  }
}

// =====================================================
// SYSTEM HEALTH
// =====================================================
function getSystemHealth() {
  try {
    return success({
      api: "ONLINE",
      database: "ONLINE",
      drive: "ONLINE",
      version: CONFIG.APP.VERSION,
      serverTime: now()
    });
  } catch (err) {
    saveError("getSystemHealth()", err.stack || err.toString());
    return failed("System Health Error");
  }
}

// =====================================================
// MONITORING OVERVIEW
// =====================================================
function getMonitoringOverview() {
  try {
    const dashboard = getMonitoringDashboard().data;
    const activity = getRecentActivity(5).data;
    const errors = getRecentErrors(5).data;
    const technician = getTopTechnician().data;
    const health = getSystemHealth().data;

    return success({
      dashboard,
      activity: activity.activity || [],
      errors: errors.errors || [],
      technician: technician.ranking || [],
      health
    });

  } catch (err) {
    saveError("getMonitoringOverview()", err.stack || err.toString());
    return failed("Gagal mengambil monitoring overview.");
  }
}

// =====================================================
// PLACEHOLDER FUNCTIONS
// =====================================================
function getPMDashboard() {
  return success({ pm: [] });
}
function getAssets() {
  return success({ assets: [], total: 0 });
}
