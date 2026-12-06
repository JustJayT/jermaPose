// POST /api/review {id, decision: approved|rejected|pending}  (header x-admin-key)  -> moves a clip
// GET  /api/review  (header x-admin-key)  -> {ok: true} when the key is right
import { getDb, STATUSES, isAdmin, send, readJson } from "./_db.js";

export default async function handler(req, res) {
  try {
    if (!process.env.ADMIN_KEY) return send(res, 500, { error: "ADMIN_KEY isn't set in the Vercel project's environment variables." });
    if (!isAdmin(req)) return send(res, 401, { error: "Wrong admin password." });
    if (req.method === "GET") return send(res, 200, { ok: true });
    if (req.method !== "POST") return send(res, 405, { error: "GET or POST only" });
    const db = await getDb();
    const { id, decision } = await readJson(req);
    const clip = await db.get("clip:" + id);
    if (!clip) return send(res, 404, { error: "No such clip." });
    if (!STATUSES.includes(decision)) return send(res, 400, { error: "decision must be approved, rejected or pending" });
    for (const s of STATUSES) await db.zrem("z:" + s, id);
    await db.zadd("z:" + decision, { score: clip.created, member: id });
    return send(res, 200, { ok: true });
  } catch (e) {
    return send(res, 500, { error: "Something went wrong: " + e.message });
  }
}
