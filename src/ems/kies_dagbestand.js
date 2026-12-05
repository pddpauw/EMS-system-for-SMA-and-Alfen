// Node-RED function node "kies dagbestand" (id eco_log_dl_req)
// GET /ecodan-log                 -> today's Ecodan log
// GET /ecodan-log?dag=gisteren    -> yesterday
// GET /ecodan-log?dag=2026-11-25  -> a given day
const pad = n => String(n).padStart(2, '0');
const day = ts => { const d = new Date(ts); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const q = (msg.req && msg.req.query) || {};
let d = String(q.dag || '').trim().toLowerCase();
if (!d || d === 'vandaag') d = day(Date.now());
else if (d === 'gisteren') d = day(Date.now() - 86400000);
if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) {
    msg.statusCode = 400;
    msg.headers = { 'Content-Type': 'text/plain; charset=utf-8' };
    msg.payload = 'Ongeldige dag. Gebruik /ecodan-log, /ecodan-log?dag=gisteren of /ecodan-log?dag=2026-11-25';
    return [null, msg];
}
msg.ecoDay = d;
msg.filename = '/home/pi/ems_logs/ecodan/ecodan_' + d + '.jsonl';
return [msg, null];

