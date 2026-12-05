// Node-RED function node "Instellingen bewaren / terugzetten" (id pv_fn_8dad7f9be4206a88)
// =====================================================================
// Settings survive a Node-RED restart (EMS 'bewaren' v1)
// Every 20 s: copies the settings below from memory to the persistent 'file' store
// (global 'ems_bewaard_v1' -> ~/.node-red/context/global/global.json).
// First run after a restart or deploy (15 s after start, after the old start-up defaults):
// a saved value that differs from the current one is put back through the same path the
// dashboard uses (old widget -> its own functions -> new dashboard).
// =====================================================================
const STORE = 'file';
const ITEMS = [
    { key: "smart_export_enabled", label: "SMART: batterij mag terugleveren", get: () => flow.get("smart_export_enabled"), ok: v => typeof v === 'boolean', put: v => { flow.set("smart_export_enabled", v); return { payload: '', topic: 'pv_restore' }; } },
    { key: "ev_reimbursement_c_kwh", label: "EV-terugbetaling werkgever", get: () => flow.get("ev_reimbursement_c_kwh"), ok: v => typeof v === 'number' && isFinite(v) && v >= 0 && v <= 100, put: v => { flow.set("ev_reimbursement_c_kwh", v); return { payload: '', topic: 'pv_restore' }; } }
];
const saved = global.get('ems_bewaard_v1', STORE) || {};
const pend = context.get('pend') || {};
const first = !context.get('started');
const out = ITEMS.map(() => null);
const back = [];
let dirty = false;
ITEMS.forEach((it, i) => {
    const v = it.get();
    const s = saved[it.key];
    const sOk = s !== undefined && it.ok(s);
    if (first) {
        if (sOk && v !== s) { out[i] = it.put(s); pend[it.key] = 1; back.push(it.label + ' = ' + s); }
        else if (!sOk && it.ok(v)) { saved[it.key] = v; dirty = true; }
        return;
    }
    if (pend[it.key]) {                       // value put back: check it arrived
        if (sOk && v !== s && pend[it.key] < 2) { out[i] = it.put(s); pend[it.key]++; return; }
        delete pend[it.key];
    }
    if (it.ok(v) && v !== s) { saved[it.key] = v; dirty = true; }   // changed by the user: save
});
context.set('started', true);
context.set('pend', pend);
if (dirty) global.set('ems_bewaard_v1', saved, STORE);
if (back.length) node.warn('Teruggezet na herstart: ' + back.join(', '));
node.status({ fill: 'green', shape: 'dot', text: (back.length ? 'teruggezet: ' + back.length + ', ' : '') +
              'bewaard ' + new Date().toTimeString().slice(0, 5) });
return out;
