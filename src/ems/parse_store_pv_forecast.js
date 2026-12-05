// Node-RED function node "Parse/store PV forecast" (id 6f9519b065024d78)
// HTTP ERROR GUARD (v2026-10-29)
// A failed HTTP request may put an error string in msg.payload.
// Avoid treating this as a JSON response. Preserve last valid forecast
// and timestamp: existing freshness checks decide when it expires.
const _status = Number(msg.statusCode);
const _httpBad = Number.isFinite(_status) && _status >= 400;
// v4.10.5: every non-JSON text is an error (also "TimeoutError: ...", "no response
// from server"), not only RequestError/Error (4/12: parse warnings every hour).
const _payloadText = typeof msg.payload === 'string' ? msg.payload.trim() : null;
const _payloadError = _payloadText !== null &&
    !(_payloadText.startsWith('{') || _payloadText.startsWith('['));
const _exceptionText = msg.error &&
    (msg.error.message || String(msg.error));
if (_httpBad || _payloadError || _exceptionText) {
    const _reason = _exceptionText ||
        (_httpBad ? `HTTP ${_status}` : String(msg.payload).slice(0, 180));
    node.status({fill:'yellow', shape:'ring', text:'Forecast HTTP error (last valid kept)'});
    flow.set('forecast_pv_last_http_error', {
        ts: Date.now(),
        reason: String(_reason).slice(0, 180)
    });
    // v4.10.5: ONE warning per outage (the HTTP node itself still logs its own error).
    const _out = flow.get('forecast_pv_outage_v1');
    if (!_out || !_out.since) {
        const _r = String(_reason).split(' : ')[0].slice(0, 80);   // without the URL
        const _lastTs = Number(flow.get('forecast_pv_last_success_ts')) || 0;
        const _hm = t => { const x = new Date(t); return String(x.getHours()).padStart(2, '0') + ':' + String(x.getMinutes()).padStart(2, '0'); };
        flow.set('forecast_pv_outage_v1', { since: Date.now(), n: 1, reason: _r });
        node.warn('Forecast.Solar niet bereikbaar (' + _r + ') — de laatste geldige voorspelling' +
            (_lastTs ? ' van ' + _hm(_lastTs) : '') + ' blijft gebruikt. Volgende melding pas bij herstel.');
    } else {
        _out.n = (Number(_out.n) || 0) + 1;
        flow.set('forecast_pv_outage_v1', _out);
    }
    return null;
}
{   // v4.10.5: recovery after an outage -> one message
    const _out = flow.get('forecast_pv_outage_v1');
    if (_out && _out.since) {
        const _h = Math.round((Date.now() - _out.since) / 360000) / 10;
        node.warn('Forecast.Solar terug bereikbaar (storing ' + _h + ' u, ' + (_out.n || 1) + ' mislukte oproepen).');
        flow.set('forecast_pv_outage_v1', null);
    }
}

function n(v,d=0){ v=Number(v); return isFinite(v)?v:d; }

let data = msg.payload;
if (typeof data === 'string') {
    try { data = JSON.parse(data); }
    catch(e) { node.warn('Forecast.Solar JSON parse failed: ' + e.message); return null; }
}

let watts = data?.result?.watts || data?.watts || null;
if (!watts || typeof watts !== 'object') {
    node.warn('Forecast.Solar response does not contain result.watts');
    return null;
}

let now = new Date();
let y = now.getFullYear();
let m = now.getMonth();
let d = now.getDate();
let start = new Date(y, m, d, 0, 0, 0, 0);
let arr = Array(96).fill(0);
let counts = Array(96).fill(0);

Object.keys(watts).forEach(ts => {
    let dt = new Date(ts.replace(' ', 'T'));
    if (!isFinite(dt.getTime())) return;
    if (dt.getFullYear() !== y || dt.getMonth() !== m || dt.getDate() !== d) return;
    let idx = dt.getHours() * 4 + Math.floor(dt.getMinutes() / 15);
    if (idx < 0 || idx > 95) return;
    arr[idx] += n(watts[ts]);
    counts[idx] += 1;
});

for (let i=0; i<96; i++) {
    if (counts[i] > 0) arr[i] = Math.round(arr[i] / counts[i]);
}

// Fill short gaps by carrying the last known value, then clean night tails.
let last = 0;
for (let i=0; i<96; i++) {
    if (arr[i] > 0) last = arr[i];
    else if (last > 0 && i > 16 && i < 88) arr[i] = last;
}

let q = now.getHours()*4 + Math.floor(now.getMinutes()/15);
let remainingKwh = 0;
for (let i=q; i<96; i++) remainingKwh += arr[i] * 0.25 / 1000;
let totalKwh = arr.reduce((a,w)=>a + w*0.25/1000, 0);
let peakW = Math.max(...arr);
let peakIdx = arr.indexOf(peakW);

flow.set('forecast_pv_quarter_array', arr);
flow.set('forecast_pv_remaining_kwh', Math.round(remainingKwh * 10) / 10);
flow.set('forecast_pv_today_kwh', Math.round(totalKwh * 10) / 10);
flow.set('forecast_pv_peak_w', peakW);
flow.set('forecast_pv_peak_quarter', peakIdx);

// Store exactly which local calendar day this forecast belongs to.
const forecastDate =
    `${y}-` +
    `${String(m + 1).padStart(2, '0')}-` +
    `${String(d).padStart(2, '0')}`;

flow.set('forecast_pv_date', forecastDate);

flow.set('forecast_pv_last_success_ts', Date.now());
flow.set('forecast_pv_valid', peakW > 50);

msg.payload = {
    valid: peakW > 50,
    today_kwh: Math.round(totalKwh*10)/10,
    remaining_kwh: Math.round(remainingKwh*10)/10,
    peak_w: peakW,
    peak_time: `${String(Math.floor(peakIdx/4)).padStart(2,'0')}:${String((peakIdx%4)*15).padStart(2,'0')}`,
    points: arr.filter(v => v > 0).length
};
return msg;

