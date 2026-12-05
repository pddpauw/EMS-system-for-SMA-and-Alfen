// Node-RED function node "Build SMART 45-day historical price URL" (id af33c8e01b40000e)
// ===============================================================
// SMART historic prices: ONE 45-day backfill request, rate limited
// Shares API request slots with live price builder; no new nodes.
// Does not change any live price array or battery control.
// ===============================================================
const SLOT_MS = 70 * 1000;
const archive = flow.get("smart_price_history_v32") || {};
const today = new Date();
const todayKey = today.getFullYear() + "-" +
    String(today.getMonth() + 1).padStart(2,"0") + "-" +
    String(today.getDate()).padStart(2,"0");
const completed = Array.isArray(archive.days)
    ? archive.days.filter(d => d && typeof d.date === "string" &&
        d.date < todayKey && Array.isArray(d.slots) && d.slots.length >= 92).length
    : 0;

// Do not repeat an expensive 45-day history download on every Deploy.
if (completed >= 40) {
    node.status({ fill:"green", shape:"dot",
        text:"Backfill skipped: " + completed + " days cached" });
    return null;
}

const d = new Date();
d.setHours(12,0,0,0);
const fmt = x => x.getFullYear() + "-" +
    String(x.getMonth()+1).padStart(2,"0") + "-" +
    String(x.getDate()).padStart(2,"0");
const start = new Date(d); start.setDate(start.getDate()-45);
const end = new Date(d); end.setDate(end.getDate()-1);
const request = {
    url: "https://api.energy-charts.info/price?bzn=BE" +
         "&start=" + fmt(start) + "&end=" + fmt(end),
    startDate: fmt(start),
    endDate: fmt(end),
    payload: null
};
function reserveSlot() {
    const freeAt = Number(flow.get("energy_charts_next_slot_ms")) || 0;
    const cooldown = Number(flow.get("energy_charts_cooldown_until_ms")) || 0;
    const at = Math.max(Date.now(), freeAt, cooldown);
    flow.set("energy_charts_next_slot_ms", at + SLOT_MS);
    return at;
}
function attempt() {
    const cooldown = Number(flow.get("energy_charts_cooldown_until_ms")) || 0;
    if (cooldown > Date.now()) {
        const at = reserveSlot();
        setTimeout(attempt, Math.max(0, at-Date.now()));
        return;
    }
    node.send(request);
}
const sendAt = reserveSlot();
setTimeout(attempt, Math.max(0,sendAt-Date.now()));
node.status({fill:"blue",shape:"ring",
    text:"SMART historical backfill queued / cache " + completed + "d"});
return null;

