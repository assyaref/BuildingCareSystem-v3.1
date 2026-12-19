// =====================================================
// ADMIN MODULE
// Building Care System Enterprise v4.3
// Email-Based User Management Fix
// Radiant Group Duri
// =====================================================

"use strict";

// =====================================================
// ADMIN AUTH HELPER
// =====================================================
var ADMIN_ROLES_ = ["ADMINISTRATOR", "SUPER ADMIN", "SUPER_ADMIN", "LEAD BRANCH SUPPORT"];

function checkAdminAccess_(data) {
  data = data || {};

  var token = String(data.token || "").trim();
  if (!token) {
    return { success: false, message: "Unauthorized: Token diperlukan" };
  }

  var auth = checkAuth(token);

  if (!auth || !auth.success || !auth.user) {
    return {
      success: false,
      message: "Unauthorized: " + ((auth && auth.message) || "Sesi tidak valid")
    };
  }

  var role = String(auth.user.role || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");

  if (ADMIN_ROLES_.indexOf(role) === -1) {
    return { success: false, message: "Unauthorized: role tidak diizinkan" };
  }

  auth.user.role = role;
  return auth;
}


// =====================================================
// NORMALIZE VALUE
// =====================================================
function normalizeEmail_(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}


// =====================================================
// FIND USER BY EMAIL / NIK
// =====================================================
function findAdminUser_(users, data) {

  var targetEmail = normalizeEmail_(
    data.originalEmail ||
    data.email
  );

  var targetNik = String(
    data.nik || ""
  ).trim();

  return users.find(function(user) {

    var userEmail = normalizeEmail_(
      user.email
    );

    var userNik = String(
      user.nik || ""
    ).trim();

    if (
      targetEmail &&
      userEmail === targetEmail
    ) {
      return true;
    }

    if (
      targetNik &&
      userNik === targetNik
    ) {
      return true;
    }

    return false;
  });
}


// =====================================================
// GET USERS
// =====================================================
function getUsers(data) {

  var auth = checkAdminAccess_(data);

  if (!auth.success) {
    return auth;
  }

  var users = getSheetData(
    SHEET.USERS
  ).map(function(user) {
    var clean = {};
    Object.keys(user || {}).forEach(function(key) {
      if (String(key).toLowerCase() !== "password") {
        clean[key] = user[key];
      }
    });
    return clean;
  });

  return success(users);
}


// =====================================================
// GET USER
// =====================================================
function getUser(data) {

  var auth = checkAdminAccess_(data);

  if (!auth.success) {
    return auth;
  }

  var users = getSheetData(
    SHEET.USERS
  );

  var user = findAdminUser_(
    users,
    data
  );

  if (!user) {
    return failed(
      "User tidak ditemukan"
    );
  }

  return success(user);
}


// =====================================================
// UPDATE USER
// =====================================================
function updateUser(data) {

  try {

    var auth = checkAdminAccess_(data);

    if (!auth.success) {
      return auth;
    }

    // ---------------------------------------------
    // VALIDASI
    // ---------------------------------------------
    var originalEmail = normalizeEmail_(
      data.originalEmail ||
      data.email
    );

    if (!originalEmail) {
      return failed(
        "Email user tidak ditemukan"
      );
    }

    // ---------------------------------------------
    // AMBIL SHEET
    // ---------------------------------------------
    var sheet = getSheet(
      SHEET.USERS
    );

    var values = sheet
      .getDataRange()
      .getValues();

    if (values.length < 2) {
      return failed(
        "Data user kosong"
      );
    }

    // ---------------------------------------------
    // NORMALISASI HEADER
    // ---------------------------------------------
    var headers = values[0].map(
      function(header) {
        return String(header || "")
          .trim()
          .toLowerCase();
      }
    );

    var emailCol =
      headers.indexOf("email");

    var nikCol =
      headers.indexOf("nik");

    var namaCol =
      headers.indexOf("nama");

    var passwordCol =
      headers.indexOf("password");

    var roleCol =
      headers.indexOf("role");

    var statusCol =
      headers.indexOf("status");

    // ---------------------------------------------
    // VALIDASI HEADER
    // ---------------------------------------------
    if (emailCol === -1) {
      return failed(
        "Kolom email tidak ditemukan"
      );
    }

    // ---------------------------------------------
    // CARI BARIS USER BERDASARKAN EMAIL
    // ---------------------------------------------
    var rowIndex = -1;

    for (
      var i = 1;
      i < values.length;
      i++
    ) {

      var rowEmail =
        normalizeEmail_(
          values[i][emailCol]
        );

      if (
        rowEmail === originalEmail
      ) {
        rowIndex = i + 1;
        break;
      }
    }

    // ---------------------------------------------
    // FALLBACK CARI BERDASARKAN NIK
    // ---------------------------------------------
    if (
      rowIndex === -1 &&
      nikCol !== -1 &&
      data.nik
    ) {

      var targetNik = String(
        data.nik
      ).trim();

      for (
        var j = 1;
        j < values.length;
        j++
      ) {

        var rowNik = String(
          values[j][nikCol] || ""
        ).trim();

        if (rowNik === targetNik) {
          rowIndex = j + 1;
          break;
        }
      }
    }

    if (rowIndex === -1) {
      return failed(
        "User tidak ditemukan"
      );
    }

    // ---------------------------------------------
    // UPDATE NAMA
    // ---------------------------------------------
    if (
      namaCol !== -1 &&
      data.nama !== undefined
    ) {
      sheet
        .getRange(
          rowIndex,
          namaCol + 1
        )
        .setValue(data.nama);
    }

    // ---------------------------------------------
    // UPDATE NIK
    // ---------------------------------------------
    if (
      nikCol !== -1 &&
      data.nik !== undefined
    ) {
      sheet
        .getRange(
          rowIndex,
          nikCol + 1
        )
        .setValue(data.nik);
    }

    // ---------------------------------------------
    // UPDATE EMAIL
    // ---------------------------------------------
    if (
      emailCol !== -1 &&
      data.email !== undefined
    ) {
      sheet
        .getRange(
          rowIndex,
          emailCol + 1
        )
        .setValue(data.email);
    }

    // ---------------------------------------------
    // UPDATE PASSWORD
    // HANYA JIKA DIISI
    // ---------------------------------------------
    if (
      passwordCol !== -1 &&
      data.password
    ) {
      sheet
        .getRange(
          rowIndex,
          passwordCol + 1
        )
        .setValue(
          hashPassword(
            data.password
          )
        );
    }

    // ---------------------------------------------
    // UPDATE ROLE
    // ---------------------------------------------
    if (
      roleCol !== -1 &&
      data.role !== undefined
    ) {
      sheet
        .getRange(
          rowIndex,
          roleCol + 1
        )
        .setValue(
          String(data.role)
            .trim()
            .toUpperCase()
        );
    }

    // ---------------------------------------------
    // UPDATE STATUS
    // ---------------------------------------------
    if (
      statusCol !== -1 &&
      data.status !== undefined
    ) {
      sheet
        .getRange(
          rowIndex,
          statusCol + 1
        )
        .setValue(
          String(data.status)
            .trim()
            .toUpperCase()
        );
    }

    SpreadsheetApp.flush();

    // ---------------------------------------------
    // ACTIVITY LOG
    // ---------------------------------------------
    saveActivity(
      auth.user.email,
      "UPDATE_USER",
      "ADMIN",
      "User " +
        originalEmail +
        " diperbarui"
    );

    return success(
      {
        email: data.email,
        nik: data.nik,
        nama: data.nama,
        role: data.role,
        status: data.status
      },
      "User berhasil diperbarui"
    );

  } catch (error) {

    saveError(
      "Admin.updateUser",
      error.stack ||
      error.toString()
    );

    return failed(
      error.message ||
      error.toString()
    );
  }
}


// =====================================================
// DELETE USER
// =====================================================
function deleteUser(data) {

  try {

    var auth = checkAdminAccess_(data);

    if (!auth.success) {
      return auth;
    }

    var targetEmail =
      normalizeEmail_(
        data.email
      );

    if (!targetEmail) {
      return failed(
        "Email user tidak ditemukan"
      );
    }

    // ---------------------------------------------
    // CEGAH HAPUS AKUN SENDIRI
    // ---------------------------------------------
    var currentEmail =
      normalizeEmail_(
        auth.user.email
      );

    if (
      targetEmail === currentEmail
    ) {
      return failed(
        "Tidak bisa menghapus akun sendiri"
      );
    }

    var sheet = getSheet(
      SHEET.USERS
    );

    var values = sheet
      .getDataRange()
      .getValues();

    if (values.length < 2) {
      return failed(
        "Data user kosong"
      );
    }

    var headers = values[0].map(
      function(header) {
        return String(header || "")
          .trim()
          .toLowerCase();
      }
    );

    var emailCol =
      headers.indexOf("email");

    if (emailCol === -1) {
      return failed(
        "Kolom email tidak ditemukan"
      );
    }

    var rowIndex = -1;

    for (
      var i = 1;
      i < values.length;
      i++
    ) {

      var rowEmail =
        normalizeEmail_(
          values[i][emailCol]
        );

      if (
        rowEmail === targetEmail
      ) {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex === -1) {
      return failed(
        "User tidak ditemukan"
      );
    }

    sheet.deleteRow(rowIndex);

    SpreadsheetApp.flush();

    saveActivity(
      auth.user.email,
      "DELETE_USER",
      "ADMIN",
      "User " +
        targetEmail +
        " dihapus"
    );

    return success(
      {},
      "User berhasil dihapus"
    );

  } catch (error) {

    saveError(
      "Admin.deleteUser",
      error.stack ||
      error.toString()
    );

    return failed(
      error.message ||
      error.toString()
    );
  }
}


// =====================================================
// GET SYSTEM STATS
// =====================================================
function getSystemStats(data) {

  var auth = checkAdminAccess_(data);

  if (!auth.success) {
    return auth;
  }

  var users =
    getSheetData(SHEET.USERS);

  var reports =
    getSheetData(SHEET.REPORT);

  var activities =
    getSheetData(SHEET.ACTIVITY);

  var activeSessions = 0;
  try {
    var sessionRes = getActiveSessions();
    if (sessionRes && sessionRes.success && Array.isArray(sessionRes.data)) {
      activeSessions = sessionRes.data.length;
    }
  } catch (e) {}

  return success({
    totalUsers:
      users.length,

    activeUsers:
      users.filter(function(user) {
        return String(
          user.status || ""
        ).toUpperCase() === "ACTIVE";
      }).length,

    totalReports:
      reports.length,

    totalActivities:
      activities.length,

    activeSessions:
      activeSessions,

    lastUpdate:
      now(),

    serverTime:
      now()
  });
}


// =====================================================
// GET ADMIN ACTIVITIES
// =====================================================
function getAdminActivities(data) {

  var auth = checkAdminAccess_(data);

  if (!auth.success) {
    return auth;
  }

  var activities =
    getSheetData(
      SHEET.ACTIVITY
    );

  activities.sort(
    function(a, b) {

      var dateA = new Date(
        a.Datetime ||
        a.datetime ||
        a.created_at ||
        a.timestamp ||
        0
      );

      var dateB = new Date(
        b.Datetime ||
        b.datetime ||
        b.created_at ||
        b.timestamp ||
        0
      );

      return dateB - dateA;
    }
  );

  var limit = Number((data || {}).limit || 0);
  if (limit > 0) {
    activities = activities.slice(0, limit);
  }

  return success(activities);
}


// =====================================================
// CLEAR ACTIVITIES
// =====================================================
function clearActivities(data) {

  var auth = checkAdminAccess_(data);

  if (!auth.success) {
    return auth;
  }

  var sheet = getSheet(
    SHEET.ACTIVITY
  );

  var lastRow =
    sheet.getLastRow();

  if (lastRow > 1) {
    sheet.deleteRows(
      2,
      lastRow - 1
    );
  }

  saveActivity(
    auth.user.email,
    "CLEAR_ACTIVITIES",
    "ADMIN",
    "Admin membersihkan seluruh aktivitas"
  );

  return success(
    {},
    "Semua aktivitas berhasil dihapus"
  );
}
