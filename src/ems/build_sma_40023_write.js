// Node-RED function node "Build SMA 40023 write" (id 5f1d4fe1ea1aade3)
// SMA PV 40023 — desired setpoint -> rate-limited, individually tracked FC6 write.
// Replaces the existing "Build SMA 40023 write" Function node (ONE output).
// FC6 success is a Modbus transport ACK, NOT proof of physical curtailment.
// Register 40023 is WRITE-ONLY in many SMA Sunny Tripower Modbus profiles;
// therefore readback is optional, never assumed available.
const UNIT_ID = 3;
const SMA_REGISTER = 40023;
const ZERO_BASED_ADDRESSING = false; // Preserve existing, known-working address convention.
const MIN_WRITE_GAP_MS = 5000;
const ACK_DEADLINE_MS = 25000;
const FIRST_RETRY_MS = 60000;
const MAX_RETRY_MS = 600000;
const ACTIVE_LIMIT_REFRESH_MS = 300000; // Refresh <10kW setpoint at most once every 5 min.

let kw = Number(msg.payload);
if (!Number.isFinite(kw)) {
    node.warn('PV 40023: invalid requested kW; no Modbus write');
    return null;
}
kw = Math.round(Math.max(0, Math.min(10, kw)) * 10) / 10;
const registerValue = Math.round(kw * 1000); // 10 kW => 10000 => 100.00%.
const now = Date.now();
const state = flow.get('pv_limit_write_state') || {};
const priorDesired = state.desired || null;
const changed = !priorDesired || priorDesired.registerValue !== registerValue;
state.desired = { kw, registerValue, ts: changed ? now : (priorDesired.ts || now) };
flow.set('pv_limit_requested_kw', kw);
flow.set('pv_limit_requested_register', registerValue);

// Never overlap writes, including when the requested value changes during an ACK wait.
if (state.pending) {
    const age = now - Number(state.pending.ts || 0);
    if (age >= 0 && age < ACK_DEADLINE_MS) {
        state.status = 'WAIT_TRANSPORT_ACK';
        flow.set('pv_limit_write_state', state);
        return null;
    }
    state.lastError = { ts: now, reason: 'PV_40023_ACK_TIMEOUT', requestId: state.pending.id };
    state.failuresInRow = Math.min(20, (Number(state.failuresInRow) || 0) + 1);
    state.pending = null;
    state.status = 'TRANSPORT_ACK_TIMEOUT_BACKOFF';
}

const lastAck = state.lastAck || null;
const ackMatchesDesired = !!lastAck &&
    lastAck.registerValue === registerValue &&
    Number.isFinite(Number(lastAck.ts)) &&
    lastAck.ts >= Number((state.lastAttempt || {}).ts || 0);

// Successful requests are not re-sent just because the EMS runs every 5s.
// 10 kW is the normal fully-open state: never heartbeat it while confirmed.
if (ackMatchesDesired) {
    const age = now - lastAck.ts;
    if (kw >= 10 || (age >= 0 && age < ACTIVE_LIMIT_REFRESH_MS)) {
        state.status = 'TRANSPORT_ACK_ONLY';
        flow.set('pv_limit_write_state', state);
        return null;
    }
}

const prevAttempt = state.lastAttempt || null;
if (prevAttempt) {
    const age = now - Number(prevAttempt.ts || 0);
    if (age >= 0 && age < MIN_WRITE_GAP_MS) {
        flow.set('pv_limit_write_state', state);
        return null;
    }
    // Only impose exponential retry backoff on repeated *same-value* failures.
    // A NEW desired setpoint (including releasing to 10 kW) is allowed after 5s.
    const sameValueFailed = !ackMatchesDesired &&
        prevAttempt.registerValue === registerValue &&
        (Number(state.failuresInRow) || 0) > 0;
    if (sameValueFailed) {
        const retryLevel = Math.min(4, Math.max(0, Number(state.failuresInRow) - 1));
        const retryWait = Math.min(MAX_RETRY_MS, FIRST_RETRY_MS * Math.pow(2, retryLevel));
        if (age >= 0 && age < retryWait) {
            state.status = 'TRANSPORT_RETRY_BACKOFF';
            state.nextRetryTs = prevAttempt.ts + retryWait;
            flow.set('pv_limit_write_state', state);
            return null;
        }
    }
}

const id = `${now}-PV40023-${Math.random().toString(36).slice(2,9)}`;
state.pending = { id, kw, registerValue, ts: now };
state.lastAttempt = { id, kw, registerValue, ts: now };
state.attemptCount = (Number(state.attemptCount) || 0) + 1;
state.nextRetryTs = null;
state.status = 'WAIT_TRANSPORT_ACK';
flow.set('pv_limit_write_state', state);
flow.set('diag_pv_write_attempt_ts', now);
flow.set('diag_pv_write_attempt_value', registerValue);

msg.payload = {
    value: registerValue,
    fc: 6,
    unitid: UNIT_ID,
    address: ZERO_BASED_ADDRESSING ? SMA_REGISTER - 1 : SMA_REGISTER,
    quantity: 1
};
msg.topic = `Set SMA max output to ${kw} kW`;
msg.sma_limit_kw = kw;
msg.sma_limit_percent = kw * 10;
msg.sma_register_value = registerValue;
msg._ems_pv_write = { id, register: SMA_REGISTER, kw, registerValue, ts: now };
return msg;

