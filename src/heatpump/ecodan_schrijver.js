// Node-RED function node "Ecodan schrijver" (id wp_wr_fn)
// =====================================================================
// Ecodan writer (Warmtepomp tab) — v3.7.0
// Reliable SEND: turns the planner's desired state into SEND= commands,
// one at a time, and waits for the ESP's REPLY that the FTC confirmed it.
// Inputs:
//   topic 'desired': msg.payload = {holiday, serverControl, heatingMode,
//                    blockDHW, blockHeat, dhwSetpoint, z1Room, z1Flow, dhwForce}
//                    (null = leave alone)
//   topic 'reply':   msg.k / msg.v from the receive node
//   topic 'tick':    every 5 s (timeouts, keep-alive)
// Output: UDP text to the ESP (<ECODAN_ESP_IP>:1235)
// State: memory only — it is rebuilt from desired vs. actual after a restart.
// =====================================================================
const NOW = Date.now();
const CONFIRM_MS = 20000;          // wait this long for a REPLY
const MAX_TRIES = 3;
const FAIL_PAUSE_MS = 5 * 60000;   // after 3 failed tries
const INVALID_PAUSE_MS = 30 * 60000;
const PING_MS = 60000;             // keep the ESP watchdog happy
const BLOCK_REFRESH_MS = 15 * 60000;
const BLOCK_TTL_MIN = 45;
const LINK_STALE_MS = 3 * 60000;
const MIN_GAP = { z1Room: 120000, z1Flow: 120000, dhwSetpoint: 120000, holiday: 60000, serverControl: 60000, heatingMode: 300000 };
const ORDER = ['holiday', 'serverControl', 'heatingMode', 'blockDHW', 'blockHeat', 'dhwSetpoint', 'z1Room', 'z1Flow', 'dhwMode', 'dhwForce'];   // v4.2: dhwMode before dhwForce
const BLOCKS = { blockDHW: 1, blockHeat: 1 };

const s = context.get('w') || { pending: null, fail: {}, lastSent: {}, lastPing: 0, lastRefresh: {}, started: false, log: [] };
s.lastRefresh = s.lastRefresh || {};
const eco = global.get('ecodan') || { v: {}, lastRx: 0 };
const act = eco.v || {};
const out = [];
const send = txt => { out.push({ payload: txt }); };
const note = t => { s.log.unshift(new Date(NOW).toTimeString().slice(0, 5) + ' ' + t); if (s.log.length > 12) s.log.length = 12; };
const fmtVal = (k, v) => (typeof v === 'number') ? String(Math.round(v * 10) / 10) : String(v);

if (msg.topic === 'desired') s.desired = msg.payload || {};

if (msg.topic === 'reply' && s.pending) {
    const k = msg.k, v = String(msg.v);
    if (k === s.pending.k && v === s.pending.v) {
        s.pending = null;
    } else if (k === 'error' && v.indexOf(' ' + s.pending.k) >= 0) {
        const kind = v.split(' ')[0];
        const pause = kind === 'invalid' ? INVALID_PAUSE_MS : FAIL_PAUSE_MS;
        s.fail[s.pending.k] = { v: s.pending.v, until: NOW + pause, why: v };
        note('ESP weigert ' + s.pending.k + '=' + s.pending.v + ' (' + v + ')' + (kind === 'invalid' ? ' — firmware 2b geflasht?' : ''));
        s.pending = null;
    }
}

const linkOk = eco.lastRx && (NOW - eco.lastRx) < LINK_STALE_MS && act.link === 'ok';

// first run: ask the ESP for everything
if (!s.started) { s.started = true; send('REQUEST=all'); }

// keep-alive for the ESP watchdog (any message counts)
if (NOW - s.lastPing >= PING_MS) { s.lastPing = NOW; send('REQUEST=ping'); }

// pending command: confirmed above, otherwise time out / retry
if (s.pending && NOW - s.pending.ts > CONFIRM_MS) {
    if (s.pending.tries >= MAX_TRIES) {
        s.fail[s.pending.k] = { v: s.pending.v, until: NOW + FAIL_PAUSE_MS, why: 'geen bevestiging' };
        note('geen bevestiging voor ' + s.pending.k + '=' + s.pending.v + ' na ' + MAX_TRIES + ' pogingen');
        s.pending = null;
    } else {
        s.pending.tries++; s.pending.ts = NOW;
        send(s.pending.txt);
    }
}

const d = s.desired || {};
if (!s.pending && linkOk) {
    for (const k of ORDER) {
        if (d[k] === null || d[k] === undefined) continue;
        const want = fmtVal(k, d[k]);
        const have = act[k];
        const f = s.fail[k];
        if (f && f.v === want && NOW < f.until) continue;
        // blocks only exist under server control
        if (BLOCKS[k] && act.serverControl !== 'on') continue;
        // unknown state and nothing to undo: do not send
        if (BLOCKS[k] && want === 'off' && have === undefined) continue;
        // force hot water only once DHW is not blocked any more
        if (k === 'dhwForce' && want === 'on' && act.serverControl === 'on' && act.blockDHW !== 'off') continue;
        if (have === want) {
            // keep an active block alive: the ESP lets every block expire
            if (BLOCKS[k] && want === 'on' && NOW - (s.lastRefresh[k] || 0) >= BLOCK_REFRESH_MS) {
                s.lastRefresh[k] = NOW;
                const txt = 'SEND=' + k + ':on,' + BLOCK_TTL_MIN;
                s.pending = { k: k, v: want, txt: txt, ts: NOW, tries: 1 };
                send(txt);
                break;
            }
            continue;
        }
        if (MIN_GAP[k] && s.lastSent[k] && NOW - s.lastSent[k] < MIN_GAP[k]) continue;
        const txt = 'SEND=' + k + ':' + want + (BLOCKS[k] && want === 'on' ? ',' + BLOCK_TTL_MIN : '');
        s.pending = { k: k, v: want, txt: txt, ts: NOW, tries: 1 };
        s.lastSent[k] = NOW;
        if (BLOCKS[k] && want === 'on') s.lastRefresh[k] = NOW;
        note('stuur ' + k + '=' + want + (have !== undefined ? ' (was ' + have + ')' : ''));
        send(txt);
        break;   // one command at a time
    }
}

// clean old failures
for (const k of Object.keys(s.fail)) if (NOW >= s.fail[k].until) delete s.fail[k];

context.set('w', s);
global.set('ecodan_writer', {
    ts: NOW, linkOk: !!linkOk,
    pending: s.pending ? s.pending.k + '=' + s.pending.v : null,
    fail: Object.keys(s.fail).map(k => k + '=' + s.fail[k].v + ' (' + s.fail[k].why + ')'),
    log: s.log
});
node.status(!linkOk ? { fill: 'red', shape: 'ring', text: 'geen verbinding met ESP' }
    : s.pending ? { fill: 'yellow', shape: 'dot', text: 'wacht: ' + s.pending.k + '=' + s.pending.v }
    : Object.keys(s.fail).length ? { fill: 'red', shape: 'dot', text: 'mislukt: ' + Object.keys(s.fail).join(', ') }
    : { fill: 'green', shape: 'dot', text: 'in orde' });
return [out];

