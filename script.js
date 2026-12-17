
import { gsap } from "gsap";
import { setupGallery } from "./gallery.js";
import { setupIdentity } from "./identity.mjs";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(ScrollTrigger, SplitText);


// ========================================
// 01. GLOBAL CONFIGURATION
// ========================================

const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
).matches;

const desktopPointer = window.matchMedia(
    "(hover: hover) and (pointer: fine)"
).matches;

const hero = document.querySelector(".hero");
setupIdentity({ gsap, ScrollTrigger });
setupGallery({ gsap, ScrollTrigger, reduceMotion, desktopPointer });
const loader = document.getElementById("loader");
const heroVisual = document.querySelector(".hero-visual");


// ========================================
// 02. CINEMATIC WEBSITE INITIALIZATION
// ========================================

let initialized = false;
let profileReady = false;

function initializePortfolio() {

    if (initialized) return;

    initialized = true;

    loader?.classList.add("hide");

    // Give the portrait and hero text priority over the optional WebGL layer.
    if (window.WebGL2RenderingContext) {
        const observer = new IntersectionObserver(entries => {
            if (!entries.some(entry => entry.isIntersecting)) return;
            observer.disconnect();
            import("./neural.js").catch(error => console.warn("Neural background unavailable", error));
        });
        // A deep link to #agents may never pass through the hero.
        document.querySelectorAll("#neural-background, .core-view")
            .forEach(view => observer.observe(view));
    }

    if (reduceMotion) return;

    const timeline = gsap.timeline({
        defaults: {
            duration: 0.9,
            ease: "power3.out"
        }
    });

    gsap.from(".anime-background", {
        opacity: 0, duration: 1.8, ease: "sine.out", clearProps: "opacity"
    });

    timeline
        .from(".navbar", {
            y: -70,
            opacity: 0
        })

        .from(".hero .eyebrow", {
            y: 25,
            opacity: 0
        }, "-=0.5")

        .from(".intro-label", {
            y: 25,
            opacity: 0
        }, "-=0.6")

        .from(SplitText.create(".given-name", { type: "chars", tag: "i" }).chars, {
            yPercent: 65, rotationX: -85, transformOrigin: "50% 100%",
            opacity: 0, stagger: .055, duration: .72
        }, "-=0.5")
        .from(".surname", { z: -100, y: 18, opacity: 0 }, "-=0.64")
        .call(decode, [document.querySelector(".surname")], "-=0.52")

        .from(".typing-text", {
            y: 25,
            opacity: 0
        }, "-=0.5")

        .from(SplitText.create(".hero-description", { type: "words", tag: "i" }).words, {
            stagger: .024, duration: .48, clearProps: "transform,opacity",
            y: 30,
            opacity: 0
        }, "-=0.5")

        .from(".hero-buttons", {
            y: 30,
            opacity: 0
        }, "-=0.5")

        .from(".hero-socials", {
            opacity: 0,
            y: 15
        }, "-=0.5")

        .from(".hero-visual", {
            scale: 0.75,
            opacity: 0,
            rotationY: -20,
            onComplete: () => { profileReady = true; },
            duration: 1.4
        }, "-=1.1");

}

if (document.readyState === "complete") {

    initializePortfolio();

} else {

    window.addEventListener(
        "load",
        initializePortfolio,
        { once: true }
    );

}

setTimeout(initializePortfolio, 3000);


// ========================================
// 03. REAL-TIME TYPING ANIMATION
// ========================================

const typingElement =
    document.getElementById("typingText");

const roles = [

    "AI & ML Enthusiast",

    "Python Developer",

    "Deep Learning Explorer",

    "AI Automation Enthusiast",

    "Data Analytics Enthusiast",

    "Future AI Engineer",

    "Building Intelligent Systems"

];

let roleIndex = 0;
let characterIndex = 0;
let deleting = false;
let typingTimer;

function typeAnimation() {

    if (!typingElement) return;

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

if (!reduceMotion && typingElement) {

    const typingObserver = new IntersectionObserver(([entry]) => {
        clearTimeout(typingTimer);
        if (entry.isIntersecting) {
            typingTimer = setTimeout(typeAnimation, characterIndex ? 100 : 1200);
        }
    });
    typingObserver.observe(hero);

}


// ========================================
// 04. AI TEXT SCRAMBLE ANIMATION
// ========================================

function decode(element) {
    if (element.classList.contains("decoding")) return;
    const original = element.textContent.trim();
    element.setAttribute("aria-label", original);
    element.classList.add("decoding");
    const glyphs = "01ABCDEF";
    let step = 0;
    const timer = setInterval(() => {
        const cursor = Math.floor(step++ * original.length / 10);
        if (cursor >= original.length) {
            clearInterval(timer);
            element.textContent = original;
            element.classList.remove("decoding");
            return;
        }
        element.textContent = [...original].map((c, i) =>
            i >= cursor && i < cursor + 2 && /[a-z]/i.test(c)
                ? glyphs[Math.floor(Math.random() * glyphs.length)] : c
        ).join("");
    }, 48);
}

if (!reduceMotion && desktopPointer) {
    const surname = document.querySelector(".surname");
    surname.addEventListener("mouseenter", () => decode(surname));
    const title = document.querySelector(".hero-title");
    const tilt = gsap.quickTo(title, "rotationX", { duration: .5 });
    const turn = gsap.quickTo(title, "rotationY", { duration: .5 });
    hero.addEventListener("pointermove", event => {
        if (event.pointerType === "touch") return;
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

if (!reduceMotion) {

    gsap.utils.toArray(".floating-card")

        .forEach((card, index) => {

            gsap.to(card, {

                y: -15,

                duration: 2.5 + index * 0.4,

                repeat: -1,

                yoyo: true,

                ease: "sine.inOut",

                delay: index * 0.3

            });

        });

}


// ========================================
// 08. FUTURISTIC SCROLL REVEAL
// ========================================

if (!reduceMotion) {

    const reveal = gsap.utils.toArray(".section :is(h2,h3,p), .agent-status, .contact-buttons, footer > *");
    gsap.set(reveal, { opacity: 0 });
    ScrollTrigger.batch(reveal, {
        start: "top 96%",
        once: true,
        interval: .07,
        onEnter: elements => elements.forEach((element, index) => {
            gsap.set(element, { clearProps: "opacity" });
            const delay = Math.min(index, 6) * .075;
            if (element.matches(".agent-status")) {
                gsap.delayedCall(delay, decode, [element]);
                return;
            }
            const heading = element.matches("h2,h3");
            const split = heading || element.matches("p")
                ? SplitText.create(element, { type: "words", tag: "i" })
                : null;
            gsap.fromTo(split ? split.words : element,
                { opacity: 0, y: heading ? 24 : 12, skewX: heading ? -9 : 0 },
                {
                    opacity: 1, y: 0, skewX: 0, delay,
                    duration: .55, ease: "power3.out",
                    stagger: split ? Math.min(.055, .55 / split.words.length) : 0,
                    clearProps: "transform,opacity",
                    onComplete: () => split?.revert()
                }
            );
        })
    });
}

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

    navLinks?.classList.remove("open");

    menuBtn?.setAttribute(
        "aria-expanded",
        "false"
    );

    if (menuBtn) {

        menuBtn.textContent = "☰";

    }

}

menuBtn?.addEventListener("click", () => {

    if (!navLinks) return;

    const isOpen =
        navLinks.classList.toggle("open");

    menuBtn.setAttribute(
        "aria-expanded",
        String(isOpen)
    );

    menuBtn.textContent =
        isOpen ? "✕" : "☰";

});

navLinks?.querySelectorAll("a")

    .forEach(link => {

        link.addEventListener(
            "click",
            closeMenu
        );

    });

document.addEventListener("keydown", event => {

    if (event.key === "Escape") {

        closeMenu();

    }

});

document.addEventListener("click", event => {

    if (!event.target.closest(".navbar")) {

        closeMenu();

    }

});

window.addEventListener("resize", () => {

    if (window.innerWidth > 850) {

        closeMenu();

    }

});


// ========================================
// 12. SMOOTH NAVIGATION
// ========================================

document.querySelectorAll('a[href^="#"]')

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

            target.scrollIntoView({

                behavior:
                    reduceMotion ? "instant" : "smooth",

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

function updateActiveNavigation() {

    let currentSection = "home";

    sections.forEach(section => {

        if (window.scrollY >= section.offsetTop - 160) {

            currentSection = section.id;

        }

    });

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
                image.getAttribute("src")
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
