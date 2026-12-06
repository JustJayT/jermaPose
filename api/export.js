// GET /api/export  (header x-admin-key, or ?key=)  -> approved clips in jerma_bad_apple.py's labels.json shape
import { getDb, isAdmin, send } from "./_db.js";

export default async function handler(req, res) {
  try {
    if (!isAdmin(req)) return send(res, 401, { error: "Wrong admin password." });
    const db = await getDb();
    const ids = await db.zrange("z:approved", 0, -1);
    const clips = ids.length ? (await db.mget(...ids.map(i => "clip:" + i))).filter(Boolean) : [];
    const labels = {}, videos = {};
    for (const c of clips) {
      const e = (labels[c.video] = labels[c.video] || { skip: false, sections: [] });
      e.sections.push(c.box ? { start: c.start, end: c.end, view: "box", box: c.box } : { start: c.start, end: c.end, view: "full" });
      videos[c.video] = videos[c.video] || { id: c.video, title: c.title || c.video, url: "https://www.youtube.com/watch?v=" + c.video };
    }
    for (const e of Object.values(labels)) e.sections.sort((a, b) => a.start - b.start);
    return send(res, 200, { labels, videos: Object.values(videos), clips: clips.length });
  } catch (e) {
    return send(res, 500, { error: "Something went wrong: " + e.message });
  }
}
