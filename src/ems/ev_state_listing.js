// Node-RED function node "EV State listing" (id 5326c02bf9f2dba8)
function regToAscii(reg) {
    reg = Number(reg);
    if (!isFinite(reg)) return "";
    let hi = (reg >> 8) & 0xFF;
    let lo = reg & 0xFF;
    let s = "";
    if (hi >= 32 && hi <= 126) s += String.fromCharCode(hi);
    if (lo >= 32 && lo <= 126) s += String.fromCharCode(lo);
    return s;
}

let b1 = msg.payload?.Byte1;
let b2 = msg.payload?.Byte2;
let EV_State = "";

if (b1 !== undefined || b2 !== undefined) {
    EV_State = String(b1 || "") + String(b2 || "");
} else if (Array.isArray(msg.payload?.data)) {
    let regs = msg.payload.data;
    EV_State = regs.map(regToAscii).join("").replace(/\u0000/g, "").trim();
} else if (Array.isArray(msg.payload)) {
    EV_State = msg.payload.map(regToAscii).join("").replace(/\u0000/g, "").trim();
} else if (Buffer.isBuffer(msg.responseBuffer?.buffer)) {
    EV_State = msg.responseBuffer.buffer.toString("ascii").replace(/\u0000/g, "").trim();
} else if (Buffer.isBuffer(msg.payload?.buffer)) {
    EV_State = msg.payload.buffer.toString("ascii").replace(/\u0000/g, "").trim();
}

const originalAlfenRawExact = String(EV_State||'').replace(/\u0000/g,'').trim();
let match = EV_State.match(/(A|B1|B2|C1|C2|D1|D2|E|F)/);
let parsedOk = !!match;
EV_State = parsedOk ? match[1] : EV_State;

let previousConnected = flow.get("EV_Connected");
let connected = previousConnected === undefined ? false : previousConnected === true;
let charging = flow.get("EV_Charging") === true;
let ready = flow.get("EV_Ready") || "OK";

// Physical Alfen state timestamp is published by the EXISTING decoder.
// Do not update on invalid or partial reads. No additional Modbus polls.
const evRawExact = originalAlfenRawExact;
const physicalCodeExact = /^(A|B1|B2|C1|C2|D1|D2|E|F)$/.test(evRawExact);
if (parsedOk && physicalCodeExact) {
    const tick = Date.now();
    flow.set('smart_ev_state_last_good_ts',tick);
    flow.set('smart_ev_state_code',evRawExact);
    flow.set('smart_ev_state_connected',['B1','B2','C1','C2','D1','D2'].includes(evRawExact));
    flow.set('smart_ev_state_charging',['C2','D2'].includes(evRawExact));
}
if (parsedOk) {
    connected = ["B1", "B2", "C1", "C2", "D1", "D2"].includes(EV_State);
    charging = ["C2", "D2"].includes(EV_State);
    ready = (EV_State === "F") ? "Error" : "OK";
    flow.set("EV_State", EV_State);
    flow.set("EV_Connected", connected);
    flow.set("EV_Charging", charging);
    flow.set("EV_Ready", ready);
    if (charging) flow.set("EV_charging_last_seen_ts", Date.now());
} else {
    flow.set("EV_State_Raw_Last", EV_State);
}

if (connected) flow.set("EV_ever_connected", true);

// ----------------------------------------------------
// EV STATE NODE MUST NOT MODIFY EMS SETTINGS
//
// Connection/reconnection behaviour, master enable,
// Manual/Timer/Solar preferences and EV targets are
// owned by EMS DECISION ENGINE.
//
// This node only reports physical Alfen state.
// ----------------------------------------------------

if (parsedOk && !connected) {

    // A physically disconnected EV cannot consume power,
    // so clear potentially stale measured EV values.
    flow.set("Actual_P_EV", 0);

    flow.set("Actual_I1_EV", 0);
    flow.set("Actual_I2_EV", 0);
    flow.set("Actual_I3_EV", 0);
}

let msg1 = {
    payload: connected ? "CONNECTED" : "NOT CONNECTED",
    color: connected ? "green" : "black"
};
if (ready === "Error") msg1 = { payload:"ERROR", color:"red" };

let msg2 = { payload: charging ? "CHARGING" : "NOT CHARGING" };

let msg_refresh = {
    payload: "refresh_ev_ui",
    topic: "ev_state_refresh",
    EV_State,
    EV_Connected: connected,
    EV_Charging: charging
};

return [msg1, msg2, msg_refresh, msg_refresh];
