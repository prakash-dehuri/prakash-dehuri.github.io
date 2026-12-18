import { execFileSync } from "node:child_process";
import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseSync } from "vite";

const origin = "https://prakash-dehuri.github.io";
const privatePath = /(?:^|\/)(?:private|node_modules|playwright-report|test-results(?:-outside)?|blob-report|\.git|\.auth|\.env(?:\..*)?|\.npmrc)(?:\/|$)|\.(?:pdf|pem|key|pfx|zip|tgz|tar\.gz|log)$/i;

// Only enumerate the public tree (or the final Pages artifact), including ignored
// files. Vite copies public/ verbatim, independently of what Git tracks.
function publicFiles(directory, files, prefix = "") {
    if (!lstatSync(directory).isDirectory()) throw new Error("Expected a public directory without symlinks.");
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
        const name = prefix + entry.name;
        const file = join(directory, entry.name);
        if (privatePath.test(name) || entry.isSymbolicLink()) throw new Error("Private path or symlink in public output.");
        if (entry.isDirectory()) publicFiles(file, files, name + "/");
        else {
            if (!entry.isFile() || files.has(name)) throw new Error("Invalid or conflicting public file: " + name);
            files.set(name, readFileSync(file));
        }
    }
}

function sourceFiles(files) {
    const list = (...flags) => execFileSync("git", ["ls-files", "-z", ...flags], {
        encoding: "utf8"
    }).split("\0").filter(Boolean);
    const tracked = list("--cached");
    if (tracked.some(name => privatePath.test(name))) throw new Error("Private path in the Git index.");
    for (const name of [...tracked, ...list("--others", "--exclude-standard")]) {
        if (/^(?:public|scripts|tests|\.github)\//.test(name) || privatePath.test(name)) continue;
        if (!name.startsWith("assets/") && !/\.(?:html|css|m?js|svg)$/i.test(name)) continue;
        const stat = lstatSync(name);
        if (!stat.isFile()) throw new Error("Source assets must be regular files.");
        if (!stat.size && !tracked.includes(name)) {
            console.warn("Empty untracked file (any references to it will fail validation):", name);
            continue;
        }
        files.set(name, readFileSync(name));
    }
}

function attributes(text) {
    const attrs = new Map();
    for (const [, name, double, single, bare] of text.matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
        attrs.set(name.toLowerCase(), double ?? single ?? bare ?? "");
    }
    return attrs;
}

function checkMarkup(name, text, reference, production) {
    const ids = new Set();
    const targets = [];
    const markup = text.replace(/<!--[\s\S]*?-->/g, "").replace(
        /<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (tag, raw, body) => {
            const type = attributes(raw).get("type");
            if (type === "application/ld+json") {
                try { JSON.parse(body); } catch { throw new Error(name + ": malformed JSON-LD"); }
            } else if (body.trim() && (!type || type === "module" || type.endsWith("/javascript"))) {
                checkImports(name + ".js", body, reference, production);
            }
            return "<script" + raw + ">";
        });
    for (const [, tag, raw] of markup.matchAll(/<([a-z][\w:-]*)\b((?:"[^"]*"|'[^']*'|[^'">])*)>/gi)) {
        const a = attributes(raw);
        if (a.has("id")) {
            const id = a.get("id");
            if (!id || ids.has(id)) throw new Error(name + ": empty or duplicate id " + id);
            ids.add(id);
        }
        const element = tag.toLowerCase();
        if (element === "img" && !a.has("alt")) throw new Error(name + ": image missing alt");
        if (a.has("srcset")) {
            for (const [, candidate] of a.get("srcset").matchAll(/(?:^|,\s*)(\S+?)(?:\s+[\d.]+[wx])?(?=,|$)/g)) {
                reference(candidate);
            }
        }
        for (const attr of ["aria-labelledby", "aria-describedby", "aria-controls", "for"]) {
            if (a.has(attr)) targets.push(...a.get(attr).trim().split(/\s+/));
        }
        for (const key of ["src", "href", "xlink:href", "poster"]) {
            if (!a.has(key)) continue;
            const value = a.get(key).trim();
            const target = reference(value, element === "a" || a.get("rel") === "canonical");
            if (target?.path === name && target.hash) targets.push(decodeURIComponent(target.hash.slice(1)));
        }
    }
    for (const target of targets) {
        if (!ids.has(target)) throw new Error(name + ": missing target #" + target);
    }
}

function checkImports(name, text, reference, production) {
    // Use Vite's parser for both source modules and minified, lazy-loaded chunks.
    const parsed = parseSync(name, text);
    if (parsed.errors.length) throw new Error(name + ": invalid JavaScript");
    const { staticImports, staticExports, dynamicImports } = parsed.module;
    function check(specifier) {
        if (/^(?:[./]|https?:)/.test(specifier)) reference(specifier);
        else if (production) throw new Error(name + ": unbundled import");
    }
    for (const { moduleRequest } of staticImports) check(moduleRequest.value);
    for (const { entries } of staticExports) {
        for (const { moduleRequest } of entries) if (moduleRequest) check(moduleRequest.value);
    }
    for (const { moduleRequest } of dynamicImports) {
        const literal = text.slice(moduleRequest.start, moduleRequest.end);
        if (/^(['"\x60])[^'"\x60]+\1$/.test(literal) && !literal.includes("${")) check(literal.slice(1, -1));
    }
}

export function validateSite(files, production = false) {
    if (!files.has("index.html")) throw new Error("Missing index.html");
    for (const [name, bytes] of files) {
        if (privatePath.test(name) || bytes.subarray(0, 5).toString() === "%PDF-") throw new Error("Private document in site files.");
        if (!bytes.length) throw new Error("Empty file: " + name);
        if (!/\.(?:html|svg|css|m?js)$/i.test(name)) continue;
        const text = bytes.toString();
        function reference(value, allowExternal = false) {
            if (!value || value === "#") throw new Error(name + ": empty URL");
            if (/^data:(?:image|font)\//i.test(value)) return;
            let url;
            try { url = new URL(value, origin + "/" + name); } catch { throw new Error(name + ": malformed URL"); }
            if (url.origin !== origin) {
                if (allowExternal && url.protocol === "https:" && !url.username && !url.password) return;
                if (allowExternal && url.protocol === "mailto:" && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(url.pathname)) return;
                throw new Error(name + ": unexpected external resource or unsafe URL");
            }
            const path = decodeURIComponent(url.pathname.slice(1)) || "index.html";
            if (privatePath.test(path)) throw new Error(name + ": private resource reference");
            if (!files.has(path)) throw new Error(name + ": missing resource " + path);
            return { path, hash: url.hash };
        }
        if (/\.m?js$/i.test(name)) checkImports(name, text, reference, production);
        if (/\.(?:html|svg)$/i.test(name)) checkMarkup(name, text, reference, production);
        if (/\.css$/i.test(name)) {
            const css = text.replace(/\/\*[\s\S]*?\*\//g, "");
            for (const [, url] of css.matchAll(/(?:url\(\s*["']?|@import\s+["'])([^"')\s]+)/gi)) {
                if (!url.startsWith("#")) reference(url);
            }
        }
    }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const production = process.argv[2] === "--dist";
    const files = new Map();
    if (!production) sourceFiles(files);
    publicFiles(production ? "dist" : "public", files);
    validateSite(files, production);
    console.log("Validated", files.size, production ? "production files" : "source and public files");
}
