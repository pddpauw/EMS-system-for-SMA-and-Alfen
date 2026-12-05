// Node-RED function node "Node-RED blokkade-monitor v1" (id lagmon_fn_v1)
// =====================================================================
// Node-RED blokkade-monitor v1.2 (READ ONLY) — v1.2: debug pas vanaf 2 s, ts per event
// (voor de incident-logger); v1.1: incl. SMART sectietijden
// Runs every 1 s. If Node-RED was blocked, the tick arrives late:
// the delay is the blocking time. Events > 1 s are stored with the
// last SMART optimiser timing, so we can see whether SMART caused it.
// Flow context: ems_eventloop_lag_v1 (last 30 events + 10-min maximum).
// =====================================================================
const now = Date.now();
const last = context.get('last') || 0;
context.set('last', now);
if (!last) { node.status({ fill: 'grey', shape: 'ring', text: 'gestart' }); return null; }
const lagMs = Math.max(0, now - last - 1000);

let st = flow.get('ems_eventloop_lag_v1') || { events: [], window: [] };
st.window = (st.window || []).filter(x => now - x.ts < 600000);
st.window.push({ ts: now, lagMs });
const max10 = st.window.reduce((m, x) => Math.max(m, x.lagMs), 0);

let out = null;
if (lagMs > 1000) {
    const smart = flow.get('smart_optimiser_timing_v1') || null;
    const ev = {
        ts: now,
        t: new Date(now).toLocaleTimeString('nl-BE'),
        blockedSec: Math.round(lagMs / 100) / 10,
        smartRanSecAgo: smart ? Math.round((now - smart.ts) / 1000) : null,
        smartMs: smart ? smart.ms : null,
        smartPasses: smart ? smart.passes ?? null : null,
        smartSlots: smart ? smart.slots ?? null : null,
        smartSections: smart ? smart.sections || null : null
    };
    st.events = (st.events || []).concat([ev]).slice(-30);
    // Alles >= 1 s wordt bewaard (en door de incident-logger in het bestand gezet);
    // alleen blokkades >= 2 s verschijnen nog in het debugvenster.
    if (lagMs >= 2000) out = { topic: 'Node-RED blokkade', payload: ev };
}
st.max10minMs = max10;
st.updatedTs = now;
flow.set('ems_eventloop_lag_v1', st);
node.status({
    fill: max10 > 2000 ? 'red' : max10 > 500 ? 'yellow' : 'green', shape: 'dot',
    text: 'max blokkade 10 min: ' + (max10 / 1000).toFixed(1) + ' s · events: ' + st.events.length
});
return out;

