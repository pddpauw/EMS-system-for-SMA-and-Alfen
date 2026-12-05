// Node-RED function node "HomeConsumption Calculator (v27 avg)" (id 4d4945227db6df61)
/*
 * Home Consumption Calculator - context only
 *
 * Grid:
 *   P_Grid > 0 = import
 *   P_Grid < 0 = export
 *
 * Battery:
 *   P_Batt > 0 = discharge
 *   P_Batt < 0 = charge
 *
 * PV:
 *   P_PV > 0 = generation
 *
 * Normal calculation:
 *
 *   Total load = PV + Grid + Battery
 *   Home load  = Total load - EV
 *
 * IMPORTANT:
 * If battery-power Modbus is stale, P_Batt must not blindly be treated
 * as a valid 0 W reading.
 *
 * If the EMS is explicitly controlling the battery (CHARGE/HOLD/DISCHARGE),
 * the EMS battery target is used as temporary fallback.
 *
 * If battery mode is AUTO and battery power is stale, actual battery power
 * is unknowable from PV/Grid alone. In that case preserve the last credible
 * Home consumption value for a limited period instead of inventing a large
 * Home load.
 */

function n(value, fallback = 0) {
    value = Number(value);
    return Number.isFinite(value) ? value : fallback;
}

function clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
}

const now = Date.now();

const BATTERY_POWER_FRESH_MS = 45000;
const GRID_POWER_FRESH_MS = 15000;
const PV_POWER_FRESH_MS = 15000;
const EV_POWER_FRESH_MS = 20000;
const HOME_STALE_FALLBACK_MAX_MS = 30 * 60 * 1000;

// ----------------------------------------------------
// Grid
// ----------------------------------------------------

let P_Grid = n(flow.get("P_Grid"));
let P1_Grid = n(flow.get("P1_Grid"));
let P2_Grid = n(flow.get("P2_Grid"));
let P3_Grid = n(flow.get("P3_Grid"));

let gridReadTs =
    n(flow.get("diag_grid_read_ts"), 0);

let gridPowerFresh =
    gridReadTs > 0 &&
    now - gridReadTs < GRID_POWER_FRESH_MS;

// ----------------------------------------------------
// PV
// ----------------------------------------------------

let P_PV = Math.max(0, n(flow.get("P_PV")));
let P1_PV = Math.max(0, n(flow.get("P1_PV")));
let P2_PV = Math.max(0, n(flow.get("P2_PV")));
let P3_PV = Math.max(0, n(flow.get("P3_PV")));

let pvReadTs =
    n(flow.get("diag_pv_read_ts"), 0);

let pvPowerFresh =
    pvReadTs > 0 &&
    now - pvReadTs < PV_POWER_FRESH_MS;

// ----------------------------------------------------
// Battery measured values
// ----------------------------------------------------

let P_Batt_measured = n(flow.get("P_Batt"));
let P1_Batt_measured =
    n(flow.get("P1_Batt"), P_Batt_measured);

let P2_Batt_measured = n(flow.get("P2_Batt"));
let P3_Batt_measured = n(flow.get("P3_Batt"));

let batteryPowerReadTs =
    n(flow.get("diag_battery_power_read_ts"), 0);

let batteryPowerFresh =
    batteryPowerReadTs > 0 &&
    now - batteryPowerReadTs < BATTERY_POWER_FRESH_MS;

let batteryControl =
    flow.get("ems_battery_control") || "AUTO";

let batteryTargetW =
    n(flow.get("ems_battery_target_w"), 0);

let batteryPowerEstimated = false;

let P_Batt = P_Batt_measured;
let P1_Batt = P1_Batt_measured;
let P2_Batt = P2_Batt_measured;
let P3_Batt = P3_Batt_measured;

/*
 * If Modbus is stale but EMS is explicitly controlling the battery,
 * use the requested target as temporary estimate.
 *
 * Sign convention is identical:
 *
 *   > 0 discharge
 *   < 0 charge
 */
// A commanded battery target is NOT measured battery power. Keep the last
// physical reading for diagnostics but flag it as stale; never substitute a
// -5000W request as if the inverter had executed -5000W.
if (!batteryPowerFresh) {
    batteryPowerEstimated = true;
}

flow.set(
    "P_Batt_effective_for_home",
    P_Batt
);

flow.set(
    "P_Batt_effective_is_estimated",
    batteryPowerEstimated
);

flow.set(
    "P_Batt_power_fresh_for_home",
    batteryPowerFresh
);

// ----------------------------------------------------
// Actual EV power
// ----------------------------------------------------

let evConnected =
    flow.get("EV_Connected") === true;

let alfenPowerLastGood =
    n(flow.get("alfen_actual_power_last_good"));

let alfenPowerFresh =
    alfenPowerLastGood > 0 &&
    now - alfenPowerLastGood < EV_POWER_FRESH_MS;

// Source: real Alfen power first; if it is stale, infer only from
// recently PHYSICALLY MEASURED Alfen phase currents, never commanded amps.
let alfenCurrentLastGoodEarly = n(flow.get('alfen_actual_current_last_good'), 0);
let alfenCurrentFreshEarly = alfenCurrentLastGoodEarly > 0 &&
    alfenCurrentLastGoodEarly <= now &&
    now - alfenCurrentLastGoodEarly <= EV_POWER_FRESH_MS;
const phaseU = [1, 2, 3].map(i => clamp(n(flow.get('U' + i), 230), 180, 260));
const actualPhaseA = [1, 2, 3].map(i => Number(flow.get('Actual_I' + i + '_EV')));
const currentsVerified = alfenCurrentFreshEarly &&
    actualPhaseA.every(x => Number.isFinite(x) && x >= 0 && x <= 80);
const estimatedByI = currentsVerified
    ? actualPhaseA.reduce((sum, amp, i) => sum + amp * phaseU[i], 0) : null;
const observedCurrentPowerW = estimatedByI !== null && estimatedByI <= 30000
    ? estimatedByI : null;
const stateTs = Number(flow.get('smart_ev_state_last_good_ts'));
const stateVerified = Number.isFinite(stateTs) && stateTs > 0 &&
    stateTs <= now && now - stateTs <= 20000 &&
    flow.get('smart_ev_state_connected') === evConnected;
const confirmedIdle = evConnected && stateVerified &&
    flow.get('smart_ev_state_charging') === false &&
    Number(flow.get('ems_ev_a_target') || 0) <= 0 &&
    Number(flow.get('ems_ev_kw_target') || 0) <= 0;
let evSource = !evConnected && stateVerified ? 'VERIFIED_UNPLUGGED' : 'UNAVAILABLE';
let P_EV = null;
if (!evConnected && stateVerified) { P_EV = 0; }
else if (confirmedIdle) { P_EV = 0; evSource = 'VERIFIED_IDLE'; }
else if (evConnected && stateVerified && alfenPowerFresh) {
    P_EV = Math.max(0, n(flow.get('Actual_P_EV')));
    // When two recent PHYSICAL sensors disagree, select the larger demand
    // for conservative EV accounting, but retain diagnostic source.
    if (observedCurrentPowerW !== null && observedCurrentPowerW > P_EV + 700) {
        P_EV = observedCurrentPowerW; evSource = 'CURRENT_CROSSCHECK_HIGHER';
    } else evSource = 'ALFEN_REAL_POWER';
}
else if (evConnected && stateVerified && observedCurrentPowerW !== null) {
    P_EV = observedCurrentPowerW;
    evSource = 'MEASURED_CURRENTS_ESTIMATE';
}
const evOperationalFresh = P_EV !== null;
flow.set('home_consumption_ev_data_stale', !evOperationalFresh);
flow.set('ems_ev_power_calculated_w', P_EV);
flow.set('ems_ev_power_calculated_source', evSource);

// ----------------------------------------------------
// REAL measured Home consumption for historical learning
// ----------------------------------------------------
/*
 * This signal is deliberately stricter than the operational Home value.
 *
 * Historical learning is allowed ONLY when the underlying measurements
 * are genuinely fresh. No battery target fallback, stale Home fallback
 * or other estimate is accepted here.
 *
 * If the EV is connected but Alfen power polling is intentionally idle
 * because the EV is not charging/requested, EV power is explicitly 0 W
 * and no fresh Alfen power sample is required.
 */
let alfenSmartReadActive =
    flow.get("alfen_smart_read_active") === true;

// Learning requires REAL EV power, not current-based estimates.
// Connected idle is zero only with a FRESH verified physical status.
let evPowerRealFresh =
    (!evConnected && stateVerified) ||
    confirmedIdle ||
    (evConnected && stateVerified && alfenPowerFresh &&
        evSource === 'ALFEN_REAL_POWER');

let realHomeInvalidReasons = [];

if (!gridPowerFresh) {
    realHomeInvalidReasons.push("grid_stale");
}

if (!pvPowerFresh) {
    realHomeInvalidReasons.push("pv_stale");
}

if (!batteryPowerFresh) {
    realHomeInvalidReasons.push("battery_stale");
}

if (!evPowerRealFresh) {
    realHomeInvalidReasons.push("ev_stale");
}

// Devices are not sampled atomically. Exclude the first 20 seconds after
// a large physical battery-power change from historical consumption learning.
const priorBatteryW = flow.get('ems_last_battery_physical_w_v336');
let lastBatterySlewTs = Number(flow.get('ems_battery_last_large_step_ts_v336') || 0);
if (typeof priorBatteryW === 'number' && Number.isFinite(priorBatteryW) &&
    Math.abs(P_Batt_measured - priorBatteryW) > 900) {
    lastBatterySlewTs = now;
    flow.set('ems_battery_last_large_step_ts_v336', now);
}
flow.set('ems_last_battery_physical_w_v336', P_Batt_measured);
const batterySwitching = batteryPowerFresh && lastBatterySlewTs > 0 &&
    now >= lastBatterySlewTs && now - lastBatterySlewTs < 20000;
if (batterySwitching) realHomeInvalidReasons.push('battery_transition_async');
let realHomeValid =
    gridPowerFresh &&
    pvPowerFresh &&
    batteryPowerFresh &&
    evPowerRealFresh && !batterySwitching;

let P_Home_Consumption_real = null;

if (realHomeValid) {
    P_Home_Consumption_real =
        Math.max(
            0,
            P_PV +
            P_Grid +
            P_Batt_measured -
            (P_EV ?? 0)
        );

    flow.set(
        "P_Home_Consumption_real_last_valid_ts",
        now
    );
}

flow.set(
    "P_Home_Consumption_real",
    realHomeValid
        ? P_Home_Consumption_real
        : null
);

flow.set(
    "P_Home_Consumption_real_valid",
    realHomeValid
);

flow.set(
    "P_Home_Consumption_real_sample_ts",
    now
);

flow.set(
    "P_Home_Consumption_real_invalid_reasons",
    realHomeInvalidReasons
);

// ----------------------------------------------------
// Total consumption
// ----------------------------------------------------

let P_Total_Load =
    P_PV +
    P_Grid +
    P_Batt;

let P1_Total_Load =
    P1_PV +
    P1_Grid +
    P1_Batt;

let P2_Total_Load =
    P2_PV +
    P2_Grid +
    P2_Batt;

let P3_Total_Load =
    P3_PV +
    P3_Grid +
    P3_Batt;

// ----------------------------------------------------
// Home consumption
// ----------------------------------------------------

let P_Home_Consumption;

if (
    evOperationalFresh && batteryPowerFresh
) {
    /*
     * Battery power is known:
     * - fresh Modbus measurement, or
     * - explicit EMS target fallback.
     */
    P_Home_Consumption =
        Math.max(
            0,
            P_Total_Load - (P_EV ?? 0)
        );

    flow.set(
        "home_consumption_battery_data_stale",
        false
    );
}
else {
    /*
     * Battery is AUTO and actual battery power is stale.
     *
     * We cannot distinguish:
     *
     *   Home consumption
     *
     * from
     *
     *   Home consumption + battery charging
     *
     * using only PV and Grid.
     *
     * Therefore preserve last credible Home value temporarily.
     */
    let lastValidHome =
        n(
            flow.get(
                "P_Home_Consumption_last_valid"
            ),
            0
        );

    let lastValidHomeTs =
        n(
            flow.get(
                "P_Home_Consumption_last_valid_seen"
            ),
            0
        );

    let lastHomeFreshEnough =
        lastValidHomeTs > 0 &&
        now - lastValidHomeTs <
        HOME_STALE_FALLBACK_MAX_MS;

    if (
        lastHomeFreshEnough &&
        lastValidHome > 0
    ) {
        P_Home_Consumption =
            lastValidHome;
    }
    else {
        /*
         * Better to report unknown/zero than invent a huge house load.
         */
        P_Home_Consumption = 0;
    }

    flow.set(
        "home_consumption_battery_data_stale",
        !batteryPowerFresh
    );
}

// ----------------------------------------------------
// Per-phase EV power
// ----------------------------------------------------

let Actual_I1_EV = 0;
let Actual_I2_EV = 0;
let Actual_I3_EV = 0;

let alfenCurrentLastGood =
    n(flow.get("alfen_actual_current_last_good"));

let alfenCurrentFresh =
    alfenCurrentLastGood > 0 &&
    now - alfenCurrentLastGood < 20000;

if (evConnected && alfenCurrentFresh) {
    Actual_I1_EV = Math.max(
        0,
        n(flow.get("Actual_I1_EV"))
    );

    Actual_I2_EV = Math.max(
        0,
        n(flow.get("Actual_I2_EV"))
    );

    Actual_I3_EV = Math.max(
        0,
        n(flow.get("Actual_I3_EV"))
    );
}

let U1 =
    clamp(
        n(flow.get("U1"), 230),
        180,
        260
    );

let U2 =
    clamp(
        n(flow.get("U2"), 230),
        180,
        260
    );

let U3 =
    clamp(
        n(flow.get("U3"), 230),
        180,
        260
    );

let P1_EV =
    Actual_I1_EV * U1;

let P2_EV =
    Actual_I2_EV * U2;

let P3_EV =
    Actual_I3_EV * U3;

if (
    P_EV > 100 &&
    P1_EV + P2_EV + P3_EV < 100
) {
    P1_EV = P_EV / 3;
    P2_EV = P_EV / 3;
    P3_EV = P_EV / 3;
}

let P1_Home_Consumption =
    Math.max(
        0,
        P1_Total_Load - P1_EV
    );

let P2_Home_Consumption =
    Math.max(
        0,
        P2_Total_Load - P2_EV
    );

let P3_Home_Consumption =
    Math.max(
        0,
        P3_Total_Load - P3_EV
    );

/*
 * If battery data is stale in AUTO mode, phase Home values are
 * equally unreliable. Keep the total Home value authoritative.
 */
if (
    !batteryPowerFresh &&
    batteryControl === "AUTO"
) {
    P1_Home_Consumption =
        P_Home_Consumption;

    P2_Home_Consumption = 0;
    P3_Home_Consumption = 0;
}

// ----------------------------------------------------
// Store last credible Home value
// ----------------------------------------------------

if (
    batteryPowerFresh && evOperationalFresh &&
    P_Home_Consumption > 300 &&
    P_Home_Consumption < 30000
) {
    flow.set(
        "P_Home_Consumption_last_valid",
        P_Home_Consumption
    );

    flow.set(
        "P_Home_Consumption_last_valid_seen",
        now
    );
}

// ----------------------------------------------------
// Four-sample moving average
// ----------------------------------------------------

let history =
    flow.get(
        "P_Home_Consumption_hist_pre"
    );

if (!Array.isArray(history)) {
    history = [];
}

history.push(P_Home_Consumption);

while (history.length > 4) {
    history.shift();
}

flow.set(
    "P_Home_Consumption_hist_pre",
    history
);

P_Home_Consumption =
    Math.round(
        history.reduce(
            (total, value) =>
                total + value,
            0
        ) / history.length
    );

// ----------------------------------------------------
// Home currents
// ----------------------------------------------------

let I1_PV =
    n(flow.get("I1_PV"));

let I2_PV =
    n(flow.get("I2_PV"));

let I3_PV =
    n(flow.get("I3_PV"));

let I1_Grid =
    n(flow.get("I1_Grid"));

let I2_Grid =
    n(flow.get("I2_Grid"));

let I3_Grid =
    n(flow.get("I3_Grid"));

let I1_Batt =
    batteryPowerFresh
        ? n(flow.get("I1_Batt"))
        : (
            batteryControl !== "AUTO"
                ? P_Batt / U1
                : 0
        );

let I2_Batt =
    batteryPowerFresh
        ? n(flow.get("I2_Batt"))
        : 0;

let I3_Batt =
    batteryPowerFresh
        ? n(flow.get("I3_Batt"))
        : 0;

let I1_Home_Consumption =
    Math.max(
        0,
        I1_PV +
        I1_Grid +
        I1_Batt -
        Actual_I1_EV
    );

let I2_Home_Consumption =
    Math.max(
        0,
        I2_PV +
        I2_Grid +
        I2_Batt -
        Actual_I2_EV
    );

let I3_Home_Consumption =
    Math.max(
        0,
        I3_PV +
        I3_Grid +
        I3_Batt -
        Actual_I3_EV
    );

// ----------------------------------------------------
// Store calculated values
// ----------------------------------------------------

flow.set(
    "P_Home_Consumption",
    P_Home_Consumption
);

flow.set(
    "P1_Home_Consumption",
    P1_Home_Consumption
);

flow.set(
    "P2_Home_Consumption",
    P2_Home_Consumption
);

flow.set(
    "P3_Home_Consumption",
    P3_Home_Consumption
);

flow.set(
    "I1_Home",
    I1_Home_Consumption
);

flow.set(
    "I2_Home",
    I2_Home_Consumption
);

flow.set(
    "I3_Home",
    I3_Home_Consumption
);

flow.set(
    "I1_Home_Consumption",
    I1_Home_Consumption
);

flow.set(
    "I2_Home_Consumption",
    I2_Home_Consumption
);

flow.set(
    "I3_Home_Consumption",
    I3_Home_Consumption
);

flow.set(
    "P_Total_Load_Including_EV",
    P_Total_Load
);

flow.set(
    "home_calculation_last_ts",
    now
);

// ----------------------------------------------------
// Output
// ----------------------------------------------------

msg.payload = {
    P_Grid,
    P_PV,

    P_Batt,
    P_Batt_measured,

    batteryPowerFresh,
    batteryPowerEstimated,
    batteryControl,

    P_EV,

    P_Total_Load_Including_EV:
        P_Total_Load,

    P_Home_Consumption,

    P1_Home_Consumption,
    P2_Home_Consumption,
    P3_Home_Consumption,

    I1_Home_Consumption,
    I2_Home_Consumption,
    I3_Home_Consumption,

    /*
     * Strict real-measurement payload for long-term learning.
     * The learning pipeline must use these values, not the operational
     * P_Home_Consumption fallback/smoothed value.
     */
    learning_sample_ts: now,
    real_home_valid: realHomeValid,
    real_home_invalid_reasons: realHomeInvalidReasons,
    real_home_w: realHomeValid
        ? P_Home_Consumption_real
        : null,
    real_pv_w: realHomeValid
        ? P_PV
        : null,
    real_ev_w: realHomeValid
        ? P_EV
        : null,

    grid_power_fresh: gridPowerFresh,
    pv_power_fresh: pvPowerFresh,
    battery_power_fresh: batteryPowerFresh,
    ev_power_fresh: evPowerRealFresh,

    solar_limit_kw:
        n(flow.get("ems_solar_target_kw"), 10)
};

// -----------------------------------------------
// One atomic *display* sample. Control & learning continue to use their
// existing measured/smoothed signals. Never invent zero for unknown EV power.
// P_Grid / P_PV / P_Batt use the samples read on this SAME 5s calculation.
// This guarantees mathematical closure of the display at this timestamp,
// but it is NOT simultaneous physical metering (three devices poll async).
// -----------------------------------------------
const snapshotValid = gridPowerFresh && pvPowerFresh && batteryPowerFresh &&
    evOperationalFresh && stateVerified;
const observedPevW = evOperationalFresh ? P_EV : null;
let evByPhase = null;
if (observedPevW !== null) {
    const weighted = currentsVerified && evConnected
        ? actualPhaseA.map((a,i) => a * phaseU[i]) : [0,0,0];
    const weightTotal = weighted.reduce((a,b) => a+b,0);
    if (observedPevW <= 0.1) evByPhase = [0,0,0];
    else if (weightTotal > 100) evByPhase = weighted.map(w => observedPevW * w / weightTotal);
    // Real power but no physical currents: only total is known. Do not
    // invent 3 phase allocations, show phase Home as unavailable instead.
}
const rawPhases = {
    grid: [P1_Grid, P2_Grid, P3_Grid],
    pv: [P1_PV, P2_PV, P3_PV],
    batt: [P1_Batt_measured, P2_Batt_measured, P3_Batt_measured]
};
const homePhaseInstant = evByPhase === null ? [null,null,null] :
    [0,1,2].map(i => rawPhases.grid[i] + rawPhases.pv[i] + rawPhases.batt[i] - evByPhase[i]);
const rawInstantHome = observedPevW === null ? null :
    P_Grid + P_PV + P_Batt_measured - observedPevW;
const sourceTs = [gridReadTs, pvReadTs, batteryPowerReadTs,
    evSource === 'MEASURED_CURRENTS_ESTIMATE' || evSource === 'CURRENT_CROSSCHECK_HIGHER'
        ? alfenCurrentLastGoodEarly :
        evSource === 'ALFEN_REAL_POWER' ? alfenPowerLastGood : stateTs];
const skewSeconds = (Math.max(...sourceTs) - Math.min(...sourceTs)) / 1000;
const sumGridPhases = rawPhases.grid.reduce((a,b) => a+b,0);
const sumPvPhases = rawPhases.pv.reduce((a,b) => a+b,0);
const sumBattPhases = rawPhases.batt.reduce((a,b) => a+b,0);
const phaseTotalMismatchW = Math.abs(sumGridPhases-P_Grid) +
    Math.abs(sumPvPhases-P_PV) + Math.abs(sumBattPhases-P_Batt_measured);
const phaseHomeMismatchW = homePhaseInstant[0] === null ? null :
    homePhaseInstant.reduce((a,b) => a+b,0) - rawInstantHome;
// Display total is derived from the authoritative total meters. Reconcile
// only the tiny *rounding* residual to L3; large phase discrepancies remain
// prominently flagged instead of silently being hidden.
if (homePhaseInstant[0] !== null && Math.abs(phaseHomeMismatchW) <= 10) {
    homePhaseInstant[2] -= phaseHomeMismatchW;
}
let quality = !snapshotValid ? 'TELEMETRY_UNAVAILABLE' :
    batterySwitching ? 'BATTERY_STEP_METERS_NOT_SYNCHRONIZED' :
    skewSeconds > 8 ? 'ASYNC_SAMPLE_TIMING' :
    (observedPevW > 100 && evByPhase === null) ? 'EV_PHASE_CURRENT_UNKNOWN' :
    phaseTotalMismatchW > 30 ? 'PHASE_TOTAL_MISMATCH' :
    homePhaseInstant.some(v => v < -250) || rawInstantHome < -250
        ? 'UNPHYSICAL_TRANSIENT_CHECK' : 'VALID_MEASURED_SNAPSHOT';
const snap = {
    version:'3.3.6',ts:now,status:quality,valid:snapshotValid,
    detail:`EV ${evSource}; sample skew ${skewSeconds.toFixed(1)}s; phase meter difference ${Math.round(phaseTotalMismatchW)}W`,
    home: {tot: snapshotValid ? rawInstantHome : null,
        l1: snapshotValid ? homePhaseInstant[0] : null,
        l2: snapshotValid ? homePhaseInstant[1] : null,
        l3: snapshotValid ? homePhaseInstant[2] : null,
        smoothTot: P_Home_Consumption},
    grid: {tot:P_Grid,l1:P1_Grid,l2:P2_Grid,l3:P3_Grid,
        i1:n(flow.get('I1_Grid')),i2:n(flow.get('I2_Grid')),i3:n(flow.get('I3_Grid')),
        v1:phaseU[0],v2:phaseU[1],v3:phaseU[2]},
    pv: {tot:P_PV,l1:P1_PV,l2:P2_PV,l3:P3_PV,
        i1:n(flow.get('I1_PV')),i2:n(flow.get('I2_PV')),i3:n(flow.get('I3_PV'))},
    batt: {tot:P_Batt_measured,l1:P1_Batt_measured,l2:P2_Batt_measured,l3:P3_Batt_measured,
        soc:n(flow.get('Battery_Soc')),i1:n(flow.get('I1_Batt')),
        i2:n(flow.get('I2_Batt')),i3:n(flow.get('I3_Batt'))},
    ev:{tot:observedPevW,source:evSource,
        l1:evByPhase?.[0]??null,l2:evByPhase?.[1]??null,l3:evByPhase?.[2]??null},
    age:{gridMs:now-gridReadTs,pvMs:now-pvReadTs,
        batteryMs:now-batteryPowerReadTs,evMs: now - (evSource.includes('CURRENT') ? alfenCurrentLastGoodEarly : alfenPowerLastGood)},
    skewSec:Math.round(skewSeconds*10)/10,phaseTotalMismatchW:Math.round(phaseTotalMismatchW),
    phaseHomeMismatchW:phaseHomeMismatchW===null?null:Math.round(phaseHomeMismatchW)
};
flow.set('ems_energy_display_snapshot_v336',snap);
return msg;
