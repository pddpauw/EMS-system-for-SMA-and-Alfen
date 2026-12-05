// Node-RED function node "Record Alfen Modbus failures — READ ONLY" (id e6c4dff3581a4cba)
/*
 * Alfen Modbus fault recorder v1. READ-ONLY: no writes, no EV state changes.
 * Only Catch-node errors are counted. Some library WARN messages bypass Catch.
 * Max 120 events, max 24h; logs only on first/error-type change or after 5min.
 */
const now = Date.now();
const raw = msg.error || {};
const src = raw.source || {};
const sourceId = typeof src === 'object' ? String(src.id || '') : '';
const sourceName = typeof src === 'object' ? String(src.name || '') : String(src || '');
const sourceMap = {
    '35040c807d5ef5c9':'READ_STATE_1201',
    'a9b6ee9fd2c58af5':'READ_CURRENTS',
    '16437d0d26293f53':'READ_POWER',
    'ee67a5b08a54405c':'VERIFY_1206',
    'd4d961319761856b':'WRITE_1210'
};
const channel = sourceMap[sourceId] || 'ALFEN_UNKNOWN';
const errorText = String(typeof raw === 'string' ? raw : (raw.message || 'unknown'))
    .slice(0, 240);
const event = { ts:now, iso:new Date(now).toISOString(), channel,
    source:sourceName.slice(0, 100), error:errorText };
let events = flow.get('alfen_modbus_error_events_v1');
if (!Array.isArray(events)) events = [];
events.push(event);
events = events.filter(e => e && Number(e.ts) > now - 24*3600000).slice(-120);
flow.set('alfen_modbus_error_events_v1', events);
flow.set('alfen_modbus_last_error_v1', event);
const prev = context.get('lastWarningV1') || {};
if (prev.channel !== channel || prev.error !== errorText ||
    now - Number(prev.ts || 0) > 300000) {
    node.warn('Alfen Modbus error [' + channel + ']: ' + errorText);
    context.set('lastWarningV1', {ts:now,channel,error:errorText});
}
return null;

