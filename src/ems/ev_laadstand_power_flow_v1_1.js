// Node-RED function node "EV-laadstand → power flow v1.1" (id evapi_ui_v1)
// EV-data -> power flow v1.1 (alleen weergave, elke 30 s). Bron: flow 'ev_soc_home_v1'.
const h = flow.get('ev_soc_home_v1') || {};
msg.topic = 'ev_api_ui';
msg.payload = {
    connected: h.pluggedInAtHome === true,
    usable: h.usable === true,
    socPct: h.usable ? h.socPct : null,
    ageMin: h.usable && Number.isFinite(h.readTs) ? Math.round((Date.now() - h.readTs) / 60000) : null,
    waiting: h.waitingFirstRead === true && !h.lastError,
    lastError: h.lastError || null
};
return msg;

