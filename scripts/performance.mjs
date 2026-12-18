import { readdirSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";

const html = readFileSync("dist/index.html", "utf8");
const groups = new Map();
for (const path of readdirSync("dist", { recursive: true, withFileTypes: true })) {
    if (!path.isFile()) continue;
    const file = readFileSync(join(path.parentPath, path.name));
    const type = path.name.endsWith(".js")
        ? html.includes("/assets/" + path.name) ? "Initial JS" : "Deferred JS"
        : path.name.endsWith(".css") ? "CSS"
        : path.name.endsWith(".html") ? "HTML"
        : "Images and fonts";
    const row = groups.get(type) ?? { files: 0, bytes: 0, gzip: 0 };
    row.files++;
    row.bytes += file.length;
    row.gzip += gzipSync(file).length;
    groups.set(type, row);
}
console.log("Production sizes in bytes. Gzip is estimated per file, excluding server headers.");
console.table(Object.fromEntries(groups));
console.log("Total production bytes:", [...groups.values()].reduce((sum, row) => sum + row.bytes, 0));
