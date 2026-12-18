import { gsap } from "gsap";
import { decode } from "./text-motion.js";
import { profiles, requestedProfile } from "./profiles.mjs";

const el = id => document.getElementById(id);
const panel = el("voice"), phase = el("phase"), mic = el("mic"), lang = el("language");
const synth = window.speechSynthesis;
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const configured = import.meta.env.VITE_PRAKASH_ENDPOINT;
const endpoint = /^https:\/\/[a-z0-9.-]+\/chat$/i.test(configured) ? configured : null;
const history = [];
const log = el("transcript");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const auto = text => /[\u0980-\u09ff]/.test(text) ? "bn-IN" : /[\u0900-\u097f]/.test(text) ? "hi-IN" : "en-IN";
const language = text => lang.value || auto(text);
let session, pending, utterance, lastTopic;
function state() {
    phase.value = utterance ? "Speaking" : pending ? "Thinking" : session ? "Listening" : "Idle";
}
function line(text, question=false) {
    const row = document.createElement("div");
    row.textContent = text;
    if (question) row.className = "question";
    log.append(row);
    if (log.childElementCount > 40) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
}
function silence() {
    if (utterance || synth?.pending) synth.cancel();
    utterance = null;
    state();
}
function speak(text, locale=language(text)) {
    silence();
    if (!synth || el("silent").checked || session) return;
    const msg = new SpeechSynthesisUtterance(text);
    msg.lang = locale;
    msg.onend = msg.onerror = () => { if (utterance === msg) { utterance = null; state(); } };
    utterance = msg;
    state();
    synth.speak(msg);
}
function shutdown() {
    const old = session;
    session = null;
    old?.recognition?.abort();
    old?.stream?.getTracks().forEach(track=>track.stop());
    old?.context?.close();
    gsap.ticker.remove(draw);
    mic.textContent = "Start mic";
    state();
    draw();
}
const pen = el("wave").getContext("2d");
const samples = new Uint8Array(256);
function draw() {
    samples.fill(128);
    session?.analyser?.getByteTimeDomainData(samples);
    pen.clearRect(0,0,320,32);
    pen.beginPath();
    samples.forEach((value,i)=>pen.lineTo(i*1.25,16+(value-128)*.65));
    pen.strokeStyle="#ff3158";
    pen.stroke();
}
async function listen() {
    if (session) return shutdown();
    silence();
    const token = session = {};
    mic.textContent = "Stop mic";
    phase.value = "Requesting microphone";
    try {
        const stream = await navigator.mediaDevices.getUserMedia({audio:true});
        if (token !== session) return stream.getTracks().forEach(t=>t.stop());
        token.stream = stream;
        if (window.AudioContext) {
            const audio = token.context = new AudioContext();
            const analyser = token.analyser = audio.createAnalyser();
            analyser.fftSize = samples.length;
            audio.createMediaStreamSource(stream).connect(analyser);
            if (!reduced.matches) gsap.ticker.add(draw);
        }
        const rec = token.recognition = new Recognition();
        rec.lang = lang.value || (/^(bn|hi|en)/.test(navigator.language) ? navigator.language : "en-IN");
        if (!navigator.onLine && "processLocally" in rec) rec.processLocally = true;
        rec.continuous = el("wake").checked;
        rec.onresult = event => {
            if (session !== token) return;
            const said = event.results[event.resultIndex][0].transcript.trim();
            const wake = /^(hey prakash|হে প্রকাশ|हे प्रकाश)[, ]*/i;
            if (el("wake").checked && !wake.test(said)) return;
            const query = said.replace(wake,"");
            if (!query) return;
            shutdown();
            ask(query);
        };
        rec.onerror = e => {
            if (session !== token) return;
            shutdown();
            line("Voice unavailable ("+e.error+"). Type a command or try again.");
        };
        rec.onend = () => { if (session===token) shutdown(); };
        rec.start();
        state();
    } catch {
        if (session===token) { shutdown(); line("Microphone unavailable. You can still type."); }
    }
}

const destinations = [
    ["connections","(?:my )?social media(?: accounts)?|digital connections|social accounts"],
    ["home","home|top|শীর্ষ|ऊपर"],["about","about|personal information|profile|পরিচয়|परिचय"],
    ["academics","academics|education|শিক্ষা|शिक्षा"],["skills","skills|দক্ষতা|कौशल"],
    ["projects","projects?|প্রকল্প|परियोजना"],["agents","agents|এজেন্ট|एजेंट"],
    ["experience","certificates?|experience|internships?|সার্টিফিকেট|प्रमाणपत्र"],
    ["resume","résumé|resume|cv|রেজুমে|रिज्यूमे"],["contact","contact|যোগাযোগ|संपर्क"]
];
function command(text) {
    const q = text.toLowerCase().replace(/[.!?।]+$/,"").trim();
    const profile = requestedProfile(q);
    if (profile) {
        shutdown();
        silence();
        const url = profiles[profile];
        const dialog = el("external-confirm");
        const link = dialog.querySelector("a");
        link.href = url;
        link.textContent = "Open " + profile;
        dialog.querySelector("p").textContent = url;
        link.onclick = () => dialog.close();
        dialog.showModal();
        return true;
    }
    if (/^(stop|stop speaking|stop playback|থামো|रुको)$/.test(q)) { silence(); return true; }
    if (/^(replay( ai)? build|আবার তৈরি করো|फिर बनाओ)$/.test(q)) {
        if (reduced.matches) line("Reduced motion is enabled.");
        else {
            panel.addEventListener("close",()=>el("replay").click(),{once:true});
            panel.close();
        }
        return true;
    }
    if (/^(skip( ai)? build|skip animation|এড়িয়ে যাও|छोड़ो)$/.test(q)) { el("skipBuild").click(); return true; }
    for (const option of lang.options) {
        const aliases = [option.text.toLowerCase(),({"hi-IN":"hindi","bn-IN":"bengali"})[option.value]];
        if (aliases.includes(q.replace(/^(?:switch to|change language to|speak) /,""))) {
            lang.value = option.value;
            line(option.text);
            return true;
        }
    }
    const target = q.replace(/^(?:open|show(?: me)?|go to|scroll to|display|navigate to) (?:the )?/,"").replace(/ (দেখাও|খোলো|दिखाओ|खोलो)$/,"");
    for (const [id,names] of destinations) {
        if (!new RegExp("^("+names+")$","u").test(target)) continue;
        if (id==="resume") el("resume").querySelector("details").open = true;
        panel.close();
        location.hash = id;
        el(id).scrollIntoView({behavior:reduced.matches?"instant":"smooth"});
        return true;
    }
    return false;
}

const facts = [
    [/project|প্রকল্প|परियोजना/i, "SkillBridge AI and Hidden Inflation Tracker","SkillBridge AI এবং Hidden Inflation Tracker","SkillBridge AI और Hidden Inflation Tracker"],
    [/college|study|education|কলেজ|শিক্ষা|कॉलेज|शिक्षा/i,"BCA at Midnapore City College","মেদিনীপুর সিটি কলেজে বিসিএ","मिदनापुर सिटी कॉलेज में बीसीए"],
    [/skills?|দক্ষতা|कौशल/i,"Python, C, SQL, machine learning and data analytics","Python, C, SQL, মেশিন লার্নিং ও ডেটা অ্যানালিটিক্স","Python, C, SQL, मशीन लर्निंग और डेटा एनालिटिक्स"],
    [/who is prakash|প্রকাশ কে|प्रकाश कौन/i,"Prakash Dehuri studies computer applications at Midnapore City College.","প্রকাশ দেহুরি মেদিনীপুর সিটি কলেজে বিসিএ পড়েন।","प्रकाश देहुरी मिदनापुर सिटी कॉलेज में बीसीए पढ़ते हैं।"]
];
async function ask(raw) {
    const text = raw.trim().slice(0,600);
    if (!text) return;
    line(text,true);
    if (command(text)) return;
    if (pending) return line("Please wait for the current reply.");
    const locale = language(text);
    const column = {"en-IN":1,"bn-IN":2,"hi-IN":3}[locale];
    const topic = facts.find(([pattern])=>pattern.test(text)) || (/^(repeat|again|আবার|दोहराओ)$/i.test(text) && lastTopic);
    let reply;
    if (topic && (!endpoint || /prakash|dehuri|প্রকাশ|प्रकाश|your /i.test(text))) {
        lastTopic = topic;
        reply = topic[column];
    } else if (/prakash|dehuri|প্রকাশ|प्रकाश/i.test(text)) {
        reply = ["","I can't verify that from Prakash’s portfolio.","প্রকাশের পোর্টফোলিওতে এই তথ্য যাচাই করতে পারছি না।","प्रकाश के पोर्टफोलियो से इसकी पुष्टि नहीं हो सकती।"][column];
    } else if (endpoint) {
        const request = pending = new AbortController();
        state();
        const timer = setTimeout(()=>request.abort(),18000);
        try {
            const result = await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},
                credentials:"omit",redirect:"error",signal:request.signal,
                body:JSON.stringify({text,locale,history})});
            if (result.ok) reply = (await result.json()).reply;
        } catch { /* Local answers remain available when disconnected. */ }
        finally { clearTimeout(timer); pending = null; state(); }
        if (!panel.open) return;
        reply ||= topic?.[column];
    }
    if (typeof reply==="string" && reply.trim()) {
        history.push([text,reply.slice(0,800)]);
        if (history.length>4) history.shift();
    } else reply = ["","General AI is unavailable. Try “show projects” or “open resume”.","সাধারণ এআই উপলব্ধ নেই। বলুন “প্রকল্প দেখাও”।","सामान्य एआई उपलब्ध नहीं है। “परियोजना दिखाओ” कहें।"][column];
    line(reply);
    speak(reply,locale);
}

el("ask").onsubmit = event => {
    event.preventDefault();
    const input = event.target.querySelector("input");
    ask(input.value);
    input.value = "";
};
mic.onclick = listen;
el("stopVoice").onclick = silence;
el("silent").onchange = silence;
el("dismiss").onclick = () => panel.close();
el("expand").onclick = event => event.target.setAttribute("aria-pressed",panel.classList.toggle("full"));
panel.onclose = () => { shutdown(); pending?.abort(); silence(); };
panel.addEventListener("keydown",event=>{
    if (event.key==="Escape") panel.close();
});
lang.onchange = shutdown;
el("wake").onchange = shutdown;
document.addEventListener("visibilitychange",()=>{ if (document.hidden) shutdown(); });
const narration = new Set();
addEventListener("assembly-stage",({detail})=>{
    if (!el("narrate").checked || narration.has(detail) || !synth || el("silent").checked || session) return;
    if (/ ready$|^Navigation$|^Scanning portrait$/.test(detail)) return;
    narration.add(detail);
    const msg = new SpeechSynthesisUtterance(detail);
    msg.lang = "en-IN";
    msg.onstart = () => { utterance = msg; state(); };
    msg.onend = msg.onerror = () => { if (utterance === msg) { utterance = null; state(); } };
    synth.speak(msg);
});
addEventListener("assembly-stop",()=>{ narration.clear(); silence(); });
el("narrate").onchange = () => { narration.clear(); if (!el("narrate").checked) silence(); };
line(endpoint ? "General chat sends text and recent turns to the AI service." : "Local mode · Ask about Prakash or type “open certificates”, “replay build” or “skip build”.");
if (!Recognition || !navigator.mediaDevices?.getUserMedia) {
    mic.disabled = el("wake").disabled = true;
    line("Speech recognition unavailable. Use text commands.");
}
if (!synth) {
    el("silent").disabled = el("narrate").disabled = el("stopVoice").disabled = true;
    line("Speech output unavailable.");
}
export function openVoice() {
    panel.show();
    decode(el("voiceTitle"));
    if (!reduced.matches) gsap.fromTo("#orb",{scale:.45,rotation:-80},{scale:1,rotation:0,duration:.65});
    draw();
    panel.querySelector("input").focus({preventScroll:true});
}
