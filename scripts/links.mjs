import { readFileSync } from "node:fs";

import { profiles as accounts } from "../profiles.mjs";
const profiles = new Set(Object.values(accounts));
const html = readFileSync("dist/index.html", "utf8");
const links = new Set([...html.matchAll(/<a\b[^>]*\bhref=["'](https?:\/\/[^"']+)["']/gi)].map(match => match[1]));
for (const url of profiles) {
    if (!links.has(url)) throw Error("Profile missing from production HTML: " + url);
}
for (const link of links) {
    if (!profiles.has(link)) {
        console.warn("Unapproved external destination left unrequested. Review the portfolio links.");
        process.exitCode = 1;
        continue;
    }
    try {
        const options = { redirect: "manual", signal: AbortSignal.timeout(12000) };
        const response = await fetch(link, options);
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
