// Node-RED function node "Verwerk bureau-sensor" (id klim_bureau_fn_v1)
// Parses "<temp_milli> <humi_milli>" from the remote dht11 sysfs read.
// Writes global.klimaat_sensoren.binnen_bureau = { temp, humi, ts, bron }.
// Invalid/empty reads are ignored: consumers judge freshness via ts.
const SENSOR = 'binnen_bureau';
const BRON = 'BureauBeneden .52';
const OFFSET_C = 0; // temperature correction (only if the placement cannot avoid heat)

const parts = String(msg.payload || '').trim().split(/\s+/);
const t = parseInt(parts[0], 10) / 1000;
const h = parseInt(parts[1], 10) / 1000;
const nu = new Date();
const hhmm = nu.toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit' });

if (!Number.isFinite(t) || !Number.isFinite(h) || t < -20 || t > 50 || h < 0 || h > 100) {
    node.status({ fill: 'red', shape: 'ring', text: 'geen geldige meting (' + hhmm + ')' });
    return null;
}

const temp = Math.round((t + OFFSET_C) * 10) / 10;
const humi = Math.round(h * 10) / 10;

const alle = global.get('klimaat_sensoren') || {};
alle[SENSOR] = { temp: temp, humi: humi, ts: nu.getTime(), bron: BRON };
global.set('klimaat_sensoren', alle);

const fmt = (v) => v.toLocaleString('nl-BE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const tekst = fmt(temp) + ' °C · ' + fmt(humi) + ' % (' + hhmm + ')';
node.status({ fill: 'green', shape: 'dot', text: tekst });

return [
    { payload: tekst },
    { payload: temp, topic: 'Bureau' }
];
