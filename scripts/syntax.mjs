import { readdirSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

function checkDirectory(directory) {
    for (const item of readdirSync(directory, { withFileTypes: true })) {
        if (item.name.startsWith(".") || ["dist", "node_modules"].includes(item.name)) continue;
        const path = join(directory, item.name);
        if (item.isDirectory()) checkDirectory(path);
        if (item.isFile() && /\.(?:mjs|cjs|js)$/.test(path)) {
            console.log("Checking", path);
            execFileSync(process.execPath, ["--check", path], { stdio: "inherit" });
        }
    }
}

checkDirectory(".");
