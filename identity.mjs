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
    setupPerformance(gsap, media);
    media.add("(prefers-reduced-motion: no-preference)", () => {
        ScrollTrigger.batch(".profile-panel, .facts > div, .interests li, .timeline details", {
            start: "top 96%", once: true,
            onEnter: cards => gsap.from(cards, {
                y: 18, opacity: 0, stagger: .065, duration: .55, ease: "power3.out",
                clearProps: "opacity"
            })
        });
    });
}

export function averageSGPA(scores) {
    return scores.reduce((sum, score) => sum + score, 0) / scores.length;
}

function setupPerformance(gsap, media) {
    const panel = document.querySelector(".performance");
    const chart = panel.querySelector(".chart");
    const mean = panel.querySelector("#sgpa-mean");
    const values = [...chart.querySelectorAll("data")];
    const scores = values.map(item => Number(item.value));
    const average = averageSGPA(scores);
    mean.textContent = average.toFixed(2);

    // The five grid lines run from 10 to 6. Each semester owns one equal column.
    const points = scores.map((score, i) => ({
        x: (i + .5) * 600 / scores.length,
        y: (10 - score) * 50
    }));
    const vertices = points.map(({ x, y }) => x + "," + y).join(" ");
    const line = chart.querySelector("polyline");
    const fill = chart.querySelector("polygon");
    line.setAttribute("points", vertices);
    fill.setAttribute("points", points[0].x + ",200 " + vertices + " " + points.at(-1).x + ",200");
    const buttons = values.map((item, i) => {
        const row = item.parentElement;
        const button = document.createElement("button");
        button.type = "button";
        button.setAttribute("aria-label", "Semester " + (i + 1) + ", SGPA " + item.value);
        button.style.setProperty("--level", points[i].y / 2 + "%");
        const label = document.createElement("span");
        label.textContent = "S" + (i + 1);
        button.append(label, item);
        row.replaceChildren(button);
        return button;
    });
    panel.classList.add("interactive");
    setupScoreTips(chart, buttons, scores, points);

    media.add("(prefers-reduced-motion: no-preference)", () => {
        const counter = { progress: 0 };
        function render(progress) {
            mean.textContent = (average * progress).toFixed(2);
            values.forEach((item, i) => { item.textContent = (scores[i] * progress).toFixed(2); });
        }
        gsap.timeline({ scrollTrigger: { trigger: chart, start: "top 90%", once: true } })
            .fromTo(line, { strokeDasharray: 1, strokeDashoffset: 1 }, {
                strokeDashoffset: 0, duration: 1, ease: "power2.out", clearProps: "strokeDasharray,strokeDashoffset"
            })
            .from(fill, { opacity: 0, duration: .8 }, .15)
            .to(counter, { progress: 1, duration: 1, ease: "power2.out", onUpdate: () => render(counter.progress) }, 0);
        return () => render(1);
    });
}

function setupScoreTips(chart, buttons, scores, points) {
    const tip = chart.querySelector(".score-tip");
    let active;
    function hide() {
        active?.removeAttribute("aria-describedby");
        active = null;
        tip.hidden = true;
    }
    function show(i) {
        hide();
        active = buttons[i];
        const change = i === 0 ? 0 : scores[i] - scores[i - 1];
        const title = document.createElement("strong");
        title.textContent = "Semester " + (i + 1) + " · " + scores[i].toFixed(2) + " SGPA";
        const comparison = i === 0 ? "First recorded semester" :
            (change > 0 ? "+" : "") + change.toFixed(2) + " vs. semester " + i;
        tip.replaceChildren(title, comparison);
        tip.style.setProperty("--x", points[i].x / 6 + "%");
        // Keep the tooltip in the clear band above the highest result.
        tip.style.top = Math.min(...points.map(point => point.y)) / 2 + "%";
        tip.hidden = false;
        active.setAttribute("aria-describedby", tip.id);
    }
    buttons.forEach((button, i) => {
        // Hiding the tooltip can expose a button under a stationary pointer.
        // A pointerenter from that layout change must not reopen it.
        button.addEventListener("pointermove", event => {
            if (event.pointerType !== "touch" && active !== button) show(i);
        });
        button.addEventListener("focus", () => show(i));
        button.addEventListener("click", () => show(i));
        button.addEventListener("keydown", event => {
            const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
            if (!step) return;
            event.preventDefault();
            buttons[(i + step + buttons.length) % buttons.length].focus();
        });
    });
    chart.addEventListener("pointerleave", event => {
        if (event.pointerType !== "touch" && !chart.contains(document.activeElement)) hide();
    });
    chart.addEventListener("focusout", event => {
        if (!chart.contains(event.relatedTarget)) hide();
    });
    document.addEventListener("pointerdown", event => {
        if (active && !chart.contains(event.target)) hide();
    });
    document.addEventListener("keydown", event => {
        if (active && event.key === "Escape") hide();
    });
}
