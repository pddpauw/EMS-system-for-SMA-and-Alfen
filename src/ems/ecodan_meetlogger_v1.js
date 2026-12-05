// Node-RED function node "Ecodan-meetlogger v1" (id eco_log_fn)
// =====================================================================
// Ecodan measurement logger v1 (READ ONLY) — EMS v3.5.0
// Writes one JSON line per event to a daily file:
//   /home/pi/ems_logs/ecodan/ecodan_<YYYY-MM-DD>.jsonl
//   {"t":"2026-11-25 04:12:03","k":"compressorHz","v":42}         value change from the ESP
//   {"t":"...","ev":"link","v":"down"}                                 link / boot messages
//   {"t":"...","snap":1,"eco":{..},"ecoAgeS":4,"ems":{..},"klim":{..},"ext":{..}} snapshot every minute
//   ext (v4.5.1): poort (gate °C), haard (fan value), wp (planner: state, day-plan action, band, room estimate, ...)
// Inputs:
//   UDP text from the ESP (port 1246): "REPLY=name:value", "HEARTBEAT"
//   msg.topic === 'tick' (every 60 s): snapshot + flush of the buffer to disk
// Sends nothing to the ESP and changes no settings.
// Download: http://<pi>:1880/ecodan-log  (?dag=gisteren | ?dag=2026-11-25)
// =====================================================================
const DIR = '/home/pi/ems_logs/ecodan/';
const MAX_BUF = 4000;               // flush early when this many lines are waiting
const SKIP = { ping: 1, uptime: 1 }; // test replies, not measurements

const pad = n => String(n).padStart(2, '0');
function stamp(ts) {
    const d = new Date(ts);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' +
        pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
}
const fileFor = t => DIR + 'ecodan_' + t.slice(0, 10) + '.jsonl';
const num = v => (typeof v === 'number' && isFinite(v)) ? v : null;
const r1 = v => num(v) === null ? null : Math.round(v * 10) / 10;
function parseVal(s) {
    s = String(s).trim();
    if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
    return s;
}

const now = Date.now();
const t = stamp(now);
let st = context.get('st');
if (!st) {
    st = { eco: {}, buf: [], lastRx: null, nRx: 0, nEv: 0, nWr: 0, started: now };
    st.buf.push(JSON.stringify({ t: t, ev: 'start' }));
}

function flush() {
    if (!st.buf.length) return [];
    // group by day: the buffer can span midnight
    const groups = {};
    for (const line of st.buf) {
        const f = fileFor(line.slice(6, 25));
        (groups[f] = groups[f] || []).push(line);
    }
    st.buf = [];
    return Object.keys(groups).map(f => ({ filename: f, payload: groups[f].join('\n') }));
}

let out = [];
if (msg.topic === 'tick') {
    // ---- snapshot of everything relevant, once per minute ----------------
    const g = k => flow.get(k);
    const ems = {
        pGrid: num(g('P_Grid')), i1: r1(g('I1_Grid')), i2: r1(g('I2_Grid')), i3: r1(g('I3_Grid')),
        pPv: num(g('P_PV')), pHome: num(g('P_Home_Consumption')), pBatt: num(g('P_Batt')),
        soc: r1(g('Battery_Soc')), pEv: num(g('Actual_P_EV')), evChg: g('EV_Charging') === true,
        priceC: r1(g('current_quarter_price')), injC: r1(g('current_quarter_injectie_price'))
    };
    const klim = {};
    const ks = global.get('klimaat_sensoren') || {};
    for (const [name, s] of Object.entries(ks)) {
        if (s && num(s.temp) !== null && num(s.ts) !== null && now - s.ts < 15 * 60000) {
            klim[name] = { temp: s.temp, humi: num(s.humi) };
        }
    }
    // v4.5.1: gate (outside) temperature, fireplace and the heat-pump planner state,
    // so days with the fireplace and the real outside temperature are in the log
    const bp = global.get('buiten_poort'), hf = global.get('haard_fan_buiten'), ws = global.get('wp_status');
    const ext = {
        poort: bp && now - bp.ts < 20 * 60000 ? num(bp.t) : null,
        haard: hf && now - hf.ts < 10 * 60000 ? (num(Number(hf.v)) === null ? null : Number(hf.v)) : null,
        wp: ws && now - ws.ts < 3 * 60000 ? { st: ws.state, act: ws.act, lo: ws.lo, hi: ws.hi, tr: ws.tr, tset: ws.tset, sent: ws.sent,
            tout: ws.tout, src: ws.toutSrc, haard: ws.haard, run: ws.run } : null
    };
    st.buf.push(JSON.stringify({
        t: t, snap: 1, eco: st.eco,
        ecoAgeS: st.lastRx ? Math.round((now - st.lastRx) / 1000) : null,
        ems: ems, klim: klim, ext: ext
    }));
    out = flush();
} else {
    // ---- message from the ESP ----------------------------------------------
    const p = String(msg.payload || '').trim();
    st.lastRx = now; st.nRx++;
    const m = /^REPLY=([^:]+):(.*)$/.exec(p);
    if (m) {
        const k = m[1].trim(), v = parseVal(m[2]);
        if (k === 'boot' || (k === 'link' && st.link !== v)) {
            // v4.0.0: 'link' only when it changes (the ESP repeats "ok" every 5 min)
            if (k === 'link') st.link = v;
            st.buf.push(JSON.stringify({ t: t, ev: k, v: v })); st.nEv++;
        } else if (k === 'link') {
            // unchanged link status: nothing to log
        } else if (!SKIP[k] && st.eco[k] !== v) {
            // only real changes: the ESP also repeats every value every 5 minutes
            st.eco[k] = v;
            st.buf.push(JSON.stringify({ t: t, k: k, v: v })); st.nEv++;
        }
    } else if (p !== 'HEARTBEAT' && p) {
        st.buf.push(JSON.stringify({ t: t, ev: 'onbekend', v: p.slice(0, 80) })); st.nEv++;
    }
    if (st.buf.length >= MAX_BUF) out = flush();
}
st.nWr += out.length;
context.set('st', st);

const age = st.lastRx ? Math.round((now - st.lastRx) / 1000) : null;
node.status(age === null || age > 180
    ? { fill: 'red', shape: 'ring', text: 'geen data van ESP' + (age ? ' sinds ' + age + ' s' : '') }
    : { fill: 'green', shape: 'dot', text: Object.keys(st.eco).length + ' waarden · ' + st.nEv + ' wijzigingen · ' + t.slice(11, 16) });
return [out];

