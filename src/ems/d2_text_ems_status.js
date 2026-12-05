// Node-RED function node "D2 text: EMS-status" (id d2a_a28b1aed731d9927)
// Dashboard 1 -> 2: <font color='{{msg.color}}'> -> msg.ui_update.color
// v7: page view (msg._d2cache) -> repeat the last text and colour
if (msg._d2cache) { const c = context.get('m'); return c || null; }
if (msg.color !== undefined) msg.ui_update = Object.assign({}, msg.ui_update, { color: String(msg.color) });
context.set('m', { payload: msg.payload, ui_update: msg.ui_update });
return msg;
