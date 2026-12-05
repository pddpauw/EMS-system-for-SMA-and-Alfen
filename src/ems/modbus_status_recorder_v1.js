// Node-RED function node "Modbus status-recorder v1" (id mbst_fn_v1)
// =====================================================================
// Modbus status-recorder v1 (READ ONLY)
// Fed by a Status node scoped to the battery Modbus nodes. Stores every
// CHANGE of their status text (connected / reconnecting / queueing /
// failure ...) with a timestamp, so a lost write can be matched to what
// the connection was doing at that moment.
// flow 'ems_modbus_status_log_v1': last 300 changes, max 6 hours.
// msg.topic === 'dump' (from the inject): output the log to Debug.
// =====================================================================
const now = Date.now();
let log = flow.get('ems_modbus_status_log_v1');
if (!Array.isArray(log)) log = [];

if (msg.topic === 'dump') {
    const since = now - 2 * 3600000;
    const rows = log.filter(x => x.ts >= since).map(x => ({
        t: new Date(x.ts).toLocaleTimeString('nl-BE'), node: x.node, fill: x.fill, text: x.text
    }));
    node.status({ fill: 'green', shape: 'dot', text: rows.length + ' wijzigingen (2 u)' });
    return { topic: 'Modbus-statuswijzigingen laatste 2 u (' + rows.length + ')', payload: rows.slice(-150) };
}

const st = msg.status || {};
const src = st.source || {};
const name = String(src.name || src.id || 'onbekend');
const text = String(st.text || '').slice(0, 120);
const fill = st.fill || null;

// Keep only real changes per node (the modbus nodes repeat their status).
const lastPerNode = context.get('lastPerNode') || {};
if (lastPerNode[name] === fill + '|' + text) return null;
lastPerNode[name] = fill + '|' + text;
context.set('lastPerNode', lastPerNode);

log.push({ ts: now, node: name, fill, text });
log = log.filter(x => x.ts >= now - 6 * 3600000).slice(-300);
flow.set('ems_modbus_status_log_v1', log);
node.status({ fill: 'blue', shape: 'ring', text: name.slice(0, 22) + ': ' + text.slice(0, 30) });
return null;

