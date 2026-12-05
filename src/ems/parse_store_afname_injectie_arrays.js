// Node-RED function node "Parse/store afname & injectie arrays" (id fabc7724c7eabdc0)
// ============================================================
// ENERGY-CHARTS PRICE PARSER - DST SAFE
// ============================================================
//
// Supports:
// - Normal days: 96 quarter-hours
// - Spring DST: 92 quarter-hours
// - Autumn DST: 100 quarter-hours
//
// Supports both hourly and 15-minute API prices.
//
// Preserves all existing EMS price variables.
// Tariffs are expressed in cEUR/kWh.
// Spot prices are expressed in EUR/MWh.
//
// IMPORTANT:
// The Node-RED host must use the Europe/Brussels timezone.
// ============================================================

const dayKey = msg.dayKey || msg.topic;

const offsets = {
    yesterday: -1,
    today: 0,
    tomorrow: 1
};

if (!Object.prototype.hasOwnProperty.call(offsets, dayKey)) {
    node.warn("Unexpected electricity-price dayKey: " + dayKey);
    return null;
}


// ------------------------------------------------------------
// Local calendar date
// ------------------------------------------------------------

function localDate(offset) {

    const d = new Date();

    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + offset);

    return d.getFullYear() + "-" +
        String(d.getMonth() + 1).padStart(2, "0") + "-" +
        String(d.getDate()).padStart(2, "0");
}

const expectedDate = localDate(offsets[dayKey]);

const priceDate = String(
    msg.price_date || expectedDate
);


// ------------------------------------------------------------
// Reject responses belonging to another calendar day
// ------------------------------------------------------------

if (priceDate !== expectedDate) {

    node.warn(
        "Ignoring stale " + dayKey +
        " price response dated " + priceDate
    );

    return null;
}


// ------------------------------------------------------------
// Preserve valid tomorrow prices on temporary API failures
// ------------------------------------------------------------

function clearStaleTomorrow() {

    if (dayKey !== "tomorrow") return;

    const stored = flow.get("day_ahead_price_date");

    const existing = flow.get("day_ahead_price_array");

    if (
        stored === expectedDate &&
        Array.isArray(existing) &&
        existing.length > 0
    ) {
        // Keep correctly dated prices if refresh fails.
        return;
    }

    flow.set("day_ahead_price_array", []);
    flow.set("day_ahead_price_array_dynamic", []);
    flow.set("day_ahead_price_array_injectie", []);

    flow.set("day_ahead_price_date", null);
    flow.set("day_ahead_price_available", false);

    flow.set("day_ahead_price_slots", []);
    flow.set("day_ahead_price_slots_date", null);
}


// ------------------------------------------------------------
// Error handler
// ------------------------------------------------------------

function reject(reason) {
    const nowMs = Date.now();
    const key = "energy_charts_last_failure_" + dayKey;
    const last = flow.get(key) || {};

    // Preserve a current diagnostic record even when we suppress
    // repetitive sidebar warnings. Nothing is added to price arrays.
    const record = {
        atMs: nowMs,
        atISO: new Date(nowMs).toISOString(),
        priceDate: priceDate,
        reason: String(reason),
        httpStatus: msg.statusCode ?? null
    };
    flow.set(key, record);

    // Same error every few seconds is not useful. Show the FIRST
    // occurrence, a DIFFERENT cause or a repeat after 30 minutes.
    const LOG_INTERVAL_MS = 30 * 60 * 1000;
    if (
        last.reason !== record.reason ||
        last.priceDate !== priceDate ||
        !Number.isFinite(Number(last.lastWarnMs)) ||
        nowMs - Number(last.lastWarnMs) >= LOG_INTERVAL_MS
    ) {
        node.warn(
            "Energy-Charts " + dayKey + " (" + priceDate +"): " + reason
        );
        record.lastWarnMs = nowMs;
    } else {
        record.lastWarnMs = Number(last.lastWarnMs);
    }
    flow.set(key, record);

    node.status({fill:"yellow",shape:"ring",
        text: dayKey + ": " + String(reason).slice(0,75)});

    // Keep any still-valid cached day prices. Never invent prices.
    clearStaleTomorrow();
    return null;
}


// ============================================================
// 1. PARSE API RESPONSE
// ============================================================

// A failed HTTP/TLS connection can deliver text such as
// "RequestError...", HTML, or an empty response. Do not parse it
// as electricity prices. Keep the actual transport reason visible.
const httpStatus = Number(msg.statusCode);
if (httpStatus === 404 && dayKey === "tomorrow") {
    // 404 = day-ahead prices not published yet. Not a JSON or EMS failure.
    // Retry no earlier than 45 minutes later, via existing price refreshes.
    const nextRetryMs = Date.now() + 45 * 60 * 1000;
    flow.set("energy_charts_tomorrow_404_info", {
        date: priceDate,
        atMs: Date.now(),
        nextRetryMs,
        httpStatus: 404
    });
    // Never use nonexistent or yesterday's tomorrow prices.
    clearStaleTomorrow();
    node.status({
        fill: "yellow", shape: "ring",
        text: "Tomorrow prices not published yet — retry after " +
              new Date(nextRetryMs).toLocaleTimeString("nl-BE", {
                  hour: "2-digit", minute: "2-digit"
              })
    });
    return null;
}
if (Number.isFinite(httpStatus) && httpStatus >= 400) {
    if (httpStatus === 429) {
        // Honour Energy-Charts Retry-After when present; otherwise back off.
        const h = msg.headers || {};
        const raw = h["retry-after"] ?? h["Retry-After"];
        const seconds = Number(raw);
        const deadline = Number.isFinite(seconds) && seconds >= 0
            ? Date.now() + Math.max(60, seconds) * 1000
            : typeof raw === "string" && Number.isFinite(Date.parse(raw))
                ? Date.parse(raw)
                : Date.now() + 3 * 60 * 1000;
        flow.set("energy_charts_cooldown_until_ms",
            Math.max(Number(flow.get("energy_charts_cooldown_until_ms")) || 0,
                     deadline));
    }
    return reject("HTTP " + httpStatus +
        (httpStatus === 429 ? " (rate limit)" : ""));
}
if (msg.error) {
    return reject("request failed: " +
        String(msg.error.message || msg.error).slice(0,120));
}

let data = msg.payload;

if (typeof data === "string") {
    const body = data.trim();
    if (!body || (body[0] !== "{" && body[0] !== "[")) {
        const snippet = body.replace(/\s+/g," ").slice(0,100);
        return reject("non-JSON HTTP response" +
            (snippet ? ": " + snippet : " (empty body)"));
    }
    try {
        data = JSON.parse(body);
    } catch (err) {
        return reject("malformed JSON: " + String(err.message).slice(0,100));
    }
}

if (!data || typeof data !== "object") {
    return reject("invalid API response");
}


// ------------------------------------------------------------
// Extract spot prices
// ------------------------------------------------------------

let raw = [];

if (Array.isArray(data.price)) {
    raw = data.price;
}
else if (Array.isArray(data.data)) {
    raw = data.data;
}
else if (Array.isArray(data.values)) {
    raw = data.values;
}
else if (Array.isArray(data)) {
    raw = data;
}


// ------------------------------------------------------------
// Convert price values safely
// ------------------------------------------------------------

function spotNumber(v) {

    if (Array.isArray(v)) {
        v = v.length > 1 ? v[1] : v[0];
    }
    else if (v && typeof v === "object") {
        v = v.price ?? v.value ?? v.y;
    }

    // Missing prices must NOT become zero.
    if (
        v === null ||
        v === undefined ||
        v === ""
    ) {
        return NaN;
    }

    return Number(v);
}

const prices = raw.map(spotNumber);

const badIndex = prices.findIndex(
    v => !Number.isFinite(v)
);

if (prices.length === 0 || badIndex >= 0) {

    return reject(
        "missing/invalid spot price at index " +
        badIndex
    );
}


// ============================================================
// 2. VALIDATE TIMESTAMPS
// ============================================================

const timestamps = data.unix_seconds;

if (
    !Array.isArray(timestamps) ||
    timestamps.length !== prices.length
) {
    return reject(
        "price/timestamp counts do not match"
    );
}


// ------------------------------------------------------------
// Calculate actual length of local calendar day
// ------------------------------------------------------------

const midnight = new Date(
    priceDate + "T00:00:00"
);

const nextMidnight = new Date(midnight);

nextMidnight.setDate(
    nextMidnight.getDate() + 1
);

const startMs = midnight.getTime();
const endMs = nextMidnight.getTime();

const QUARTER_MS = 15 * 60 * 1000;

const expectedSlots =
    (endMs - startMs) / QUARTER_MS;

if (![92, 96, 100].includes(expectedSlots)) {

    return reject(
        "unexpected local-day length: " +
        expectedSlots
    );
}


// ============================================================
// 3. CREATE TIMESTAMPED QUARTER-HOUR PRICES
// ============================================================
//
// Prices are always stored chronologically using
// real UTC timestamps.
//
// Hourly prices are expanded into four quarters.
//
// This works correctly when clocks move forward
// or backward.
// ============================================================

const rawSlots = [];

let expectedNextMs = startMs;

for (let i = 0; i < prices.length; i++) {

    const fromMs =
        Number(timestamps[i]) * 1000;

    const untilMs =
        i + 1 < timestamps.length
            ? Number(timestamps[i + 1]) * 1000
            : endMs;

    const count =
        (untilMs - fromMs) / QUARTER_MS;


    // Reject missing or overlapping intervals.
    if (
        !Number.isFinite(fromMs) ||
        !Number.isFinite(untilMs) ||
        fromMs !== expectedNextMs ||
        !Number.isInteger(count) ||
        count < 1 ||
        count > 4 ||
        untilMs > endMs
    ) {

        return reject(
            "timestamp gap/overlap at source index " +
            i
        );
    }


    // Expand source interval into 15-minute slots.
    for (let q = 0; q < count; q++) {

        rawSlots.push({

            start_ms:
                fromMs + q * QUARTER_MS,

            spot_eur_mwh:
                prices[i]

        });
    }

    expectedNextMs = untilMs;
}


// ------------------------------------------------------------
// Verify complete calendar day
// ------------------------------------------------------------

if (
    expectedNextMs !== endMs ||
    rawSlots.length !== expectedSlots
) {

    return reject(
        "incomplete day: " +
        rawSlots.length +
        "/" +
        expectedSlots
    );
}


// ============================================================
// 4. ELECTRICITY CONTRACT PARAMETERS
// ============================================================
//
// These values are unchanged from your existing flow.
// ============================================================

const VAT = 0.06;

const distributietarief = 0.0504399;

const capaciteitstarief = 0;

const heffingen =
    0.0019261 +
    0.0474780 +
    0.0039296187;

const A_afname = 0.0131630 * 100;
const B_afname = 0.0010190 * 100;

const A_injectie = 0.0130500 * 100;
const B_injectie = 0.0010000 * 100;

const round2 = v =>
    Math.round(
        (v + Number.EPSILON) * 100
    ) / 100;


// ============================================================
// 5. CALCULATE ELECTRICITY TARIFFS
// ============================================================
//
// Calculate tariffs for ALL validated quarters.
//
// Unlike the previous code, there is no fixed
// 96-quarter loop.
//
// This supports 92, 96 and 100 quarters.
// ============================================================

const slots = rawSlots.map(s => {

    const spot = s.spot_eur_mwh;


    // Dynamic purchase tariff
    const dynamic =
        A_afname +
        spot * B_afname;


    // Full purchase tariff including costs and VAT
    const full =
        (
            dynamic +
            (
                distributietarief +
                capaciteitstarief +
                heffingen
            ) * 100
        ) * (1 + VAT);


    // Injection tariff
    const injection =
        spot * B_injectie -
        A_injectie;


    return {

        start_ms:
            s.start_ms,

        spot_eur_mwh:
            spot,

        afname_c_kwh:
            round2(full),

        afname_dynamic_c_kwh:
            round2(dynamic),

        injectie_c_kwh:
            round2(injection)

    };

});


// ============================================================
// 6. BUILD PRICE ARRAYS
// ============================================================
//
// Each array has exactly the same number of entries
// as the validated timestamped price slots.
// ============================================================

const afname = slots.map(
    s => s.afname_c_kwh
);

const dynamic = slots.map(
    s => s.afname_dynamic_c_kwh
);

const injectie = slots.map(
    s => s.injectie_c_kwh
);


// ------------------------------------------------------------
// Reject invalid all-zero data
// ------------------------------------------------------------

if (
    afname.every(v => v === 0) &&
    injectie.every(v => v === 0)
) {

    return reject(
        "all-zero electricity tariffs"
    );
}


// ============================================================
// 7. STORE COMPLETE PRICE DATA
// ============================================================
//
// Data is stored only after successful validation.
//
// Existing variable names remain unchanged.
// ============================================================

const prefixes = {

    yesterday:
        "day_previous_price",

    today:
        "day_price",

    tomorrow:
        "day_ahead_price"

};

const prefix = prefixes[dayKey];

const slotsKey = prefix + "_slots";


// ------------------------------------------------------------
// Store existing price arrays
// ------------------------------------------------------------

flow.set(
    prefix + "_array",
    afname
);

flow.set(
    prefix + "_array_dynamic",
    dynamic
);

flow.set(
    prefix + "_array_injectie",
    injectie
);


// ------------------------------------------------------------
// Store timestamped price records
// ------------------------------------------------------------

flow.set(
    slotsKey,
    slots
);

flow.set(
    slotsKey + "_date",
    priceDate
);


// ============================================================
// 8. TODAY-SPECIFIC VARIABLES
// ============================================================

if (dayKey === "today") {

    flow.set(
        "day_price_date",
        priceDate
    );

    flow.set(
        "day_price_last_success_ts",
        Date.now()
    );


    // Current quarter based on real elapsed time.
    const index = Math.min(
        slots.length - 1,
        Math.max(
            0,
            Math.floor(
                (Date.now() - startMs) /
                QUARTER_MS
            )
        )
    );

    const spot =
        slots[index].spot_eur_mwh;

    const dynamicRaw =
        A_afname +
        spot * B_afname;

    const fullExVat =
        dynamicRaw +
        (
            distributietarief +
            capaciteitstarief +
            heffingen
        ) * 100;


    // Existing diagnostic variables
    flow.set(
        "debug_current_quarter",
        index
    );

    flow.set(
        "debug_current_espot",
        spot
    );

    flow.set(
        "debug_afname_pure_engie_c",
        round2(dynamicRaw)
    );

    flow.set(
        "debug_afname_with_costs_excl_vat_c",
        round2(fullExVat)
    );

    flow.set(
        "debug_afname_with_costs_incl_vat_c",
        round2(fullExVat * (1 + VAT))
    );

    flow.set(
        "debug_injectie_engie_c",
        slots[index].injectie_c_kwh
    );
}


// ============================================================
// 9. TOMORROW-SPECIFIC VARIABLES
// ============================================================

if (dayKey === "tomorrow") {
    // Clear only the normal 'not published yet' marker after a VALID response.
    flow.set("energy_charts_tomorrow_404_info", null);

    flow.set(
        "day_ahead_price_date",
        priceDate
    );

    flow.set(
        "day_ahead_price_available",
        true
    );
}


// ============================================================
// 10. GENERAL DIAGNOSTICS
// ============================================================

flow.set(
    "price_last_success_ts",
    Date.now()
);

// Latest successful response clears the active error indication.
flow.set("energy_charts_last_failure_" + dayKey, null);

node.status({

    fill: "green",

    shape: "dot",

    text:
        dayKey +
        ": " +
        slots.length +
        " priced slots"

});


// ============================================================
// 11. OUTPUT
// ============================================================

msg.payload = {

    dayKey,

    points:
        slots.length,

    afname,

    afnameDynamic:
        dynamic,

    injectie,

    tomorrowAvailable:
        flow.get(
            "day_ahead_price_available"
        ) === true

};

return msg;
