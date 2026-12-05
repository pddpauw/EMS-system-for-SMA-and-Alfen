// Node-RED function node "Fasestroom-monitor (L1/L2/L3)" (id ems400_phase_fn)
// =====================================================================
// Phase-current monitor — EMS v4.0.0 (READ ONLY)
// Every SMA Home Manager packet (~1 per second, before the 5 s limiter):
// the real RMS current per phase (mA resolution) from the same packet the
// EMS already decodes (offsets 288 / 432 / 576, as 'Decoding Values').
//   flow 'phase_rms'      = {i1, i2, i3, ts}               latest values
//   flow 'phase_win_max'  = {i1, i2, i3, i1t.., s33, s36, n} maximum since the
//                           incident logger last read it (it resets the window)
// The EMS control itself keeps using I1_Grid (power / voltage, every 5 s).
// =====================================================================
const b = msg.payload;
if (!Buffer.isBuffer(b) || (b.length !== 608 && b.length !== 612)) return null;
const rd = off => b.readUInt32BE(off) / 1000;
const i = [rd(288), rd(432), rd(576)];
if (!i.every(x => Number.isFinite(x) && x >= 0 && x < 200)) return null;

const now = Date.now();
const r2 = x => Math.round(x * 100) / 100;
const pad = n => String(n).padStart(2, '0');
const d = new Date(now);
const hms = pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());

flow.set('phase_rms', { i1: r2(i[0]), i2: r2(i[1]), i3: r2(i[2]), ts: now });

let w = flow.get('phase_win_max');
if (!w || typeof w !== 'object') w = { n: 0, i1: -1, i2: -1, i3: -1, i1t: null, i2t: null, i3t: null, s33: 0, s36: 0, lastTs: now };
const dt = Math.min(5, Math.max(0, (now - (w.lastTs || now)) / 1000)) || 1;
w.n++;
['i1', 'i2', 'i3'].forEach((k, j) => { if (i[j] > w[k]) { w[k] = r2(i[j]); w[k + 't'] = hms; } });
const mx = Math.max(i[0], i[1], i[2]);
if (mx > 33) w.s33 += dt;
if (mx > 36) w.s36 += dt;
w.lastTs = now;
flow.set('phase_win_max', w);

// node status at most every 30 s (this node runs every second)
const ls = context.get('ls') || 0;
if (now - ls > 30000) {
    context.set('ls', now);
    node.status({ fill: mx > 36 ? 'red' : mx > 33 ? 'yellow' : 'green', shape: 'dot',
        text: 'L1 ' + r2(i[0]) + ' · L2 ' + r2(i[1]) + ' · L3 ' + r2(i[2]) + ' A' });
}
return null;

