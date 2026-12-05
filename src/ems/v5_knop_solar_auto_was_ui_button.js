// Node-RED function node "v5 knop: SOLAR AUTO (was ui_button)" (id 679828990808df5a)
// v5.0.0 replaces old dashboard widget (ui_button) '{{msg.label}}'.
// Emulates node-red-dashboard 3.x passthru forwarding exactly; no UI anymore.
const C = {"payload": "SOLAR_MODE:AUTO", "payloadType": "str", "topic": "", "topicType": "str"};
function getProp(m, path) {               // RED.util.getMessageProperty (simple dotted paths; throws like it)
    const parts = String(path).replace(/^msg\./, '').split('.');
    let r = null;
    parts.reduce((o, k) => { r = (typeof o[k] !== 'undefined') ? o[k] : undefined; return r; }, m);
    return r;
}
function evalProp(value, type, m) {      // RED.util.evaluateNodeProperty for the types used here
    if (type === 'str') return '' + value;
    if (type === 'num') return Number(value);
    if (type === 'bool') return /^true$/i.test(value);
    if (type === 'json') return JSON.parse(value);
    if (type === 'date') return Date.now();
    if (type === 'msg') return getProp(m, value);
    if (type === 'flow') return flow.get(value);
    if (type === 'global') return global.get(value);
    return value;
}
function same(a, b) {                     // RED.util.compareObjects
    if (a === b) return true;
    if (a === null || b === null || a === undefined || b === undefined) return false;
    if (typeof a !== 'object' || typeof b !== 'object') return false;
    try { return JSON.stringify(a) === JSON.stringify(b); } catch (e) { return false; }
}
if (msg.hasOwnProperty('res')) delete msg.res;
if (msg.hasOwnProperty('req')) delete msg.req;
if (msg.ui_control && typeof msg.ui_control === 'object' && !Array.isArray(msg.ui_control) &&
    !Buffer.isBuffer(msg.ui_control) && !msg.hasOwnProperty('payload')) return null;
const oldValue = context.get('v5_value');
const topi = (function () { try { return evalProp(C.topic, C.topicType || 'str', msg); } catch (e) { return undefined; } })();
let full = msg.payload;                               // noConvert
if (full === undefined) full = oldValue;              // conversion undefined -> keep old
context.set('v5_value', full);              // emitOnlyNewValues false: always stored
if (full === undefined) return null;
msg.payload = (C.payloadType === 'date') ? Date.now() : evalProp(C.payload, C.payloadType, msg);
let t;
try { t = evalProp(C.topic, C.topicType || 'str', msg); } catch (e) { }
if (typeof t === 'undefined') t = topi;
if (t !== undefined) msg.topic = t;
if ((C.topicType || 'str') === 'str' && t == '') delete msg.topic;
node.status({ fill: 'grey', shape: 'dot', text: 'doorgestuurd ' + new Date().toLocaleTimeString('nl-BE') });
return msg;

