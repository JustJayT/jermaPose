// Storage: Upstash Redis (added to the project from Vercel's Storage tab), or, with no database set up,
// a throwaway in-memory store so the site can be tried locally.
import crypto from "node:crypto";

let db = null;

function memoryStore() {
  const kv = new Map(), z = new Map(), h = new Map(), exp = new Map();
  const alive = k => { const e = exp.get(k); if (e && e < Date.now()) { kv.delete(k); exp.delete(k); return false; } return kv.has(k); };
  return {
    memory: true,
    async get(k) { return alive(k) ? kv.get(k) : null; },
    async mget(...ks) { return ks.flat().map(k => (alive(k) ? kv.get(k) : null)); },
    async set(k, v, o = {}) {
      if (o.nx && alive(k)) return null;
      kv.set(k, v); if (o.ex) exp.set(k, Date.now() + o.ex * 1000); return "OK";
    },
    async incrby(k, n) { const v = (alive(k) ? kv.get(k) : 0) + n; kv.set(k, v); return v; },
    async expire(k, s) { exp.set(k, Date.now() + s * 1000); return 1; },
    async zadd(k, { score, member }) { if (!z.has(k)) z.set(k, new Map()); z.get(k).set(member, score); return 1; },
    async zrem(k, m) { return z.get(k)?.delete(m) ? 1 : 0; },
    async zcard(k) { return z.get(k)?.size || 0; },
    async zrange(k, a, b, o = {}) {
      const all = [...(z.get(k) || new Map()).entries()].sort((x, y) => x[1] - y[1]).map(x => x[0]);
      if (o.rev) all.reverse();
      return all.slice(a, b === -1 ? undefined : b + 1);
    },
    async hincrby(k, f, n) { if (!h.has(k)) h.set(k, {}); const o = h.get(k); o[f] = (o[f] || 0) + n; return o[f]; },
    async hgetall(k) { return h.has(k) ? { ...h.get(k) } : null; },
  };
}

export async function getDb() {
  if (db) return db;
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    const { Redis } = await import("@upstash/redis");
    db = new Redis({ url, token });
  } else {
    console.warn("No Upstash Redis set up: using a temporary in-memory store (everything is lost on restart).");
    db = memoryStore();
  }
  return db;
}

export const STATUSES = ["pending", "approved", "rejected"];

export function ipHash(req) {
  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "?").split(",")[0].trim();
  return crypto.createHash("sha256").update(ip + (process.env.ADMIN_KEY || "salt")).digest("hex").slice(0, 16);
}

export function isAdmin(req) {
  const key = process.env.ADMIN_KEY;
  const given = req.headers["x-admin-key"] || (req.query && req.query.key);
  if (!key || !given) return false;
  const a = Buffer.from(String(given)), b = Buffer.from(key);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function send(res, code, body) {
  res.statusCode = code;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

export async function readJson(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body || "{}");
  const chunks = [];
  let size = 0;
  for await (const c of req) { size += c.length; if (size > 200_000) throw new Error("too big"); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString() || "{}");
}

export async function withVotes(db, clips) {
  return Promise.all(clips.filter(Boolean).map(async c => {
    const v = (await db.hgetall("votes:" + c.id)) || {};
    return { ...c, yes: Number(v.yes || 0), no: Number(v.no || 0) };
  }));
}
