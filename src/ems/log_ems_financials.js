// Node-RED function node "Log EMS financials" (id ems_fin_logger_001)
function n(v, d = 0) {
    v = Number(v);
    return isFinite(v) ? v : d;
}

function localDayKey(d) {
    let y = d.getFullYear();
    let m = String(d.getMonth() + 1).padStart(2, '0');
    let day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function emptyDay() {
    return {
        import_kwh: 0,
        export_kwh: 0,
        ev_kwh: 0,
        electricity_cost_eur: 0,
        electricity_income_eur: 0,
        ev_reimbursement_eur: 0,
        smart_savings_eur: 0,
        smart_savings_curtailment_eur: 0,
        smart_savings_forecast_eur: 0,
        // v3.4.17: EV grid cost + battery value (home / export)
        ev_grid_kwh: 0,
        ev_cost_eur: 0,
        bat_charge_kwh: 0,
        bat_dis_home_kwh: 0,
        bat_dis_grid_kwh: 0,
        bat_saving_home_eur: 0,
        bat_saving_grid_eur: 0,
        v2_samples: 0,
        // v4.0.0: PV own use, heat pump, heat-pump shift savings
        pv_kwh: 0,
        pv_self_kwh: 0,
        pv_self_eur: 0,
        hp_kwh: 0,
        hp_grid_kwh: 0,
        hp_cost_eur: 0,
        hp_shift_saving_eur: 0,
        v4_samples: 0,
        // v4.1.0: complete split of the grid import + energy flows (sums exact)
        bat_grid_kwh: 0,
        bat_grid_cost_eur: 0,
        rest_grid_kwh: 0,
        rest_cost_eur: 0,
        e_imp: 0, e_exp: 0, e_pv: 0, e_dis: 0, e_chg: 0, e_ev: 0, e_hp: 0, e_rest: 0,
        v41_samples: 0,
        samples: 0,
        first_ts: 0,
        last_ts: 0
    };
}

function add(a, b) {
    for (let k of Object.keys(emptyDay())) {
        if (typeof a[k] === 'number') a[k] += n(b[k]);
    }
    return a;
}

function roundMoney(v) {
    return Math.round(n(v) * 10000) / 10000;
}

function roundKwh(v) {
    return Math.round(n(v) * 1000) / 1000;
}

function summarizeDay(d) {
    d = d || emptyDay();
    return {
        import_kwh: roundKwh(d.import_kwh),
        export_kwh: roundKwh(d.export_kwh),
        ev_kwh: roundKwh(d.ev_kwh),
        electricity_cost_eur: roundMoney(d.electricity_cost_eur),
        electricity_income_eur: roundMoney(d.electricity_income_eur),
        electricity_net_cost_eur: roundMoney(d.electricity_cost_eur - d.electricity_income_eur),
        ev_reimbursement_eur: roundMoney(d.ev_reimbursement_eur),
        smart_savings_eur: roundMoney(d.smart_savings_eur),
        smart_savings_curtailment_eur: roundMoney(d.smart_savings_curtailment_eur),
        smart_savings_forecast_eur: roundMoney(d.smart_savings_forecast_eur),
        ev_grid_kwh: roundKwh(d.ev_grid_kwh),
        ev_cost_eur: roundMoney(d.ev_cost_eur),
        bat_charge_kwh: roundKwh(d.bat_charge_kwh),
        bat_dis_home_kwh: roundKwh(d.bat_dis_home_kwh),
        bat_dis_grid_kwh: roundKwh(d.bat_dis_grid_kwh),
        bat_saving_home_eur: roundMoney(d.bat_saving_home_eur),
        bat_saving_grid_eur: roundMoney(d.bat_saving_grid_eur),
        pv_kwh: roundKwh(d.pv_kwh),
        pv_self_kwh: roundKwh(d.pv_self_kwh),
        pv_self_eur: roundMoney(d.pv_self_eur),
        hp_kwh: roundKwh(d.hp_kwh),
        hp_grid_kwh: roundKwh(d.hp_grid_kwh),
        hp_cost_eur: roundMoney(d.hp_cost_eur),
        hp_shift_saving_eur: roundMoney(d.hp_shift_saving_eur),
        days_with_v4: n(d.days_with_v4),
        bat_grid_kwh: roundKwh(d.bat_grid_kwh),
        bat_grid_cost_eur: roundMoney(d.bat_grid_cost_eur),
        rest_grid_kwh: roundKwh(d.rest_grid_kwh),
        rest_cost_eur: roundMoney(d.rest_cost_eur),
        e_imp: roundKwh(d.e_imp), e_exp: roundKwh(d.e_exp), e_pv: roundKwh(d.e_pv), e_dis: roundKwh(d.e_dis),
        e_chg: roundKwh(d.e_chg), e_ev: roundKwh(d.e_ev), e_hp: roundKwh(d.e_hp), e_rest: roundKwh(d.e_rest),
        days_with_v41: n(d.days_with_v41),
        samples: n(d.samples),
        days_with_data: n(d.days_with_data),
        days_with_v2: n(d.days_with_v2)
    };
}

function sumRange(days, startOffset, endOffset) {
    let total = emptyDay();
    let now = new Date();

    for (let o = startOffset; o <= endOffset; o++) {
        let d = new Date(now);
        d.setDate(now.getDate() + o);
        let key = localDayKey(d);
        if (days[key]) {
            add(total, days[key]);
            if (n(days[key].samples) > 0) total.days_with_data = n(total.days_with_data) + 1;
            if (n(days[key].v2_samples) > 0) total.days_with_v2 = n(total.days_with_v2) + 1;
            if (n(days[key].v4_samples) > 0) total.days_with_v4 = n(total.days_with_v4) + 1;
            if (n(days[key].v41_samples) > 0) total.days_with_v41 = n(total.days_with_v41) + 1;
        }
    }
    return summarizeDay(total);
}

// v1.1: EV-terugbetaling instelbaar via dashboard-slider (flow 'ev_reimbursement_c_kwh',
// c/kWh). Niet gezet of ongeldig -> 30 c/kWh (vorige vaste waarde).
const evReimbRaw = Number(flow.get('ev_reimbursement_c_kwh'));
const EV_REIMBURSEMENT_EUR_PER_KWH = Number.isFinite(evReimbRaw) && evReimbRaw >= 0 && evReimbRaw <= 100
    ? evReimbRaw / 100 : 0.30;
const NOMINAL_PV_KW = 10;

let now = Date.now();
let nowDate = new Date();
let dayKey = localDayKey(nowDate);

let hist = flow.get('ems_financial_history') || { days: {}, last_ts: 0 };
if (!hist.days || typeof hist.days !== 'object') hist.days = {};

let lastTs = n(hist.last_ts, 0);

if (!lastTs) {
    hist.last_ts = now;
    flow.set('ems_financial_history', hist);
}

let dtHours = lastTs ? (now - lastTs) / 3600000 : 1 / 60;

// Avoid giant jumps after deploy/restart/offline periods.
if (dtHours <= 0 || dtHours > 0.10) {
    dtHours = 1 / 60;
}

let buy = n(flow.get('current_quarter_price'), null);       // c/kWh
let sell = n(flow.get('current_quarter_injectie_price'), null); // c/kWh
let priceValid = flow.get('price_data_valid') !== false && buy !== null && sell !== null;

let P_Grid = n(flow.get('P_Grid'), 0);       // + import, - export
let P_EV = n(flow.get('Actual_P_EV'), 0);
let P_PV = n(flow.get('P_PV'), 0);
let P_Batt = n(flow.get('P_Batt'), 0);       // + discharge, - charge
let solarLimitKw = n(flow.get('ems_solar_target_kw'), 10);
let batteryTargetW = n(flow.get('ems_battery_target_w'), 0);
let s = flow.get('ems_settings') || {};
let forecastPlan = flow.get('forecast_charge_plan') || {};

let importKwh = Math.max(0, P_Grid) / 1000 * dtHours;
let exportKwh = Math.max(0, -P_Grid) / 1000 * dtHours;
let evKwh = Math.max(0, P_EV) / 1000 * dtHours;

let electricityCost = 0;
let electricityIncome = 0;

if (priceValid) {
    if (importKwh > 0) {
        if (buy >= 0) electricityCost += importKwh * buy / 100;
        else electricityIncome += importKwh * Math.abs(buy) / 100;
    }

    if (exportKwh > 0) {
        if (sell >= 0) electricityIncome += exportKwh * sell / 100;
        else electricityCost += exportKwh * Math.abs(sell) / 100;
    }
}

let evReimbursement = evKwh * EV_REIMBURSEMENT_EUR_PER_KWH;

let smartCurtailmentSaving = 0;
let smartForecastSaving = 0;

// Estimated saving from PV limiting during negative injectie price.
// Conservative condition: count only when the inverter appears to be close to the imposed limit.
if (priceValid && sell < 0 && solarLimitKw < 9.8) {
    let pvNearLimit = P_PV >= (solarLimitKw * 1000 * 0.85);
    if (pvNearLimit) {
        let curtailedKwEstimate = Math.max(0, NOMINAL_PV_KW - solarLimitKw);
        let curtailedKwhEstimate = curtailedKwEstimate * dtHours;
        smartCurtailmentSaving += curtailedKwhEstimate * Math.abs(sell) / 100;
    }
}

// Estimated saving from forecast-based charging.
// If forecast logic is charging the battery while injectie is negative,
// count avoided negative export on the energy absorbed by the battery.
if (priceValid && sell < 0 && s.forecast_based === true && forecastPlan.active === true && batteryTargetW < -250) {
    let chargedKwh = Math.abs(batteryTargetW) / 1000 * dtHours;
    smartForecastSaving += chargedKwh * Math.abs(sell) / 100;
}

let smartSavings = smartCurtailmentSaving + smartForecastSaving;

// ---------------------------------------------------------------------------
// v3.4.17: EV grid cost and battery value
// ---------------------------------------------------------------------------
// EV: the house gets PV first, the EV what remains; the battery never feeds the
// EV (user rule) -> EV share of the grid import = min(EV, import).
// Battery: "inventory" of stored energy with its average cost per stored kWh.
//   charge from grid -> afname price; charge from PV -> injectie price that was
//   given up (opportunity cost); efficiency 0.93 in / 0.93 out (as optimiser).
//   discharge to the house  -> saving = afname price   - cost from inventory
//   discharge to the grid   -> saving = injectie price - cost from inventory
// Inventory is re-synced to the real SoC (16 kWh) when it drifts > 1 kWh.
const BAT_KWH = 16, ETA_C = 0.93, ETA_D = 0.93;
let evGridKwh = Math.min(evKwh, importKwh);
let evCost = priceValid ? evGridKwh * buy / 100 : 0;

let pvKwh = Math.max(0, P_PV) / 1000 * dtHours;
let chargeKwh = Math.max(0, -P_Batt) / 1000 * dtHours;
let disKwh = Math.max(0, P_Batt) / 1000 * dtHours;
let homeKwh = Math.max(0, (P_Grid + P_PV + P_Batt - P_EV)) / 1000 * dtHours; // house excl. EV
let pvSurplusKwh = Math.max(0, pvKwh - homeKwh - evKwh);
let disGridKwh = Math.min(disKwh, Math.max(0, exportKwh - pvSurplusKwh));
let disHomeKwh = disKwh - disGridKwh;
let chargeGridKwh = Math.min(chargeKwh, Math.max(0, importKwh - evGridKwh));   // v4.1: EV first (never both on one kWh)
let chargePvKwh = chargeKwh - chargeGridKwh;

let socNow = n(flow.get('Battery_Soc'), null);
let socStored = socNow !== null && socNow >= 0 && socNow <= 100 ? socNow / 100 * BAT_KWH : null;
let inv = hist.bat_inv && typeof hist.bat_inv === 'object' ? hist.bat_inv : null;
if (!inv || !isFinite(inv.stored_kwh) || !isFinite(inv.value_eur)) {
    // Start: value what is in the battery at the current injectie price.
    let st0 = socStored !== null ? socStored : 0;
    inv = { stored_kwh: st0, value_eur: st0 * (priceValid ? sell : 0) / 100, since: now };
}
let avgCost = () => inv.stored_kwh > 0.05 ? inv.value_eur / inv.stored_kwh
    : (priceValid ? sell / 100 : 0);                                   // EUR per stored kWh

let batSavingHome = 0, batSavingGrid = 0;
if (chargeKwh > 0) {
    let cost = priceValid ? (chargeGridKwh * buy + chargePvKwh * sell) / 100
        : chargeKwh * ETA_C * avgCost();
    inv.stored_kwh += chargeKwh * ETA_C;
    inv.value_eur += cost;
}
if (disKwh > 0) {
    let takeStored = Math.min(inv.stored_kwh, disKwh / ETA_D);
    let unitCost = avgCost();
    let costOut = takeStored * unitCost;
    inv.stored_kwh -= takeStored;
    inv.value_eur -= costOut;
    if (priceValid) {
        let share = disHomeKwh / disKwh;
        batSavingHome = disHomeKwh * buy / 100 - costOut * share;
        batSavingGrid = disGridKwh * sell / 100 - costOut * (1 - share);
    }
}
if (inv.stored_kwh < 0.01) { inv.stored_kwh = 0; inv.value_eur = 0; }
if (socStored !== null && Math.abs(inv.stored_kwh - socStored) > 1) {
    let unit = avgCost();
    inv.stored_kwh = socStored;
    inv.value_eur = socStored * unit;
}
inv.ts = now;
hist.bat_inv = inv;

// ---------------------------------------------------------------------------
// v4.0.0: PV own use, heat pump (Ecodan), heat-pump shift savings
// ---------------------------------------------------------------------------
// PV own use (direct): PV that neither went to the grid nor into the battery;
// value = the purchase it avoided (afname price). PV into the battery is valued
// in "Besparing met batterij".
let pvExportKwh = Math.max(0, exportKwh - disGridKwh);
let pvSelfKwh = Math.max(0, pvKwh - pvExportKwh - chargePvKwh);
let pvSelfEur = priceValid && buy > 0 ? pvSelfKwh * buy / 100 : 0;
// Heat pump: the Ecodan's own running counter of today's consumption (0.1 kWh
// steps, estimate of the FTC); part from the grid = share of the house load
// that came from the grid in this minute (EV and battery charging excluded).
let hpKwh = 0;
const eco = global.get('ecodan') || {};
const hpIn = eco && eco.v ? Number(eco.v.energyInToday) : NaN;
const ecoFresh = eco && eco.lastRx && now - eco.lastRx < 5 * 60000;
if (Number.isFinite(hpIn) && ecoFresh) {
    const last = hist.hp_last;
    if (last && Number.isFinite(last.v)) {
        let dk = hpIn - last.v;
        if (dk < 0) dk = hpIn;                 // FTC counter restarted at midnight
        if (dk > 0 && dk <= 3) hpKwh = dk;     // ignore implausible jumps
    }
    hist.hp_last = { v: hpIn, ts: now };
    if (!hist.hp_since) hist.hp_since = now;
}
// v4.1: the Ecodan counter moves in 0.1 kWh steps: spread each step over the
// following minutes (never more than the house used) instead of booking it at once.
let hpPending = Math.min(2, n(hist.hp_pending, 0) + hpKwh);
let homeRaw = (P_Grid + P_PV + P_Batt - P_EV) / 1000 * dtHours;          // house excl. EV, unclamped
let hpUse = Math.min(hpPending, Math.max(0, homeRaw));
hist.hp_pending = hpPending - hpUse;
// Grid import split, in this order: EV, battery charging, then heat pump and the
// rest of the house in proportion to their use. Same price per minute -> the
// euros add up exactly to the import cost (rest = remainder).
let houseImportKwh = Math.max(0, importKwh - evGridKwh - chargeGridKwh);
let hpGridKwh = homeKwh > 0.0001 ? houseImportKwh * Math.min(1, hpUse / homeKwh) : 0;
let restGridKwh = houseImportKwh - hpGridKwh;
let hpCost = priceValid ? hpGridKwh * buy / 100 : 0;
let batGridCost = priceValid ? chargeGridKwh * buy / 100 : 0;
let restCost = electricityCost - evCost - batGridCost - hpCost;

if (!hist.days[dayKey]) hist.days[dayKey] = emptyDay();
let d = hist.days[dayKey];

if (!d.first_ts) d.first_ts = now;
d.last_ts = now;
d.import_kwh += importKwh;
d.export_kwh += exportKwh;
d.ev_kwh += evKwh;
d.electricity_cost_eur += electricityCost;
d.electricity_income_eur += electricityIncome;
d.ev_reimbursement_eur += evReimbursement;
d.smart_savings_eur += smartSavings;
d.smart_savings_curtailment_eur += smartCurtailmentSaving;
d.smart_savings_forecast_eur += smartForecastSaving;
for (const k of ['ev_grid_kwh', 'ev_cost_eur', 'bat_charge_kwh', 'bat_dis_home_kwh', 'bat_dis_grid_kwh',
                 'bat_saving_home_eur', 'bat_saving_grid_eur', 'v2_samples']) {
    if (typeof d[k] !== 'number') d[k] = 0;   // days started before v3.4.17
}
d.ev_grid_kwh += evGridKwh;
d.ev_cost_eur += evCost;
d.bat_charge_kwh += chargeKwh;
d.bat_dis_home_kwh += disHomeKwh;
d.bat_dis_grid_kwh += disGridKwh;
d.bat_saving_home_eur += batSavingHome;
d.bat_saving_grid_eur += batSavingGrid;
d.v2_samples += 1;
for (const k of ['pv_kwh', 'pv_self_kwh', 'pv_self_eur', 'hp_kwh', 'hp_grid_kwh', 'hp_cost_eur', 'hp_shift_saving_eur', 'v4_samples']) {
    if (typeof d[k] !== 'number') d[k] = 0;   // days started before v4.0.0
}
d.pv_kwh += pvKwh;
d.pv_self_kwh += pvSelfKwh;
d.pv_self_eur += pvSelfEur;
d.hp_kwh += hpUse;
d.hp_grid_kwh += hpGridKwh;
d.hp_cost_eur += hpCost;
d.v4_samples += 1;
for (const k of ['bat_grid_kwh', 'bat_grid_cost_eur', 'rest_grid_kwh', 'rest_cost_eur', 'e_imp', 'e_exp', 'e_pv', 'e_dis', 'e_chg', 'e_ev', 'e_hp', 'e_rest', 'v41_samples']) {
    if (typeof d[k] !== 'number') d[k] = 0;   // days started before v4.1.0
}
d.bat_grid_kwh += chargeGridKwh;
d.bat_grid_cost_eur += batGridCost;
d.rest_grid_kwh += restGridKwh;
d.rest_cost_eur += restCost;
// energy flows: import + PV + battery out = heat pump + EV + rest of house + battery in + export
d.e_imp += importKwh; d.e_exp += exportKwh; d.e_pv += pvKwh; d.e_dis += disKwh; d.e_chg += chargeKwh;
d.e_ev += evKwh; d.e_hp += hpUse; d.e_rest += homeRaw - hpUse;
d.v41_samples += 1;
// heat-pump shift savings come from the heat-pump planner (its own ledger per day)
const wps = global.get('wp_savings');
if (wps && wps.days && typeof wps.days === 'object') {
    for (const k of Object.keys(wps.days)) {
        if (hist.days[k] && Number.isFinite(Number(wps.days[k]))) hist.days[k].hp_shift_saving_eur = Number(wps.days[k]);
    }
}
d.samples += 1;

// v3.4.17: keep 370 days (was 45) for "Voorbije 365 dagen". Finished days are
// stored rounded (smaller file: ~250 bytes per day).
let keys = Object.keys(hist.days).sort();
while (keys.length > 370) {
    delete hist.days[keys.shift()];
}
if (hist.compacted_until !== dayKey) {
    for (const k of keys) {
        if (k >= dayKey || !hist.days[k]) continue;
        const dd = hist.days[k];
        for (const f of Object.keys(dd)) {
            if (typeof dd[f] !== 'number' || /_ts$|samples$/.test(f)) continue;
            dd[f] = /_eur$/.test(f) ? roundMoney(dd[f]) : roundKwh(dd[f]);
        }
    }
    hist.compacted_until = dayKey;
}

hist.last_ts = now;
flow.set('ems_financial_history', hist);

// ---------------------------------------------------------------------------
// v4.1: dashboard view per period. Every group is rounded so that the shown
// parts add up exactly to the shown total (largest remainder).
// ---------------------------------------------------------------------------
function roundParts(total, parts, dec) {
    const f = Math.pow(10, dec), T = Math.round(total * f);
    const raw = parts.map(p => p * f), fl = raw.map(x => Math.floor(x));
    let rem = T - fl.reduce((a, b) => a + b, 0);
    const order = raw.map((x, i) => [x - fl[i], i]).sort((a, b) => b[0] - a[0]);
    for (let k = 0; rem > 0 && order.length; k++, rem--) fl[order[k % order.length][1]]++;
    for (let k = order.length - 1; rem < 0 && order.length; k--, rem++) fl[order[((k % order.length) + order.length) % order.length][1]]--;
    return { total: T / f, parts: fl.map(x => x / f) };
}
const ckOf = (eur, kwh) => Math.abs(kwh) >= 0.5 ? Math.round(eur / kwh * 1000) / 10 : null;
function view(x, span) {
    const dk = span && span >= 7 ? 0 : 1;            // kWh decimals
    const r1 = v => Math.round(v * 10) / 10;
    // 1. energy (only minutes with the v4.1 bookkeeping)
    const src = [x.e_imp, x.e_pv, x.e_dis], use = [x.e_hp, x.e_ev, x.e_rest, x.e_chg, x.e_exp];
    const eTot = src.reduce((a, b) => a + b, 0);
    const es = roundParts(eTot, src, dk), eu = roundParts(eTot, use, dk);
    // 2. cost: import split; minutes before v4.1 -> "niet verdeeld"
    const parts = [x.hp_cost_eur, x.ev_cost_eur, x.bat_grid_cost_eur, x.rest_cost_eur];
    const un = x.electricity_cost_eur - parts.reduce((a, b) => a + b, 0);
    const kParts = [x.hp_grid_kwh, x.ev_grid_kwh, x.bat_grid_kwh, x.rest_grid_kwh];
    const kUn = x.import_kwh - kParts.reduce((a, b) => a + b, 0);
    const showUn = Math.abs(un) >= 0.05 || Math.abs(kUn) >= 0.05;
    const ce = roundParts(x.electricity_cost_eur, showUn ? parts.concat([un]) : parts, 1);
    const ck = roundParts(x.import_kwh, showUn ? kParts.concat([kUn]) : kParts, dk);
    const lbl = ['waarvan warmtepomp', 'waarvan EV-laden', 'waarvan batterij laden', 'waarvan overig huis', 'niet verdeeld (vóór ' + (msgV41Since || '?') + ')'];
    const raw = showUn ? parts.concat([un]) : parts, rawK = showUn ? kParts.concat([kUn]) : kParts;
    const cost = ce.parts.map((e, i) => ({ l: lbl[i], eur: e, kwh: ck.parts[i], ck: ckOf(raw[i], rawK[i]) }));
    const inc = r1(x.electricity_income_eur), reimb = r1(x.ev_reimbursement_eur);
    const net = Math.round((ce.total - inc) * 10) / 10;
    // 3. savings
    const sv = [x.pv_self_eur, x.bat_saving_home_eur + x.bat_saving_grid_eur, x.hp_shift_saving_eur, x.smart_savings_eur];
    const ss = roundParts(sv.reduce((a, b) => a + b, 0), sv, 1);
    const batK = x.bat_dis_home_kwh + x.bat_dis_grid_kwh;
    return {
        energy: { partial: x.import_kwh - x.e_imp > 0.05, total: es.total, src: es.parts, use: eu.parts },
        cost: { imp: { eur: ce.total, kwh: ck.total, ck: ckOf(x.electricity_cost_eur, x.import_kwh) }, parts: cost,
                inc: { eur: inc, kwh: Math.round(x.export_kwh * Math.pow(10, dk)) / Math.pow(10, dk), ck: ckOf(x.electricity_income_eur, x.export_kwh) },
                net: net, reimb: { eur: reimb, kwh: Math.round(x.ev_kwh * Math.pow(10, dk)) / Math.pow(10, dk) },
                netAfter: Math.round((net - reimb) * 10) / 10 },
        save: { total: ss.total, partial: x.import_kwh - x.e_imp > 0.05, lines: [
            { l: 'Zonnepanelen (eigen verbruik)', eur: ss.parts[0], kwh: Math.round(x.pv_self_kwh * Math.pow(10, dk)) / Math.pow(10, dk), ck: ckOf(x.pv_self_eur, x.pv_self_kwh) },
            { l: 'Batterij (→ huis en → net)', eur: ss.parts[1], kwh: Math.round(batK * Math.pow(10, dk)) / Math.pow(10, dk), ck: ckOf(sv[1], batK) },
            { l: 'Verschuiving warmtepomp', eur: ss.parts[2], kwh: null, ck: null },
            { l: 'Vermeden negatieve injectie', eur: ss.parts[3], kwh: null, ck: null }] },
        strip: { net: Math.round((net - reimb) * 10) / 10, saved: ss.total, ck: ckOf(x.electricity_cost_eur, x.import_kwh) }
    };
}
if (!hist.v41_since) hist.v41_since = now;
const msgV41Since = new Date(hist.v41_since).toLocaleDateString('nl-BE', { day: '2-digit', month: '2-digit' }) + ' ' +
    new Date(hist.v41_since).toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit' });

let today = summarizeDay(hist.days[dayKey]);
let yesterday = sumRange(hist.days, -1, -1);
let last7 = sumRange(hist.days, -7, -1);
let last30 = sumRange(hist.days, -30, -1);
let last365 = sumRange(hist.days, -365, -1);

// v4.6.0 capacity tariff: monthly / daily quarter-hour peaks (measured by the
// Engine's peak guard, flow 'peak_hist_v1' in store 'file') + live guard state.
// Fluvius Antwerpen 2026: EUR 52.37 per kW per year incl. 6 % VAT, on the
// average of the last 12 monthly peaks, each at least 2.5 kW.
function peakView() {
    const PEAK_EUR_KW_YEAR = 52.37, PEAK_MIN_KW = 2.5;
    const ph = flow.get('peak_hist_v1', 'file') || {};
    const pg = flow.get('peak_guard_v1') || {};
    const s = flow.get('ems_settings') || {};
    const months = ph.months || {}, days = ph.days || {};
    const mlist = [];
    for (let i = 12; i >= 0; i--) {
        const d = new Date(nowDate.getFullYear(), nowDate.getMonth() - i, 1);
        const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
        const m = months[k];
        mlist.push({ k, label: ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'][d.getMonth()],
            kw: m ? Math.round(m.kw * 100) / 100 : null, at: m ? m.at : null, src: m ? m.src : null, cur: i === 0 });
    }
    const known = mlist.slice(1).filter(x => x.kw !== null);   // the 12 months before this one
    const ownAvg = known.length ? known.reduce((a, x) => a + Math.max(PEAK_MIN_KW, x.kw), 0) / known.length : null;
    const avg12 = known.length >= 12 ? ownAvg : (Number(ph.fluviusAvg12) || ownAvg);
    const dlist = [];
    const dim = new Date(nowDate.getFullYear(), nowDate.getMonth() + 1, 0).getDate();
    for (let d = 1; d <= dim; d++) {
        const k = dayKey.slice(0, 8) + String(d).padStart(2, '0');
        const x = days[k];
        dlist.push({ d, kw: x ? Math.round(x.kw * 100) / 100 : null, at: x ? x.at : null });
    }
    const cur = mlist[mlist.length - 1];
    return {
        enabled: s.peak_enabled !== false,
        capKw: Number(s.peak_cap_kw) || 8, reserveSoc: Number.isFinite(Number(s.peak_reserve_soc)) ? Number(s.peak_reserve_soc) : 5,   // v4.10.4 default 5 %
        months: mlist, days: dlist, monthKw: cur.kw, monthAt: cur.at,
        avg12: avg12 === null ? null : Math.round(avg12 * 100) / 100,
        avg12Src: known.length >= 12 ? 'EMS' : (ph.fluviusAvg12 ? 'Fluvius ' + (ph.fluviusAvg12At || '') : 'EMS (' + known.length + ' mnd)'),
        eurMonth: avg12 === null ? null : Math.round(Math.max(PEAK_MIN_KW, avg12) * PEAK_EUR_KW_YEAR / 12 * 100) / 100,
        eurPerKwMonth: Math.round(PEAK_EUR_KW_YEAR / 12 * 100) / 100,
        live: pg && pg.ts && now - pg.ts < 60000 ? { status: pg.status, allowedKw: Math.round(pg.allowedW / 100) / 10,
            qKwh: pg.quarterKwhSoFar, qFcKw: pg.quarterForecastKw, effCapKw: Math.round(pg.effCapW / 100) / 10,
            shaveKw: Math.round(pg.shaveW / 100) / 10, evMaxKw: pg.evLimited ? Math.round(pg.evMaxW / 100) / 10 : null,
            hpPause: pg.hpPause === true, dhwPause: pg.dhwPause === true,
            needSoc: pg.reserveNeed && pg.reserveNeed.start ? pg.reserveNeed.soc : null,
            needAt: pg.reserveNeed && pg.reserveNeed.start ? new Date(pg.reserveNeed.start).toTimeString().slice(0, 5) : null } : null
    };
}

msg.payload = {
    updated: nowDate.toLocaleTimeString(),
    rows: [
        { label: 'Vandaag', key: 'd0', data: today, view: view(today, 1) },
        { label: 'Gisteren', key: 'd1', data: yesterday, view: view(yesterday, 1) },
        { label: 'Voorbije 7 dagen', key: 'd7', data: last7, span: 7, view: view(last7, 7) },
        { label: 'Voorbije 30 dagen', key: 'd30', data: last30, span: 30, view: view(last30, 30) },
        { label: 'Voorbije 365 dagen', key: 'd365', data: last365, span: 365, view: view(last365, 365) }
    ],
    v41_since: msgV41Since,
    assumptions: {
        ev_reimbursement_eur_per_kwh: EV_REIMBURSEMENT_EUR_PER_KWH,
        smart_savings_note: 'Schatting: vermeden negatieve injectie (PV-begrenzing en laden bij negatieve injectieprijs).'
    },
    v2_since: hist.bat_inv && hist.bat_inv.since ? new Date(hist.bat_inv.since).toLocaleDateString('nl-BE') : '',
    v4_since: hist.hp_since ? new Date(hist.hp_since).toLocaleDateString('nl-BE') : '',
    peak: peakView()
    // v3.4.17: 'raw: hist' removed: the card never used it and with 365 days it
    // would be sent to every open dashboard every minute.
};

// v2: write the history to the SD card at most every 15 min (and at a day change);
// in between it lives in flow context. A restart loses at most ~15 min of samples.
const SAVE_EVERY_MS_V2 = 15 * 60 * 1000;
const lastSaveV2 = context.get('last_save_v2') || { ts: 0, day: '' };
let saveMsgV2 = null;
if (now - lastSaveV2.ts >= SAVE_EVERY_MS_V2 || lastSaveV2.day !== dayKey) {
    saveMsgV2 = { payload: JSON.stringify(hist) };
    context.set('last_save_v2', { ts: now, day: dayKey });
}
return [
    saveMsgV2,
    msg
];
