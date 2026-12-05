// Node-RED function node "D2 button: {{msg.label}}" (id d2a_manual_discharge_test_btn_v1)
// Dashboard 1 -> 2: msg.label / msg.background / msg.enabled -> D2 button
// The old flows colour the active button (green = on, red = off) and grey/white the other one;
// in 'auto' mode they send an empty label. D2: same meaning, clear colours, label always visible.
const FALLBACK = "ONTLAADTEST";
// v7: page view (msg._d2cache) -> repeat the last label/colours (also after a redeploy of the new dashboard)
if (msg._d2cache) {
    const c = context.get('u'), en = context.get('en');
    if (!c && en === undefined) return null;
    const r = {}; if (c) r.ui_update = c; if (en !== undefined) r.enabled = en;
    return r;
}
if (msg.enabled !== undefined) context.set('en', msg.enabled);
const COL = { green: ['#2e9e4f', '#ffffff'], red: ['#d64541', '#ffffff'], grey: ['#e3e7ec', '#4a5260'],
              gray: ['#e3e7ec', '#4a5260'], white: ['#e3e7ec', '#4a5260'], blue: ['#0094CE', '#ffffff'] };
const u = {};
if (msg.label !== undefined) u.label = String(msg.label) || FALLBACK;
if (msg.background !== undefined) {
    const c = COL[String(msg.background).toLowerCase()];
    if (c) { u.buttonColor = c[0]; u.textColor = c[1]; } else u.buttonColor = String(msg.background);
}
if (msg.color !== undefined && u.textColor === undefined) u.textColor = String(msg.color);
if (Object.keys(u).length) {
    msg.ui_update = Object.assign({}, msg.ui_update, u);
    context.set('u', Object.assign({}, context.get('u'), u));
}
return msg;
