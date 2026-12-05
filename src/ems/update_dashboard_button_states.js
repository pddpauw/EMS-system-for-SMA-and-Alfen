// Node-RED function node "Update dashboard button states" (id 5a24315d6c2776e8)
let s = flow.get('ems_settings') || {};

let priceValid = flow.get('price_data_valid') !== false;
let evConnected = flow.get('EV_Connected') === true;

if (s.forecast_based === undefined) s.forecast_based = false;
if (s.forecast_ev_enabled === undefined) s.forecast_ev_enabled = false;
if (s.forecast_ev_kwh === undefined) s.forecast_ev_kwh = 10;
if (s.ems_learning_holiday === undefined) s.ems_learning_holiday = false;
if (s.ev_timer_schedule_active === undefined) s.ev_timer_schedule_active = false;
if (
    s.winter_battery_threshold === undefined ||
    !isFinite(Number(s.winter_battery_threshold))
) {
    s.winter_battery_threshold = 0;
}

if (
    s.winter_battery_price_mode !== 'ABSOLUTE' &&
    s.winter_battery_price_mode !== 'RELATIVE'
) {
    s.winter_battery_price_mode = 'ABSOLUTE';
}

if (
    s.winter_battery_delta === undefined ||
    !isFinite(Number(s.winter_battery_delta))
) {
    s.winter_battery_delta = 5;
}

if (s.battery_ev_support_enabled === undefined) {
    s.battery_ev_support_enabled = false;
}

if (
    s.battery_ev_support_max_kw === undefined ||
    !isFinite(Number(s.battery_ev_support_max_kw))
) {
    s.battery_ev_support_max_kw = 3;
}

let summerActive = s.ems_mode === 'SUMMER';
let winterActive = s.ems_mode === 'WINTER' && !['SMART', 'SMA', 'MANUAL'].includes(s.battery_operating_mode);
let solarManual = s.solar_mode === 'MANUAL';

let userDisabledThisConnection =
    flow.get('EV_user_disabled_this_connection') === true;

let evEnabledDisplay =
    evConnected &&
    s.ev_enabled === true &&
    !userDisabledThisConnection;

/*
 * One single source of truth for Manual EV.
 *
 * The switch and slider must always use exactly this same state.
 */
let evManualDisplay =
    evEnabledDisplay &&
    s.ev_manual === true;

let evTimerDisplay =
    evEnabledDisplay &&
    s.ev_timer === true;

let evSolarDisplay =
    evEnabledDisplay &&
    s.ev_solar === true;

let forecastAllowed = false; // legacy forecast switches removed from dashboard
let forecastActive = forecastAllowed && !!s.forecast_based;

let dash = flow.get('ems_decision_dashboard') || {};

let solarTarget = flow.get('ems_solar_target_kw');

if (solarTarget === undefined || solarTarget === null || isNaN(Number(solarTarget))) {
    solarTarget = dash.solarTargetKw;
}

if (solarTarget === undefined || solarTarget === null || isNaN(Number(solarTarget))) {
    solarTarget = s.solar_kw || 10;
}

solarTarget = Number(solarTarget);

function btn(active, label, enabled = true, activeBg = "green") {
    return {
        enabled: !!enabled,
        label,
        background: active ? activeBg : "grey",
        color: "white"
    };
}

// v1/v2 status colours (display only): the selected M button is green only when
// the battery actually does what was chosen. Source: Batterij status-presenter.
const batteryUiState = flow.get('ems_battery_ui_state_v1') || {};
const batteryUiFresh = Date.now() - (Number(batteryUiState.ts) || 0) < 15000 &&
    batteryUiState.mode === 'MANUAL';
const UI_LEVEL_BG = { ok: 'green', info: 'green', pause: '#c99400', transit: '#c99400',
    stale: '#7a8395', warn: '#e07b00', error: '#b42318' };
const UI_LEVEL_MARK = { pause: ' ⏸', transit: ' ⏳', stale: ' ?', warn: ' ⚠', error: ' ⚠' };
// v2: SMART button follows what the battery actually does (same colours as
// the M buttons). MANUAL / SMART buttons turn red on a latched Modbus fault.
// The MANUAL button itself stays green otherwise (its M buttons show detail).
function modeBtn(modeName, label) {
    const active = s.battery_operating_mode === modeName;
    if (active && smartFaultUi) return btn(true, label + ' ⚠', true, UI_LEVEL_BG.error);
    if (modeName !== 'SMART') return btn(active, label);
    const fresh = Date.now() - (Number(batteryUiState.ts) || 0) < 15000 && batteryUiState.mode === 'SMART';
    const lvl = active && fresh ? batteryUiState.level : 'ok';
    return btn(active, label + (active ? (UI_LEVEL_MARK[lvl] || '') : ''), true, UI_LEVEL_BG[lvl] || 'green');
}
function manualBtn(actionName, label) {
    const active = futureManual && !smartFaultUi && s.future_manual_action === actionName;
    const lvl = active && batteryUiFresh && batteryUiState.action === actionName
        ? batteryUiState.level : 'ok';
    return btn(active, label + (active ? (UI_LEVEL_MARK[lvl] || '') : ''),
        futureManual && !smartFaultUi, UI_LEVEL_BG[lvl] || 'green');
}

function sw(value, enabled = true) {
    enabled = !!enabled;

    return {
        payload: !!value,
        enabled,
        ui_control: {
            enabled
        }
    };
}

function slider(value, enabled = true) {
    enabled = !!enabled;

    let numericValue = Number(value);

    if (!Number.isFinite(numericValue)) {
        numericValue = 4.2;
    }

    return {
        payload: numericValue,
        enabled,
        ui_control: {
            enabled
        }
    };
}

if (!['SMART', 'SMA', 'MANUAL'].includes(s.battery_operating_mode)) s.battery_operating_mode = 'LEGACY';
if (!['AUTO', 'HOLD', 'CHARGE', 'DISCHARGE'].includes(s.future_manual_action))
    s.future_manual_action = 'AUTO';
const futureManual = s.battery_operating_mode === 'MANUAL';

// SMART dashboard status
const smartRouteUi =
    flow.get('ems_unified_battery_route_v3') || {};

// Single source of truth for actual Modbus fault
const smartFaultUi =
    flow.get('ems_writer_fault_latched') === true;

// Check freshness of router status
const smartRouteTsUi = Number(smartRouteUi.updatedTs);

const smartRouteFreshUi =
    Number.isFinite(smartRouteTsUi) &&
    smartRouteTsUi > 0 &&
    Date.now() >= smartRouteTsUi &&
    Date.now() - smartRouteTsUi < 15000;

// SMART LIVE only when current router confirms it
const smartLiveUi =
    s.battery_operating_mode === 'SMART' &&
    !smartFaultUi &&
    smartRouteFreshUi &&
    smartRouteUi.mode === 'SMART' &&
    smartRouteUi.smartLiveArmed === true &&
    smartRouteUi.smartPilot?.authorisedNow === true;

return [
    btn(s.ems_mode === 'SUMMER', 'SUMMER (LIVE)'),
    btn(s.ems_mode === 'WINTER', 'WINTER (LIVE)'),
    btn(s.ems_mode === 'SMA', 'SMA (LIVE)'),

    btn(s.battery_mode === 'AUTO', 'BAT AUTO'),
    btn(s.battery_mode === 'HOLD', 'BAT HOLD'),
    btn(s.battery_mode === 'CHARGE', 'BAT CHARGE'),

    btn(s.solar_mode === 'AUTO', 'PV AUTO', true),
    btn(s.solar_mode === 'MANUAL', 'PV HANDMATIG', true),

    slider(solarManual ? s.solar_kw : solarTarget, solarManual),

    sw(evEnabledDisplay, evConnected),
    sw(
        evManualDisplay,
        evEnabledDisplay
    ),

    slider(
        s.ev_manual_kw,
        evManualDisplay
    ),

    sw(evTimerDisplay, evEnabledDisplay),
    sw(evSolarDisplay, evEnabledDisplay),

    slider(s.ev_timer_kw, evEnabledDisplay && evTimerDisplay),
    slider(s.ev_timer_minutes, evEnabledDisplay && evTimerDisplay),

    slider(s.winter_threshold, true),
    slider(s.winter_ev_kw, true),

    {
        payload: priceValid ? 'Prijsgegevens OK' : 'PRIJSGEGEVENS ONGELDIG – prijsfuncties gepauzeerd',
        color: priceValid ? 'green' : 'red'
    },

    sw(forecastActive, forecastAllowed),
    sw(s.forecast_ev_enabled, forecastActive),
    slider(s.forecast_ev_kwh || 10, forecastActive && !!s.forecast_ev_enabled),
    sw(s.ems_learning_holiday, true),
    sw(s.battery_ev_support_enabled, true),

    slider(
        s.battery_ev_support_max_kw,
        !!s.battery_ev_support_enabled
    ),
    slider(
        s.winter_battery_threshold,
        winterActive
    ),

    {
        payload:
            winterActive
                ? (
                    dash.winterBatteryStatus ||
                    'Not charging'
                )
                : 'WINTER battery logic inactive',

        color:
            !winterActive
                ? 'grey'
                : dash.winterBatteryChargingNow
                    ? 'green'
                    : dash.winterBatteryPostponed
                        ? 'orange'
                        : 'black'
    },

    btn(
        s.winter_battery_price_mode === 'ABSOLUTE',
        'ABSOLUTE',
        winterActive
    ),

    btn(
        s.winter_battery_price_mode === 'RELATIVE',
        'DELTA VS FUTURE',
        winterActive
    ),

    slider(
        s.winter_battery_delta,
        winterActive
    ),

    {
        payload:
            !winterActive
                ? 'WINTER battery logic inactive'
                : (
                    dash.winterBatteryPlan &&
                    dash.winterBatteryPlan.horizonQuarters > 0
                )
                    ? (
                        `Known to ${dash.winterBatteryPlan.horizonEndText || '--'}` +
                        (
                            dash.winterBatteryPlan.highestFuturePrice !== null &&
                                dash.winterBatteryPlan.highestFuturePrice !== undefined
                                ? ` | peak ${Number(dash.winterBatteryPlan.highestFuturePrice).toFixed(2)} c/kWh @ ${dash.winterBatteryPlan.highestFutureTime}`
                                : ''
                        ) +
                        (
                            dash.winterBatteryPlan.nextLowerPrice !== null &&
                                dash.winterBatteryPlan.nextLowerPrice !== undefined
                                ? ` | next lower ${Number(dash.winterBatteryPlan.nextLowerPrice).toFixed(2)} @ ${dash.winterBatteryPlan.nextLowerTime}`
                                : ' | no lower known price'
                        ) +
                        (
                            Number(dash.winterBatteryPlan.protectedDemandKwh) > 0
                                ? ` | protect ${Number(dash.winterBatteryPlan.protectedDemandKwh).toFixed(2)} kWh`
                                : ''
                        )
                    )
                    : 'No rolling price horizon available',

        color:
            !winterActive
                ? 'grey'
                : 'black'
    },
    modeBtn('SMART',
        s.battery_operating_mode === 'SMART' && smartFaultUi
            ? 'SMART FOUT'
            : smartLiveUi
                ? 'SMART ACTIEF'
                : 'SMART'
    ),
    btn(s.battery_operating_mode === 'SMA', 'SMA'),
    modeBtn('MANUAL',
        smartFaultUi && futureManual ? 'HANDMATIG FOUT' : 'HANDMATIG'),
    // Manual action highlighting is meaningful ONLY when MANUAL is selected.
    // SMA/SMART must not show a green M AUTO button.
    manualBtn('AUTO', 'AUTO'),
    manualBtn('HOLD', 'STAND-BY'),
    manualBtn('CHARGE', 'LADEN'),
    slider(Number(s.future_manual_kw) || 3,
        futureManual && !smartFaultUi && ['CHARGE', 'DISCHARGE'].includes(s.future_manual_action)),
    // Keep a label visible even when DISCHARGE is disabled.
    // Avoid msg.ui_control on ui_button: in this setup it suppressed
    // rendering of the dynamic label. No payload: never simulate a click.
    {
        label: smartFaultUi && futureManual ? 'ONTLAADTEST FOUT' : 'ONTLAADTEST',
        enabled: futureManual && !smartFaultUi,
        // Only highlight a verified active MANUAL discharge; orange does NOT
        // mean that the test action is merely available to press.
        background: futureManual && !smartFaultUi &&
            s.future_manual_action === 'DISCHARGE' &&
            flow.get('ems_manual_discharge_test_v1')?.armed === true &&
            smartRouteFreshUi && smartRouteUi.mode === 'MANUAL' &&
            smartRouteUi.actualControl === 'DISCHARGE'
                ? '#c56b14' : 'grey',
        color: 'white'
    }
];


