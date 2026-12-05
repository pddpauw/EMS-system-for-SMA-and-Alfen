// Node-RED function node "SMART price history + margin archive — SHADOW" (id af33c8e01b400007)
/* SMART historical price archive, solar pairing & margin setting.
 * 2026-10-30: STOP slider UI feedback. Slider input updates the archive,
 * but this function must NEVER feed a value back to that same slider.
 * The existing SMART history restore + margin UI node alone seeds the slider
 * on startup. Outputs 1 (optimizer) and 2 (persistence) are unchanged.
 * SHADOW support only; never writes existing live EMS control variables.
 * Persistent: /home/pi/smart_price_history_v32.json
 * - Date-keyed full price quarters (including DST days)
 * - Stores dated Forecast.Solar daily kWh as a weather proxy
 * - 120 most recent dates retained; only COMPLETED dates train the model.
 */
const now = Date.now(), MS = 900000;
const dateKey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const midnight = offset => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset); };
const valid = v => typeof v === 'number' && Number.isFinite(v);
const archive0 = flow.get('smart_price_history_v32');
let archive = archive0 && Array.isArray(archive0.days) ? archive0 : { version: 1, days: [], marginC: null };
let changed = false;
const settings = flow.get('ems_settings') || {};
if (!valid(archive.marginC)) {
    const prev = Number(settings.winter_battery_delta);
    archive.marginC = Number.isFinite(prev) ? Math.max(0, Math.min(20, prev)) : 9;
    changed = true;
}
if (msg.topic === 'smart_margin_set') {
    const value = Number(msg.payload);
    if (Number.isFinite(value)) {
        const clamped = Math.round(Math.max(0, Math.min(20, value)) * 10) / 10;
        if (clamped !== archive.marginC) { archive.marginC = clamped; changed = true; }
    }
}
flow.set('smart_min_net_saving_c', archive.marginC);
function validSnapshot(prefix, offset) {
    const rows = flow.get(prefix + '_slots'), date = flow.get(prefix + '_slots_date');
    const start = midnight(offset).getTime(), end = midnight(offset + 1).getTime();
    const expected = (end - start) / MS;
    if (date !== dateKey(new Date(start)) || ![92, 96, 100].includes(expected) ||
        !Array.isArray(rows) || rows.length !== expected) return null;
    for (let i = 0; i < rows.length; i++) {
        const s = rows[i];
        if (!s || s.start_ms !== start + i * MS || !valid(s.afname_c_kwh) || !valid(s.injectie_c_kwh)) return null;
    }
    return {
        date, dayType: [0, 6].includes(new Date(start).getDay()) ? 'WEEKEND' : 'WEEKDAY',
        source: 'LIVE', slots: rows.map(r => ({
            start_ms: r.start_ms,
            q: new Date(r.start_ms).getHours() * 4 + Math.floor(new Date(r.start_ms).getMinutes() / 15),
            buyC: r.afname_c_kwh, sellC: r.injectie_c_kwh
        }))
    };
}
function addOrUpdate(day) {
    if (!day || !Array.isArray(day.slots)) return;
    const idx = archive.days.findIndex(x => x.date === day.date);
    if (idx < 0) { archive.days.push(day); changed = true; return; }
    const previous = archive.days[idx];
    const candidate = {
        ...previous, ...day,
        pvForecastKwh: valid(previous.pvForecastKwh) ? previous.pvForecastKwh : day.pvForecastKwh
    };
    // Don't allow approximate backfill to overwrite a validated live snapshot.
    if (day.source === 'BACKFILL' && previous.source === 'LIVE') return;
    if (JSON.stringify(previous) !== JSON.stringify(candidate)) {
        archive.days[idx] = candidate; changed = true;
    }
}
if (msg.topic === 'smart_history_backfill' && Array.isArray(msg.payload)) {
    for (const day of msg.payload) addOrUpdate(day);
}
for (const [prefix, offset] of [['day_previous_price', -1], ['day_price', 0], ['day_ahead_price', 1]]) {
    addOrUpdate(validSnapshot(prefix, offset));
}
for (const [label, offset] of [['today', 0], ['tomorrow', 1]]) {
    const day = dateKey(midnight(offset)), data = flow.get('smart_pv_' + label + '_w');
    const ts = Number(flow.get('smart_pv_' + label + '_ts'));
    if (flow.get('smart_pv_' + label + '_valid') !== true ||
        flow.get('smart_pv_' + label + '_date') !== day ||
        !(ts > 0 && now >= ts && now - ts < 3 * 3600000) ||
        !Array.isArray(data) || data.length !== 96 || !data.every(valid)) continue;
    const idx = archive.days.findIndex(r => r.date === day);
    if (idx < 0) continue;
    const kwh = Math.round(data.reduce((a, w) => a + w * 0.25 / 1000, 0) * 100) / 100;
    if (archive.days[idx].pvForecastKwh !== kwh) { archive.days[idx].pvForecastKwh = kwh; changed = true; }
}
archive.days.sort((a, b) => a.date.localeCompare(b.date));
if (archive.days.length > 120) { archive.days = archive.days.slice(-120); changed = true; }
const completed = archive.days.filter(x => x.date < dateKey(new Date(now))).length;
flow.set('smart_price_archive_diagnostics', {
    days: archive.days.length,
    completedDays: completed, datedPvPairedDays: archive.days.filter(d => d.date < dateKey(new Date(now)) && valid(d.pvForecastKwh)).length,
    marginC: archive.marginC, lastUpdateTs: now, changed
});
flow.set('smart_price_history_v32', archive);
const trigger = { payload: 'history_changed', topic: 'smart_history_updated' };
if (!changed) {
    node.status({ fill: 'green', shape: 'ring', text: 'SMART history ' + completed + ' completed days' });
    return [trigger, null, null];
}
archive.updatedTs = now;
const write = { payload: JSON.stringify(archive), topic: 'SMART history persistence' };
node.status({ fill: 'green', shape: 'dot', text: 'SMART history ' + completed + ' completed days, margin ' + archive.marginC + 'c' });
return [trigger, write, null];

