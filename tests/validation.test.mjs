import assert from "node:assert/strict";
import { test } from "node:test";
import { validateSite } from "../scripts/validate.mjs";

// Keep negative fixtures in memory so they can never enter the public build.
function site(html, resources = {}) {
    return new Map(Object.entries({ "index.html": html, ...resources })
        .map(([name, content]) => [name, Buffer.from(content)]));
}

test("Vite paths, accessibility references and JSON-LD resolve offline", () => {
    const files = site(
        '<a href="/#about">About</a><section id="about" aria-labelledby="name">' +
        '<h2 id="name">Profile</h2><img alt="" src="./images/icon.svg?size=2">' +
        '<link rel="stylesheet" href="/assets/style.css">' +
        '<script type="application/ld+json">{"@type":"ProfilePage"}</script>' +
        '<script type="module" src="/assets/app.js"></script></section>',
        {
            "images/icon.svg": '<svg><path id="icon"/><use href="#icon"/></svg>',
            "assets/style.css": "a{background:url('../images/icon.svg#icon')}",
            "assets/app.js": "import('./chunk.js')",
            "assets/chunk.js": "export default 1",
            "release.json": "{}"
        }
    );
    validateSite(files, true);
    files.delete("assets/chunk.js");
    assert.throws(() => validateSite(files, true), /missing resource assets\/chunk\.js/);
});

test("missing assets and malformed browser links fail validation", () => {
    for (const [html, error] of [
        ['<img src="./missing.png" alt="">', /missing resource/],
        ['<source srcset="img.png 1x, missing.png 2x">', /missing resource missing\.png/],
        ['<a href="#lost">Home</a>', /missing target/],
        ['<a href="/#lost">Home</a>', /missing target/],
        ['<img src="img.png">', /missing alt/],
        ['<div id="copy"></div><div id="copy"></div>', /duplicate id/],
        ['<button aria-controls="missing">Open</button>', /missing target/],
        ['<a href="javascript:void(0)">Home</a>', /unsafe URL/],
        ['<script src="https://example.invalid/code.js"></script>', /unexpected external resource/],
        ['<script type="application/ld+json">{</script>', /malformed JSON-LD/],
        ['<script>const value = ;</script>', /invalid JavaScript/]
    ]) {
        assert.throws(() => validateSite(site(html, { "img.png": "image" })), error);
    }
    assert.throws(() => validateSite(site("<main/>", { "file.css": "a{src:url(/bad.woff2)}" })), /missing resource/);
    assert.throws(() => validateSite(site("<main/>", { "file.js": 'import "./bad.js"' })), /missing resource/);
});

test("empty assets, private documents, keys and test reports block deployment", () => {
    for (const path of ["demo.PdF", "assets/private/file.png", "assets/config.key", ".env.local",
        "playwright-report/index.html", "test-results/output.json"]) {
        assert.throws(() => validateSite(site("<main/>", { [path]: "sample" }), true), /Private document/);
    }
    assert.throws(() => validateSite(site("<main/>", { "scan.png": "%PDF-1.4" }), true), /Private document/);
    assert.throws(() => validateSite(site("<main/>", { "empty.png": "" }), true), /Empty file/);
});
