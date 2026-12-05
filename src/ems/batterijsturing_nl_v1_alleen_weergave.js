// Node-RED function node "Batterijsturing NL v1 (alleen weergave)" (id ems346_ubs_nl)
// =====================================================================
// Batterijsturing NL v1 (EMS v3.4.6 fase 4) — ALLEEN WEERGAVE
// Vertaalt de codes in de batterijsturingskaart (Energie > Status) naar
// het Nederlands. Werkt op een KOPIE: het origineel staat ook in de
// flow-context (ems_consolidated_smart_v1) en mag niet veranderen.
// =====================================================================
const ROUTE_NL = {"MANUAL_CHARGE": "Handmatig laden actief", "MANUAL_HOLD": "Handmatig stand-by (0 W)", "MANUAL_AUTO": "Handmatig AUTO: de SMA beslist zelf", "MANUAL_NO_L1_HEADROOM": "Gepauzeerd: te weinig stroomruimte op fase L1", "MANUAL_L1_HEADROOM_STABILIZING_HOLD": "Gepauzeerd: L1-ruimte is terug, 15 s stabiel afwachten", "MANUAL_PAUSED_DATA_STALE_EXTERNAL_HOLD": "Gepauzeerd (0 W): metingen tijdelijk niet actueel", "MANUAL_PAUSED_STALE_TELEMETRY_EXTERNAL_HOLD": "Gepauzeerd (0 W): metingen tijdelijk niet actueel", "MANUAL_DATA_STALE_NO_CONFIRMED_802_AUTO": "Metingen niet actueel en geen bevestigde externe regeling: terugval naar SMA AUTO", "MANUAL_RECOVERY_STABILIZING_EXTERNAL_HOLD": "Metingen hersteld: 30 s stabiel afwachten (0 W)", "MANUAL_RECOVERY_STABILIZING_SMA_AUTO": "Metingen hersteld: 30 s stabiel afwachten (SMA AUTO)", "MANUAL_CHARGE_PROTECTIVE_HOLD_WRONG_DIRECTION": "Beveiliging: batterij ontlaadde tijdens laadopdracht, daarom stand-by", "MANUAL_CHARGE_HALTED_UNEXPECTED_DISCHARGE": "Geblokkeerd: batterij bleef ontladen tijdens laadopdracht. Controleer en kies opnieuw LADEN", "MANUAL_DISCHARGE_TEST": "Ontlaadtest actief", "MANUAL_DISCHARGE_TEST_END_AUTO": "Ontlaadtest beëindigd: SMA AUTO", "MANUAL_DISCHARGE_SOC_INVALID_AUTO": "Ontlaadtest gestopt: SoC-meting ongeldig", "MANUAL_DISCHARGE_TELEMETRY_OR_EV_FAILSAFE_AUTO": "Ontlaadtest gestopt: metingen of EV-toestand niet veilig", "MANUAL_DISCHARGE_HOLD_INVALID_SETPOINT": "Ontlaadtest: ongeldig setpoint, stand-by", "MANUAL_PREVIEW_MEASUREMENTS_STALE": "Handmatig: metingen niet actueel", "MANUAL_OWNED": "Handmatig", "MANUAL_OR_TIMER_READY": "Handmatig klaar", "MANUAL_BATTERY_OVERRIDE": "Handmatige batterijsturing", "MODBUS_FAULT_LATCHED_MANUAL_RESET_REQUIRED": "Modbus-schrijffout vergrendeld: wacht op automatisch herstel of reset", "WAIT_PREARM_ZERO_ACK": "Overschakelen naar externe regeling (1/3): 0 W voorbereiden", "WAIT_EXTERNAL_802_ACK": "Overschakelen naar externe regeling (2/3): 802 activeren", "WAIT_POST_ENABLE_ZERO_ACK": "Overschakelen naar externe regeling (3/3): 0 W bevestigen", "WAIT_HOLD_ZERO_ACK": "Wacht op bevestiging 0 W", "WAIT_AUTO_803_ACK_BEFORE_EV_HOLD": "Wacht op bevestiging SMA AUTO (803)", "WAIT_NEUTRAL_BEFORE_DISCHARGE": "Wacht tot de batterij op 0 W staat", "FAILSAFE_AUTO_REQUEST": "Veilige terugval: SMA AUTO gevraagd", "PHYSICAL_DISCHARGE_DURING_CHARGE_REQUEST": "Batterij ontlaadt tijdens laadopdracht", "SMART_WAIT_NEUTRAL_BEFORE_DIRECTION_CHANGE": "SMART: wacht op 0 W vóór richtingswissel", "SMART_WAIT_PHYSICAL_NEUTRAL": "SMART: wacht tot de batterij fysiek op 0 W staat", "SMA_AUTO": "SMA beslist zelf", "SMA_EV_PROTECTION_HOLD_REQUESTED": "EV laadt: batterij op stand-by (niet ontladen naar de auto)", "SMA_EV_HOLD_REQUIRES_EXTERNAL_802": "EV laadt: stand-by vereist eerst externe regeling", "SMA_EV_PROTECTION_UNAVAILABLE_AUTO_FALLBACK": "EV-bescherming niet beschikbaar: SMA AUTO", "SMART_AUTO_CHARGE": "SMART: laden in goedkoop kwartier", "SMART_AUTO_HOLD": "SMART: energie bewaren voor een duurder kwartier", "SMART_AUTO_RELEASE": "SMART: SMA beslist zelf", "SMART_AUTO_DISCHARGE": "SMART: ontladen in duur kwartier", "SMART_AUTO_DISCHARGE_EXPORT": "SMART: ontladen + teruglevering aan het net (hoge injectieprijs)", "SMART_AUTO_DISCHARGE_QUARTER_TAIL": "SMART: ontladen (einde kwartier)", "DISCHARGE_FRACTIONAL_QUARTER_TAIL": "SMART: ontladen (einde kwartier)", "SMART_HOLD_DISCHARGE_SAFETY": "SMART: ontladen veiligheidshalve gestopt, stand-by", "SMART_HOLD_NO_SAFE_NET_HEADROOM": "SMART: geen veilige netruimte om te ontladen, stand-by", "SMART_HOLD_SMALL_CHARGE_REQUEST": "SMART: laadvraag te klein, stand-by", "SMART_SAFETY_FALLBACK_SMA_AUTO": "SMART: metingen of veiligheid niet OK, terugval naar SMA AUTO", "SMART_RECOVERY_STABILIZING_SMA_AUTO": "SMART: metingen hersteld, 30 s stabiel afwachten", "SMART_WAIT_QUARTER_PLAN_SMA_AUTO": "SMART: wacht op gevalideerd plan voor dit kwartier", "SMART_INVALID_ACTION_SMA_AUTO": "SMART: ongeldige planopdracht, SMA AUTO", "SMART_DATA_OR_SAFETY_BLOCK": "SMART: metingen of veiligheid blokkeren", "SMART_PLAN_STALE_OR_INVALID": "SMART: plan verouderd of ongeldig", "SMART_SAFETY_GATE_BLOCKED": "SMART: veiligheidscontrole blokkeert", "SMART_UNSUPPORTED_SETPOINT": "SMART: niet-ondersteunde opdracht", "SMART_READY": "SMART klaar", "LEGACY_NOT_MIGRATED": "Geen batterijmodus gekozen"};
const CTRL_NL = {"AUTO": "AUTO", "HOLD": "STAND-BY", "CHARGE": "LADEN", "DISCHARGE": "ONTLADEN"};
const MODE_NL = {"SMART": "SMART", "SMA": "SMA", "MANUAL": "HANDMATIG", "LEGACY": "geen (oud)"};
const REC_NL = {"HARD_WRITE_FAULT_OPERATOR_RESET_REQUIRED": "schrijffout vergrendeld: wacht op automatisch herstel of reset", "USER_MODE_OR_NO_EXPLICIT_SMART_INTENT": "SMART niet gekozen", "SOFT_DATA_UNHEALTHY": "metingen niet in orde", "SOFT_FALLBACK_AUTOMATIC_RETRY_BY_EMS": "tijdelijke terugval, EMS herneemt automatisch", "WAITING_FOR_VALID_SMART_ROUTE": "wacht op geldige SMART-route", "SMART_LIVE_MONITORING": "SMART actief (bewaakt)", "SMART_LIVE_AUTOMATICALLY_RESUMED": "SMART automatisch hervat", "SMART_LIVE_STABLE_60MIN": "SMART actief, 60 min stabiel", "TRANSPORT_MONITORING_OK": "transport OK", "40149/40151 fault latch cannot be automatically reset": "de vergrendeling na een schrijffout gaat enkel weg door het automatisch herstel of een reset", "Operator SMA/MANUAL or no explicit SMART selection; no automatic return": "SMA of HANDMATIG gekozen (of SMART niet gekozen): geen automatische terugkeer", "Existing EMS operates/resumes automatically; no latch cleared": "het EMS stuurt en hervat automatisch; geen vergrendeling opgeheven", "EMS_ROUTE_STALE": "EMS-route verouderd", "BATTERY_READ_STALE": "batterijmeting verouderd", "GRID_STALE": "netmeting verouderd", "PV_STALE": "PV-meting verouderd", "PRICE_NOT_VALID": "prijzen ongeldig", "SOFT_GATE_BLOCKED": "controle blokkeert tijdelijk", "ROUTE_NOT_READY": "route nog niet klaar", "RECORDED_FIRST_CAUSE": "eerste oorzaak vastgelegd", "UNKNOWN_PRE_PATCH_OR_NO_CAUSE_RECORDED": "oorzaak niet vastgelegd", "DISCONNECTED_CONFIRMED": "geen auto aangesloten (bevestigd)", "STATE_FRESH": "status actueel", "STATE_STALE_OR_UNKNOWN": "status verouderd of onbekend", "PASS_SIMULATION_ONLY": "controles OK", "BLOCKED": "geblokkeerd", "UNKNOWN": "onbekend", "NOT_AVAILABLE": "niet beschikbaar", "DASHBOARD": "dashboard"};
const WRITER_RE = [[/^MODBUS_(\d+)_TIMEOUT$/, "register $1: geen antwoord (time-out)"], [/^MODBUS_(\d+)_PENDING_GT_20S$/, "register $1: geen bevestiging binnen 20 s"], [/^BATTERY_(\d+)_WRITER_TIMEOUT$/, "register $1: schrijfopdracht zonder antwoord"], [/^WRITE_TIMEOUT$/, "schrijfopdracht zonder antwoord"], [/^WRITE_CALLBACK_ERROR$/, "fout bij de schrijfbevestiging"], [/^WRITE_FAULT$/, "schrijffout"], [/^EMERGENCY_AUTO_803$/, "noodterugval naar SMA AUTO (803)"], [/Pending write expired; callback not received/, "schrijfopdracht verlopen: geen bevestiging ontvangen"], [/Battery (\d+) pending write timed out; stale pending cleared, fault remains latched\.?/, "batterij $1: schrijfopdracht verlopen; vergrendeling blijft"], [/^Battery (\d+):/, "Batterij $1:"], [/Timed out/, "time-out"]];
function writerNl(r) {
    if (r === null || r === undefined || r === '') return r;
    let s = String(r);
    if (REC_NL[s]) return REC_NL[s];
    for (const [re, to] of WRITER_RE) s = s.replace(re, to);
    return s;
}
const code = (x) => (x === null || x === undefined || x === '') ? x :
    (ROUTE_NL[x] || REC_NL[x] || MODE_NL[x] || CTRL_NL[x] || writerNl(x));

const out = RED.util.cloneMessage(msg);
const p = out.payload;
if (!p || typeof p !== 'object') return out;

const eff = String(p.effectiveModeText || '');
let m;
p.effectiveModeText =
    eff === 'SMA AUTO (MODBUS FAILURE FALLBACK)' ? 'SMA AUTO (terugval na Modbus-fout)' :
    eff === 'SMA AUTO (M AUTO/fallback)' ? 'SMA AUTO (handmatig AUTO of terugval)' :
    (m = eff.match(/^EXTERNAL (\w+) \(802 requested\)$/)) ? 'extern ' + (CTRL_NL[m[1]] || m[1]) + ' (802 gevraagd)' : eff;
p.liveRouteCode = p.liveRouteStatus || null;
p.liveRouteStatus = code(p.liveRouteStatus);
if (p.smartRecommendation) {
    p.smartRecommendation.control = CTRL_NL[p.smartRecommendation.control] || p.smartRecommendation.control;
    p.smartRecommendation.safetyStatus = code(p.smartRecommendation.safetyStatus);
}
p.lastFaultReason = writerNl(p.lastFaultReason);
const rm = p.recoveryMonitor;
if (rm && typeof rm === 'object') {
    rm.status = code(rm.status);
    rm.reason = code(rm.reason);
    rm.operatorIntent = code(rm.operatorIntent);
    rm.selectedMode = code(rm.selectedMode);
    for (const k of ['latestFailure', 'lastRecordedFault', 'faultOrigin']) {
        if (rm[k] && typeof rm[k] === 'object') rm[k].reason = writerNl(rm[k].reason);
    }
    if (rm.alfenHealth && typeof rm.alfenHealth === 'object') {
        rm.alfenHealth.state = code(rm.alfenHealth.state);
        if (rm.alfenHealth.lastCaughtError) rm.alfenHealth.lastCaughtError.error = writerNl(rm.alfenHealth.lastCaughtError.error);
    }
}
return out;

