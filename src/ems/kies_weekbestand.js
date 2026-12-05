// Node-RED function node "kies weekbestand" (id ems343_dl_req)
// GET /ems-log                -> logbestand van deze week
// GET /ems-log?week=vorige    -> vorige week
// GET /ems-log?week=2026-W46  -> een bepaalde week
const pad = n => String(n).padStart(2, '0');
function isoWeek(ts) {
    const d = new Date(ts);
    const t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    t.setDate(t.getDate() - ((t.getDay() + 6) % 7) + 3);
    const y = t.getFullYear();
    const w1 = new Date(y, 0, 4);
    w1.setDate(w1.getDate() - ((w1.getDay() + 6) % 7) + 3);
    return y + '-W' + pad(1 + Math.round((t - w1) / (7 * 86400000)));
}
const q = (msg.req && msg.req.query) || {};
const now = Date.now();
let wk = String(q.week || '').trim().toLowerCase();
if (!wk || wk === 'deze') wk = isoWeek(now);
else if (wk === 'vorige' || wk === 'prev') wk = isoWeek(now - 7 * 86400000);
else wk = wk.toUpperCase();
if (!/^\d{4}-W\d{2}$/.test(wk)) {
    msg.statusCode = 400;
    msg.payload = 'Ongeldige week. Gebruik /ems-log, /ems-log?week=vorige of /ems-log?week=2026-W46';
    return [null, msg];
}
msg.emsWeek = wk;
msg.filename = '/home/pi/ems_logs/ems_incidents_' + wk + '.jsonl';
return [msg, null];

