import "./assistant.css";

const chat = document.querySelector("#pd-chat");
const input = chat.querySelector("input");
const pane = chat.querySelector(".pd-history");
const log = chat.querySelector('[role="log"]');
const typing = chat.querySelector("#pd-typing");
const quick = chat.querySelectorAll(".pd-quick button");
const bengali = /[\u0980-\u09ff]/;
const greeting = "Ask me about Prakash’s studies, skills, projects or contact details.\nবাংলাতেও প্রশ্ন করতে পারেন।";
const read = el => el.textContent.trim().replace(/\s+/g, " ");
const skills = [...document.querySelectorAll(".skill-card h3")].map(read).join(", ");
const contact = [...document.querySelectorAll(".contact-buttons a")]
    .map(a => a.href.replace(/^mailto:/, "")).join("\n");
const projects = [...document.querySelectorAll(".project-card")].map(card => ({
    title: read(card.querySelector("h3")),
    summary: read(card.querySelector("p")),
    tools: [...card.querySelectorAll(".project-tags span")].map(read).join(", ")
}));

function reply(question) {
    const q = question.normalize().toLowerCase();
    const bn = bengali.test(q);
    const answers = [];
    if (/contact|e-?mail|github|reach|hire|connect|যোগাযোগ|মেইল|মেল|গিটহাব/.test(q)) answers.push(contact);
    if (/educat|college|university|degree|stud|bca|qualification|course|শিক্ষা|পড়|পড়|কলেজ|বিশ্ববিদ্যাল|ডিগ্রি|বিসিএ/.test(q)) {
        answers.push(bn ? "প্রকাশ বিদ্যাসাগর বিশ্ববিদ্যালয়ের অধীন মেদিনীপুর সিটি কলেজে বিসিএ পড়ছেন।"
            : "Prakash is studying for a Bachelor of Computer Applications (BCA) at Midnapore City College, Vidyasagar University.");
    }
    const tracker = /inflation|tracker|cpi|মূল্যস্ফীতি|ট্র্যাকার/.test(q);
    const bridge = /skill\s*bridge|স্কিল\s*ব্রিজ/.test(q);
    if (tracker || bridge || /project|built|প্রকল্প|প্রজেক্ট|কাজ/.test(q)) {
        for (const project of projects) {
            const first = project.title === "Hidden Inflation Tracker";
            if (tracker !== bridge && tracker !== first) continue;
            const summary = first
                ? "গৃহস্থালির পণ্যের দাম ও CPI তুলনা করে ব্যক্তিগত মূল্যস্ফীতি বিশ্লেষণ ও ভবিষ্যৎ দাম অনুমান করে।"
                : "দক্ষতা অনুযায়ী ক্যারিয়ার, ইন্টার্নশিপ ও চাকরির সুযোগ খুঁজতে সাহায্য করে।";
            answers.push([project.title, bn ? summary : project.summary, project.tools].join("\n"));
        }
    }
    if (/\bskills?\b|technolog|programming|python|machine learning|deep learning|দক্ষতা|প্রযুক্তি|পাইথন|স্কিল(?!\s*ব্রিজ)/.test(q)) {
        answers.push((bn ? "প্রকাশের দক্ষতার ক্ষেত্রগুলো হলো " : "Prakash’s skills include ") + skills + ".");
    }
    if (/experience|deloitte|forage|অভিজ্ঞতা/.test(q)) {
        answers.push(bn ? "জুন ২০২৬ — Forage-এ Deloitte Data Analytics ভার্চুয়াল জব সিমুলেশন।"
            : "June 2026 — Deloitte Data Analytics Job Simulation, a virtual simulation on Forage.");
    }
    if (answers.length) return answers.join("\n\n");
    if (/^(hi|hey|hello|হাই|নমস্কার|হ্যালো)($|[ !,.?])/.test(q)) return greeting;
    return bn ? "এই তথ্যটি খুঁজে পাইনি। প্রকাশের পড়াশোনা, দক্ষতা, প্রকল্প বা যোগাযোগ নিয়ে প্রশ্ন করুন।"
        : "I couldn’t find that information. Try asking about Prakash’s education, skills, projects or contact details.";
}

let timer;
function message(value, mine = false) {
    const p = document.createElement("p");
    p.textContent = value;
    if (mine) p.className = "pd-mine";
    if (bengali.test(value)) p.lang = "bn";
    log.append(p);
    pane.scrollTop = pane.scrollHeight;
}
function setBusy(busy) {
    typing.hidden = !busy;
    quick.forEach(button => button.disabled = busy);
    chat.querySelector("form button").disabled = busy;
}
function reset() {
    clearTimeout(timer);
    setBusy(false);
    input.value = "";
    log.replaceChildren();
    message(greeting);
    if (chat.open) input.focus();
}
function ask(value) {
    const question = value.trim();
    if (!question || !typing.hidden) return;
    input.focus();
    message(question, true);
    setBusy(true);
    pane.scrollTop = pane.scrollHeight;
    timer = setTimeout(() => {
        setBusy(false);
        message(reply(question));
    }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 550);
}

document.querySelector("#pd-launch").onclick = () => {
    chat.showModal();
    pane.scrollTop = pane.scrollHeight;
};
chat.querySelector("#pd-close").onclick = () => chat.close();
chat.querySelector("#pd-clear").onclick = reset;
quick.forEach(button => button.onclick = () => ask(read(button)));
chat.querySelector("form").onsubmit = event => {
    event.preventDefault();
    if (typing.hidden) {
        ask(input.value);
        input.value = "";
    }
};
reset();
