import { readFileSync } from "node:fs";

// Only contact the two public profile URLs approved for this portfolio.
// Internal anchors and assets are checked offline by validate.mjs.
const profiles = new Set([
    "https://github.com/prakash-dehuri",
    "https://www.linkedin.com/in/prakash-dehuri-6517a03a9/"
]);
const html = readFileSync("index.html", "utf8");
const links = new Set([...html.matchAll(/<a\b[^>]*\bhref=["'](https?:\/\/[^"']+)["']/gi)].map(match => match[1]));
for (const link of links) {
    if (!profiles.has(link)) {
        console.warn("Unapproved external destination left unrequested. Review the portfolio links.");
        process.exitCode = 1;
        continue;
    }
    try {
        const options = { redirect: "manual", signal: AbortSignal.timeout(12000) };
        let response = await fetch(link, options);
        // LinkedIn canonicalizes its profile by removing the trailing slash.
        const canonical = link.replace(/\/$/, "");
        if (response.status === 301 && new URL(response.headers.get("location"), link).href === canonical) {
            await response.body?.cancel();
            response = await fetch(canonical, options);
        }
        await response.body?.cancel();
        const origin = new URL(link).hostname;
        if (response.ok) console.log(origin, response.status);
        else if ([404, 410].includes(response.status)) {
            console.error("Broken public profile link:", origin, response.status);
            process.exitCode = 1;
        } else {
            console.warn("Profile not verified:", origin, response.status, "(redirect or access restriction)");
        }
    } catch (error) {
        console.warn("Profile not verified:", new URL(link).hostname, error.message);
    }
}
