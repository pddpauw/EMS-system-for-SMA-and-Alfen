// Node-RED function node "EMS incident-logger v1" (id ems343_log_fn)
// =====================================================================
// EMS incident-logger v3 (READ ONLY) — EMS v4.0.0 (v2: v3.4.8)
// Schrijft storingen MET context naar een weekbestand (1 JSON-regel per
// gebeurtenis):  /home/pi/ems_logs/ems_incidents_<jaar>-W<week>.jsonl
// Downloaden:    http://<pi>:1880/ems-log            (deze week)
//                http://<pi>:1880/ems-log?week=vorige (vorige week)
//
// Ingangen: tick elke 10 s · Status-node + Catch-node over ALLE Modbus-nodes
// (batterij, PV, Alfen). Doet geen Modbus-writes, wijzigt geen instellingen.
//
// Gebeurtenissen (ev):
//  START              Node-RED herstart of deze node opnieuw gedeployd
//  MODBUS_STATUS(_OK) Modbus-node meldt fout/timeout/reconnect (en herstel)
//  MODBUS_ERROR       foutmelding van een Modbus-node (Catch)
//  GAP_START/GAP_END  meting te oud (batterij P/SoC, PV, net, Alfen) + duur
//  WRITER_RETRY       40151/40149 geen bevestiging na 8–10 s -> herhaling
//  WRITER_ERROR       40151/40149 timeout of callback-fout
//  LATCH_SET/CLEARED  batterij-fout-latch aan/uit (+ oorzaak / wie herstelde)
//  AUTO_RECOVERY      automatisch herstel van de latch
//  ALFEN_RECONNECT    Alfen-waakhond herstartte de verbinding
//  LAG                Node-RED was >= 1 s geblokkeerd (+ SMART-rekentijd)
//  ROUTE_PROBLEM(_OK) batterijroute in veiligheids-/foutstatus (en terug)
//  PRICE_INVALID(_OK) prijsdata ongeldig (en terug)
//  L1_OVER_START      L1-stroom boven 33 A (+ momentopname)            [v2]
//  L1_OVER            einde: max A, duur (resolutie 10 s), toestand op het max [v2]
//  ROUTE_PROBLEM      bevat nu ook de OORZAAK (data.trigger) van de terugval   [v2]
//  SUMMARY            elk uur: beschikbaarheid, max L1, kwartierpiek, tellers
//                     + data.phases: echte max-stroom per fase (A, 2 dec.) met tijdstip,
//                       seconden boven 33 A en boven 36 A (elke fase)       [v3]
//  FASE_36A_START     een fase boven 36 A (alle drie de fasen exact + context)    [v3]
//  FASE_36A           einde: max per fase, duur                                   [v3]
//  DAG_FASEN          bij dagwissel: max per fase van de vorige dag + tijdstip,
//                     seconden boven 33 A / 36 A                                  [v3]
//  (v3 = EMS v4.0.0: echte RMS-stroom per fase van de SMA Home Manager, ~1x/s,
//   via node 'Fasestroom-monitor'; de regeling zelf blijft I1_Grid gebruiken)
// =====================================================================
const DIR = '/home/pi/ems_logs';
const MAX_LINES_PER_HOUR = 300;   // bescherming tegen een foutenlawine
const DUP_MS = 30000;             // zelfde fout van zelfde node: 1x per 30 s
const GAPS = {                    // bron: [flow-sleutel, max leeftijd ms]
    batt:   ['diag_battery_power_read_ts', 45000],
    soc:    ['diag_battery_soc_read_ts', 300000],
    pv:     ['diag_pv_read_ts', 45000],
    grid:   ['diag_grid_read_ts', 15000],
    alfen:  ['smart_ev_state_last_good_ts', 45000],
    alfenP: ['diag_alfen_read_ts', 90000]       // alleen als de EV ingeplugd is
};
const L1_LIMIT_A = 33;              // gebruikersregel: L1 altijd < 33 A
const PH_LIMIT_A = 36;              // v3: elke fase, echte RMS-stroom
const ROUTE_BAD_RE = /FALLBACK|FAULT|STALE|UNAVAILABLE|RECOVERY|NOT_FRESH|MISSING|HALTED|DENIED/;

const now = Date.now();
const g = k => flow.get(k);
const num = v => {
    if (v === null || v === undefined || v === '') return null;
    const x = Number(v);
    return Number.isFinite(x) ? x : null;
};
const r1 = v => { const x = num(v); return x === null ? null : Math.round(x * 10) / 10; };
const secAgo = ts => { const t = num(ts); return t !== null && t > 0 ? Math.round((now - t) / 1000) : null; };
const pad = n => String(n).padStart(2, '0');
function stamp(ts) {
    const d = new Date(ts);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' +
        pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
}
function isoWeek(ts) {
    const d = new Date(ts);
    const t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    t.setDate(t.getDate() - ((t.getDay() + 6) % 7) + 3);              // donderdag van deze week
    const y = t.getFullYear();
    const w1 = new Date(y, 0, 4);
    w1.setDate(w1.getDate() - ((w1.getDay() + 6) % 7) + 3);           // donderdag van week 1
    return y + '-W' + pad(1 + Math.round((t - w1) / (7 * 86400000)));
}
const hourKey = ts => stamp(ts).slice(0, 13);

// ---------- context snapshot -----------------------------------------
function writerSnap(k) {
    const w = g(k) || {};
    return {
        pendS: w.pending ? secAgo(w.pending.ts) : null,
        pendVal: w.pending ? w.pending.value : null,
        lastReq: w.lastRequested ?? null,
        ack: w.confirmed ? w.confirmed.value : null,
        ackAgoS: w.confirmed ? secAgo(w.confirmed.ts) : null,
        ackMs: w.lastAckMs ?? null,
        retries: num(w.retryCount) || 0,
        errAgoS: secAgo(w.lastErrorTs)
    };
}
let ctxCache = null;
function ctx() {
    if (ctxCache) return ctxCache;
    const s = g('ems_settings') || {};
    const r = g('ems_unified_battery_route_v3') || {};
    const lag = g('ems_eventloop_lag_v1') || {};
    const sm = g('smart_optimiser_timing_v1') || {};
    ctxCache = {
        mode: s.battery_operating_mode || null, eff: g('ems_active_battery_mode') || null,
        route: r.status || null, routeAgeS: secAgo(r.updatedTs),
        blk: Array.isArray(r.smartShadowBlockers) ? r.smartShadowBlockers.slice(0, 4) : null,
        ctrl: g('ems_battery_control') || null, tgtW: num(g('ems_battery_target_w')),
        latched: g('ems_writer_fault_latched') === true,
        pBatt: num(g('P_Batt')), soc: r1(g('Battery_Soc')), pGrid: num(g('P_Grid')),
        i1: r1(g('I1_Grid')), i2: r1(g('I2_Grid')), i3: r1(g('I3_Grid')),
        pPv: num(g('P_PV')), pHome: num(g('P_Home_Consumption')), pEv: num(g('Actual_P_EV')),
        evConn: g('EV_Connected') === true, evChg: g('EV_Charging') === true,
        evSmart: s.ev_smart === true, evManual: s.ev_manual === true,
        priceC: r1(g('current_quarter_price')), injC: r1(g('current_quarter_injectie_price')),
        ageS: {
            batt: secAgo(g('diag_battery_power_read_ts')), soc: secAgo(g('diag_battery_soc_read_ts')),
            pv: secAgo(g('diag_pv_read_ts')), grid: secAgo(g('diag_grid_read_ts')),
            alfen: secAgo(g('smart_ev_state_last_good_ts')), alfenP: secAgo(g('diag_alfen_read_ts'))
        },
        w40151: writerSnap('ems_writer_40151'), w40149: writerSnap('ems_writer_40149'),
        lagMax10mS: num(lag.max10minMs) !== null ? Math.round(lag.max10minMs / 100) / 10 : null,
        smartMs: num(sm.ms), smartAgoS: secAgo(sm.ts)
    };
    return ctxCache;
}

// ---------- toestand ---------------------------------------------------
let st = context.get('st');
const out = [];
function newHour(key) {
    return { key, ticks: 0, fresh: {}, i1Max: null, i1MaxT: null, q: null, qPeakKw: null, qPeakT: null,
        lagN: 0, lagMaxS: 0, smartMaxMs: 0, latchedTicks: 0, routes: {}, counts: {},
        lines: 0, suppressed: 0, dup: 0, mode: null, l1N: 0, l1Ticks: 0, l1MaxA: null };
}
function write(rec) {
    out.push({ filename: DIR + '/ems_incidents_' + isoWeek(rec.ts) + '.jsonl', payload: JSON.stringify(rec) });
}
function emit(ev, src, text, data, withCtx) {
    const h = st.hour;
    h.counts[ev] = (h.counts[ev] || 0) + 1;
    if (h.lines >= MAX_LINES_PER_HOUR) { h.suppressed++; return; }
    h.lines++;
    const rec = { ts: now, t: stamp(now), ev, src: src || null, msg: text || null, data: data || null };
    if (withCtx !== false) rec.ctx = ctx();
    write(rec);
}
function save(statusText, fill) {
    context.set('st', st);
    if (statusText) node.status({ fill: fill || 'green', shape: 'dot', text: statusText });
    return out.length ? [out] : null;
}

if (!st || st.version !== 1) {
    // Eerste bericht na herstart/deploy: basiswaarden overnemen, geen valse meldingen.
    const s51 = g('ems_writer_40151') || {}, s49 = g('ems_writer_40149') || {};
    const ar = g('ems_writer_fault_autorecovery_v1') || {};
    const aw = g('ems_alfen_watchdog_v1') || {};
    const lag = g('ems_eventloop_lag_v1') || {};
    st = {
        version: 1, startedTs: now, hour: newHour(hourKey(now)), gaps: {}, mb: {}, dupe: {},
        w: {
            40151: { retries: num(s51.retryCount) || 0, errTs: num(s51.lastErrorTs) || 0 },
            40149: { retries: num(s49.retryCount) || 0, errTs: num(s49.lastErrorTs) || 0 }
        },
        latched: g('ems_writer_fault_latched') === true,
        arN: Array.isArray(ar.history) ? ar.history.length : 0,
        arLastTs: Array.isArray(ar.history) && ar.history.length ? ar.history[ar.history.length - 1].ts : 0,
        alfenRec: num(aw.reconnects) || 0,
        lagTs: (Array.isArray(lag.events) ? lag.events : []).reduce((m, e) => Math.max(m, num(e.ts) || 0), 0),
        routeBad: null, priceBad: false
    };
    emit('START', 'node-red', 'Logger gestart (Node-RED herstart of deploy)', null, true);
}

// ---------- Status-node --------------------------------------------------
if (msg.status) {
    const s = msg.status;
    const src = s.source || {};
    const name = String(src.name || src.id || '?');
    const text = String(s.text || '').slice(0, 120);
    const fill = s.fill || null;
    const bad = fill === 'red' ||
        /fail|error|timeout|time out|broken|reconnect|closed|disconnect|stopped|not ready/i.test(text);
    const p = st.mb[name] || {};
    if (bad && !p.bad) {
        p.bad = true; p.since = now; p.texts = [text];
        emit('MODBUS_STATUS', name, text, { fill });
    } else if (bad && p.bad) {
        if (p.texts.indexOf(text) < 0 && p.texts.length < 8) p.texts.push(text);
    } else if (!bad && p.bad) {
        emit('MODBUS_STATUS_OK', name, text, { fill, durS: Math.round((now - p.since) / 1000), seen: p.texts }, false);
        p.bad = false; p.texts = [];
    }
    st.mb[name] = p;
    return save();
}

// ---------- Catch-node ----------------------------------------------------
if (msg.error) {
    const e = msg.error;
    const name = String((e.source && (e.source.name || e.source.id)) || '?');
    const text = String(e.message || e).slice(0, 240);
    const key = name + '|' + text;
    const last = num(st.dupe[key]) || 0;
    if (now - last < DUP_MS) { st.hour.dup++; return save(); }
    st.dupe[key] = now;
    for (const k of Object.keys(st.dupe)) if (now - st.dupe[k] > 600000) delete st.dupe[k];
    emit('MODBUS_ERROR', name, text, null);
    return save();
}

// ---------- tick (elke 10 s) ------------------------------------------------
// 1. Uurwissel: samenvatting van het vorige uur
const hk = hourKey(now);
if (st.hour.key !== hk) {
    const h = st.hour;
    if (h.q && h.q.n) closeQuarter(h);
    const avail = {};
    for (const k of Object.keys(h.fresh)) avail[k] = Math.round(100 * h.fresh[k].ok / Math.max(1, h.fresh[k].n));
    const routesMin = {};
    Object.entries(h.routes).sort((a, b) => b[1] - a[1]).slice(0, 8)
        .forEach(([k, v]) => { routesMin[k] = Math.round(v * 10 / 6) / 10; });
    const s51 = g('ems_writer_40151') || {}, s49 = g('ems_writer_40149') || {};
    write({
        ts: now, t: stamp(now), ev: 'SUMMARY', src: 'uur ' + h.key.slice(11, 13) + 'u', msg: null,
        data: {
            hour: h.key, ticks: h.ticks, mode: h.mode, availPct: avail,
            i1MaxA: h.i1Max, i1MaxT: h.i1MaxT, gridPeakQkW: h.qPeakKw, gridPeakQT: h.qPeakT,
            lagN: h.lagN, lagMaxS: h.lagMaxS, smartMaxMs: h.smartMaxMs,
            latchedMin: Math.round(h.latchedTicks / 6), routesMin, counts: h.counts,
            suppressed: h.suppressed, duplicateErrors: h.dup,
            retriesTotal: { 40151: num(s51.retryCount) || 0, 40149: num(s49.retryCount) || 0 },
            ackMs: { 40151: s51.lastAckMs ?? null, 40149: s49.lastAckMs ?? null },
            l1Over: { n: h.l1N || 0, sec: (h.l1Ticks || 0) * 10, maxA: h.l1MaxA ?? null },
            phases: h.ph || null
        }
    });
    st.hour = newHour(hk);
}
const h = st.hour;
h.ticks++;
const s = g('ems_settings') || {};
h.mode = s.battery_operating_mode || h.mode;

// 2. Meetbronnen: beschikbaarheid + gaten
const evConn = g('EV_Connected') === true;
for (const [src, [key, maxMs]] of Object.entries(GAPS)) {
    if (src === 'alfenP' && !evConn) {
        if (st.gaps[src]) emit('GAP_END', src, 'auto losgekoppeld', { durS: Math.round((now - st.gaps[src].since) / 1000) }, false);
        delete st.gaps[src]; continue;
    }
    const t = num(g(key));
    const a = t !== null && t > 0 ? now - t : Infinity;
    const ok = a <= maxMs;
    const f = h.fresh[src] || { ok: 0, n: 0 };
    f.n++; if (ok) f.ok++;
    h.fresh[src] = f;
    const gap = st.gaps[src];
    if (!ok && !gap) {
        st.gaps[src] = { since: t !== null && t > 0 ? t : now };
        emit('GAP_START', src, 'geen verse meting (' + key + ')', { ageS: Number.isFinite(a) ? Math.round(a / 1000) : null, limitS: maxMs / 1000 });
    } else if (ok && gap) {
        emit('GAP_END', src, 'metingen terug', { durS: Math.round((now - gap.since) / 1000) }, false);
        delete st.gaps[src];
    }
}

// 3. L1-stroom en kwartierpiek (afname)
const i1 = num(g('I1_Grid'));
if (i1 !== null && (h.i1Max === null || i1 > h.i1Max)) { h.i1Max = Math.round(i1 * 10) / 10; h.i1MaxT = stamp(now).slice(11); }
// v2: L1 boven 33 A als episode (begin + einde met duur en toestand op het maximum)
function l1Snap(a) {
    const r = g('ems_unified_battery_route_v3') || {};
    return { a, t: stamp(now).slice(11), i2: r1(g('I2_Grid')), i3: r1(g('I3_Grid')),
        pGrid: num(g('P_Grid')), pBatt: num(g('P_Batt')), tgtW: num(g('ems_battery_target_w')),
        ctrl: g('ems_battery_control') || null, route: r.status || null,
        pHome: num(g('P_Home_Consumption')), pEv: num(g('Actual_P_EV')), pPv: num(g('P_PV')) };
}
if (i1 !== null && i1 > L1_LIMIT_A) {
    h.l1Ticks = (h.l1Ticks || 0) + 1;
    if (h.l1MaxA === null || h.l1MaxA === undefined || i1 > h.l1MaxA) h.l1MaxA = r1(i1);
    if (!st.l1) {
        st.l1 = { since: now, n: 1, max: l1Snap(r1(i1)) };
        h.l1N = (h.l1N || 0) + 1;
        emit('L1_OVER_START', 'L1', 'L1 ' + r1(i1) + ' A > ' + L1_LIMIT_A + ' A', { a: r1(i1) });
    } else {
        st.l1.n++;
        if (i1 > st.l1.max.a) st.l1.max = l1Snap(r1(i1));
    }
} else if (st.l1 && i1 !== null) {
    const e = st.l1;
    emit('L1_OVER', 'L1', 'L1 boven ' + L1_LIMIT_A + ' A: max ' + e.max.a + ' A, ±' + (e.n * 10) + ' s',
        { maxA: e.max.a, durS: Math.round((now - e.since) / 1000), samples: e.n, atMax: e.max, nowA: r1(i1) }, false);
    st.l1 = null;
}
// v3: real RMS current per phase (max since the previous tick, ~1 sample per second)
const pw = g('phase_win_max');
flow.set('phase_win_max', null);
const dayNow = stamp(now).slice(0, 10);
function newPhDay(key) { return { key, i1: null, i2: null, i3: null, s33: 0, s36: 0 }; }
if (!st.phDay) st.phDay = newPhDay(dayNow);
if (st.phDay.key !== dayNow) {
    const pd = st.phDay;
    if (pd.i1 || pd.i2 || pd.i3) write({ ts: now, t: stamp(now), ev: 'DAG_FASEN', src: pd.key, msg:
        'max L1 ' + (pd.i1 ? pd.i1.a : '?') + ' A, L2 ' + (pd.i2 ? pd.i2.a : '?') + ' A, L3 ' + (pd.i3 ? pd.i3.a : '?') + ' A',
        data: { day: pd.key, i1: pd.i1, i2: pd.i2, i3: pd.i3, sec33: Math.round(pd.s33), sec36: Math.round(pd.s36) } });
    st.phDay = newPhDay(dayNow);
}
if (pw && num(pw.n) > 0) {
    const ph = h.ph = h.ph || { i1: null, i2: null, i3: null, s33: 0, s36: 0 };
    const pd = st.phDay;
    for (const k of ['i1', 'i2', 'i3']) {
        const a = num(pw[k]);
        if (a === null || a < 0) continue;
        if (!ph[k] || a > ph[k].a) ph[k] = { a, t: pw[k + 't'] };
        if (!pd[k] || a > pd[k].a) pd[k] = { a, t: pw[k + 't'], d: dayNow };
    }
    ph.s33 = Math.round((ph.s33 || 0) + (num(pw.s33) || 0)); ph.s36 = Math.round((ph.s36 || 0) + (num(pw.s36) || 0));
    pd.s33 += num(pw.s33) || 0; pd.s36 += num(pw.s36) || 0;
    const snap = { i1: num(pw.i1), i2: num(pw.i2), i3: num(pw.i3), t1: pw.i1t, t2: pw.i2t, t3: pw.i3t };
    const mx = Math.max(snap.i1 || 0, snap.i2 || 0, snap.i3 || 0);
    if (mx > PH_LIMIT_A) {
        if (!st.ph36) {
            st.ph36 = { since: now, max: snap, n: 1 };
            emit('FASE_36A_START', 'fasen', 'fase boven ' + PH_LIMIT_A + ' A: L1 ' + snap.i1 + ' · L2 ' + snap.i2 + ' · L3 ' + snap.i3 + ' A', snap);
        } else {
            st.ph36.n++;
            for (const k of ['i1', 'i2', 'i3']) if ((snap[k] || 0) > (st.ph36.max[k] || 0)) { st.ph36.max[k] = snap[k]; st.ph36.max['t' + k.slice(1)] = snap['t' + k.slice(1)]; }
        }
    } else if (st.ph36) {
        const e = st.ph36;
        emit('FASE_36A', 'fasen', 'fase boven ' + PH_LIMIT_A + ' A: max L1 ' + e.max.i1 + ' · L2 ' + e.max.i2 + ' · L3 ' + e.max.i3 + ' A, ±' + Math.round((now - e.since) / 1000) + ' s',
            { max: e.max, durS: Math.round((now - e.since) / 1000) }, false);
        st.ph36 = null;
    }
}
const pGrid = num(g('P_Grid'));
const qStart = Math.floor(now / 900000) * 900000;
if (!h.q || h.q.start !== qStart) {
    if (h.q && h.q.n) closeQuarter(h);
    h.q = { start: qStart, sum: 0, n: 0 };
}
if (pGrid !== null) { h.q.sum += Math.max(0, pGrid); h.q.n++; }
function closeQuarter(hh) {
    const kw = Math.round(hh.q.sum / hh.q.n / 100) / 10;
    if (hh.qPeakKw === null || kw > hh.qPeakKw) { hh.qPeakKw = kw; hh.qPeakT = stamp(hh.q.start).slice(11, 16); }
}

// 4. Batterij-writers
for (const reg of [40151, 40149]) {
    const ws = g('ems_writer_' + reg) || {};
    const b = st.w[reg];
    const rc = num(ws.retryCount) || 0;
    if (rc > b.retries) {
        emit('WRITER_RETRY', String(reg), 'geen bevestiging -> herhaling', { lastRetry: ws.lastRetry || null, count: rc - b.retries });
    }
    b.retries = rc;
    const et = num(ws.lastErrorTs) || 0;
    if (et > b.errTs) {
        emit('WRITER_ERROR', String(reg), String(ws.lastError || (ws.lastTimedOut && ws.lastTimedOut.reason) || 'fout'),
            { lastTimedOut: ws.lastTimedOut || null });
    }
    b.errTs = et;
}

// 5. Fout-latch + automatisch herstel
const latched = g('ems_writer_fault_latched') === true;
if (latched) h.latchedTicks++;
if (latched && !st.latched) {
    emit('LATCH_SET', 'batterij', 'schrijffout vergrendeld: SMART -> SMA AUTO', { origin: g('ems_writer_fault_origin_v1') || null });
} else if (!latched && st.latched) {
    const lc = g('ems_writer_fault_last_clear_v1') || {};
    emit('LATCH_CLEARED', 'batterij', 'fout-latch opgeheven (' + (lc.source || '?') + ')', { clear: lc });
}
st.latched = latched;
const ar = g('ems_writer_fault_autorecovery_v1') || {};
const arHist = Array.isArray(ar.history) ? ar.history : [];
const arLast = arHist.length ? arHist[arHist.length - 1] : null;
if (arLast && num(arLast.ts) > st.arLastTs) {
    emit('AUTO_RECOVERY', 'batterij', 'automatisch herstel na transportonderbreking', arLast);
    st.arLastTs = num(arLast.ts);
}

// 6. Alfen-waakhond
const aw = g('ems_alfen_watchdog_v1') || {};
const rec = num(aw.reconnects) || 0;
if (rec > st.alfenRec) {
    const evs = Array.isArray(aw.events) ? aw.events.slice(-3) : null;
    emit('ALFEN_RECONNECT', 'alfen', 'waakhond herstartte de Laadpunt-verbinding', { reconnects: rec, recent: evs });
}
st.alfenRec = rec;

// 7. Node-RED blokkades (blokkade-monitor v1.2 bewaart ts per event)
const lag = g('ems_eventloop_lag_v1') || {};
for (const e of (Array.isArray(lag.events) ? lag.events : [])) {
    const ts = num(e.ts);
    if (ts && ts > st.lagTs) {
        h.lagN++;
        h.lagMaxS = Math.max(h.lagMaxS, num(e.blockedSec) || 0);
        emit('LAG', 'node-red', 'blokkade ' + e.blockedSec + ' s', e, (num(e.blockedSec) || 0) >= 2);
        st.lagTs = ts;
    }
}
const sm = g('smart_optimiser_timing_v1') || {};
if (num(sm.ms) !== null && num(sm.ts) && now - sm.ts < 15000) h.smartMaxMs = Math.max(h.smartMaxMs, sm.ms);

// 8. Batterijroute
const route = (g('ems_unified_battery_route_v3') || {}).status || null;
if (route) h.routes[route] = (h.routes[route] || 0) + 1;
const routeBad = route && ROUTE_BAD_RE.test(route) ? route : null;
if (routeBad && st.routeBad !== routeBad) {
    // v2: oorzaak van de terugval, ook als die korter duurde dan 10 s (Engine bewaart ze)
    const rr = g('ems_smart_reentry_v336') || {};
    const trg = rr.lastTrigger && now - (num(rr.lastTrigger.ts) || 0) < 120000 ? rr.lastTrigger : null;
    emit('ROUTE_PROBLEM', 'route', routeBad, { previous: st.routeBad,
        trigger: trg ? { agoS: secAgo(trg.ts), blockers: trg.blockers, gate: trg.gate } : null });
    if (!st.routeBadSince) st.routeBadSince = now;
} else if (!routeBad && st.routeBad) {
    emit('ROUTE_OK', 'route', route, { after: st.routeBad, durS: Math.round((now - (st.routeBadSince || now)) / 1000) }, false);
    st.routeBadSince = null;
}
st.routeBad = routeBad;

// 9. Prijsdata
const priceBad = g('price_data_valid') === false;
if (priceBad && !st.priceBad) emit('PRICE_INVALID', 'prijzen', String(g('price_data_invalid_reason') || 'ongeldig'), null);
else if (!priceBad && st.priceBad) emit('PRICE_OK', 'prijzen', 'prijsdata weer geldig', null, false);
st.priceBad = priceBad;

const openGaps = Object.keys(st.gaps);
return save(
    (openGaps.length ? 'GAT: ' + openGaps.join(',') + ' · ' : '') +
    'dit uur ' + h.lines + ' regels' + (h.suppressed ? ' (+' + h.suppressed + ' onderdrukt)' : '') +
    ' · W' + isoWeek(now).slice(6),
    openGaps.length || latched ? 'yellow' : 'green');

