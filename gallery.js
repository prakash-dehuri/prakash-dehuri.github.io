function setupFilters(section, { gsap, ScrollTrigger, reduceMotion }) {
    const filters = section.querySelector(".filters");
    const nodes = section.querySelectorAll("[data-node]");
    const cards = [...section.querySelectorAll("article[data-item]")];
    const status = section.querySelector("output");
    filters.hidden = false;

    function filter(category, skill) {
        for (const button of filters.children) {
            button.setAttribute("aria-pressed", !skill && button.dataset.filter === category);
        }
        for (const node of nodes) node.setAttribute("aria-pressed", node.dataset.node === skill);
        const visible = cards.filter(card => {
            card.hidden = skill ? card.dataset.skill !== skill : category !== "all" && category !== card.dataset.item;
            return !card.hidden;
        });
        status.textContent = visible.length + " of " + cards.length + " " + status.dataset.label;
        ScrollTrigger.refresh();
        if (!reduceMotion) gsap.fromTo(visible, { opacity: .3 }, { opacity: 1, duration: .3, overwrite: "auto" });
    }
    for (const button of filters.children) button.onclick = () => filter(button.dataset.filter);
    for (const node of nodes) {
        node.onclick = () => filter("all", node.getAttribute("aria-pressed") === "true" ? null : node.dataset.node);
    }
}

export function setupGallery(options) {
    const { gsap, ScrollTrigger, reduceMotion, desktopPointer } = options;
    const gallery = document.querySelector("#experience");
    const cards = [...gallery.querySelectorAll(".credential")];
    for (const section of document.querySelectorAll("#skills, #projects, #experience")) {
        setupFilters(section, options);
    }
    const dialog = document.querySelector("#portfolio-detail");
    const body = dialog.querySelector(".detail-body");
    const content = dialog.querySelector("#detail-content");
    const expand = dialog.querySelector("#expand-detail");
    const smaller = dialog.querySelector("#zoom-out");
    const larger = dialog.querySelector("#zoom-in");
    let zoom;

    function resize(value) {
        zoom = value;
        body.style.setProperty("--zoom", zoom);
        smaller.disabled = zoom <= .75;
        larger.disabled = zoom >= 3;
    }
    smaller.onclick = () => resize(zoom - .25);
    larger.onclick = () => resize(zoom + .25);
    // The Fullscreen API excludes dialog elements. Expand the page behind the top layer.
    let ownsFullscreen = false;
    function collapse() {
        dialog.classList.remove("expanded");
        if (ownsFullscreen && document.fullscreenElement) document.exitFullscreen();
        ownsFullscreen = false;
    }
    document.addEventListener("fullscreenchange", () => {
        if (ownsFullscreen && !document.fullscreenElement) collapse();
    });
    expand.onclick = async () => {
        if (dialog.classList.contains("expanded")) return collapse();
        dialog.classList.add("expanded");
        if (!document.fullscreenEnabled || document.fullscreenElement) return;
        try {
            await document.documentElement.requestFullscreen();
            ownsFullscreen = true;
            if (!dialog.open || !dialog.classList.contains("expanded")) collapse();
        } catch {
            // Keep the viewport-sized fallback where native fullscreen is blocked.
        }
    };
    dialog.querySelector("#close-detail").onclick = () => dialog.close();
    dialog.onclose = collapse;

    for (const card of document.querySelectorAll(".credential, .project-card")) {
        const button = card.querySelector(".inspect");
        const project = card.querySelector("template:not([data-public-preview])");
        // Read before SplitText temporarily rewrites the word boundaries.
        const title = card.querySelector("h3").textContent;
        const details = Array.from(card.querySelectorAll(".card-meta,.issuer,.issued,p"), el => el.textContent);
        // Only explicitly included, sanitized raster previews belong in this template.
        const preview = card.querySelector("template[data-public-preview]")?.content.querySelector("img");
        if (preview) {
            button.textContent = "View certificate ↗";
            button.setAttribute("aria-label", "View certificate for " + title);
        }
        button.hidden = false;
        button.onclick = () => {
            dialog.querySelector("#detail-type").textContent = project ? "Project overview" :
                preview ? "Certificate preview" : "Program summary";
            dialog.querySelector("#detail-title").textContent = title;
            content.replaceChildren(...details.map(text => {
                const line = document.createElement("div");
                line.textContent = text;
                return line;
            }));
            if (preview) content.prepend(preview.cloneNode(true));
            if (project) content.replaceChildren(project.content.cloneNode(true));
            resize(1);
            dialog.showModal();
            body.scrollTop = 0;
            body.scrollLeft = 0;
        };
    }
    if (desktopPointer && !reduceMotion) {
        for (const card of document.querySelectorAll("[data-tilt]")) setupTilt(card, gsap);
    }
    if (!reduceMotion) {
        ScrollTrigger.create({
            trigger: gallery, start: "top 85%", once: true,
            onEnter() {
                for (const total of gallery.querySelectorAll("[data-count]")) {
                    gsap.fromTo(total, { textContent: 0 }, {
                        textContent: cards.filter(card => card.dataset.item === total.dataset.count).length,
                        snap: { textContent: 1 }, duration: 1
                    });
                }
                gsap.from(cards, { y: 24, duration: .6, stagger: .08 });
            }
        });
    }
}

function setupTilt(card, gsap) {
    const turn = gsap.quickTo(card, "rotationY", { duration: .35 });
    const tilt = gsap.quickTo(card, "rotationX", { duration: .35 });
    gsap.set(card, { transformPerspective: 950 });
    card.onpointermove = event => {
        const box = card.getBoundingClientRect();
        const x = (event.clientX - box.left) / box.width;
        const y = (event.clientY - box.top) / box.height;
        turn((x - .5) * 10);
        tilt((.5 - y) * 10);
        card.style.setProperty("--shine", x * 100 + "%");
    };
    card.onpointercancel = card.onpointerleave = () => { turn(0); tilt(0); };
}
