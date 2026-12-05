// Node-RED function node "Batterij-latch auto-herstel v1" (id ems343_ar_fn)
// =====================================================================
// Batterij-latch auto-herstel v1 (EMS v3.4.3)
// Draait elke 10 s. Heft de WRITE-fault-latch van de batterij AUTOMATISCH op
// na een KORTE Modbus-transportonderbreking (zoals 14/11 01:29), maar alleen
// als alles weer aantoonbaar gezond is. Zelf doet deze node GEEN enkele
// Modbus-write. Na het opheffen start de Engine een volledig nieuwe
// SMART-handshake (803 -> 0 W -> 802 -> 0 W), net als bij een klik op
// "Battery mode SMART".
//
// Voorwaarden (ALLEMAAL):
//  1. gekozen én effectieve batterijmodus = SMART
//  2. eerste oorzaak = transport (timeout / pending > 20 s / verbindingsfout),
//     geen Modbus-exception of onbekende oorzaak
//  3. de latch is minstens 10 min oud
//  4. 10 min geen nieuwe fout, timeout of herhaling op 40151/40149, niets pending
//  5. 803 (SMA AUTO) bevestigd NA de laatste fout
//  6. 10 min ononderbroken verse metingen: batterijvermogen <= 30 s,
//     SoC <= 180 s, PV <= 30 s, net (Home Manager) <= 15 s
//  7. de batterij gedroeg zich die 10 min als SMA AUTO: niet laden tijdens
//     netafname en niet ontladen tijdens injectie (max 3 afwijkende metingen)
//  8. de router is vers (<= 15 s) en vraagt AUTO
//  9. max 2 automatische herstellingen per kalenderdag. Daarna blijft de
//     latch staan tot de handmatige reset (zoals vroeger).
// Flow: ems_writer_fault_autorecovery_v1 (status + historiek)
// =====================================================================
const now = Date.now();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_DAY = 2;
const MAX_ODD = 3;
const ODD_BATT_W = 300;
const ODD_GRID_W = 500;

const g = k => flow.get(k);
const num = v => {
    if (v === null || v === undefined || v === '') return null;
    const x = Number(v);
    return Number.isFinite(x) ? x : null;
};
const age = k => {
    const t = num(g(k));
    return t !== null && t > 0 && t <= now + 2000 ? Math.max(0, now - t) : Infinity;
};
const pad = n => String(n).padStart(2, '0');
const dayOf = ts => {
    const d = new Date(ts);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
};
const minTxt = ms => Math.floor(ms / 60000) + ' min';

const s = g('ems_settings') || {};
const latched = g('ems_writer_fault_latched') === true;
const c = g('ems_writer_40151') || {};
const w = g('ems_writer_40149') || {};
const route = g('ems_unified_battery_route_v3') || {};
const origin = g('ems_writer_fault_origin_v1') || {};
const lastClear = g('ems_writer_fault_last_clear_v1') || {};

let st = g('ems_writer_fault_autorecovery_v1') || {};
st.version = 1;
st.history = Array.isArray(st.history) ? st.history.slice(-30) : [];
const today = dayOf(now);
const usedToday = st.history.filter(h => h && h.day === today).length;

let hw = context.get('hw') || { since: 0, odd: [] };

function finish(state, text, fill, reasons, out) {
    st.state = state;
    st.text = text;
    st.reasons = reasons || [];
    st.usedToday = usedToday + (state === 'RECOVERED' ? 1 : 0);
    st.maxPerDay = MAX_PER_DAY;
    st.healthySinceTs = hw.since || null;
    st.oddSamples = (hw.odd || []).length;
    st.updatedTs = now;
    flow.set('ems_writer_fault_autorecovery_v1', st);
    context.set('hw', hw);
    node.status({ fill, shape: 'dot', text });
    return out || null;
}

// ---------- geen latch: niets te doen --------------------------------
if (!latched) {
    hw = { since: 0, odd: [] };
    return finish('IDLE', 'geen fout · ' + usedToday + '/' + MAX_PER_DAY + ' vandaag', 'green', []);
}

// ---------- harde blokkades (geen auto-herstel voor deze episode) ----
const hard = [];
const modeSel = s.battery_operating_mode;
const modeEff = g('ems_active_battery_mode');
if (modeSel !== 'SMART' || modeEff !== 'SMART') hard.push('MODUS_NIET_SMART(' + modeSel + '/' + modeEff + ')');

const originTs = num(origin.ts);
const clearTs = num(lastClear.ts) || 0;
const originCurrent = originTs !== null && originTs > clearTs;
if (!originCurrent) hard.push('OORZAAK_ONBEKEND');
const TRANSPORT_RE = /^MODBUS_401(49|51)_(TIMEOUT|PENDING_GT_20S)$/;
const CB_TRANSPORT_RE = /timed?\s?-?out|queue cleared|ECONN|ETIMEDOUT|EHOSTUNREACH|ENETUNREACH|EPIPE|socket|closed|reconnect|not (ready|connected|open)/i;
const reason = String(origin.reason || '');
const isTransport = TRANSPORT_RE.test(reason) ||
    (origin.source === 'EMS_ENGINE_WRITE_CALLBACK' && CB_TRANSPORT_RE.test(String(origin.note || '')));
if (originCurrent && !isTransport) hard.push('GEEN_TRANSPORTFOUT(' + reason + ')');
if (usedToday >= MAX_PER_DAY) hard.push('MAX_' + MAX_PER_DAY + '_PER_DAG_BEREIKT');

if (hard.length) {
    hw = { since: 0, odd: [] };
    const budget = hard.some(h => h.startsWith('MAX_'));
    return finish('BLOCKED',
        (budget ? 'max ' + MAX_PER_DAY + '/dag bereikt' : 'geen auto-herstel') + ': handmatige reset nodig',
        'red', hard);
}

// ---------- gezondheid NU (anders venster opnieuw starten) ----------
const blockNow = [];
const fresh = age('diag_battery_power_read_ts') <= 30000 &&
    age('diag_battery_soc_read_ts') <= 180000 &&
    age('diag_pv_read_ts') <= 30000 &&
    age('diag_grid_read_ts') <= 15000;
if (!fresh) blockNow.push('METINGEN_NIET_VERS');
const routeAge = now - (num(route.updatedTs) || 0);
if (!(routeAge >= 0 && routeAge <= 15000)) blockNow.push('ROUTER_NIET_VERS');
if (route.actualControl !== 'AUTO') blockNow.push('ROUTER_NIET_AUTO');

if (blockNow.length) {
    hw = { since: 0, odd: [] };
    return finish('WAITING', 'wacht: ' + blockNow.join(', '), 'yellow', blockNow);
}
if (!hw.since) hw = { since: now, odd: [] };
// Een lopende write (bv. de 803-herhaling elke 15 min) is normaal: wachten,
// venster NIET herstarten. Een timeout/herhaling telt wel via 'foutvrij'.
const pendingNow = !!(c.pending || w.pending);

// Gedraagt de batterij zich als SMA AUTO? (P_Batt < 0 = laden, P_Grid > 0 = afname)
const pB = num(g('P_Batt'));
const pG = num(g('P_Grid'));
if (pB !== null && pG !== null &&
    ((pB < -ODD_BATT_W && pG > ODD_GRID_W) || (pB > ODD_BATT_W && pG < -ODD_GRID_W))) {
    hw.odd = (hw.odd || []).concat([{ ts: now, pBatt: pB, pGrid: pG }]);
}
hw.odd = (hw.odd || []).filter(x => now - x.ts <= WINDOW_MS);

// ---------- voorwaarden over het venster -----------------------------
const lastProblem = x => Math.max(
    num(x.lastErrorTs) || 0,
    num(x.lastTimedOut && x.lastTimedOut.detectedTs) || 0,
    num(x.lastRetry && x.lastRetry.retryTs) || 0);
const problemTs = Math.max(lastProblem(c), lastProblem(w), originTs || 0);
const ackTs = num(c.confirmed && c.confirmed.ts);
const ack803 = c.confirmed && c.confirmed.value === 803 && c.lastRequested === 803 &&
    ackTs !== null && ackTs >= problemTs && ackTs >= (num(c.lastRequestedTs) || 0) &&
    c.externalSessionConfirmed == null;

const waits = [];
const latchedMs = now - originTs;
const healthyMs = now - hw.since;
const quietMs = now - problemTs;
if (latchedMs < WINDOW_MS) waits.push('latch ' + minTxt(latchedMs) + '/10');
if (healthyMs < WINDOW_MS) waits.push('gezond ' + minTxt(healthyMs) + '/10');
if (quietMs < WINDOW_MS) waits.push('foutvrij ' + minTxt(quietMs) + '/10');
if (pendingNow) waits.push('write loopt');
if (!ack803) waits.push('803-bevestiging');
if (hw.odd.length > MAX_ODD) waits.push('batterij niet AUTO-conform (' + hw.odd.length + 'x)');

if (waits.length) {
    return finish('WAITING', 'auto-herstel wacht: ' + waits.join(' · '), 'yellow', waits);
}

// ---------- HERSTEL --------------------------------------------------
const iso = new Date(now).toISOString();
const rec = {
    ts: now, iso, day: today, source: 'AUTO_RECOVERY',
    originTs, originIso: origin.iso || null, originReason: reason,
    originRegister: origin.register || null, originSource: origin.source || null,
    latchedMin: Math.round(latchedMs / 60000), healthyMin: Math.round(healthyMs / 60000),
    oddSamples: hw.odd.length, ack803Ts: ackTs,
    pBatt: pB, pGrid: pG, soc: num(g('Battery_Soc'))
};
st.history = st.history.concat([rec]).slice(-30);
flow.set('ems_writer_fault_latched', false);
flow.set('ems_writer_fault_last_clear_v1', {
    ts: now, iso, source: 'AUTO_RECOVERY', operatorVerifiedAuto: false,
    priorOriginTs: originTs
});
flow.set('ems_sma_fault_recovery_v3_2', {
    version: '3.4.3-auto', ts: now, accepted: true, failures: [],
    automatic: true, mode: 'SMART', requestedControl: 'AUTO',
    operatorConfirmedPhysicalAuto: false, confirmedControlRegister: 803,
    measuredBatteryW: pB, physicalReadbackVerified: false,
    note: 'Automatisch herstel na korte transportonderbreking: 10 min gezond, 803 bevestigd, gedrag AUTO-conform.'
});
// Nieuwe selectie-tijd = nieuw transitietoken = volledige nieuwe handshake.
flow.set('ems_new_mode_selected_ts', now);
hw = { since: 0, odd: [] };
node.warn('Batterij: fout-latch AUTOMATISCH opgeheven (' + reason + ', ' +
    rec.latchedMin + ' min geleden). SMART start opnieuw met een nieuwe handshake. (' +
    (usedToday + 1) + '/' + MAX_PER_DAY + ' vandaag)');
return finish('RECOVERED',
    'hersteld ' + new Date(now).toLocaleTimeString('nl-BE') + ' · ' + (usedToday + 1) + '/' + MAX_PER_DAY + ' vandaag',
    'blue', [], { topic: 'Batterij auto-herstel', payload: rec });

