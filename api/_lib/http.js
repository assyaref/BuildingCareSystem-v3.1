"use strict";

function getAllowedOrigin(req) {
  const origin = String(req.headers.origin || "").trim();
  const allowList = String(process.env.CORS_ALLOW_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const vercelUrl = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "";
  const prod = String(process.env.APP_ORIGIN || "").trim();
  const defaults = [prod, vercelUrl, "http://localhost:3000", "http://localhost:5173", "http://127.0.0.1:5500"].filter(Boolean);
  const allowed = new Set([...defaults, ...allowList]);

  if (!origin) return prod || vercelUrl || "*";
  if (allowed.has(origin)) return origin;
  // Allow same-site vercel preview domains for this project when APP_ORIGIN not set.
  if (!prod && /\.vercel\.app$/i.test(new URL(origin).hostname)) return origin;
  return "";
}

function setCors(req, res) {
  const origin = getAllowedOrigin(req);
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-BCS-Token");
  res.setHeader("Access-Control-Max-Age", "86400");
}

function json(res, status, payload) {
  res.status(status);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  try { return JSON.parse(raw); } catch (_) {
    const err = new Error("Body JSON tidak valid.");
    err.code = "BAD_JSON";
    throw err;
  }
}

function getBearerToken(req, body) {
  const h = String(req.headers.authorization || "");
  if (h.toLowerCase().startsWith("bearer ")) return h.slice(7).trim();
  const x = String(req.headers["x-bcs-token"] || "").trim();
  if (x) return x;
  if (body && body.token) return String(body.token).trim();
  return "";
}

module.exports = { setCors, json, readJsonBody, getBearerToken };
