// Node-RED function node "huidige waarde → slider" (id evreimb_initfn_v1)
// EV-terugbetaling slider v1 — zet de slider bij deploy op de huidige waarde (standaard 30 c/kWh).
const v = Number(flow.get('ev_reimbursement_c_kwh'));
msg.payload = Number.isFinite(v) ? v : 30;
return msg;
