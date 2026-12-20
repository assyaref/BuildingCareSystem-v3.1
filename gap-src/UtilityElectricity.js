/**
 * =====================================================
 * Building Care System Enterprise v4.3
 * UtilityElectricity.gs - Version 4.3 FINAL
 * Enhanced Repository + Full CRUD + POSISI METERAN
 * FIXED deleteElectricityRecord for single-row deletion
 * =====================================================
 */

// =====================================================
// PART 0 - Konfigurasi Module (perpanjangan)
// =====================================================

if (typeof ELECTRICITY !== 'undefined') {
  ELECTRICITY.STATUS = ELECTRICITY.STATUS || {
    NORMAL: 'NORMAL',
    NEGATIVE: 'NEGATIVE',
    NO_READING: 'NO_READING',
    MAINTENANCE: 'MAINTENANCE',
    GANTI_METER: 'GANTI_METER',
    ALERT: 'ALERT'
  };

  ELECTRICITY.ALERT_REGEX = ELECTRICITY.ALERT_REGEX || [
    /GANTI|REPLACE/i,
    /PERBAIKAN|RUSAK|TROUBLE|ERROR|KERUSAKAN|OFF|MATI/i
  ];

  ELECTRICITY.MONTH_ORDER = ELECTRICITY.MONTH_ORDER || [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  ELECTRICITY.CACHE_TIME = ELECTRICITY.CACHE_TIME || 300;
  ELECTRICITY.COST_PER_KWH = ELECTRICITY.COST_PER_KWH || 1480;
}

// =====================================================
// Helper Safe Functions
// =====================================================

function safeNumber(value, defaultValue) {
  defaultValue = defaultValue || 0;
  if (value === undefined || value === null || value === '') return defaultValue;
  var num = parseFloat(String(value).replace(/,/g, ''));
  return isNaN(num) ? defaultValue : num;
}

function safeString(value) {
  return value !== undefined && value !== null ? String(value).trim() : '';
}

function now() {
  return new Date().toISOString();
}

function success(data) {
  return { success: true, data: data || {}, message: 'Success', serverTime: now() };
}

function failed(message) {
  return { success: false, message: message || 'Failed', data: {}, serverTime: now() };
}

function saveError(file, error) {
  Logger.log('ERROR in ' + file + ': ' + error);
}

// =====================================================
// PART 1 - Core Repository & Parser
// =====================================================

function getElectricitySheet_() {
  try {
    return SpreadsheetApp
      .openById(ELECTRICITY.SPREADSHEET_ID)
      .getSheetByName(ELECTRICITY.SHEET_NAME);
  } catch (e) {
    saveError('UtilityElectricity.gs', 'getElectricitySheet_ - ' + e.stack);
    return null;
  }
}

function clearElectricityCache() {
  try {
    CacheService.getScriptCache().remove(CACHE.ELECTRICITY_KEY);
    return true;
  } catch (e) {
    saveError('UtilityElectricity.gs', 'clearElectricityCache - ' + e.stack);
    return false;
  }
}

function detectElectricityStatus_(item) {
  const ket = item.keterangan || '';
  const status = ELECTRICITY.STATUS;

  for (var i = 0; i < ELECTRICITY.ALERT_REGEX.length; i++) {
    var regex = ELECTRICITY.ALERT_REGEX[i];
    if (regex.test(ket)) {
      if (/GANTI|REPLACE/i.test(ket)) return status.GANTI_METER;
      if (/PERBAIKAN|RUSAK|TROUBLE|ERROR|KERUSAKAN|OFF|MATI/i.test(ket)) return status.MAINTENANCE;
      return status.ALERT;
    }
  }

  if (item.pemakaian < 0) return status.NEGATIVE;
  if (item.pemakaian === 0 && item.awal === 0 && item.akhir === 0) return status.NO_READING;
  return status.NORMAL;
}

function parseElectricityRow_(month, row) {
  const nominal = safeNumber(row[ELECTRICITY.COL.NOMINAL - 1]);
  const pemakaian = safeNumber(row[ELECTRICITY.COL.PEMAKAIAN - 1]);
  const item = {
    bulan: safeString(row[ELECTRICITY.COL.BULAN - 1] || month),
    no: safeString(row[ELECTRICITY.COL.NO - 1]), // POSISI METERAN
    idPelanggan: safeString(row[ELECTRICITY.COL.ID - 1]),
    entitas: safeString(row[ELECTRICITY.COL.ENTITAS - 1]),
    awal: safeNumber(row[ELECTRICITY.COL.AWAL - 1]),
    akhir: safeNumber(row[ELECTRICITY.COL.AKHIR - 1]),
    pemakaian: pemakaian,
    nominal: nominal > 0 ? nominal : pemakaian * (ELECTRICITY.COST_PER_KWH || 1480),
    keterangan: safeString(row[ELECTRICITY.COL.KETERANGAN - 1])
  };
  item.status = detectElectricityStatus_(item);
  return item;
}

function getElectricityRepository() {
  try {
    const cache = CacheService.getScriptCache();
    const cached = cache.get(CACHE.ELECTRICITY_KEY);

    if (cached) {
      return JSON.parse(cached);
    }

    const sheet = getElectricitySheet_();
    if (!sheet) return [];

    const values = sheet.getDataRange().getValues();
    let currentMonth = '';
    const rows = [];

    for (let i = ELECTRICITY.START_ROW - 1; i < values.length; i++) {
      const row = values[i];
      if (!row || row.length === 0) continue;

      const monthVal = row[ELECTRICITY.COL.BULAN - 1];
      if (monthVal && String(monthVal).trim() !== '') {
        currentMonth = String(monthVal).trim();
      }

      const idVal = row[ELECTRICITY.COL.ID - 1];
      if (!idVal || String(idVal).trim() === '') continue;

      const parsed = parseElectricityRow_(currentMonth, row);
      rows.push(parsed);
    }

    cache.put(CACHE.ELECTRICITY_KEY, JSON.stringify(rows), ELECTRICITY.CACHE_TIME || 300);
    Logger.log('✅ getElectricityRepository: ' + rows.length + ' rows loaded.');
    return rows;

  } catch (e) {
    saveError('UtilityElectricity.gs', 'getElectricityRepository - ' + e.stack);
    return [];
  }
}

// =====================================================
// PART 1b - Enhanced Repository
// =====================================================

function buildElectricityRepository_(rows) {
  const repo = {
    rows: rows,
    entity: {},
    month: {},
    meter: {},
    totalKwh: 0,
    totalNominal: 0,
    totalRecords: rows.length
  };

  rows.forEach(function(r) {
    if (!repo.entity[r.entitas]) repo.entity[r.entitas] = [];
    repo.entity[r.entitas].push(r);

    if (!repo.month[r.bulan]) repo.month[r.bulan] = [];
    repo.month[r.bulan].push(r);

    if (!repo.meter[r.idPelanggan]) repo.meter[r.idPelanggan] = [];
    repo.meter[r.idPelanggan].push(r);

    repo.totalKwh += r.pemakaian;
    repo.totalNominal += r.nominal;
  });

  return repo;
}

function getElectricityRepositoryEnhanced() {
  try {
    const cache = CacheService.getScriptCache();
    const cacheKey = CACHE.ELECTRICITY_KEY + '_ENHANCED';
    const cached = cache.get(cacheKey);

    if (cached) {
      return JSON.parse(cached);
    }

    const rows = getElectricityRepository();
    const repo = buildElectricityRepository_(rows);
    cache.put(cacheKey, JSON.stringify(repo), ELECTRICITY.CACHE_TIME || 300);
    return repo;
  } catch (e) {
    saveError('UtilityElectricity.gs', 'getElectricityRepositoryEnhanced - ' + e.stack);
    return { rows: [], entity: {}, month: {}, meter: {}, totalKwh: 0, totalNominal: 0, totalRecords: 0 };
  }
}

function clearElectricityCacheEnhanced() {
  CacheService.getScriptCache().remove(CACHE.ELECTRICITY_KEY + '_ENHANCED');
  clearElectricityCache();
}

// =====================================================
// PART 2 - Summary Engine
// =====================================================

function getElectricitySummaryEnhanced() {
  try {
    const repo = getElectricityRepositoryEnhanced();
    const rows = repo.rows;
    if (rows.length === 0) {
      return success({
        totalRecord: 0, totalMeter: 0, totalKwh: 0, totalNominal: 0,
        averageKwhPerMeter: 0, averageNominalPerMeter: 0, entity: []
      });
    }

    const totalMeter = Object.keys(repo.meter).length;
    const totalKwh = repo.totalKwh;
    const totalNominal = repo.totalNominal;

    const entityList = Object.keys(repo.entity).map(function(key) {
      const items = repo.entity[key];
      const totalKwhEnt = items.reduce(function(sum, r) { return sum + r.pemakaian; }, 0);
      const totalNominalEnt = items.reduce(function(sum, r) { return sum + r.nominal; }, 0);
      const meterSet = new Set(items.map(function(r) { return r.idPelanggan; }));
      return {
        entitas: key,
        totalKwh: totalKwhEnt,
        totalNominal: totalNominalEnt,
        totalMeter: meterSet.size,
        avgKwhPerMeter: meterSet.size > 0 ? totalKwhEnt / meterSet.size : 0,
        avgNominalPerMeter: meterSet.size > 0 ? totalNominalEnt / meterSet.size : 0
      };
    });

    entityList.sort(function(a, b) { return b.totalKwh - a.totalKwh; });

    return success({
      totalRecord: rows.length,
      totalMeter: totalMeter,
      totalKwh: totalKwh,
      totalNominal: totalNominal,
      averageKwhPerMeter: totalMeter > 0 ? totalKwh / totalMeter : 0,
      averageNominalPerMeter: totalMeter > 0 ? totalNominal / totalMeter : 0,
      averageKwhPerRecord: rows.length > 0 ? totalKwh / rows.length : 0,
      averageNominalPerRecord: rows.length > 0 ? totalNominal / rows.length : 0,
      entity: entityList
    });

  } catch (e) {
    saveError('UtilityElectricity.gs', 'getElectricitySummaryEnhanced - ' + e.stack);
    return failed(SERVER_ERROR_MESSAGE_);
  }
}
function getElectricitySummary() { return getElectricitySummaryEnhanced(); }

// =====================================================
// PART 3 - Chart Engine
// =====================================================

function getElectricityChartEnhanced() {
  try {
    const repo = getElectricityRepositoryEnhanced();
    const monthMap = {};
    ELECTRICITY.MONTH_ORDER.forEach(function(m) { monthMap[m] = 0; });

    Object.keys(repo.month).forEach(function(month) {
      const items = repo.month[month];
      const total = items.reduce(function(sum, r) { return sum + r.pemakaian; }, 0);
      monthMap[month] = total;
    });

    const chart = [];
    ELECTRICITY.MONTH_ORDER.forEach(function(m) {
      chart.push({ month: m, value: monthMap[m] || 0 });
    });

    return success(chart);
  } catch (e) {
    saveError('UtilityElectricity.gs', 'getElectricityChartEnhanced - ' + e.stack);
    return failed(SERVER_ERROR_MESSAGE_);
  }
}
function getElectricityChart() { return getElectricityChartEnhanced(); }

function getElectricityEntityChartEnhanced() {
  try {
    const repo = getElectricityRepositoryEnhanced();
    const result = Object.keys(repo.entity).map(function(key) {
      const items = repo.entity[key];
      return { name: key, value: items.reduce(function(sum, r) { return sum + r.pemakaian; }, 0) };
    });
    result.sort(function(a, b) { return b.value - a.value; });
    return success(result);
  } catch (e) {
    saveError('UtilityElectricity.gs', 'getElectricityEntityChartEnhanced - ' + e.stack);
    return failed(SERVER_ERROR_MESSAGE_);
  }
}
function getElectricityEntityChart() { return getElectricityEntityChartEnhanced(); }

function getTopConsumerEnhanced(limit) {
  limit = limit || 5;
  try {
    const repo = getElectricityRepositoryEnhanced();
    const meterData = Object.keys(repo.meter).map(function(key) {
      const items = repo.meter[key];
      return {
        id: key,
        entitas: items[0].entitas,
        totalKwh: items.reduce(function(sum, r) { return sum + r.pemakaian; }, 0),
        totalNominal: items.reduce(function(sum, r) { return sum + r.nominal; }, 0)
      };
    });
    meterData.sort(function(a, b) { return b.totalKwh - a.totalKwh; });
    return success(meterData.slice(0, limit));
  } catch (e) {
    saveError('UtilityElectricity.gs', 'getTopConsumerEnhanced - ' + e.stack);
    return failed(SERVER_ERROR_MESSAGE_);
  }
}
function getTopConsumer(limit) { return getTopConsumerEnhanced(limit); }

function getElectricityAnalyticsEnhanced() {
  try {
    const chartRes = getElectricityChartEnhanced();
    const entityRes = getElectricityEntityChartEnhanced();
    const topRes = getTopConsumerEnhanced(5);
    if (!chartRes.success || !entityRes.success || !topRes.success) {
      return failed('Gagal mengambil data analytics');
    }
    return success({
      monthly: chartRes.data,
      entity: entityRes.data,
      topConsumer: topRes.data
    });
  } catch (e) {
    saveError('UtilityElectricity.gs', 'getElectricityAnalyticsEnhanced - ' + e.stack);
    return failed(SERVER_ERROR_MESSAGE_);
  }
}
function getElectricityAnalytics() { return getElectricityAnalyticsEnhanced(); }

// =====================================================
// PART 4 - Alert Engine
// =====================================================

function getElectricityAlertsEnhanced() {
  try {
    const repo = getElectricityRepositoryEnhanced();
    const alerts = repo.rows.filter(function(r) {
      return r.status !== ELECTRICITY.STATUS.NORMAL;
    });
    return success({ total: alerts.length, alerts: alerts });
  } catch (e) {
    saveError('UtilityElectricity.gs', 'getElectricityAlertsEnhanced - ' + e.stack);
    return failed(SERVER_ERROR_MESSAGE_);
  }
}
function getElectricityAlerts() { return getElectricityAlertsEnhanced(); }

function getElectricityStatisticsEnhanced() {
  try {
    const repo = getElectricityRepositoryEnhanced();
    const statusCount = {};
    Object.values(ELECTRICITY.STATUS).forEach(function(s) { statusCount[s] = 0; });
    repo.rows.forEach(function(r) {
      const st = r.status || ELECTRICITY.STATUS.NORMAL;
      statusCount[st] = (statusCount[st] || 0) + 1;
    });
    const total = repo.rows.length;
    const normal = statusCount[ELECTRICITY.STATUS.NORMAL] || 0;
    return success({
      totalRecord: total,
      normal: normal,
      negative: statusCount[ELECTRICITY.STATUS.NEGATIVE] || 0,
      maintenance: statusCount[ELECTRICITY.STATUS.MAINTENANCE] || 0,
      gantiMeter: statusCount[ELECTRICITY.STATUS.GANTI_METER] || 0,
      noReading: statusCount[ELECTRICITY.STATUS.NO_READING] || 0,
      alert: statusCount[ELECTRICITY.STATUS.ALERT] || 0,
      quality: total === 0 ? 100 : Math.round((normal / total) * 100)
    });
  } catch (e) {
    saveError('UtilityElectricity.gs', 'getElectricityStatisticsEnhanced - ' + e.stack);
    return failed(SERVER_ERROR_MESSAGE_);
  }
}
function getElectricityStatistics() { return getElectricityStatisticsEnhanced(); }

function getElectricityAlertSummaryEnhanced() {
  const res = getElectricityStatisticsEnhanced();
  if (!res.success) return res;
  const d = res.data;
  return success({
    cards: [
      { title: 'Normal', value: d.normal, color: 'success' },
      { title: 'Maintenance', value: d.maintenance, color: 'warning' },
      { title: 'Ganti Meter', value: d.gantiMeter, color: 'danger' },
      { title: 'Negative', value: d.negative, color: 'secondary' },
      { title: 'No Reading', value: d.noReading, color: 'info' },
      { title: 'Alert', value: d.alert, color: 'dark' }
    ],
    data: d
  });
}
function getElectricityAlertSummary() { return getElectricityAlertSummaryEnhanced(); }

function getElectricityRecentAlertsEnhanced(limit) {
  limit = limit || 10;
  const res = getElectricityAlertsEnhanced();
  if (!res.success) return res;
  const alerts = res.data.alerts;
  return success(alerts.slice().reverse().slice(0, limit));
}
function getElectricityRecentAlerts(limit) { return getElectricityRecentAlertsEnhanced(limit); }

// =====================================================
// PART 5 - Trend Engine
// =====================================================

function getElectricityTrendEnhanced() {
  try {
    const chartRes = getElectricityChartEnhanced();
    if (!chartRes.success) return chartRes;
    const data = chartRes.data;
    let previous = null;
    const trend = [];

    data.forEach(function(item) {
      const current = item.value;
      let change = 0, percent = 0, trendType = 'STABLE';
      if (previous !== null && previous !== 0) {
        change = current - previous;
        percent = (change / previous) * 100;
        if (percent > 5) trendType = 'UP';
        else if (percent < -5) trendType = 'DOWN';
      }
      trend.push({
        month: item.month,
        value: current,
        change: change,
        percentChange: Math.round(percent * 100) / 100,
        trendType: trendType
      });
      previous = current;
    });

    return success(trend);
  } catch (e) {
    saveError('UtilityElectricity.gs', 'getElectricityTrendEnhanced - ' + e.stack);
    return failed(SERVER_ERROR_MESSAGE_);
  }
}
function getElectricityTrend() { return getElectricityTrendEnhanced(); }

// =====================================================
// PART 6 - Benchmark
// =====================================================

function getElectricityBenchmarkEnhanced() {
  try {
    const summary = getElectricitySummaryEnhanced();
    if (!summary.success) return summary;
    const entities = summary.data.entity;
    const avgKwh = summary.data.averageKwhPerMeter;
    const costPerKwh = ELECTRICITY.COST_PER_KWH || 1480;

    const result = entities.map(function(e) {
      const avgPerMeter = e.totalMeter > 0 ? e.totalKwh / e.totalMeter : 0;
      return {
        entitas: e.entitas,
        totalKwh: e.totalKwh,
        totalMeter: e.totalMeter,
        avgPerMeter: avgPerMeter,
        benchmark: avgKwh > 0 ? Math.round((avgPerMeter / avgKwh) * 100) : 0,
        estimatedCost: avgPerMeter * costPerKwh
      };
    });
    return success(result);
  } catch (e) {
    saveError('UtilityElectricity.gs', 'getElectricityBenchmarkEnhanced - ' + e.stack);
    return failed(SERVER_ERROR_MESSAGE_);
  }
}
function getElectricityBenchmark() { return getElectricityBenchmarkEnhanced(); }

// =====================================================
// PART 7 - Entity Top Analytics
// =====================================================

function getElectricityEntityTopAnalytics() {
  try {
    const repo = getElectricityRepositoryEnhanced();
    const entityStats = Object.keys(repo.entity).map(function(key) {
      const items = repo.entity[key];
      const totalKwh = items.reduce(function(s, r) { return s + r.pemakaian; }, 0);
      const totalNominal = items.reduce(function(s, r) { return s + r.nominal; }, 0);
      const meterSet = new Set(items.map(function(r) { return r.idPelanggan; }));
      const avgPerMeter = meterSet.size > 0 ? totalKwh / meterSet.size : 0;
      return {
        entitas: key,
        totalKwh: totalKwh,
        totalNominal: totalNominal,
        totalMeter: meterSet.size,
        avgPerMeter: avgPerMeter
      };
    });

    const topUsage = entityStats.slice().sort(function(a, b) { return b.totalKwh - a.totalKwh; });
    const topCost = entityStats.slice().sort(function(a, b) { return b.totalNominal - a.totalNominal; });
    const highestAvg = entityStats.slice().sort(function(a, b) { return b.avgPerMeter - a.avgPerMeter; });

    return success({
      topUsage: topUsage.slice(0, 5),
      topCost: topCost.slice(0, 5),
      highestAvg: highestAvg.slice(0, 5)
    });
  } catch (e) {
    saveError('UtilityElectricity.gs', 'getElectricityEntityTopAnalytics - ' + e.stack);
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

// =====================================================
// PART 8 - Dashboard
// =====================================================

function getElectricityDashboardEnhanced() {
  try {
    const summary = getElectricitySummaryEnhanced();
    const chart = getElectricityChartEnhanced();
    const trend = getElectricityTrendEnhanced();
    const benchmark = getElectricityBenchmarkEnhanced();
    const entityTop = getElectricityEntityTopAnalytics();
    const alertSummary = getElectricityAlertSummaryEnhanced();
    const latestAlerts = getElectricityRecentAlertsEnhanced(10);
    const kpi = getElectricityKPI();

    if (!summary.success) return summary;
    if (!chart.success) return chart;
    if (!trend.success) return trend;
    if (!benchmark.success) return benchmark;
    if (!entityTop.success) return entityTop;
    if (!alertSummary.success) return alertSummary;
    if (!latestAlerts.success) return latestAlerts;
    if (!kpi.success) return kpi;

    return success({
      version: '4.3.0',
      summary: summary.data,
      chart: chart.data,
      trend: trend.data,
      benchmark: benchmark.data,
      entityTop: entityTop.data,
      alerts: alertSummary.data,
      latestAlerts: latestAlerts.data,
      kpi: kpi.data.cards,
      generatedAt: now()
    });

  } catch (e) {
    saveError('UtilityElectricity.gs', 'getElectricityDashboardEnhanced - ' + e.stack);
    return failed(SERVER_ERROR_MESSAGE_);
  }
}
function getElectricityDashboard() { return getElectricityDashboardEnhanced(); }

// =====================================================
// PART 9 - Health Check
// =====================================================

function getElectricityHealthEnhanced() {
  try {
    const startTime = new Date().getTime();
    const repo = getElectricityRepositoryEnhanced();
    const cache = CacheService.getScriptCache();
    const cacheKey = CACHE.ELECTRICITY_KEY + '_ENHANCED';
    const cached = cache.get(cacheKey);
    const execTime = new Date().getTime() - startTime;

    return success({
      module: 'Electricity Management',
      version: '4.3.0',
      status: 'ONLINE',
      totalRecords: repo.rows.length,
      totalMeters: Object.keys(repo.meter).length,
      totalEntities: Object.keys(repo.entity).length,
      cacheKey: cacheKey,
      cacheAge: cached ? 'cached' : 'not cached',
      cacheExpire: ELECTRICITY.CACHE_TIME || 300,
      spreadsheet: ELECTRICITY.SPREADSHEET_ID,
      sheet: ELECTRICITY.SHEET_NAME,
      executionTimeMs: execTime,
      serverTime: now(),
      costPerKwh: ELECTRICITY.COST_PER_KWH || 1480
    });
  } catch (e) {
    return failed(SERVER_ERROR_MESSAGE_);
  }
}
function getElectricityHealth() { return getElectricityHealthEnhanced(); }

// =====================================================
// PART 10 - API Endpoint Functions (READ)
// =====================================================

function getElectricityList() {
  try {
    const repo = getElectricityRepositoryEnhanced();
    return success(repo.rows);
  } catch (e) {
    saveError('UtilityElectricity.gs', 'getElectricityList - ' + e.stack);
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

function getElectricityDetail(data) {
  try {
    const id = safeString((data || {}).id);
    if (!id) return failed('ID meter tidak diberikan.');
    const repo = getElectricityRepositoryEnhanced();
    const history = repo.meter[id] || [];
    if (history.length === 0) return failed('Data meter tidak ditemukan.');
    return success({ id: id, totalRecord: history.length, history: history });
  } catch (e) {
    saveError('UtilityElectricity.gs', 'getElectricityDetail - ' + e.stack);
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

function getElectricityByMonth(data) {
  try {
    const month = safeString((data || {}).month);
    if (!month) return failed('Bulan tidak diberikan.');
    const repo = getElectricityRepositoryEnhanced();
    return success(repo.month[month] || []);
  } catch (e) {
    saveError('UtilityElectricity.gs', 'getElectricityByMonth - ' + e.stack);
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

function getElectricityByEntity(data) {
  try {
    const entitas = safeString((data || {}).entitas);
    if (!entitas) return failed('Entitas tidak diberikan.');
    const repo = getElectricityRepositoryEnhanced();
    return success(repo.entity[entitas] || []);
  } catch (e) {
    saveError('UtilityElectricity.gs', 'getElectricityByEntity - ' + e.stack);
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

function getElectricityEntityList() {
  try {
    const repo = getElectricityRepositoryEnhanced();
    return success(Object.keys(repo.entity).sort());
  } catch (e) {
    saveError('UtilityElectricity.gs', 'getElectricityEntityList - ' + e.stack);
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

function getElectricityMonthList() {
  try {
    const repo = getElectricityRepositoryEnhanced();
    const months = Object.keys(repo.month);
    const sorted = [];
    ELECTRICITY.MONTH_ORDER.forEach(function(m) {
      if (months.indexOf(m) !== -1) sorted.push(m);
    });
    months.forEach(function(m) {
      if (sorted.indexOf(m) === -1) sorted.push(m);
    });
    return success(sorted);
  } catch (e) {
    saveError('UtilityElectricity.gs', 'getElectricityMonthList - ' + e.stack);
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

function refreshElectricityCacheEnhanced() {
  clearElectricityCacheEnhanced();
  const repo = getElectricityRepositoryEnhanced();
  return success({
    message: 'Cache electricity berhasil diperbarui (enhanced).',
    totalRecord: repo.rows.length,
    generatedAt: now()
  });
}
function refreshElectricityCache() { return refreshElectricityCacheEnhanced(); }

// =====================================================
// PART 11 - KPI
// =====================================================

function getElectricityKPI() {
  const res = getElectricitySummaryEnhanced();
  if (!res.success) return res;
  const d = res.data;
  return success({
    cards: [
      { title: 'Total Pemakaian', value: d.totalKwh, unit: 'kWh', icon: 'bolt' },
      { title: 'Total Nominal', value: d.totalNominal, unit: 'Rp', icon: 'payments' },
      { title: 'Jumlah Meter', value: d.totalMeter, unit: 'Meter', icon: 'speed' },
      { title: 'Rata-rata per Meter', value: Math.round(d.averageKwhPerMeter), unit: 'kWh', icon: 'analytics' }
    ]
  });
}

// =====================================================
// PART 12 - CRUD Operations (CREATE, UPDATE, DELETE)
// =====================================================

/**
 * Tambah data listrik baru
 * Kolom A = nomor urut (dikosongkan), data dimulai dari kolom B
 */
function createElectricityRecord(data) {
  try {
    const sheet = getElectricitySheet_();
    if (!sheet) return failed('Sheet tidak ditemukan.');

    const bulan = safeString(data.bulan);
    const posisiMeteran = safeString(data.posisiMeteran || data.posisi || data.no || '');
    const idPelanggan = safeString(data.idPelanggan || data.id);
    const entitas = safeString(data.entitas);

    if (!bulan || !posisiMeteran || !idPelanggan || !entitas) {
      return failed('Bulan, Posisi Meteran, ID Pelanggan, dan Entitas wajib diisi.');
    }

    // Cek duplikat (ID + Bulan)
    const existing = findElectricityRecord_(idPelanggan, bulan);
    if (existing) {
      return failed('Data dengan ID pelanggan dan bulan tersebut sudah ada.');
    }

    // Baris data dimulai dari kolom B (indeks 0 = kolom A = null untuk nomor urut)
    // Urutan: [null, BULAN, POSISI METERAN, ID PELANGGAN, ENTITAS, AWAL, AKHIR, PEMAKAIAN, NOMINAL, KETERANGAN]
    const rowData = [
      null,                                     // kolom A (nomor urut, dikosongkan)
      bulan,                                    // kolom B
      posisiMeteran,                            // kolom C
      idPelanggan,                              // kolom D
      entitas,                                  // kolom E
      safeNumber(data.awal, 0),                 // kolom F
      safeNumber(data.akhir, 0),                // kolom G
      safeNumber(data.pemakaian, 0),            // kolom H
      safeNumber(data.nominal, 0),              // kolom I
      safeString(data.keterangan)               // kolom J
    ];

    sheet.appendRow(rowData);
    clearElectricityCacheEnhanced();

    return success({
      message: 'Data berhasil ditambahkan.',
      id: idPelanggan,
      bulan: bulan,
      posisi: posisiMeteran
    });

  } catch (e) {
    saveError('UtilityElectricity.gs', 'createElectricityRecord - ' + e.stack);
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

/**
 * Update data listrik
 * Mulai dari kolom B (kolom A tidak diubah)
 */
function updateElectricityRecord(data) {
  try {
    const sheet = getElectricitySheet_();
    if (!sheet) return failed('Sheet tidak ditemukan.');

    const idPelanggan = safeString(data.idPelanggan || data.id);
    const bulan = safeString(data.bulan);
    if (!idPelanggan || !bulan) {
      return failed('ID Pelanggan dan Bulan wajib diisi.');
    }

    const rowIndex = findElectricityRowIndex_(idPelanggan, bulan);
    if (rowIndex === -1) {
      Logger.log('❌ Data tidak ditemukan untuk ID: ' + idPelanggan + ' Bulan: ' + bulan);
      return failed('Data tidak ditemukan untuk ID: ' + idPelanggan + ' Bulan: ' + bulan);
    }

    // Tulis mulai dari kolom B (index 2) dengan 9 kolom (B sampai J)
    // Urutan: [BULAN, POSISI METERAN, ID PELANGGAN, ENTITAS, AWAL, AKHIR, PEMAKAIAN, NOMINAL, KETERANGAN]
    const row = [
      bulan,
      safeString(data.posisiMeteran || data.posisi || data.no || ''),
      idPelanggan,
      safeString(data.entitas),
      safeNumber(data.awal, 0),
      safeNumber(data.akhir, 0),
      safeNumber(data.pemakaian, 0),
      safeNumber(data.nominal, 0),
      safeString(data.keterangan)
    ];

    sheet.getRange(rowIndex, 2, 1, row.length).setValues([row]);
    clearElectricityCacheEnhanced();

    return success({
      message: 'Data berhasil diperbarui.',
      id: idPelanggan,
      bulan: bulan
    });

  } catch (e) {
    saveError('UtilityElectricity.gs', 'updateElectricityRecord - ' + e.stack);
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

/**
 * Hapus data listrik berdasarkan ID Pelanggan
 * Jika bulan dan posisi diberikan, hapus hanya baris yang spesifik.
 * Jika tidak, hapus semua baris dengan ID Pelanggan tersebut (backward compatibility)
 */
function deleteElectricityRecord(data) {
  try {
    const sheet = getElectricitySheet_();
    if (!sheet) return failed('Sheet tidak ditemukan.');

    const idPelanggan = safeString(data.id || data.idPelanggan);
    if (!idPelanggan) {
      return failed('ID Pelanggan wajib diisi.');
    }

    const bulan = safeString(data.bulan);
    const posisi = safeString(data.posisi || data.no || data.posisiMeteran);

    // Cari indeks baris yang akan dihapus
    let rowsToDelete = [];

    if (bulan && posisi) {
      // Hapus spesifik berdasarkan ID + Bulan + Posisi
      const rowIndex = findElectricityRowIndexByCriteria_(idPelanggan, bulan, posisi);
      if (rowIndex === -1) {
        return failed('Data tidak ditemukan untuk ID: ' + idPelanggan + 
                      ', Bulan: ' + bulan + ', Posisi: ' + posisi);
      }
      rowsToDelete = [rowIndex];
    } else {
      // Backward compatibility: hapus semua dengan ID Pelanggan
      rowsToDelete = findElectricityRowIndexesById_(idPelanggan);
      if (rowsToDelete.length === 0) {
        return failed('Data tidak ditemukan.');
      }
    }

    // Hapus baris dari bawah ke atas agar indeks tetap valid
    rowsToDelete.sort((a, b) => b - a);
    rowsToDelete.forEach(function(idx) {
      sheet.deleteRow(idx);
    });

    clearElectricityCacheEnhanced();

    const message = (bulan && posisi) 
      ? `Data bulan ${bulan} (${posisi}) berhasil dihapus.`
      : rowsToDelete.length + ' data berhasil dihapus.';

    return success({
      message: message,
      total: rowsToDelete.length,
      deleted: rowsToDelete
    });

  } catch (e) {
    saveError('UtilityElectricity.gs', 'deleteElectricityRecord - ' + e.stack);
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

// =====================================================
// Helper CRUD functions (internal)
// =====================================================

function findElectricityRecord_(idPelanggan, bulan) {
  const sheet = getElectricitySheet_();
  if (!sheet) return null;
  const data = sheet.getDataRange().getValues();
  const id = String(idPelanggan).trim();
  const bln = String(bulan).trim();
  for (let i = ELECTRICITY.START_ROW - 1; i < data.length; i++) {
    const row = data[i];
    const rowId = String(row[ELECTRICITY.COL.ID - 1] || '').trim();
    const rowBln = String(row[ELECTRICITY.COL.BULAN - 1] || '').trim();
    if (rowId === id && rowBln === bln) {
      return row;
    }
  }
  return null;
}

function findElectricityRowIndex_(idPelanggan, bulan) {
  const sheet = getElectricitySheet_();
  if (!sheet) return -1;
  const data = sheet.getDataRange().getValues();
  const id = String(idPelanggan).trim();
  const bln = String(bulan).trim();
  for (let i = ELECTRICITY.START_ROW - 1; i < data.length; i++) {
    const row = data[i];
    const rowId = String(row[ELECTRICITY.COL.ID - 1] || '').trim();
    const rowBln = String(row[ELECTRICITY.COL.BULAN - 1] || '').trim();
    if (rowId === id && rowBln === bln) {
      return i + 1; // 1-indexed
    }
  }
  return -1;
}

function findElectricityRowIndexesById_(idPelanggan) {
  const sheet = getElectricitySheet_();
  if (!sheet) return [];
  const data = sheet.getDataRange().getValues();
  const id = String(idPelanggan).trim();
  const indexes = [];
  for (let i = ELECTRICITY.START_ROW - 1; i < data.length; i++) {
    const row = data[i];
    const rowId = String(row[ELECTRICITY.COL.ID - 1] || '').trim();
    if (rowId === id) {
      indexes.push(i + 1);
    }
  }
  return indexes;
}

/**
 * Cari indeks baris (1-indexed) berdasarkan ID Pelanggan, Bulan, dan Posisi
 */
function findElectricityRowIndexByCriteria_(idPelanggan, bulan, posisi) {
  const sheet = getElectricitySheet_();
  if (!sheet) return -1;
  const data = sheet.getDataRange().getValues();
  const id = String(idPelanggan).trim();
  const bln = String(bulan).trim();
  const pos = String(posisi).trim();
  for (let i = ELECTRICITY.START_ROW - 1; i < data.length; i++) {
    const row = data[i];
    const rowId = String(row[ELECTRICITY.COL.ID - 1] || '').trim();
    const rowBln = String(row[ELECTRICITY.COL.BULAN - 1] || '').trim();
    const rowPos = String(row[ELECTRICITY.COL.NO - 1] || '').trim(); // kolom C = POSISI METERAN
    if (rowId === id && rowBln === bln && rowPos === pos) {
      return i + 1; // 1-indexed
    }
  }
  return -1;
}

// =====================================================
// END OF MODULE - Version 4.3 FINAL
// =====================================================