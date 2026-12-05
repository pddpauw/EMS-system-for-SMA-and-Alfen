// Node-RED function node "Alfen Modbus waakhond v1" (id alfwd_fn_v1)
// =====================================================================
// Alfen Modbus waakhond v1
// Problem (9-10 Nov): after one timeout the Alfen Modbus client stayed in
// state "sending" for 25-55+ minutes; every request was refused.
// This watchdog runs every 10 s (v4.6.2: 5 s). If no VALID Alfen state reading (register
// 1201, polled every 5 s) has arrived for 60 s, it asks the Flex Connector to
// reconnect the "Laadpunt" client with an EMPTIED queue (same host/port).
// v4.6.2 (log 16-28 Nov): ~1x/day the Alfen drops the TCP session; the library's own
// reconnect never recovers, only this forced reconnect does -> outages lasted 60-90 s.
// Now: stale after 25 s (idle polling is every 15 s in SMA/MANUAL), check every 5 s,
// at most one reconnect per 60 s -> outage ~25-30 s.
// - At most one reconnect every 2 minutes (no reconnect storm).
// - It never writes to the Alfen and never changes a charging setpoint.
// - Every action is logged: flow 'ems_alfen_watchdog_v1' + warning in Debug.
// =====================================================================
const now = Date.now();
const STALE_MS = 25000;
const MIN_GAP_MS = 60000;
const HOST = '<ALFEN_IP>';
const PORT = 502;

const lastGood = Number(flow.get('smart_ev_state_last_good_ts')) || 0;
const age = lastGood > 0 ? now - lastGood : null;
let st = flow.get('ems_alfen_watchdog_v1') || { reconnects: 0, events: [] };

// Track how long an outage lasted once readings come back.
if (age !== null && age < 15000 && st.outageSinceTs) {
    const dur = Math.round((now - st.outageSinceTs) / 1000);
    st.events = (st.events || []).concat([{ t: new Date(now).toISOString(), what: 'RECOVERED', outageSec: dur }]).slice(-50);
    st.outageSinceTs = null;
    node.warn('Alfen: metingen terug na ' + dur + ' s storing');
}

const stale = age === null || age > STALE_MS;
if (stale && !st.outageSinceTs) st.outageSinceTs = lastGood > 0 ? lastGood : now;

let out = null;
if (stale && now - (Number(st.lastReconnectTs) || 0) >= MIN_GAP_MS) {
    st.lastReconnectTs = now;
    st.reconnects = (Number(st.reconnects) || 0) + 1;
    st.events = (st.events || []).concat([{ t: new Date(now).toISOString(), what: 'RECONNECT', stateAgeSec: age === null ? null : Math.round(age / 1000) }]).slice(-50);
    node.warn('Alfen: ' + (age === null ? 'nog geen' : Math.round(age / 1000) + ' s geen') + ' geldige status -> verbinding herstarten (wachtrij geleegd)');
    out = { payload: { connectorType: 'TCP', tcpHost: HOST, tcpPort: PORT } };
}
st.lastCheckTs = now;
st.stateAgeSec = age === null ? null : Math.round(age / 1000);
flow.set('ems_alfen_watchdog_v1', st);
node.status({
    fill: stale ? 'red' : 'green', shape: 'dot',
    text: (stale ? 'STORING · ' : 'ok · ') + 'status ' + (age === null ? '?' : Math.round(age / 1000) + ' s') + ' · herstarts: ' + st.reconnects
});
return out;

