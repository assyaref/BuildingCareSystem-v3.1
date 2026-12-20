// =====================================================
// Building Care System Enterprise v4.2
// Auth.gs - Token UUID dengan SESSION
// Radiant Group Duri
// =====================================================

"use strict";

// =====================================================
// HELPER: Get session sheet
// =====================================================
function getSessionSheet() {
  const ss = SpreadsheetApp.openById(CONFIG.DATABASE.SS_ID);
  const possibleNames = ['SESSION', 'USER_SESSION', 'Sessions'];
  for (const name of possibleNames) {
    const sheet = ss.getSheetByName(name);
    if (sheet) return sheet;
  }
  const sheet = ss.insertSheet('SESSION');
  sheet.appendRow(['ID', 'EMAIL', 'TOKEN', 'LOGIN_AT', 'LAST_ACTIVITY', 'EXPIRED_AT', 'CREATED_BY', 'STATUS', 'DEVICE', 'BROWSER', 'OS', 'IP_ADDRESS', 'USER_AGENT']);
  return sheet;
}


function ensureSessionDeviceColumns() {
  const sheet = getSessionSheet();
  const required = ['ID','EMAIL','TOKEN','LOGIN_AT','LAST_ACTIVITY','EXPIRED_AT','CREATED_BY','STATUS','DEVICE','BROWSER','OS','IP_ADDRESS','USER_AGENT','DEVICE_ID','DEVICE_NAME','PUBLIC_IP'];
  const lastColumn = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0].map(v => String(v || '').trim().toUpperCase());

  required.forEach(function(header) {
    if (headers.indexOf(header) === -1) {
      sheet.getRange(1, sheet.getLastColumn() + 1).setValue(header);
      headers.push(header);
    }
  });
  return sheet;
}

function getSessionHeaderMap(sheet) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const map = {};
  headers.forEach(function(h, i) {
    map[String(h || '').trim().toUpperCase()] = i + 1;
  });
  return map;
}

function deactivateOtherSessions(email, currentToken) {
  try {
    const sheet = getSessionSheet();
    const values = sheet.getDataRange().getValues();
    let deactivated = 0;
    for (let i = 1; i < values.length; i++) {
      const token = String(values[i][2]);
      const status = String(values[i][7]);
      const userEmail = String(values[i][1]);
      if (status === "ACTIVE" && token !== currentToken && userEmail === email) {
        sheet.getRange(i + 1, 8).setValue("INACTIVE");
        deactivated++;
      }
    }
    if (deactivated > 0) {
      console.log(`✅ ${deactivated} old session(s) deactivated for ${email}`);
    }
  } catch (e) {
    Logger.log("Gagal deaktivasi session lama: " + e);
  }
}

function deactivateSessionsByEmail(email) {
  try {
    const sheet = getSessionSheet();
    const values = sheet.getDataRange().getValues();
    let deactivated = 0;
    for (let i = 1; i < values.length; i++) {
      const userEmail = String(values[i][1]);
      const status = String(values[i][7]);
      if (status === "ACTIVE" && userEmail === email) {
        sheet.getRange(i + 1, 8).setValue("INACTIVE");
        deactivated++;
      }
    }
    if (deactivated > 0) {
      console.log(`✅ ${deactivated} session(s) deactivated for ${email}`);
    }
    return deactivated;
  } catch (e) {
    Logger.log("Gagal deaktivasi session by email: " + e);
    return 0;
  }
}

function cleanupExpiredSessions() {
  try {
    const sheet = getSessionSheet();
    const values = sheet.getDataRange().getValues();
    const nowDate = new Date();
    let cleaned = 0;
    for (let i = 1; i < values.length; i++) {
      const status = String(values[i][7]);
      const expiredAtStr = String(values[i][5]);
      if (status === "ACTIVE" && expiredAtStr) {
        try {
          const expiredDate = new Date(expiredAtStr);
          if (expiredDate < nowDate) {
            sheet.getRange(i + 1, 8).setValue("INACTIVE");
            cleaned++;
          }
        } catch (e) {}
      }
    }
    Logger.log(`🧹 Cleanup complete: ${cleaned} expired sessions deactivated.`);
    return cleaned;
  } catch (e) {
    Logger.log("Gagal cleanup session: " + e);
    return 0;
  }
}

function findUserByNik(nik) {
  try {
    var sheet = getSheet(SHEET.USERS);
    var values = sheet.getDataRange().getValues();
    var nikStr = String(nik).trim();
    for (var i = 1; i < values.length; i++) {
      var rowNik = values[i][1];
      var rowNikStr = String(rowNik === undefined || rowNik === null ? "" : rowNik).trim();
      if (rowNikStr === nikStr) {
        return {
          row: i + 1,
          email: values[i][0],
          nik: rowNikStr,
          nama: values[i][2],
          password: values[i][3],
          role: values[i][4],
          status: values[i][5]
        };
      }
    }
    return null;
  } catch (e) {
    saveError("findUserByNik", e.toString());
    return null;
  }
}

function findUserByEmail(email) {
  try {
    const sheet = getSheet(SHEET.USERS);
    const values = sheet.getDataRange().getValues();
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][0]) === email) {
        return {
          row: i + 1,
          email: values[i][0],
          nik: values[i][1],
          nama: values[i][2],
          password: values[i][3],
          role: values[i][4],
          status: values[i][5]
        };
      }
    }
    return null;
  } catch (e) {
    return null;
  }
}

function ensureSuperAdmin() {
  try {
    const sheet = getSheet(SHEET.USERS);
    const values = sheet.getDataRange().getValues();
    const superAdminEmail = CONFIG.SUPER_ADMIN.EMAIL;
    const superAdminNik = CONFIG.SUPER_ADMIN.NIK;
    let exists = false;
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][0]) === superAdminEmail || String(values[i][1]) === superAdminNik) {
        exists = true;
        break;
      }
    }
    if (!exists) {
      // SECURITY HARDENING: jangan pernah memakai password default yang mudah ditebak.
      // Password acak hanya dicatat di log eksekusi (Logger), tidak di sheet/log aktivitas.
      const bootstrapPassword = Utilities.getUuid().replace(/-/g, "").slice(0, 16);
      const hashedPassword = hashPassword(bootstrapPassword);
      sheet.appendRow([
        superAdminEmail,
        superAdminNik,
        "Super Admin",
        hashedPassword,
        "ADMINISTRATOR",
        "ACTIVE"
      ]);
      Logger.log(`✅ Super Admin created: ${superAdminEmail} (NIK: ${superAdminNik}). Bootstrap password (ganti segera): ${bootstrapPassword}`);
      saveActivity("SYSTEM", "CREATE_SUPER_ADMIN", "Auth", `Super Admin ${superAdminEmail} created with random bootstrap password (see execution log)`);
    } else {
      Logger.log("ℹ️ Super Admin already exists");
    }
    return true;
  } catch (e) {
    Logger.log("❌ Gagal ensure Super Admin: " + e);
    saveError("ensureSuperAdmin", e.toString());
    return false;
  }
}

function createSession(email, token) {
  try {
    const sheet = ensureSessionDeviceColumns();
    const expired = new Date();
    expired.setHours(expired.getHours() + (CONFIG.SESSION.EXPIRED_HOURS || 24));

    sheet.appendRow([
      Utilities.getUuid(),
      email,
      token,
      now(),
      now(),
      Utilities.formatDate(expired, CONFIG.TIMEZONE, CONFIG.DATE_FORMAT.DATETIME),
      email,
      "ACTIVE",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      ""
    ]);
    return true;
  } catch (e) {
    Logger.log(e);
    return false;
  }
}

// =====================================================
// SECURITY HARDENING
// Validasi ringan token sesi (tanpa menulis LAST_ACTIVITY)
// dipakai oleh gate router doGet/doPost di code.js.
// =====================================================
function isSessionValid_(token) {
  token = String(token || "").trim();
  if (!token) return false;
  try {
    const sheet = ensureSessionDeviceColumns();
    const map = getSessionHeaderMap(sheet);
    const tokenCol = map.TOKEN;
    const statusCol = map.STATUS;
    const emailCol = map.EMAIL;
    if (!tokenCol || !statusCol || !emailCol) return false;

    const expiredCol = map.EXPIRED_AT || map.EXPIRED || 0;
    const values = sheet.getDataRange().getValues();
    const nowDate = new Date();

    for (let i = 1; i < values.length; i++) {
      const row = values[i];
      if (String(row[tokenCol - 1] || "").trim() !== token) continue;
      if (String(row[statusCol - 1] || "").trim().toUpperCase() !== "ACTIVE") return false;
      if (expiredCol) {
        const expiredDate = parseSessionDate_(row[expiredCol - 1]);
        if (expiredDate && expiredDate < nowDate) return false;
      }
      return true;
    }
    return false;
  } catch (e) {
    saveError("isSessionValid_", e.toString());
    return false;
  }
}

// =====================================================
// SECURITY HARDENING
// Rate limit login: maksimal 10 percobaan gagal / 15 menit per NIK.
// Memakai CacheService sehingga tidak menambah kolom sheet.
// =====================================================
var LOGIN_MAX_FAILURES_ = 10;
var LOGIN_WINDOW_SECONDS_ = 900;

function loginFailureKey_(nik) {
  const raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(nik || "").trim());
  return "LOGIN_FAIL_" + raw.map(function(b) {
    const v = b < 0 ? b + 256 : b;
    return ("0" + v.toString(16)).slice(-2);
  }).join("").slice(0, 32);
}

function isLoginBlocked_(nik) {
  try {
    const count = Number(CacheService.getScriptCache().get(loginFailureKey_(nik)) || 0);
    return count >= LOGIN_MAX_FAILURES_;
  } catch (e) {
    return false;
  }
}

function recordLoginFailure_(nik) {
  try {
    const cache = CacheService.getScriptCache();
    const key = loginFailureKey_(nik);
    const count = Number(cache.get(key) || 0) + 1;
    cache.put(key, String(count), LOGIN_WINDOW_SECONDS_);
  } catch (e) {}
}

function clearLoginFailures_(nik) {
  try {
    CacheService.getScriptCache().remove(loginFailureKey_(nik));
  } catch (e) {}
}

function login(data) {
  try {
    data = data || {};
    const nik = String(data.nik || "").trim();
    const password = String(data.password || "").trim();

    if (!nik || !password) {
      return failed("NIK dan Password wajib diisi.");
    }

    if (isLoginBlocked_(nik)) {
      saveActivity("", "LOGIN_BLOCKED", "Login", "Terlalu banyak percobaan login gagal - NIK: " + nik);
      return failed("Terlalu banyak percobaan login. Silakan coba lagi beberapa menit lagi.");
    }

    ensureSuperAdmin();

    const user = findUserByNik(nik);
    if (!user) {
      recordLoginFailure_(nik);
      saveActivity("", "LOGIN_FAILED", "Login", "User tidak ditemukan - NIK: " + nik);
      return failed("NIK atau Password salah.");
    }

    if (String(user.status).toUpperCase() !== "ACTIVE") {
      saveActivity(user.email, "LOGIN_FAILED", "Login", "Akun tidak aktif");
      return failed("Akun tidak aktif.");
    }

    const passwordMatch = (user.password === password) || (user.password === hashPassword(password));

    if (!passwordMatch) {
      recordLoginFailure_(nik);
      saveActivity(user.email, "LOGIN_FAILED", "Login", "Password salah");
      return failed("NIK atau Password salah.");
    }

    clearLoginFailures_(nik);

    if (user.password === password) {
      const hashed = hashPassword(password);
      getSheet(SHEET.USERS).getRange(user.row, 4).setValue(hashed);
    }

    const token = generateToken();
    deactivateOtherSessions(user.email, token);
    createSession(user.email, token);
    saveActivity(user.email, "LOGIN", "Login", "Login berhasil");

    return success({
      token: token,
      user: {
        email: user.email,
        nik: user.nik,
        nama: user.nama,
        role: user.role,
        status: user.status,
        lastLogin: now()
      }
    }, "Login berhasil");

  } catch (err) {
    saveError("login", err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

function logout(data) {
  try {
    data = data || {};
    const token = String(data.token || "");
    const clientEmail = String(data.email || "").trim();

    let email = clientEmail || "unknown";
    let found = false;

    if (token) {
      try {
        const sheet = getSessionSheet();
        const values = sheet.getDataRange().getValues();
        for (let i = 1; i < values.length; i++) {
          if (String(values[i][2]) === token) {
            sheet.getRange(i + 1, 8).setValue("INACTIVE");
            email = values[i][1] || clientEmail || "unknown";
            found = true;
            break;
          }
        }
      } catch (e) {}
    }

    if (!found && clientEmail) {
      const count = deactivateSessionsByEmail(clientEmail);
      if (count > 0) {
        email = clientEmail;
        found = true;
      }
    }

    let description = "Logout berhasil";
    if (!found) {
      description = clientEmail ? "Token tidak ditemukan, deaktivasi by email" : "Token tidak ditemukan, tidak ada email";
    }
    saveActivity(email, "LOGOUT", "Logout", description);

    return success({}, "Logout berhasil");

  } catch (err) {
    saveError("logout", err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

function verifySession(data) {
  try {
    data = data || {};
    const token = String(data.token || "");
    if (!token) return failed("Session Expired");

    try {
      const sheet = getSessionSheet();
      const map = getSessionHeaderMap(sheet);
      const tokenCol = map.TOKEN || 3;
      const statusCol = map.STATUS || 8;
      const expiredCol = map.EXPIRED_AT || map.EXPIRED || 6;
      const lastActivityCol = map.LAST_ACTIVITY || 5;
      const emailCol = map.EMAIL || 2;
      const values = sheet.getDataRange().getValues();
      const nowStr = now();
      const nowDate = new Date();
      for (let i = 1; i < values.length; i++) {
        if (String(values[i][tokenCol - 1]) === token && String(values[i][statusCol - 1]) === "ACTIVE") {
          const expiredDate = parseSessionDate_(values[i][expiredCol - 1]);
          if (expiredDate && expiredDate < nowDate) {
            sheet.getRange(i + 1, statusCol).setValue("INACTIVE");
            return failed("Session Expired");
          }
          sheet.getRange(i + 1, lastActivityCol).setValue(nowStr);
          return success({ valid: true, email: values[i][emailCol - 1] });
        }
      }
    } catch (e) {
      // SECURITY HARDENING: fail closed - jangan anggap sesi valid saat terjadi error.
      saveError("verifySession", e.toString());
      return failed("Session Expired");
    }
    return failed("Session Expired");

  } catch (err) {
    saveError("verifySession", err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

function heartbeat(data) {
  try {
    data = data || {};
    const token = String(data.token || "");
    if (!token) return failed("Token required");

    const sheet = ensureSessionDeviceColumns();
    const map = getSessionHeaderMap(sheet);
    const values = sheet.getDataRange().getValues();
    const nowStr = now();

    for (let i = 1; i < values.length; i++) {
      if (String(values[i][map.TOKEN - 1]) === token &&
          String(values[i][map.STATUS - 1]) === "ACTIVE") {

        const row = i + 1;
        sheet.getRange(row, map.LAST_ACTIVITY).setValue(nowStr);

        if (map.DEVICE) sheet.getRange(row, map.DEVICE).setValue(String(data.device || ""));
        if (map.BROWSER) sheet.getRange(row, map.BROWSER).setValue(String(data.browser || ""));
        if (map.OS) sheet.getRange(row, map.OS).setValue(String(data.os || ""));
        if (map.IP_ADDRESS) sheet.getRange(row, map.IP_ADDRESS).setValue(String(data.ip_address || data.public_ip || data.ip || ""));
        if (map.USER_AGENT) sheet.getRange(row, map.USER_AGENT).setValue(String(data.user_agent || ""));
        if (map.DEVICE_ID) sheet.getRange(row, map.DEVICE_ID).setValue(String(data.device_id || ""));
        if (map.DEVICE_NAME) sheet.getRange(row, map.DEVICE_NAME).setValue(String(data.device_name || ""));
        if (map.PUBLIC_IP) sheet.getRange(row, map.PUBLIC_IP).setValue(String(data.public_ip || data.ip_address || data.ip || ""));

        return success({
          lastActivity: nowStr,
          device: data.device || "",
          browser: data.browser || "",
          os: data.os || "",
          ip_address: data.ip_address || data.public_ip || data.ip || "",
          device_id: data.device_id || "",
          device_name: data.device_name || "",
          public_ip: data.public_ip || data.ip_address || data.ip || ""
        }, "Heartbeat OK");
      }
    }
    return failed("Session not found or inactive");
  } catch (err) {
    saveError("heartbeat", err.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

function getActiveSessions() {
  try {
    const sheet = ensureSessionDeviceColumns();
    const map = getSessionHeaderMap(sheet);
    const values = sheet.getDataRange().getValues();
    const nowDate = new Date();
    const activeUsers = [];
    const fiveMinutesAgo = new Date(nowDate.getTime() - 5 * 60 * 1000);

    for (let i = 1; i < values.length; i++) {
      const status = String(values[i][map.STATUS - 1]);

      if (status === "ACTIVE") {
        const email = String(values[i][map.EMAIL - 1]);
        const lastActiveRaw = values[i][map.LAST_ACTIVITY - 1] || values[i][map.LOGIN_AT - 1] || "";
        const lastActiveDate = lastActiveRaw instanceof Date ? lastActiveRaw : new Date(lastActiveRaw);

        if (!lastActiveDate || isNaN(lastActiveDate.getTime()) || lastActiveDate < fiveMinutesAgo) {
          sheet.getRange(i + 1, map.STATUS).setValue("INACTIVE");
          continue;
        }

        const user = findUserByEmail(email);
        activeUsers.push({
          email: email,
          nama: user ? (user.nama || email.split('@')[0]) : email.split('@')[0],
          role: user ? (user.role || 'User') : 'User',
          nik: user ? (user.nik || '') : '',
          lastActive: Utilities.formatDate(lastActiveDate, CONFIG.TIMEZONE, CONFIG.DATE_FORMAT.DATETIME),
          device: map.DEVICE ? String(values[i][map.DEVICE - 1] || '') : '',
          browser: map.BROWSER ? String(values[i][map.BROWSER - 1] || '') : '',
          os: map.OS ? String(values[i][map.OS - 1] || '') : '',
          ip: map.IP_ADDRESS ? String(values[i][map.IP_ADDRESS - 1] || '') : '',
          ip_address: map.IP_ADDRESS ? String(values[i][map.IP_ADDRESS - 1] || '') : '',
          user_agent: map.USER_AGENT ? String(values[i][map.USER_AGENT - 1] || '') : '',
          device_id: map.DEVICE_ID ? String(values[i][map.DEVICE_ID - 1] || '') : '',
          device_name: map.DEVICE_NAME ? String(values[i][map.DEVICE_NAME - 1] || '') : '',
          public_ip: map.PUBLIC_IP ? String(values[i][map.PUBLIC_IP - 1] || '') : ''
        });
      }
    }

    return success(activeUsers, "Active sessions retrieved");
  } catch (e) {
    saveError("getActiveSessions", e.toString());
    return failed(SERVER_ERROR_MESSAGE_);
  }
}

function parseSessionDate_(value) {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  var raw = String(value).trim();
  if (!raw) return null;
  var m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
  if (m) {
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] || 0), Number(m[5] || 0), Number(m[6] || 0));
  }
  var d = new Date(raw);
  return isNaN(d.getTime()) ? null : d;
}

// ⭐ PERBAIKAN UTAMA: checkAuth() berbasis SESSION (header-map, aman urutan kolom)
function checkAuth(token) {
  token = String(token || "").trim();
  if (!token) {
    return { success: false, message: 'Token diperlukan', user: null };
  }

  try {
    const sheet = ensureSessionDeviceColumns();
    const map = getSessionHeaderMap(sheet);
    const tokenCol = map.TOKEN;
    const statusCol = map.STATUS;
    const emailCol = map.EMAIL;

    if (!tokenCol || !statusCol || !emailCol) {
      return { success: false, message: 'Struktur sheet SESSION tidak valid', user: null };
    }

    const expiredCol = map.EXPIRED_AT || map.EXPIRED || 0;
    const lastActivityCol = map.LAST_ACTIVITY || 0;
    const values = sheet.getDataRange().getValues();
    const nowDate = new Date();

    for (let i = 1; i < values.length; i++) {
      const row = values[i];
      const storedToken = String(row[tokenCol - 1] || "").trim();
      const status = String(row[statusCol - 1] || "").trim().toUpperCase();

      if (storedToken !== token || status !== "ACTIVE") continue;

      if (expiredCol) {
        const expiredDate = parseSessionDate_(row[expiredCol - 1]);
        if (expiredDate && expiredDate < nowDate) {
          sheet.getRange(i + 1, statusCol).setValue("INACTIVE");
          return { success: false, message: 'Token expired', user: null };
        }
      }

      if (lastActivityCol) {
        sheet.getRange(i + 1, lastActivityCol).setValue(now());
      }

      const email = String(row[emailCol - 1] || "").trim();
      const userData = findUserByEmail(email);
      if (!userData) {
        return { success: false, message: 'User tidak ditemukan', user: null };
      }

      return {
        success: true,
        message: 'Authenticated',
        user: {
          id: userData.row,
          email: userData.email,
          nik: userData.nik,
          nama: userData.nama,
          name: userData.nama,
          role: userData.role,
          status: userData.status
        }
      };
    }

    return { success: false, message: 'Token tidak valid atau tidak aktif', user: null };

  } catch (e) {
    saveError("checkAuth", e.toString());
    return { success: false, message: 'Terjadi kesalahan sistem saat memeriksa sesi.', user: null };
  }
}

// Catatan: checkAdminAccess_ didefinisikan tunggal di Admin.js agar tidak
// tertimpa oleh definisi lain (sebelumnya ada duplikat di file ini yang
// hanya mengizinkan role ADMINISTRATOR sehingga SUPER ADMIN gagal).

// =====================================================
// CREATE USER (VERSI FINAL - Compatible dengan Code.gs)
// =====================================================
function createUser(data) {
  try {
    data = data || {};

    // ---------------------------------------------
    // AUTHORIZATION
    // ---------------------------------------------
    var auth = checkAdminAccess_(data);

    if (!auth.success) {
      return auth;
    }

    // ---------------------------------------------
    // AMBIL & NORMALISASI DATA
    // ---------------------------------------------
    var email = String(data.email || "")
      .trim()
      .toLowerCase();

    var nik = String(data.nik || "")
      .trim();

    var nama = String(data.nama || "")
      .trim();

    var password = String(data.password || "");

    var role = String(data.role || "USER")
      .trim()
      .toUpperCase();

    var status = String(data.status || "ACTIVE")
      .trim()
      .toUpperCase();

    // ---------------------------------------------
    // VALIDASI
    // ---------------------------------------------
    if (!email || !nik || !nama || !password) {
      return failed(
        "Email, NIK, Nama, dan Password wajib diisi."
      );
    }

    if (password.length < 5) {
      return failed(
        "Password minimal 5 karakter."
      );
    }

    // ---------------------------------------------
    // CEK DUPLIKAT
    // ---------------------------------------------
    var existingEmail = findUserByEmail(email);
    var existingNik = findUserByNik(nik);

    if (existingEmail) {
      return failed(
        "Email sudah terdaftar."
      );
    }

    if (existingNik) {
      return failed(
        "NIK sudah terdaftar."
      );
    }

    // ---------------------------------------------
    // SIMPAN USER
    // ---------------------------------------------
    var sheet = getSheet(SHEET.USERS);

    var hashedPassword = hashPassword(password);

    sheet.appendRow([
      email,
      nik,
      nama,
      hashedPassword,
      role,
      status
    ]);

    SpreadsheetApp.flush();

    // ---------------------------------------------
    // ACTIVITY LOG
    // ---------------------------------------------
    saveActivity(
      auth.user.email,
      "CREATE_USER",
      "ADMIN",
      "Menambahkan user " + email
    );

    return success(
      {
        email: email,
        nik: nik,
        nama: nama,
        role: role,
        status: status
      },
      "User berhasil dibuat"
    );

  } catch (error) {

    saveError(
      "createUser",
      error.stack || error.toString()
    );

    return failed(
      SERVER_ERROR_MESSAGE_
    );
  }
}
