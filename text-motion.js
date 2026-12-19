import { gsap } from "gsap";
import { SplitText } from "gsap/SplitText";
import "./text-motion.css";

gsap.registerPlugin(SplitText);

const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
const candidates = "h2, h3, h4, p, .agent-status, .contact-buttons, footer > a, [data-text-reveal]";
const excluded = [
    ".hero", ".chart", "[data-count]", "[data-text-reveal='off']", "[contenteditable]",
    "[aria-live]", "[aria-hidden='true']", "[role='status']", "[role='alert']",
    "dialog", "form", "button", "summary", "output", "pre", "code", "svg"
].join(",");

export function splitText(element, type = "words") {
    return SplitText.create(element, { type, tag: "i", aria: element.hasAttribute("aria-hidden") ? "none" : "auto" });
}

// Only a decorative overlay changes. The real name, accessible label and width stay stable.
export function decode(element) {
    if (!motion.matches || element.classList.contains("decoding")) return;
    const letters = Array.from(element.textContent.trim());
    const glyphs = "01ABCDEF";
    let lastStep = -1;
    const progress = { step: 0 };
    element.classList.add("decoding");
    function clear() {
        element.classList.remove("decoding");
        delete element.dataset.glyphs;
    }
    return gsap.to(progress, {
        step: 10, duration: .45, ease: "none",
        onUpdate() {
            const step = Math.floor(progress.step);
            if (step === lastStep) return;
            lastStep = step;
            const cursor = Math.floor(step * letters.length / 10);
            element.dataset.glyphs = letters.map((char, index) =>
                index >= cursor && index < cursor + 2 && /[a-z]/i.test(char)
                    ? glyphs[Math.floor(Math.random() * glyphs.length)] : char
            ).join("");
        },
        onComplete: clear, onInterrupt: clear
    });
}

function reveal(element, delay) {
    const heading = element.matches("h2,h3,h4");
    const characters = heading && element.textContent.trim().length <= 32;
    // SplitText restores markup on completion. Leave interactive descendants intact.
    const split = (heading || element.matches("p")) && !element.querySelector("a, [tabindex], " + excluded)
        ? splitText(element, characters ? "words,chars" : "words")
        : null;
    const parts = split ? (characters ? split.chars : split.words) : [element];
    const accent = characters && element.matches("h2") && element.querySelector("span > i:last-child");
    return gsap.fromTo(parts,
        { opacity: 0, y: heading ? 24 : 12, skewX: heading ? -9 : 0,
            ...(characters && { transformPerspective: 650, rotationX: -65, transformOrigin: "50% 90%" }) },
        {
            opacity: 1, y: 0, skewX: 0, rotationX: 0,
            delay, duration: .55, ease: "power3.out",
            stagger: Math.min(.055, .48 / parts.length),
            clearProps: "transform,opacity",
            onStart: () => { if (accent) decode(accent); },
            onComplete: () => split?.revert()
        }
    );
}

export function setupTextReveals() {
    const media = gsap.matchMedia();
    const start = () => media.add(motion.media, () => {
        const seen = new WeakSet();
        const active = new Set();
        const viewport = new IntersectionObserver(entries => {
            let index = 0;
            for (const { target, isIntersecting } of entries) {
                if (!isIntersecting) continue;
                viewport.unobserve(target);
                target.classList.remove("reveal-pending");
                if (target.matches(".agent-status")) {
                    decode(target);
                    continue;
                }
                const tween = reveal(target, Math.min(index++, 5) * .065);
                active.add(tween);
                tween.then(() => active.delete(tween));
            }
        }, { rootMargin: "0px 0px -4% 0px" });

        function watch(element) {
            if (seen.has(element) || element.closest(excluded) || !element.textContent.trim()) return;
            seen.add(element);
            element.classList.add("reveal-pending");
            viewport.observe(element);
        }
        function scan(node) {
            if (node.nodeType !== Node.ELEMENT_NODE || node.matches("i[aria-hidden]")) return;
            if (node.matches(candidates)) watch(node);
            if (node.childElementCount) node.querySelectorAll(candidates).forEach(watch);
        }
        // Scan only inserted subtrees, never the whole page on a content update.
        const updates = new MutationObserver(records => {
            for (const { target, addedNodes } of records) {
                if (target.matches(candidates) && !seen.has(target)) watch(target);
                addedNodes.forEach(scan);
            }
        });
        document.querySelectorAll("main, footer").forEach(root => {
            scan(root);
            updates.observe(root, { subtree: true, childList: true });
        });
        return () => {
            updates.disconnect();
            viewport.disconnect();
            document.querySelectorAll(".reveal-pending").forEach(el => el.classList.remove("reveal-pending"));
            for (const tween of active) tween.progress(1);
        };
    });
    start();
    window.addEventListener("skip-reveals", () => media.revert());
    document.getElementById("replay").addEventListener("click", () => {
        media.revert();
        start();
    });
}
