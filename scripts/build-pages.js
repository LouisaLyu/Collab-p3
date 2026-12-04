import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const output = new URL("dist/", root);
const files = [
  "index.html", "styles.css", "script.js", "data.js", "storage.js", "photos.js", "report.js",
  "manifest.webmanifest", "assets/bagtrace.svg", "assets/luggage.jpg", "assets/field-case.jpg",
  "assets/weekender.jpg", "sw.js",
];
const contents = await Promise.all(files.map((file) => readFile(new URL(file, root))));
const hash = createHash("sha256");
for (const [index, file] of files.entries()) {
  hash.update(file).update("\0").update(contents[index]).update("\0");
}
const version = hash.digest("hex").slice(0, 16);

await mkdir(new URL("assets/", output), { recursive: true });
await Promise.all(files.map((file, index) => {
  const data = file === "sw.js"
    ? contents[index].toString("utf8").replace('const cacheVersion = "dev";', `const cacheVersion = "${version}";`)
    : contents[index];
  return writeFile(new URL(file, output), data);
}));
console.log(`Built Bagtrace in dist/ (version ${version}).`);
