"use strict";

const { setCors, json, getBearerToken } = require("../_lib/http");
const { gasPost, verifyAdmin } = require("../_lib/gas");

function timestampToMs(value) {
  if (value === null || value === undefined || value === "") return 0;
  if (value instanceof Date) return value.getTime();
  var s = String(value).trim();
  var m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(s);
  if (m) return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]) - 7, Number(m[5]), Number(m[6]));
  var d = new Date(s);
  return isNaN(d.getTime()) ? 0 : d.getTime();
}

function normalizeLogsResponse(r) {
  if (!r || typeof r !== "object") {
    return { success: false, message: "Respons server tidak valid.", code: "LOGS_BAD_RESPONSE" };
  }
  if (r.success === false) {
    return { success: false, message: r.message || "Gagal mengambil log email.", code: r.code || "LOGS_FAILED" };
  }

  var logs = null;
  var total = r.total;
  var page = r.page;
  var limit = r.limit;

  if (r.data && Array.isArray(r.data.logs)) {
    logs = r.data.logs;
    if (total === undefined) total = r.data.total;
    if (page === undefined) page = r.data.page;
    if (limit === undefined) limit = r.data.limit;
  } else if (Array.isArray(r.data)) {
    logs = r.data;
  } else if (Array.isArray(r.logs)) {
    logs = r.logs;
  } else if (r.data && Array.isArray(r.data.data)) {
    logs = r.data.data;
  }

  if (!Array.isArray(logs)) {
    return { success: false, message: r.message || "Format data log email tidak dikenali.", code: "LOGS_BAD_SHAPE" };
  }

  logs = logs.slice().sort(function (a, b) {
    return timestampToMs(b && b.timestamp) - timestampToMs(a && a.timestamp);
  });

  var latestTimestamp = "";
  if (logs && logs.length) {
    latestTimestamp = logs[0] && logs[0].timestamp ? String(logs[0].timestamp) : "";
  }

  var totalN = Number(total);
  var pageN = Number(page);
  var limitN = Number(limit);

  return {
    success: true,
    data: {
      logs: logs,
      total: Number.isFinite(totalN) && totalN > 0 ? Math.floor(totalN) : logs.length,
      page: Number.isFinite(pageN) && pageN > 0 ? Math.floor(pageN) : 1,
      limit: Number.isFinite(limitN) && limitN > 0 ? Math.floor(limitN) : logs.length,
      latestTimestamp: latestTimestamp
    }
  };
}

module.exports = async function handler(req, res) {
  setCors(req, res);
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.setHeader("Pragma", "no-cache");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return json(res, 405, { success: false, message: "Method not allowed." });
  try {
    const token = getBearerToken(req, {});
    const auth = await verifyAdmin(token);
    if (!auth.ok) return json(res, auth.status, { success: false, message: auth.message });

    const url = new URL(req.url, "http://localhost");
    const page = Math.max(1, Number(url.searchParams.get("page") || 1));
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") || 20)));
    const q = String(url.searchParams.get("q") || "").trim();
    const module = String(url.searchParams.get("module") || "").trim();
    const status = String(url.searchParams.get("status") || "").trim();
    const since = String(url.searchParams.get("since") || "").trim();

    const r = await gasPost("getEmailLogs", { page, limit, q, module, status, since }, token);
    return json(res, 200, normalizeLogsResponse(r));
  } catch (err) {
    return json(res, 400, { success: false, message: err.message || "Gagal mengambil log email.", code: err.code || "LOGS_FAILED" });
  }
};
