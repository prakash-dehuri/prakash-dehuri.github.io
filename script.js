import { setupAssembly } from "./assembly.js";

import { gsap } from "gsap";
import { setupGallery } from "./gallery.js";
import { setupIdentity } from "./identity.mjs";
import { decode, setupTextReveals } from "./text-motion.js";
import "./quality.js";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);


// ========================================
// 01. GLOBAL CONFIGURATION
// ========================================

const motionPreference = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
);
const reduceMotion = motionPreference.matches;

const desktopPointer = window.matchMedia(
    "(hover: hover) and (pointer: fine)"
).matches;

const hero = document.querySelector(".hero");
setupIdentity({ gsap, ScrollTrigger });
setupGallery({ gsap, ScrollTrigger, reduceMotion, desktopPointer });
const heroVisual = document.querySelector(".hero-visual");


// ========================================
// 02. CINEMATIC WEBSITE INITIALIZATION
// ========================================

let initialized = false;
let profileReady = false;

function initializePortfolio() {

    if (initialized) return;

    initialized = true;

    let bootScene;
    // Give the portrait and hero text priority over the optional WebGL layer.
    if (window.WebGL2RenderingContext) {
        const visible = new Set();
        function loadScene() {
            if (!visible.size || document.documentElement.dataset.quality === "lite") return;
            observer.disconnect();
            removeEventListener("qualitychange",loadScene);
            import("./neural.js").catch(error => console.warn("Neural background unavailable", error));
        }
        let booted = false;
        const observer = new IntersectionObserver(entries => {
            for (const e of entries) e.isIntersecting ? visible.add(e.target) : visible.delete(e.target);
            if (booted || [...visible].some(view => view.id !== "neural-background")) loadScene();
        });
        // Let the first paint and the portrait decode finish before compiling shaders.
        const portrait = document.querySelector(".profile-photo");
        const decoded = portrait.decode().catch(()=>{});
        bootScene = () => decoded.then(()=>{
            const boot = () => { booted = true; loadScene(); };
            if (window.requestIdleCallback) requestIdleCallback(boot,{timeout:650});
            else requestAnimationFrame(boot);
        });
        addEventListener("qualitychange",loadScene);
        // A deep link to #agents may never pass through the hero.
        document.querySelectorAll("#neural-background, .core-view, #orb")
            .forEach(view => observer.observe(view));
    }

    // Keep shader compilation off the first build. Explicit 3D requests bypass this.
    function assemblyState(active) {
        profileReady = !active;
        if (!active && bootScene) {
            bootScene();
            bootScene = null;
        }
    }
    setupTextReveals();
    try {
        setupAssembly(assemblyState);
    } catch (error) {
        assemblyState(false);
        dispatchEvent(new Event("skip-reveals"));
        console.error("Assembly setup failed", error);
    }
}

initializePortfolio();

// 03. REAL-TIME TYPING ANIMATION
// ========================================

const typingElement =
    document.getElementById("typingText");

const roles = [
    typingElement.textContent.trim(),
    "Python Programming",
    "Deep Learning Explorer",
    "AI Automation",
    "Data Analytics",
    "AI Projects"
];

let roleIndex = 0;
let characterIndex = roles[0].length;
let deleting = true;
let typingTimer;

function typeAnimation() {

    const currentRole = roles[roleIndex];

    typingElement.textContent =
        currentRole.substring(0, characterIndex);

    let speed = deleting ? 35 : 75;

    if (!deleting &&
        characterIndex === currentRole.length) {

        deleting = true;
        speed = 1800;

    } else if (deleting &&
               characterIndex === 0) {

        deleting = false;

        roleIndex =
            (roleIndex + 1) % roles.length;

        speed = 300;

    } else {

        characterIndex += deleting ? -1 : 1;

    }

    typingTimer = setTimeout(typeAnimation, speed);

}

let heroVisible = false;
function updateTyping() {
    clearTimeout(typingTimer);
    if (motionPreference.matches) {
        roleIndex = 0;
        characterIndex = roles[0].length;
        deleting = true;
        typingElement.textContent = roles[0];
    } else if (heroVisible && !document.hidden) {
        typingTimer = setTimeout(typeAnimation, characterIndex === roles[0].length ? 1800 : 100);
    }
}

new IntersectionObserver(([entry]) => {
    heroVisible = entry.isIntersecting;
    hero.classList.toggle("offscreen",!heroVisible);
    updateTyping();
}).observe(hero);
motionPreference.addEventListener("change", updateTyping);
document.addEventListener("visibilitychange", updateTyping);


// ========================================
// 04. AI TEXT SCRAMBLE ANIMATION
// ========================================

if (!reduceMotion && desktopPointer) {
    const surname = document.querySelector(".surname");
    surname.addEventListener("mouseenter", () => decode(surname));
    const title = document.querySelector(".hero-title");
    const tilt = gsap.quickTo(title, "rotationX", { duration: .5 });
    const turn = gsap.quickTo(title, "rotationY", { duration: .5 });
    hero.addEventListener("pointermove", event => {
        if (event.pointerType === "touch" || motionPreference.matches || document.documentElement.dataset.quality === "lite") return;
        const rect = hero.getBoundingClientRect();
        tilt((.5 - (event.clientY - rect.top) / rect.height) * 10);
        turn(((event.clientX - rect.left) / rect.width - .5) * 14);
    });
    hero.addEventListener("pointerleave", () => { tilt(0); turn(0); });
    document.querySelectorAll(".primary-btn, .secondary-btn, .hire-btn").forEach(button => {
        const x = gsap.quickTo(button, "x", { duration: .35 });
        const y = gsap.quickTo(button, "y", { duration: .35 });
        button.addEventListener("pointermove", event => {
            const rect = button.getBoundingClientRect();
            x((event.clientX - rect.left - rect.width / 2) * .09);
            y((event.clientY - rect.top - rect.height / 2) * .18);
        });
        button.addEventListener("pointerleave", () => { x(0); y(0); });
    });
}

// ========================================
// 05. CINEMATIC ANIME BACKGROUND PARALLAX
// ========================================

if (hero && desktopPointer && !reduceMotion) {

    let targetX = 0;
    let targetY = 0;

    let currentX = 0;
    let currentY = 0;

    let frameId = null;

    function animateBackground() {

        currentX += (targetX - currentX) * 0.07;

        currentY += (targetY - currentY) * 0.07;

        hero.style.setProperty(
            "--mouse-x",
            `${currentX}px`
        );

        hero.style.setProperty(
            "--mouse-y",
            `${currentY}px`
        );

        if (
            Math.abs(targetX - currentX) > 0.05 ||
            Math.abs(targetY - currentY) > 0.05
        ) {

            frameId =
                requestAnimationFrame(animateBackground);

        } else {

            frameId = null;

        }

    }

    function startBackgroundMotion() {

        if (frameId === null) {

            frameId =
                requestAnimationFrame(animateBackground);

        }

    }

    hero.addEventListener("pointermove", event => {

        if (event.pointerType === "touch") return;

        const rect = hero.getBoundingClientRect();

        targetX =
            ((event.clientX - rect.left) /
            rect.width - 0.5) * 45;

        targetY =
            ((event.clientY - rect.top) /
            rect.height - 0.5) * 45;

        startBackgroundMotion();

    });

    hero.addEventListener("pointerleave", () => {

        targetX = 0;
        targetY = 0;

        startBackgroundMotion();

    });

}


// ========================================
// 06. REAL-TIME 3D PROFILE TRACKING
// ========================================

if (
    hero &&
    heroVisual &&
    desktopPointer &&
    !reduceMotion
) {

    const rotateX = gsap.quickTo(
        heroVisual,
        "rotationX",
        {
            duration: 0.8,
            ease: "power3.out"
        }
    );

    const rotateY = gsap.quickTo(
        heroVisual,
        "rotationY",
        {
            duration: 0.8,
            ease: "power3.out"
        }
    );

    const moveX = gsap.quickTo(
        heroVisual,
        "x",
        {
            duration: 0.8,
            ease: "power3.out"
        }
    );

    const moveY = gsap.quickTo(
        heroVisual,
        "y",
        {
            duration: 0.8,
            ease: "power3.out"
        }
    );

    hero.addEventListener("pointermove", event => {

        if (event.pointerType === "touch") return;

        const rect = hero.getBoundingClientRect();

        const x =
            (event.clientX - rect.left) /
            rect.width - 0.5;

        const y =
            (event.clientY - rect.top) /
            rect.height - 0.5;

        if (!profileReady) return;
        rotateY(x * 16);
        rotateX(y * -16);

        moveX(x * 15);
        moveY(y * 15);

    });

    hero.addEventListener("pointerleave", () => {

        if (!profileReady) return;
        rotateX(0);
        rotateY(0);

        moveX(0);
        moveY(0);

    });

}


// ========================================
// 07. HOLOGRAPHIC FLOATING CARDS
// ========================================

gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {

    const floats = gsap.timeline({paused:true});
    function sync() {
        floats.paused(!heroVisible || document.hidden || document.documentElement.dataset.quality==="lite");
    }
    document.addEventListener("visibilitychange",sync);
    const visibility = new IntersectionObserver(sync);
    visibility.observe(hero);
    addEventListener("qualitychange",sync);
    gsap.utils.toArray(".floating-card")

        .forEach((card, index) => {

            floats.to(card, {

                y: -15,

                duration: 2.5 + index * 0.4,

                repeat: -1,

                yoyo: true,

                ease: "sine.inOut",

            },index * .3);

        });

    return () => { visibility.disconnect(); document.removeEventListener("visibilitychange",sync); removeEventListener("qualitychange",sync); };
});


// ========================================
// 08. FUTURISTIC SCROLL REVEAL
// ========================================


// Avatar effects share the existing GSAP ticker. CSS handles the idle loops.
const avatar = document.querySelector(".avatar");
const avatarMedia = gsap.matchMedia();

gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
    gsap.timeline({
        scrollTrigger: {
            trigger: ".energy-core",
            start: "top bottom",
            end: "bottom top",
            toggleActions: "play pause resume pause"
        },
        defaults: { ease: "power3.out", clearProps: "opacity,transform" }
    })
        .from(".core-field", { opacity: 0, scale: .9, duration: 1.15 })
        .from(".core-signal", { opacity: 0, y: 12, stagger: .14, duration: .65 }, .35);
});

avatarMedia.add("(prefers-reduced-motion: no-preference)", () => {
    const reveal = gsap.timeline({
        paused: true,
        defaults: { ease: "power3.out" }
    });
    reveal
        .fromTo(".avatar-portrait", {
            clipPath: "inset(0% 0% 100% 0%)", opacity: 0
        }, {
            clipPath: "inset(0% 0% 0% 0%)", opacity: 1,
            duration: 1.15, clearProps: "clipPath,opacity"
        })
        .from(".avatar-signals", { opacity: 0, y: -8, duration: .55 }, .25)
        .from(".avatar-caption", { opacity: 0, y: 14, duration: .65 }, .55);

    ScrollTrigger.create({
        trigger: avatar,
        start: "top bottom",
        end: "bottom top",
        toggleClass: "is-visible",
        onEnter: () => reveal.play(),
        onEnterBack: () => reveal.play()
    });
    return () => avatar.classList.remove("is-visible");
});

avatarMedia.add("(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)", () => {
    const stage = avatar.querySelector(".avatar-stage");
    gsap.set(stage, { transformPerspective: 950 });
    const ease = { duration: .55, ease: "power3.out" };
    const tilt = gsap.quickTo(stage, "rotationX", ease);
    const turn = gsap.quickTo(stage, "rotationY", ease);

    function follow(event) {
        if (event.pointerType === "touch") return;
        const bounds = avatar.getBoundingClientRect();
        tilt((.5 - (event.clientY - bounds.top) / bounds.height) * 12);
        turn(((event.clientX - bounds.left) / bounds.width - .5) * 18);
    }
    function center() {
        tilt(0);
        turn(0);
    }
    avatar.addEventListener("pointermove", follow);
    avatar.addEventListener("pointerleave", center);
    avatar.addEventListener("pointercancel", center);
    return () => {
        avatar.removeEventListener("pointermove", follow);
        avatar.removeEventListener("pointerleave", center);
        avatar.removeEventListener("pointercancel", center);
    };
});

// ========================================
// 09. REAL-TIME RED CURSOR GLOW
// ========================================

if (desktopPointer && !reduceMotion) {

    const cursorGlow =
        document.createElement("div");

    cursorGlow.setAttribute(
        "aria-hidden",
        "true"
    );

    Object.assign(cursorGlow.style, {

        position: "fixed",

        top: "0",

        left: "0",

        width: "350px",

        height: "350px",

        borderRadius: "50%",

        background:
            "radial-gradient(circle, " +
            "rgba(255,23,68,0.13), " +
            "transparent 70%)",

        pointerEvents: "none",

        zIndex: "2",

        opacity: "0"

    });

    document.body.appendChild(cursorGlow);

    gsap.set(cursorGlow, {

        xPercent: -50,

        yPercent: -50

    });

    const glowX = gsap.quickTo(
        cursorGlow,
        "x",
        { duration: 0.5 }
    );

    const glowY = gsap.quickTo(
        cursorGlow,
        "y",
        { duration: 0.5 }
    );

    window.addEventListener("pointermove", event => {

        if (event.pointerType === "touch") return;

        cursorGlow.style.opacity = "1";

        glowX(event.clientX);

        glowY(event.clientY);

    });

    document.documentElement.addEventListener(
        "pointerleave",
        () => {

            cursorGlow.style.opacity = "0";

        }
    );

}


// ========================================
// 10. INTERACTIVE AI CARD LIGHTING
// ========================================

const interactiveCards =
    document.querySelectorAll(

        ".skill-card, " +

        ".agent-card, " +

        ".project-card, " +

        ".education-card, " +

        ".experience-card"

    );

if (desktopPointer && !reduceMotion) {

    interactiveCards.forEach(card => {

        const originalBackground =
            card.style.background;

        card.addEventListener(
            "pointermove",
            event => {

                const rect =
                    card.getBoundingClientRect();

                const x =
                    event.clientX - rect.left;

                const y =
                    event.clientY - rect.top;

                card.style.background =

                    `radial-gradient(
                        circle at ${x}px ${y}px,
                        rgba(255,23,68,0.16),
                        rgba(13,13,16,0.95) 65%
                    )`;

            }
        );

        card.addEventListener(
            "pointerleave",
            () => {

                card.style.background =
                    originalBackground;

            }
        );

    });

}


// ========================================
// 11. MOBILE NAVIGATION
// ========================================

const menuBtn =
    document.getElementById("menuBtn");

const navLinks =
    document.getElementById("navLinks");

function closeMenu() {

    if (!navLinks?.classList.contains("open")) return;

    navLinks?.classList.remove("open");

    menuBtn?.setAttribute(
        "aria-expanded",
        "false"
    );

    if (menuBtn) {

        menuBtn.textContent = "☰";

    }

}

menuBtn?.addEventListener("click", event => {

    if (!navLinks) return;

    const isOpen =
        navLinks.classList.toggle("open");

    menuBtn.setAttribute(
        "aria-expanded",
        String(isOpen)
    );

    menuBtn.textContent =
        isOpen ? "✕" : "☰";

    if (isOpen && event.detail === 0) {
        navLinks.querySelector("a")?.focus();
    }
});

navLinks?.querySelectorAll("a")

    .forEach(link => {

        link.addEventListener(
            "click",
            closeMenu
        );

    });

document.addEventListener("keydown", event => {

    if (event.key === "Escape" && navLinks?.classList.contains("open")) {

        closeMenu();
        menuBtn.focus();

    }

});

document.addEventListener("click", event => {

    if (!event.target.closest(".navbar")) {

        closeMenu();

    }

});

document.addEventListener("focusin", event => {
    if (!event.target.closest(".navbar")) closeMenu();
});

window.addEventListener("resize", () => {

    if (window.innerWidth > 850) {

        closeMenu();

    }

});


// ========================================
// 12. SMOOTH NAVIGATION
// ========================================

// Keep native focus transfer and fragment history for the skip link.
document.querySelectorAll('a[href^="#"]:not(.skip-link, [href="#main-content"])')

    .forEach(anchor => {

        anchor.addEventListener("click", event => {

            const targetId =
                anchor.getAttribute("href");

            if (!targetId || targetId === "#") return;

            const target =
                document.getElementById(
                    targetId.slice(1)
                );

            if (!target) return;

            event.preventDefault();

            if (event.detail === 0) {
                if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
                target.focus({ preventScroll: true });
            }

            target.scrollIntoView({

                behavior:
                    motionPreference.matches ? "instant" : "smooth",

                block: "start"

            });

            closeMenu();

        });

    });


// ========================================
// 13. ACTIVE NAVIGATION HIGHLIGHT
// ========================================

const sections =
    document.querySelectorAll("section[id]");

const navigationItems =
    document.querySelectorAll(".nav-links a");

let activeSection;

function updateActiveNavigation() {

    let currentSection = "home";

    sections.forEach(section => {

        if (window.scrollY >= section.offsetTop - 160) {

            currentSection = section.id;

        }

    });

    if (currentSection === activeSection) return;
    activeSection = currentSection;
    navigationItems.forEach(link => {

        const active =

            link.getAttribute("href") ===
            `#${currentSection}`;

        link.classList.toggle("active", active);

        if (active) {

            link.setAttribute(
                "aria-current",
                "location"
            );

        } else {

            link.removeAttribute("aria-current");

        }

    });

}


// ========================================
// 14. CINEMATIC SCROLL PROGRESS BAR
// ========================================

const progressBar =
    document.createElement("div");

progressBar.setAttribute(
    "aria-hidden",
    "true"
);

Object.assign(progressBar.style, {

    position: "fixed",

    top: "0",

    left: "0",

    width: "100%",

    height: "3px",

    background:
        "linear-gradient(90deg,#B9002B,#FF1744,#FF5252)",

    boxShadow: "0 0 15px #FF1744",

    zIndex: "10000",

    pointerEvents: "none",

    transform: "scaleX(0)",

    transformOrigin: "left"

});

document.body.appendChild(progressBar);

function updateScrollProgress() {

    const scrollHeight =

        document.documentElement.scrollHeight -

        window.innerHeight;

    const progress = scrollHeight > 0

        ? Math.min(
            1,
            Math.max(0, window.scrollY / scrollHeight)
        )

        : 0;

    progressBar.style.transform =
        `scaleX(${progress})`;

    updateActiveNavigation();

}

let scrollScheduled = false;

window.addEventListener("scroll", () => {

    if (scrollScheduled) return;

    scrollScheduled = true;

    requestAnimationFrame(() => {

        updateScrollProgress();

        scrollScheduled = false;

    });

}, { passive: true });

updateScrollProgress();


// ========================================
// 15. IMAGE LOADING CHECK
// ========================================

document.querySelectorAll("img")

    .forEach(image => {

        function reportImageError() {

            console.warn(
                "Image could not load:",
                image.currentSrc || image.getAttribute("src")
            );

        }

        image.addEventListener(
            "error",
            reportImageError
        );

        if (image.complete && !image.naturalWidth) {

            reportImageError();

        }

    });


// ========================================
// 16. PERFORMANCE OPTIMIZATION
// ========================================

function refreshLayout() {

    ScrollTrigger.refresh();

    updateScrollProgress();

}

window.addEventListener(
    "load",
    refreshLayout,
    { once: true }
);

document.fonts?.ready.then(refreshLayout);

document.addEventListener(
    "visibilitychange",
    () => {

        if (document.hidden) {

            gsap.globalTimeline.pause();

        } else {

            gsap.globalTimeline.resume();

        }

    }
);
