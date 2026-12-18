import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { build } from "vite";
import { resolve, dirname } from "node:path";
import { ageInIndia, averageSGPA } from "../identity.mjs";
import { profiles, requestedProfile } from "../profiles.mjs";

test("social commands resolve only configured platform names", () => {
    for (const name of Object.keys(profiles)) {
        assert.equal(requestedProfile("open my "+name.toLowerCase()+" account"),name);
    }
    for (const query of ["open my github.com", "open my X account now", "open https://example.org",
        "open my constructor", "open my Facebook and Instagram", "open my instagram/javascript:alert(1)"]) {
        assert.ok(!requestedProfile(query));
    }
});

test("age changes at midnight on the birthday in India", () => {
    assert.equal(ageInIndia("2005-01-13", new Date("2027-01-12T18:29:59Z")), 21);
    assert.equal(ageInIndia("2005-01-13", new Date("2027-01-12T18:30:00Z")), 22);
    assert.equal(ageInIndia("2005-01-13", new Date("2028-01-01T12:00:00Z")), 22);
});

const html = readFileSync("index.html", "utf8");
test("the SGPA fallback matches the arithmetic mean of the published results", () => {
    const results = [...html.matchAll(/<data value="([\d.]+)">([\d.]+)<\/data>/g)];
    const scores = results.map(([, value, displayed]) => {
        assert.equal(value, displayed);
        return Number(value);
    });
    assert.deepEqual(scores, [8.42, 8, 6.80, 7.64, 7.75, 8]);
    assert.equal(averageSGPA(scores).toFixed(2), "7.77");
    assert.equal(averageSGPA([5, 8, 9, 10]), 8);
    assert.equal(html.match(/id="sgpa-mean">([\d.]+)/)[1], averageSGPA(scores).toFixed(2));
});
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);

test("navigation and accessibility references resolve to unique IDs", () => {
    assert.equal(new Set(ids).size, ids.length);
    for (const [, target] of html.matchAll(/(?:href="#|aria-controls="|aria-labelledby=")([^"]+)"/g)) {
        for (const id of target.split(/\s+/)) assert.ok(ids.includes(id), id);
    }
});

test("local page resources exist and the portrait has alternative text", () => {
    for (const [, file] of html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)) {
        const stat = statSync(file);
        assert.ok(stat.isFile() && stat.size > 0, file);
    }
    assert.match(html, /<img\s+src="\.\/assets\/profile\.png"[^>]*alt="[^"]+"/);
});

test("local stylesheet URLs resolve to nonempty assets", () => {
    for (const sheet of ["assistant.css", "style.css", "identity.css", "gallery.css"]) {
        const css = readFileSync(sheet, "utf8");
        for (const [, url] of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
            if (/^(?:https?:|data:|\/\/|#)/.test(url)) continue;
            const file = resolve(url.startsWith("/") ? "public" : dirname(sheet), url.replace(/^\/|[?#].*$/g, ""));
            const stat = statSync(file);
            assert.ok(stat.isFile() && stat.size > 0, file);
        }
    }
});

test("chat controls and animation targets are present", () => {
    for (const id of ["pd-chat", "pd-launch", "pd-close", "pd-clear", "pd-typing",
        "typingText", "neural-background", "loader", "menuBtn", "navLinks"]) {
        assert.ok(ids.includes(id), id);
    }
    assert.match(html, /<dialog id="pd-chat" aria-labelledby="pd-title"/);
    assert.match(html, /role="log"/);
});

test("local fonts have valid WOFF2 headers and bundled SIL licenses", () => {
    for (const family of ["syne", "space-grotesk"]) {
        const base = "public/fonts/" + family + "/";
        const bytes = readFileSync(base + family + "-latin-wght-normal.woff2");
        assert.equal(bytes.toString("ascii", 0, 4), "wOF2");
        assert.equal(bytes.readUInt32BE(8), bytes.length);
        assert.match(readFileSync(base + "LICENSE", "utf8"), /SIL OPEN FONT LICENSE/i);
    }
});

test("production build defers Three.js and preserves the original portrait", async () => {
    // Build in memory so the check also works without a pre-existing dist folder.
    const { output } = await build({ build: { write: false } });
    const chunks = output.filter(file => file.type === "chunk");
    const entry = chunks.find(chunk => chunk.isEntry);
    assert.ok(entry);
    const neural = chunks.find(chunk => chunk.facadeModuleId?.endsWith("/neural.js"));
    assert.ok(neural && entry.dynamicImports.includes(neural.fileName));
    const page = output.find(file => file.fileName === "index.html").source;
    assert.doesNotMatch(page, /\/assets\/(?:neural|three-core)-/);
    for (const file of chunks) {
        assert.ok(Buffer.byteLength(file.code) < 500000, file.fileName);
    }
    const portrait = output.find(file => /\/profile-.+\.png$/.test(file.fileName));
    assert.ok(portrait);
    assert.deepEqual(Buffer.from(portrait.source), readFileSync("assets/profile.png"));
});
