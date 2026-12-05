// Node-RED function node "Calculate Float32" (id c47297c84041ce03)
const float = Number(msg.payload);
if (!isFinite(float)) return null;

msg.alfen_current_a = float;

const buffer = new ArrayBuffer(4);
const view = new DataView(buffer);
view.setFloat32(0, float);

const reg1 = view.getUint16(0);
const reg2 = view.getUint16(2);

msg.payload = [reg1, reg2];
return msg;
