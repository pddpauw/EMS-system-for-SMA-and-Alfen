// Node-RED function node "Learn home + PV profiles" (id ems_learn_profile_001)
/*
 * Learn real Home consumption + PV correction from completed quarters.
 *
 * Input:
 *   msg.payload = completed 15-minute record from
 *   "Accumulate real energy 15m".
 *
 * Output 1:
 *   one JSONL history line for /home/pi/ems_consumption_history.jsonl
 *
 * Output 2:
 *   complete compact learning profile for
 *   /home/pi/ems_learning_profile.json
 *
 * Home learning uses ONLY record.valid_home === true.
 * EV and PV are stored separately in raw history and never contaminate
 * the Home-consumption profile.
 *
 * Forecast policy:
 * - weekday: retain last 20 real samples for the same quarter
 * - weekend: retain last 8 real samples for the same quarter
 * - use the median once at least 4 real samples exist
 * - until then, keep legacy learned value when available
 * - otherwise use temporary day/night fallback: 1.0 kWh/hour from 22:00-06:00 and 2.0 kWh/hour from 06:00-22:00
 */

function n(v, d = 0) {
    v = Number(v);
    return Number.isFinite(v) ? v : d;
}

function clamp(v, min, max) {
    return Math.max(
        min,
        Math.min(max, v)
    );
}

function localDateKey(d) {
    return (
        d.getFullYear() +
        "-" +
        String(d.getMonth() + 1).padStart(2, "0") +
        "-" +
        String(d.getDate()).padStart(2, "0")
    );
}

function getValidPvForecast(expectedDate) {

    let forecastDate =
        String(
            flow.get("forecast_pv_date") || ""
        );

    let lastSuccessTs =
        Number(
            flow.get("forecast_pv_last_success_ts")
        );

    let sourceValid =
        flow.get("forecast_pv_valid") === true;

    let fresh =
        Number.isFinite(lastSuccessTs) &&
        lastSuccessTs > 0 &&
        (
            Date.now() -
            lastSuccessTs
        ) < 3 * 60 * 60 * 1000;

    let forecast =
        flow.get(
            "pv_forecast_quarters_today"
        ) ||
        flow.get(
            "forecast_pv_quarter_array"
        ) ||
        [];

    let arrayValid =
        Array.isArray(forecast) &&
        forecast.length >= 96;

    if (
        !sourceValid ||
        forecastDate !== expectedDate ||
        !fresh ||
        !arrayValid
    ) {
        return [];
    }

    return forecast;
}

function makeArr(defaultValue) {
    return Array.from(
        { length: 96 },
        () => defaultValue
    );
}

function makeSampleMatrix() {
    return Array.from(
        { length: 96 },
        () => []
    );
}

function median(values) {
    let a =
        values
            .map(Number)
            .filter(Number.isFinite)
            .sort((x, y) => x - y);

    if (!a.length) {
        return null;
    }

    let mid =
        Math.floor(
            a.length / 2
        );

    if (a.length % 2) {
        return a[mid];
    }

    return (
        a[mid - 1] +
        a[mid]
    ) / 2;
}

function ema(
    oldVal,
    newVal,
    count,
    alphaFast,
    alphaSlow
) {
    if (
        oldVal === null ||
        oldVal === undefined ||
        !Number.isFinite(
            Number(oldVal)
        )
    ) {
        return newVal;
    }

    let alpha =
        count < 8
            ? alphaFast
            : alphaSlow;

    return (
        Number(oldVal) *
        (1 - alpha) +
        newVal *
        alpha
    );
}

function ensureSampleMatrix(value) {
    if (
        !Array.isArray(value) ||
        value.length < 96
    ) {
        return makeSampleMatrix();
    }

    return Array.from(
        { length: 96 },
        (_, i) =>
            Array.isArray(value[i])
                ? value[i]
                    .map(Number)
                    .filter(Number.isFinite)
                : []
    );
}

function emptyProfile() {
    return {
        home_weekday:
            makeArr(null),

        home_weekend:
            makeArr(null),

        home_weekday_kwh:
            makeArr(null),

        home_weekend_kwh:
            makeArr(null),

        home_weekday_samples:
            makeSampleMatrix(),

        home_weekend_samples:
            makeSampleMatrix(),

        pv_factor:
            makeArr(1.0),

        counts: {
            home_weekday:
                makeArr(0),

            home_weekend:
                makeArr(0),

            pv_factor:
                makeArr(0)
        },

        last_update: 0,
        last_update_text: ""
    };
}

function ensureSingleProfile(profile) {
    if (
        !profile ||
        typeof profile !== "object"
    ) {
        profile =
            emptyProfile();
    }

    if (
        !Array.isArray(
            profile.home_weekday
        ) ||
        profile.home_weekday.length < 96
    ) {
        profile.home_weekday =
            makeArr(null);
    }

    if (
        !Array.isArray(
            profile.home_weekend
        ) ||
        profile.home_weekend.length < 96
    ) {
        profile.home_weekend =
            makeArr(null);
    }

    if (
        !Array.isArray(
            profile.home_weekday_kwh
        ) ||
        profile.home_weekday_kwh.length < 96
    ) {
        profile.home_weekday_kwh =
            makeArr(null);
    }

    if (
        !Array.isArray(
            profile.home_weekend_kwh
        ) ||
        profile.home_weekend_kwh.length < 96
    ) {
        profile.home_weekend_kwh =
            makeArr(null);
    }

    profile.home_weekday_samples =
        ensureSampleMatrix(
            profile.home_weekday_samples
        );

    profile.home_weekend_samples =
        ensureSampleMatrix(
            profile.home_weekend_samples
        );

    if (
        !Array.isArray(
            profile.pv_factor
        ) ||
        profile.pv_factor.length < 96
    ) {
        profile.pv_factor =
            makeArr(1.0);
    }

    if (
        !profile.counts ||
        typeof profile.counts !== "object"
    ) {
        profile.counts = {};
    }

    if (
        !Array.isArray(
            profile.counts.home_weekday
        ) ||
        profile.counts.home_weekday.length < 96
    ) {
        profile.counts.home_weekday =
            makeArr(0);
    }

    if (
        !Array.isArray(
            profile.counts.home_weekend
        ) ||
        profile.counts.home_weekend.length < 96
    ) {
        profile.counts.home_weekend =
            makeArr(0);
    }

    if (
        !Array.isArray(
            profile.counts.pv_factor
        ) ||
        profile.counts.pv_factor.length < 96
    ) {
        profile.counts.pv_factor =
            makeArr(0);
    }

    profile.last_update =
        n(
            profile.last_update,
            0
        );

    profile.last_update_text =
        String(
            profile.last_update_text ||
            ""
        );

    return profile;
}

function ensureBucketedProfile(rawProfile) {
    if (
        !rawProfile ||
        typeof rawProfile !== "object"
    ) {
        return {
            version: 2,
            normal:
                emptyProfile(),
            holiday:
                emptyProfile()
        };
    }

    /*
     * Migration from the historical single-profile format.
     */
    let looksLikeOldSingleProfile =
        Array.isArray(
            rawProfile.home_weekday
        ) ||
        Array.isArray(
            rawProfile.home_weekend
        ) ||
        Array.isArray(
            rawProfile.pv_factor
        );

    if (looksLikeOldSingleProfile) {
        return {
            version: 2,
            normal:
                ensureSingleProfile(
                    rawProfile
                ),
            holiday:
                emptyProfile()
        };
    }

    // Preserve bounded SMART forecast-versus-actual calibration between
    // completed-quarter learning writes and Node-RED restarts. Previous
    // ensureBucketedProfile() silently dropped unknown top-level fields.
    const calibrated = rawProfile.smartForecastCalibrationV1;
    return {
        version: 2,
        normal:
            ensureSingleProfile(rawProfile.normal),
        holiday:
            ensureSingleProfile(rawProfile.holiday),
        smartForecastCalibrationV1:
            calibrated && calibrated.version === 1 && Array.isArray(calibrated.samples)
                ? calibrated : {version: 1, samples: [], updatedTs: 0}
    };
}

function trimSamples(
    samples,
    maxSamples
) {
    while (
        samples.length >
        maxSamples
    ) {
        samples.shift();
    }
}

function rebuildForecasts(
    allProfiles
) {
    let now =
        new Date();

    let isWeekend =
        now.getDay() === 0 ||
        now.getDay() === 6;

    let s =
        flow.get(
            "ems_settings"
        ) || {};

    let bucket =
        s.ems_learning_holiday
            ? "holiday"
            : "normal";

    let profile =
        allProfiles[bucket];

    let homeKey =
        isWeekend
            ? "home_weekend"
            : "home_weekday";

    let homeKwhKey =
        isWeekend
            ? "home_weekend_kwh"
            : "home_weekday_kwh";

    let sampleKey =
        isWeekend
            ? "home_weekend_samples"
            : "home_weekday_samples";

    let pvForecast =
    getValidPvForecast(
        localDateKey(now)
    );

    let homeForecastW = [];
    let homeForecastKwh = [];
    let homeForecastCounts = [];
    let homeForecastSource = [];

    let correctedPvForecast = [];
    let exportablePvForecast = [];

    for (
        let i = 0;
        i < 96;
        i++
    ) {
        let samples =
            profile[sampleKey][i] || [];

        let learnedMedianKwh =
            median(samples);

        /*
         * Migration/cleanup:
         * remove historical profile values that were created
         * before the 4-sample confidence rule was enforced.
         */
        if (samples.length < 4) {
            profile[homeKwhKey][i] =
                null;

            profile[homeKey][i] =
                null;
        }

        let homeKwh;
        let homeW;
        let source;

        /*
 * Home-consumption forecast:
 *
 * - 4+ genuine samples:
 *      use the median of genuine historical consumption.
 *
 * - fewer than 4 genuine samples:
 *      do NOT use the partially learned profile yet.
 *      Use the conservative day/night fallback instead.
 *
 * This prevents one unusual observation from immediately
 * steering the EMS.
 */
        let trustedHistory =
            samples.length >= 4 &&
            learnedMedianKwh !== null &&
            Number.isFinite(
                Number(learnedMedianKwh)
            ) &&
            Number(learnedMedianKwh) >= 0;

        if (trustedHistory) {

            homeKwh =
                Number(
                    learnedMedianKwh
                );

            homeW =
                homeKwh *
                4000;

            source =
                "median_history";
        }
        else {

            /*
             * Until enough genuine history exists:
             *
             * 22:00-06:00
             *   1.0 kWh/hour
             *   = 0.25 kWh per quarter
             *
             * 06:00-22:00
             *   2.0 kWh/hour
             *   = 0.50 kWh per quarter
             */
            let hour =
                Math.floor(
                    i / 4
                );

            let night =
                hour >= 22 ||
                hour < 6;

            homeKwh =
                night
                    ? 0.25
                    : 0.50;

            homeW =
                homeKwh *
                4000;

            source =
                night
                    ? "fallback_night_1kwh_per_hour"
                    : "fallback_day_2kwh_per_hour";
        }

        homeForecastW[i] =
            Math.round(homeW);

        homeForecastKwh[i] =
            Math.round(
                homeKwh *
                10000
            ) / 10000;

        homeForecastCounts[i] =
            samples.length;

        homeForecastSource[i] =
            source;

        let factor =
            clamp(
                n(
                    profile
                        .pv_factor[i],
                    1.0
                ),
                0.5,
                1.3
            );

        let rawPvW =
            Array.isArray(
                pvForecast
            )
                ? n(
                    pvForecast[i],
                    0
                )
                : 0;

        let correctedPvW =
            Math.max(
                0,
                rawPvW *
                factor
            );

        let exportableW =
            Math.max(
                0,
                correctedPvW -
                homeForecastW[i]
            );

        correctedPvForecast[i] =
            Math.round(
                correctedPvW
            );

        exportablePvForecast[i] =
            Math.round(
                exportableW
            );
    }

    flow.set(
        "ems_learning_active_bucket",
        bucket
    );

    flow.set(
        "ems_home_forecast_quarters_today",
        homeForecastW
    );

    flow.set(
        "ems_home_forecast_kwh_quarters_today",
        homeForecastKwh
    );

    flow.set(
        "ems_home_forecast_sample_counts_today",
        homeForecastCounts
    );

    flow.set(
        "ems_home_forecast_source_quarters_today",
        homeForecastSource
    );

    flow.set(
        "ems_pv_forecast_corrected_quarters_today",
        correctedPvForecast
    );

    flow.set(
        "ems_exportable_pv_forecast_quarters_today",
        exportablePvForecast
    );

let derivedPvForecastValid =
    Array.isArray(pvForecast) &&
    pvForecast.length >= 96;

flow.set(
    "ems_pv_forecast_derived_valid",
    derivedPvForecastValid
);

flow.set(
    "ems_pv_forecast_derived_date",
    derivedPvForecastValid
        ? localDateKey(now)
        : null
);

flow.set(
    "ems_pv_forecast_derived_ts",
    derivedPvForecastValid
        ? Date.now()
        : 0
);

    return {
        bucket,
        isWeekend,
        homeForecastW,
        homeForecastKwh,
        homeForecastCounts,
        homeForecastSource,
        correctedPvForecast,
        exportablePvForecast
    };
}

let record =
    msg.payload;

/*
 * Ignore the legacy 15-minute Inject node if it still exists.
 * Only completed-quarter objects from the accumulator are accepted.
 */
if (
    !record ||
    typeof record !== "object" ||
    !Number.isInteger(
        Number(record.quarter)
    ) ||
    Number(record.quarter) < 0 ||
    Number(record.quarter) > 95 ||
    !record.date
) {
    return null;
}

// ============================================================
// DST-SAFE CONSUMPTION LEARNING
// Step 2D-2C.4B
// ============================================================
//
// During the autumn clock change, 02:00-03:00 occurs twice.
//
// Both physical quarters remain in raw history.
// Only the first occurrence enters the 96-quarter
// learning profile.
//
// The comparison uses actual timestamps and timezone
// offsets, not a hardcoded DST transition date.
// ============================================================

const recordStartMs = Number(record.start_ts);

const recordTime = new Date(recordStartMs);

const oneHourEarlier = new Date(
    recordStartMs - 60 * 60 * 1000
);

const skipRepeatedHourLearning =
    Number.isFinite(recordStartMs) &&
    recordStartMs > 0 &&

    recordTime.getTimezoneOffset() >
        oneHourEarlier.getTimezoneOffset() &&

    recordTime.getFullYear() ===
        oneHourEarlier.getFullYear() &&

    recordTime.getMonth() ===
        oneHourEarlier.getMonth() &&

    recordTime.getDate() ===
        oneHourEarlier.getDate() &&

    recordTime.getHours() ===
        oneHourEarlier.getHours() &&

    recordTime.getMinutes() ===
        oneHourEarlier.getMinutes();

let q =
    Number(record.quarter);

let allProfiles =
    ensureBucketedProfile(
        flow.get(
            "ems_learning_profile"
        )
    );

let bucket =
    record.holiday_mode === true
        ? "holiday"
        : "normal";

let profile =
    allProfiles[bucket];

let isWeekend =
    record.day_type ===
    "weekend";

let homeKey =
    isWeekend
        ? "home_weekend"
        : "home_weekday";

let homeKwhKey =
    isWeekend
        ? "home_weekend_kwh"
        : "home_weekday_kwh";

let sampleKey =
    isWeekend
        ? "home_weekend_samples"
        : "home_weekday_samples";

let maxSamples =
    isWeekend
        ? 8
        : 20;

/*
 * HOME: only genuine complete-quarter measurements enter the profile.
 *
 * Skip the second occurrence of the repeated autumn hour
 * to avoid double-weighting one calendar day.
 */
if (
    !skipRepeatedHourLearning &&
    record.valid_home === true &&
    Number.isFinite(
        Number(record.home_kwh)
    ) &&
    Number(record.home_kwh) >= 0 &&
    Number(record.home_kwh) <= 10
) {
    let samples =
        profile[sampleKey][q];

    samples.push(
        Number(
            record.home_kwh
        )
    );

    trimSamples(
        samples,
        maxSamples
    );

    let med =
        median(samples);

    /*
     * The compact Home profile itself should represent
     * AUTHORITATIVE learning only.
     *
     * Samples are retained from observation 1 onward, but the
     * learned profile does not become active until sample 4.
     */
    if (
        samples.length >= 4 &&
        med !== null &&
        Number.isFinite(
            Number(med)
        )
    ) {
        profile[homeKwhKey][q] =
            Number(med);

        profile[homeKey][q] =
            Math.round(
                Number(med) *
                4000
            );
    }
    else {
        profile[homeKwhKey][q] =
            null;

        profile[homeKey][q] =
            null;
    }

    profile.counts[homeKey][q] =
        n(
            profile
                .counts[homeKey][q],
            0
        ) + 1;
}

/*
 * PV correction learning is retained from the previous EMS design.
 *
 * Learn it only when virtually the entire quarter had the PV inverter
 * unrestricted, so PV curtailment is not mistaken for a forecast error.
 */
let pvForecast =
    getValidPvForecast(
        String(record.date)
    );

let forecastW =
    Array.isArray(
        pvForecast
    )
        ? n(
            pvForecast[q],
            0
        )
        : 0;

if (
    !skipRepeatedHourLearning &&
    record.valid_home === true &&
    n(
        record.pv_unrestricted_coverage,
        0
    ) >= 0.95 &&
    Number.isFinite(
        Number(record.pv_kwh)
    ) &&
    forecastW > 250
) {
    let averagePvW =
        Number(
            record.pv_kwh
        ) * 4000;

    if (averagePvW > 50) {
        let ratio =
            clamp(
                averagePvW /
                forecastW,
                0.35,
                1.50
            );

        let c =
            n(
                profile
                    .counts
                    .pv_factor[q],
                0
            );

        profile.pv_factor[q] =
            Math.round(
                ema(
                    profile
                        .pv_factor[q],
                    ratio,
                    c,
                    0.25,
                    0.08
                ) *
                1000
            ) / 1000;

        profile
            .counts
            .pv_factor[q] =
            c + 1;
    }
}


// ============================================================
// SMART v3.3.2: FORECAST ERROR + OUTDOOR TEMPERATURE CALIBRATION
// The quarter source is the EXISTING completed-quarter accumulator;
// no extra sensor polls, no extra Modbus writes and no guessed kWh.
// A forecast must have been SNAPSHOTTED near the quarter START.
// Output persists in the same /home/pi/ems_learning_profile.json file.
// ============================================================
{
    const nowCal = Date.now();
    const store = (allProfiles.smartForecastCalibrationV1 &&
        allProfiles.smartForecastCalibrationV1.version === 1 &&
        Array.isArray(allProfiles.smartForecastCalibrationV1.samples))
        ? allProfiles.smartForecastCalibrationV1
        : {version:1,samples:[],updatedTs:0};
    const snapshots = flow.get('smart_demand_forecast_snapshots_v1') || [];
    const start = Number(record.start_ts);
    const entry = Array.isArray(snapshots)
        ? snapshots.find(x => x && x.startMs === start) : null;
    const actual = Number(record.home_kwh);
    const predicted = entry ? Number(entry.expectedKwh) : NaN;
    const temperature = entry && typeof entry.temperatureC === 'number' &&
        Number.isFinite(entry.temperatureC) ? entry.temperatureC : null;
    const accepted = record.valid_home === true &&
        !skipRepeatedHourLearning &&
        entry && entry.holidayMode === (bucket === 'holiday') &&
        Number.isFinite(start) && start > 0 &&
        entry && Number.isFinite(entry.capturedTs) &&
        entry.capturedTs >= start && entry.capturedTs <= start + 180000 &&
        start + 900000 <= nowCal + 120000 &&
        Number.isFinite(actual) && actual >= 0 && actual <= 6 &&
        Number.isFinite(predicted) && predicted >= 0.10 && predicted <= 6 &&
        !store.samples.some(x => Array.isArray(x) && x[0] === start);
    // v4.11.0: measured heat-pump electricity in this quarter (Ecodan live counter
    // energyInToday, 0.1 kWh steps, reset at midnight) and the planned heat-pump kWh
    // frozen in the start-of-quarter snapshot. null when unknown (restart, stale link).
    let wpActual = null;
    {
        const eco = global.get('ecodan') || {};
        const v = eco.v || {};
        const ein = Number(v.energyInToday);
        const rxAge = nowCal - Number(eco.lastRx);
        const fresh = Number.isFinite(ein) && ein >= 0 && Number.isFinite(rxAge) && rxAge >= 0 && rxAge < 300000;
        const prev = context.get('wpEinV411');
        const endTs = Number.isFinite(start) ? start + 900000 : nowCal;
        if (fresh && prev && Number.isFinite(prev.endTs) && Math.abs(prev.endTs - start) <= 90000 &&
            Number.isFinite(prev.ein)) {
            let d = ein - prev.ein;
            if (d < 0 && prev.day !== new Date(endTs - 1000).getDate()) d = ein;   // midnight reset
            if (d >= 0 && d <= 4) wpActual = Math.round(d * 1000) / 1000;
        }
        context.set('wpEinV411', fresh ? { endTs, ein, day: new Date(endTs - 1000).getDate() } : null);
    }
    const wpPlanned = entry && Number.isFinite(Number(entry.wpPlannedKwh)) && entry.wpPlannedKwh !== null
        ? +Number(entry.wpPlannedKwh).toFixed(4) : null;
    const wpPlannedDhw = entry && entry.wpPlannedDhwKwh !== null && entry.wpPlannedDhwKwh !== undefined &&
        Number.isFinite(Number(entry.wpPlannedDhwKwh)) ? +Number(entry.wpPlannedDhwKwh).toFixed(4) : null;
    if (accepted) {
        // Compact bounded sample: [epochMs, predictedKwh, measuredKwh,
        // forecastTempC|null, normal/holiday, heatPumpKwh|null, plannedHeatPumpKwh|null,
        // plannedHotWaterKwh|null].
        store.samples.push([start, +predicted.toFixed(4),
            +actual.toFixed(4), temperature, bucket, wpActual, wpPlanned, wpPlannedDhw]);
    }
    const horizonStart = nowCal - 21*86400000;
    store.samples = store.samples.filter(x => Array.isArray(x) &&
        Number.isFinite(x[0]) && x[0] >= horizonStart && x[0] <= nowCal &&
        x.length >= 5).slice(-2016);
    function med(numbers) {
        if (!numbers.length) return null;
        numbers.sort((a,b)=>a-b);
        const mid=Math.floor(numbers.length/2);
        return numbers.length%2 ? numbers[mid] : (numbers[mid-1]+numbers[mid])/2;
    }
    const categories = ['VERY_COLD','COLD','COOL','MILD'];
    function band(t) {
        if (t === null || !Number.isFinite(t)) return null;
        return t < 0 ? 'VERY_COLD' : t < 5 ? 'COLD' : t < 10 ? 'COOL' : 'MILD';
    }
    const stats={};
    for (const key of categories) {
        const rows=store.samples.filter(x => x[4]===bucket && band(x[3])===key &&
            x[1]>=0.10 && x[2]>=0 && x[2]<=6);
        const ratios=rows.map(x=>Math.max(0.30, Math.min(2.5,x[2]/x[1])));
        const dates=new Set(rows.map(x=>new Date(x[0]).toISOString().slice(0,10)));
        const medianRatio=med(ratios);
        const ready=rows.length>=36 && dates.size>=3;
        // Shrink noisy observations toward 1.0; cap corrections to +/- 15%.
        const weight=ready ? Math.min(0.70,rows.length/144) : 0;
        const factor=ready ? Math.max(0.85,Math.min(1.15,
            1+weight*(medianRatio-1))) : 1;
        stats[key]={samples:rows.length,days:dates.size,medianActualVsForecast:
            medianRatio===null?null:+medianRatio.toFixed(3),
            factor:+factor.toFixed(3),ready};
    }
    const recent=store.samples.filter(x=>x[4]===bucket);
    const err=recent.filter(x=>x[1]>=0.10);
    const predictedTotal=err.reduce((sum,x)=>sum+x[1],0);
    const actualTotal=err.reduce((sum,x)=>sum+x[2],0);
    const mae=err.length?err.reduce((sum,x)=>sum+Math.abs(x[2]-x[1]),0)/err.length:null;
    store.stats=stats;
    store.statsMode=bucket;
    store.metrics={sampleCount:err.length,temperatureSampleCount:err.filter(x=>x[3]!==null).length,
        predictedTotalKwh:+predictedTotal.toFixed(2),actualTotalKwh:+actualTotal.toFixed(2),
        errorKwh:+(actualTotal-predictedTotal).toFixed(2),
        biasPercent:predictedTotal>0 ? +((actualTotal/predictedTotal-1)*100).toFixed(1) : null,
        meanAbsoluteErrorKwh:mae===null?null:+mae.toFixed(3),
        lastCompletedQuarterStartMs:accepted?start:store.metrics?.lastCompletedQuarterStartMs||null};
    store.updatedTs=nowCal;
    store.version=1;
    allProfiles.smartForecastCalibrationV1=store;
    flow.set('smart_forecast_calibration_current_v1',{
        version:1,updatedTs:nowCal,stats,metrics:store.metrics,
        note:'Measured home kWh versus quarter-start frozen forecast; no EV; bounded learned temperature corrections.'
    });
}

profile.last_update =
    Date.now();

profile.last_update_text =
    new Date()
        .toLocaleString();

allProfiles[bucket] =
    profile;

flow.set(
    "ems_learning_profile",
    allProfiles
);

if (
    record.valid_home === true &&
    !skipRepeatedHourLearning
) {
    flow.set(
        "ems_learning_last_success_ts",
        Date.now()
    );
}

flow.set(
    "ems_consumption_history_last_record",
    record
);

flow.set(
    "ems_consumption_history_last_record_ts",
    Date.now()
);

let rebuilt =
    rebuildForecasts(
        allProfiles
    );

/*
 * Output 1 = append-only raw history.
 * Invalid quarters are retained with home_kwh:null and valid_home:false,
 * so no guessed consumption is ever written as a real value.
 */
let historyMsg = {
    payload:
        JSON.stringify(record),

    topic:
        "ems_consumption_history"
};

/*
 * Output 2 = compact rolling profile snapshot.
 */
let profileMsg = {
    payload:
        JSON.stringify(
            allProfiles
        ),

    topic:
        "ems_learning_profile"
};

profileMsg.learning_summary = {
    quarter: q,
    record_valid:
        record.valid_home === true,

    record_home_kwh:
        record.home_kwh,

    record_ev_kwh:
        record.ev_kwh,

    record_pv_kwh:
        record.pv_kwh,

    bucket,

    day_type:
        record.day_type,

    forecast_home_w:
        rebuilt
            .homeForecastW[q],

    forecast_home_kwh:
        rebuilt
            .homeForecastKwh[q],

    forecast_samples:
        rebuilt
            .homeForecastCounts[q],

    forecast_source:
        rebuilt
            .homeForecastSource[q]
};

return [
    historyMsg,
    profileMsg
];
