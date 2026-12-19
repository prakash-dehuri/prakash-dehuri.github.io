import { selectMode } from "./quality.js";
import { gsap } from "gsap";
import { decode } from "./text-motion.js";
import { profiles, requestedProfile } from "./profiles.mjs";

const el = id => document.getElementById(id);
const panel = el("voice"), phase = el("phase"), mic = el("mic"), lang = el("language");
const synth = window.speechSynthesis;
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const configured = import.meta.env.VITE_PRAKASH_ENDPOINT;
const endpoint = /^https:\/\/[a-z0-9.-]+\/(?:api\/)?chat$/i.test(configured) ? configured : null;
const history = [];
const log = el("transcript");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const auto = text => /[\u0980-\u09ff]/.test(text) ? "bn-IN" : /[\u0900-\u097f]/.test(text) ? "hi-IN" : "en-IN";
const language = text => lang.value || auto(text);

let session, pending, utterance, lastTopic, resumeTimer;
const conversation = el("conversation");
const speaker = el("speaker");
const orb=el("orb"), live=el("live");
const liveUrl=import.meta.env.VITE_LIVE_ENDPOINT ||
    (["localhost","127.0.0.1","[::1]"].includes(location.hostname)?"/live":null);
let call,lastReply="",resetPose;
function pose(action){
    if(!["wave","sit","stand","smile","portrait","full body"].includes(action)) return;
    if(action==="portrait" || action==="full body"){
        orb.dataset.view=action;
        el("poses").lastElementChild.textContent=action==="portrait"?"Full body":"Portrait";
    } else if(action==="sit" || action==="stand") orb.dataset.pose=action;
    else {
        orb.dataset.action=action;
        orb.dataset.at=performance.now();
        clearTimeout(resetPose);
        resetPose=setTimeout(()=>{
            delete orb.dataset.action;
            if(panel.open) orb.dispatchEvent(new Event("pose"));
        },action==="wave"?2000:3000);
    }
    orb.dispatchEvent(new Event("pose"));
}
el("poses").onclick=e=>{if(e.target.matches("button")) pose(e.target.textContent.toLowerCase());};
function disconnect(){
    if(!call) return;
    call.stop?.();
    call=null;
    orb.level=null;
    live.setAttribute("aria-pressed","false");
    live.textContent="Gemini Live";
    el("connection").textContent="Local";
    el("heard").value="";
    state();
}
live.onclick=async()=>{
    if(call) return disconnect();
    if(!liveUrl || (liveUrl!=="/live" && !/^https:\/\/[a-z0-9.-]+\/live$/i.test(liveUrl))) return line("Gemini Live is not configured. Use Start mic or type instead.");
    if(document.hidden || !panel.open || pending) return;
    if(el("silent").checked) return line("Unmute to start Gemini Live.");
    endConversation();
    shutdown();
    silence();
    const current=call={};
    live.setAttribute("aria-pressed","true");
    live.textContent="Stop Live";
    el("connection").textContent="Gemini · Connecting";
    const error=()=>{
        disconnect();
        failed("Gemini Live unavailable. Check microphone access and connection, then retry.");
    };
    try {
        const {startLive}=await import("./live.js");
        if(call!==current) return;
        current.stop=startLive(liveUrl,{
            error,analyse:fn=>orb.level=fn,
            state:value=>{
                phase.value=value;
                el("connection").textContent=value==="Reconnecting"?"Reconnecting":"Gemini · Mic on";
            },
            caption:text=>el("heard").value=text,
            turn(q,a){
                if(q) line(q,true);
                if(a) line(a,false,"Gemini Live");
                if(/^(open|show|go to) (projects|skills|agents|resume|about|contact|analytics dashboard|neural skill network)[.!?]?$/i.test(q.trim())) command(q);
                if(/^(wave|sit|stand|smile)[.!?]?$/i.test(q.trim())) pose(q.trim().toLowerCase().replace(/[.!?]$/,""));
            }
        });
    } catch {error();}
};
el("read").onclick=()=>{
    disconnect();
    endConversation();
    shutdown();
    if(lastReply) speak(lastReply);
};
addEventListener("pagehide",()=>{disconnect();endConversation();shutdown();silence();});
function voices() {
    const selected = speaker.value;
    speaker.replaceChildren(new Option("Match language",""));
    for (const v of synth?.getVoices() || []) {
        if (/^(en|hi|bn)(-|_)/i.test(v.lang)) speaker.add(new Option(v.name+" · "+v.lang,v.voiceURI));
    }
    speaker.value = selected;
    if (speaker.selectedIndex < 0) speaker.selectedIndex = 0;
}
voices();
synth?.addEventListener?.("voiceschanged",voices);
function state() {
    if(call) return;
    panel.toggleAttribute("data-active", Boolean(session || utterance || pending));
    phase.value = utterance ? "Speaking" : pending ? "Processing" : session ? "Listening" : "Idle";
}
function line(text, question=false, source="") {
    if(!question) lastReply=text;
    const row = document.createElement("div");
    row.textContent = text;
    if (source) {
        const tag = document.createElement("span");
        tag.className = "source";
        tag.textContent = source;
        row.prepend(tag);
    }
    if (question) row.className = "question";
    log.append(row);
    if (log.childElementCount > 40) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
}
function endConversation() {
    clearTimeout(resumeTimer);
    conversation.checked = false;
}
function resume() {
    clearTimeout(resumeTimer);
    if (!conversation.checked) return;
    resumeTimer = setTimeout(()=>{
        if (conversation.checked && panel.open && !document.hidden && !session && !pending &&
            !utterance && !synth?.speaking && !el("external-confirm").open) listen();
    },450);
}
function silence() {
    clearTimeout(resumeTimer);
    const active = utterance;
    utterance = null;
    if (active || synth?.pending || synth?.speaking) synth?.cancel();
    state();
}
function speak(text, locale=language(text)) {
    silence();
    if (!synth || el("silent").checked || session) return resume();
    const available = synth.getVoices();
    const choice = available.find(v=>v.voiceURI===speaker.value) ||
        available.find(v=>v.lang===locale) || available.find(v=>v.lang.slice(0,2)===locale.slice(0,2));
    const msg = new SpeechSynthesisUtterance(text);
    msg.lang = locale;
    if (choice) msg.voice = choice;
    msg.rate = Number(el("rate").value);
    msg.volume = Number(el("volume").value);
    msg.onend = () => {
        if (utterance !== msg) return;
        utterance = null;
        state();
        resume();
    };
    msg.onerror = () => {
        if (utterance !== msg) return;
        utterance = null;
        endConversation();
        phase.value = "Error · speech unavailable";
    };
    utterance = msg;
    state();
    synth.speak(msg);
}
function shutdown() {
    clearTimeout(resumeTimer);
    const old = session;
    session = null;
    old?.recognition?.abort();
    old?.stream?.getTracks().forEach(track=>track.stop());
    old?.context?.close();
    gsap.ticker.remove(draw);
    mic.textContent = "Start mic";
    mic.setAttribute("aria-pressed","false");
    state();
    draw();
}
const pen = el("wave").getContext("2d");
const samples = new Uint8Array(256);
let lastDraw = 0;
function draw() {
    if (session && (reduced.matches || document.hidden || performance.now()-lastDraw < 32)) return;
    lastDraw = performance.now();
    samples.fill(128);
    session?.analyser?.getByteTimeDomainData(samples);
    pen.clearRect(0,0,320,32);
    pen.beginPath();
    for (let i=0;i<samples.length;i+=2) pen.lineTo(i*1.25,16+(samples[i]-128)*.65);
    pen.strokeStyle="#ff3158";
    pen.stroke();
}
function failed(message) {
    endConversation();
    shutdown();
    phase.value = "Error";
    line(message);
}
async function listen() {
    disconnect();
    if (session) { endConversation(); return shutdown(); }
    if (!panel.open || document.hidden || pending) return;
    silence();
    el("heard").value = "";
    const token = session = {};
    mic.textContent = "Stop mic";
    mic.setAttribute("aria-pressed","true");
    phase.value = "Requesting microphone";
    try {
        const stream = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true}});
        if (token !== session) return stream.getTracks().forEach(t=>t.stop());
        token.stream = stream;
        if (window.AudioContext && !reduced.matches) {
            try {
                const audio = token.context = new AudioContext();
                const analyser = token.analyser = audio.createAnalyser();
                analyser.fftSize = samples.length;
                audio.createMediaStreamSource(stream).connect(analyser);
                gsap.ticker.add(draw);
            } catch { line("Waveform unavailable. Speech input is still enabled."); }
        }
        const rec = token.recognition = new Recognition();
        rec.lang = lang.value || ({bn:"bn-IN",hi:"hi-IN"})[navigator.language.slice(0,2)] || "en-IN";
        if (!navigator.onLine && "processLocally" in rec) rec.processLocally = true;
        rec.interimResults = true;
        rec.continuous = el("wake").checked;
        rec.onresult = event => {
            if (session !== token) return;
            const results = Array.from(event.results).slice(event.resultIndex);
            const said = results.map(r=>r[0].transcript).join(" ").trim();
            el("heard").value = said;
            if (!results.every(r=>r.isFinal)) return;
            const wake = /^(hey prakash|হে প্রকাশ|हे प्रकाश)[, ]*/i;
            if (el("wake").checked && !wake.test(said)) return;
            const query = said.replace(wake,"");
            if (!query) return;
            shutdown();
            ask(query);
        };
        rec.onerror = e => {
            if (session!==token) return;
            const issue = {"not-allowed":"Microphone permission denied.",network:"Speech service offline.",
                "no-speech":"No speech detected.","language-not-supported":"Language unavailable."}[e.error];
            failed((issue || "Speech unavailable.")+" Type a message or try again.");
        };
        rec.onend = () => { if (session===token) failed("No command heard. Tap Start mic to retry."); };
        rec.start();
        state();
    } catch {
        if (session===token) failed("Microphone unavailable. You can still type.");
    }
}

const destinations = [
    ["skills","neural skill network|analytics dashboard"],["resume","recruiter mode"],
    ["agents","ai playground"],
    ["connections","(?:my )?social media(?: accounts)?|digital connections|social accounts"],
    ["home","home|top|start|শীর্ষ|ऊपर"],["about","about me|about|personal information|profile|পরিচয়|परिचय"],
    ["academics","academics|education|শিক্ষা|शिक्षा"],["skills","skills|দক্ষতা|कौशल"],
    ["projects","projects?|প্রকল্প|परियोजना"],["agents","agents|এজেন্ট|एजेंट"],
    ["experience","certifications?|certificates?|experience|internships?|সার্টিফিকেট|प्रमाणपत्र"],
    ["resume","resume viewer|résumé|resume|cv|রেজুমে|रिज्यूमे"],["contact","contact|যোগাযোগ|संपर्क"]
];
function command(text) {
    const q = text.toLowerCase().trim()
        .replace(/^(?:(?:can|could|would) you |please |hey prakash[, ]+)+/,"")
        .replace(/(?:[, ]+please)?[.!?।]*$/,"")
        .replace(/^(?:take me to|bring up|let me see|i want to see|show me) (?:your |my |the )?/,"show ")
        .replace(/^(open|show|display) (?:your|my|the) /,"$1 ")
        .replace(/^(?:switch|set|change)(?: the)?(?: performance)? mode to /,"switch to ")
        .replace(/^(replay|skip) (?:the )?(?:ai |website )?(?:assembly|build)(?: animation)?$/,"$1 build")
        .replace(/ (?:section|page)$/,"").trim();
    if(/^(wave|sit|stand|smile|portrait|full body)$/.test(q)){pose(q);return true;}
    if(q==="open ai terminal" || q==="ai terminal") return command("replay build");
    const mode = /^(?:switch to |enable |use |set )?(lite|auto|ultra)(?: mode)?$/.exec(q);
    if (mode) {
        selectMode(mode[1]);
        line("Rendering · "+mode[1].toUpperCase());
        return true;
    }
    const scroll = /^scroll (up|down)(?: a (?:bit|page))?$/.exec(q);
    if (scroll) {
        panel.close();
        window.scrollBy({top:(scroll[1]==="up"?-1:1)*innerHeight*.75,behavior:reduced.matches?"instant":"smooth"});
        return true;
    }
    const profile = requestedProfile(q.replace(/^(show|visit|go to) /,"open "));
    if (profile) {
        endConversation();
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
    if (/^(stop|stop speaking|stop playback|থামো|रुको)$/.test(q)) { endConversation(); silence(); return true; }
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
    disconnect();
    const text = raw.trim().slice(0,600);
    if (!text) return;
    if (session) shutdown();
    silence();
    line(text,true);
    if (command(text)) {
        if (!el("external-confirm").open) resume();
        return;
    }
    if (pending) return line("Please wait for the current reply.");
    const locale = language(text);
    const column = {"en-IN":1,"bn-IN":2,"hi-IN":3}[locale];
    const personal = /(?:\b(?:prakash|dehuri)\b|\byour (?:skills|projects|college|education)\b|প্রকাশ|प्रकाश)/i.test(text);
    const topic = personal && facts.find(([pattern])=>pattern.test(text)) ||
        (/^(repeat|again|আবার|दोहराओ)$/i.test(text) && lastTopic);
    let reply, source = "Offline · Portfolio";
    // Never parse returned model text as a command or use it as HTML.
    if (endpoint && !topic && !/[<>]/.test(text)) {
        const request = pending = new AbortController();
        state();
        const timer = setTimeout(()=>request.abort(),18000);
        try {
            const result = await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},
                credentials:"omit",redirect:"error",signal:request.signal,
                body:JSON.stringify({text,locale,history})});
            if (result.ok) {
                const {reply:value,gesture} = await result.json();
                if (typeof value==="string" && value.trim() && value.length<=6000) {
                    reply = value;
                    source = "Gemini";
                    if(!request.cancelled && panel.open && ["wave","sit","stand","smile"].includes(gesture)) pose(gesture);
                }
            } else if (result.status===429) source = "Offline · Request limit reached";
        } catch { /* Handle timeouts and disconnected clients below. */ }
        finally {
            clearTimeout(timer);
            if (pending===request) pending = null;
            state();
        }
        if (!panel.open || request.cancelled) return;
        if (!reply) {
            if (!source.includes("limit")) source = "Offline · Gemini unavailable";
            endConversation();
        }
    }
    if (topic) {
        lastTopic = topic;
        reply = topic[column];
    }
    if (reply) {
        history.push([text,reply.slice(0,800)]);
        if (history.length>4) history.shift();
    } else if (personal) {
        reply = ["","I can’t verify that from Prakash’s portfolio.","প্রকাশের পোর্টফোলিওতে এই তথ্য যাচাই করতে পারছি না।","प्रकाश के पोर्टफोलियो से इसकी पुष्टि नहीं हो सकती।"][column];
    } else {
        reply = ["","General AI is unavailable. Try “show projects” or “open resume”.","সাধারণ এআই উপলব্ধ নেই। বলুন “প্রকল্প দেখাও”।","सामान्य एआई उपलब्ध नहीं है। “परियोजना दिखाओ” कहें।"][column];
    }
    line(reply,false,source);
    speak(reply,locale);
    if (!utterance && source.includes("· Gemini")) phase.value = "Error";
}

el("ask").onsubmit = event => {
    event.preventDefault();
    const input = event.target.querySelector("input");
    ask(input.value);
    input.value = "";
};
mic.onclick = listen;
el("stopVoice").onclick = () => {
    disconnect(); endConversation(); shutdown(); silence();
    if(pending){pending.cancelled=true;pending.abort();pending=null;state();}
};
conversation.onchange = () => {
    if (conversation.checked && !session && !pending && !utterance) listen();
    else if (!conversation.checked) shutdown();
};
el("silent").onchange = ()=>{disconnect();silence();};
el("dismiss").onclick = () => panel.close();
el("expand").onclick = event => event.target.setAttribute("aria-pressed",panel.classList.toggle("full"));
panel.onclose = () => {
    disconnect();
    endConversation();
    shutdown();
    if (pending) { pending.cancelled = true; pending.abort(); pending = null; }
    silence();
};
panel.addEventListener("keydown",event=>{
    if (event.key==="Escape") panel.close();
});
lang.onchange = el("wake").onchange = ()=>{disconnect();shutdown();};
document.addEventListener("visibilitychange",()=>{ if (document.hidden) {disconnect();endConversation(); shutdown(); silence();} });
const narration = new Set();
addEventListener("assembly-stage",({detail})=>{
    if (!el("narrate").checked || narration.has(detail) || !synth || el("silent").checked || conversation.checked || panel.open || session) return;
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
line(endpoint ? "General chat sends text and recent turns to the AI service." : "Offline mode · Ask about Prakash or type “open certificates”, “replay build” or “skip build”.");
if (!Recognition || !navigator.mediaDevices?.getUserMedia) {
    mic.disabled = conversation.disabled = el("wake").disabled = true;
    line("Speech recognition unavailable. Use text commands.");
}
if (!synth) {
    el("read").disabled = el("narrate").disabled = true;
    line("Speech output unavailable.");
}
export function openVoice() {
    panel.show();
    decode(el("voiceTitle"));
    orb.dispatchEvent(new Event("pose"));
    if (!reduced.matches) gsap.fromTo("#orb",{scale:.96,opacity:.4},{scale:1,opacity:1,duration:.4});
    draw();
    el("ask").querySelector("input").focus({preventScroll:true});
}
