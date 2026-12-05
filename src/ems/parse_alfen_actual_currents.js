// Node-RED function node "Parse Alfen actual currents" (id 2bbabf0f231f21ee)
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
// Invalid/short Modbus data is NOT a fresh physical sample. A zero response
// can be valid; an absent/NaN/implausible response cannot be stamped good.
if (regs.length < 6) { node.warn('Alfen current read rejected: fewer than 6 registers'); return null; }
let i1 = Math.abs(floatBE(regs, 0));
let i2 = Math.abs(floatBE(regs, 2));
let i3 = Math.abs(floatBE(regs, 4));
if ([i1,i2,i3].some(x => !Number.isFinite(x) || x > 80)) {
    node.warn('Alfen current read rejected: non-physical phase current'); return null;
}
if (i1 < 0.05) i1 = 0;
if (i2 < 0.05) i2 = 0;
if (i3 < 0.05) i3 = 0;

flow.set('Actual_I1_EV', i1);
flow.set('Actual_I2_EV', i2);
flow.set('Actual_I3_EV', i3);
flow.set('Actual_I_EV_Max', Math.max(i1, i2, i3));
flow.set('Actual_I_EV_Sum', i1 + i2 + i3);
flow.set('alfen_actual_current_last_good', Date.now());

let pFromI = (i1 + i2 + i3) * 230;
flow.set('Actual_P_EV_from_current', pFromI);

msg.payload = { I1:i1, I2:i2, I3:i3, P_from_current:pFromI };
flow.set("diag_alfen_read_ts", Date.now());
return msg;
