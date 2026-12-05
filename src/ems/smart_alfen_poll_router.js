// Node-RED function node "Smart Alfen poll router" (id 9a5fa8873e54303f)
// ALFEN POLLING v3: bounded one-at-a-time state polls + outage backoff.
// Keep existing 5s Inject, three outputs and existing wired Modbus Flex Getters.
// READ-ONLY polling. No writes, no synthetic EV-state timestamps.
function num(v, fallback = 0) {
    if (v === null || v === undefined || v === '') return fallback;
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
}
const now = Date.now();
const lastGood = num(flow.get('smart_ev_state_last_good_ts'), 0);
const stateFresh = lastGood > 0 && lastGood <= now && now - lastGood <= 20000;
const lastRequest = num(context.get('alfenStateRequestTsV3'), 0);
const lastDetailRequest = num(context.get('alfenDetailRequestTsV3'), 0);

// A request is still considered outstanding until a newer PHYSICAL state
// callback is observed, with a finite upper bound to recover from lost callbacks.
// It is unsafe to queue another state request every 5s while the client stalls.
const requestOutstanding = lastRequest >= lastGood && lastRequest > 0 &&
    now >= lastRequest && now - lastRequest < 12000;

const outageMs = lastGood > 0 && lastGood <= now ? now - lastGood : Infinity;
// 2026-11-01: a physically confirmed, recent state A needs only a 15s
// status heartbeat instead of 5s. Reconnection is still actively detected;
// when connected, retain the original 5s refresh and strict 20s freshness.
const physicalIdleA = stateFresh &&
    flow.get('smart_ev_state_code') === 'A' &&
    flow.get('smart_ev_state_connected') === false &&
    flow.get('EV_Connected') === false;
// SMART safety uses a 20s EV-status freshness gate, so keep 5s probes
// in SMART even when state A is known: one missed 15s reply might cause
// an avoidable SMART->SMA transition. Slow 15s only in SMA/MANUAL.
const smartSelected = (flow.get('ems_settings') || {}).battery_operating_mode === 'SMART';
const minStateGap = stateFresh ? ((physicalIdleA && !smartSelected) ? 15000 : 5000) :
    (outageMs < 60000 ? 15000 : outageMs < 300000 ? 30000 : 60000);
const recentRequest = lastRequest > 0 && now >= lastRequest &&
    now - lastRequest < minStateGap;
const connected = flow.get('EV_Connected') === true;
const charging = flow.get('EV_Charging') === true;
const targetA = num(flow.get('ems_ev_a_target'));
const targetKw = num(flow.get('ems_ev_kw_target'));
let previousNonzeroTarget = num(flow.get('ems_ev_target_last_nonzero_ts'));
let previousCharging = num(flow.get('EV_charging_last_seen_ts'));
if (targetA > 0.1 || targetKw > 0.1) {
    previousNonzeroTarget = now;
    flow.set('ems_ev_target_last_nonzero_ts', now);
}
if (charging) {
    previousCharging = now;
    flow.set('EV_charging_last_seen_ts', now);
}
const detailRelevant = connected && (charging || targetA > 0.1 ||
    targetKw > 0.1 ||
    (previousNonzeroTarget > 0 && now - previousNonzeroTarget < 120000) ||
    (previousCharging > 0 && now - previousCharging < 120000));

// Never infer EV disconnected from a missing Modbus reply. A stale state
// blocks SMART LIVE through its existing guard rails; no battery discharge.
// The status flag describes whether detail polling is needed, not whether
// a packet was emitted on this individual 5-second tick.
flow.set('alfen_smart_read_active', stateFresh && detailRelevant);
if (requestOutstanding || recentRequest) {
    flow.set('alfen_smart_read_reason', requestOutstanding ?
        'Waiting for outstanding Alfen state response' :
        'State polling rate limit / reconnect cooldown');
    return [null, null, null];
}
context.set('alfenStateRequestTsV3', now);

const stateMsg = RED.util.cloneMessage(msg);
stateMsg.topic = 'alfen_state_poll';

// Do not add phase currents/power requests during recovery or on the first
// state request after a preceding unanswered request.
const previouslyUnanswered = lastRequest >= lastGood && lastRequest > 0;
if (!stateFresh || previouslyUnanswered) {
    flow.set('alfen_smart_read_reason', 'State probe only: stale/recovering');
    return [stateMsg, null, null];
}

if (!detailRelevant && !connected) {
    // Clear measured EV values only if a fresh physical state proves DISCONNECTED.
    flow.set('Actual_P_EV', 0);
    flow.set('Actual_I1_EV', 0);
    flow.set('Actual_I2_EV', 0);
    flow.set('Actual_I3_EV', 0);
    flow.set('alfen_smart_read_reason', 'EV disconnected; state only');
    return [stateMsg, null, null];
}
// v3.4.10: EV connected but idle -> keep reading power/currents in the
// background (same alternating 5 s cadence), so they are already fresh the
// moment a charge target appears (W46: 10:45/11:15 SMART fallbacks with
// EV_POWER_UNKNOWN). alfen_smart_read_active stays FALSE while idle, so the
// Engine, presenter and learning keep their verified CONNECTED_IDLE path and
// never depend on these extra reads.
const warmIdle = !detailRelevant;
if (!warmIdle) flow.set('alfen_smart_read_active', true);
const tag = warmIdle ? 'EV connected idle (warm)' : 'EV active';
// At most one detail read per 5s; alternate currents and real power.
// Each metric refreshes about every 10s, safely below the EMS 20s freshness gate.
if (lastDetailRequest > 0 && now >= lastDetailRequest &&
    now - lastDetailRequest < 4500) {
    flow.set('alfen_smart_read_reason', tag + '; next detail read scheduled');
    return [stateMsg, null, null];
}
context.set('alfenDetailRequestTsV3', now);
const nextDetail = num(context.get('alfenNextDetailV3'), 0) === 0 ? 0 : 1;
context.set('alfenNextDetailV3', 1 - nextDetail);
const detailMsg = RED.util.cloneMessage(msg);
if (nextDetail === 0) {
    detailMsg.topic = 'alfen_current_poll';
    flow.set('alfen_smart_read_reason', tag + '; reading phase currents');
    return [stateMsg, detailMsg, null];
}
detailMsg.topic = 'alfen_power_poll';
flow.set('alfen_smart_read_reason', tag + '; reading real power');
return [stateMsg, null, detailMsg];

