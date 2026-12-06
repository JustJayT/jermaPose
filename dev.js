// Try the site on your own computer:  node dev.js   then open http://localhost:3000
// (No database needed: without one, clips are kept in memory until you stop it. Set ADMIN_KEY to try reviewing.)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const PORT = Number(process.env.PORT || 3000);
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
const root = path.resolve("public");

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname.startsWith("/api/")) {
    const name = url.pathname.slice(5).replace(/[^a-z]/g, "");
    if (!fs.existsSync(`api/${name}.js`)) { res.statusCode = 404; return res.end("no such api"); }
    req.query = Object.fromEntries(url.searchParams);
    const mod = await import(`./api/${name}.js`);
    return mod.default(req, res);
  }
  let file = path.join(root, url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.statusCode = 404; return res.end("not found"); }
  res.setHeader("Content-Type", types[path.extname(file)] || "application/octet-stream");
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log(`Jerma Cam Clips on http://localhost:${PORT}`));
