// Node-RED function node "Prepare Alfen verification 1206" (id fbc256e52544453f)
// Alfen 1206 verification gate: avoid adding verifier requests while the
// Modbus client is recovering or when an unplugged EV has no pending stop.
// This existing node has ONE output to its existing Flex Getter; no new nodes.
const now = Date.now();
const stateTs = Number(flow.get('smart_ev_state_last_good_ts'));
const stateFresh = Number.isFinite(stateTs) && stateTs > 0 &&
    now >= stateTs && now - stateTs <= 20000;
if (!stateFresh) return null; // no verification reads in an outage

// If the charger has just reported a genuine, fresh state A (unplugged),
// there is no active EV current to verify. Do not keep polling 1206 simply
// because a historical zero-stop acknowledgement is pending. Keep that
// history intact for the next connection; state polling (1201) still runs.
if (flow.get('EV_Connected') === false &&
    flow.get('smart_ev_state_connected') === false &&
    flow.get('smart_ev_state_code') === 'A') return null;

const last = flow.get('last_alfen_current_write') || {};
const lastA = Number(last.currentA);
const connected = flow.get('EV_Connected') === true;
const stopNeedsConfirmation = flow.get('alfen_zero_stop_pending_v2') === true;
const positiveWasRequested = Number.isFinite(lastA) && lastA > 0.1;
// If unplugged and there is no pending stop or positive prior command,
// no 1206 verification request is needed.
if (!connected && !stopNeedsConfirmation && !positiveWasRequested) return null;

const prevTs = Number(context.get('alfenLastVerificationRequestV3')) || 0;
if (prevTs > 0 && now >= prevTs && now - prevTs < 25000) return null;
context.set('alfenLastVerificationRequestV3', now);
msg.payload = { fc: 3, unitid: 1, address: 1206, quantity: 2 };
return msg;

