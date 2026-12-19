import { defineConfig } from "@playwright/test";

const production = process.env.PORTFOLIO_PREVIEW === "1";
// Use IPv6 loopback when the Windows IPv4 ephemeral port pool is exhausted.
const ipv6 = production && process.env.PORTFOLIO_IPV6 === "1";
const previewHost = ipv6 ? "::1" : "127.0.0.1";
const previewPort = Number(process.env.PORTFOLIO_PREVIEW_PORT || 4173);
if (!Number.isInteger(previewPort) || previewPort < 1024 || previewPort > 65535) {
    throw Error("Invalid portfolio preview port");
}
const baseURL = production ? `http://${ipv6 ? "[::1]" : previewHost}:${previewPort}` : "http://localhost:5173";
export default defineConfig({
    testDir: "./tests",
    testMatch: "browser.spec.mjs",
    forbidOnly: true,
    workers: 1,
    timeout: 60000,
    reporter: [
        ["list"],
        ["html", { outputFolder: "playwright-report", open: "never" }],
        ["./scripts/require-tests.mjs"]
    ],
    use: {
        baseURL,
        screenshot: "only-on-failure",
        browserName: "chromium",
        channel: "chromium",
        reducedMotion: "no-preference",
        launchOptions: { args: [
            "--enable-unsafe-swiftshader",
            // Let Windows allocate loopback ports under heavy cold-load test traffic.
            ...(process.platform==="win32" ? ["--disable-features=TcpPortRandomizationWin"] : [])
        ] }
    },
    webServer: {
        command: production ? `vite preview --host ${previewHost} --port ${previewPort} --strictPort` : "vite --port 5173 --strictPort",
        url: baseURL,
        reuseExistingServer: true
    },
    projects: [
        { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
        { name: "tablet", use: { viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true } },
        { name: "mobile", use: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true } },
        { name: "reduced", use: { viewport: { width: 320, height: 640 }, reducedMotion: "reduce" } }
    ]
});
