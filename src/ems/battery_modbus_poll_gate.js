// Node-RED function node "Battery Modbus poll gate" (id 1a9ce42ff049922d)
// Modbus read gate v3.3.5 — prioritize a SHORT battery WRITE.
// No new writes, no synthetic values. Keep original pause override.
const now = Date.now();
const pauseUntil = Number(flow.get('battery_modbus_pause_until')) || 0;
if (now < pauseUntil) return null;

// Read and WRITE use separate TCP clients, but share the same physical
// SBS inverter.  Avoid a poll in the first 12s of a critical 40151/40149
// write IF this measurement was still recently received.  If data is
// already ageing, permit a real read so safety gates can recover.
const control = flow.get('ems_writer_40151') || {};
const power = flow.get('ems_writer_40149') || {};
const recentPending = [control.pending, power.pending].some(p => {
    const ts = Number(p && p.ts);
    return ts > 0 && now >= ts && now - ts < 12000;
});
const lastGood = Number(flow.get('diag_battery_soc_read_ts')) || 0;
const freshEnoughToWait = lastGood > 0 && now >= lastGood &&
    now - lastGood < 150000;
if (recentPending && freshEnoughToWait) {
    const state = flow.get('ems_modbus_read_deferred_v335') || { POWER: 0, SOC: 0 };
    state.SOC = Math.min(1000000, (Number(state.SOC) || 0) + 1);
    state.lastTs = now;
    flow.set('ems_modbus_read_deferred_v335', state);
    return null;
}
return msg;

