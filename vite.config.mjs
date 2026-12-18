import { defineConfig } from "vite";
import { readdirSync } from "node:fs";
import { profiles } from "./profiles.mjs";

// Render real anchors before Vite processes the page, including for no-script visitors.
function socialLinks(layout) {
    return Object.entries(profiles).map(([name, url], index) => {
        if (layout === "about" && !["LinkedIn","GitHub"].includes(name)) return "";
        const label = ["about","cards"].includes(layout) ? name : "";
        const card = layout === "cards";
        const icon = '<svg class="social-mark" aria-hidden="true" viewBox="0 0 24 24"><use href="#social-' + name + '"/></svg>';
        const caption = card ? '<small aria-hidden="true">0' + (index + 1) + ' ↗</small>' : "";
        return `<a class="social-link" href="${url}" aria-label="${name}" title="${name} (opens in a new tab)"
            target="_blank" rel="noopener noreferrer">${caption}${icon}${label}</a>`;
    }).join("\n");
}

export default defineConfig({
    server: {
        fs: { deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/private/**", "**/*.[pP][dD][fF]"] }
    },
    plugins: [{
        name: "portfolio-connections",
        transformIndexHtml: {
            order: "pre",
            handler(html) {
                return html.replace('"sameAs": []', '"sameAs": ' + JSON.stringify(Object.values(profiles)))
                    .replace(/<!-- profiles:(compact|about|cards) -->/g, (_, layout) => socialLinks(layout));
            }
        }
    }, {
        name: "exclude-private-documents",
        buildStart() {
            if (readdirSync("public", { recursive: true }).some(path => /\.pdf$|(^|[\\/])private([\\/]|$)/i.test(path))) {
                this.error("Move private documents outside public before building.");
            }
        },
        resolveId(id) {
            if (/\.pdf(?:[?#]|$)/i.test(id)) this.error("PDF imports are disabled.");
        }
    }],
    build: {
        rolldownOptions: {
            output: {
                codeSplitting: {
                    groups: [
                        // Cache animation code independently of portfolio edits.
                        { name: "gsap", test: /[\\/]node_modules[\\/]gsap[\\/]/ },
                        // Keep Three's math and scene graph separate from WebGL.
                        { name: "three-core", test: /[\\/]three[\\/]build[\\/]three\.core\.js$/ }
                    ]
                }
            }
        }
    }
});
