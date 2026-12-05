// Node-RED function node "Build EMS learning insights" (id 1ee2a8da3099b7bb)
function n(v, d = 0) {
    v = Number(v);
    return Number.isFinite(v) ? v : d;
}

function a96(v, fallback = null) {
    let src = Array.isArray(v) ? v : [];
    return Array.from({ length: 96 }, (_, i) => {
        let x = src[i];
        if (fallback === null) return x === undefined ? null : x;
        let num = Number(x);
        return Number.isFinite(num) ? num : fallback;
    });
}

function sampleMatrix(v) {
    let src = Array.isArray(v) ? v : [];
    return Array.from({ length: 96 }, (_, i) =>
        Array.isArray(src[i])
            ? src[i].map(Number).filter(Number.isFinite)
            : []
    );
}

function quarterLabel(i) {
    let h = Math.floor(i / 4);
    let m = (i % 4) * 15;
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}

function profileOf(root, bucket) {
    if (!root || typeof root !== 'object') return {};
    if (root.normal || root.holiday) return root[bucket] || {};
    return root;
}

function medianValues(values) {
    let a =
        Array.isArray(values)
            ? values
                .map(Number)
                .filter(Number.isFinite)
                .sort((a, b) => a - b)
            : [];

    if (!a.length) {
        return null;
    }

    let mid =
        Math.floor(
            a.length / 2
        );

    return a.length % 2
        ? a[mid]
        : (
            a[mid - 1] +
            a[mid]
          ) / 2;
}

function profileKwh(profile, type) {

    let sampleKey =
        type === 'weekend'
            ? 'home_weekend_samples'
            : 'home_weekday_samples';

    let samples =
        sampleMatrix(
            profile[sampleKey]
        );

    return Array.from(
        { length: 96 },
        (_, i) => {

            let quarterSamples =
                samples[i] || [];

            /*
             * Do not show a quarter as "learned" until
             * it meets the same >=4 sample threshold
             * used by the EMS.
             */
            if (
                quarterSamples.length < 4
            ) {
                return null;
            }

            let med =
                medianValues(
                    quarterSamples
                );

            return (
                med !== null &&
                Number.isFinite(med)
            )
                ? med
                : null;
        }
    );
}

function retainedCounts(profile, type) {
    let key = type === 'weekend' ? 'home_weekend_samples' : 'home_weekday_samples';
    let m = sampleMatrix(profile[key]);
    return m.map(x => x.length);
}

function totalCounts(profile, type) {
    let key = type === 'weekend' ? 'home_weekend' : 'home_weekday';
    let counts = profile && profile.counts && Array.isArray(profile.counts[key])
        ? profile.counts[key]
        : [];
    return a96(counts, 0).map(v => Math.max(0, Math.round(v)));
}

function coverageSummary(profile) {
    let wd = retainedCounts(profile, 'weekday');
    let we = retainedCounts(profile, 'weekend');
    return {
        weekday_learned_quarters: wd.filter(v => v >= 4).length,
        weekend_learned_quarters: we.filter(v => v >= 4).length,
        weekday_retained_samples: wd.reduce((a,b) => a+b, 0),
        weekend_retained_samples: we.reduce((a,b) => a+b, 0),
        last_update: n(profile.last_update, 0),
        last_update_text: String(profile.last_update_text || '')
    };
}

function fmtTs(ts) {
    ts = Number(ts);
    if (!Number.isFinite(ts) || ts <= 0) return '--';
    try { return new Date(ts).toLocaleString(); }
    catch (e) { return '--'; }
}

let now = new Date();
let q = now.getHours() * 4 + Math.floor(now.getMinutes() / 15);
let isWeekend = now.getDay() === 0 || now.getDay() === 6;
let dayType = isWeekend ? 'weekend' : 'weekday';

let settings = flow.get('ems_settings') || {};
let profileRoot = flow.get('ems_learning_profile') || {};
let activeBucket = flow.get('ems_learning_active_bucket') ||
    (settings.ems_learning_holiday === true ? 'holiday' : 'normal');

let normalProfile = profileOf(profileRoot, 'normal');
let holidayProfile = profileOf(profileRoot, 'holiday');
let activeProfile = profileOf(profileRoot, activeBucket);

let labels = Array.from({ length: 96 }, (_, i) => quarterLabel(i));

let forecastKwh = a96(flow.get('ems_home_forecast_kwh_quarters_today'), NaN)
    .map(v => Number.isFinite(v) && v >= 0 ? v : null);
let forecastW = a96(flow.get('ems_home_forecast_quarters_today'), NaN)
    .map(v => Number.isFinite(v) && v >= 0 ? v : null);
let forecastCounts = a96(flow.get('ems_home_forecast_sample_counts_today'), 0)
    .map(v => Math.max(0, Math.round(v)));
let forecastSource = a96(flow.get('ems_home_forecast_source_quarters_today'), null)
    .map(v => v == null ? 'unknown' : String(v));

let sourceCounts = {};
for (let s of forecastSource) sourceCounts[s] = (sourceCounts[s] || 0) + 1;

let forecastTotalKwh = forecastKwh.reduce((sum, v) => sum + (Number.isFinite(v) ? v : 0), 0);

let weekdayKwh = profileKwh(activeProfile, 'weekday');
let weekendKwh = profileKwh(activeProfile, 'weekend');
let weekdayRetained = retainedCounts(activeProfile, 'weekday');
let weekendRetained = retainedCounts(activeProfile, 'weekend');
let weekdayTotal = totalCounts(activeProfile, 'weekday');
let weekendTotal = totalCounts(activeProfile, 'weekend');

let currentSampleKey = isWeekend ? 'home_weekend_samples' : 'home_weekday_samples';
let currentSamples = sampleMatrix(activeProfile[currentSampleKey])[q] || [];

let pvRaw = flow.get('pv_forecast_quarters_today') || flow.get('forecast_pv_quarter_array') || [];
let pvCorrected = flow.get('ems_pv_forecast_corrected_quarters_today') || [];
let pvExportable = flow.get('ems_exportable_pv_forecast_quarters_today') || [];
let pvFactor = a96(activeProfile.pv_factor, 1.0).map(v => Math.max(0, v));
let pvFactorCounts = activeProfile.counts && Array.isArray(activeProfile.counts.pv_factor)
    ? a96(activeProfile.counts.pv_factor, 0).map(v => Math.max(0, Math.round(v)))
    : Array(96).fill(0);

let lastRecord = flow.get('ems_consumption_history_last_record') || {};
let realValid = flow.get('P_Home_Consumption_real_valid') === true;
let realHomeW = flow.get('P_Home_Consumption_real');
let invalidReasons = flow.get('P_Home_Consumption_real_invalid_reasons');
if (!Array.isArray(invalidReasons)) invalidReasons = [];

let planner = flow.get('winter_battery_plan') || {};

msg.payload = {
    updated: Date.now(),
    updated_text: new Date().toLocaleString('nl-BE'),
    labels,
    current_quarter: q,
    current_quarter_text: quarterLabel(q),
    active_bucket: activeBucket,
    holiday_mode: settings.ems_learning_holiday === true,
    day_type: dayType,

    live: {
        valid: realValid,
        home_w: realValid && Number.isFinite(Number(realHomeW)) ? Number(realHomeW) : null,
        invalid_reasons: invalidReasons,
        last_valid_text: fmtTs(flow.get('P_Home_Consumption_real_last_valid_ts'))
    },

    learning: {
        last_success_text: fmtTs(flow.get('ems_learning_last_success_ts')),
        restored_text: fmtTs(flow.get('ems_learning_restored_ts')),
        active_profile_last_update: activeProfile.last_update_text || fmtTs(activeProfile.last_update),
        normal: coverageSummary(normalProfile),
        holiday: coverageSummary(holidayProfile),
        forecast_total_kwh: Math.round(forecastTotalKwh * 100) / 100,
        source_counts: sourceCounts,
        current_source: forecastSource[q] || 'unknown',
        current_forecast_kwh: forecastKwh[q],
        current_forecast_w: forecastW[q],
        current_forecast_samples: forecastCounts[q],
        current_retained_samples: currentSamples
    },

    last_record: {
        available: !!lastRecord.date,
        date: lastRecord.date || '--',
        quarter_start: lastRecord.quarter_start || '--',
        day_type: lastRecord.day_type || '--',
        holiday_mode: lastRecord.holiday_mode === true,
        valid_home: lastRecord.valid_home === true,
        coverage: Number.isFinite(Number(lastRecord.coverage)) ? Number(lastRecord.coverage) : null,
        samples: n(lastRecord.samples, 0),
        home_kwh: Number.isFinite(Number(lastRecord.home_kwh)) ? Number(lastRecord.home_kwh) : null,
        pv_kwh: Number.isFinite(Number(lastRecord.pv_kwh)) ? Number(lastRecord.pv_kwh) : null,
        ev_kwh: Number.isFinite(Number(lastRecord.ev_kwh)) ? Number(lastRecord.ev_kwh) : null,
        pv_unrestricted_coverage: Number.isFinite(Number(lastRecord.pv_unrestricted_coverage)) ? Number(lastRecord.pv_unrestricted_coverage) : null
    },

    home: {
        forecast_kwh: forecastKwh,
        weekday_kwh: weekdayKwh,
        weekend_kwh: weekendKwh,
        weekday_retained: weekdayRetained,
        weekend_retained: weekendRetained,
        weekday_total: weekdayTotal,
        weekend_total: weekendTotal,
        forecast_source: forecastSource
    },

    pv: {
        raw_kw: a96(pvRaw, 0).map(v => v / 1000),
        corrected_kw: a96(pvCorrected, 0).map(v => v / 1000),
        exportable_kw: a96(pvExportable, 0).map(v => v / 1000),
        factor: pvFactor,
        factor_counts: pvFactorCounts,
        learned_quarters: pvFactorCounts.filter(v => v > 0).length
    },

    planner: {
        available: planner && typeof planner === 'object' && Object.keys(planner).length > 0,
        mode: planner.mode || '--',
        status: planner.status || '--',
        horizon_quarters: n(planner.horizonQuarters, 0),
        horizon_end: planner.horizonEndText || '--',
        highest_future_price: Number.isFinite(Number(planner.highestFuturePrice)) ? Number(planner.highestFuturePrice) : null,
        highest_future_time: planner.highestFutureTime || '--',
        next_lower_price: Number.isFinite(Number(planner.nextLowerPrice)) ? Number(planner.nextLowerPrice) : null,
        next_lower_time: planner.nextLowerTime || '--',
        protected_demand_kwh: Number.isFinite(Number(planner.protectedDemandKwh)) ? Number(planner.protectedDemandKwh) : null,
        required_kwh: Number.isFinite(Number(planner.requiredKwh)) ? Number(planner.requiredKwh) : null,
        charge_now: planner.chargeNow === true,
        hold_now: planner.holdNow === true
    }
};

return msg;
