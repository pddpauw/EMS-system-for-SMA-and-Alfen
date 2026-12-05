// Node-RED function node "Battery SoC Modbus decoding" (id 3450869d87248c0e)
let now = Date.now();

let lastSoc = Number(flow.get('Battery_Soc'));
let hasLastSoc = isFinite(lastSoc) && lastSoc >= 0 && lastSoc <= 100;

let lastSeen = Number(flow.get('battery_soc_last_seen')) || 0;
let socReadWasStale = !lastSeen || (now - lastSeen > 10 * 60 * 1000); // 10 min

let raw = msg.payload?.SoC ?? msg.payload?.data?.[0] ?? msg.payload?.[0] ?? msg.payload;
raw = Number(raw);

function warnLimited(text) {
    let lastWarn = flow.get('battery_soc_invalid_warn_ts') || 0;
    if (now - lastWarn > 300000) {
        node.warn(text);
        flow.set('battery_soc_invalid_warn_ts', now);
    }
}

function returnLastGood(reason) {
    warnLimited(
        reason +
        ', using previous SoC: ' +
        (hasLastSoc ? lastSoc : 'none')
    );

    flow.set(
        'diag_battery_soc_read_status',
        'err'
    );

    let fallbackMsg = null;

    if (hasLastSoc) {
        fallbackMsg = {
            ...msg,
            payload: lastSoc,
            soc_fallback: true
        };
    }

    /*
     * Request one retry, but never create a repeating retry loop.
     */
    let lastRetry =
        Number(
            flow.get('battery_soc_retry_request_ts')
        ) || 0;

    let retryMsg = null;

    if (now - lastRetry > 60000) {
        flow.set(
            'battery_soc_retry_request_ts',
            now
        );

        retryMsg = {
            payload: true,
            topic: 'battery_soc_retry'
        };
    }

    return [fallbackMsg, retryMsg];
}

if (!isFinite(raw) || raw > 1000 || raw < 0) {
    return returnLastGood('Invalid battery SoC raw value from Modbus: ' + JSON.stringify({ SoC: raw }));
}

let soc = raw > 100 ? raw / 10 : raw;

if (!isFinite(soc) || soc < 0 || soc > 100.5) {
    return returnLastGood('Invalid battery SoC calculated value from Modbus: ' + JSON.stringify({ raw, soc }));
}

soc = Math.min(100, Math.round(soc));

// Anti-spike protection:
// Reject sudden jumps ONLY when the previous SoC read was fresh.
// If SoC read was stale, accept the new value because the old one may be outdated.
if (!socReadWasStale && hasLastSoc && Math.abs(soc - lastSoc) > 5) {
    return returnLastGood('Rejected suspicious battery SoC jump: ' + JSON.stringify({ lastSoc, soc, raw }));
}

flow.set('Battery_Soc', soc);
flow.set('ems_battery_soc', soc);
flow.set('Battery_Soc_last_good', soc);
flow.set('battery_soc_last_seen', now);

flow.set("diag_battery_soc_read_ts", now);
flow.set("diag_battery_soc_read_status", "ok");

msg.payload = soc;
msg.soc_fallback = false;
msg.soc_read_was_stale = socReadWasStale;

return [msg, null];
