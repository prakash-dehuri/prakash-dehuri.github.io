import { defineConfig } from "@playwright/test";

const production = process.env.PORTFOLIO_PREVIEW === "1";
const baseURL = production ? "http://127.0.0.1:4173" : "http://localhost:5173";
export default defineConfig({
    testDir: "./tests",
    testMatch: "browser.spec.mjs",
    workers: 1,
    timeout: 60000,
    reporter: [
        ["list"],
        ["html", { outputFolder: "playwright-report", open: "never" }]
    ],
    use: {
        baseURL,
        screenshot: "only-on-failure",
        browserName: "chromium",
        channel: "chromium",
        reducedMotion: "no-preference",
        launchOptions: { args: ["--enable-unsafe-swiftshader"] }
    },
    webServer: {
        command: production ? "vite preview --host 127.0.0.1 --port 4173 --strictPort" : "vite --port 5173 --strictPort",
        url: baseURL,
        reuseExistingServer: true
    },
    projects: [
        { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
        { name: "mobile", use: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true } },
        { name: "reduced", use: { viewport: { width: 320, height: 640 }, reducedMotion: "reduce" } }
    ]
});
