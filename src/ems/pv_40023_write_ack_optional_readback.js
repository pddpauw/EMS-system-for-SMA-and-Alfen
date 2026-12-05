// Node-RED function node "PV 40023 — write ACK + optional readback" (id cde6b355f98b43be)
// SMA PV 40023 — process (1) FC6 write-success callback and (2) optional FC3 read.
// Replaces "Store PV verification" (ONE output). Connect additionally the FIRST
// output of existing "Write SMA limit" to THIS node, keeping its existing FC3 input.
// This NEVER conflates a transport ACK with a physical register readback.

const now = Date.now();
const tag = msg._ems_pv_write;
if (tag && Number(tag.register) === 40023) {
    const state = flow.get('pv_limit_write_state') || {};
    if (!state.pending || state.pending.id !== tag.id) {
        state.ignoredLateAckCount = (Number(state.ignoredLateAckCount) || 0) + 1;
        flow.set('pv_limit_write_state', state);
        return null;
    }
    const p = msg.payload;
    const failed = Boolean(msg.error || (p && (p.error || p.exceptionCode)));
    if (failed) {
        state.lastError = { ts: now, reason: 'PV_40023_WRITE_CALLBACK_ERROR', requestId: tag.id };
        state.failuresInRow = Math.min(20, (Number(state.failuresInRow) || 0) + 1);
        state.status = 'TRANSPORT_WRITE_ERROR';
        state.pending = null;
    } else {
        const ack = {
            id: tag.id,
            kw: tag.kw,
            registerValue: tag.registerValue,
            ts: now,
            latencyMs: now - Number(tag.ts || now),
            transportOnly: true
        };
        state.lastAck = ack;
        state.pending = null;
        state.lastError = null;
        state.failuresInRow = 0;
        state.status = 'TRANSPORT_ACK_ONLY';
        // Preserve legacy keys but WRITE them only after an actual Modbus callback.
        flow.set('last_sma_40023_write', { kw: tag.kw, registerValue: tag.registerValue, ts: now, transportOnly: true });
        flow.set('diag_pv_write_ts', now);
        flow.set('diag_pv_write_value', tag.registerValue);
        flow.set('diag_pv_write_kw', tag.kw);
        flow.set('diag_pv_write_ack_latency_ms', ack.latencyMs);
    }
    flow.set('pv_limit_write_state', state);
    return null; // The callback is an ACK, not a new PV measurement.
}

// FC3 verification is OPTIONAL. For many Sunny Tripower profiles 40023 is WO.
// Do not use missing readback as proof that a transport-confirmed write failed.
function regsFromMsg(m) {
    if (Array.isArray(m.payload?.data)) return m.payload.data.map(Number);
    if (Array.isArray(m.payload)) return m.payload.map(Number);
    if (Buffer.isBuffer(m.responseBuffer?.buffer)) {
        const b = m.responseBuffer.buffer;
        const out = [];
        for (let i = 0; i + 1 < b.length; i += 2) out.push(b.readUInt16BE(i));
        return out;
    }
    return [];
}
const regs = regsFromMsg(msg);
const value = Number(regs[0]);
if (!Number.isInteger(value) || value < 0 || value > 10000) return null;
const percent = value / 100;
const kw = value / 1000;
flow.set('pv_actual_limit_register', value);
flow.set('pv_actual_limit_percent', percent);
flow.set('pv_actual_limit_kw', kw);
flow.set('diag_pv_verify_ts', now);
const state = flow.get('pv_limit_write_state') || {};
state.lastReadback = { registerValue: value, kw, ts: now };
state.readbackMatchesDesired = !!state.desired && state.desired.registerValue === value;
state.status = state.readbackMatchesDesired ? 'READBACK_MATCH' : 'READBACK_DIFFERS';
flow.set('pv_limit_write_state', state);
msg.payload = { device: 'PV', register: 40023, raw: value, percent, kw, readback: true };
return msg;

