import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";

const contentTypes = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".jpg": "image/jpeg",
  ".webmanifest": "application/manifest+json; charset=utf-8",
};
const files = new Set(["index.html", "styles.css", "script.js", "data.js", "storage.js", "photos.js", "report.js", "sw.js", "manifest.webmanifest", "assets/bagtrace.svg", "assets/luggage.jpg", "assets/field-case.jpg", "assets/weekender.jpg"]);
const port = Number(process.env.PORT || 4173);

createServer(async (request, response) => {
  const path = new URL(request.url, "http://localhost").pathname.slice(1) || "index.html";
  if (!files.has(path)) { response.writeHead(404).end("Not found"); return; }
  try {
    const body = await readFile(new URL(path, import.meta.url));
    response.writeHead(200, { "Content-Type": contentTypes[extname(path)], "Cache-Control": "no-cache" });
    response.end(body);
  } catch {
    response.writeHead(500).end("Could not read the app file");
  }
}).listen(port, "127.0.0.1", () => console.log(`Bagtrace is running at http://localhost:${port}`));
