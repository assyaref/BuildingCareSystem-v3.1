"use strict";

const { setCors, json, getBearerToken } = require("../_lib/http");
const { gasPost, verifyAdmin } = require("../_lib/gas");

module.exports = async function handler(req, res) {
  setCors(req, res);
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

    const r = await gasPost("getEmailLogs", { page, limit, q, module, status }, token);
    if (!r || !r.success) return json(res, 400, { success: false, message: (r && r.message) || "Gagal mengambil log email." });
    return json(res, 200, r);
  } catch (err) {
    return json(res, 400, { success: false, message: err.message || "Gagal mengambil log email.", code: err.code || "LOGS_FAILED" });
  }
};
