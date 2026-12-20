// =====================================================
// Building Care System Enterprise v4.3
// Code.gs - Main Router API
// Work Order Cost Integration + Electricity CRUD
// Radiant Group Duri
// =====================================================

// =====================================================
// SECURITY HARDENING - DEFAULT-DENY SESSION GATE
// Semua action yang tidak ada di daftar publik/self-auth
// wajib menyertakan token sesi yang valid.
// =====================================================

var PUBLIC_ACTIONS_ = {
  login: true,
  logout: true,
  verifySession: true,
  heartbeat: true,
  version: true,
  health: true
};

// Action yang memeriksa otorisasinya sendiri di dalam fungsinya
// (admin session atau EMAIL_INTERNAL_TOKEN dari API Vercel).
var SELF_AUTH_ACTIONS_ = {
  verifyAdminSession: true,
  getEmailConfig: true,
  saveEmailConfig: true,
  getEmailLogs: true,
  logEmailEvent: true,
  saveActivityLog: true
};

function isProtectedAction_(action) {
  return !PUBLIC_ACTIONS_[action] && !SELF_AUTH_ACTIONS_[action];
}

function buildSessionGateFailure_(action, data) {
  if (!isProtectedAction_(action)) return null;
  var token = String((data && data.token) || "").trim();
  if (isSessionValid_(token)) return null;
  return failed("Session Expired");
}

function isAdminToken_(token) {
  var auth = checkAdminAccess_({ token: String(token || "") });
  return !!(auth && auth.success);
}

function doOptions(e) {
  return ContentService
    .createTextOutput("")
    .setMimeType(ContentService.MimeType.TEXT);
}

// =====================================================
// GET ROUTER
// =====================================================

function doGet(e) {
  try {
    e = e || {};
    e.parameter = e.parameter || {};

    var action = String(e.parameter.action || "health");
    var callback = String(e.parameter.callback || "");
    var getData = {};
    try {
      getData = JSON.parse(e.parameter.data || "{}");
    } catch (err) {
      getData = {};
    }
    if (!getData || typeof getData !== "object" || Array.isArray(getData)) getData = {};
    if (e.parameter.token && !getData.token) getData.token = String(e.parameter.token);

    // SECURITY HARDENING: default-deny untuk action yang butuh sesi.
    var gateFailure = buildSessionGateFailure_(action, getData);
    if (gateFailure) {
      return jsonpResponse(gateFailure, callback);
    }

    var result;

    switch (action) {

      // =================================================
      // SYSTEM
      // =================================================

      case "version":
        result = version();
        break;

      case "health":
        result = {
          success: true,
          data: {
            app: CONFIG.APP.NAME,
            version: CONFIG.APP.VERSION,
            company: CONFIG.APP.COMPANY,
            status: "ONLINE",
            serverTime: now()
          }
        };
        break;

      // =================================================
      // AUTH
      // =================================================

      case "login":
        var loginData = {};

        try {
          loginData = JSON.parse(
            e.parameter.data || "{}"
          );
        } catch (err) {
          loginData.nik =
            e.parameter.nik || "";

          loginData.password =
            e.parameter.password || "";
        }

        result = login(loginData);
        break;

      case "getActiveSessions":
        result = isAdminToken_(getData.token)
          ? getActiveSessions()
          : failed("Unauthorized: hanya admin yang dapat melihat sesi aktif.");
        break;

      case "heartbeat":
        result = heartbeat(e.parameter);
        break;

      // =================================================
      // REPORT
      // =================================================

      case "getReport":
        var reportId =
          String(e.parameter.id || "");

        if (reportId) {
          result = getReport({
            id: reportId
          });
        } else {
          result = failed(
            "ID laporan tidak ditemukan."
          );
        }
        break;

      case "getReports":
        result = getReports({});
        break;

      // =================================================
      // DASHBOARD
      // =================================================

      case "getDashboard":
        result = getDashboard({});
        break;

      case "getSummary":
        result = getSummary({});
        break;

      // =================================================
      // ELECTRICITY MANAGEMENT
      // =================================================

      case "getElectricityDashboard":
        result = getElectricityDashboard({});
        break;

      case "getElectricitySummary":
        result = getElectricitySummary({});
        break;

      case "getElectricityChart":
        result = getElectricityChart({});
        break;

      case "getElectricityList":
        result = getElectricityList({});
        break;

      case "getElectricityAlerts":
        result = getElectricityAlerts({});
        break;

      case "getElectricityDetail":
        result = getElectricityDetail({
            id: String(e.parameter.id || "")
        });
        break;

      // =================================================
      // APPROVAL
      // =================================================

      case "getPendingApproval":
        result = getPendingApproval({});
        break;

      // =================================================
      // MONITORING
      // =================================================

      case "getMonitoringOverview":
        result = getMonitoringOverview({});
        break;

      // =================================================
      // WORK ORDER
      // =================================================

      case "getWorkOrders":
        result = getWorkOrders({});
        break;

      case "getWorkOrder":
        var woId =
          String(e.parameter.id || "");

        if (woId) {
          result = getWorkOrder({
            id: woId
          });
        } else {
          result = failed(
            "ID Work Order tidak ditemukan."
          );
        }
        break;

      case "getWOCategories":
        result = getWOCategories({});
        break;

      case "getTechnicians":
        result = getTechnicians({});
        break;

      case "getWOStats":
        result = getWOStats({});
        break;

      // =================================================
      // WORK ORDER COST
      // =================================================

      case "getWorkOrderCosts":
        result = getWorkOrderCosts({
          work_order_id: String(
            e.parameter.work_order_id ||
            e.parameter.workOrderId ||
            e.parameter.wo_id ||
            e.parameter.id ||
            ""
          )
        });
        break;

      case "getWorkOrderCostSummary":
        result = getWorkOrderCostSummary({
          work_order_id: String(
            e.parameter.work_order_id ||
            e.parameter.workOrderId ||
            e.parameter.wo_id ||
            e.parameter.id ||
            ""
          )
        });
        break;

      // =================================================
      // BUDGET
      // =================================================

      case "getBudgets":
        result = getBudgets({});
        break;

      case "getBudget":
        var budgetId =
          String(e.parameter.id || "");

        if (budgetId) {
          result = getBudget({
            id: budgetId
          });
        } else {
          result = failed(
            "ID Budget tidak ditemukan."
          );
        }
        break;

      case "getBudgetStats":
        result = getBudgetStats({});
        break;

      case "getPendingBudgetApprovals":
        result =
          getPendingBudgetApprovals({});
        break;

      // =================================================
      // MEETING ROOM
      // =================================================

      case "getMeetingRooms":
        result = getMeetingRooms(Object.assign({}, getData, {
          includeInactive: e.parameter.includeInactive !== undefined ? e.parameter.includeInactive : (getData.includeInactive || false)
        }));
        break;

      case "getMeetingRoomDetail":
        result = getMeetingRoomDetail(Object.assign({}, getData, { id: String(e.parameter.id || getData.id || "") }));
        break;

      case "getMeetingBookings":
      case "getMyMeetingBookings":
        result = getMeetingBookings(Object.assign({}, getData, {
          room_id: String(e.parameter.room_id || e.parameter.room || getData.room_id || ""),
          room: String(e.parameter.room || getData.room || ""),
          status: String(e.parameter.status || getData.status || ""),
          mine: action === "getMyMeetingBookings" ? true : (e.parameter.mine !== undefined ? String(e.parameter.mine) === "true" : getData.mine),
          date: String(e.parameter.date || getData.date || ""),
          date_from: String(e.parameter.date_from || getData.date_from || ""),
          date_to: String(e.parameter.date_to || getData.date_to || "")
        }));
        break;

      case "getMeetingBookingDetail":
        result = getMeetingBookingDetail(Object.assign({}, getData, { id: String(e.parameter.id || getData.id || "") }));
        break;

      case "getMeetingRoomSchedule":
        result = getMeetingRoomSchedule(Object.assign({}, getData, {
          date: String(e.parameter.date || getData.date || ""),
          room_id: String(e.parameter.room_id || e.parameter.room || getData.room_id || "")
        }));
        break;

      case "getMeetingRoomAvailability":
        result = getMeetingRoomAvailability(Object.assign({}, getData, {
          date: String(e.parameter.date || getData.date || "")
        }));
        break;

      case "getMeetingBookingSummary":
      case "getBookingSummary":
        result = getMeetingBookingSummary(Object.assign({}, getData));
        break;

      // =================================================
      // DEFAULT
      // =================================================

      default:
        result = failed(
          "Action tidak ditemukan : " +
          action
        );
        break;
    }

    return jsonpResponse(
      result,
      callback
    );

  } catch (err) {

    try {
      saveError(
        "Code.gs",
        err.stack || err.toString()
      );
    } catch (e) {}

    return jsonpResponse(
      failed(SERVER_ERROR_MESSAGE_),
      ""
    );
  }
}

// =====================================================
// POST ROUTER
// =====================================================

function doPost(e) {
  try {

    if (!e || !e.postData) {
      return jsonpResponse(
        failed("Request tidak valid."),
        ""
      );
    }

    var request = {};

    try {
      request = JSON.parse(
        e.postData.contents || "{}"
      );
    } catch (err) {
      return jsonpResponse(
        failed(
          "Format JSON tidak valid."
        ),
        ""
      );
    }

    var action =
      String(request.action || "");

    var data =
      request.data || {};

    var callback =
      String(request.callback || "");

    // Token dapat dikirim di root request
    // atau di dalam data.
    if (
      request.token &&
      !data.token
    ) {
      data.token =
        request.token;
    }

    // clientRequestId untuk idempotency guard (hindari double booking saat retry)
    if (
      request.clientRequestId &&
      !data.clientRequestId
    ) {
      data.clientRequestId =
        request.clientRequestId;
    }

    // SECURITY HARDENING: default-deny untuk action yang butuh sesi.
    var gateFailure = buildSessionGateFailure_(action, data);
    if (gateFailure) {
      return jsonpResponse(gateFailure, callback);
    }

    var result;

    switch (action) {

      // =================================================
      // AUTH
      // =================================================

      case "login":
        result = login(data);
        break;

      case "logout":
        result = logout(data);
        break;

      case "verifySession":
        result = verifySession(data);
        break;

      case "heartbeat":
        result = heartbeat(data);
        break;

      // =================================================
      // PUSH NOTIFICATION
      // =================================================

      case "registerPushToken":
        result = registerPushToken(data);
        break;

      case "unregisterPushToken":
        result = unregisterPushToken(data);
        break;

      case "getActiveSessions":
        result = isAdminToken_(data.token)
          ? getActiveSessions()
          : failed("Unauthorized: hanya admin yang dapat melihat sesi aktif.");
        break;

      // =================================================
      // DASHBOARD
      // =================================================

      case "getDashboard":
        result = getDashboard(data);
        break;

      case "getSummary":
        result = getSummary(data);
        break;

      case "getRecentActivity":
        result =
          getRecentActivity(data);
        break;

      case "getTopTechnician":
        result =
          getTopTechnician(data);
        break;

      // =================================================
      // ELECTRICITY MANAGEMENT (READ)
      // =================================================

      case "getElectricityDashboard":
        result = getElectricityDashboard(data);
        break;

      case "getElectricitySummary":
        result = getElectricitySummary(data);
        break;

      case "getElectricityChart":
        result = getElectricityChart(data);
        break;

      case "getElectricityList":
        result = getElectricityList(data);
        break;

      case "getElectricityAlerts":
        result = getElectricityAlerts(data);
        break;

      case "getElectricityDetail":
        result = getElectricityDetail(data);
        break;

      // =================================================
      // ELECTRICITY MANAGEMENT (CRUD)  <-- TAMBAHAN
      // =================================================

      case "createElectricityRecord":
        result = createElectricityRecord(data);
        break;

      case "updateElectricityRecord":
        result = updateElectricityRecord(data);
        break;

      case "deleteElectricityRecord":
        result = deleteElectricityRecord(data);
        break;

      // =================================================
      // REPORT
      // =================================================

      case "getReports":
        result = getReports(data);
        break;

      case "getReport":
        result = getReport(data);
        break;

      case "saveReport":
        result = saveReport(data);
        break;

      case "updateReport":
        result = updateReport(data);
        break;

      // Alias khusus sinkron status dari frontend Work Order.
      // Tetap memakai updateReport() sebagai satu-satunya jalur penyimpanan status.
      case "updateReportStatus":
        result = updateReport({
          id: data.id || data.report_id || "",
          status: data.status || "",
          teknisi: data.teknisi,
          catatan: data.catatan
        });
        break;

      case "uploadPhoto":
        result = uploadPhoto(
          data.photo,
          data.filename
        );
        break;

      // =================================================
      // MONITORING
      // =================================================

      case "getMonitoringOverview":
        result =
          getMonitoringOverview(data);
        break;

      // =================================================
      // REPORT APPROVAL
      // =================================================

      case "getPendingApproval":
        result =
          getPendingApproval(data);
        break;

      case "approveReport":
        result =
          approveReport(data);
        break;

      case "rejectReport":
        result =
          rejectReport(data);
        break;

      // =================================================
      // WORK ORDER
      // =================================================

      case "getWorkOrders":
        result =
          getWorkOrders(data);
        break;

      case "getWorkOrder":
        result =
          getWorkOrder(data);
        break;

      case "createWorkOrder":
        result =
          createWorkOrder(data);
        break;

      case "updateWorkOrder":
        result =
          updateWorkOrder(data);
        break;

      case "deleteWorkOrder":
        result =
          deleteWorkOrder(data);
        break;

      case "completeWorkOrder":
        result =
          completeWorkOrder(data);
        break;

      case "getWOCategories":
        result =
          getWOCategories(data);
        break;

      case "getTechnicians":
        result =
          getTechnicians(data);
        break;

      case "getWOStats":
        result =
          getWOStats(data);
        break;

      // =================================================
      // WORK ORDER COST
      // =================================================

      case "getWorkOrderCosts":
        result =
          getWorkOrderCosts(data);
        break;

      case "getWorkOrderCostSummary":
        result =
          getWorkOrderCostSummary(data);
        break;

      // Mendukung frontend baru dan nama action lama
      case "createWorkOrderCost":
      case "saveWorkOrderCost":
        result =
          saveWorkOrderCost(data);
        break;

      case "updateWorkOrderCost":
        result =
          updateWorkOrderCost(data);
        break;

      case "deleteWorkOrderCost":
        result =
          deleteWorkOrderCost(data);
        break;

      // =================================================
      // BUDGET
      // =================================================

      case "getBudgets":
        result =
          getBudgets(data);
        break;

      case "getBudget":
        result =
          getBudget(data);
        break;

      case "createBudget":
        result =
          createBudget(data);
        break;

      case "updateBudget":
        result =
          updateBudget(data);
        break;

      case "deleteBudget":
        result =
          deleteBudget(data);
        break;

      case "getBudgetStats":
        result =
          getBudgetStats(data);
        break;

      // =================================================
      // BUDGET APPROVAL
      // =================================================

      case "getPendingBudgetApprovals":
        result =
          getPendingBudgetApprovals(data);
        break;

      case "approveBudget":
        result =
          approveBudget(data);
        break;

      case "rejectBudget":
        result =
          rejectBudget(data);
        break;

      // =================================================
      // MEETING ROOM (CRUD)
      // =================================================

      case "getMeetingRooms":
        result = getMeetingRooms(data);
        break;
      case "getMeetingRoomDetail":
        result = getMeetingRoomDetail(data);
        break;
      case "createMeetingRoom":
        result = createMeetingRoom(data);
        break;
      case "updateMeetingRoom":
        result = updateMeetingRoom(data);
        break;
      case "deactivateMeetingRoom":
      case "toggleMeetingRoomStatus":
        result = deactivateMeetingRoom(data);
        break;
      case "getMeetingBookings":
        result = getMeetingBookings(data);
        break;
      case "getMyMeetingBookings":
        // getMyMeetingBookings() memaksa data.mine = true (riwayat "Booking Saya")
        result = getMyMeetingBookings(data);
        break;
      case "getMeetingBookingDetail":
        result = getMeetingBookingDetail(data);
        break;
      case "getMeetingRoomSchedule":
        result = getMeetingRoomSchedule(data);
        break;
      case "getMeetingRoomAvailability":
        result = getMeetingRoomAvailability(data);
        break;
      case "getMeetingBookingSummary":
      case "getBookingSummary":
        result = getMeetingBookingSummary(data);
        break;
      case "createMeetingBooking":
        result = createMeetingBooking(data);
        break;
      case "approveMeetingBooking":
      case "approveBooking":
        result = approveMeetingBooking(data);
        break;
      case "rejectMeetingBooking":
      case "rejectBooking":
        result = rejectMeetingBooking(data);
        break;
      case "cancelMeetingBooking":
      case "cancelBooking":
        result = cancelMeetingBooking(data);
        break;
      case "getMeetingBookingSettings":
      case "getMeetingRoomSettings":
        result = getMeetingBookingSettings(data);
        break;
      case "updateMeetingBookingSettings":
      case "updateMeetingRoomSettings":
        result = updateMeetingBookingSettings(data);
        break;
      case "getMeetingBookingLogs":
        result = getMeetingBookingLogs(data);
        break;
      case "getMeetingBookingNotifications":
        result = getMeetingBookingNotifications(data);
        break;
      case "markMeetingBookingNotificationRead":
        result = markMeetingBookingNotificationRead(data);
        break;
      case "markAllMeetingBookingNotificationsRead":
        result = markAllMeetingBookingNotificationsRead(data);
        break;


      // =================================================
      // EMAIL CONFIGURATION (ADMIN ONLY / INTERNAL)
      // =================================================

      case "verifyAdminSession":
        result = verifyAdminSession(data);
        break;
      case "getEmailConfig":
        result = getEmailConfig(data);
        break;
      case "saveEmailConfig":
        result = saveEmailConfig(data);
        break;
      case "getEmailLogs":
        result = getEmailLogs(data);
        break;
      case "logEmailEvent":
        result = logEmailEvent(data);
        break;
      case "saveActivityLog":
        result = saveActivityLog(data);
        break;

      // =================================================
      // VERSION
      // =================================================

      case "version":
        result = version();
        break;

      // =================================================
      // ADMIN
      // =================================================

      case "getUsers":
        result = getUsers(data);
        break;

      case "getUser":
        result = getUser(data);
        break;

      case "createUser":
        result = createUser(data);
        break;

      case "updateUser":
        result = updateUser(data);
        break;

      case "deleteUser":
        result = deleteUser(data);
        break;

      case "getSystemStats":
        result =
          getSystemStats(data);
        break;

      case "getAdminActivities":
        result =
          getAdminActivities(data);
        break;

      case "clearActivities":
        result =
          clearActivities(data);
        break;

      // =================================================
      // DEFAULT
      // =================================================

      default:
        result = failed(
          "Action tidak ditemukan : " +
          action
        );
        break;
    }

    return jsonpResponse(
      result,
      callback
    );

  } catch (err) {

    try {
      saveError(
        "Code.gs",
        err.stack || err.toString()
      );
    } catch (e) {}

    return jsonpResponse(
      failed(SERVER_ERROR_MESSAGE_),
      ""
    );
  }
}

// =====================================================
// JSON / JSONP RESPONSE
// =====================================================

function jsonpResponse(
  data,
  callback
) {

  var jsonString =
    JSON.stringify(data);
  var safeCallback = String(callback || "").trim();
  if (!/^[A-Za-z_$][0-9A-Za-z_$]{0,63}$/.test(safeCallback)) safeCallback = "";

  if (safeCallback) {

    var response =
      safeCallback +
      "(" +
      jsonString +
      ");";

    return ContentService
      .createTextOutput(response)
      .setMimeType(
        ContentService
          .MimeType
          .JAVASCRIPT
      );
  }

  return ContentService
    .createTextOutput(jsonString)
    .setMimeType(
      ContentService
        .MimeType
        .JSON
    );
}

// =====================================================
// VERSION
// =====================================================

function version() {
  return {
    success: true,
    data: {
      build:
        "19-12-2026-MEETING-ROOM-IMAGE-ROBUST",

      app:
        CONFIG.APP.NAME,

      version:
        CONFIG.APP.VERSION,

      company:
        CONFIG.APP.COMPANY,

      sheet:
        SHEET,

      timezone:
        CONFIG.TIMEZONE,

      features: {
        workOrderCost: true,
        electricity: true,   // <-- PATCH: tambahan electricity
        meetingRoom: true
      },

      serverTime:
        now()
    }
  };
}