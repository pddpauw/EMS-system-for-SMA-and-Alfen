// Node-RED function node "EMS DIAGNOSE v1 (read only)" (id ediag_fn_v1)
// =====================================================================
// EMS DIAGNOSE — battery / MANUAL / SMART  (READ ONLY, v1.1)
// Writes nothing to flow context and sends nothing to Modbus.
//   msg.topic === 'snapshot' : one complete snapshot -> debug
//   msg.topic === 'record'   : compact row every 5 s for 3 minutes -> debug
//   msg.topic === 'stop'     : stop a running recording early
//   msg.topic === 'tick'     : 5 s heartbeat that drives the recording
// In the Debug sidebar: hover the message -> "Copy value" -> paste in chat.
// =====================================================================
const now = Date.now();
const age = (ts) => {
    ts = Number(ts);
    return Number.isFinite(ts) && ts > 0 ? Math.round((Date.now() - ts) / 100) / 10 : null;
};
const num = (v) => { v = Number(v); return Number.isFinite(v) ? Math.round(v * 10) / 10 : null; };
const g = (k) => flow.get(k);

function writer(w) {
    w = w || {};
    return {
        lastRequested: w.lastRequested ?? null,
        confirmedValue: w.confirmed?.value ?? null,
        confirmedAgeSec: age(w.confirmed?.ts),
        confirmedToken: w.confirmed?.transitionToken ?? null,
        pendingValue: w.pending ? (w.pending.value ?? true) : null,
        pendingAgeSec: w.pending ? age(w.pending.ts) : null,
        lastAckMs: w.lastAckMs ?? null,
        lastError: w.lastError ?? null,
        lastErrorAgeSec: age(w.lastErrorTs),
        externalSessionToken: w.externalSessionConfirmed?.token ?? null,
        prearmToken: w.prearmConfirmed?.token ?? null,
        postEnableZeroToken: w.postEnableZeroConfirmed?.token ?? null
    };
}

function compactRow() {
    const s = g('ems_settings') || {};
    const c = g('ems_consolidated_smart_v1') || {};
    const md = g('ems_manual_charge_diagnostic_v336') || {};
    const w51 = g('ems_writer_40151') || {};
    const w49 = g('ems_writer_40149') || {};
    return {
        t: new Date().toLocaleTimeString('nl-BE'),
        mode: s.battery_operating_mode, action: s.future_manual_action,
        route: c.liveRouteStatus, ctrl: c.actual?.batteryControl, reqW: c.actual?.batteryPowerW,
        P_Batt: num(g('P_Batt')), battAge: age(g('diag_battery_power_read_ts')),
        soc: num(g('Battery_Soc')),
        P_Grid: num(g('P_Grid')), I1: num(g('I1_Grid')), gridAge: age(g('diag_grid_read_ts')),
        headroomW: md.maxAvailableChargeW ?? null,
        l1AllowW: md.l1Controller?.allowedW ?? null, l1Dec: md.l1Controller?.decision ?? null,
        P_EV: num(g('Actual_P_EV')), evAge: age(g('diag_alfen_read_ts')), evCharging: g('EV_Charging') === true,
        w51: (w51.confirmed?.value ?? '-') + (w51.pending ? '(P)' : ''),
        w49: (w49.confirmed?.value ?? '-') + (w49.pending ? '(P)' : ''),
        fault: g('ems_writer_fault_latched') === true,
        blockers: (c.blockers || []).slice(0, 4).join(',')
    };
}

function snapshot() {
    const s = g('ems_settings') || {};
    const sh = g('smart_execution_shadow_v1') || {};
    const ages = {};
    for (const k of flow.keys()) {
        if (/(_ts|_last_good|_seen)$/.test(k) && typeof g(k) === 'number') ages[k] = age(g(k));
    }
    return {
        snapshotIso: new Date(now).toISOString(),
        settings: {
            battery_operating_mode: s.battery_operating_mode,
            future_manual_action: s.future_manual_action,
            future_manual_kw: s.future_manual_kw,
            ems_mode: s.ems_mode
        },
        modeSelectedAgeSec: age(g('ems_new_mode_selected_ts')),
        activeBatteryMode: g('ems_active_battery_mode') ?? null,
        engine: (() => {
            const c = g('ems_consolidated_smart_v1') || {};
            return {
                cycleAgeSec: age(c.updatedTs),
                route: c.liveRouteStatus, effective: c.effectiveModeText,
                actual: c.actual, blockers: c.blockers, safetyStatus: c.safetyStatus,
                faultLatched: c.faultLatched
            };
        })(),
        measured: {
            P_Batt: num(g('P_Batt')), P_Batt_raw: g('P_Batt_raw_modbus'),
            battPowerAgeSec: age(g('diag_battery_power_read_ts')),
            soc: num(g('Battery_Soc')), socAgeSec: age(g('diag_battery_soc_read_ts')),
            P_Grid: num(g('P_Grid')), P1_Grid: num(g('P1_Grid')),
            I1_Grid: num(g('I1_Grid')), I2_Grid: num(g('I2_Grid')), I3_Grid: num(g('I3_Grid')),
            U1: num(g('U1')), gridAgeSec: age(g('diag_grid_read_ts')),
            P_PV: num(g('P_PV')), pvAgeSec: age(g('diag_pv_read_ts')),
            P_EV: num(g('Actual_P_EV')), P_EV_source: g('Actual_P_EV_source'),
            evI: [num(g('Actual_I1_EV')), num(g('Actual_I2_EV')), num(g('Actual_I3_EV'))],
            evAgeSec: age(g('diag_alfen_read_ts')),
            EV_Charging: g('EV_Charging'), EV_Connected: g('EV_Connected'), EV_State: g('EV_State'),
            ev_a_target: g('ems_ev_a_target'), ev_kw_target: g('ems_ev_kw_target')
        },
        writers: {
            w40151: writer(g('ems_writer_40151')),
            w40149: writer(g('ems_writer_40149')),
            transitionToken: (g('ems_battery_transition_v3_1') || {}).token ?? null,
            faultLatched: g('ems_writer_fault_latched') === true,
            faultOrigin: g('ems_writer_fault_origin_v1') || null,
            lastControlWrite: { value: g('diag_battery_control_write_value'), ageSec: age(g('diag_battery_control_write_ts')) },
            lastPowerWrite: { value: g('diag_battery_power_write_value'), ageSec: age(g('diag_battery_power_write_ts')) }
        },
        manual: {
            diagnostic: g('ems_manual_charge_diagnostic_v336') || null,
            reentry: g('ems_manual_charge_reentry_v336') || null,
            headroomReentry: g('ems_manual_headroom_reentry_v336') || null,
            executionGuard: g('ems_manual_execution_guard_v337') || null,
            l1Controller: g('ems_manual_l1_ctrl_v338') || null
        },
        smartSafety: {
            freshness: sh.freshness || null,
            observed: sh.observed || null,
            evStateDiagnostic: sh.evStateDiagnostic || null,
            safetyGate: sh.safetyGate || null
        },
        modbusHealth: {
            battery: g('battery_modbus_health_v2') || null,
            batteryLastError: g('battery_modbus_last_error') || null,
            alfen: g('alfen_modbus_health_v1') || null,
            alfenLastError: g('alfen_modbus_last_error_v1') || null
        },
        timestampAgesSec: ages
    };
}

// Recording is driven by a separate 5 s 'tick' inject (no timers, so it is
// safe after redeploy and with a file-based context store).
if (msg.topic === 'stop') {
    const rows = context.get('recRows');
    context.set('recUntil', 0); context.set('recRows', null);
    node.status({ fill: 'grey', shape: 'ring', text: 'gestopt' });
    return Array.isArray(rows) ? { topic: 'EMS opname (gestopt)', payload: rows } : null;
}

if (msg.topic === 'record') {
    context.set('recUntil', now + 180000);
    context.set('recRows', [compactRow()]);
    node.status({ fill: 'blue', shape: 'dot', text: 'opname gestart (3 min)' });
    return null;
}

if (msg.topic === 'tick') {
    const until = Number(context.get('recUntil')) || 0;
    if (!until) return null;
    const rows = context.get('recRows') || [];
    rows.push(compactRow());
    if (now >= until) {
        context.set('recUntil', 0); context.set('recRows', null);
        node.status({ fill: 'green', shape: 'dot', text: 'opname klaar (' + rows.length + ' rijen)' });
        return { topic: 'EMS opname 3 min', payload: rows };
    }
    context.set('recRows', rows);
    node.status({ fill: 'blue', shape: 'dot', text: 'opname ' + Math.round((180000 - (until - now)) / 1000) + ' / 180 s' });
    return null;
}

node.status({ fill: 'green', shape: 'dot', text: 'snapshot ' + new Date(now).toLocaleTimeString('nl-BE') });
return { topic: 'EMS snapshot', payload: snapshot() };

