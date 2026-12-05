// Node-RED function node "Battery 40151 U32 value only" (id 24be60f944f351d8)
// --- DIAGNOSE v1: preserve the FIRST cause of each WRITE fault episode.
// Diagnostic only. Safety latch and Modbus commands are unchanged.
function emsLatchWriterFaultWithOrigin(register, reason, pending, source, details) {
    const wasLatched = flow.get('ems_writer_fault_latched') === true;
    if (!wasLatched) {
        const ts = Date.now();
        const p = pending && typeof pending === 'object' ? pending : {};
        const origin = {
            version: 1, ts, iso: new Date(ts).toISOString(),
            source: String(source || 'UNKNOWN'),
            register: Number(register) || null,
            reason: String(reason || 'WRITE_FAULT').slice(0, 160),
            requestId: p.id ? String(p.id).slice(0, 80) : null,
            requestedValue: Number.isFinite(Number(p.value)) ? Number(p.value) : null,
            requestTs: Number.isFinite(Number(p.ts)) ? Number(p.ts) : null,
            pendingAgeMs: Number.isFinite(Number(p.ts)) && Number(p.ts) > 0
                ? Math.max(0, ts - Number(p.ts)) : null,
            transitionToken: p.transitionToken || null,
            selectedMode: (flow.get('ems_settings') || {}).battery_operating_mode || null,
            effectiveMode: flow.get('ems_active_battery_mode') || null,
            batteryControl: flow.get('ems_battery_control') || null,
            batteryTargetW: flow.get('ems_battery_target_w') ?? null,
            note: String(details || '').slice(0, 240)
        };
        flow.set('ems_writer_fault_origin_v1', origin);
        let history = flow.get('ems_writer_fault_history_v1');
        if (!Array.isArray(history)) history = [];
        history.push(origin);
        flow.set('ems_writer_fault_history_v1', history.slice(-30));
        node.warn('EMS BATTERY WRITE FAULT (first cause): ' +
            origin.register + ' ' + origin.reason + ' [' + origin.source + ']');
    }
    flow.set('ems_writer_fault_latched', true);
}
// --- END DIAGNOSE v1 ---

// v4.10.5: a request that was already in flight when the EMS Engine (re)started
// (deploy / Node-RED restart) can lose its callback without any transport fault.
// Such a request is cleared WITHOUT latching; the transition is re-armed so the
// next external control goes through a fresh, verified 803 -> 0 W -> 802 -> 0 W
// handshake (a real Modbus problem then still latches on that handshake).
function emsLostAtEngineStart(p, nowMs) {
    const st = Number(flow.get('ems_engine_start_ts')) || 0;
    const ts = Number(p && p.ts);
    return st > 0 && Number.isFinite(ts) && ts > 0 && ts <= st + 1000 &&
        nowMs - st >= 0 && nowMs - st < 120000;
}
function emsRearmAfterLostWrite(register, p, nowMs, src) {
    const bt = flow.get('ems_battery_transition_v3_1');
    if (bt && typeof bt === 'object') { bt.rearmOnNextExternal = true; flow.set('ems_battery_transition_v3_1', bt); }
    const log = flow.get('ems_writer_lost_at_start_v1');
    const arr = Array.isArray(log) ? log : [];
    arr.push({ ts: nowMs, iso: new Date(nowMs).toISOString(), register, requestTs: Number(p && p.ts) || null,
        value: p && Number.isFinite(Number(p.value)) ? Number(p.value) : null, source: src });
    flow.set('ems_writer_lost_at_start_v1', arr.slice(-20));
    node.warn('Batterij ' + register + ': opdracht van vóór de herstart van de Engine zonder antwoord -> geen fout-latch, nieuwe handshake (' + src + ')');
}

// Existing SMA 40151 writer — transition-aware and acknowledgement-tracked.
// 802 = external control; 803 = SMA autonomous/AUTO.
// Transport callback != physical SMA readback.
const desired = (msg.payload === true || msg.payload === 'ON' ||
    msg.payload === 802 || msg.payload === '802') ? 802 : 803;
const now = Date.now();
const state = flow.get('ems_writer_40151') || {};
const token = msg.ems_transition_token || 'LEGACY';
const newMode = ['SMART', 'SMA', 'MANUAL'].includes(flow.get('ems_active_battery_mode'));
let fault = flow.get('ems_writer_fault_latched') === true;
let pendingTimedOutNow = false;
// NEVER enable external control while transport fault is latched.
if (desired === 802 && fault) return null;
// SMART never enables EXTERNAL (802) without an active, fresh, validated
// automatic router command. AUTO release (803) is ALWAYS allowed.
if (desired === 802 && flow.get('ems_active_battery_mode') === 'SMART') {
    const r = flow.get('ems_unified_battery_route_v3') || {};
    const cfg = flow.get('ems_settings') || {};
    const age = now - Number(r.updatedTs);
    if (cfg.battery_operating_mode !== 'SMART' || r.mode !== 'SMART' ||
        !Number.isFinite(age) || age < 0 || age > 12000 ||
        r.transitionToken !== token || r.smartLiveArmed !== true ||
        r.smartHardwareHardLocked !== false ||
        !['HOLD', 'CHARGE', 'DISCHARGE'].includes(r.actualControl) ||
        r.modbusFaultLatched === true) return null;
}
// External control requires a fresh zero-setpoint transport callback for this transition.
if (desired === 802 && newMode) {
    const p = flow.get('ems_writer_40149') || {};
    if (!p.prearmConfirmed || p.prearmConfirmed.token !== token) return null;
}
// Only one 40151 request may normally be pending. Previously every NEW
// transition token could replace an in-flight 803 by another 803. Its delayed
// callback would then be discarded (request-ID mismatch), causing an avoidable
// 20-second WRITE fault and a queue of redundant release commands.
// ONE exceptional priority operation: an emergency 803 may supersede a pending
// 802, because releasing external control must not wait for the 802 timeout.
if (state.pending) {
    const old = state.pending;
    const started = Number(old.ts);
    const age = now - started;
    const expired = !Number.isFinite(started) || started <= 0 ||
        !Number.isFinite(age) || age < 0 || age > 20000;
    if (expired) {
        if (emsLostAtEngineStart(old, now)) {
            state.lastTimedOut = { ...old, detectedTs: now, reason: 'LOST_AT_ENGINE_START' };
            state.lastError = 'LOST_AT_ENGINE_START';
            state.lastErrorTs = now;
            state.pending = null;
            flow.set('ems_writer_40151', state);
            emsRearmAfterLostWrite(40151, old, now, 'BATTERY_40151_WRITER');
            // Not a fault: still allow a controlled 803 release right away (as after a timeout).
            if (desired !== 803) return null;
        } else {
        state.lastTimedOut = {
            ...old, detectedTs: now, reason: 'MODBUS_40151_TIMEOUT'
        };
        state.lastError = 'MODBUS_40151_TIMEOUT';
        state.lastErrorTs = now;
        state.pending = null;
        pendingTimedOutNow = true;
        fault = true;
        emsLatchWriterFaultWithOrigin(40151, 'MODBUS_40151_TIMEOUT', state.lastTimedOut,
            'BATTERY_40151_WRITER_TIMEOUT', 'Pending write expired; callback not received');
        flow.set('ems_writer_40151', state);
        // No new 802 after a timeout. Still allow a controlled 803 release.
        if (desired !== 803) return null;
        }
    } else if (old.value === desired && (old.transitionToken === token || desired === 803) &&
        !(Number(old.retries) > 0) && age >= 8000 &&
        (desired === 803 || !fault)) {
        // v3.3.13 STEP B: ONE idempotent retry of a lost write (same id, same
        // value, same token; for 803 = release to SMA also across a new token)
        // after 8 s without callback. 802/803 written twice
        // is harmless. 802 only reaches this point after all 802 gates above
        // passed again in THIS cycle. The 20 s limit counts from the ORIGINAL
        // request; the fault latch is unchanged.
        old.retries = 1;
        old.retryTs = now;
        state.pending = old;
        state.retryCount = Math.min(1000000, (Number(state.retryCount) || 0) + 1);
        state.lastRetry = { id: old.id, value: old.value, originalTs: old.ts, retryTs: now, afterMs: age };
        flow.set('ems_writer_40151', state);
        flow.set('diag_battery_control_write_ts', now);
        node.warn('Battery 40151: geen bevestiging na ' + Math.round(age / 1000) + ' s -> 1 herhaling (zelfde waarde ' + old.value + ', zelfde token)');
        msg._ems_batt_write = { register: 40151, id: old.id, value: old.value,
            transitionToken: old.transitionToken, requestTs: old.ts, retry: 1 };
        msg.payload = { value: [0, old.value], fc: 16, unitid: 3, address: 40151, quantity: 2 };
        return msg;
    } else if (desired === 803 && old.value === 802) {
        // Exactly ONE emergency 803 is queued after the in-flight 802.
        // All subsequent 803 requests must wait for THIS 803 callback/timeout.
        state.lastSuperseded802 = {
            ...old, supersededTs: now, reason: 'EMERGENCY_AUTO_803'
        };
    } else {
        // Includes pending 803 from ANY transition token: never overwrite it.
        // An old-token 803 callback is accepted for the old request ID; if a
        // new token still needs 803 the next 5-second cycle submits it then.
        return null;
    }
}
// A routine 802 heartbeat may not compete with a 40149 power write in-flight.
// Emergency 803 is intentionally exempt from this check.
if (desired === 802 && (flow.get('ems_writer_40149') || {}).pending) return null;
const confirmed = state.confirmed;
// Only a callback belonging to the LATEST request can suppress a write.
// An older 803 ACK must never mask a later, unacknowledged 802 attempt.
const confirmedTs = Number(confirmed?.ts);
const lastRequestTs = Number(state.lastRequestedTs);
const ackMatches = confirmed?.value === desired &&
    state.lastRequested === desired &&
    Number.isFinite(confirmedTs) && Number.isFinite(lastRequestTs) &&
    confirmedTs >= lastRequestTs &&
    (!newMode || confirmed.transitionToken === token);
const ackAge = ackMatches ? now - Number(confirmed.ts || 0) : Infinity;
// v3.3.5 — SINGLE CONSOLIDATED 803 policy.
//
// Root cause found in current export: when a HARD fault is latched, the
// previous SMART/SMA 803 suppression conditions were disabled, so the
// writer sent a new 803 every 60 seconds indefinitely.  This continued
// even though a NEW 803 transport callback had been received.
//
// 40151=803/802 are write-only on the supported SMA Modbus profile:
// a response is TRANSPORT confirmation, NOT independent inverter readback.
const route = flow.get('ems_unified_battery_route_v3') || {};
const settings = flow.get('ems_settings') || {};
const effectiveMode = flow.get('ems_active_battery_mode');
const routeAge = now - Number(route.updatedTs || 0);
const routeConsistent = ['SMART', 'SMA', 'MANUAL'].includes(effectiveMode) &&
    settings.battery_operating_mode === effectiveMode &&
    route.mode === effectiveMode && route.actualControl === 'AUTO' &&
    route.transitionToken === token &&
    routeAge >= 0 && routeAge <= 12000 &&
    flow.get('ems_battery_control') === 'AUTO';
const needNewTransition803 =
    route.status === 'WAIT_AUTO_803_ACK_BEFORE_EV_HOLD';
// Never suppress a release if a later 802 was requested, if there is
// a still-live external session, or if the latest callback is stale.
const hasSettled803 = desired === 803 && !state.pending &&
    state.lastRequested === 803 && state.confirmed?.value === 803 &&
    state.externalSessionConfirmed == null &&
    Number.isFinite(Number(state.confirmed.ts)) &&
    Number(state.confirmed.ts) >= Number(state.lastRequestedTs || Infinity) &&
    now >= Number(state.confirmed.ts) &&
    routeConsistent;

if (hasSettled803 && !pendingTimedOutNow) {
    const ackIsCurrentToken = state.confirmed.transitionToken === token;
    const ackAgeMs = now - Number(state.confirmed.ts);
    if (!fault && !needNewTransition803) {
        // Already acknowledged AUTO in a stable, safely routed state.
        // No periodic 803 heartbeat, including after a harmless new token.
        // A later 802 or a new external-control handshake still triggers
        // a FRESH 803 for the NEW transition in the normal code below.
        if (now - Number(state.lastAutoSuppressCountTs || 0) >= 60000) {
            state.auto803IdleSuppressedCount = Math.min(1000000,
                (Number(state.auto803IdleSuppressedCount) || 0) + 1);
            state.lastAutoSuppressCountTs = now;
            state.auto803Policy = 'ACKED_AUTO_NO_HEARTBEAT';
            flow.set('ems_writer_40151', state);
        }
        return null;
    }
    if (fault) {
        // HARD fault remains LATCHED.  We only reduce redundant requests.
        // Selected SMA is a deliberate OPERATOR recovery path: require
        // a FRESH 803 callback for the current token and refresh every
        // 90s, so the existing 120s manual reset ACK gate stays usable.
        // Selected SMART cannot re-arm while latched: limit release retries
        // to once per 15 minutes after a new 803 is acknowledged.
        // These keepalives are TRANSPORT-ONLY, not auto-fault-clearing.
        const retryIntervalMs = effectiveMode === 'SMA' ? 90000 : 15 * 60000;
        if ((effectiveMode !== 'SMA' || ackIsCurrentToken) &&
            ackAgeMs < retryIntervalMs) {
            if (now - Number(state.lastAutoSuppressCountTs || 0) >= 60000) {
                state.auto803FaultSuppressedCount = Math.min(1000000,
                    (Number(state.auto803FaultSuppressedCount) || 0) + 1);
                state.lastAutoSuppressCountTs = now;
                state.auto803Policy = 'FAULT_LATCHED_SLOW_803_RELEASE_RETRY';
                flow.set('ems_writer_40151', state);
            }
            return null;
        }
    }
}

// A genuine 803 release after 802, an unacknowledged 803, or a required
// current-token 803 for a new external handshake is NEVER skipped here.
// A previous AUTO callback cannot suppress a NEW release transition.
// A successfully ACKed 803 or 802 is only transport acceptance, not physical state.
const refreshMs = desired === 803 ? 60000 : 240000; // non-settled or handshake requests only
if (!pendingTimedOutNow && ackMatches && ackAge >= 0 && ackAge < refreshMs && !state.pending) return null;
const seq = String(now) + '-C-' + Math.random().toString(36).slice(2, 9);
state.pending = { id: seq, value: desired, ts: now, transitionToken: token };
state.lastRequested = desired;
state.lastRequestedTs = now;
if (desired === 802) state.lastExternal802AttemptTs = now;
flow.set('ems_writer_40151', state);
flow.set('diag_battery_control_write_ts', now);
flow.set('diag_battery_control_write_value', desired);
flow.set('diag_battery_write_ts', now);
msg._ems_batt_write = { register: 40151, id: seq, value: desired, transitionToken: token, requestTs: now };
msg.payload = { value: [0, desired], fc: 16, unitid: 3, address: 40151, quantity: 2 };
return msg;


