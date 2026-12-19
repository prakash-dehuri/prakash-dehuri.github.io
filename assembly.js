import { gsap } from "gsap";
import { decode, splitText } from "./text-motion.js";
import "./assembly.css";
import "./connections.css";

const find = s => document.querySelector(s);
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const types = [
    ["social", ".social-link"],
    ["scene", ".background-grid,.anime-background,#neural-background,.orbit,.ai-scanner"],
    ["frame", "article,figure,.glass,.card,.hero-visual,.timeline>*,.facts>div,.energy-core,.project-tags,.profile-status"],
    ["scan", "img,picture,video"],
    ["plot", ".chart,.skill-network,.architecture,.performance,svg:not(.tech-icon)"],
    ["control", "button,a,summary,.tech-icon,.skill-orb,.profile-ring"],
    ["copy", "h2,h3,h4,p,.intro-label,li,dt,dd,strong"]
];
const selector = types.map(([,s]) => s).join(",");
const excluded = "dialog,form,[aria-live],[role=status],[data-text-reveal=off],template,#assembly,[contenteditable]";
const stages = {about:"Personal identity", academics:"Academic timeline", skills:"Skill network",
    projects:"Project modules", agents:"Agent core", experience:"Certificates", resume:"Résumé", connections:"Digital connections", contact:"Contact"};

function magneticIcons() {
    const fine = matchMedia("(hover:hover) and (pointer:fine)");
    document.addEventListener("pointermove", event => {
        if (motion.matches || !fine.matches || event.pointerType !== "mouse") return;
        const link = event.target.closest(".social-link");
        const mark = link?.querySelector(".social-mark");
        if (!mark) return;
        const rect = link.getBoundingClientRect();
        const x = (event.clientX-rect.left)/rect.width-.5;
        const y = (event.clientY-rect.top)/rect.height-.5;
        mark.style.translate = `${x*14}px ${y*14}px`;
    }, {passive:true});
    document.addEventListener("pointerout", event => {
        const link = event.target.closest(".social-link");
        if (link && !link.contains(event.relatedTarget)) link.querySelector(".social-mark")?.style.removeProperty("translate");
    });
}

export function setupAssembly(setActive) {
    magneticIcons();
    const dock = find("#assembly"), terminal = find("#terminal");
    const replay = find("#replay"), skip = find("#skipBuild");
    const live = new Set();
    // Keep document-relative particles inside the current viewport width on resize.
    const particles = document.createElement("div");
    particles.className = "assembly-particles";
    particles.setAttribute("aria-hidden","true");
    document.body.append(particles);
    const page = document.documentElement;
    const compact = matchMedia("(max-width: 767px), (pointer: coarse)");
    const progress = terminal.querySelector("progress"), output = terminal.querySelector("output");
    let seen, hide, current, letters, description, decoding, watchdog, heroTimeline;
    let simplified = false;

    function armWatchdog() {
        clearTimeout(watchdog);
        if (heroTimeline && !document.hidden) {
            watchdog = setTimeout(() => fail(new Error("Hero timeline stalled")), 5000);
        }
    }
    document.addEventListener("visibilitychange", armWatchdog);

    function finishHero() {
        clearTimeout(watchdog);
        heroTimeline = null;
        page.removeAttribute("data-assembling");
        setActive(false);
    }

    function fail(error) {
        stop();
        dispatchEvent(new Event("skip-reveals"));
        console.error("Assembly stopped; showing the complete portfolio",error);
    }

    function startComponent(root, hero = false) {
        try { assemble(root, hero); }
        catch (error) { fail(error); }
    }
    const deferred = new IntersectionObserver(entries=>{
        for (const {target,isIntersecting} of entries) {
            if (!isIntersecting) continue;
            deferred.unobserve(target);
            startComponent(target);
        }
    });
    dock.hidden = false;

    function stage(name) {
        terminal.querySelector("code").textContent = "> " + name;
        dispatchEvent(new CustomEvent("assembly-stage", {detail:name}));
    }

    function assemble(root, hero = false) {
        if (!root.isConnected || motion.matches || skip.hidden) return;
        const name = hero ? "Initializing portfolio" : stages[root.closest("section")?.id] || root.localName;
        const lite = simplified || ["lite","economy"].includes(page.dataset.quality);
        const simple = lite || compact.matches;
        const candidates = hero ? [...document.querySelectorAll(".background-grid,#home :is("+selector+")")] :
            [root,...root.querySelectorAll(selector)];
        const nodes = candidates.filter(el =>
            el.matches(selector) && !el.matches(".social-mark") && !seen.has(el) && !el.closest(excluded) &&
            !el.matches(".ai-scanner,.hero-description,.section h2,.section h3,.section h4,.section p,.contact-buttons,footer > a,.avatar-portrait,.profile-panel,.facts>div,.timeline details,.interests li"));
        if (!hero && !nodes.length) return;
        clearTimeout(hide);
        terminal.hidden = false;
        let percent = -1, previous = 0, slowFrames = 0;
        const tl = gsap.timeline({defaults:{ease:"power2.out",duration:.55},
            onUpdate() {
                if (hero && !simplified && !document.hidden) {
                    const now = performance.now();
                    if (previous && now - previous > 36) slowFrames++;
                    else slowFrames = Math.max(0,slowFrames-1);
                    previous = now;
                    if (slowFrames >= 4) {
                        simplified = true;
                        page.dataset.assembling = "light";
                        particles.replaceChildren();
                    }
                }
                if (current !== tl) return;
                const next = Math.round(tl.progress()*100);
                if (next === percent) return;
                // Slow frames can extend the timeline. Time out only when progress stops.
                if (tl === heroTimeline) armWatchdog();
                percent = next;
                progress.value = next / 100;
                output.value = next+"%";
            },
            onComplete() {
                live.delete(tl);
                if (hero) finishHero();
                if (current !== tl) return;
                stage(hero ? "Identity ready" : root.matches("footer") ? "Portfolio assembly complete" : name+" ready");
                hide = setTimeout(() => { terminal.hidden = true; }, 450);
            }
        });
        if (hero || !heroTimeline) current = tl;
        if (!hero) tl.timeScale(lite ? 1.9 : 1.32);
        live.add(tl);
        if (hero) {
            heroTimeline = tl;
            page.dataset.assembling = simple ? "light" : "full";
            setActive(true);
            armWatchdog();
        }
        if (current === tl) stage(name);
        if (hero) {
            letters ||= splitText(find(".given-name"),"chars").chars;
            // Never hide the controls or change their hit boxes during construction.
            const nav = document.querySelectorAll("header .logo,header nav a,header button,header .hire-btn");
            tl.from(nav,{opacity:.55,duration:.25,stagger:simple ? .01 : .022,clearProps:"opacity"},.1)
              .call(() => stage("Neural environment"),[],.09)
              .call(() => stage("Navigation"),[],.32)
              .call(() => stage("Personal identity"),[],.62)
              .from(letters,{yPercent:simple ? 20 : 65,rotationX:simple ? 0 : -85,transformOrigin:"50% 100%",opacity:lite ? .55 : 0,
                  stagger:.055,duration:.72,clearProps:"transform,opacity"},.53)
              .fromTo(".surname",lite ? {opacity:.55} : {clipPath:"inset(0 100% 0 0)"},
                  lite ? {opacity:1,clearProps:"opacity"} : {clipPath:"inset(0 0% 0 0)",ease:"steps(7)",clearProps:"clipPath"},.86)
              .call(() => {
                  try { decoding = decode(find(".surname")); }
                  catch (error) { fail(error); }
              },[],.95)
              .call(() => stage("Scanning portrait"),[],.52);
            description = splitText(find(".hero-description"));
            tl.from(description.words,{
                ...(simple ? {} : {y:16}),
                opacity:simple ? .45 : .15,
                stagger:simple ? .012 : .018,
                duration:.46,
                onComplete:()=>{ description?.revert(); description = null; }
            },1.1);
        }
        const times = new Map(), counts = {};
        const bursts = [];
        const later = new Set();
        for (const el of nodes) {
            const group = el.closest("article,.glass,.timeline>*,.performance,.energy-core");
            if (!hero && group && group !== root && root.contains(group)) {
                if (later.has(group)) continue;
                if (el===group && el.getBoundingClientRect().top >= innerHeight) {
                    later.add(group);
                    deferred.observe(group);
                    continue;
                }
            }
            seen.add(el);
            const kind = types.find(([,s]) => el.matches(s))[0];
            const order = counts[kind] || 0;
            counts[kind] = order+1;
            const parent = el.parentElement?.closest(selector);
            let start = Math.max((times.get(parent) ?? -.13)+.13, Math.min(order,10)*.042);
            if (hero) {
                if (el.closest(".hero-buttons,.hero-socials")) start += .55;
                else if (el.closest(".hero-visual") && kind !== "scene") start = Math.max(start,kind==="scan" ? .34 : .16);
                else if (kind==="copy") start += el.id==="typingText"?1:.24;
            }
            times.set(el,start);
            if (simple || el.matches("a,button,summary") && kind!=="social") {
                tl.from(el,{opacity:.45,duration:.32,clearProps:"opacity"},start);
                continue;
            }
            if (kind === "social") {
                tl.fromTo(el,{transformPerspective:600,rotationY:-72},
                    {rotationY:0,duration:.52,clearProps:"transform"},start);
                const mark = el.querySelector(".social-mark");
                if (mark) tl.fromTo(mark,
                    {transformPerspective:450,rotationY:-105,rotationX:42,scale:.2,opacity:0},
                    {rotationY:0,rotationX:0,scale:1,opacity:1,duration:.68,ease:"back.out(1.5)",clearProps:"transform,opacity"},
                    start+.08);
                if (el.closest(".connection-grid")) bursts.push([el,start]);
                continue;
            }
            const frame = kind==="frame", scan = kind==="scan";
            if (!scan && !frame) {
                tl.from(el,{opacity:.2,duration:.32,clearProps:"opacity"},start);
                continue;
            }
            const from = scan ? "inset(0 0 100% 0)" : "inset(0 100% 0 0)";
            const duration = scan ? .38 : .42;
            // Keep layout coordinates stable while the face rotates into view.
            tl.fromTo(el, {clipPath:from, ...(frame && {rotationX:-26})},
                {clipPath:"inset(0 0% 0% 0)",duration,
                 ...(frame && {rotationX:0}),
                 clearProps:"clipPath",
                 onStart:()=>el.classList.add("wiring"),
                 onComplete:()=>el.classList.remove("wiring")},start);
            if (frame && order < 6) bursts.push([el,start]);
        }
        if (hero) bursts.push([find(".given-name"),.39]);
        // Read all positions before inserting any particles.
        if (!simple) {
            const bounds = bursts.map(([el])=>el.getBoundingClientRect());
            bursts.forEach(([,start],i)=>sparks(tl,bounds[i],start));
        }
        if (hero) tl.timeScale(tl.duration() / (lite ? 1.35 : 1.9));
    }

    function sparks(tl,box,start) {
        if (!box.width) return;
        if (box.bottom<0 || box.top>innerHeight) return;
        const count = 4;
        const fragment = document.createDocumentFragment();
        const points = Array.from({length:count},(_,i)=>{
            const dot = document.createElement("i");
            dot.className = "spark";
            dot.style.left = Math.min(innerWidth-4,box.left+box.width*(i+.5)/count)+"px";
            dot.style.top = box.top+scrollY+box.height*.5+"px";
            fragment.append(dot);
            return dot;
        });
        particles.append(fragment);
        tl.fromTo(points,{x:()=>gsap.utils.random(-85,85),y:()=>gsap.utils.random(-90,90),opacity:0},
            {x:0,y:0,opacity:1,duration:.36,stagger:.012},start)
          .to(points,{opacity:0,duration:.16,onComplete:()=>points.forEach(dot=>dot.remove())},start+.5);
    }

    function watch(root) {
        if (skip.hidden || !(root instanceof HTMLElement) || seen.has(root)) return;
        if (root.matches(".flow")) {
            seen.add(root);
            live.add(gsap.timeline({onComplete(){live.delete(this);}})
                .from(root.children,{x:-24,opacity:0,stagger:.14,duration:.42,clearProps:"transform,opacity"}));
            return;
        }
        if (root.closest(excluded) || !root.closest("main,footer")) return;
        if (!root.matches("section,footer,"+selector) && !root.querySelector(selector)) return;
        deferred.observe(root);
    }
    const observer = new MutationObserver(records=>{
        try {
            for (const {addedNodes} of records) for (const node of addedNodes)
                if (node instanceof HTMLElement && !node.matches("i,canvas") && !seen.has(node)) watch(node);
        } catch (error) { fail(error); }
    });
    function stop(restarting = false) {
        observer.disconnect();
        deferred.disconnect();
        current = null;
        for (const timeline of live) timeline.revert({suppressEvents:true});
        decoding?.kill();
        description?.revert();
        description = null;
        particles.replaceChildren();
        document.querySelectorAll(".wiring").forEach(el=>el.classList.remove("wiring"));
        live.clear();
        clearTimeout(hide);
        terminal.hidden = skip.hidden = true;
        if (!restarting) finishHero();
        dispatchEvent(new Event("assembly-stop"));
    }
    function run() {
        replay.hidden = motion.matches;
        if (motion.matches) { stop(); return; }
        if (seen) stop(true);
        simplified = false;
        seen = new WeakSet();
        skip.hidden = false;
        startComponent(document.body,true);
        if (skip.hidden) return;
        try {
            document.querySelectorAll("main>section:not(#home),footer").forEach(watch);
            observer.observe(document.body,{childList:true,subtree:true});
        } catch (error) { fail(error); }
    }
    replay.onclick = () => { scrollTo({top:0,behavior:"instant"}); run(); };
    skip.onclick = () => { stop(); dispatchEvent(new Event("skip-reveals")); };
    motion.onchange = run;
    find("#activate").onclick = async () => {
        const { openVoice } = await import("./voice.js");
        openVoice();
    };
    run();
}
