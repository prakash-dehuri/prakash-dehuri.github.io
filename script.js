
import { gsap } from "https://cdn.jsdelivr.net/npm/gsap@3.12.5/+esm";
import { ScrollTrigger } from "https://cdn.jsdelivr.net/npm/gsap@3.12.5/ScrollTrigger.js/+esm";

gsap.registerPlugin(ScrollTrigger);

// =================================
// 01. LOADING ANIMATION
// =================================

window.addEventListener("load", () => {
    const loader = document.querySelector(".loader");

    if (loader) {
        gsap.to(loader, {
            opacity: 0,
            duration: 1,
            delay: 1.5,
            onComplete: () => {
                loader.style.display = "none";
            }
        });
    }

    // Hero text animation
    gsap.from(".hero h1", {
        y: 80,
        opacity: 0,
        duration: 1.5,
        delay: 2,
        ease: "power4.out"
    });

    gsap.from(".hero p", {
        y: 30,
        opacity: 0,
        duration: 1,
        delay: 2.4
    });

    gsap.from(".navbar", {
        y: -60,
        opacity: 0,
        duration: 1,
        delay: 1.8
    });
});

// =================================
// 02. FLOATING AI CARDS
// =================================

gsap.utils.toArray(".floating-card").forEach((card, index) => {
    gsap.to(card, {
        y: -20,
        duration: 2 + index * 0.4,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut"
    });
});

// =================================
// 03. 3D ORB ANIMATION
// =================================

gsap.to(".orb", {
    rotation: 360,
    duration: 30,
    repeat: -1,
    ease: "none"
});

// =================================
// 04. MOUSE PARALLAX EFFECT
// =================================

document.addEventListener("mousemove", (event) => {
    const x = (event.clientX / window.innerWidth - 0.5) * 40;
    const y = (event.clientY / window.innerHeight - 0.5) * 40;

    gsap.to(".hero-visual", {
        x: x,
        y: y,
        duration: 1,
        ease: "power2.out",
        overwrite: "auto"
    });
});

// =================================
// 05. SCROLL REVEAL ANIMATION
// =================================

gsap.utils.toArray("section:not(.hero)").forEach((section) => {
    gsap.from(section, {
        opacity: 0,
        y: 70,
        duration: 1.2,
        ease: "power3.out",
        scrollTrigger: {
            trigger: section,
            start: "top 85%",
            once: true
        }
    });
});

// =================================
// 06. PROJECT & AI AGENT CARDS
// =================================

document.querySelectorAll(".project-card, .agent-card")
    .forEach((card) => {

        card.addEventListener("mouseenter", () => {
            gsap.to(card, {
                scale: 1.04,
                duration: 0.3
            });
        });

        card.addEventListener("mouseleave", () => {
            gsap.to(card, {
                scale: 1,
                duration: 0.3
            });
        });
    });

// =================================
// 07. SMOOTH SCROLLING
// =================================

document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (event) => {
        const id = link.getAttribute("href");

        if (id === "#") return;

        const target = document.querySelector(id);

        if (target) {
            event.preventDefault();

            target.scrollIntoView({
                behavior: "smooth"
            });
        }
    });
});

// =================================
// 08. NEON CURSOR GLOW
// =================================

const glow = document.createElement("div");

Object.assign(glow.style, {
    position: "fixed",
    width: "250px",
    height: "250px",
    borderRadius: "50%",
    background: "radial-gradient(circle, rgba(162,185,61,0.15), transparent 70%)",
    pointerEvents: "none",
    zIndex: "999",
    transform: "translate(-50%, -50%)"
});

document.body.appendChild(glow);

document.addEventListener("mousemove", (event) => {
    gsap.to(glow, {
        left: event.clientX,
        top: event.clientY,
        duration: 0.6,
        overwrite: "auto"
    });
});

console.log("Prakash Agentic AI Portfolio Initialized");
