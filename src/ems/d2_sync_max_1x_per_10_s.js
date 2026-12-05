// Node-RED function node "D2 sync (max 1x per 10 s)" (id d2_sync_gate)
// page view or start-up -> ask every tab to send its state (at most once per 10 s)
const now = Date.now();
if (now - (context.get('last') || 0) < 10000) return null;
context.set('last', now);
return { payload: 'd2refresh', topic: 'd2refresh' };
