// Node-RED function node "EMS data-export v1 (read only)" (id emsexp_fn_v1)
// =====================================================================
// EMS data-export v1.1 (READ ONLY) — GET http://<pi>:1880/ems-export
// Bundles the learning, forecast, price and history data the SMART logic
// uses, as one JSON download. Writes nothing; sends nothing to Modbus.
// Remove this node afterwards if you do not want it on your network.
// =====================================================================
const keys = [
    'ems_settings', 'Battery_Soc',
    'ems_learning_profile', 'smart_forecast_calibration_current_v1', 'smart_demand_forecast_snapshots_v1',
    'ems_home_forecast_kwh_quarters_today', 'ems_home_forecast_source_quarters_today',
    'ems_history_24h', 'ems_financial_history',
    'smart_price_history_v32', 'day_price_slots', 'day_price_slots_date', 'day_ahead_price_slots', 'day_ahead_price_slots_date',
    'smart_pv_today_w', 'smart_pv_tomorrow_w', 'smart_pv_today_date', 'smart_pv_tomorrow_date',
    'forecast_pv_quarter_array', 'forecast_pv_today_kwh',
    'ems_temperature_forecast_v1',
    'smart_unified_v3_plan', 'smart_unified_v3_schedule', 'smart_optimiser_timing_v1',
    'ems_smart_flap_history_v1', 'ems_modbus_status_log_v1', 'ems_writer_fault_history_v1',
    // v1.1: export shadow log, Alfen watchdog log, writer retry counters
    'smart_export_shadow_log_v1', 'ems_alfen_watchdog_v1', 'ems_writer_40151', 'ems_writer_40149'
];
const out = { exportedAt: new Date().toISOString(), version: 1, data: {} };
for (const k of keys) {
    const v = flow.get(k);
    if (v !== undefined) out.data[k] = v;
}
const day = new Date().toISOString().slice(0, 10);
msg.payload = JSON.stringify(out);
msg.headers = {
    'Content-Type': 'application/json',
    'Content-Disposition': 'attachment; filename="ems_export_' + day + '.json"'
};
node.status({ fill: 'green', shape: 'dot', text: 'export ' + new Date().toLocaleTimeString('nl-BE') + ' · ' + Math.round(msg.payload.length / 1024) + ' kB' });
return msg;

