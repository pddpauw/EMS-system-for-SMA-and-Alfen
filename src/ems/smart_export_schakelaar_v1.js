// Node-RED function node "SMART export-schakelaar v1" (id smexp_setfn_v1)
// SMART export-schakelaar v1 — schrijft ALLEEN flow 'smart_export_enabled'.
// AAN: SMART mag batterij-energie terugleveren aan het net (alleen bij positieve
// injectieprijs, geen EV, L1-grens). UIT: ontladen max tot huisverbruik (zoals vroeger).
const on = msg.payload === true;
flow.set('smart_export_enabled', on);
node.status({ fill: on ? 'green' : 'grey', shape: 'dot', text: on ? 'export AAN' : 'export UIT' });
node.warn('SMART teruglevering batterij -> net: ' + (on ? 'AAN' : 'UIT'));
return null;
