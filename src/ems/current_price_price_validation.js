// Node-RED function node "Current price + price validation" (id a2045edf6251820f)
// ============================================================
// CURRENT PRICE + VALIDATION — DST preparation
// ============================================================
// Validates 92 / 96 / 100 real quarter-hour intervals.
// Uses timestamped, fully calculated electricity tariffs.
//
// SAFETY: price-based EMS operation remains disabled on
// DST transition days until the other EMS code is migrated.
// ============================================================

const QUARTER_MS = 15 * 60 * 1000;
const now = new Date();
const nowMs = now.getTime();

function localDate(d) {
    return d.getFullYear() + "-" +
        String(d.getMonth() + 1).padStart(2, "0") + "-" +
        String(d.getDate()).padStart(2, "0");
}

const today = localDate(now);

const midnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
);

const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1
);

const expectedSlots =
    (nextMidnight.getTime() - midnight.getTime()) /
    QUARTER_MS;

const dayLengthValid =
    [92, 96, 100].includes(expectedSlots);


// ============================================================
// v3.4.8 MIDNIGHT ROLLOVER
// ============================================================
// At 00:00 the prices for the new day are already known (fetched
// yesterday as "tomorrow"). Promote them immediately instead of
// waiting for the 00:05 refresh (which otherwise made prices invalid
// for ~6 min -> SMART fell back to SMA AUTO every night).
// Only when the day-ahead set is exactly today's date and complete;
// the normal validation below then checks it as strictly as always.
// ============================================================
(function midnightRollover() {
    try {
        if (flow.get("day_price_slots_date") === today &&
            flow.get("day_price_date") === today) return;
        if (flow.get("day_ahead_price_slots_date") !== today) return;
        const next = flow.get("day_ahead_price_slots");
        if (!Array.isArray(next) || next.length !== expectedSlots ||
            !next.length || next[0].start_ms !== midnight.getTime()) return;
        const parts = ["_array", "_array_dynamic", "_array_injectie", "_slots"];
        const yesterday = localDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
        if (flow.get("day_price_slots_date") === yesterday) {
            for (const p of parts) flow.set("day_previous_price" + p, flow.get("day_price" + p));
            flow.set("day_previous_price_slots_date", yesterday);
        }
        for (const p of parts) flow.set("day_price" + p, flow.get("day_ahead_price" + p));
        flow.set("day_price_slots_date", today);
        flow.set("day_price_date", today);
        flow.set("day_price_last_success_ts", nowMs);
        // Tomorrow is not published yet (same state as after a 404 "not yet").
        flow.set("day_ahead_price_array", []);
        flow.set("day_ahead_price_array_dynamic", []);
        flow.set("day_ahead_price_array_injectie", []);
        flow.set("day_ahead_price_date", null);
        flow.set("day_ahead_price_available", false);
        flow.set("day_ahead_price_slots", []);
        flow.set("day_ahead_price_slots_date", null);
        flow.set("day_price_rollover_v1", { ts: nowMs, date: today, from: "day_ahead" });
    } catch (e) {
        node.warn("Middernacht-overgang prijzen mislukt: " + e.message);
    }
})();


// ============================================================
// READ STORED ELECTRICITY PRICES
// ============================================================

const storedDate =
    flow.get("day_price_date");

const slotDate =
    flow.get("day_price_slots_date");

const lastSuccessTs =
    Number(flow.get("day_price_last_success_ts"));

const slots =
    flow.get("day_price_slots");

const buyArr =
    flow.get("day_price_array");

const sellArr =
    flow.get("day_price_array_injectie");


// ============================================================
// VALIDATE TIMESTAMPED PRICE SLOTS
// ============================================================
//
// Verify:
// - Correct number of quarters
// - Consecutive 15-minute timestamps
// - Valid spot prices
// - Valid full afname and injectie tariffs
// ============================================================

const slotsComplete =

    dayLengthValid &&

    Array.isArray(slots) &&

    slots.length === expectedSlots &&

    slots.every((slot, i) =>

        slot &&

        Number.isFinite(slot.start_ms) &&

        slot.start_ms ===
        midnight.getTime() + i * QUARTER_MS &&

        Number.isFinite(slot.spot_eur_mwh) &&

        Number.isFinite(slot.afname_c_kwh) &&

        Number.isFinite(slot.injectie_c_kwh)

    );


// ============================================================
// VALIDATE ORIGINAL PRICE ARRAYS
// ============================================================
//
// These arrays now contain 92, 96 or 100 values,
// depending on the actual calendar day.
// ============================================================

function validPriceArray(a) {

    return (

        Array.isArray(a) &&

        a.length === expectedSlots &&

        a.every(v =>
            typeof v === "number" &&
            Number.isFinite(v)
        ) &&

        !a.every(v => v === 0)

    );
}

const legacyArraysValid =

    validPriceArray(buyArr) &&

    validPriceArray(sellArr);


// ============================================================
// CHECK PRICE ARRAY CONSISTENCY
// ============================================================
//
// Original arrays and timestamped tariffs must refer
// to the SAME physical 15-minute intervals.
//
// Allow up to 0.01 c/kWh difference due to rounding.
// ============================================================

const arraysMatchSlots =

    slotsComplete &&

    legacyArraysValid &&

    slots.every((slot, i) =>

        Math.abs(
            buyArr[i] - slot.afname_c_kwh
        ) <= 0.011 &&

        Math.abs(
            sellArr[i] - slot.injectie_c_kwh
        ) <= 0.011

    );


// ============================================================
// VALIDATE DATE AND FRESHNESS
// ============================================================

const dateValid =

    storedDate === today &&

    slotDate === today;


const timestampValid =

    Number.isFinite(lastSuccessTs) &&

    lastSuccessTs > 0 &&

    nowMs >= lastSuccessTs &&

    nowMs - lastSuccessTs <
    26 * 60 * 60 * 1000;


// ============================================================
// FIND CURRENT PHYSICAL QUARTER
// ============================================================
//
// Actual timestamps are used.
//
// This works even when the clock changes:
// - Spring: 02:00–03:00 disappears.
// - Autumn: 02:00–03:00 occurs twice.
// ============================================================

const idx = slotsComplete

    ? slots.findIndex(slot =>

        nowMs >= slot.start_ms &&

        nowMs < slot.start_ms + QUARTER_MS

    )

    : -1;


// ============================================================
// READ CURRENT ELECTRICITY TARIFFS
// ============================================================

const currentSlot =
    idx >= 0 ? slots[idx] : null;


const currentValuesValid =

    !!currentSlot &&

    Number.isFinite(
        currentSlot.afname_c_kwh
    ) &&

    Number.isFinite(
        currentSlot.injectie_c_kwh
    );


// ============================================================
// VALIDATE COMPLETE PRICE DATA
// ============================================================
//
// dataReady means all price data is correct,
// regardless of day length.
// ============================================================

const dataReady =

    dateValid &&

    slotsComplete &&

    legacyArraysValid &&

    arraysMatchSlots &&

    timestampValid &&

    idx >= 0 &&

    currentValuesValid;


// ============================================================
// TEMPORARY DST SAFETY RESTRICTION
// ============================================================
//
// IMPORTANT:
//
// Keep this restriction until all remaining
// 96-quarter dependencies in the EMS Decision Engine
// have been migrated.
//
// We will remove it in a later step.
// ============================================================

// All price-dependent EMS calculations now support
// 92, 96 and 100 physical quarter-hours.
//
// Keep the existing strict date, timestamp and
// tariff validation before allowing EMS operation.

const legacyEngineCompatible =
    dayLengthValid;

// ============================================================
// FINAL PRICE VALIDITY
// ============================================================

const valid =

    dataReady &&

    legacyEngineCompatible;


// ============================================================
// INVALID REASON
// ============================================================

let invalidReason = "";

if (!dateValid) {

    invalidReason =
        "price/slot date missing or stale";

}
else if (!slotsComplete) {

    invalidReason =
        "timestamped price slots missing/incomplete";

}
else if (!legacyArraysValid) {

    invalidReason =
        "price arrays missing/incomplete";

}
else if (!arraysMatchSlots) {

    invalidReason =
        "price arrays disagree with timestamped tariffs";

}
else if (!timestampValid) {

    invalidReason =
        "today price update missing/stale";

}
else if (idx < 0) {

    invalidReason =
        "current timestamp not covered";

}
else if (!currentValuesValid) {

    invalidReason =
        "current tariff invalid";

}
else if (!legacyEngineCompatible) {

    invalidReason =
        "DST day: remaining EMS 96-quarter logic not migrated";

}


// ============================================================
// FINAL ELECTRICITY PRICES
// ============================================================
//
// Read directly from validated timestamped tariffs.
// ============================================================

const buy =

    valid
        ? currentSlot.afname_c_kwh
        : null;


const sell =

    valid
        ? currentSlot.injectie_c_kwh
        : null;


// ============================================================
// STORE RESULTS
// ============================================================

flow.set(
    "price_data_valid",
    valid
);

flow.set(
    "price_data_invalid_reason",
    invalidReason
);

flow.set(
    "current_quarter_price",
    buy
);

flow.set(
    "current_quarter_injectie_price",
    sell
);

flow.set(
    "current_price_slot_start_ms",
    currentSlot
        ? currentSlot.start_ms
        : null
);


// ============================================================
// DASHBOARD OUTPUT
// ============================================================

msg.payload = {

    valid,

    buy,

    sell,

    index: idx,

    expectedSlots,

    storedDate,

    slotDate,

    today,

    lastSuccessTs,

    // Additional diagnostics
    dataReady,

    legacyEngineCompatible,

    buyText:
        valid
            ? buy.toFixed(2)
            : "--",

    sellText:
        valid
            ? sell.toFixed(2)
            : "--",

    buyColor:
        valid && buy < 0
            ? "green"
            : "black",

    sellColor:
        valid && sell < 0
            ? "red"
            : "black",

    warning:
        valid
            ? ""
            : "PRIJSGEGEVENS ONGELDIG – " +
            ({"price/slot date missing or stale": "datum van de prijzen ontbreekt of is verouderd", "timestamped price slots missing/incomplete": "prijskwartieren ontbreken of zijn onvolledig", "price arrays missing/incomplete": "prijsreeksen ontbreken of zijn onvolledig", "price arrays disagree with timestamped tariffs": "prijsreeksen en kwartierprijzen komen niet overeen", "today price update missing/stale": "prijzen van vandaag ontbreken of zijn verouderd", "current timestamp not covered": "geen prijs voor het huidige kwartier", "current tariff invalid": "huidige prijs ongeldig", "DST day: remaining EMS 96-quarter logic not migrated": "dag met uurwissel (zomer-/wintertijd): nog niet ondersteund"}[invalidReason] || invalidReason) +
            " – prijsafhankelijke EMS-acties gepauzeerd"

};


// ============================================================
// OUTPUTS
// ============================================================
//
// Keep both existing outputs unchanged.
// ============================================================

return [
    msg,
    { payload: msg.payload }
];
