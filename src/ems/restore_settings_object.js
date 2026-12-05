// Node-RED function node "Restore settings object" (id 52cafc3f91757ef0)
try {
    let s = JSON.parse(msg.payload);

    if (!s || typeof s !== 'object') {
        return null;
    }

    if (
        s.winter_battery_price_mode !== 'ABSOLUTE' &&
        s.winter_battery_price_mode !== 'RELATIVE'
    ) {
        s.winter_battery_price_mode = 'ABSOLUTE';
    }

    if (
        s.winter_battery_threshold === undefined ||
        !isFinite(Number(s.winter_battery_threshold))
    ) {
        s.winter_battery_threshold = 0;
    }

    if (
        s.winter_battery_delta === undefined ||
        !isFinite(Number(s.winter_battery_delta))
    ) {
        s.winter_battery_delta = 5;
    }

    s.winter_battery_delta =
        Math.max(
            0,
            Math.min(
                20,
                Number(s.winter_battery_delta)
            )
        );

    if (!['SMART','SMA','MANUAL'].includes(s.future_battery_mode)) s.future_battery_mode='SMART';
    if (!['AUTO','HOLD','CHARGE'].includes(s.future_manual_action)) s.future_manual_action='AUTO';
    if (!Number.isFinite(Number(s.future_manual_kw))) s.future_manual_kw=3;
    s.future_manual_kw=Math.max(0.5,Math.min(5,Number(s.future_manual_kw)));
    // v3.4.15 (user request 16/11): start-up battery mode is SMART by default.
    // - last explicit choice SMA (incl. emergency stop) -> stays SMA
    // - SMART, MANUAL or unknown -> SMART (AUTO)
    // SAFETY kept: a MANUAL HOLD/CHARGE request is never resumed after a
    // restart, and SMART itself only writes to the battery once all data gates
    // are healthy (fresh telemetry, valid prices, plan); until then the route
    // stays SMA AUTO (803). Side effects identical to a SMART button click.
    const savedMode = s.battery_operating_mode;
    const startMode = savedMode === 'SMA' ? 'SMA' : 'SMART';
    const nowTs = Date.now();
    s.battery_operating_mode = startMode;
    s.future_manual_action = 'AUTO';
    s.smart_live_armed = false;
    s.battery_mode = 'AUTO';
    flow.set('ems_operator_battery_intent_v1', {
        mode: startMode, source: 'STARTUP_RESTORE', savedMode: savedMode || null, ts: nowTs
    });
    flow.set('ems_manual_discharge_test_v1', { armed: false, reason: 'STARTUP_RESTORE', ts: nowTs });
    flow.set('ems_manual_hold_selected_ts_v1', 0);
    flow.set('ems_smart_pilot_v1', { armed: false, reason: 'STARTUP_RESTORE', ts: nowTs });
    flow.set('ems_new_mode_selected_ts', nowTs);
    node.status({ fill: startMode === 'SMART' ? 'green' : 'grey', shape: 'dot',
        text: 'gestart in ' + startMode + ' (bewaard: ' + (savedMode || '-') + ')' });

    flow.set('ems_settings', s);
    msg.payload = s;

    return msg;
}
catch (e) {
    return null;
}

