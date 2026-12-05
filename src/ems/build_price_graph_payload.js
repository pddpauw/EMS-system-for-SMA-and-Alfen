// Node-RED function node "Build price graph payload" (id 272e97f2ad5c5663)
// ============================================================
// PRICE GRAPH - DST SAFE
// ============================================================
//
// Displays electricity prices for:
// - Yesterday
// - Today
// - Tomorrow
//
// Supports 92, 96 and 100 quarters per day.
//
// Uses actual chronological timestamps.
//
// Existing Chart.js dashboard format is preserved.
// ============================================================

const QUARTER_MS = 15 * 60 * 1000;

const now = new Date();


// ============================================================
// 1. DATE HELPERS
// ============================================================

function dateKey(d) {

    return d.getFullYear() + "-" +
        String(d.getMonth() + 1).padStart(2, "0") + "-" +
        String(d.getDate()).padStart(2, "0");

}


// ============================================================
// 2. DEFINE THE THREE DAYS
// ============================================================

const definitions = [

    {
        label: "Gisteren",
        key: "day_previous_price_slots",
        offset: -1
    },

    {
        label: "Vandaag",
        key: "day_price_slots",
        offset: 0
    },

    {
        label: "Morgen",
        key: "day_ahead_price_slots",
        offset: 1
    }

];


// ============================================================
// 3. LOAD AND VALIDATE PRICE DATA
// ============================================================

let totalPoints = 0;

const days = definitions.map(item => {

    const start = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + item.offset
    );

    const end = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + item.offset + 1
    );

    const startMs = start.getTime();

    const quarters =
        (end.getTime() - startMs) / QUARTER_MS;

    const firstIndex = totalPoints;

    totalPoints += quarters;

    const stored = flow.get(item.key);

    const storedDate = flow.get(
        item.key + "_date"
    );

    const date = dateKey(start);


    // Validate physical quarter-hours and tariffs.

    const valid =

        [92, 96, 100].includes(quarters) &&

        storedDate === date &&

        Array.isArray(stored) &&

        stored.length === quarters &&

        stored.every((slot, i) =>

            slot &&

            slot.start_ms ===
                startMs + i * QUARTER_MS &&

            Number.isFinite(
                slot.afname_c_kwh
            ) &&

            Number.isFinite(
                slot.injectie_c_kwh
            )

        );


    return {

        label: item.label,

        date,

        startMs,

        quarters,

        firstIndex,

        slots: valid ? stored : null

    };

});


// ============================================================
// 4. CREATE TIME LABELS
// ============================================================
//
// Positions follow physical chronological quarters.
//
// Normal day: 96 positions
// March DST:  92 positions
// October DST: 100 positions
// ============================================================

const labels =
    new Array(totalPoints).fill("");

const gridPositions = [];


for (const day of days) {

    for (let i = 0; i < day.quarters; i++) {

        const position =
            day.firstIndex + i;

        const t = new Date(
            day.startMs + i * QUARTER_MS
        );

        const h = t.getHours();

        const m = t.getMinutes();


        // Standard 3-hour labels.

        if (
            m === 0 &&
            h % 3 === 0
        ) {

            labels[position] = h + "h";

            gridPositions.push(position);

        }


        // Explicitly distinguish the repeated
        // 02:00 hour in October.

        if (
            day.quarters === 100 &&
            m === 0 &&
            h === 2
        ) {

            labels[position] =
                "2h " +
                (
                    t.getTimezoneOffset() === -120
                        ? "CEST"
                        : "CET"
                );

            gridPositions.push(position);

        }

    }

}


// ============================================================
// 5. GRAPH COLORS
// ============================================================

const colors = [

    "rgba(255, 99, 132, 1)",

    "rgba(54, 162, 235, 1)",

    "rgba(75, 192, 192, 1)"

];


// ============================================================
// 6. IDENTIFY THE CURRENT PHYSICAL QUARTER
// ============================================================
//
// Do not use hours * 4 + minutes / 15.
//
// On the autumn DST transition that would identify
// both occurrences of 02:00 as the same quarter.
// ============================================================

const today = days[1];

const nowMs = Date.now();

const currentPhysicalQuarter =
    Math.floor(
        (nowMs - today.startMs) /
        QUARTER_MS
    );

const currentIndex =

    today.slots &&

    currentPhysicalQuarter >= 0 &&

    currentPhysicalQuarter < today.quarters

        ? today.firstIndex +
          currentPhysicalQuarter

        : -1;

// v3.4.16: position of "now" inside the current quarter (0..1) for the marker.
const nowFrac = currentIndex >= 0
    ? (nowMs - today.startMs - currentPhysicalQuarter * QUARTER_MS) / QUARTER_MS
    : null;


// ============================================================
// 7. CREATE CHART DATASETS
// ============================================================

function buildDataset(dayIndex, isInjectie) {

    const day = days[dayIndex];


    // Create empty positions across all three days.

    const data =
        new Array(totalPoints).fill(null);

    const radii =
        new Array(totalPoints).fill(
            isInjectie ? 1 : 2
        );

    const pointColors =
        new Array(totalPoints).fill(
            colors[dayIndex]
        );


    // --------------------------------------------
    // Populate prices from timestamped slots.
    // --------------------------------------------

    if (day.slots) {

        day.slots.forEach((slot, i) => {

            data[day.firstIndex + i] =

                isInjectie

                    ? slot.injectie_c_kwh

                    : slot.afname_c_kwh;

        });

    }


    // v3.4.16: the current time is drawn by the chart itself (vertical line
    // + light band over the current quarter) instead of a larger red dot.


    // --------------------------------------------
    // Build Chart.js dataset.
    // --------------------------------------------

    return {

        label:
            day.label +
            (isInjectie ? " Injectie" : ""),

        data,

        borderColor:
            colors[dayIndex],

        backgroundColor:
            pointColors,

        pointRadius:
            radii,

        fill: false,

        borderDash:
            isInjectie ? [6, 4] : [],

        borderWidth:
            isInjectie ? 1 : 2,

        tension: 0.2

    };

}


// ============================================================
// 8. BUILD SIX EXISTING SERIES
// ============================================================
//
// Keep the same series order as the existing graph.
//
// 1. Yesterday afname
// 2. Today afname
// 3. Tomorrow afname
// 4. Yesterday injectie
// 5. Today injectie
// 6. Tomorrow injectie
// ============================================================

const datasets = [

    buildDataset(0, false),

    buildDataset(1, false),

    buildDataset(2, false),

    buildDataset(0, true),

    buildDataset(1, true),

    buildDataset(2, true)

];


// ============================================================
// 9. PRESERVE EXISTING FLOW VARIABLE
// ============================================================

flow.set(

    "fullPriceArray",

    days.flatMap(day =>

        day.slots

            ? day.slots.map(
                slot => slot.afname_c_kwh
            )

            : []

    )

);


// ============================================================
// 10. NODE STATUS
// ============================================================

node.status({

    fill:
        days[1].slots
            ? "green"
            : "yellow",

    shape: "dot",

    text:

        days.map(d =>

            d.quarters +
            (
                d.slots
                    ? "✓"
                    : "?"
            )

        ).join(" / ")

});


// ============================================================
// 10b. v4.10.0 EXTREME PRICE: red area under the buy price for the quarters
// marked by the 'Extreme stroomprijs' node (global ems_extreme_v1). Added as the
// LAST dataset, so Chart.js draws it below the price lines.
// ============================================================

const xpG = global.get("ems_extreme_v1");
const xpSet = new Set(xpG && xpG.v === 1 && Array.isArray(xpG.q) ? xpG.q : []);
if (xpSet.size) {
    const xd = new Array(totalPoints).fill(null);
    let hits = 0;
    for (const day of days) {
        if (!day.slots) continue;
        day.slots.forEach((slot, i) => {
            if (xpSet.has(slot.start_ms)) { xd[day.firstIndex + i] = slot.afname_c_kwh; hits++; }
        });
    }
    if (hits) datasets.push({
        label: "Extreme prijs (vanaf " + Math.round(xpG.thr) + " c)",
        data: xd,
        borderColor: "rgba(214,69,65,0.9)",
        backgroundColor: "rgba(214,69,65,0.45)",
        pointRadius: 0,
        pointHitRadius: 0,
        borderWidth: 1,
        fill: "origin",
        spanGaps: false,
        lineTension: 0
    });
}

// ============================================================
// 11. OUTPUT TO EXISTING CHART
// ============================================================

return {

    payload: {

        labels,

        datasets,

        // Additional DST diagnostics
        dayLengths:
            days.map(d => d.quarters),

        dayStarts:
            days.map(d => d.firstIndex),

        gridPositions,

        totalPoints,

        // v3.4.16: current-time marker
        currentIndex,

        nowFrac

    }

};
