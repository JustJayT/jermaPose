// GET  /api/clips?status=pending|approved|rejected  -> newest clips (up to 300)
// POST /api/clips {clips: [{video, title, start, end, box}], by}  -> saves them as pending
import crypto from "node:crypto";
import { getDb, STATUSES, ipHash, send, readJson, withVotes } from "./_db.js";

const ID = /^[A-Za-z0-9_-]{11}$/;
const PER_HOUR = 120;                       // clips one person may send in an hour

function clean(c) {
  const video = String(c.video || "");
  const start = Number(c.start), end = Number(c.end);
  if (!ID.test(video)) return "a clip has no valid YouTube video";
  if (!isFinite(start) || !isFinite(end) || start < 0 || end - start < 1) return "a clip is shorter than 1 second";
  if (end - start > 4 * 3600) return "a clip is longer than 4 hours";
  let box = null;
  if (c.box != null) {
    if (!Array.isArray(c.box) || c.box.length !== 4) return "a crop box is broken";
    box = c.box.map(Number);
    const [x0, y0, x1, y1] = box;
    if (!box.every(v => isFinite(v) && v >= 0 && v <= 1) || x1 - x0 < 0.02 || y1 - y0 < 0.02) return "a crop box is too small";
    box = box.map(v => Math.round(v * 10000) / 10000);
  }
  return { video, title: String(c.title || "").slice(0, 200), start: Math.round(start * 10) / 10, end: Math.round(end * 10) / 10, box };
}

export default async function handler(req, res) {
  try {
    const db = await getDb();
    if (req.method === "GET") {
      const url = new URL(req.url, "http://x");
      const status = STATUSES.includes(url.searchParams.get("status")) ? url.searchParams.get("status") : "pending";
      const ids = await db.zrange("z:" + status, 0, 299, { rev: true });
      const clips = ids.length ? await db.mget(...ids.map(i => "clip:" + i)) : [];
      const counts = {};
      for (const s of STATUSES) counts[s] = await db.zcard("z:" + s);
      return send(res, 200, { clips: await withVotes(db, clips), counts, memory: !!db.memory });
    }
    if (req.method !== "POST") return send(res, 405, { error: "GET or POST only" });
    const body = await readJson(req);
    const list = Array.isArray(body.clips) ? body.clips : [];
    if (!list.length) return send(res, 400, { error: "No clips sent." });
    if (list.length > 40) return send(res, 400, { error: "At most 40 clips at once." });
    const clips = [];
    for (const c of list) {
      const r = clean(c);
      if (typeof r === "string") return send(res, 400, { error: "Not saved: " + r + "." });
      clips.push(r);
    }
    const who = ipHash(req);
    const hourKey = `rl:${who}:${Math.floor(Date.now() / 3600e3)}`;
    const used = await db.incrby(hourKey, clips.length);
    await db.expire(hourKey, 3700);
    if (used > PER_HOUR) return send(res, 429, { error: `That's more than ${PER_HOUR} clips in an hour; try again later.` });
    const by = String(body.by || "").replace(/[<>]/g, "").slice(0, 40);
    const now = Date.now();
    for (const [i, c] of clips.entries()) {
      const id = crypto.randomBytes(6).toString("hex");
      await db.set("clip:" + id, { id, ...c, by, who, created: now + i });
      await db.zadd("z:pending", { score: now + i, member: id });
    }
    return send(res, 200, { saved: clips.length });
  } catch (e) {
    return send(res, 500, { error: "Something went wrong: " + e.message });
  }
}
