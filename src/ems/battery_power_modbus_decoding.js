// Node-RED function node "Battery power Modbus decoding" (id 9e53b7fdf3fd8e35)
function n(v,d=0){
    v = Number(v);
    return isFinite(v) ? v : d;
}

//node.warn("Battery power decoder running");

// User convention everywhere in this EMS:
//   P_Batt > 0 = battery DISCHARGING to the home
//   P_Batt < 0 = battery CHARGING
//
// The SBS Modbus PAC3 sign can differ by register/source/firmware. In this flow
// we keep the sign as read because your current working state showed discharge
// correctly as positive. If your battery displays the wrong sign, change only this
// one line to: let P_net_batt_charge = -rawPac3;
let rawPac3 = n(msg.payload.PAC3, null);

if (rawPac3 === null || !isFinite(rawPac3) || rawPac3 === 2147483647 || rawPac3 === -2147483648 || rawPac3 === 4294967295) {
    node.warn("Invalid battery power from Modbus: " + JSON.stringify(msg.payload));
    return null; // keep previous good value
}

let P_net_batt_charge = rawPac3;

// Store a recent non-zero value. This protects the dashboard/home calculation
// against occasional SBS read dropouts where the battery value briefly becomes 0.
if (Math.abs(P_net_batt_charge) > 250) {
    flow.set("P_Batt_last_nonzero", P_net_batt_charge);
    flow.set("P_Batt_last_nonzero_seen", Date.now());
}

let U1 = n(flow.get("U1"), 230);
if (U1 < 180 || U1 > 260) U1 = 230;

let I_net_batt_charge = Math.round((P_net_batt_charge / U1) * 10) / 10;
let soc = n(flow.get("Battery_Soc"), n(flow.get("Battery_Charge"), 0));

msg.payload = {
    rawPac3,
    P_net_batt_charge,
    P_batt_charge: soc,
    I_net_batt_charge,
    P1_net_batt_charge: P_net_batt_charge,
    P2_net_batt_charge: 0,
    P3_net_batt_charge: 0
};
msg.topic = "Storage";

flow.set("P_Batt_raw_modbus", rawPac3);
flow.set("P_Batt", P_net_batt_charge);
flow.set("P1_Batt", P_net_batt_charge);
flow.set("P2_Batt", 0);
flow.set("P3_Batt", 0);
flow.set("I1_Batt", I_net_batt_charge);
flow.set("I2_Batt", 0);
flow.set("I3_Batt", 0);
flow.set("sma_battery_power_modbus_last_good", Date.now());
flow.set("diag_battery_power_read_ts", Date.now());

return msg;
