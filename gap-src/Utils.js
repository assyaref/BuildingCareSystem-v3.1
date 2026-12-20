// =====================================================
// Building Care System Enterprise v4.2
// Utils.gs
// Radiant Group Duri
// =====================================================

"use strict";

// SECURITY HARDENING: pesan error generik untuk exception tak terduga.
// Detail teknis tetap dicatat ke sheet ERROR_LOG, tidak dikirim ke klien.
var SERVER_ERROR_MESSAGE_ = "Terjadi kesalahan pada server. Silakan coba lagi.";

function getSpreadsheet() {
  if (!CONFIG.DATABASE || !CONFIG.DATABASE.SS_ID) {
    throw new Error("Spreadsheet ID belum dikonfigurasi.");
  }
  return SpreadsheetApp.openById(CONFIG.DATABASE.SS_ID);
}

function getSheet(sheetName) {
  const sheet = getSpreadsheet().getSheetByName(sheetName);
  if (!sheet) {
    throw new Error("Sheet '" + sheetName + "' tidak ditemukan.");
  }
  return sheet;
}

function json(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function success(data, message) {
  return {
    success: true,
    message: message || "Success",
    data: data || {},
    serverTime: now()
  };
}

function failed(message, data) {
  return {
    success: false,
    message: message || "Failed",
    data: data || {},
    serverTime: now()
  };
}

function failure(message, data) {
  return failed(message, data);
}

function generateToken() {
  return Utilities.getUuid();
}

// ⭐ ID UNIK DENGAN PREFIX + TANGGAL + RANDOM 4 DIGIT
function generateId() {
  const date = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyyMMdd");
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, "0");
  return "BCS-" + date + "-" + random;
}

function generateWO() {
  return "WO-" + Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyyMMdd-HHmmss");
}

function generatePMId() {
  return "PM-" + Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyyMMdd-HHmmss");
}

function generateAssetId() {
  return "AST-" + Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyyMMdd-HHmmss");
}

function now() {
  return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, CONFIG.DATE_FORMAT.DATETIME);
}

function formatDate(date) {
  if (!date) return "";
  return Utilities.formatDate(new Date(date), CONFIG.TIMEZONE, CONFIG.DATE_FORMAT.DATETIME);
}

function hashPassword(password) {
  const raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(password));
  return raw.map(b => {
    const value = (b < 0 ? b + 256 : b).toString(16);
    return ("0" + value).slice(-2);
  }).join("");
}

function safeString(value) {
  return String(value || "").trim();
}

function safeNumber(value) {
  const number = Number(value);
  return isNaN(number) ? 0 : number;
}

function safeArray(value) {
  return Array.isArray(value) ? value : [];
}

function findUser(email) {
  const sheet = getSheet(SHEET.USERS);
  const rows = sheet.getDataRange().getValues();
  email = safeString(email).toLowerCase();

  for (let i = 1; i < rows.length; i++) {
    if (safeString(rows[i][0]).toLowerCase() === email) {
      return {
        row: i + 1,
        email: rows[i][0],
        nik: rows[i][1],
        nama: rows[i][2],
        password: rows[i][3],
        role: rows[i][4],
        status: rows[i][5]
      };
    }
  }
  return null;
}

function findUserByNik(nik) {
  const sheet = getSheet(SHEET.USERS);
  const rows = sheet.getDataRange().getValues();
  nik = safeString(nik);

  for (let i = 1; i < rows.length; i++) {
    if (safeString(rows[i][1]) === nik) {
      return {
        row: i + 1,
        email: rows[i][0],
        nik: rows[i][1],
        nama: rows[i][2],
        password: rows[i][3],
        role: rows[i][4],
        status: rows[i][5]
      };
    }
  }
  return null;
}

/**
 * ActivityID | Email | Action | Module | Description | Datetime
 * Mendukung format baru 4 parameter dan format lama 3 parameter.
 */
function saveActivity(email, action, module, description) {
  try {
    if (arguments.length === 3) {
      description = module;
      module = inferActivityModule_(action);
    }

    const sheet = getSheet(SHEET.ACTIVITY);
    const headers = ["ActivityID", "Email", "Action", "Module", "Description", "Datetime"];

    // Pastikan header ACTIVITY selalu benar.
    sheet.getRange(1, 1, 1, 6).setValues([headers]);

    sheet.appendRow([
      Utilities.getUuid(),
      safeString(email) || "SYSTEM",
      safeString(action),
      safeString(module) || "System",
      safeString(description),
      now()
    ]);
  } catch (err) {
    Logger.log("saveActivity error: " + err);
  }
}

function inferActivityModule_(action) {
  const value = safeString(action).toUpperCase();

  if (value.indexOf("CLEAR_ACTIVITIES") !== -1) return "Admin";
  if (value.indexOf("LOGIN") !== -1 || value.indexOf("LOGOUT") !== -1) return "Auth";
  if (value.indexOf("USER") !== -1) return "Admin";
  if (value.indexOf("REPORT") !== -1) return "Report";
  if (value.indexOf("WO") !== -1 || value.indexOf("WORK_ORDER") !== -1) return "Work Order";
  if (value.indexOf("BUDGET") !== -1) return "Budget";
  if (value.indexOf("ASSET") !== -1) return "Asset";
  if (value.indexOf("PM") !== -1) return "Preventive Maintenance";
  if (value.indexOf("APPROV") !== -1 || value.indexOf("REJECT") !== -1) return "Approval";

  return "System";
}

function saveError(module, message) {
  try {
    getSheet(SHEET.ERROR_LOG).appendRow([
      Utilities.getUuid(),
      safeString(module),
      safeString(message),
      now()
    ]);
  } catch (err) {
    Logger.log(err);
  }
}

// =====================================================
// SHEET DATA HELPERS
// =====================================================

function getSheetData(sheetName) {
  var sheet = getSheet(sheetName);
  var values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  var headers = values[0];
  return values.slice(1).map(function(row) {
    var obj = {};
    headers.forEach(function(header, i) {
      obj[header] = row[i];
    });
    return obj;
  });
}

function addRow(sheetName, data) {
  var sheet = getSheet(sheetName);
  var headers = sheet.getDataRange().getValues()[0];
  var newRow = headers.map(function(header) {
    return data[header] !== undefined ? data[header] : '';
  });
  sheet.appendRow(newRow);
  var lastRow = sheet.getLastRow();
  return sheet.getRange(lastRow, 1).getValue();
}

function updateRow(sheetName, id, data) {
  var sheet = getSheet(sheetName);
  var headers = sheet.getDataRange().getValues()[0];
  var idIndex = headers.indexOf('id');
  if (idIndex === -1) throw new Error('ID column not found');

  var values = sheet.getDataRange().getValues();
  var targetRow = -1;
  for (var i = 1; i < values.length; i++) {
    if (values[i][idIndex] == id) {
      targetRow = i + 1;
      break;
    }
  }
  if (targetRow === -1) throw new Error('Row not found');

  headers.forEach(function(header, index) {
    if (data[header] !== undefined && index !== idIndex) {
      sheet.getRange(targetRow, index + 1).setValue(data[header]);
    }
  });

  var updatedAtIndex = headers.indexOf('updated_at');
  if (updatedAtIndex !== -1) {
    sheet.getRange(targetRow, updatedAtIndex + 1).setValue(now());
  }
  return true;
}

function deleteRow(sheetName, id) {
  var sheet = getSheet(sheetName);
  var headers = sheet.getDataRange().getValues()[0];
  var idIndex = headers.indexOf('id');
  if (idIndex === -1) throw new Error('ID column not found');

  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (values[i][idIndex] == id) {
      sheet.deleteRow(i + 1);
      return true;
    }
  }
  throw new Error('Row not found');
}

// TEST
function testGenerateId() { Logger.log(generateId()); }
