import { createServer } from "vite";
import { readFileSync } from "node:fs";

// Compare the served source with this checkout before reusing a Vite port.
const source = readFileSync("index.html", "utf8").trim();
for (const port of [5173, 5174, 5175]) {
    const url = "http://localhost:" + port;
    try {
        const response = await fetch(url, { signal: AbortSignal.timeout(1000), redirect: "error" });
        const html = await response.text();
        if (html.includes("/@vite/client") &&
            html.replace(/<script type="module" src="\/@vite\/client"><\/script>/, "")
                .replace(/\?t=\d+(?=")/g, "")
                .replace(/\s+/g, " ").trim() === source.replace(/\s+/g, " ")) {
            console.log("Reusing portfolio development server", url);
            process.exit(0);
        }
        console.warn("Different service on", url);
    } catch (error) {
        if (error.cause?.code !== "ECONNREFUSED") console.warn(url, error.message);
    }
}

const server = await createServer();
await server.listen();
server.printUrls();
