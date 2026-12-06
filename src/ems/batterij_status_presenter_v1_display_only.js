// Node-RED function node "Batterij status-presenter v1 (display only)" (id bstat_fn_v1)
// =====================================================================
// Batterij status-presenter v1.3 — DISPLAY ONLY (v1.3: tekst voor SMART-teruglevering; v1.1: L1-regeling v3.3.8; v1.2: 2e uitgang = modus-label voor power flow graph)
// Reads the Engine's state from flow context every 2 s and turns it into
// one plain-language status: what you SELECTED, what the EMS COMMANDS and
// what the battery physically DOES (measured).
// Does not change any EMS decision and never sends to Modbus.
// Only flow write: ems_battery_ui_state_v1 (used for the M-button colours).
// Sign convention: P_Batt < 0 = charging, P_Batt > 0 = discharging.
// =====================================================================
const now = Date.now();
const g = (k) => flow.get(k);
const n = (v) => { v = Number(v); return Number.isFinite(v) ? v : null; };
const ageSec = (ts) => { ts = n(ts); return ts && ts > 0 ? Math.max(0, (now - ts) / 1000) : null; };
const kw = (w) => (Math.abs(w) / 1000).toFixed(1).replace('.', ',') + ' kW';

const BATT_STALE_SEC = 40;      // v4.10.7: power is polled every 15 s and a read may wait up to 25 s behind a write (Engine uses 45 s); 15 s flagged every late read
const ENGINE_STALE_SEC = 20;    // Engine runs every 5 s
const SETTLE_SEC = 30;          // time the SMA may take to follow a new command
const IDLE_W = 150;             // |P| below this counts as "0 W / stand-by"

const s = g('ems_settings') || {};
const c = g('ems_consolidated_smart_v1') || {};
const md = g('ems_manual_charge_diagnostic_v336') || {};
const guard = g('ems_manual_execution_guard_v337') || {};

const mode = s.battery_operating_mode || 'LEGACY';
const action = mode === 'MANUAL' ? (s.future_manual_action || 'AUTO') : null;
const route = c.liveRouteStatus || 'ONBEKEND';
const ctrl = c.actual?.batteryControl || 'AUTO';
const reqW = n(c.actual?.batteryPowerW) ?? 0;
const engineAge = ageSec(c.updatedTs);
const faultLatched = c.faultLatched === true || g('ems_writer_fault_latched') === true;

const pBatt = n(g('P_Batt'));
const battAge = ageSec(g('diag_battery_power_read_ts') ?? g('sma_battery_power_modbus_last_good'));
const battFresh = pBatt !== null && battAge !== null && battAge <= BATT_STALE_SEC;
const soc = n(g('Battery_Soc'));
const pEv = n(g('Actual_P_EV'));
const evCharging = g('EV_Charging') === true;

// ---- How long has the current command been in place? -----------------
const cmdKey = ctrl + '|' + (reqW < 0 ? 'NEG' : reqW > 0 ? 'POS' : 'ZERO') + '|' + mode + '|' + action;
let since = context.get('cmdSince') || {};
if (since.key !== cmdKey) since = { key: cmdKey, ts: now };
context.set('cmdSince', since);
const cmdAge = (now - since.ts) / 1000;

// ---- Plain-language text for every Engine route status ---------------
const ROUTE = {
    MANUAL_CHARGE: 'Handmatig laden actief',
    MANUAL_HOLD: 'Handmatig stand-by (0 W)',
    MANUAL_AUTO: 'Handmatig AUTO: de SMA beslist zelf',
    MANUAL_NO_L1_HEADROOM: 'Gepauzeerd: te weinig stroomruimte op fase L1',
    MANUAL_L1_HEADROOM_STABILIZING_HOLD: 'Gepauzeerd: L1-ruimte is terug, 15 s stabiel afwachten',
    MANUAL_PAUSED_DATA_STALE_EXTERNAL_HOLD: 'Gepauzeerd (0 W): metingen tijdelijk niet actueel',
    MANUAL_PAUSED_STALE_TELEMETRY_EXTERNAL_HOLD: 'Gepauzeerd (0 W): metingen tijdelijk niet actueel',
    MANUAL_DATA_STALE_NO_CONFIRMED_802_AUTO: 'Metingen niet actueel en geen bevestigde externe regeling: terugval naar SMA AUTO',
    MANUAL_RECOVERY_STABILIZING_EXTERNAL_HOLD: 'Metingen hersteld: 30 s stabiel afwachten (0 W)',
    MANUAL_RECOVERY_STABILIZING_SMA_AUTO: 'Metingen hersteld: 30 s stabiel afwachten (SMA AUTO)',
    MANUAL_CHARGE_PROTECTIVE_HOLD_WRONG_DIRECTION: 'Beveiliging: batterij ontlaadde tijdens laadopdracht, daarom stand-by',
    MANUAL_CHARGE_HALTED_UNEXPECTED_DISCHARGE: 'Geblokkeerd: batterij bleef ontladen tijdens laadopdracht. Controleer en kies opnieuw LADEN',
    MANUAL_DISCHARGE_TEST: 'Ontlaadtest actief',
    MANUAL_DISCHARGE_TEST_END_AUTO: 'Ontlaadtest beëindigd: SMA AUTO',
    MANUAL_DISCHARGE_SOC_INVALID_AUTO: 'Ontlaadtest gestopt: SoC-meting ongeldig',
    MANUAL_DISCHARGE_TELEMETRY_OR_EV_FAILSAFE_AUTO: 'Ontlaadtest gestopt: metingen of EV-toestand niet veilig',
    MANUAL_DISCHARGE_HOLD_INVALID_SETPOINT: 'Ontlaadtest: ongeldig setpoint, stand-by',
    MODBUS_FAULT_LATCHED_MANUAL_RESET_REQUIRED: 'Modbus-schrijffout vergrendeld: wacht op automatisch herstel of reset',
    WAIT_PREARM_ZERO_ACK: 'Overschakelen naar externe regeling (1/3): 0 W voorbereiden',
    WAIT_EXTERNAL_802_ACK: 'Overschakelen naar externe regeling (2/3): 802 activeren',
    WAIT_POST_ENABLE_ZERO_ACK: 'Overschakelen naar externe regeling (3/3): 0 W bevestigen',
    WAIT_HOLD_ZERO_ACK: 'Wacht op bevestiging 0 W',
    WAIT_AUTO_803_ACK_BEFORE_EV_HOLD: 'Wacht op bevestiging SMA AUTO (803)',
    WAIT_NEUTRAL_BEFORE_DISCHARGE: 'Wacht tot de batterij op 0 W staat',
    SMART_WAIT_NEUTRAL_BEFORE_DIRECTION_CHANGE: 'SMART: wacht op 0 W vóór richtingswissel',
    SMART_WAIT_PHYSICAL_NEUTRAL: 'SMART: wacht tot de batterij fysiek op 0 W staat',
    SMA_AUTO: 'SMA beslist zelf',
    SMA_EV_PROTECTION_HOLD_REQUESTED: 'EV laadt: batterij op stand-by (niet ontladen naar de auto)',
    SMA_EV_HOLD_REQUIRES_EXTERNAL_802: 'EV laadt: stand-by vereist eerst externe regeling',
    SMA_EV_PROTECTION_UNAVAILABLE_AUTO_FALLBACK: 'EV-bescherming niet beschikbaar: SMA AUTO',
    SMART_AUTO_CHARGE: 'SMART: laden in goedkoop kwartier',
    SMART_AUTO_HOLD: 'SMART: energie bewaren voor een duurder kwartier',
    SMART_AUTO_RELEASE: 'SMART: SMA beslist zelf',
    SMART_AUTO_DISCHARGE: 'SMART: ontladen in duur kwartier',
    SMART_AUTO_DISCHARGE_EXPORT: 'SMART: ontladen + teruglevering aan het net (hoge injectieprijs)',
    SMART_AUTO_DISCHARGE_QUARTER_TAIL: 'SMART: ontladen (einde kwartier)',
    DISCHARGE_FRACTIONAL_QUARTER_TAIL: 'SMART: ontladen (einde kwartier)',
    SMART_HOLD_DISCHARGE_SAFETY: 'SMART: ontladen veiligheidshalve gestopt, stand-by',
    SMART_HOLD_NO_SAFE_NET_HEADROOM: 'SMART: geen veilige netruimte om te ontladen, stand-by',
    SMART_HOLD_SMALL_CHARGE_REQUEST: 'SMART: laadvraag te klein, stand-by',
    SMART_SAFETY_FALLBACK_SMA_AUTO: 'SMART: metingen of veiligheid niet OK, terugval naar SMA AUTO',
    SMART_RECOVERY_STABILIZING_SMA_AUTO: 'SMART: metingen hersteld, 30 s stabiel afwachten',
    SMART_WAIT_QUARTER_PLAN_SMA_AUTO: 'SMART: wacht op gevalideerd plan voor dit kwartier',
    SMART_INVALID_ACTION_SMA_AUTO: 'SMART: ongeldige planopdracht, SMA AUTO',
    LEGACY_NOT_MIGRATED: 'Geen batterijmodus gekozen',
    // v4.6.0 capacity tariff (peak guard)
    PEAK_SHAVE_DISCHARGE: 'Batterij ontlaadt voor capaciteitstarief',
    SMART_CHARGE_PEAK_LIMITED: 'Laden beperkt: kwartierpiek blijft onder de grens',
    SMART_HOLD_PEAK_LIMITED: 'Laden even gepauzeerd: kwartierpiek blijft onder de grens',
    SMART_HOLD_PEAK_RESERVE: 'Reserve voor piekopvang: batterij blijft staan',
    SMART_CHARGE_PEAK_RESERVE: 'Reserve voor piekopvang wordt bijgeladen',
    SMART_HOLD_BATTERY_FULL: 'Batterij vol: geen laadopdracht',   // v4.10.2
};
const routeText = ROUTE[route] || route;

// ---- Measured behaviour in words ---------------------------------------
function measuredText() {
    if (pBatt === null) return 'geen meting';
    if (Math.abs(pBatt) < IDLE_W) return 'stand-by (' + Math.round(pBatt) + ' W)';
    return (pBatt < 0 ? 'laadt ' : 'ontlaadt ') + kw(pBatt);
}
function requestedText() {
    if (ctrl === 'AUTO') return 'geen setpoint: SMA beslist zelf (803)';
    if (ctrl === 'HOLD' || reqW === 0) return 'stand-by 0 W (802)';
    return (reqW < 0 ? 'laden ' : 'ontladen ') + kw(reqW) + ' (802)';
}
function selectedText() {
    if (mode === 'MANUAL') {
        const a = { AUTO: 'AUTO', HOLD: 'STAND-BY', CHARGE: 'LADEN', DISCHARGE: 'ONTLAADTEST' }[action] || action;
        return 'HANDMATIG · ' + a + (action === 'CHARGE' ? ' (' + String(s.future_manual_kw ?? '?').replace('.', ',') + ' kW)' : '');
    }
    return { SMART: 'SMART', SMA: 'SMA', LEGACY: 'geen modus' }[mode] || mode;
}

// ---- Verdict -----------------------------------------------------------
// level: ok | info | pause | transit | warn | error | stale
let level = 'info', headline = '', reason = routeText;
const userWantsCharge = mode === 'MANUAL' && action === 'CHARGE';
const userWantsHold = mode === 'MANUAL' && action === 'HOLD';
const transitional = /^WAIT_|_WAIT_/.test(route);

if (engineAge === null || engineAge > ENGINE_STALE_SEC) {
    level = 'error';
    headline = 'EMS-engine draait niet' + (engineAge !== null ? ' (laatste cyclus ' + Math.round(engineAge) + ' s geleden)' : '');
    reason = 'De getoonde status is niet actueel.';
} else if (faultLatched) {
    level = 'error';
    headline = 'Modbus-fout: veilige terugval naar SMA AUTO';
    reason = 'MANUAL en SMART zijn geblokkeerd tot een gecontroleerde reset.';
} else if (/HALTED|WRONG_DIRECTION/.test(route)) {
    level = 'error';
    headline = 'Laadopdracht niet uitgevoerd: batterij ontlaadde';
} else if (!battFresh) {
    level = 'stale';
    headline = 'Batterijmeting niet actueel' + (battAge !== null ? ' (' + Math.round(battAge) + ' s oud)' : '');
    reason = 'EMS-opdracht: ' + requestedText() + '. ' + routeText;
} else if (transitional) {
    level = 'transit';
    headline = routeText;
    reason = 'Batterij nu: ' + measuredText() + '. Dit duurt normaal 10 tot 20 s.';
} else if (ctrl === 'CHARGE' || (ctrl !== 'AUTO' && reqW < 0)) {
    const want = Math.abs(reqW);
    if (pBatt <= -Math.max(IDLE_W, 0.5 * want)) {
        level = 'ok';
        headline = 'Laadt ' + kw(pBatt) + (Math.abs(pBatt) < 0.85 * want ? ' (gevraagd ' + kw(want) + ')' : '');
    } else if (cmdAge < SETTLE_SEC) {
        level = 'transit';
        headline = 'Laadopdracht ' + kw(want) + ' verstuurd: wacht op reactie batterij';
        reason = 'Batterij nu: ' + measuredText() + ' · ' + Math.round(cmdAge) + ' s geleden gestart.';
    } else if (pBatt >= IDLE_W) {
        level = 'error';
        headline = 'Batterij ontlaadt ' + kw(pBatt) + ' ondanks laadopdracht';
        reason = 'Laadopdracht ' + kw(want) + ' staat al ' + Math.round(cmdAge) + ' s actief.';
    } else if (pBatt < -IDLE_W) {
        level = 'warn';
        headline = 'Laadt slechts ' + kw(pBatt) + ' van de gevraagde ' + kw(want);
        reason = 'Mogelijke begrenzing door de omvormer/BMS (SoC ' + (soc ?? '?') + '%).';
    } else {
        level = 'warn';
        headline = 'Laadopdracht ' + kw(want) + ' actief, maar batterij laadt niet';
        reason = 'Al ' + Math.round(cmdAge) + ' s. Batterij nu: ' + measuredText() + '.';
    }
} else if (ctrl === 'DISCHARGE' || (ctrl !== 'AUTO' && reqW > 0)) {
    if (pBatt >= Math.max(IDLE_W, 0.5 * reqW)) { level = 'ok'; headline = 'Ontlaadt ' + kw(pBatt); }
    else if (cmdAge < SETTLE_SEC) { level = 'transit'; headline = 'Ontlaadopdracht ' + kw(reqW) + ' verstuurd: wacht op reactie'; }
    else { level = 'warn'; headline = 'Ontlaadopdracht ' + kw(reqW) + ' actief, batterij: ' + measuredText(); }
} else if (ctrl === 'HOLD' || (ctrl !== 'AUTO' && reqW === 0)) {
    const idle = Math.abs(pBatt) < 300;
    if (!idle && cmdAge >= SETTLE_SEC) {
        level = 'warn';
        headline = 'Stand-by gevraagd, maar batterij ' + measuredText();
    } else if (userWantsHold || mode === 'SMART' || mode === 'SMA') {
        level = idle ? 'ok' : 'transit';
        headline = idle ? 'Stand-by (0 W), zoals bedoeld' : 'Naar stand-by: batterij ' + measuredText();
    } else {
        // M CHARGE selected but the Engine deliberately holds at 0 W
        level = 'pause';
        headline = 'Laden gepauzeerd';
    }
} else { // AUTO / 803
    if (mode === 'SMA' || (mode === 'MANUAL' && action === 'AUTO') || route === 'SMART_AUTO_RELEASE') {
        level = 'info';
        headline = 'SMA beslist zelf: batterij ' + measuredText();
    } else {
        level = userWantsCharge && pBatt >= IDLE_W ? 'error' : 'pause';
        headline = (userWantsCharge ? 'Laden gepauzeerd, SMA AUTO' : 'Terugval naar SMA AUTO') +
            ': batterij ' + measuredText();
    }
}

// v4.6.0: peak shaving is the most important fact to show on the first page
const pkg = g('peak_guard_v1') || {};
const pkFresh = Number(pkg.ts) > 0 && now - Number(pkg.ts) < 20000;
if (route === 'PEAK_SHAVE_DISCHARGE' && level !== 'error') {
    headline = 'Batterij ontlaadt voor capaciteitstarief' + (pBatt !== null && pBatt >= IDLE_W ? ' (' + kw(pBatt) + ')' : '');
}

// ---- Extra context lines -----------------------------------------------
const details = [];
if (pkFresh && pkg.active) {
    const pk = [];
    if (pkg.evLimited) pk.push(pkg.evMaxW > 0 ? 'EV beperkt tot ' + kw(pkg.evMaxW) : 'EV-laden gepauzeerd');
    if (pkg.hpPause) pk.push('verwarming even gepauzeerd');
    if (pkg.dhwPause) pk.push('warm water even gepauzeerd tot het volgende kwartier');
    if (pk.length || route.indexOf('PEAK') >= 0) details.push('Piekbewaking (grens ' + kw(pkg.effCapW) + '): ' +
        (pk.length ? pk.join(' · ') : 'actief') + ' · kwartier verwacht ' + String(pkg.quarterForecastKw).replace('.', ',') + ' kW');
    const rn = pkg.reserveNeed;
    if (rn && rn.start && rn.soc > (pkg.reserveCfgSoc || 0)) {
        const d = new Date(rn.start);
        const hhmm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
        const fill = rn.plannedQ ? ' (bijladen in ' + rn.plannedQ + ' goedkoopste kwartier' + (rn.plannedQ > 1 ? 'en' : '') + ')' : '';
        if (rn.xp) details.push('Batterij wordt vol gehouden (' + rn.soc + ' %) voor de extreme prijs vanaf ' + hhmm + fill);
        // v4.10.4: reserve can be refilled cheaper in time -> discharge allowed down to the minimum reserve
        else if (rn.flex) details.push('Reserve ' + rn.soc + ' % voor warm water om ' + hhmm + ' wordt later goedkoper bijgeladen' + fill +
            '; tot dan mag de batterij ontladen tot ' + (Number.isFinite(rn.floorSoc) ? rn.floorSoc : pkg.reserveCfgSoc) + ' %');
        else details.push('Batterij houdt ' + rn.soc + ' % vast voor warm water om ' + hhmm + fill);
    }
}
const l1c = md.l1Controller || null;
const l1Fresh = l1c && Number.isFinite(Number(l1c.ts)) && now - Number(l1c.ts) < 15000;
if (/L1_HEADROOM/.test(route) ||
    (userWantsCharge && l1Fresh && Number(l1c.allowedW) < Math.min(5000, (Number(s.future_manual_kw) || 5) * 1000))) {
    details.push('L1-regeling: max ' + (l1Fresh ? Math.round(Number(l1c.allowedW)) + ' W' : 'onbekend') +
        (l1Fresh && Number.isFinite(Number(l1c.gridA)) ? ' (net L1 ' + Math.round(Number(l1c.gridA)) + ' A / limiet ' + Number(l1c.limitA) + ' A)' : '') +
        (evCharging ? ' · EV laadt ' + (pEv !== null ? kw(pEv) : '') : ''));
}
const waitMs = /RECOVERY_STABILIZING/.test(route) ? n(g('ems_manual_charge_reentry_v336')?.waitMs)
    : /L1_HEADROOM_STABILIZING/.test(route) ? n(g('ems_manual_headroom_reentry_v336')?.waitMs) : null;
if (waitMs) details.push('Hervat over ongeveer ' + Math.ceil(waitMs / 1000) + ' s');
if (Array.isArray(c.blockers) && c.blockers.length && level !== 'ok' && level !== 'info') {
    details.push('Oorzaak: ' + c.blockers.slice(0, 3).join(', '));
}

const ui = {
    level, headline, reason: reason === headline ? '' : reason,
    selected: selectedText(),
    requested: requestedText(),
    measured: measuredText() + (battAge !== null ? ' · meting ' + Math.round(battAge) + ' s oud' : ''),
    soc: soc === null ? '--' : Math.round(soc) + '%',
    code: route,
    details,
    updated: new Date(now).toLocaleTimeString('nl-BE'),
    ts: now
};
flow.set('ems_battery_ui_state_v1', { level, headline, mode, action, ts: now });

// Only push to the dashboard when something visible changed (or every 10 s)
const key = JSON.stringify([ui.level, ui.headline, ui.reason, ui.requested, ui.measured, ui.soc, ui.details, ui.code]);
let out1 = null;
if (!(context.get('lastKey') === key && now - (context.get('lastSent') || 0) < 10000)) {
    context.set('lastKey', key); context.set('lastSent', now);
    out1 = { payload: ui };
}
// v1.2: output 2 -> power flow graph: compact mode badge (display only).
const modeLabel = faultLatched ? (mode === 'MANUAL' ? 'HANDMATIG FOUT' : mode === 'SMART' ? 'SMART FOUT' : 'FOUT') :
    mode === 'SMART' ? ((level === 'ok' || level === 'info') && !/FALLBACK|WAIT_QUARTER|RECOVERY|INVALID/.test(route) ? 'SMART ACTIEF' : 'SMART') :
        mode === 'SMA' ? 'SMA' :
            mode === 'MANUAL' ? 'HANDMATIG · ' + ({ AUTO: 'AUTO', HOLD: 'STAND-BY', CHARGE: 'LADEN', DISCHARGE: 'ONTLAADTEST' }[action] || action) :
                'GEEN MODUS';
const badge = { label: modeLabel, level, headline };
const bkey = JSON.stringify(badge);
let out2 = null;
if (!(context.get('lastBadge') === bkey && now - (context.get('lastBadgeSent') || 0) < 10000)) {
    context.set('lastBadge', bkey); context.set('lastBadgeSent', now);
    out2 = { topic: 'battery_mode_ui', payload: badge };
}
return [out1, out2];

