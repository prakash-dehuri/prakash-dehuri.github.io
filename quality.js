const root = document.documentElement;
const selector = document.getElementById("quality");
const modes = ["auto","lite","ultra"];
// Connection hints can be rounded. Prefer measured transfer time for large,
// uncached startup resources, excluding the server's initial response delay.
const slowTransfer = performance.getEntriesByType("resource").some(entry => {
    const transferMs = entry.responseEnd - entry.responseStart;
    return entry.transferSize > 40000 && transferMs > 250 &&
        entry.transferSize / transferMs < 250;
});
const constrained = navigator.connection?.saveData || navigator.deviceMemory <= 2 ||
    /^(slow-2g|2g|3g)$/.test(navigator.connection?.effectiveType) || slowTransfer;
let previous;
try { previous = localStorage.getItem("pd-quality"); } catch { /* Private storage unavailable. */ }

export function selectMode(mode) {
    if (!modes.includes(mode)) return;
    selector.value = root.dataset.mode = mode;
    root.dataset.quality = mode === "auto" ? (constrained ? "lite" : "balanced") : mode;
    try { localStorage.setItem("pd-quality",mode); } catch { /* Use this page's selection. */ }
    dispatchEvent(new Event("qualitychange"));
}
selectMode(modes.includes(previous) ? previous : "auto");
selector.hidden = false;
selector.addEventListener("change",()=>selectMode(selector.value));
