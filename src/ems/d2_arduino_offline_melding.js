// Node-RED function node "D2 Arduino offline-melding" (id d2_ard_fn)
// =====================================================================
// Dashboard 2.0: Arduino offline alert for the Home page
// Collects the status of every Arduino (OK / NOK / WACHT, from the status texts on
// 'Instellingen') and shows a red bar on Home only when one is offline (NOK).
// =====================================================================
const st = global.get('d2_arduino_status') || {};
st[msg.topic] = { s: String(msg.payload), ts: Date.now() };
global.set('d2_arduino_status', st);
const off = Object.keys(st).filter(k => st[k].s === 'NOK').sort();
const key = off.join(',');
if (key === context.get('last')) return null;
context.set('last', key);
node.status({ fill: off.length ? 'red' : 'green', shape: 'dot', text: off.length ? 'offline: ' + key : 'alle Arduino\'s OK' });
return { topic: 'arduino_alert', payload: off };
