// Node-RED function node "Extreme stroomprijs" (id xp_fn)
// =====================================================================
// v4.10.0 Extreme stroomprijs (user 2/12/2026)
// Every minute: which quarters of today and tomorrow have an EXTREME all-in buy price.
//   threshold = max(60 c/kWh, 1.5 x median of the last 7 days)   (smart_price_history_v32)
//   a day counts only with >= 2 h of such quarters (a single spike does nothing)
// global ems_extreme_v1 = { v:1, ts, thr, med, q:[startMs], days:{date:{n,maxC,from,to}},
//                           blocks:[{from,to,maxC}], text }
// Used by: Engine (battery 100 % before the next block), heat-pump planner (no hot water in
// these quarters, night run 50 °C, heating stored before / cooled during), price graph (red area).
// out 1 -> price graph builder (only when the quarters change: redraw)
// out 2 -> Home banner (payload {on, text, now}) on change and every 10 min
// =====================================================================
const Q = 900000, MIN_C = 60, MED_F = 1.5, MIN_Q_DAY = 8, MERGE_GAP_Q = 2;
const now = Date.now();
const pad = x => String(x).padStart(2, '0');
const dkey = ts => { const d = new Date(ts); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const hm = ts => { const d = new Date(ts); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };

// 1. prices today + tomorrow
const price = {};
for (const k of ['day_price_slots', 'day_ahead_price_slots']) {
    const rows = flow.get(k);
    if (Array.isArray(rows)) for (const r of rows)
        if (r && Number.isFinite(r.start_ms) && Number.isFinite(r.afname_c_kwh)) price[r.start_ms] = r.afname_c_kwh;
}
// 2. median of the last 7 complete days (before today)
const today = dkey(now);
const hist = flow.get('smart_price_history_v32');
let vals = [];
if (hist && Array.isArray(hist.days)) {
    const ds = hist.days.filter(d => d && d.date < today && Array.isArray(d.slots)).sort((a, b) => a.date < b.date ? -1 : 1).slice(-7);
    for (const d of ds) for (const s of d.slots) if (s && Number.isFinite(s.buyC)) vals.push(s.buyC);
}
if (vals.length < 96 * 3) vals = Object.keys(price).filter(t => dkey(+t) === today).map(t => price[t]);   // fallback: today
vals.sort((a, b) => a - b);
const med = vals.length ? (vals.length % 2 ? vals[(vals.length - 1) / 2] : (vals[vals.length / 2 - 1] + vals[vals.length / 2]) / 2) : null;
const thr = Math.round(Math.max(MIN_C, med !== null ? MED_F * med : MIN_C) * 10) / 10;

// 3. extreme quarters, per day; days with < 2 h do not count
const byDay = {};
for (const t of Object.keys(price).map(Number).sort((a, b) => a - b))
    if (price[t] >= thr) (byDay[dkey(t)] = byDay[dkey(t)] || []).push(t);
const q = [], days = {};
for (const d in byDay) {
    const l = byDay[d];
    if (l.length < MIN_Q_DAY) continue;
    q.push(...l);
    days[d] = { n: l.length, maxC: Math.round(Math.max(...l.map(t => price[t]))), from: hm(l[0]), to: hm(l[l.length - 1] + Q) };
}
q.sort((a, b) => a - b);
// 4. blocks (gaps of <= 30 min are bridged)
const blocks = [];
for (const t of q) {
    const b = blocks[blocks.length - 1];
    if (b && t - b.to <= (MERGE_GAP_Q - 1) * Q + 1) { b.to = t + Q; b.maxC = Math.max(b.maxC, Math.round(price[t])); }
    else blocks.push({ from: t, to: t + Q, maxC: Math.round(price[t]) });
}
// 5. text for the dashboards (only blocks that are not over)
const dayName = ts => dkey(ts) === today ? 'vandaag' : dkey(ts) === dkey(now + 86400000) ? 'morgen' : dkey(ts).slice(8, 10) + '/' + dkey(ts).slice(5, 7);
const open = blocks.filter(b => b.to > now);
const nowIn = open.some(b => b.from <= now);
let text = '';
if (open.length) {
    const parts = {};
    for (const b of open) { const k = b.from <= now ? 'nu,' : dayName(b.from); (parts[k] = parts[k] || []).push(b.from <= now ? 'tot ' + hm(b.to) : hm(b.from) + '–' + hm(b.to)); }
    const mx = Math.max(...open.map(b => b.maxC));
    text = 'Extreme stroomprijs ' + Object.keys(parts).map(k => k + ' ' + parts[k].join(' en ')).join(', ') +
        ' (tot ' + (mx / 100).toFixed(2).replace('.', ',') + ' €/kWh, grens ' + Math.round(thr) + ' c)';
}
const X = { v: 1, ts: now, thr, med: med === null ? null : Math.round(med * 10) / 10, q, days, blocks, text };
global.set('ems_extreme_v1', X);

// 6. outputs
const sig = thr + '|' + q.length + '|' + (q[0] || 0) + '|' + (q[q.length - 1] || 0);
const out1 = sig !== context.get('sig') ? { payload: 'xp' } : null;
context.set('sig', sig);
const ban = { on: open.length > 0, now: nowIn, text, thr };
const bsig = JSON.stringify(ban);
let out2 = null;
if (bsig !== context.get('bsig') || now - (context.get('bts') || 0) > 600000) {
    out2 = { topic: 'xp', payload: ban }; context.set('bsig', bsig); context.set('bts', now);
}
node.status(open.length ? { fill: 'red', shape: 'dot', text: text.slice(0, 80) } : { fill: 'green', shape: 'dot', text: 'geen extreme prijs (grens ' + thr + ' c)' });
return [out1, out2];

