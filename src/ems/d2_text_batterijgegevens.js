// Node-RED function node "D2 text: Batterijgegevens" (id d2a_6ea5d9be4ed375c0)
// Dashboard 1 -> 2: <font color='{{msg.color}}'> -> msg.ui_update.color
// v7: page view (msg._d2cache) -> repeat the last text and colour
if (msg._d2cache) { const c = context.get('m'); return c || null; }
if (msg.color !== undefined) msg.ui_update = Object.assign({}, msg.ui_update, { color: String(msg.color) });
context.set('m', { payload: msg.payload, ui_update: msg.ui_update });
return msg;
