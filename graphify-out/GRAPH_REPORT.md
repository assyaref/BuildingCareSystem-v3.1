# Graph Report

Generated: 2026-12-17T02:58:07.096Z

## Summary

- **Nodes:** 317
- **Edges:** 584
- **Communities:** 53
- **God nodes:** 13

## Communities

### gap-src/UtilityElectricity.js (58 member(s))

- gap-src/UtilityElectricity.js
- function buildElectricityRepository_
- function clearElectricityCache
- function clearElectricityCacheEnhanced
- function createElectricityRecord
- function deleteElectricityRecord
- function detectElectricityStatus_
- function failed
- function findElectricityRecord_
- function findElectricityRowIndex_
- function findElectricityRowIndexByCriteria_
- function findElectricityRowIndexesById_
- function getElectricityAlerts
- function getElectricityAlertsEnhanced
- function getElectricityAlertSummary
- function getElectricityAlertSummaryEnhanced
- function getElectricityAnalytics
- function getElectricityAnalyticsEnhanced
- function getElectricityBenchmark
- function getElectricityBenchmarkEnhanced
- function getElectricityByEntity
- function getElectricityByMonth
- function getElectricityChart
- function getElectricityChartEnhanced
- function getElectricityDashboard
- ...and 33 more

### gap-src/Utils.js (28 member(s))

- gap-src/Utils.js
- function addRow
- function deleteRow
- function failed
- function failure
- function findUser
- function findUserByNik
- function formatDate
- function generateAssetId
- function generateId
- function generatePMId
- function generateToken
- function generateWO
- function getSheet
- function getSheetData
- function getSpreadsheet
- function hashPassword
- function inferActivityModule_
- function json
- function now
- function safeArray
- function safeNumber
- function safeString
- function saveActivity
- function saveError
- ...and 3 more

### gap-src/WorkOrder.js (20 member(s))

- gap-src/WorkOrder.js
- function buildWorkOrderCostMap_
- function completeWorkOrder
- function createWorkOrder
- function createWorkOrderCost
- function deleteWorkOrder
- function deleteWorkOrderCost
- function deleteWorkOrderCostsByWO_
- function getTechnicians
- function getWOCategories
- function getWorkOrder
- function getWorkOrderCosts
- function getWorkOrderCostSummary
- function getWorkOrders
- function getWOStats
- function normalizeWOCostCategory_
- function saveWorkOrderCost
- function syncReportStatusFromWO_
- function updateWorkOrder
- function updateWorkOrderCost

### gap-src/Auth.js (19 member(s))

- gap-src/Auth.js
- function checkAdminAccess_
- function checkAuth
- function cleanupExpiredSessions
- function createSession
- function createUser
- function deactivateOtherSessions
- function deactivateSessionsByEmail
- function ensureSessionDeviceColumns
- function ensureSuperAdmin
- function findUserByEmail
- function findUserByNik
- function getActiveSessions
- function getSessionHeaderMap
- function getSessionSheet
- function heartbeat
- function login
- function logout
- function verifySession

### assets/js/modules/monitoring.js (16 member(s))

- assets/js/modules/monitoring.js
- function init
- function initDarkMode
- function loadActiveUsers
- function loadMonitoring
- function loadUserInfo
- function renderActivity
- function renderCharts
- function renderOnlineUsers
- function startAutoRefresh
- function startLiveServerTime
- function stopAutoRefresh
- function updateDarkIcon
- function updateSLAPercentages
- function updateStatusPercentages
- function updateTimerDisplay

### gap-src/Email.js (13 member(s))

- gap-src/Email.js
- function bcsSendEmail_
- function generateEmailHTML
- function generateEmailPlainText
- function generateEmailSubject
- function getReporterEmail_
- function processQueuedOpenEmail
- function requestOpenStatusEmail
- function saveEmailLog
- function sendReportNotification
- function sendReportStatusEmail
- function testSendEmail
- function testSendEmailWithPhoto

### gap-src/PushNotification.js (13 member(s))

- gap-src/PushNotification.js
- function base64UrlEncode_
- function deactivatePushToken_
- function getActivePushTokens_
- function getFcmAccessToken_
- function getFcmCredentials_
- function getPushSheet_
- function registerPushToken
- function sendFcmToToken_
- function sendPushNotification_
- function sendReportPush_
- function testPushToAll
- function unregisterPushToken

### gap-src/WorkOrderCost.js (13 member(s))

- gap-src/WorkOrderCost.js
- function buildWorkOrderCostMap_
- function deleteWorkOrderCost
- function deleteWorkOrderCostsByWO_
- function getWOCostById_
- function getWOCostRows_
- function getWorkOrderByIdForCost_
- function getWorkOrderCosts
- function getWorkOrderCostSummary
- function normalizeWOCostCategory_
- function normalizeWOCostNumber_
- function saveWorkOrderCost
- function updateWorkOrderCost

### gap-src/MeetingRoom.js (12 member(s))

- gap-src/MeetingRoom.js
- function cancelMeetingBooking
- function createMeetingBooking
- function findMeetingBookingById
- function getAllMeetingBookings
- function getMeetingBookings
- function getMeetingBookingsSheet
- function getMeetingRooms
- function isValidDateString
- function isValidTimeString
- function meetingTimeToMinutes
- function sendMeetingBookingNotification

### gap-src/Admin.js (11 member(s))

- gap-src/Admin.js
- function checkAdminAccess_
- function clearActivities
- function deleteUser
- function findAdminUser_
- function getAdminActivities
- function getSystemStats
- function getUser
- function getUsers
- function normalizeEmail_
- function updateUser

### gap-src/Report.js (11 member(s))

- gap-src/Report.js
- function getMyTask
- function getMyWorkOrder
- function getNotifications
- function getReport
- function getReports
- function getSLAAnalytics
- function getTechnicianKPI
- function saveReport
- function updateReport
- function uploadAfterPhoto

### gap-src/PM.js (10 member(s))

- gap-src/PM.js
- function createPM
- function deletePM
- function generateNextPM
- function getDuePM
- function getPMDashboard
- function getPMList
- function getPMMonthlyTrend
- function testPM
- function updatePM

### gap-src/Budget.js (9 member(s))

- gap-src/Budget.js
- function approveBudget
- function createBudget
- function deleteBudget
- function getBudgets
- function getBudgetStats
- function getPendingBudgetApprovals
- function rejectBudget
- function updateBudget

### gap-src/Monitoring.js (9 member(s))

- gap-src/Monitoring.js
- function getAssets
- function getMonitoringDashboard
- function getMonitoringOverview
- function getPMDashboard
- function getRecentActivity
- function getRecentErrors
- function getSystemHealth
- function getTopTechnician

### gap-src/Asset.js (8 member(s))

- gap-src/Asset.js
- function createAsset
- function deleteAsset
- function getAssetById
- function getAssetHistory
- function getAssets
- function saveAssetHistory
- function updateAsset

### gap-src/Approval.js (7 member(s))

- gap-src/Approval.js
- function approveBudgetWrapper
- function approveReport
- function getPendingApproval
- function getPendingBudgetApprovalsWrapper
- function rejectBudgetWrapper
- function rejectReport

### gap-src/code.js (6 member(s))

- gap-src/code.js
- function doGet
- function doOptions
- function doPost
- function jsonpResponse
- function version

### gap-src/Dashboard.js (5 member(s))

- gap-src/Dashboard.js
- function getActiveUsers
- function getDashboard
- function getSummary
- function getTopTechnician

### gap-src/16. backend-patch-v43.js (4 member(s))

- gap-src/16. backend-patch-v43.js
- function checkAuth
- function getWOStats
- function updateWorkOrder

### gap-src/backend-patch-v43.js (4 member(s))

- gap-src/backend-patch-v43.js
- function checkAuth
- function getWOStats
- function updateWorkOrder

### assets/js/modules/firebase-config.js (3 member(s))

- assets/js/modules/firebase-config.js
- https://www.gstatic.com/firebasejs/12.1.0/firebase-app.js
- https://www.gstatic.com/firebasejs/12.1.0/firebase-messaging.js

### fs (2 member(s))

- fs
- patch.js

### gap-src/17. ActivityMigration.js (2 member(s))

- gap-src/17. ActivityMigration.js
- function repairLegacyActivityRows

### gap-src/18. EmailActivityMigration.js (2 member(s))

- gap-src/18. EmailActivityMigration.js
- function repairLegacyEmailActivityRows

### gap-src/19. WorkOrderReportSync.js (2 member(s))

- gap-src/19. WorkOrderReportSync.js
- function syncReportStatusFromWO_

### gap-src/Config.js (2 member(s))

- gap-src/Config.js
- function testFolder

### gap-src/Upload.js (2 member(s))

- gap-src/Upload.js
- function uploadPhoto

### assets/js/core/api.js (1 member(s))

- assets/js/core/api.js

### assets/js/core/app.js (1 member(s))

- assets/js/core/app.js

### assets/js/core/components/card.js (1 member(s))

- assets/js/core/components/card.js

### assets/js/core/components/chart.js (1 member(s))

- assets/js/core/components/chart.js

### assets/js/core/components/profile.js (1 member(s))

- assets/js/core/components/profile.js

### assets/js/core/components/sidebar.js (1 member(s))

- assets/js/core/components/sidebar.js

### assets/js/core/components/timeline.js (1 member(s))

- assets/js/core/components/timeline.js

### assets/js/core/formatter.js (1 member(s))

- assets/js/core/formatter.js

### assets/js/core/offline.js (1 member(s))

- assets/js/core/offline.js

### assets/js/core/session.js (1 member(s))

- assets/js/core/session.js

### assets/js/core/storage.js (1 member(s))

- assets/js/core/storage.js

### assets/js/core/ui.js (1 member(s))

- assets/js/core/ui.js

### assets/js/core/utils.js (1 member(s))

- assets/js/core/utils.js

### assets/js/modules/approval.js (1 member(s))

- assets/js/modules/approval.js

### assets/js/modules/auth.js (1 member(s))

- assets/js/modules/auth.js

### assets/js/modules/dashboard.js (1 member(s))

- assets/js/modules/dashboard.js

### assets/js/modules/electricity.js (1 member(s))

- assets/js/modules/electricity.js

### assets/js/modules/history.js (1 member(s))

- assets/js/modules/history.js

### assets/js/modules/notification.js (1 member(s))

- assets/js/modules/notification.js

### assets/js/modules/report.js (1 member(s))

- assets/js/modules/report.js

### assets/js/modules/userHistory.js (1 member(s))

- assets/js/modules/userHistory.js

### assets/js/modules/userProfile.js (1 member(s))

- assets/js/modules/userProfile.js

### assets/js/modules/userReport.js (1 member(s))

- assets/js/modules/userReport.js

### assets/js/modules/workorder.js (1 member(s))

- assets/js/modules/workorder.js

### config/config.js (1 member(s))

- config/config.js

### sw.js (1 member(s))

- sw.js

## God Nodes

Nodes with unusually high fan-in + fan-out relative to the rest of this graph — often a sign of a shared utility, a bottleneck, or a module that has taken on too many responsibilities.

- assets/js/modules/monitoring.js
- gap-src/Auth.js
- gap-src/Email.js
- gap-src/PushNotification.js
- gap-src/UtilityElectricity.js
- function failed
- function getElectricityDashboardEnhanced
- function getElectricityRepositoryEnhanced
- function saveError
- function success
- gap-src/Utils.js
- gap-src/WorkOrder.js
- gap-src/WorkOrderCost.js

## Structural Surprises

- assets/js/modules/monitoring.js has 17 connections (fan-in + fan-out) — well above the graph average of 3.7. Likely a god node / hotspot worth reviewing for excessive coupling.
- gap-src/Auth.js has 18 connections (fan-in + fan-out) — well above the graph average of 3.7. Likely a god node / hotspot worth reviewing for excessive coupling.
- gap-src/Email.js has 12 connections (fan-in + fan-out) — well above the graph average of 3.7. Likely a god node / hotspot worth reviewing for excessive coupling.
- gap-src/PushNotification.js has 12 connections (fan-in + fan-out) — well above the graph average of 3.7. Likely a god node / hotspot worth reviewing for excessive coupling.
- gap-src/UtilityElectricity.js has 57 connections (fan-in + fan-out) — well above the graph average of 3.7. Likely a god node / hotspot worth reviewing for excessive coupling.
- function failed has 23 connections (fan-in + fan-out) — well above the graph average of 3.7. Likely a god node / hotspot worth reviewing for excessive coupling.
- function getElectricityDashboardEnhanced has 14 connections (fan-in + fan-out) — well above the graph average of 3.7. Likely a god node / hotspot worth reviewing for excessive coupling.
- function getElectricityRepositoryEnhanced has 19 connections (fan-in + fan-out) — well above the graph average of 3.7. Likely a god node / hotspot worth reviewing for excessive coupling.
- function saveError has 25 connections (fan-in + fan-out) — well above the graph average of 3.7. Likely a god node / hotspot worth reviewing for excessive coupling.
- function success has 27 connections (fan-in + fan-out) — well above the graph average of 3.7. Likely a god node / hotspot worth reviewing for excessive coupling.
- gap-src/Utils.js has 27 connections (fan-in + fan-out) — well above the graph average of 3.7. Likely a god node / hotspot worth reviewing for excessive coupling.
- gap-src/WorkOrder.js has 19 connections (fan-in + fan-out) — well above the graph average of 3.7. Likely a god node / hotspot worth reviewing for excessive coupling.
- gap-src/WorkOrderCost.js has 12 connections (fan-in + fan-out) — well above the graph average of 3.7. Likely a god node / hotspot worth reviewing for excessive coupling.

## Open Questions

- 26 node(s) have no incoming or outgoing edges (assets/js/core/api.js, assets/js/core/app.js, assets/js/core/components/card.js, assets/js/core/components/chart.js, assets/js/core/components/profile.js, assets/js/core/components/sidebar.js, assets/js/core/components/timeline.js, assets/js/core/formatter.js, assets/js/core/offline.js, assets/js/core/session.js, ...) — dead code, an entry point, or a gap in extraction?
- The graph has 53 disconnected components — the largest has 58 node(s). Confirm this reflects real module boundaries rather than missed cross-file edges.
