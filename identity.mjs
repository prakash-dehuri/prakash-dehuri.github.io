// Use India's calendar date regardless of the visitor's time zone.
export function ageInIndia(birthday, now = new Date()) {
    const parts = new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata", day: "numeric", month: "numeric", year: "numeric"
    }).formatToParts(now);
    const today = Object.fromEntries(parts.map(({ type, value }) => [type, Number(value)]));
    const [year, month, day] = birthday.split("-").map(Number);
    const beforeBirthday = today.month < month || (today.month === month && today.day < day);
    return today.year - year - Number(beforeBirthday);
}

export function setupIdentity({ gsap, ScrollTrigger }) {
    const birthday = document.querySelector("#birthday").dateTime;
    const age = document.querySelector("#age");
    function updateAge() {
        age.textContent = ageInIndia(birthday) + " years";
        age.parentElement.hidden = false;
    }
    updateAge();
    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) updateAge();
    });

    for (const entry of document.querySelectorAll(".timeline details")) {
        entry.addEventListener("toggle", () => ScrollTrigger.refresh());
    }

    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
        ScrollTrigger.batch(".profile-panel, .facts > div, .interests li, .degree, .timeline details", {
            start: "top 96%", once: true,
            onEnter: cards => gsap.from(cards, {
                y: 18, opacity: 0, stagger: .065, duration: .55, ease: "power3.out",
                clearProps: "opacity"
            })
        });
    });
}
