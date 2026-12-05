// Node-RED function node "dashboard-opdracht" (id wp_cmd_fn)
// Commands from the dashboard go back to the planner.
if (!msg.payload || typeof msg.payload !== 'object') return null;
return { topic: 'cmd', payload: msg.payload };

