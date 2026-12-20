// =====================================================
// Building Care System Enterprise v4.3
// Config.gs - FCM READY
// Radiant Group Duri
// =====================================================

const CONFIG = {
  APP: {
    NAME: "Building Care System",
    VERSION: "4.3.1",
    COMPANY: "Radiant Group Duri"
  },

  DATABASE: {
    SS_ID: "1ksOLFDFIq7S1-U2Juhot9CffyEMWwVHsBE4eDj2143c"
  },

  DRIVE: {
    FOLDER_ID: "1TjBR_FODBqgwTtWMQxfG7zTeBBZcu7o0"
  },

  EMAIL: {
    NOTIFICATION_TO: "building.management-duri@radiant-utama.com",
    CC_LIST: [
      "muhammad.fakhriyadi@radiant-utama.com",
      "ga-duri@radiant-utama.com"
    ],
    FROM_NAME: "Building Care System",
    FROM_EMAIL: "bcs.duri@bcs.com",
    SUBJECT_PREFIX: "[BCS] Laporan Kerusakan Baru",
    DASHBOARD_URL: "https://assyaref.github.io/BuildingCareSystem-v3.1/dashboard.html"
  },

  WHATSAPP: {
    API_KEY: "YOUR_FONNTE_API_KEY",
    RECIPIENTS: ["6281234567890", "6289876543210"],
    ENABLED: false
  },

  TIMEZONE: "Asia/Jakarta",

  DATE_FORMAT: {
    DATE: "yyyy-MM-dd",
    DATETIME: "yyyy-MM-dd HH:mm:ss",
    TIME: "HH:mm:ss"
  },

  STATUS: {
    OPEN: "OPEN",
    PROGRESS: "PROGRESS",
    DONE: "DONE"
  },

  CATEGORY: {
    AC: "AC",
    LISTRIK: "LISTRIK",
    GEDUNG: "GEDUNG"
  },

  SESSION: {
    EXPIRED_HOURS: 8
  },

  DASHBOARD: {
    RECENT_ACTIVITY_LIMIT: 5,
    MONTH_COUNT: 12,
    DEFAULT_ONLINE_USER: 1
  },

  SUPER_ADMIN: {
    EMAIL: "admin@bcs.com",
    NIK: "0000",
    ROLE: "ADMINISTRATOR"
  }
};

/*************************************************
 * ELECTRICITY MANAGEMENT CONFIG
 *************************************************/

const ELECTRICITY = {
  SPREADSHEET_ID: "1fy1mcZsBRe0TjesJDTZsIKupgVp3vY1Dj0mAi7qJY8c",
  SHEET_NAME: "Pemakaian Listrik",
  START_ROW: 6,
  COL: {
    BULAN: 2,
    NO: 3,
    ID: 4,
    ENTITAS: 5,
    AWAL: 6,
    AKHIR: 7,
    PEMAKAIAN: 8,
    NOMINAL: 9,
    KETERANGAN: 10
  }
};

const SHEET = {
  USERS: "USERS",
  REPORT: "REPORT",
  ACTIVITY: "ACTIVITY",
  ERROR_LOG: "ERROR_LOG",
  USER_SESSION: "SESSION",
  WORK_ORDERS: "WORK_ORDER",
  WO_COSTS: "WO_COSTS",
  BUDGETS: "BUDGET",
  APPROVAL_LOG: "APPROVAL_LOG",
  WO_CATEGORIES: "MASTER_CATEGORY",
  WO_TIMELINE: "WO_TIMELINE",
  PUSH_TOKENS: "PUSH_TOKENS",
  MEETING_BOOKINGS: "MEETING_BOOKINGS",
  MEETING_ROOMS: "MEETING_ROOMS",
  MEETING_BOOKING_LOGS: "MEETING_BOOKING_LOGS",
  MEETING_BOOKING_NOTIFICATIONS: "MEETING_BOOKING_NOTIFICATIONS",
  MEETING_ROOM_SETTINGS: "MEETING_ROOM_SETTINGS",
  MEETING_BOOKING_IDEMPOTENCY: "MEETING_BOOKING_IDEMPOTENCY",
  EMAIL_LOGS: "EMAIL_LOGS"
};

CONFIG.SHEET = SHEET;

const REPORT_COLUMN = {
  ID: 0,
  TANGGAL: 1,
  NAMA: 2,
  DEPARTEMEN: 3,
  LOKASI: 4,
  KATEGORI: 5,
  DESKRIPSI: 6,
  FOTO: 7,
  STATUS: 8,
  PIC: 9,
  UPDATE_AT: 10
};

const SECURITY = {
  HASH: "SHA-256",
  TOKEN_LENGTH: 36
};

const CACHE = {
  DASHBOARD_KEY: "BCS_DASHBOARD",
  ELECTRICITY_KEY: "BCS_ELECTRICITY",   // <-- PATCH
  EXPIRE: 300                           // diubah dari 60 menjadi 300 sesuai saran
};

function testFolder() {
  try {
    var folderId = CONFIG.DRIVE.FOLDER_ID;
    Logger.log("Folder ID: " + folderId);
    var folder = DriveApp.getFolderById(folderId);
    Logger.log("✅ Folder ditemukan: " + folder.getName());
    Logger.log("URL: " + folder.getUrl());
    return "Folder ditemukan: " + folder.getName();
  } catch (e) {
    Logger.log("❌ Folder tidak ditemukan: " + e.toString());
    return "Error: " + e.toString();
  }
}
