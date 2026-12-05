// Node-RED function node "Accumulate real energy 15m" (id 0252fa157299a2fe)
/*
 * Accumulate real measured Home / PV / EV energy into 15-minute quarters.
 *
 * Input: every 5 seconds from HomeConsumption Calculator.
 *
 * Only msg.payload.real_home_valid samples are integrated.
 * No stale-value fallback and no EMS target estimate enters this history.
 *
 * At a quarter boundary, one record is emitted. The record is valid for
 * learning only when at least 95% of the quarter was covered by genuine,
 * fresh measurements.
 */

function n(v, d = 0) {
    v = Number(v);
    return Number.isFinite(v) ? v : d;
}

function pad2(v) {
    return String(v).padStart(2, "0");
}

function localDateKey(d) {
    return (
        d.getFullYear() + "-" +
        pad2(d.getMonth() + 1) + "-" +
        pad2(d.getDate())
    );
}

function quarterIndex(d) {
    return (
        d.getHours() * 4 +
        Math.floor(d.getMinutes() / 15)
    );
}

// ==================================================
// DST-SAFE PHYSICAL QUARTER START
// ==================================================
//
// Calculate the quarter directly from the timestamp.
//
// This distinguishes:
// - First 02:15 (CEST)
// - Second 02:15 (CET)
//
// Both are separate physical quarters.
// ==================================================

function quarterStartTs(d) {

    const QUARTER_MS = 15 * 60 * 1000;

    return Math.floor(
        d.getTime() / QUARTER_MS
    ) * QUARTER_MS;

}

// ==================================================
// DST-SAFE UNIQUE QUARTER IDENTIFIER
// ==================================================
//
// Include the physical timestamp in the key.
//
// The two occurrences of 02:15 on the autumn
// DST transition must have different identifiers.
// ==================================================

function quarterKey(d) {

    return (
        localDateKey(d) +
        "#" +
        quarterIndex(d) +
        "@" +
        quarterStartTs(d)
    );

}

function quarterTimeText(q) {
    let h = Math.floor(q / 4);
    let m = (q % 4) * 15;

    return (
        pad2(h) +
        ":" +
        pad2(m)
    );
}

function newAccumulator(d, sampleTs) {
    let q = quarterIndex(d);
    let s = flow.get("ems_settings") || {};

    return {
        key: quarterKey(d),
        date: localDateKey(d),
        quarter: q,
        quarter_start:
            quarterTimeText(q),
        start_ts:
            quarterStartTs(d),

        day_of_week:
            d.getDay(),

        day_type:
            (d.getDay() === 0 ||
             d.getDay() === 6)
                ? "weekend"
                : "weekday",

        holiday_mode:
            s.ems_learning_holiday === true,

        valid_ms: 0,
        sample_count: 0,

        home_wh: 0,
        pv_wh: 0,
        ev_wh: 0,

        solar_unrestricted_ms: 0,

        last_ts: sampleTs,
        last_valid: false,
        last_home_w: 0,
        last_pv_w: 0,
        last_ev_w: 0,
        last_solar_limit_kw: 10
    };
}

function applyPreviousInterval(acc, endTs) {
    if (!acc || !acc.last_ts) {
        return;
    }

    let dt =
        endTs -
        acc.last_ts;

    /*
     * The Home calculator normally runs every 5 seconds.
     * Never bridge a long runtime gap and pretend that it was measured.
     */
    const MAX_SAMPLE_GAP_MS = 15000;

    if (
        dt <= 0 ||
        dt > MAX_SAMPLE_GAP_MS
    ) {
        return;
    }

    if (!acc.last_valid) {
        return;
    }

    acc.valid_ms += dt;
    acc.sample_count += 1;

    let hours =
        dt / 3600000;

    acc.home_wh +=
        acc.last_home_w * hours;

    acc.pv_wh +=
        acc.last_pv_w * hours;

    acc.ev_wh +=
        acc.last_ev_w * hours;

    if (
        acc.last_solar_limit_kw >= 9.8
    ) {
        acc.solar_unrestricted_ms += dt;
    }
}

function finalizeAccumulator(acc) {
    const QUARTER_MS =
        15 * 60 * 1000;

    const MIN_VALID_COVERAGE =
        0.95;

    let coverage =
        Math.max(
            0,
            Math.min(
                1,
                acc.valid_ms /
                QUARTER_MS
            )
        );

    let valid =
        coverage >=
        MIN_VALID_COVERAGE;

    let solarUnrestrictedCoverage =
        Math.max(
            0,
            Math.min(
                1,
                acc.solar_unrestricted_ms /
                QUARTER_MS
            )
        );

    return {
        schema: 1,

        date: acc.date,
        quarter: acc.quarter,
        quarter_start:
            acc.quarter_start,

        start_ts:
            acc.start_ts,

        weekday:
            acc.day_of_week,

        day_type:
            acc.day_type,

        holiday_mode:
            acc.holiday_mode,

        valid_home:
            valid,

        coverage:
            Math.round(
                coverage * 1000
            ) / 1000,

        samples:
            acc.sample_count,

        /*
         * If coverage was insufficient, do not save a guessed/extrapolated
         * Home consumption value. The raw history keeps null explicitly.
         */
        home_kwh:
            valid
                ? Math.round(
                    (acc.home_wh / 1000) *
                    10000
                  ) / 10000
                : null,

        /*
         * PV and EV are stored separately and never become part of the
         * learned Home-consumption profile.
         */
        pv_kwh:
            valid
                ? Math.round(
                    (acc.pv_wh / 1000) *
                    10000
                  ) / 10000
                : null,

        ev_kwh:
            valid
                ? Math.round(
                    (acc.ev_wh / 1000) *
                    10000
                  ) / 10000
                : null,

        pv_unrestricted_coverage:
            Math.round(
                solarUnrestrictedCoverage *
                1000
            ) / 1000
    };
}

let p =
    msg.payload || {};

let sampleTs =
    n(
        p.learning_sample_ts,
        Date.now()
    );

let d =
    new Date(sampleTs);

let currentKey =
    quarterKey(d);

let acc =
    context.get(
        "real_energy_accumulator"
    );

if (!acc) {
    acc =
        newAccumulator(
            d,
            sampleTs
        );
}

/*
 * Quarter rollover.
 *
 * Finalize the completed quarter first. A few seconds around the
 * boundary may remain uncounted, but the 95% coverage rule prevents
 * partial/restart quarters from entering the learned profile.
 */
if (acc.key !== currentKey) {
    applyPreviousInterval(
        acc,
        Math.min(
            sampleTs,
            acc.start_ts +
            15 * 60 * 1000
        )
    );

    let completed =
        finalizeAccumulator(acc);

    acc =
        newAccumulator(
            d,
            sampleTs
        );

    acc.last_valid =
        p.real_home_valid === true;

    acc.last_home_w =
        n(p.real_home_w, 0);

    acc.last_pv_w =
        n(p.real_pv_w, 0);

    acc.last_ev_w =
        n(p.real_ev_w, 0);

    acc.last_solar_limit_kw =
        n(
            p.solar_limit_kw,
            10
        );

    context.set(
        "real_energy_accumulator",
        acc
    );

    msg.topic =
        "ems_consumption_quarter";

    msg.payload =
        completed;

    return msg;
}

/*
 * Same quarter: integrate the interval represented by the PREVIOUS
 * sample, then replace the previous sample with the current one.
 */
applyPreviousInterval(
    acc,
    sampleTs
);

acc.last_ts =
    sampleTs;

acc.last_valid =
    p.real_home_valid === true;

acc.last_home_w =
    n(p.real_home_w, 0);

acc.last_pv_w =
    n(p.real_pv_w, 0);

acc.last_ev_w =
    n(p.real_ev_w, 0);

acc.last_solar_limit_kw =
    n(
        p.solar_limit_kw,
        10
    );

context.set(
    "real_energy_accumulator",
    acc
);

return null;
