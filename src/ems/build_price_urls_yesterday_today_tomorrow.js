// Node-RED function node "Build price URLs: yesterday/today/tomorrow" (id 9f4e77c90fea9a59)
// ================================================================
// Energy-Charts /price — cache-aware, rate-limited request builder
// Existing 3 outputs: yesterday / today / tomorrow (UNCHANGED)
// Works with existing "GET Energy-Charts price" HTTP node and parser.
// API /price is limited to 2 req/min per IP (burst 2), possibly less.
// Share one request slot with the SMART historical backfill function.
// ================================================================

const SLOT_MS = 70 * 1000; // conservative spacing; same in backfill
const QUARTER_MS = 15 * 60 * 1000;
const now = Date.now();

function localDate(offset) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + offset);
    return d.getFullYear() + "-" +
        String(d.getMonth() + 1).padStart(2, "0") + "-" +
        String(d.getDate()).padStart(2, "0");
}

function cachedAndComplete(prefix, date) {
    const rows = flow.get(prefix + "_slots");
    const storedDate = flow.get(prefix + "_slots_date");
    if (storedDate !== date || !Array.isArray(rows)) return false;

    // Calendar-day calculation, valid also on 92/100 quarter DST days.
    const start = new Date(date + "T00:00:00");
    if (!Number.isFinite(start.getTime())) return false;
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    const count = (end.getTime() - start.getTime()) / QUARTER_MS;
    if (![92, 96, 100].includes(count) || rows.length !== count) return false;

    return rows.every((row, index) =>
        row && row.start_ms === start.getTime() + index * QUARTER_MS &&
        Number.isFinite(Number(row.afname_c_kwh)) &&
        Number.isFinite(Number(row.injectie_c_kwh))
    );
}

function reserveSlot() {
    const freeAt = Number(flow.get("energy_charts_next_slot_ms")) || 0;
    const blockedUntil = Number(flow.get("energy_charts_cooldown_until_ms")) || 0;
    const at = Math.max(Date.now(), freeAt, blockedUntil);
    flow.set("energy_charts_next_slot_ms", at + SLOT_MS);
    return at;
}

function scheduleOutput(out, request) {
    function attempt() {
        const blockedUntil = Number(flow.get("energy_charts_cooldown_until_ms")) || 0;
        if (blockedUntil > Date.now()) {
            // An earlier request was rate-limited after this request was queued.
            const next = reserveSlot();
            setTimeout(attempt, Math.max(0, next - Date.now()));
            return;
        }
        const outputs = [null, null, null];
        outputs[out] = request;
        node.send(outputs);
    }
    const sendAt = reserveSlot();
    setTimeout(attempt, Math.max(0, sendAt - Date.now()));
}

const defs = [
    { key: "yesterday", offset: -1, prefix: "day_previous_price", out: 0 },
    { key: "today", offset: 0, prefix: "day_price", out: 1 },
    { key: "tomorrow", offset: 1, prefix: "day_ahead_price", out: 2 }
];

let scheduled = 0;
let cached = 0;
for (const item of defs) {
    const date = localDate(item.offset);
    // Tomorrow's day-ahead auction may not be published in the early afternoon.
    // A 404 for TOMORROW is normal; avoid hitting the API repeatedly before
    // the auction is available. Keep existing, correctly dated prices.
    if (item.key === "tomorrow") {
        if (new Date().getHours() < 14) continue;
        const notPublished = flow.get("energy_charts_tomorrow_404_info") || {};
        if (notPublished.date === date &&
            Date.now() < (Number(notPublished.nextRetryMs) || 0)) continue;
    }
    if (cachedAndComplete(item.prefix, date)) { cached++; continue; }
    scheduleOutput(item.out, {
        dayKey: item.key,
        price_date: date,
        url: "https://api.energy-charts.info/price?bzn=BE" +
            "&start=" + date + "&end=" + date,
        payload: null
    });
    scheduled++;
}
node.status({fill: "blue", shape: "ring",
    text: "Price fetch: " + scheduled + " queued / " + cached + " cached"});

// Async node.send() delivers requests over the unchanged 3 output wires.
return null;

