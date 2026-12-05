// Node-RED function node "EMS Diagnostics Builder" (id 9fe09c788e53a670)
let now = Date.now();

function n(v, d = 0) {
    v = Number(v);
    return isFinite(v) ? v : d;
}

function alive(ts, maxAge) {
    ts = Number(ts);
    return isFinite(ts) && ts > 0 && ((now - ts) < maxAge);
}

function status(isOk, isApplicable) {
    if (!isApplicable) return "na";
    return isOk ? "ok" : "err";
}

let evConnected = flow.get("EV_Connected") === true;
let evCharging = flow.get("EV_Charging") === true;

let evTargetA = n(flow.get("ems_ev_a_target"), 0);
let evTargetKw = n(flow.get("ems_ev_kw_target"), 0);

let pvLimitKw = n(flow.get("ems_solar_target_kw"), 10);
let pvWriteApplicable = pvLimitKw < 9.9;

let battTargetW = n(flow.get("ems_battery_target_w"), 0);
let battControl = flow.get("ems_battery_control") || "AUTO";

/*
 * A battery write is only expected while the EMS is actively
 * controlling the battery.
 *
 * AUTO + 0 W means the battery has been released to SMA control,
 * so no repeated write is required.
 */
// A latched WRITE failure must remain visible even in SMA AUTO.
// Previously this was 'not applicable' (grey) when AUTO was selected.
const battWriterFaultLatched =
    flow.get('ems_writer_fault_latched') === true;

let battWriteApplicable =
    battWriterFaultLatched ||
    battControl !== "AUTO" ||
    Math.abs(battTargetW) > 50;

// Alfen read:
// If EV_Connected is true, we KNOW the status read is working.
let alfenReadOk =
    evConnected ||
    alive(flow.get("diag_alfen_read_ts"), 30000);

// Alfen write:
// Only applicable when we actually want to charge or stop an active session.
let alfenWriteApplicable =
    evCharging ||
    evTargetA > 0.1 ||
    evTargetKw > 0.1;

let alfenWriteOk =
    alive(flow.get("diag_alfen_write_ts"), 90000);

// Battery diagnostics use two separate writes:
// 40151 = external-control mode
// 40149 = battery power target
let battControlWriteOk =
    alive(flow.get("diag_battery_control_write_ts"), 120000);

let battPowerWriteOk =
    alive(flow.get("diag_battery_power_write_ts"), 120000);

/*
 * AUTO requires only the control-register write, because no external
 * battery power command is active.
 *
 * HOLD/CHARGE require both:
 * - external control enabled;
 * - battery power target written.
 */
let battWriteOk;

if (battWriterFaultLatched) {
    // Red write status even if the engine has fallen back to SMA AUTO.
    // A transport callback is NOT physical inverter readback.
    battWriteOk = false;
}
else if (battControl === "AUTO") {
    // In AUTO there is no continuous battery power command.
    // A recent 40151 write is not required once SMA control is released.
    battWriteOk = true;
}
else {
    // HOLD / CHARGE / DISCHARGE:
    // 40151 is a persistent mode setting and is only written when it changes.
    // The live health indicator should therefore follow the recurring 40149
    // power command, not the age of the last 40151 mode change.
    battWriteOk = battPowerWriteOk;
}
msg.payload = {
    pv_read_status: status(alive(flow.get("diag_pv_read_ts"), 30000), true),
    pv_write_status: status(alive(flow.get("diag_pv_write_ts"), 120000), pvWriteApplicable),

    batt_read_status: status(
    alive(flow.get("diag_battery_power_read_ts"), 60000) &&
    alive(flow.get("diag_battery_soc_read_ts"), 300000),
    true
    ),
    batt_write_status: status(
    battWriteOk,
    battWriteApplicable
    ),
    alfen_read_status: status(alfenReadOk, evConnected || alfenReadOk),
    alfen_write_status: status(alfenWriteOk, alfenWriteApplicable),

    pv_kw: Math.round(flow.get("P_PV") || 0),
    soc: Math.round(flow.get("Battery_Soc") || 0),
    ev_kw: Math.round((flow.get("Actual_P_EV") || 0) / 1000 * 10) / 10,

    pv_write_kw: flow.get("diag_pv_write_kw") || pvLimitKw,
    batt_write_value:
    flow.get("diag_battery_power_write_value") ?? battTargetW,

batt_control_value:
    flow.get("diag_battery_control_write_value") ?? 803,
    alfen_write_value: flow.get("diag_alfen_write_value") || evTargetA,
    alfen_write_reason: ({ STOP_OR_FAILSAFE: "stop / beveiliging", TARGET_CHANGED: "nieuwe waarde", HEARTBEAT: "periodieke herhaling",
        STOP_UNVERIFIED_RETRY: "stop herhaald (niet bevestigd)", UNVERIFIED_RETRY: "herhaald (niet bevestigd)" })[flow.get("diag_alfen_write_reason")] || flow.get("diag_alfen_write_reason") || "",
};

return msg;

