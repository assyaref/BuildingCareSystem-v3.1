# Graph Report - BuildingCareSystem-v3.1  (2026-12-19)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 714 nodes · 1582 edges · 62 communities (31 shown, 31 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 90 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `0e810f4d`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- MeetingRoom.js
- UtilityElectricity.js
- email-service.js
- history.js
- meetingRoom.js
- Utils.js
- sidebar.js
- admin.js
- app.js
- dashboard.js
- WorkOrder.js
- Auth.js
- Email.js
- monitoring.js
- EmailConfig.js
- PushNotification.js
- Report.js
- WorkOrderCost.js
- manifest.json
- Admin.js
- firebase-config.js
- PM.js
- appsscript.json
- Monitoring.js
- Asset.js
- Config.js
- package.json
- code.js
- Dashboard.js
- vercel.json
- 16. backend-patch-v43.js
- backend-patch-v43.js
- graphify
- patch.js
- offline.js
- ui.js
- approval.js
- electricity.js
- notification.js
- report.js
- userBooking.js
- userHistory.js
- userReport.js
- workorder.js
- config/config.js
- sw.js

## God Nodes (most connected - your core abstractions)
1. `_mrStr()` - 33 edges
2. `success()` - 27 edges
3. `saveError()` - 25 edges
4. `failed()` - 23 edges
5. `createMeetingBooking()` - 21 edges
6. `_mrAuth()` - 20 edges
7. `getElectricityRepositoryEnhanced()` - 19 edges
8. `_mrNotifyBookingStatus()` - 17 edges
9. `_mrRows()` - 17 edges
10. `Api` - 17 edges

## Surprising Connections (you probably didn't know these)
- `Api` --indirect_call--> `approveReport()`  [INFERRED]
  assets/js/core/api.js → gap-src/Approval.js
- `Api` --indirect_call--> `getPendingApproval()`  [INFERRED]
  assets/js/core/api.js → gap-src/Approval.js
- `Api` --indirect_call--> `rejectReport()`  [INFERRED]
  assets/js/core/api.js → gap-src/Approval.js
- `Api` --indirect_call--> `heartbeat()`  [INFERRED]
  assets/js/core/api.js → gap-src/Auth.js
- `Api` --indirect_call--> `createElectricityRecord()`  [INFERRED]
  assets/js/core/api.js → gap-src/UtilityElectricity.js

## Import Cycles
- None detected.

## Communities (62 total, 31 thin omitted)

### Community 0 - "MeetingRoom.js"
Cohesion: 0.08
Nodes (95): approveMeetingBooking(), BOOKING_STATUS, cancelMeetingBooking(), createMeetingBooking(), createMeetingRoom(), deactivateMeetingRoom(), getBookingSummary(), getMeetingBookingDetail() (+87 more)

### Community 1 - "UtilityElectricity.js"
Cohesion: 0.10
Nodes (61): Api, approveReport(), getPendingApproval(), rejectReport(), buildElectricityRepository_(), clearElectricityCache(), clearElectricityCacheEnhanced(), createElectricityRecord() (+53 more)

### Community 2 - "email-service.js"
Cohesion: 0.12
Nodes (37): INTERNAL_TOKEN, crypto, decryptString(), encryptString(), getKey(), isEncrypted(), buildTransportOptions(), classifyError() (+29 more)

### Community 3 - "history.js"
Cohesion: 0.13
Nodes (32): Utils, applyFilters(), bindEvents(), cacheDom(), callApi(), escapeHtml(), exportDetailPDF(), exportExcel() (+24 more)

### Community 4 - "meetingRoom.js"
Cohesion: 0.17
Nodes (34): api(), approve(), bind(), detail(), editRoom(), esc(), fmtDate(), fmtDT() (+26 more)

### Community 5 - "Utils.js"
Cohesion: 0.13
Nodes (18): addRow(), deleteRow(), failed(), failure(), findUser(), findUserByNik(), generateId(), getSheet() (+10 more)

### Community 6 - "sidebar.js"
Cohesion: 0.12
Nodes (20): bindEvents(), buildMenu(), closeMobileSidebar(), ensureLogoutModal(), getCurrentPage(), getInitials(), getSession(), getUser() (+12 more)

### Community 7 - "admin.js"
Cohesion: 0.20
Nodes (23): bindEvents(), debounce(), escapeHtml(), filterUsers(), formatLastLogin(), formatRole(), formatStatus(), getInitials() (+15 more)

### Community 8 - "app.js"
Cohesion: 0.14
Nodes (15): decorate(), escapeHtml(), get(), getSession(), getStorage(), joyFire(), joySuccess(), normalizeArgs() (+7 more)

### Community 9 - "dashboard.js"
Cohesion: 0.22
Nodes (20): init(), loadDashboard(), loadOnlineUsers(), loadUser(), refresh(), renderActivity(), renderCategoryChart(), renderCostChart() (+12 more)

### Community 10 - "WorkOrder.js"
Cohesion: 0.19
Nodes (17): buildWorkOrderCostMap_(), completeWorkOrder(), createWorkOrder(), createWorkOrderCost(), deleteWorkOrder(), deleteWorkOrderCost(), deleteWorkOrderCostsByWO_(), getWorkOrder() (+9 more)

### Community 11 - "Auth.js"
Cohesion: 0.24
Nodes (18): checkAuth(), cleanupExpiredSessions(), createSession(), createUser(), deactivateOtherSessions(), deactivateSessionsByEmail(), ensureSessionDeviceColumns(), ensureSuperAdmin() (+10 more)

### Community 12 - "Email.js"
Cohesion: 0.21
Nodes (14): bcsBuildInlineLogoOptions_(), bcsBuildMailPayload_(), bcsGetEmailServiceConfig_(), bcsGetLogoBlob_(), bcsSendEmail_(), generateEmailHTML(), generateEmailPlainText(), generateEmailSubject() (+6 more)

### Community 13 - "monitoring.js"
Cohesion: 0.23
Nodes (14): DOM, init(), initDarkMode(), loadActiveUsers(), loadMonitoring(), loadUserInfo(), renderActivity(), renderCharts() (+6 more)

### Community 14 - "EmailConfig.js"
Cohesion: 0.23
Nodes (13): _emailNowIso_(), _emailNowWib_(), ensureEmailLogSheet_(), getEmailConfig(), getEmailConfigStore_(), getEmailLogs(), getEmailLogsStore_(), _getScriptProp_() (+5 more)

### Community 15 - "PushNotification.js"
Cohesion: 0.29
Nodes (12): base64UrlEncode_(), deactivatePushToken_(), getActivePushTokens_(), getFcmAccessToken_(), getFcmCredentials_(), getPushSheet_(), registerPushToken(), sendFcmToToken_() (+4 more)

### Community 16 - "Report.js"
Cohesion: 0.22
Nodes (10): getMyTask(), getMyWorkOrder(), getNotifications(), getReport(), getReports(), getSLAAnalytics(), getTechnicianKPI(), updateReport() (+2 more)

### Community 17 - "WorkOrderCost.js"
Cohesion: 0.33
Nodes (11): buildWorkOrderCostMap_(), deleteWorkOrderCost(), getWOCostById_(), getWOCostRows_(), getWorkOrderByIdForCost_(), getWorkOrderCosts(), getWorkOrderCostSummary(), normalizeWOCostCategory_() (+3 more)

### Community 18 - "manifest.json"
Cohesion: 0.15
Nodes (12): background_color, categories, description, display, icons, name, orientation, prefer_related_applications (+4 more)

### Community 19 - "Admin.js"
Cohesion: 0.38
Nodes (10): checkAdminAccess_(), clearActivities(), deleteUser(), findAdminUser_(), getAdminActivities(), getSystemStats(), getUser(), getUsers() (+2 more)

### Community 20 - "firebase-config.js"
Cohesion: 0.29
Nodes (6): BCS_FIREBASE_CONFIG, enable(), getCurrentUser(), initForegroundListener(), loadFirebase(), sendTokenToBackend()

### Community 21 - "PM.js"
Cohesion: 0.33
Nodes (8): createPM(), generateNextPM(), getDuePM(), getPMDashboard(), getPMList(), getPMMonthlyTrend(), testPM(), updatePM()

### Community 22 - "appsscript.json"
Cohesion: 0.22
Nodes (8): dependencies, exceptionLogging, oauthScopes, runtimeVersion, timeZone, webapp, access, executeAs

### Community 24 - "Monitoring.js"
Cohesion: 0.42
Nodes (8): getAssets(), getMonitoringDashboard(), getMonitoringOverview(), getPMDashboard(), getRecentActivity(), getRecentErrors(), getSystemHealth(), getTopTechnician()

### Community 25 - "Asset.js"
Cohesion: 0.39
Nodes (6): createAsset(), deleteAsset(), getAssetById(), getAssets(), saveAssetHistory(), updateAsset()

### Community 26 - "Config.js"
Cohesion: 0.25
Nodes (6): CACHE, CONFIG, ELECTRICITY, REPORT_COLUMN, SECURITY, SHEET

### Community 27 - "package.json"
Cohesion: 0.29
Nodes (7): dependencies, nodemailer@^10.6.8, name, private, type, version, nodemailer

### Community 28 - "code.js"
Cohesion: 0.60
Nodes (4): doGet(), doPost(), jsonpResponse(), version()

### Community 29 - "Dashboard.js"
Cohesion: 0.60
Nodes (3): getActiveUsers(), getDashboard(), getSummary()

### Community 30 - "vercel.json"
Cohesion: 0.40
Nodes (4): cleanUrls, headers, rewrites, trailingSlash

### Community 34 - "graphify"
Cohesion: 0.50
Nodes (3): npx, graphify, @dreamtree-org/graphify

## Knowledge Gaps
- **2 isolated node(s):** `npx`, `@dreamtree-org/graphify`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 168 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **31 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Api` connect `UtilityElectricity.js` to `Auth.js`?**
  _High betweenness centrality (0.007) - this node is a cross-community bridge._
- **What connects `npx`, `@dreamtree-org/graphify` to the rest of the system?**
  _2 weakly-connected nodes found - possible missing edges._
- **Should `MeetingRoom.js` be split into smaller, more focused modules?**
  _Cohesion score 0.07717171717171717 - nodes in this community are weakly interconnected._
- **Why does `heartbeat()` connect `Auth.js` to `UtilityElectricity.js`?**
  _High betweenness centrality (0.005) - this node is a cross-community bridge._
- **Should `UtilityElectricity.js` be split into smaller, more focused modules?**
  _Cohesion score 0.10402532790592492 - nodes in this community are weakly interconnected._
- **Why does `Session` connect `sidebar.js` to `app.js`?**
  _High betweenness centrality (0.003) - this node is a cross-community bridge._
- **Should `email-service.js` be split into smaller, more focused modules?**
  _Cohesion score 0.11673469387755102 - nodes in this community are weakly interconnected._