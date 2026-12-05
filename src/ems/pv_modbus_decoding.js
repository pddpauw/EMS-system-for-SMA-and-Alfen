// Node-RED function node "PV Modbus decoding" (id 1fd855238fbcc027)
function n(v,d=0){ v=Number(v); return isFinite(v)?v:d; }
let P_generate_by_PV = Math.max(0, n(msg.payload.P_generate_by_PV));
let U1=n(flow.get("U1"),230), U2=n(flow.get("U2"),230), U3=n(flow.get("U3"),230);
let P_generate_by_PV_L1=Math.round(P_generate_by_PV/3);
let P_generate_by_PV_L2=Math.round(P_generate_by_PV/3);
let P_generate_by_PV_L3=Math.round(P_generate_by_PV/3);
let I_generate_by_PV_I1=Math.round(P_generate_by_PV_L1/U1);
let I_generate_by_PV_I2=Math.round(P_generate_by_PV_L2/U2);
let I_generate_by_PV_I3=Math.round(P_generate_by_PV_L3/U3);
let I_generate_by_PV=I_generate_by_PV_I1+I_generate_by_PV_I2+I_generate_by_PV_I3;
let PV_efficiency = n(flow.get("PV_efficiency"),0);
msg.payload = {P_generate_by_PV, P_generate_by_PV_L1, P_generate_by_PV_L2, P_generate_by_PV_L3, I_generate_by_PV_I1, I_generate_by_PV_I2, I_generate_by_PV_I3, I_generate_by_PV, PV_efficiency};
msg.topic = "Inverter";
flow.set("P_PV", P_generate_by_PV);
flow.set("P1_PV", P_generate_by_PV_L1);
flow.set("P2_PV", P_generate_by_PV_L2);
flow.set("P3_PV", P_generate_by_PV_L3);
flow.set("I1_PV", I_generate_by_PV_I1);
flow.set("I2_PV", I_generate_by_PV_I2);
flow.set("I3_PV", I_generate_by_PV_I3);
flow.set("I_PV", I_generate_by_PV);
flow.set("sma_pv_modbus_last_good", Date.now());
flow.set("diag_pv_read_ts", Date.now());
return msg;
