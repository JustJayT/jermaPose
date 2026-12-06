// POST /api/vote {id, yes: true|false}  -> one vote per person per clip
import { getDb, ipHash, send, readJson } from "./_db.js";

export default async function handler(req, res) {
  try {
    if (req.method !== "POST") return send(res, 405, { error: "POST only" });
    const db = await getDb();
    const { id, yes } = await readJson(req);
    if (!/^[0-9a-f]{12}$/.test(String(id)) || !(await db.get("clip:" + id))) return send(res, 404, { error: "No such clip." });
    const first = await db.set(`vote:${id}:${ipHash(req)}`, yes ? "y" : "n", { nx: true, ex: 60 * 60 * 24 * 90 });
    if (!first) return send(res, 200, { ok: false, already: true });
    const v = await db.hincrby("votes:" + id, yes ? "yes" : "no", 1);
    return send(res, 200, { ok: true, count: v });
  } catch (e) {
    return send(res, 500, { error: "Something went wrong: " + e.message });
  }
}
