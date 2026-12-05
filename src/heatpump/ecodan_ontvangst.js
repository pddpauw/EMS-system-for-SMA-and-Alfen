// Node-RED function node "Ecodan ontvangst" (id wp_rx_fn)
// =====================================================================
// Ecodan receive (Warmtepomp tab) — v3.7.0
// Parses "REPLY=key:value" / "HEARTBEAT" from the ESP (UDP 1246) into
// global 'ecodan' = {v:{key:value}, t:{key:ts}, lastRx, fw, events[]}
// and forwards every REPLY to the writer for confirmation tracking.
// =====================================================================
const p = String(msg.payload || '').trim();
const now = Date.now();
const e = global.get('ecodan') || { v: {}, t: {}, lastRx: 0, fw: null, events: [] };
e.lastRx = now;
let out = null;
const m = /^REPLY=([^:]+):(.*)$/.exec(p);
if (m) {
    const k = m[1].trim(), v = m[2].trim();
    if (k === 'boot') e.fw = v;
    if (k === 'error' || k === 'expired' || k === 'watchdog' || k === 'boot') {
        e.events.unshift({ ts: now, k: k, v: v });
        if (e.events.length > 20) e.events.length = 20;
    }
    if (k !== 'error' && k !== 'expired' && k !== 'watchdog' && k !== 'ping' && k !== 'uptime') {
        e.v[k] = v; e.t[k] = now;
    }
    out = { topic: 'reply', k: k, v: v };
}
global.set('ecodan', e);
node.status({ fill: e.v.link === 'ok' ? 'green' : 'yellow', shape: 'dot',
    text: (e.v.status || '?') + ' · boiler ' + (e.v.dhwTemp || '?') + ' °C · ' + new Date(now).toTimeString().slice(0, 8) });
return out;

