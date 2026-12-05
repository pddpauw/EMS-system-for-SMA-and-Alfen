// Node-RED function node "Store battery Modbus error" (id 917214ed1dc20a6c)
/*
 * Battery Modbus Error Logger v2
 *
 * Receives events from the EXISTING Catch battery Modbus errors node.
 * Diagnostic-only: no Modbus writes, no resets and no fault-latch changes.
 * Retains the previous flow context keys for backwards compatibility.
 */
const now = Date.now();
const error = msg.error || {};
const sourceRaw = error.source || {};

const sourceId = typeof sourceRaw === 'object'
    ? String(sourceRaw.id || '')
    : '';
const sourceName = typeof sourceRaw === 'object'
    ? String(sourceRaw.name || '')
    : String(sourceRaw || '');

let errorText;
if (typeof error === 'string') {
    errorText = error;
} else if (error && error.message) {
    errorText = String(error.message);
} else if (msg.error) {
    errorText = String(msg.error);
} else {
    errorText = 'unknown';
}
errorText = errorText.slice(0, 400);

// Map ONLY the known nodes in the supplied 2026-10-29 export.
// Unknown sources remain UNKNOWN, never silently counted as write errors.
const sourceMap = {
    '27a7c24d367870f4': 'READ_POWER',
    '187d25434defe415': 'READ_SOC',
    '15351b7388c311df': 'WRITE_40151',
    '36dc39bbe0bae811': 'WRITE_40149'
};

let channel = sourceMap[sourceId] || 'UNKNOWN';
if (channel === 'UNKNOWN') {
    const name = sourceName.toLowerCase();
    if (name.includes('read battery active power')) channel = 'READ_POWER';
    else if (name.includes('read battery soc')) channel = 'READ_SOC';
    else if (name.includes('write sb - system control')) channel = 'WRITE_40151';
    else if (name.includes('write sb - set charging power')) channel = 'WRITE_40149';
}

const textLower = errorText.toLowerCase();
let kind = 'OTHER';
if (/timed out|timeout/.test(textLower)) kind = 'TIMEOUT';
else if (/queue cleared|reconnect|connection reset/.test(textLower)) kind = 'RECONNECT';
else if (/socket|econn|not connected|connection closed|broken pipe/.test(textLower)) kind = 'SOCKET';
else if (/exception|illegal (function|address|value)/.test(textLower)) kind = 'MODBUS_EXCEPTION';

const tag = msg._ems_batt_write || null;
const event = {
    ts: now,
    iso: new Date(now).toISOString(),
    channel,
    kind,
    message: errorText,
    sourceId: sourceId || null,
    sourceName: sourceName || null,
    taggedRegister: tag && Number.isFinite(Number(tag.register)) ? Number(tag.register) : null,
    taggedRequestId: tag && tag.id ? String(tag.id) : null
};

// Existing context keys: do not break other flows or older diagnostics.
flow.set('battery_modbus_last_error', errorText);
flow.set('battery_modbus_last_error_ts', now);
flow.set('battery_modbus_last_error_source', sourceName || sourceId || null);

// Keep a BOUNDED history. Never accumulate unbounded arrays in Node-RED context.
let events = flow.get('battery_modbus_error_events_v2');
if (!Array.isArray(events)) events = [];
events.push(event);
const cutoff = now - 24 * 60 * 60 * 1000;
events = events.filter(e => e && Number(e.ts) >= cutoff).slice(-120);
flow.set('battery_modbus_error_events_v2', events);
flow.set('battery_modbus_last_error_event_v2', event);

msg.topic = 'battery_modbus_error';
msg.payload = event;
return msg;

