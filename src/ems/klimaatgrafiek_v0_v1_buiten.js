// Node-RED function node "Klimaatgrafiek V0/V1/Buiten" (id klim400_chart_fn)
// v4.4.0: feeds the indoor-climate chart with three series in a fixed order,
// so the colours stay fixed: V0 (bureau) blue, V1 (Ecodan) orange, Buiten green.
// "Buiten" comes from the gate sensor (global 'buiten_poort'), the Ecodan's own
// sensor is the fallback. Triggered every 2 min. Stale values (> 15 min) are skipped.
const MAX_AGE_MS = 15 * 60 * 1000;
const CLEAR_VERSION = 'v44';     // bump to clear the chart once (removes old series such as 'Bureau')
const now = Date.now();
const out = [];
const num = x => (x === null || x === undefined || x === '' || !Number.isFinite(Number(x))) ? null : Number(x);

const ks = global.get('klimaat_sensoren') || {};
const b = ks.binnen_bureau;
const v0 = b && now - Number(b.ts) < MAX_AGE_MS ? num(b.temp) : null;

const eco = global.get('ecodan') || {};
const ecoFresh = eco.v && eco.lastRx && now - eco.lastRx < MAX_AGE_MS;
const v1 = ecoFresh ? num(eco.v.z1RoomTemp) : null;
const bp = global.get('buiten_poort');
const tPoort = bp && now - Number(bp.ts) < 20 * 60 * 1000 ? num(bp.t) : null;
const tb = tPoort !== null ? tPoort : (ecoFresh ? num(eco.v.outsideTemp) : null);

if (v0 !== null) out.push({ topic: 'V0 (bureau)', payload: v0 });
if (v1 !== null) out.push({ topic: 'V1 (Ecodan)', payload: v1 });
if (tb !== null) out.push({ topic: 'Buiten', payload: tb });

// The chart gives colours in order of first appearance: clear it once per version
// and wait (max 30 min) until all three series are available, so the colours stay fixed.
if (context.get('clearedV') !== CLEAR_VERSION) {
    const start = context.get('clearStart') || now;
    if (!context.get('clearStart')) context.set('clearStart', now);
    if (out.length < 3 && now - start < 30 * 60 * 1000) {
        node.status({ fill: 'grey', shape: 'ring', text: 'wacht op alle 3 de sensoren' });
        return null;
    }
    context.set('clearedV', CLEAR_VERSION);
    context.set('clearStart', null);
    out.unshift({ payload: [] });
}

const f = x => x === null ? '–' : x.toFixed(1);
node.status({ fill: [v0, v1, tb].every(x => x !== null) ? 'green' : 'yellow', shape: 'dot',
    text: 'V0 ' + f(v0) + ' · V1 ' + f(v1) + ' · buiten ' + f(tb) + (tPoort !== null ? ' (poort)' : ' (Ecodan)') });
return [out];

