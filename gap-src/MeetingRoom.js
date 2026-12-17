// =====================================================
// Meeting Room Booking Module
// Building Care System Enterprise v4.3
// Radiant Group Duri
// =====================================================

"use strict";

// =====================================================
// DAFTAR RUANG MEETING
// Edit list ini sesuai ruang yang tersedia.
// =====================================================

const MEETING_ROOMS = [
  { id: "MR-001", name: "Ruang Meeting 1", capacity: 10 },
  { id: "MR-002", name: "Ruang Meeting 2", capacity: 8 },
  { id: "MR-003", name: "Ruang Meeting 3", capacity: 4 }
];

// =====================================================
// HEADER SHEET MEETING_BOOKINGS
// =====================================================

const MEETING_BOOKINGS_HEADERS = [
  "id",
  "room",
  "room_name",
  "date",
  "start_time",
  "end_time",
  "participants",
  "purpose",
  "organizer",
  "status",
  "created_by",
  "created_at",
  "updated_at"
];

// =====================================================
// UTILITAS
// =====================================================

function meetingTimeToMinutes(timeStr) {
  var parts = String(timeStr || "").split(":");
  if (parts.length < 2) return -1;
  return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
}

function isValidTimeString(value) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || ""));
}

function isValidDateString(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return false;
  var parts = String(value).split("-");
  var d = new Date(parts[0], parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  return d.getFullYear() === parseInt(parts[0], 10) &&
         d.getMonth() === parseInt(parts[1], 10) - 1 &&
         d.getDate() === parseInt(parts[2], 10);
}

// Pastikan sheet MEETING_BOOKINGS ada (buat dengan header kalau belum)
function getMeetingBookingsSheet() {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(SHEET.MEETING_BOOKINGS);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET.MEETING_BOOKINGS);
    sheet.appendRow(MEETING_BOOKINGS_HEADERS);
  }
  return sheet;
}

// Ambil semua booking dari sheet
function getAllMeetingBookings() {
  getMeetingBookingsSheet();
  return getSheetData(SHEET.MEETING_BOOKINGS);
}

// Cari booking by id
function findMeetingBookingById(id) {
  var rows = getAllMeetingBookings();
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].id === id) return rows[i];
  }
  return null;
}

// =====================================================
// READ
// =====================================================

function getMeetingRooms(data) {
  try {
    return success({
      rooms: MEETING_ROOMS,
      total: MEETING_ROOMS.length
    });
  } catch (err) {
    saveError("getMeetingRooms()", err.toString());
    return failed(err.toString());
  }
}

function getMeetingBookings(data) {
  try {
    data = data || {};
    var rows = getAllMeetingBookings();

    var list = rows.filter(function(b) {
      if (data.room && b.room !== data.room && b.room_name !== data.room) return false;
      if (data.status && b.status !== data.status) return false;
      return true;
    });

    return success({
      bookings: list,
      total: list.length
    });
  } catch (err) {
    saveError("getMeetingBookings()", err.toString());
    return failed(err.toString());
  }
}

// =====================================================
// CREATE
// =====================================================

function createMeetingBooking(data) {
  try {
    data = data || {};

    var auth = checkAuth(data.token);
    if (!auth.success) return failed(auth.message);

    // Field wajib
    if (!data.room) return failed("Field room wajib diisi.");
    if (!data.date) return failed("Field date wajib diisi.");
    if (!data.start_time || !data.end_time) return failed("Field start_time dan end_time wajib diisi.");
    if (!data.purpose) return failed("Field purpose wajib diisi.");

    // Validasi format date
    if (!isValidDateString(data.date)) return failed("Format date tidak valid. Gunakan yyyy-mm-dd.");

    // Validasi format waktu
    if (!isValidTimeString(data.start_time) || !isValidTimeString(data.end_time)) {
      return failed("Format waktu harus HH:mm.");
    }
    if (meetingTimeToMinutes(data.start_time) >= meetingTimeToMinutes(data.end_time)) {
      return failed("start_time harus lebih kecil dari end_time.");
    }

    // Cari ruang
    var room = null;
    for (var i = 0; i < MEETING_ROOMS.length; i++) {
      if (MEETING_ROOMS[i].id === data.room || MEETING_ROOMS[i].name === data.room) {
        room = MEETING_ROOMS[i];
        break;
      }
    }
    if (!room) return failed("Ruang tidak ditemukan: " + data.room);

    // Kapasitas
    var participants = safeNumber(data.participants, 0);
    if (participants > room.capacity) {
      return failed("Jumlah peserta (" + participants + ") melebihi kapasitas ruang (" + room.capacity + ").");
    }

    // Cek tanggal tidak boleh di masa lalu
    if (String(data.date) < Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyy-MM-dd")) {
      return failed("Tanggal tidak boleh di masa lalu.");
    }

    // Cek bentrok dengan booking lain di ruang yang sama pada tanggal yang sama
    var rows = getAllMeetingBookings();
    for (var j = 0; j < rows.length; j++) {
      var existing = rows[j];
      if (existing.room !== room.id || String(existing.date) !== String(data.date)) continue;
      if (meetingTimeToMinutes(data.start_time) < meetingTimeToMinutes(existing.end_time) &&
          meetingTimeToMinutes(data.end_time) > meetingTimeToMinutes(existing.start_time)) {
        return failed("Waktu bentrok dengan booking lain di ruang " + room.name + " pada " + data.date);
      }
    }

    // Buat record
    var nowStr = now();
    var record = {
      id: generateId(),
      room: room.id,
      room_name: room.name,
      date: String(data.date),
      start_time: String(data.start_time),
      end_time: String(data.end_time),
      participants: participants,
      purpose: safeString(data.purpose),
      organizer: auth.user.email,
      status: "CONFIRMED",
      created_by: auth.user.email,
      created_at: nowStr,
      updated_at: nowStr
    };

    // Pastikan sheet ada, lalu simpan
    getMeetingBookingsSheet();
    addRow(SHEET.MEETING_BOOKINGS, record);
    SpreadsheetApp.flush();

    // Notifikasi email ke management
    sendMeetingBookingNotification(record);

    // Log aktivitas
    try {
      saveActivity(auth.user.email, "CREATE_MEETING_BOOKING", "Meeting Room Booking: " + record.room_name + " " + record.date);
    } catch (e) {
      Logger.log(e);
    }

    return success(record, "Booking ruang meeting berhasil dibuat.");

  } catch (err) {
    saveError("createMeetingBooking()", err.toString());
    return failed(err.toString());
  }
}

// Kirim notifikasi email ke management tentang booking baru
function sendMeetingBookingNotification(record) {
  try {
    var toEmail = CONFIG.EMAIL.NOTIFICATION_TO;
    var ccList = (CONFIG.EMAIL.CC_LIST || []).slice();
    var subject = "[BCS] Booking Ruang Meeting Baru: " + record.room_name + " (" + record.date + " " + record.start_time + "-" + record.end_time + ")";
    var body = [
      "Booking ruang meeting baru telah dibuat.",
      "",
      "Ruang: " + record.room_name,
      "Tanggal: " + record.date,
      "Waktu: " + record.start_time + " - " + record.end_time,
      "Peserta: " + record.participants,
      "Alasan: " + record.purpose,
      "Dibuat oleh: " + record.organizer
    ].join("\n");

    var htmlBody = "<h3>[BCS] Booking Ruang Meeting Baru</h3>" +
      "<p><b>Ruang:</b> " + record.room_name + "</p>" +
      "<p><b>Tanggal:</b> " + record.date + "</p>" +
      "<p><b>Waktu:</b> " + record.start_time + " - " + record.end_time + "</p>" +
      "<p><b>Peserta:</b> " + record.participants + "</p>" +
      "<p><b>Alasan:</b> " + record.purpose + "</p>" +
      "<p><b>Dibuat oleh:</b> " + record.organizer + "</p>";

    bcsSendEmail_({
      to: toEmail,
      subject: subject,
      body: body,
      htmlBody: htmlBody,
      cc: ccList.join(","),
      replyTo: CONFIG.EMAIL.FROM_EMAIL
    });

    // Simpan log email
    saveEmailLog({ id: record.id }, toEmail, subject, ccList);

    Logger.log("✅ Booking " + record.id + " notifikasi email terkirim ke " + toEmail);
  } catch (err) {
    // Email gagal tidak menghentikan booking
    Logger.log("⚠️ Gagal kirim notifikasi email booking: " + err.toString());
  }
}

// =====================================================
// CANCEL / UPDATE STATUS
// =====================================================

function cancelMeetingBooking(data) {
  try {
    data = data || {};

    var auth = checkAuth(data.token);
    if (!auth.success) return failed(auth.message);

    if (!data.id) return failed("Field id wajib diisi.");

    var booking = findMeetingBookingById(data.id);
    if (!booking) return failed("Booking tidak ditemukan.");

    // Update row
    var sheet = getMeetingBookingsSheet();
    var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    var idIndex = headers.indexOf("id");
    var rowIndex = -1;
    var values = sheet.getDataRange().getValues();
    for (var i = 1; i < values.length; i++) {
      if (values[i][idIndex] == data.id) {
        rowIndex = i + 1;
        break;
      }
    }
    if (rowIndex === -1) return failed("Booking tidak ditemukan.");

    var statusIndex = headers.indexOf("status");
    var updatedIndex = headers.indexOf("updated_at");
    sheet.getRange(rowIndex, statusIndex + 1).setValue("CANCELLED");
    if (updatedIndex !== -1) {
      sheet.getRange(rowIndex, updatedIndex + 1).setValue(now());
    }
    SpreadsheetApp.flush();

    // Perbarui objek untuk respons
    booking.status = "CANCELLED";
    booking.updated_at = now();

    return success(booking, "Booking berhasil dibatalkan.");

  } catch (err) {
    saveError("cancelMeetingBooking()", err.toString());
    return failed(err.toString());
  }
}
