// Node-RED function node "Warmtepomp-regel stroomschema (v4.5)" (id v450_wpline_fn)
// v4.5.0: one line about the heat pump for the power-flow card (EMS tab).
// Reads global 'wp_status' (written by the heat-pump planner every 15 s) and sends
// topic 'wp_line' to "power flow graph" when it changes, and at least every 30 s
// (so the line comes back quickly after a page refresh). Display only.
const s = global.get('wp_status');
const now = Date.now();
const p = (!s || now - s.ts > 3 * 60000)
    ? { state: 'off', label: 'WARMTEPOMP', text: 'geen gegevens van de planner' }
    : { state: s.state, label: s.label, text: s.text };
const key = JSON.stringify(p);
if (key === context.get('last') && now - (context.get('lastTs') || 0) < 30000) return null;
context.set('last', key);
context.set('lastTs', now);
node.status({ fill: p.state === 'off' ? 'grey' : 'green', shape: 'dot', text: p.label + ': ' + p.text });
return { topic: 'wp_line', payload: p };

