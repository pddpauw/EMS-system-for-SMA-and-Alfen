// Node-RED function node "Modbus Slave Max Current" (id 0289e9e1546584fc)
// ALFEN CURRENT WRITER v2 - bounded retries + actual applied-current verification.
// Existing single output to "Write Modbus EV" remains unchanged.
// IMPORTANT: "last_alfen_current_write" is a REQUEST record, NOT an ACK.
function num(v, fallback = null) {
    if (v === null || v === undefined || v === '') return fallback;
    const x = Number(v);
    return Number.isFinite(x) ? x : fallback;
}
const now = Date.now();
const minGapMs = 5000;
const retryUnverifiedMs = 20000;
const heartbeatMs = 60000;

let currentA = num(msg.alfen_current_a);
if (currentA === null) return null;
currentA = Math.round(Math.max(0, Math.min(16, currentA)) * 10) / 10;

const connected = flow.get('EV_Connected') === true;
const lastStateTs = num(flow.get('smart_ev_state_last_good_ts'), 0);
const verifiedEvState = lastStateTs > 0 &&
    now >= lastStateTs && (now - lastStateTs <= 20000);

// PHYSICAL UNPLUG GUARD (2026-11-01)
// A newly decoded, fresh Alfen state A proves that no EV is connected.
// In this situation we do not need an endless sequence of 0 A writes
// while waiting for a 1206 verification response that may never arrive.
// Keep the previous stop-pending flag and last request UNCHANGED: when a
// vehicle reconnects, the existing fail-closed zero/target logic resumes.
// Do not apply this guard when EV state is unknown/stale, or on an error
// state (E/F): in those cases, the existing zero-stop failsafe is retained.
const physicallyUnplugged =
    verifiedEvState &&
    flow.get('EV_Connected') === false &&
    flow.get('smart_ev_state_connected') === false &&
    flow.get('smart_ev_state_code') === 'A';
if (physicallyUnplugged) {
    return null; // No EV physically present: no 1210 Modbus WRITE.
}

// Fail-closed: a positive charger limit requires a freshly observed EV state.
// Send 0 A instead if state is lost (if a prior positive limit was issued).
if (!connected || !verifiedEvState) currentA = 0;

const last = flow.get('last_alfen_current_write') || {};
const lastA = num(last.currentA);
const lastTs = num(last.ts, 0);
const ageMs = lastTs > 0 ? now - lastTs : Infinity;

const appliedA = num(flow.get('alfen_actual_applied_current'));
const appliedTs = num(flow.get('diag_alfen_verify_ts'), 0);
const verifiedAfterRequest = lastA !== null && appliedA !== null &&
    lastTs > 0 && appliedTs >= lastTs && appliedTs <= now &&
    Math.abs(appliedA - lastA) <= 0.3;

let stopPending = flow.get('alfen_zero_stop_pending_v2') === true;
if (verifiedAfterRequest && lastA === 0) {
    stopPending = false;
    flow.set('alfen_zero_stop_pending_v2', false);
}

// These fields describe the *most recent* request; no Modbus transport ACK
// and certainly no physical current feedback is inferred from sending.
flow.set('alfen_write_current_verified', verifiedAfterRequest);
flow.set('alfen_write_current_requested_a', lastA);
flow.set('alfen_write_current_applied_a', appliedA);

const wasNonZero = lastA !== null && lastA > 0.1;
const wantsCharge = connected && verifiedEvState && currentA > 0.1;
const targetChanged = lastA === null || Math.abs(lastA - currentA) >= 0.1;

// No need to send zero at idle on a system that never requested nonzero.
if (!wantsCharge && !wasNonZero && !stopPending) {
    return null;
}

if (lastTs > 0 && ageMs < minGapMs) return null;

let reason = null;
if (targetChanged) {
    reason = currentA === 0 ? 'STOP_OR_FAILSAFE' : 'TARGET_CHANGED';
} else if (wantsCharge && ageMs >= heartbeatMs) {
    reason = 'HEARTBEAT';
} else if (!verifiedAfterRequest && ageMs >= retryUnverifiedMs) {
    reason = currentA === 0 ? 'STOP_UNVERIFIED_RETRY' : 'UNVERIFIED_RETRY';
}
if (!reason) return null;

// Float32 big-endian encoding of the EXACT value being requested.
const b = Buffer.alloc(4);
b.writeFloatBE(currentA, 0);
const registers = [b.readUInt16BE(0), b.readUInt16BE(2)];
msg.alfen_current_a = currentA;
msg.payload = { value: registers, fc: 16, unitid: 1, address: 1210, quantity: 2 };

if (currentA === 0 && wasNonZero) {
    stopPending = true;
}
if (currentA > 0.1) {
    stopPending = false;
}
flow.set('alfen_zero_stop_pending_v2', stopPending);
flow.set('last_alfen_current_write', { currentA, ts: now });
flow.set('alfen_write_current_verified', false);
flow.set('diag_alfen_write_ts', now); // write REQUEST timestamp, not physical ACK
flow.set('diag_alfen_write_value', currentA);
flow.set('diag_alfen_write_reason', reason);
return msg;

