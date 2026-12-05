// Node-RED function node "DIAG SMART-overgangen v1" (id smtr_fn_v1)
// =====================================================================
// DIAG SMART-overgangen v1 (READ ONLY)
// Compact list of SMART route changes from the existing flap recorder
// (flow 'ems_smart_flap_history_v1', last 2 h). For each change: time,
// route status, control, and WHY (blockers + which data was not fresh).
// Copy the Debug message (Copy value) and paste it in the chat.
// =====================================================================
const hist = flow.get('ems_smart_flap_history_v1');
if (!Array.isArray(hist) || !hist.length) {
    node.status({ fill: 'grey', shape: 'ring', text: 'geen geschiedenis' });
    return { payload: 'Geen SMART-geschiedenis gevonden (ems_smart_flap_history_v1 leeg).' };
}
const rows = [];
let prevStatus = null;
for (const x of hist) {
    if (!x) continue;
    const fr = x.shadowFreshness || {};
    const notFresh = Object.keys(fr).filter(k => fr[k] === false);
    const why = [].concat(x.safetyBlockers || [], x.routeShadowBlockers || [], x.routeBlockers || []);
    rows.push({
        t: new Date(Number(x.atMs)).toLocaleTimeString('nl-BE'),
        status: x.routeStatus,
        statusChanged: x.routeStatus !== prevStatus,
        mode: x.operatorMode,
        ctrl: x.routeControl, W: x.routeTargetW,
        live: x.smartLiveArmed,
        fault: x.hardFault,
        why: Array.from(new Set(why)).slice(0, 8),
        notFresh,
        planAgeSec: x.optimizerPlanAgeSec,
        planFresh: x.shadowPlanFresh, planScheduleAgree: x.shadowPlanAndScheduleAgree,
        priceValid: x.shadowPriceValid, evVerified: x.shadowEvVerified,
        recovery: x.recoveryMonitorStatus
    });
    prevStatus = x.routeStatus;
}
const last = rows.slice(-40);
node.status({ fill: 'green', shape: 'dot', text: last.length + ' overgangen' });
return { topic: 'SMART-overgangen (laatste ' + last.length + ')', payload: last };

