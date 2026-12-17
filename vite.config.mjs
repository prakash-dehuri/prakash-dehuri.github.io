import { defineConfig } from "vite";
import { readdirSync } from "node:fs";

export default defineConfig({
    server: {
        fs: { deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/private/**", "**/*.[pP][dD][fF]"] }
    },
    plugins: [{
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
