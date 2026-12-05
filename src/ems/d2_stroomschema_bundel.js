// Node-RED function node "D2 stroomschema-bundel" (id d2_pf_bundle)
// =====================================================================
// Dashboard 2.0: power-flow bundle (display only)
// The power-flow card gets messages from 4 sources (Engine snapshot, battery
// status presenter, EV SoC, heat-pump line). Dashboard 2.0 replays only the
// LAST message of a widget after a page (re)load, so the other parts were
// missing for up to 30 s (backlog 4b). This node remembers the last message
// of every source and always sends all of them together.
// =====================================================================
const KEYS = { battery_mode_ui: 'mode', ev_api_ui: 'ev', wp_line: 'wp' };
const k = KEYS[msg.topic] || 'engine';
const st = context.get('parts') || {};
const part = Object.assign({}, msg);
delete part._msgid; delete part.req; delete part.res;
st[k] = part;
context.set('parts', st);
// engine snapshot last, so the flow arrows are drawn with the newest status parts
return { topic: 'pf_bundle', parts: [st.mode, st.ev, st.wp, st.engine].filter(Boolean) };

