// Node-RED function node "Store Alfen verification" (id e59d7c791b074f34)
function regsFromMsg(msg) {
    if (Array.isArray(msg.payload?.data)) return msg.payload.data.map(Number);
    if (Array.isArray(msg.payload)) return msg.payload.map(Number);
    if (Buffer.isBuffer(msg.responseBuffer?.buffer)) {
        const b = msg.responseBuffer.buffer;
        let regs = [];
        for (let i = 0; i + 1 < b.length; i += 2) regs.push(b.readUInt16BE(i));
        return regs;
    }
    return [];
}
function floatBE(regs, i) {
    if (regs.length < i + 2) return null;
    const b = Buffer.alloc(4);
    b.writeUInt16BE(regs[i] & 0xFFFF, 0);
    b.writeUInt16BE(regs[i + 1] & 0xFFFF, 2);
    let v = b.readFloatBE(0);
    return isFinite(v) ? v : null;
}
let currentA = floatBE(regsFromMsg(msg), 0);
if (currentA === null) return null;
currentA = Math.round(currentA * 10) / 10;
flow.set("alfen_actual_applied_current", currentA);
flow.set("diag_alfen_verify_ts", Date.now());
msg.payload = {device:"Alfen", register:"1206-1207", applied_current_a:currentA};
return msg;
