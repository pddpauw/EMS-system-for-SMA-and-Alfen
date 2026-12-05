// Node-RED function node "Parse Alfen actual power" (id f7fb9c6f5b0ed47a)
function regsFromMsg(msg) {
    if (Array.isArray(msg.payload?.data)) return msg.payload.data.map(Number);
    if (Array.isArray(msg.payload)) return msg.payload.map(Number);
    if (Buffer.isBuffer(msg.responseBuffer?.buffer)) {
        const b = msg.responseBuffer.buffer;
        let regs = [];
        for (let i = 0; i + 1 < b.length; i += 2) regs.push(b.readUInt16BE(i));
        return regs;
    }
    if (Buffer.isBuffer(msg.payload?.buffer)) {
        const b = msg.payload.buffer;
        let regs = [];
        for (let i = 0; i + 1 < b.length; i += 2) regs.push(b.readUInt16BE(i));
        return regs;
    }
    return [];
}
function floatBE(regs, i) {
    if (regs.length < i + 2) return 0;
    const b = Buffer.alloc(4);
    b.writeUInt16BE(regs[i] & 0xFFFF, 0);
    b.writeUInt16BE(regs[i + 1] & 0xFFFF, 2);
    let v = b.readFloatBE(0);
    return Number.isFinite(v) ? v : NaN;
}
let regs = regsFromMsg(msg);
if (regs.length < 2) { node.warn('Alfen real-power read rejected: fewer than 2 registers'); return null; }
let p = Math.abs(floatBE(regs, 0));
if (!Number.isFinite(p) || p > 30000) {
    node.warn('Alfen real-power read rejected: invalid watt value'); return null;
}
if (p < 20) p = 0;
// A VALID measured 0W is 0W: never replace it with an older phase-current
// estimate and then mark the REAL POWER register as freshly measured.
let actual = p;

flow.set('Actual_P_EV_Alfen_Power', p);
flow.set('Actual_P_EV', actual);
flow.set('Actual_P_EV_source', 'Alfen real power');
flow.set('alfen_actual_power_last_good', Date.now());
flow.set("diag_alfen_read_ts", Date.now());

msg.payload = { P_Alfen: p, P_from_current: flow.get('Actual_P_EV_from_current') ?? null, P_EV: actual };
return msg;
