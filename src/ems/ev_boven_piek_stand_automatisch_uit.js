// Node-RED function node "EV boven piek: stand + automatisch uit" (id evop_fn)
// =====================================================================
// v4.9.0 — manual EV charging above the capacity-tariff peak (user 30/11 22:08)
// The switch 'Handmatig: boven capaciteitstarief-piek' (settings 'ev_manual_over_peak') lets
// MANUAL EV charging ignore the 8 kW quarter-hour cap (the Engine's peak guard steps aside).
// This node:
//   * switches it OFF again when the car is unplugged or another (or no) EV mode is chosen
//     (output 2 -> settings node, same message as the dashboard switch);
//   * shows the state: output 1 -> the switch, output 3 -> red warning in the EV card,
//     output 4 -> red banner on the Home page of the new dashboard.
// Input: tick every 5 s.
// =====================================================================
const now = Date.now();
const s = flow.get('ems_settings') || {};
const on = s.ev_manual_over_peak === true;
const manualSel = s.ev_manual === true || s.ev_manual_pre_disconnect === true;
const conn = flow.get('EV_Connected') === true;
const pg = flow.get('peak_guard_v1') || {};
const evW = Number(flow.get('Actual_P_EV')) || 0;
const out = [null, null, null, null];

// ---- automatic OFF: car unplugged (connected -> not connected) or manual mode not chosen
const wasConn = context.get('conn');
context.set('conn', conn);
let why = null;
if (on && wasConn === true && !conn) why = 'auto losgekoppeld';
else if (on && !manualSel) why = 'laadmodus is niet meer Handmatig';
if (why) {
    if (now - (context.get('offTs') || 0) > 30000) {
        context.set('offTs', now);
        out[1] = { topic: 'ev_manual_over_peak', payload: false };
        node.warn('EV boven capaciteitstarief-piek: automatisch UIT (' + why + ')');
    }
}

// ---- display (on change, otherwise every 30 s)
const r1 = x => Math.round(x * 10) / 10;
const st = {
    on: on,
    charging: on && evW > 1000,
    kw: evW > 1000 ? r1(evW / 1000) : 0,
    qkw: Number.isFinite(Number(pg.quarterForecastKw)) ? r1(Number(pg.quarterForecastKw)) : null,
    capKw: Number(pg.capW) > 0 ? r1(Number(pg.capW) / 1000) : 8,
    monthKw: Number(pg.monthPeakW) > 0 ? r1(Number(pg.monthPeakW) / 1000) : null
};
const key = JSON.stringify(st);
if (key !== context.get('key') || now - (context.get('ts') || 0) > 30000) {
    context.set('key', key); context.set('ts', now);
    out[0] = { payload: on };
    out[2] = { payload: st };
    out[3] = { payload: st };
}
node.status({ fill: on ? 'red' : 'grey', shape: 'dot', text: on ? 'boven piek TOEGELATEN' + (st.charging ? ' · EV ' + st.kw + ' kW' : '') : 'binnen de piek' });
return out;

