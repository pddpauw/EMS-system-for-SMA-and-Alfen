// Node-RED function node "Build Verbruik_new payloads" (id 72e4de8dd1d67ae2)
// v3.3.6 READ-ONLY Dashboard payload: never combine 4-sample Home averages
// with raw Grid/PV/Battery/EV measurements. All entries use the SAME
// calculation tick from HomeConsumption Calculator. If unavailable, display
// blanks rather than synthetic 0W (which could hide an EV or battery load).
const now = Date.now();
const s = flow.get('ems_energy_display_snapshot_v336');
const ok = s && Number.isFinite(s.ts) && s.ts > 0 &&
    now >= s.ts && now-s.ts <= 12000;
const blank = {tot:null,l1:null,l2:null,l3:null,i1:null,i2:null,i3:null};
msg.payload = ok ? {
    grid:s.grid,pv:s.pv,batt:s.batt,home:s.home,ev:s.ev,
    misc:{freq:Number(flow.get('Frequency')) || null,
          cosphi:Number(flow.get('CosPhi')) || null,
          pvEff:Number(flow.get('PV_efficiency')) || null},
    energyStatus:s.status, energyDetail:s.detail,
    sampleAgeSec:Math.round((now-s.ts)/1000),
    age:s.age, skewSec:s.skewSec,
    balanceResidualW: s.home.tot === null || s.ev.tot === null ? null :
        Math.round(s.pv.tot+s.grid.tot+s.batt.tot-s.home.tot-s.ev.tot)
} : {
    grid:blank,pv:blank,batt:{...blank,soc:null},home:blank,ev:blank,
    misc:{freq:null,cosphi:null,pvEff:null},
    energyStatus:'SNAPSHOT_MISSING',
    energyDetail:'Energy calculator has not produced a recent balanced sample',
    energyDetailNl:'De verbruiksberekening heeft geen recente sluitende meting',
    sampleAgeSec:null,age:null,skewSec:null,balanceResidualW:null
};
// NL-weergave (EMS v3.4.5 fase 2)
const ST_NL = { VALID_MEASURED_SNAPSHOT: 'geldige meting', SNAPSHOT_MISSING: 'geen meting',
    TELEMETRY_UNAVAILABLE: 'metingen niet beschikbaar', BATTERY_STEP_METERS_NOT_SYNCHRONIZED: 'batterijsprong: meters niet synchroon',
    ASYNC_SAMPLE_TIMING: 'metingen niet gelijktijdig', EV_PHASE_CURRENT_UNKNOWN: 'EV-fasestroom onbekend',
    PHASE_TOTAL_MISMATCH: 'fasesom wijkt af', UNPHYSICAL_TRANSIENT_CHECK: 'onwaarschijnlijke sprong, wordt gecontroleerd' };
msg.payload.energyStatusNl = ST_NL[msg.payload.energyStatus] || msg.payload.energyStatus;
if (!msg.payload.energyDetailNl) msg.payload.energyDetailNl = String(msg.payload.energyDetail || '')
    .replace(/^EV /, 'EV: ').replace('ALFEN_REAL_POWER', 'laadpuntvermogen').replace('MEASURED_CURRENTS_ESTIMATE', 'schatting uit stromen')
    .replace('CURRENT_CROSSCHECK_HIGHER', 'controle via stromen (hoger)').replace('VERIFIED_UNPLUGGED', 'niet aangesloten')
    .replace('VERIFIED_IDLE', 'aangesloten, laadt niet').replace('UNAVAILABLE', 'onbekend')
    .replace('sample skew', 'tijdsverschil').replace('phase meter difference', 'verschil fasemeters');
return msg;

