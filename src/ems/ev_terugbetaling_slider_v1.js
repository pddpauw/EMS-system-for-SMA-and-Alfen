// Node-RED function node "EV-terugbetaling slider v1" (id evreimb_setfn_v1)
// EV-terugbetaling slider v1 — schrijft ALLEEN flow 'ev_reimbursement_c_kwh' (c/kWh).
// Wordt gebruikt door 'Log EMS financials' (Teruggave EV) en later door de EV-laadlogica.
const v = Number(msg.payload);
if (!Number.isFinite(v) || v < 0 || v > 100) return null;
flow.set('ev_reimbursement_c_kwh', v);
node.status({ fill: 'green', shape: 'dot', text: 'EV terugbetaling ' + v.toFixed(1) + ' c/kWh' });
return null;
