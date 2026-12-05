// Node-RED function node "huidige waarde → schakelaar" (id smexp_initfn_v1)
// SMART export-schakelaar v1 — zet de schakelaar bij opstart/deploy op de huidige waarde.
// flow 'smart_export_enabled': niet gezet = AAN.
msg.payload = flow.get('smart_export_enabled') !== false;
return msg;
