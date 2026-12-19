import { test, expect } from "@playwright/test";
import { profiles } from "../profiles.mjs";

const errors = new WeakMap();
test.beforeEach(async ({ page, baseURL }) => {
    const problems = [];
    errors.set(page, problems);
    // Require cold network loads for every asset. Forward every request unchanged.
    await page.route("**/*", route => route.continue());
    page.on("request", req => {
        const url = new URL(req.url());
        if (url.protocol.startsWith("http") && url.origin !== baseURL) {
            problems.push("External dependency " + url.href);
        }
    });
    page.on("requestfailed", req => problems.push(req.url() + " " + req.failure()?.errorText));
    page.on("pageerror", error => problems.push(error.message));
    page.on("console", message => {
        if (message.type() === "error") problems.push(message.location().url + " " + message.text());
        if (message.type() === "warning") console.warn(message.text());
    });
    page.on("response", res => {
        if (res.status() >= 400) problems.push(res.status() + " " + res.url());
    });
    // Record short-lived SplitText nodes and decoding states before page load.
    await page.addInitScript(() => {
        window.buildStages = [];
        addEventListener("assembly-stage",event=>window.buildStages.push(event.detail));
        window.motion = { subtitles: [], split: new Set(), decoded: new Set() };
        new MutationObserver(records => {
            for (const record of records) {
                const el = record.target;
                if (el.id === "typingText") window.motion.subtitles.push(el.textContent);
                if (el.classList?.contains("decoding")) window.motion.decoded.add(el);
                const block = el.closest?.("h1,h2,h3,p");
                if (block?.querySelector("i")) window.motion.split.add(block);
            }
        }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
    });
    await page.goto("/");
    await expect(page.locator("#loader")).toBeHidden();
    await expect(page.locator(".profile-photo")).toBeVisible();
});

test.afterEach(async ({ page }) => {
    expect(errors.get(page)).toEqual([]);
});

test("Companion rig and simulated Gemini Live PCM lifecycle",async ({page},info)=>{
    expect(await page.evaluate(()=>performance.getEntriesByName(location.origin+"/assets/companion.glb").length)).toBe(0);
    await page.evaluate(()=>{
        const real=window.fetch;
        window.fetch=(url,opts)=>String(url).endsWith("/live") && opts?.method==="POST"?
            Promise.resolve(Response.json({name:"auth_tokens/test",setup:{}})):real(url,opts);
        window.WebSocket=class {
            readyState=1;
            bufferedAmount=0;
            constructor(){window.socket=this;setTimeout(()=>this.onopen(),0);}
            send(raw){
                const data=JSON.parse(raw);
                if(data.setup) this.onmessage({data:'{"setupComplete":{}}'});
                if(data.realtimeInput) window.packet=data.realtimeInput.audio;
            }
            close(){this.readyState=3;this.onclose();}
        };
        navigator.mediaDevices.getUserMedia=async()=>{
            const ctx=window.tone=new AudioContext();
            await ctx.resume();
            const dest=ctx.createMediaStreamDestination(),osc=ctx.createOscillator();
            osc.connect(dest);
            osc.start();
            window.track=dest.stream.getTracks()[0];
            return dest.stream;
        };
    });
    const start=Date.now();
    await page.locator("#activate").click();
    const orb=page.locator("#orb");
    await expect(orb).toHaveAttribute("data-ready","true",{timeout:12000});
    console.log("Activation to rig ready (ms)",Date.now()-start);
    expect(await page.evaluate(()=>!!window.track)).toBe(false);
    await page.locator("#voice").screenshot({path:info.outputPath("companion.png")});
    for(const [name,key] of [["Sit","pose"],["Stand","pose"],["Wave","action"],["Smile","action"],["Portrait","view"]]){
        await page.getByRole("button",{name,exact:true}).click();
        await expect(orb).toHaveAttribute("data-"+key,name.toLowerCase());
    }
    await page.locator("#live").click();
    await expect(page.locator("#phase")).toHaveText("Listening",{timeout:15000});
    expect(await page.evaluate(()=>window.packet?.mimeType)).toBe("audio/pcm;rate=16000");
    expect(await page.evaluate(()=>atob(window.packet.data).length)).toBe(1280);
    await page.evaluate(()=>{
        const samples=Int16Array.from({length:24000},(_,i)=>Math.sin(i/8)*16000);
        const data=btoa(String.fromCharCode(...new Uint8Array(samples.buffer)));
        window.receive=c=>window.socket.onmessage({data:JSON.stringify({serverContent:c})});
        window.receive({inputTranscription:{text:"Hello"},outputTranscription:{text:"Hi"},
            modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data}}]}});
    });
    await expect.poll(()=>orb.evaluate(o=>o.level())).toBeGreaterThan(.1);
    await expect(page.locator("#phase")).toHaveText("Speaking");
    await page.evaluate(()=>window.receive({interrupted:true}));
    await expect(page.locator("#phase")).toHaveText("Interrupted");
    await page.evaluate(()=>window.socket.close());
    await expect(page.locator("#phase")).toHaveText("Listening");
    await page.locator("#stopVoice").click();
    expect(await page.evaluate(()=>window.track.readyState)).toBe("ended");
    await page.evaluate(()=>{window.tone.close();navigator.mediaDevices.getUserMedia=async()=>{throw Error("Denied");};});
    await page.locator("#live").click();
    await expect(page.locator("#phase")).toHaveText("Error");
    await page.setViewportSize({width:812,height:375});
    await expect(orb).toBeVisible();
    expect(await page.locator("#voice").evaluate(v=>v.scrollWidth<=v.clientWidth+1)).toBe(true);
    await page.locator("#dismiss").click();
    await expect(orb).not.toHaveAttribute("data-ready","true");
});

test("Quality selection changes the buffer, persists and avoids WebGL in LITE",async ({page})=>{
    const control = page.locator("#quality");
    const canvas = page.locator("#neural-background canvas");
    await expect(control).toHaveValue("auto");
    await expect(canvas).toBeVisible();
    const width = await canvas.evaluate(node=>node.width);
    await control.selectOption("ultra");
    await expect.poll(()=>canvas.evaluate(node=>node.width)).toBeGreaterThan(width);
    await control.selectOption("lite");
    await expect(canvas).toBeHidden();
    await page.reload();
    await expect(control).toHaveValue("lite");
    expect(await page.evaluate(()=>performance.getEntriesByType("resource").some(e=>/\/(neural|three-core)[.-]/.test(e.name)))).toBe(false);
    await control.selectOption("auto");
    await expect(canvas).toBeVisible();
    await expect(page.locator("#neural-background canvas,.core-view canvas,#orb canvas")).toHaveCount(1);
    await page.locator(".surname").dispatchEvent("mouseenter");
});

test("Mocked speech separates recognition and playback in three languages",async ({page})=>{
    await page.evaluate(()=>{
        window.audioEvents=[];
        window.AudioContext=undefined;
        navigator.mediaDevices.getUserMedia=async()=>({getTracks:()=>[{stop:()=>audioEvents.push("released")}]});
        window.SpeechRecognition=class {
            start(){window.rec=this;audioEvents.push("listen "+this.lang);}
            abort(){audioEvents.push("abort");}
        };
        Object.defineProperty(window,"speechSynthesis",{value:{
            getVoices:()=>[],cancel(){audioEvents.push("cancel");},
            speak(msg){window.msg=msg;audioEvents.push("speak "+msg.lang);}
        }});
        window.say=(text,isFinal)=>rec.onresult({resultIndex:0,results:[{0:{transcript:text},isFinal}]});
    });
    await page.locator("#activate").click();
    for (const [language,text] of [["bn-IN","প্রকাশ কে"],["hi-IN","प्रकाश कौन"],["en-IN","Who is Prakash?"]]) {
        await page.locator("#language").selectOption(language);
        await page.locator("#mic").click();
        await expect(page.locator("#phase")).toHaveText("Listening");
        await page.evaluate(t=>say(t,false),text);
        await expect(page.locator("#heard")).toHaveText(text);
        await page.evaluate(t=>say(t,true),text);
        await expect(page.locator("#phase")).toHaveText("Speaking");
        expect(await page.evaluate(()=>audioEvents.slice(-4))).toEqual(["listen "+language,"abort","released","speak "+language]);
        await page.evaluate(()=>msg.onend());
        await expect(page.locator("#phase")).toHaveText("Idle");
    }
    await page.locator("#conversation").check();
    await expect(page.locator("#phase")).toHaveText("Listening");
    await page.evaluate(()=>say("Who is Prakash?",true));
    await expect(page.locator("#phase")).toHaveText("Speaking");
    await page.evaluate(()=>msg.onend());
    await expect(page.locator("#phase")).toHaveText("Listening");
    await page.evaluate(()=>rec.onerror({error:"network"}));
    await expect(page.locator("#conversation")).not.toBeChecked();
    await expect(page.locator("#phase")).toHaveText("Error");
    const input=page.locator("#ask input");
    await input.fill("Could you please switch to lite mode?");
    await input.press("Enter");
    await expect(page.locator("#quality")).toHaveValue("lite");
    await input.fill("Can you show me your projects?");
    await input.press("Enter");
    await expect(page.locator("#projects")).toBeInViewport();
});

test("Digital Connections and confirmed social commands", async ({page,context},info) => {
    for (const group of [".hero-socials","#connections","#contact","footer"]) {
        const links = page.locator(group+" .social-link");
        await expect(links).toHaveCount(Object.keys(profiles).length);
        expect(await links.evaluateAll(nodes => nodes.map(a => [
            a.getAttribute("aria-label"),a.href,a.target,a.rel,a.querySelector("use").getAttribute("href")
        ]))).toEqual(Object.entries(profiles).map(([name,url]) =>
            [name,url,"_blank","noopener noreferrer","#social-"+name]));
    }
    await page.locator("#activate").click();
    const input = page.locator("#ask input");
    const prompt = page.locator("#external-confirm");
    for (const [name,url] of Object.entries(profiles)) {
        await input.fill("Open my "+name+(name==="X"?" account.":"."));
        await input.press("Enter");
        await expect(prompt).toBeVisible();
        await expect(prompt.locator("button")).toBeFocused();
        await expect(prompt.locator("a")).toHaveAttribute("href",url);
        await expect(prompt.locator("a")).toHaveAttribute("rel","noopener noreferrer");
        await page.keyboard.press("Enter");
        await expect(prompt).toBeHidden();
        expect(context.pages()).toHaveLength(1);
    }
    await input.fill("Open my GitHub.");
    await input.press("Enter");
    await page.keyboard.press("Tab");
    await expect(prompt.locator("a")).toBeFocused();
    // Exercise a real tab without contacting the public profile during CI.
    await context.route(profiles.GitHub, route=>route.fulfill({body:"Profile",contentType:"text/html"}));
    const opened = context.waitForEvent("page");
    await page.keyboard.press("Enter");
    const tab = await opened;
    await expect(tab).toHaveURL(profiles.GitHub);
    expect(await tab.evaluate(()=>window.opener)).toBeNull();
    await tab.close();
    await input.fill("Show my social media accounts.");
    await input.press("Enter");
    await expect(page.locator("#connections")).toBeInViewport();
    await page.locator("#connections").evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
    await expect(page.locator("#connections h2 i")).toHaveCount(0);
    await expect(page.locator(".connection-grid .social-mark").last()).toHaveCSS("opacity","1");
    await expect(page.locator("#terminal")).toBeHidden();
    expect(await page.locator(".connection-grid a").evaluateAll(links=>links.every(link=>{
        const rect = link.getBoundingClientRect();
        return link.contains(document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2));
    }))).toBe(true);
    await info.attach("Connections",{body:await page.locator("#connections").screenshot(),contentType:"image/png"});
});

test("landmarks, labels, keyboard access and focus", { tag: "@accessibility" }, async ({ page }) => {
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("Prakash Dehuri");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to main content" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("main")).toBeFocused();

    const menu = page.locator("#menuBtn");
    const compact = await menu.isVisible();
    if (compact) {
        await menu.press("Enter");
        await expect(page.locator("#navLinks a").first()).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(menu).toBeFocused();
        await expect(menu).toHaveAttribute("aria-expanded", "false");
        await menu.press("Enter");
    }
    await expect(page.getByRole("navigation")).toHaveAccessibleName("Main navigation");
    await page.locator('#navLinks a[href="#academics"]').press("Enter");
    await expect(page.locator("#academics")).toBeFocused();
    await expect(page.locator("#academics")).toBeInViewport();
    for (const control of await page.locator("a:visible, button:visible, summary:visible").all()) {
        await expect(control).toHaveAccessibleName(/\S/);
    }
    await expect(page.locator('[tabindex]:not([tabindex="0"], [tabindex="-1"])')).toHaveCount(0);
});

test("new text inherits cinematic reveals without animating live or opted-out content",
    { tag: "@accessibility" }, async ({ page }, info) => {
        await page.evaluate(() => {
            const sample = document.createElement("div");
            sample.id = "test-copy";
            sample.innerHTML = '<h2>Fresh <span>ideas.</span></h2><p>New prose.</p>' +
                '<p data-text-reveal="off">Static.</p><p aria-live="polite">Update.</p>';
            document.querySelector("#about").append(sample);
            sample.scrollIntoView({ block: "center", behavior: "instant" });
        });
        const sample = page.locator("#test-copy");
        const split = () => sample.evaluate(el => [...el.children].map(child => window.motion.split.has(child)));
        if (info.project.name === "reduced") {
            await expect(sample.locator(".reveal-pending, .decoding, i")).toHaveCount(0);
            expect(await split()).toEqual([false, false, false, false]);
        } else {
            await expect.poll(split).toEqual([true, true, false, false]);
            await expect.poll(() => page.evaluate(() =>
                [...window.motion.decoded].some(el => el.textContent === "ideas."))).toBe(true);
            await expect(sample.locator("i")).toHaveCount(0);
        }
        await expect(sample.locator("h2")).toHaveAccessibleName("Fresh ideas.");
        await expect(sample.locator("p")).toHaveText(["New prose.", "Static.", "Update."]);
        await expect(sample.locator("h2")).toHaveCSS("opacity", "1");
    });

test("tablet portrait and landscape breakpoints", { tag: "@responsive" }, async ({ page }, info) => {
    const sizes = {
        desktop: [1920, 1440, 1366, 1280, 1100], tablet: [1024, 1000, 851, 850, 820, 768],
        mobile: [844, 620, 430, 390, 375, 360, 320], reduced: [360, 320]
    };
    await page.evaluate(() => document.fonts.ready);
    // Retain a particle at the previous right edge, even if the timeline
    // finishes between Playwright viewport updates on slower runners.
    if (info.project.name === "tablet") {
        await page.locator(".assembly-particles").evaluate(layer => {
            const dot = document.createElement("i");
            dot.className = "spark";
            dot.style.left = (innerWidth - 4) + "px";
            layer.append(dot);
        });
    }
    for (const width of sizes[info.project.name]) {
        await page.setViewportSize({ width, height: width===844 ? 390 : 900 });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const overflow = await page.evaluate(() => {
            const targets = document.querySelectorAll(
                "html,body,.navbar,.hero-title,.hero-buttons,.profile-panel,.academic-grid,.performance,.filters,.project-tags,.timeline,.contact-buttons,.interests,footer");
            return [...targets].filter(el => el.scrollWidth > el.clientWidth + 2).map(el => el.className || el.tagName);
        });
        expect(overflow, "Horizontal overflow at " + width + "px").toEqual([]);
    }
});

test("UTM cleanup preserves query encoding, fragments and browser history", async ({ page, baseURL }) => {
    // Finish the initial route's deferred imports before replacing its document.
    await expect(page.locator("#neural-background canvas")).toBeVisible();
    await page.addInitScript(() => {
        history.replaceState({ section: "about" }, "");
        window.initialHistoryLength = history.length;
    });
    const query = "lang=bn&topic=AI%20tools&topic=C%2B%2B&flag&empty=&ref=utm_source%3Dpartner";
    await page.goto("/?utm_source=chatgpt.com&" + query + "&UTM_Medium=social&utm_source=other&%75tm_campaign=spring#about");
    await expect(page).toHaveURL(baseURL + "/?" + query + "#about");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://prakash-dehuri.github.io/");
    expect(await page.evaluate(() => history.length === window.initialHistoryLength)).toBe(true);
    expect(await page.evaluate(() => history.state)).toEqual({ section: "about" });
    await expect(page.locator("#about")).toBeInViewport();

    await page.evaluate(() => {
        history.pushState({ section: "skills" }, "", "/?utm_source=chatgpt.com&utm_id=42#skills");
        history.pushState(null, "", "/?non_utm_source=keep#projects");
        history.back();
    });
    await expect(page).toHaveURL(baseURL + "/#skills");
    expect(await page.evaluate(() => history.state)).toEqual({ section: "skills" });
    await page.goForward();
    await expect(page).toHaveURL(baseURL + "/?non_utm_source=keep#projects");
});

test("portrait, neural canvas, typography and section reveals", async ({ page }, info) => {
    const reduced = info.project.name === "reduced";
    await page.locator(".profile-photo").evaluate(img => img.decode());
    await page.locator('link[rel="icon"]').evaluate(async link => {
        const image = new Image();
        image.src = link.href;
        await image.decode();
    });
    expect(await page.evaluate(async () => {
        await document.fonts.ready;
        return [...document.fonts].filter(font => font.status === "loaded").map(font => font.family.replaceAll('"', ''));
    })).toEqual(expect.arrayContaining(["Syne", "Space Grotesk"]));
    await expect(page.locator("#neural-background canvas")).toBeVisible();
    await expect(page.locator(".anime-background")).toHaveCSS("background-image", /radial-gradient/);
    const lab = page.locator(".lab-window");
    await expect(lab).toHaveCSS("background-image", /crimson-lab/);
    await lab.evaluate(async el => {
        const art = new Image();
        art.src = getComputedStyle(el).backgroundImage.split('"')[1];
        await art.decode();
    });
    await expect(page.locator(".lab-mist")).toHaveCSS("animation-name", reduced ? "none" : "mistDrift");
    await expect(page.locator(".surname")).toHaveCSS("background-image", /linear-gradient/);
    if (!reduced) {
        await expect(page.locator(".given-name i")).toHaveCount(7);
        await page.waitForFunction(() => window.motion.decoded.has(document.querySelector(".surname")));
        await expect(page.locator(".surname")).toHaveText("DEHURI.");
        await page.waitForFunction(() => window.motion.subtitles.some((text, i, all) =>
            i > 1 && text.length < all[i - 1].length));
        await expect(page.locator(".hero-visual")).toHaveCSS("opacity", "1");
        if (info.project.name === "desktop") {
            await page.mouse.move(100, 250);
            await expect(page.locator(".hero-title")).toHaveCSS("transform", /matrix3d/);
            await page.locator(".primary-btn").first().hover();
            await expect(page.locator(".primary-btn").first()).toHaveCSS("text-shadow", /rgb/);
        }
    }
    await info.attach("Hero", { body: await page.screenshot(), contentType: "image/png" });
    for (const block of await page.locator(".section h2, .section h3, .section p, .agent-status, footer p").all()) {
        await block.evaluate(el => el.scrollIntoView({ behavior: "instant", block: "center" }));
        await expect(block).toHaveCSS("opacity", "1");
        await expect(block.locator("i")).toHaveCount(0);
    }
    if (reduced) {
        await expect(page.locator("#typingText")).toHaveText("AI & ML Enthusiast");
        expect(await page.evaluate(() => motion.split.size + motion.decoded.size)).toBe(0);
        expect(await page.evaluate(() => document.getAnimations().filter(a => a.playState === "running").length)).toBe(0);
    } else {
        await expect.poll(() => page.evaluate(() => [...document.querySelectorAll(".agent-status")]
            .every(el => motion.decoded.has(el)))).toBe(true);
        expect(await page.evaluate(() => [...document.querySelectorAll(".hero-description, .section h2, .section h3, .section p, footer p")]
            .filter(el => !motion.split.has(el)).map(el => el.textContent.trim()))).toEqual([]);
    }
    await expect(page.locator("footer a").last()).toBeInViewport();
    await page.locator("footer a").last().click();
    await expect(page.locator("#home")).toBeInViewport();
});

test("About avatar reveal, scanner, rings and parallax", async ({ page }, info) => {
    const card = page.getByRole("figure", { name: "Prakash Dehuri" });
    const portrait = card.locator(".avatar-portrait");
    const stage = card.locator(".avatar-stage");
    const scanner = card.locator(".avatar-scan");
    const reduced = info.project.name === "reduced";
    const rotation = () => stage.evaluate(el => {
        const transform = getComputedStyle(el).transform;
        return transform === "none" ? 0 : Math.abs(new DOMMatrix(transform).m13);
    });
    await expect(card).toHaveCount(1);
    if (!reduced) await expect(portrait).toHaveCSS("opacity", "0");
    await card.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await portrait.evaluate(img => img.decode());
    await expect(portrait).toHaveAttribute("src", /ai-engineer.*\.svg/);
    await expect(portrait).toHaveCSS("opacity", "1");
    await expect(portrait).toHaveCSS("clip-path", "none");
    await expect(card.locator(".avatar-caption")).toHaveCSS("opacity", "1");
    await expect(card).toBeInViewport({ ratio: .99 });
    await expect(card.locator(".avatar-status")).toHaveText("Online");
    if (reduced) {
        await expect(scanner).toBeHidden();
        expect(await card.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
        await card.hover({ position: { x: 20, y: 50 } });
        expect(await rotation()).toBe(0);
    } else {
        await expect(scanner).toHaveCSS("animation-name", "avatar-sweep");
        await expect(scanner).toHaveCSS("animation-play-state", "running");
        expect(await card.locator(".avatar-ring").evaluateAll(rings =>
            rings.map(ring => getComputedStyle(ring, "::before").animationPlayState)
        )).toEqual(["running", "running"]);
        if (info.project.name === "desktop") {
            await card.hover({ position: { x: 30, y: 90 } });
            await expect.poll(rotation).toBeGreaterThan(.05);
            await page.mouse.move(0, 0);
            await expect.poll(rotation).toBeLessThan(.001);
        }
    }
    await info.attach("About avatar", { body: await card.screenshot(), contentType: "image/png" });
    await page.locator("#agents").evaluate(el => el.scrollIntoView({ behavior: "instant" }));
    await expect(card).not.toBeInViewport();
    if (!reduced) await expect(scanner).toHaveCSS("animation-play-state", "paused");
});

test("Energy Core shares WebGL, rotates on input and pauses out of view", async ({ page }, info) => {
    const reduced = info.project.name === "reduced";
    const panel = page.getByRole("figure", { name: "AI Energy Core" });
    const field = panel.locator(".core-field");
    const toggle = panel.locator(".core-toggle");
    const canvas = panel.locator("canvas");
    const hero = page.locator("#neural-background canvas");
    await expect(hero).toBeVisible();
    const original = await hero.elementHandle();
    await panel.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect(canvas).toBeVisible();
    expect(await canvas.evaluate((el, first) => el === first, original)).toBe(true);
    await expect(field).toHaveCSS("opacity", "1");
    await expect(panel.locator(".core-mesh")).toHaveCSS("opacity", "1");
    await expect(panel).toBeInViewport({ ratio: .99 });
    // Compare the sphere itself, independently of focus outlines and controls.
    const bounds = await field.boundingBox();
    const sphere = () => page.screenshot({
        clip: {
            x: Math.round(bounds.x + bounds.width / 2 - 50),
            y: Math.round(bounds.y + bounds.height / 2 - 50),
            width: 100,
            height: 100
        }
    });
    await expect(toggle).toHaveAccessibleName(reduced ? "Play energy core" : "Pause energy core");
    if (reduced) {
        await expect(panel).not.toHaveClass(/is-playing/);
        expect(await panel.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
    } else {
        await expect(panel).toHaveClass(/is-playing/);
        const firstFrame = await sphere();
        await expect.poll(async () => (await sphere()).equals(firstFrame)).toBe(false);
        await toggle.click();
    }
    await expect(panel).not.toHaveClass(/is-playing/);
    await info.attach("AI Energy Core", { body: await panel.screenshot(), contentType: "image/png" });
    await field.focus();
    const still = await sphere();
    expect((await sphere()).equals(still)).toBe(true);
    await field.press("ArrowRight");
    await expect(panel).toHaveCSS("outline-style", "solid");
    // WebGL may present a keyboard or pointer update on the following frame.
    await expect.poll(async () => (await sphere()).equals(still)).toBe(false);
    await field.press("Home");
    await expect.poll(async () => (await sphere()).equals(still)).toBe(true);
    await page.mouse.move(bounds.x + bounds.width * .45, bounds.y + bounds.height / 2);
    await page.mouse.down();
    await page.mouse.move(bounds.x + bounds.width * .62, bounds.y + bounds.height / 2);
    await page.mouse.up();
    await expect.poll(async () => (await sphere()).equals(still)).toBe(false);
    await toggle.click();
    await expect(panel).toHaveClass(/is-playing/);
    await page.locator("#projects").evaluate(el => el.scrollIntoView({ behavior: "instant" }));
    await expect(panel).not.toHaveClass(/is-playing/);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await expect(hero).toBeVisible();
    expect(await hero.evaluate((el, first) => el === first, original)).toBe(true);
    await original.dispose();
});

test("personal identity, social links, interests and education timeline", { tag: "@accessibility" }, async ({ page }, info) => {
    const profile = page.locator(".profile-panel");
    await profile.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect(profile.locator("img")).toHaveAttribute("src", await page.locator(".profile-photo").getAttribute("src"));
    await profile.locator("img").evaluate(img => img.decode());
    await expect(profile.locator("#birthday")).toHaveAttribute("datetime", "2005-01-13");
    await expect(profile.locator("#age")).toHaveText(/^\d+ years$/);
    await expect(profile.locator(".facts")).toContainText("Kharikar, West Midnapore, West Bengal, India");
    await expect(profile.locator(".facts")).toContainText("Bengali, English, Hindi");
    await expect(profile.getByRole("link", { name: "LinkedIn" })).toHaveAttribute("href", "https://www.linkedin.com/in/prakash-dehuri-6517a03a9/");
    await expect(profile.getByRole("link", { name: "GitHub" })).toHaveAttribute("href", "https://github.com/prakash-dehuri");
    await expect(page.locator(".interests li")).toHaveText(["Gaming", "Data Analytics", "Artificial Intelligence", "Machine Learning"]);
    await expect(profile.locator(".facts > div").last()).toHaveCSS("opacity", "1");
    await expect(profile.locator("p i")).toHaveCount(0);
    await info.attach("Identity", { body: await page.locator("#about").screenshot(), contentType: "image/png" });
    if (info.project.name === "desktop") {
        await profile.hover({ position: { x: 40, y: 80 } });
        await expect.poll(() => profile.evaluate(el => Math.abs(new DOMMatrix(getComputedStyle(el).transform).m13))).toBeGreaterThan(.02);
    } else if (info.project.name === "reduced") {
        await expect(profile).toHaveCSS("transform", "none");
    }
    await expect(page.locator(".degree")).toContainText("2023–2027");
    await expect(page.locator(".degree")).toContainText("Midnapore City College");
    await expect(page.locator(".degree")).toContainText("Vidyasagar University");
    const entry = page.locator(".timeline details").first();
    await entry.locator("summary").focus();
    await page.keyboard.press("Enter");
    await expect(entry.locator("div")).toBeVisible();
    await page.keyboard.press("Space");
    await expect(entry.locator("div")).toBeHidden();
});

test("academic timeline and interactive SGPA graph", async ({ page }, info) => {
    const section = page.locator("#academics");
    const graph = section.locator(".performance");
    const scores = ["8.42", "8.00", "6.80", "7.64", "7.75", "8.00"];
    const buttons = graph.getByRole("button");
    const tip = graph.getByRole("tooltip");
    await expect(section.locator("summary")).toHaveCount(3);
    await expect(section.locator(".degree summary")).toContainText("2023–2027 · Pursuing");
    await expect(section.locator("summary b")).toHaveText(["58%", "61%"]);
    await section.locator("summary").nth(1).click();
    await expect(section.getByText("West Bengal Council of Higher Secondary Education")).toBeVisible();
    await section.locator("summary").nth(1).click();
    await graph.evaluate(el => el.scrollIntoView({ behavior: "instant", block: "center" }));
    await expect(buttons).toHaveCount(6);
    await expect(graph.locator("polyline")).toHaveCSS("stroke-dasharray", "none");
    await expect(graph.locator("#sgpa-mean")).toHaveText("7.77");
    await expect(graph.locator("data")).toHaveText(scores);
    await expect(graph).not.toContainText(/CGPA/i);
    const points = await graph.locator("polyline").evaluate(el => Array.from(el.points, p => [p.x, p.y]));
    for (const [i, value] of scores.entries()) {
        expect(points[i][0]).toBe(50 + i * 100);
        expect(points[i][1]).toBeCloseTo((10 - Number(value)) * 50);
        await expect(buttons.nth(i)).toHaveAccessibleName("Semester " + (i + 1) + ", SGPA " + value);
    }
    if (info.project.name === "mobile") await buttons.nth(2).tap();
    else await buttons.nth(2).click();
    await expect(tip).toContainText("-1.20 vs. semester 2");
    await buttons.nth(2).press("ArrowRight");
    await expect(buttons.nth(3)).toBeFocused();
    await expect(tip).toContainText("+0.84 vs. semester 3");
    await info.attach("Academic performance", { body: await section.screenshot(), contentType: "image/png" });
    await page.keyboard.press("Escape");
    await expect(tip).toBeHidden();
    await buttons.first().focus();
    await page.keyboard.press("ArrowLeft");
    await expect(buttons.last()).toBeFocused();
    await expect(tip).toContainText("Semester 6 · 8.00 SGPA");
    const bounds = await tip.boundingBox();
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(page.viewportSize().width);
    expect(await graph.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test("academic results are readable without JavaScript", { tag: "@accessibility" }, async ({ browser, baseURL, viewport }) => {
    const reader = await browser.newPage({ javaScriptEnabled: false, viewport });
    try {
        await reader.goto(baseURL + "/#academics");
        await expect(reader.locator("#loader")).toBeHidden();
        const section = reader.locator("#academics");
        await expect(section.locator("#sgpa-mean")).toHaveText("7.77");
        await expect(section.locator(".semesters li:visible")).toHaveCount(6);
        await expect(section.locator("data")).toHaveText(["8.42", "8.00", "6.80", "7.64", "7.75", "8.00"]);
        await expect(section.locator(".chart svg")).toBeHidden();
        await section.locator("summary").last().click();
        await expect(section.getByText("West Bengal Board of Secondary Education")).toBeVisible();
    } finally {
        await reader.close();
    }
});

test("skill filters, project views and Forage simulation stay independent", async ({ page }) => {
    const skills = page.locator("#skills");
    const projects = page.locator("#projects");
    await skills.locator('[data-node="ml"]').click();
    await expect(skills.locator("article:visible")).toHaveCount(1);
    await expect(skills.locator("article:visible h3")).toHaveText("Machine Learning");
    await skills.locator('[data-filter="data"]').click();
    await expect(skills.locator("article:visible")).toHaveCount(2);
    await skills.locator('[data-filter="all"]').click();
    await expect(skills.locator("article:visible")).toHaveCount(8);
    for (const [category, title] of [["career", "SkillBridge AI"], ["data", "Hidden Inflation Tracker"]]) {
        await projects.locator(`[data-filter="${category}"]`).click();
        await expect(projects.locator("article:visible")).toHaveCount(1);
        await projects.locator(".inspect:visible").click();
        await expect(page.locator("#detail-title")).toHaveText(title);
        await expect(page.locator("#detail-content ol li")).toHaveCount(3);
        await page.keyboard.press("Escape");
    }
    const simulation = page.locator('.credential[data-item="job"]').filter({ has: page.getByText("Data Analytics Job Simulation", { exact: true }) });
    await expect(simulation.locator(".issuer")).toHaveText("Deloitte · Forage");
    await expect(simulation.locator(".card-meta")).toHaveText("Virtual job simulation");
});

test("certificate filters, accessible summary, zoom and fullscreen", async ({ page }) => {
    const cards = page.locator(".credential:visible");
    await expect(cards).toHaveCount(5);
    for (const [key, count] of [["internship", 1], ["job", 3], ["training", 1], ["all", 5]]) {
        const filter = page.locator(`#experience [data-filter="${key}"]`);
        await filter.click();
        await expect(filter).toHaveAttribute("aria-pressed", "true");
        await expect(cards).toHaveCount(count);
        if (key === "training") await expect(cards).not.toContainText(/20\d\d/);
    }
    await expect(page.locator("#experience [data-count]")).toHaveText(["1", "1", "3"]);
    const trigger = cards.last().getByRole("button");
    await trigger.click();
    const dialog = page.locator("#portfolio-detail");
    await expect(dialog).toContainText("Cyber Security");
    const size = () => dialog.locator("h2").evaluate(el => parseFloat(getComputedStyle(el).fontSize));
    const initial = await size();
    await dialog.locator("#zoom-in").click();
    expect(await size()).toBeGreaterThan(initial);
    await dialog.locator("#zoom-out").click();
    expect(await size()).toBe(initial);
    await dialog.locator("#expand-detail").click();
    await expect(page.locator("#portfolio-detail:is(.expanded,:fullscreen)")).toBeVisible();
    await dialog.locator("#expand-detail").click();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
});

test("responsive layout, navigation and buttons", { tag: "@responsive" }, async ({ page }) => {
    const menu = page.locator("#menuBtn");
    for (const link of await page.locator("#navLinks a").all()) {
        if (await menu.isVisible()) await menu.click();
        const target = await link.getAttribute("href");
        await link.click();
        await expect(page.locator(target)).toBeInViewport();
        await expect(menu).toHaveAttribute("aria-expanded", "false");
    }
    for (const link of await page.locator(".hero-buttons a, .hire-btn, .scroll-indicator").all()) {
        if (!await link.isVisible()) continue;
        const target = await link.getAttribute("href");
        await link.click();
        await expect(page.locator(target)).toBeInViewport();
    }
    await expect(page.locator(".contact-buttons a").first()).toHaveAttribute("href", /^mailto:/);
    await expect(page.locator(".contact-buttons a").last()).toHaveAttribute("href", /^https:\/\/github.com\//);
    expect(await page.locator("#home").evaluate(el => el.scrollLeft)).toBe(0);
    expect(await page.evaluate(() => {
        const overflow = [...document.querySelectorAll(".hero-title, .profile-photo, .section h2, .avatar-caption, .energy-core, .core-field, article, .contact-buttons, #pd-launch")]
            .filter(el => {
                const rect = el.getBoundingClientRect();
                return rect.left < -1 || rect.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 2;
            }).map(el => [el.className || el.textContent.trim(), el.scrollWidth, el.clientWidth,
                el.getBoundingClientRect().left, el.getBoundingClientRect().right]);
        if (document.documentElement.scrollWidth > innerWidth) overflow.push("page");
        return overflow;
    })).toEqual([]);
});

test("PD AI Assistant bilingual questions, reset and keyboard controls", { tag: "@accessibility" }, async ({ page }) => {
    const chat = page.locator("#pd-chat");
    const input = chat.locator("input");
    const log = chat.getByRole("log");
    await page.locator("#pd-launch").click();
    await expect(input).toBeFocused();
    expect(await chat.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
    for (const [question, expected] of [["Skills", "Python"], ["পড়াশোনা", "বিসিএ"], ["Projects", "SkillBridge AI"], ["যোগাযোগ", "github.com"]]) {
        await chat.getByRole("button", { name: question, exact: true }).click();
        await expect(log.locator("p").last()).toContainText(expected);
    }
    await input.fill("Tell me about the inflation tracker");
    await input.press("Enter");
    await expect(log.locator("p").last()).toContainText("Flask");
    await chat.locator("#pd-clear").click();
    await expect(log.locator("p")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(chat).toBeHidden();
    await page.locator("#pd-launch").click();
    await chat.locator("#pd-close").click();
    await expect(chat).toBeHidden();
});

test("Automatic assembly starts once and cancels cleanly on replay and skip", async ({page}, info) => {
    const reduced = info.project.name === "reduced";
    for (const refresh of [false,true]) {
        if (refresh) await page.reload();
        await expect(page.locator("#assembly")).toBeVisible();
        if (!reduced) await page.waitForFunction(()=>window.buildStages.includes("Identity ready"));
        const canvas = page.locator("#neural-background canvas");
        if (await page.locator("html").getAttribute("data-quality") === "lite") {
            await expect(canvas).toHaveCount(0);
        } else {
            await expect(canvas).toBeVisible({timeout:10000});
        }
        const stages = await page.evaluate(()=>window.buildStages);
        for (const label of ["Initializing portfolio","Navigation","Personal identity","Scanning portrait","Identity ready"]) {
            expect(stages.filter(stage=>stage===label),label).toHaveLength(reduced ? 0 : 1);
        }
        await expect(page.locator("html")).not.toHaveAttribute("data-assembling",/.+/);
    }
    if (!reduced) {
        const result = await page.evaluate(()=>{
            const replay = document.getElementById("replay");
            window.buildStages.length = 0;
            replay.click();
            replay.click();
            const usable = [".logo",".primary-btn"].every(selector=>{
                const button = document.querySelector(selector);
                const style = getComputedStyle(button);
                return style.pointerEvents !== "none" && Number(style.opacity)>0;
            });
            document.getElementById("skipBuild").click();
            return {usable,stages:window.buildStages};
        });
        expect(result.usable).toBe(true);
        expect(result.stages).toEqual(["Initializing portfolio","Initializing portfolio"]);
        await expect(page.locator(".hero-description i,.spark,.wiring,.reveal-pending")).toHaveCount(0);
        await expect(page.locator(".given-name i")).toHaveCount(7);
        await expect(page.locator(".surname")).toHaveCSS("clip-path","none");
        await expect(page.locator(".hero-visual")).toHaveCSS("opacity","1");
    }
});

test("Assembly, shared voice core and microphone consent", async ({page}, info) => {
    const replay = page.locator("#replay");
    if (info.project.name === "reduced") await expect(replay).toBeHidden();
    else {
        await replay.click();
        await expect(page.locator("#terminal")).toContainText("SIMULATION");
        await page.locator("#skipBuild").click();
        await expect(page.locator(".wiring,.spark,.reveal-pending")).toHaveCount(0);
        await replay.click();
        await expect(page.locator(".given-name i")).toHaveCount(7);
    }
    await page.evaluate(() => {
        window.micRequests = 0;
        navigator.mediaDevices.getUserMedia = async () => { window.micRequests++; throw Error("Denied"); };
        window.SpeechRecognition = class {};
    });
    const canvas = await page.locator("#neural-background canvas").elementHandle();
    await page.locator("#activate").click();
    await expect(page.locator("#orb canvas")).toBeVisible();
    expect(await page.locator("#orb canvas").evaluate((el, original) => el === original,canvas)).toBe(true);
    expect(await page.evaluate(()=>window.micRequests)).toBe(0);
    await page.locator("#mic").click();
    await expect(page.locator("#transcript")).toContainText("Microphone unavailable");
    await page.locator("#expand").click();
    await expect(page.locator("#voice")).toHaveClass(/full/);
    await page.locator("#silent").check();
    const input = page.locator("#ask input");
    async function ask(text) {
        await input.fill(text);
        await input.press("Enter");
    }
    await ask("প্রকাশ কে");
    await expect(page.locator("#transcript")).toContainText("মেদিনীপুর");
    await ask("प्रकाश कौन");
    await expect(page.locator("#transcript")).toContainText("मिदनापुर");
    await ask("Prakash <img src=x onerror=alert(1)>");
    await expect(page.locator("#transcript img")).toHaveCount(0);
    await ask("open resume");
    await expect(page.locator("#voice")).toBeHidden();
    await expect(page.locator("#resume details")).toHaveAttribute("open","");
    await expect(page.locator("#resume")).toBeInViewport();
});
