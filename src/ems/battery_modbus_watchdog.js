// Node-RED function node "Battery Modbus Watchdog" (id 5a179be61e7a4f67)
/*
 * Battery Modbus Watchdog v2 (read-only)
 *
 * Output 1: existing Battery Data dashboard text, every 30 seconds.
 * Output 2: transition diagnostic, only on a state change.
 *
 * Power 15s poll -> stale after 60s; SoC 120s poll -> stale after 300s.
 * A stale READ is different from a WRITE fault latch.
 *
 * SAFETY: no Modbus writes, no resetting writer faults, no changes to
 * any EMS control settings, and no Node-RED restart/redeploy commands.
 */
const now = Date.now();
const POWER_STALE_MS = 60 * 1000;
const SOC_STALE_MS = 5 * 60 * 1000;

function ageMs(raw) {
    const ts = Number(raw);
    return Number.isFinite(ts) && ts > 0 && ts <= now
        ? now - ts
        : Infinity;
}
function ageText(ms) {
    return Number.isFinite(ms)
        ? Math.round(ms / 1000) + 's'
        : 'nooit';
}

const powerTs = Number(flow.get('diag_battery_power_read_ts')) || 0;
const socTs = Number(flow.get('diag_battery_soc_read_ts')) || 0;
const powerAge = ageMs(powerTs);
const socAge = ageMs(socTs);
const powerStale = powerAge > POWER_STALE_MS;
const socStale = socAge > SOC_STALE_MS;
const anyStale = powerStale || socStale;
const writerFault = flow.get('ems_writer_fault_latched') === true;

const writerControl = flow.get('ems_writer_40151') || {};
const writerPower = flow.get('ems_writer_40149') || {};
function pendingAgeSec(s) {
    const ts = Number(s.pending && s.pending.ts);
    return Number.isFinite(ts) && ts > 0 && ts <= now
        ? Math.round((now - ts) / 1000)
        : null;
}

// Preserve the keys consumed by the current EMS and diagnostics.
flow.set('battery_modbus_power_stale', powerStale);
flow.set('battery_modbus_soc_stale', socStale);
flow.set('battery_modbus_dead', anyStale);
flow.set('battery_modbus_power_dead', powerStale);
flow.set('battery_modbus_power_age_ms', Number.isFinite(powerAge) ? powerAge : null);
flow.set('battery_modbus_soc_age_ms', Number.isFinite(socAge) ? socAge : null);
flow.set('battery_modbus_watchdog_last_ts', now);
flow.set('battery_data_warning', anyStale);

// Bounded error counters (based on Catch events recorded since this patch).
const eventsRaw = flow.get('battery_modbus_error_events_v2');
const events = Array.isArray(eventsRaw) ? eventsRaw : [];
const lastHour = events.filter(e => e && Number(e.ts) > now - 3600000 && Number(e.ts) <= now);
const countFor = ch => lastHour.filter(e => e.channel === ch).length;

const health = {
    ts: now,
    powerAgeSec: Number.isFinite(powerAge) ? Math.round(powerAge / 1000) : null,
    socAgeSec: Number.isFinite(socAge) ? Math.round(socAge / 1000) : null,
    powerStale,
    socStale,
    readHealthy: !anyStale,
    writerFaultLatched: writerFault,
    write40151PendingSec: pendingAgeSec(writerControl),
    write40149PendingSec: pendingAgeSec(writerPower),
    write40151LastError: writerControl.lastError || null,
    write40149LastError: writerPower.lastError || null,
    errorsLastHourRecorded: {
        readPower: countFor('READ_POWER'),
        readSoc: countFor('READ_SOC'),
        write40151: countFor('WRITE_40151'),
        write40149: countFor('WRITE_40149'),
        unknown: countFor('UNKNOWN'),
        total: lastHour.length
    },
    lastError: flow.get('battery_modbus_last_error_event_v2') || null
};
flow.set('battery_modbus_health_v2', health);
// Root-cause visibility v3.3.5. READ timeouts are transient/soft and
// automatically recover when real samples resume; WRITE fault latches
// NEVER auto-clear, because 40151 is write-only (no physical AUTO proof).
const firstOrigin = flow.get('ems_writer_fault_origin_v1') || {};
const lastClearedEvidence = flow.get('ems_writer_fault_last_clear_v1') || {};
const originAt = Number(firstOrigin.ts) || 0;
const clearedAt = Number(lastClearedEvidence.ts) || 0;
const activeFaultSince = writerFault && originAt > clearedAt ? originAt : null;
const latestWriterErrorTs = Math.max(Number(writerControl.lastErrorTs)||0,
    Number(writerPower.lastErrorTs)||0);
const latestAck803 = writerControl.confirmed?.value === 803 &&
    writerControl.lastRequested === 803 && !writerControl.pending &&
    Number(writerControl.confirmed.ts) >= Number(writerControl.lastRequestedTs || Infinity);
const modbusRecovery = {
    ts:now,
    readAutomaticallyRecovered: !anyStale,
    hardWriterFault:writerFault,
    hardFaultOriginTs: activeFaultSince,
    hardFaultOriginISO: activeFaultSince ? new Date(activeFaultSince).toISOString() : null,
    originalFaultReason: activeFaultSince ? firstOrigin.reason : null,
    writerErrorAfterOrigin: !!(activeFaultSince && latestWriterErrorTs > activeFaultSince),
    latest803TransportAccepted: latestAck803,
    latest803AckAgeSec: latestAck803 ? Math.round((now-Number(writerControl.confirmed.ts))/1000) : null,
    actualSmaAutoPhysicallyVerified:false,
    hardFaultAutoResetAllowed:false,
    readPollsDeferredForWrite:flow.get('ems_modbus_read_deferred_v335') || null,
    action:writerFault ? 'OPERATOR_PHYSICAL_SMA_AUTO_CHECK_AND_CONTROLLED_RESET'
        : anyStale ? 'READ_RECOVERY_AUTOMATIC_WAIT_REAL_SAMPLES'
        : 'TRANSPORT_MONITORING_OK',
    note:'803 ACK != independent SMA AUTO readback; old WRITE faults survive transient READ recovery.'
};
flow.set('ems_modbus_recovery_v335', modbusRecovery);


// --------------------------------------------------------------
// SMART recovery monitor v1 (OBSERVE ONLY, no hardware commands).
// The existing EMS already automatically retries a *soft* fallback when
// its measurements/validated plan return. This monitor makes that visible
// and tracks an optional 60-minute stability window.
// A latched 40149/40151 timeout is NOT a soft fault: never clear it here.
// 803 transport ACK cannot prove SMA has physically released EXTERNAL.
// --------------------------------------------------------------
const STABLE_MS = 60 * 60 * 1000;
const ageOf = key => ageMs(flow.get(key));
const gridFresh = ageOf('diag_grid_read_ts') <= 15000;
const pvFresh = ageOf('diag_pv_read_ts') <= 15000;
const priceFresh = flow.get('price_data_valid') === true;
const settings = flow.get('ems_settings') || {};
const operator = flow.get('ems_operator_battery_intent_v1') || {};
const route = flow.get('ems_unified_battery_route_v3') || {};
const routeAge = now - Number(route.updatedTs || 0);
const routeFresh = routeAge >= 0 && routeAge <= 15000;
const chosenSmart = settings.battery_operating_mode === 'SMART';
// v3.4.15: SMART restored at start-up counts as the operator's explicit choice.
const explicitSmartIntent = operator.mode === 'SMART' &&
    (operator.source === 'DASHBOARD' || operator.source === 'STARTUP_RESTORE') && chosenSmart;
const operatorChoseSma = settings.battery_operating_mode === 'SMA' ||
    settings.battery_operating_mode === 'MANUAL' ||
    operator.mode === 'SMA' || operator.mode === 'MANUAL';
const dataHealthy = !anyStale && gridFresh && pvFresh && priceFresh && routeFresh;
const liveSmart = explicitSmartIntent && !writerFault && dataHealthy &&
    route.mode === 'SMART' &&
    /^SMART_AUTO_(CHARGE|HOLD|DISCHARGE)/.test(String(route.status || ''));
const softFallback = explicitSmartIntent && !writerFault && routeFresh &&
    route.mode === 'SMART' &&
    /SMART_(SAFETY_FALLBACK|WAIT_QUARTER)/.test(String(route.status || ''));

const priorMonitor = flow.get('ems_smart_recovery_monitor_v1') || {};
let stableSince = Number(priorMonitor.stableSince) || 0;
if (!dataHealthy || !explicitSmartIntent || writerFault || operatorChoseSma) stableSince = 0;
else if (!stableSince || stableSince > now) stableSince = now;
const healthySec = stableSince ? Math.floor((now - stableSince) / 1000) : 0;
const previousStatus = String(priorMonitor.status || '');
const lastSoftFallbackTs = softFallback ? now :
    (Number(priorMonitor.lastSoftFallbackTs) || null);
const lastAutoResumeTs = liveSmart && priorMonitor.softFallback === true
    ? now : (Number(priorMonitor.lastAutoResumeTs) || null);
let status;
let reason;
if (writerFault) {
    status = 'HARD_WRITE_FAULT_OPERATOR_RESET_REQUIRED';
    reason = '40149/40151 fault latch cannot be automatically reset';
} else if (operatorChoseSma || !explicitSmartIntent) {
    status = 'USER_MODE_OR_NO_EXPLICIT_SMART_INTENT';
    reason = 'Operator SMA/MANUAL or no explicit SMART selection; no automatic return';
} else if (!dataHealthy) {
    status = 'SOFT_DATA_UNHEALTHY';
    reason = !routeFresh ? 'EMS_ROUTE_STALE' : anyStale ? 'BATTERY_READ_STALE' :
        !gridFresh ? 'GRID_STALE' : !pvFresh ? 'PV_STALE' : 'PRICE_NOT_VALID';
} else if (softFallback) {
    status = 'SOFT_FALLBACK_AUTOMATIC_RETRY_BY_EMS';
    reason = String(route.status || 'SOFT_GATE_BLOCKED');
} else if (liveSmart) {
    status = healthySec >= STABLE_MS / 1000 ? 'SMART_LIVE_STABLE_60MIN' :
        lastAutoResumeTs ? 'SMART_LIVE_AUTOMATICALLY_RESUMED' : 'SMART_LIVE_MONITORING';
    reason = 'Existing EMS operates/resumes automatically; no latch cleared';
} else {
    status = 'WAITING_FOR_VALID_SMART_ROUTE';
    reason = String(route.status || 'ROUTE_NOT_READY');
}

function lastTransportFailure(w, register) {
    const t = w.lastTimedOut || {};
    const errorTs = Number(w.lastErrorTs) || 0;
    const eventTs = Math.max(Number(t.detectedTs) || 0, errorTs);
    if (!eventTs) return null;
    return { register, ts: eventTs,
        reason: (Number(t.detectedTs) || 0) >= errorTs ?
            String(t.reason || 'WRITE_TIMEOUT') :
            String(w.lastError || 'WRITE_CALLBACK_ERROR'),
        requestId: t.id || null, transitionToken: t.transitionToken || null };
}
const failures = [lastTransportFailure(writerControl, 40151),
                  lastTransportFailure(writerPower, 40149)]
    .filter(Boolean).sort((a,b) => b.ts - a.ts);
const latestFailure = failures[0] || null;
const confirmed40151 = writerControl.confirmed || {};
const confirmed40149 = writerPower.confirmed || {};
const monitor = {
    version: 1, updatedTs: now,
    status, reason,
    operatorIntent: operator.mode || null,
    operatorIntentSource: operator.source || null,
    selectedMode: settings.battery_operating_mode || null,
    routerStatus: route.status || null,
    hardFaultLatched: writerFault,
    softFallback,
    liveSmart,
    lastSoftFallbackTs,
    lastAutoResumeTs,
    dataHealthy,
    healthySec,
    stableSince: stableSince || null,
    stabilityThresholdSec: STABLE_MS / 1000,
    automaticSoftRecovery: true,
    automaticHardFaultReset: false,
    requiresIndependentSmaAutoVerification: writerFault,
    latestFailure,
    write40151: {
        pending: !!writerControl.pending,
        confirmedValue: confirmed40151.value ?? null,
        ackTs: confirmed40151.ts || null,
        responseMs: Number.isFinite(writerControl.lastAckMs) ? writerControl.lastAckMs : null,
        lastRequested: writerControl.lastRequested ?? null
    },
    write40149: {
        pending: !!writerPower.pending,
        confirmedValue: confirmed40149.value ?? null,
        ackTs: confirmed40149.ts || null,
        responseMs: Number.isFinite(writerPower.lastAckMs) ? writerPower.lastAckMs : null,
        lastRequested: writerPower.lastRequested ?? null
    },
    lastStatusChangeTs: previousStatus === status ?
        (Number(priorMonitor.lastStatusChangeTs) || now) : now
};
// First-latch record is authoritative for the CURRENT fault episode.
// The stored record remains available after a manual reset as history.
const origin = flow.get('ems_writer_fault_origin_v1') || null;
const lastClear = flow.get('ems_writer_fault_last_clear_v1') || null;
const originTs = origin && Number(origin.ts) || 0;
const clearTs = lastClear && Number(lastClear.ts) || 0;
monitor.faultOrigin = (writerFault && originTs > clearTs) ? origin : null;
monitor.faultOriginStatus = writerFault
    ? (monitor.faultOrigin ? 'RECORDED_FIRST_CAUSE' : 'UNKNOWN_PRE_PATCH_OR_NO_CAUSE_RECORDED')
    : 'NO_ACTIVE_WRITE_FAULT';
monitor.lastRecordedFault = origin; // historical when not latched
monitor.lastOperatorClear = lastClear;

// Alfen monitoring uses ONLY existing physical state timestamps and
// bounded Catch events. It does not infer a disconnected car from silence.
const alfenLastState = Number(flow.get('smart_ev_state_last_good_ts')) || 0;
const alfenAgeMs = alfenLastState > 0 && alfenLastState <= now
    ? now - alfenLastState : Infinity;
const alfenFresh = alfenAgeMs <= 20000;
const alfenErrors = flow.get('alfen_modbus_error_events_v1');
const alfenEventList = Array.isArray(alfenErrors) ? alfenErrors : [];
const alfenEvents10min = alfenEventList.filter(e => e &&
    Number(e.ts) > now - 600000 && Number(e.ts) <= now);
const alfenLastError = flow.get('alfen_modbus_last_error_v1') || null;
const alfenVerifiedUnplugged = alfenFresh &&
    flow.get('smart_ev_state_code') === 'A' &&
    flow.get('smart_ev_state_connected') === false &&
    flow.get('EV_Connected') === false;
const alfenDiagnosis = {
    ts:now,
    state: alfenFresh ? (alfenVerifiedUnplugged ? 'DISCONNECTED_CONFIRMED' : 'STATE_FRESH')
        : 'STATE_STALE_OR_UNKNOWN',
    lastPhysicalStateTs: alfenLastState || null,
    physicalStateAgeSec: Number.isFinite(alfenAgeMs) ? Math.round(alfenAgeMs/1000) : null,
    physicalCode: alfenFresh ? flow.get('smart_ev_state_code') : null,
    verifiedUnplugged: alfenVerifiedUnplugged,
    caughtErrorsLast10min: alfenEvents10min.length,
    lastCaughtError: alfenLastError,
    lastWriteRequest: flow.get('last_alfen_current_write') || null,
    stopConfirmationPending: flow.get('alfen_zero_stop_pending_v2') === true,
    note: 'Catch counts omit warnings not raised as errors; NO Modbus commands generated.'
};
flow.set('alfen_modbus_health_v1', alfenDiagnosis);
monitor.alfenHealth = alfenDiagnosis;

flow.set('ems_smart_recovery_monitor_v1', monitor);

// Keep previous, short dashboard wording. Add WRITE FAULT independently.
const spanOpen = "<span style='font-size: 9px;'>";
const spanClose = '</span>';
let pieces = [];
if (anyStale) {
    pieces.push('LET OP: batterijmetingen verouderd');
    if (powerStale) pieces.push('Vermogen ' + ageText(powerAge));
    if (socStale) pieces.push('SoC ' + ageText(socAge));
} else {
    pieces.push('Batterijmetingen OK');
    pieces.push('Vermogen ' + ageText(powerAge));
    pieces.push('SoC ' + ageText(socAge));
}
if (writerFault) pieces.push('SCHRIJFFOUT VERGRENDELD sinds ' + (activeFaultSince ? new Date(activeFaultSince).toLocaleString('nl-BE') : 'onbekend') + ' — automatisch herstel na korte onderbreking, anders handmatige reset');
if (chosenSmart || writerFault) pieces.push('SMART-herstel: ' + ({ HARD_WRITE_FAULT_OPERATOR_RESET_REQUIRED: 'schrijffout, wacht op (auto-)herstel', USER_MODE_OR_NO_EXPLICIT_SMART_INTENT: 'SMART niet gekozen', SOFT_DATA_UNHEALTHY: 'metingen niet in orde', SOFT_FALLBACK_AUTOMATIC_RETRY_BY_EMS: 'tijdelijke terugval, EMS herneemt automatisch', WAITING_FOR_VALID_SMART_ROUTE: 'wacht op geldige SMART-route', SMART_LIVE_MONITORING: 'actief', SMART_LIVE_AUTOMATICALLY_RESUMED: 'automatisch hervat', SMART_LIVE_STABLE_60MIN: 'actief, 60 min stabiel' }[status] || status));
const dashboardMsg = {
    payload: spanOpen + pieces.join(' | ') + spanClose,
    color: (anyStale || writerFault) ? 'red' : 'green'
};

const prev = flow.get('battery_modbus_watchdog_previous') || {
    powerStale: false, socStale: false, writerFault: false
};
const readChanged = prev.powerStale !== powerStale || prev.socStale !== socStale;
const writerChanged = prev.writerFault !== writerFault;
flow.set('battery_modbus_watchdog_previous', { powerStale, socStale, writerFault });

// Record how long a READ outage lasted. No active recovery action required:
// normal read polls and the Modbus library's reconnect continue to run.
let outageSince = Number(flow.get('battery_modbus_read_stale_since_v2')) || 0;
if (anyStale && !outageSince) {
    outageSince = now;
    flow.set('battery_modbus_read_stale_since_v2', now);
}
if (!anyStale && outageSince) {
    flow.set('battery_modbus_read_last_recovered_ts_v2', now);
    flow.set('battery_modbus_read_last_outage_sec_v2', Math.round((now - outageSince) / 1000));
    flow.set('battery_modbus_read_stale_since_v2', 0);
}

let eventMsg = null;
if (readChanged || writerChanged) {
    let eventType = 'RECOVERED';
    if (writerChanged && writerFault) eventType = 'WRITER_FAULT_LATCHED';
    else if (writerChanged && !writerFault) eventType = 'WRITER_FAULT_CLEARED';
    else if (anyStale && powerStale && socStale) eventType = 'POWER_AND_SOC_STALE';
    else if (anyStale && powerStale) eventType = 'POWER_STALE';
    else if (anyStale) eventType = 'SOC_STALE';

    const eventPayload = { event: eventType, timestamp: now, ...health,
        lastPowerReadTs: powerTs || null, lastSocReadTs: socTs || null,
        lastModbusError: flow.get('battery_modbus_last_error') || null,
        lastModbusErrorTs: flow.get('battery_modbus_last_error_ts') || null
    };
    eventMsg = { topic: 'battery_modbus_watchdog', payload: eventPayload };
    flow.set('battery_modbus_last_watchdog_event', eventPayload);
}

return [dashboardMsg, eventMsg];

