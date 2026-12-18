import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const site = "https://prakash-dehuri.github.io/";
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const validPath = path => /^(?:index\.html|(?:assets|fonts)\/[\w.-]+(?:\/[\w.-]+)*)$/.test(path)
    && !path.split("/").some(part => part.startsWith("."));

export function manifestFor(directory, revision) {
    const files = {};
    for (const entry of readdirSync(directory, { recursive: true, withFileTypes: true })) {
        if (entry.isDirectory()) continue;
        const file = join(entry.parentPath, entry.name);
        const path = relative(directory, file).split(sep).join("/");
        if (!entry.isFile()) throw new Error("Unexpected non-file in deployment");
        if (path === "release.json") continue;
        if (!validPath(path)) throw new Error("Unexpected deployment path: " + path);
        files[path] = digest(readFileSync(file));
    }
    if (!files["index.html"]) throw new Error("Missing production HTML");
    return { revision, files };
}

async function download(path, revision) {
    const url = new URL(path, site);
    url.searchParams.set("v", revision);
    const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(path + " returned " + response.status);
    return Buffer.from(await response.arrayBuffer());
}

export async function verifyRelease(revision, load = download, expectedDigest) {
    const manifest = await load("release.json", revision);
    if (expectedDigest && digest(manifest) !== expectedDigest) throw new Error("Waiting for the verified release manifest");
    const { revision: deployed, files } = JSON.parse(manifest);
    if (deployed !== revision) throw new Error("Live revision differs from " + revision);
    if (!files?.["index.html"] || !Object.keys(files).some(file => file.endsWith(".js")) ||
        !Object.keys(files).some(file => file.endsWith(".css"))) throw new Error("Incomplete release");
    const paths = Object.keys(files);
    for (const path of paths) {
        if (!validPath(path)) throw new Error("Invalid path in release manifest");
    }
    for (let i = 0; i < paths.length; i += 4) {
        await Promise.all(paths.slice(i, i + 4).map(async path => {
            const body = await load(path === "index.html" ? "/" : path, revision);
            if (!body.length || digest(body) !== files[path]) throw new Error("Content mismatch for " + path);
        }));
    }
    return paths.length;
}

async function main() {
    const [command, sha] = process.argv.slice(2);
    const revision = sha || execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
    if (!/^[a-f0-9]{40}$/.test(revision)) throw new Error("Expected a full Git commit SHA");
    if (command === "prepare") {
        const manifest = JSON.stringify(manifestFor("dist", revision));
        writeFileSync("dist/release.json", manifest);
        console.log(digest(manifest));
        return;
    }
    if (command !== "verify") throw new Error("Use prepare or verify");
    // Pages can serve the old index for a short time after publishing.
    for (let attempt = 1; ; attempt++) {
        try {
            const count = await verifyRelease(revision, download, process.env.RELEASE_DIGEST);
            console.log("Verified", revision, "and", count, "live files at", site);
            return;
        } catch (error) {
            if (attempt >= 10) throw error;
            console.warn("Pages verification attempt", attempt, error.message);
            await delay(12000);
        }
    }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
