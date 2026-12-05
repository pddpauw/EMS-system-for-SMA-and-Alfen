<!-- Node-RED ui-template node "Unified EMS battery status" (id d2w_cc4a24d1bbff000e) -->
<template>
<div class="t-cc4a24d1bbff000e">
<div style="font:12px Arial;line-height:1.65;background:#f8fafc;padding:9px;border-left:4px solid #008ec8;overflow-wrap:anywhere">
    <div style="font-weight:bold;margin-bottom:3px">BATTERIJSTURING</div>
    <div><b>Gekozen modus:</b> {{  {'MANUAL':'HANDMATIG','LEGACY':'geen (oud)'}[msg?.payload?.activeBatteryOperatingMode] || msg?.payload?.activeBatteryOperatingMode  }}</div>
    <div v-if="msg?.payload?.activeBatteryOperatingMode==='MANUAL'"><b>Handmatige keuze:</b>
        {{  {'HOLD':'STAND-BY','CHARGE':'LADEN','DISCHARGE':'ONTLAADTEST'}[msg?.payload?.selectedManualAction] || msg?.payload?.selectedManualAction  }}</div>
    <div v-if="msg?.payload?.faultLatched" style="background:#fee2e2;color:#9a1515;padding:5px 7px;margin:5px 0;font-weight:bold">
        MODBUS-FOUT — veilige terugval gevraagd: SMA AUTO (803).<br>
    HANDMATIG en SMART zijn geblokkeerd tot het automatisch herstel (na een korte onderbreking) of een handmatige reset.
    </div>
    <div><b>Effectieve EMS-opdracht:</b> {{ msg?.payload?.effectiveModeText }}</div>
    <div><b>Gevraagd vermogen:</b> {{ ngNum(msg?.payload?.actual?.batteryPowerW, 0) }} W
        <span style="color:#596579">(werkelijk gemeten: {{ ngNum(msg?.payload?.actual?.measuredBatteryW, 0) }} W)</span>
    </div>
    <div v-if="msg?.payload?.liveRouteStatus" style="color:#596579"><b>Batterijroute:</b> {{ msg?.payload?.liveRouteStatus }} <span v-if="msg?.payload?.liveRouteCode" style="color:#94a3b8;font-size:10px">({{ msg?.payload?.liveRouteCode }})</span>
    </div>
    <div v-if="msg?.payload?.smartRecommendation" style="margin-top:4px">
        <b>SMART economisch advies:</b>
        {{ msg?.payload?.smartRecommendation?.control }} / {{ ngNum(msg?.payload?.smartRecommendation?.powerW, 0) }} W
        <span style="color:#596579">({{ msg?.payload?.smartRecommendation?.safetyStatus }})</span>
    </div>
    <div v-if="!msg?.payload?.smartRecommendation" style="color:#596579">SMART advies: niet beschikbaar / niet
        gevalideerd.</div>
    <div><b>EV:</b> {{ ngNum(msg?.payload?.actual?.evCurrentA, 1) }} A · <b>PV limiet:</b> {{ ngNum(msg?.payload?.actual?.pvLimitKw, 1) }} kW</div>
    <div><b>40151 transportbevestiging:</b>
        {{ msg?.payload?.writerVerification?.confirmedValue === null ? '--' :
        msg?.payload?.writerVerification?.confirmedValue }}
        · wacht op antwoord: {{ msg?.payload?.writerVerification?.pending ? 'ja' : 'nee' }}
        <span style="color:#596579">(geen fysieke registerreadback)</span>
    </div>
    <div v-if="msg?.payload?.faultLatched && msg?.payload?.lastFaultReason" style="color:#a40000">
        <b>Laatste schrijffout:</b> {{ msg?.payload?.lastFaultReason }}
    </div>
    <div v-if="msg?.payload?.recoveryMonitor" style="border-top:1px solid #d1dae4;margin-top:7px;padding-top:5px">
        <b>SMART herstelmonitor:</b>
        <span :style="{'color':msg?.payload?.recoveryMonitor?.hardFaultLatched ? '#a40000' : '#28624a'}">
        {{ msg?.payload?.recoveryMonitor?.status }}</span><br>
        <span style="color:#596579">{{ msg?.payload?.recoveryMonitor?.reason }}</span><br>
        <b>Keuze gebruiker:</b> {{ msg?.payload?.recoveryMonitor?.operatorIntent || '--' }}
        · <b>Actieve selectie:</b> {{ msg?.payload?.recoveryMonitor?.selectedMode || '--' }}<br>
        <b>Gezonde meet-/prijsdata:</b> {{ msg?.payload?.recoveryMonitor?.dataHealthy ? 'ja' : 'nee' }}
        · <b>Stabiel:</b> {{ ngNum(msg?.payload?.recoveryMonitor?.healthySec, 0) }} / 3600 s<br>
        <b>40151 laatste bevestiging:</b> {{ msg?.payload?.recoveryMonitor?.write40151?.confirmedValue }}
        ({{ msg?.payload?.recoveryMonitor?.write40151?.responseMs === null ? '--' :
        msg?.payload?.recoveryMonitor?.write40151?.responseMs }} ms)
        · <b>40149:</b> {{ msg?.payload?.recoveryMonitor?.write40149?.confirmedValue }} W
        ({{ msg?.payload?.recoveryMonitor?.write40149?.responseMs === null ? '--' :
        msg?.payload?.recoveryMonitor?.write40149?.responseMs }} ms)
        <div v-if="msg?.payload?.recoveryMonitor?.latestFailure" style="color:#a35c10">
            Laatste transportfout (historisch mogelijk):
            {{ msg?.payload?.recoveryMonitor?.latestFailure?.register }}
            {{ msg?.payload?.recoveryMonitor?.latestFailure?.reason }}
            · {{ ngDate(msg?.payload?.recoveryMonitor?.latestFailure?.ts, 'dd/MM HH:mm:ss') }}
        </div>
        <div v-if="msg?.payload?.recoveryMonitor?.hardFaultLatched" style="color:#a40000;font-weight:bold">
            Automatisch herstel na een korte transportonderbreking (max. 2× per dag); anders handmatige reset na controle van SMA AUTO.
        </div>
        <div style="color:#596579;font-size:11px">
            Na een tijdelijke terugval hervat SMART automatisch zodra alle SMART-controles slagen.
            Eén uur gezond is uitsluitend een stabiliteitsindicatie, geen vrijgave van de hardware.
        </div>
    </div>
    <div v-if="msg?.payload?.recoveryMonitor" style="border-top:1px solid #d1dae4;padding-top:6px;margin-top:7px">
        <b>Oorspronkelijke batterij-schrijffout:</b>
        <div v-if="msg?.payload?.faultLatched && msg?.payload?.recoveryMonitor?.faultOrigin">
          <span style="color:#a40000"><b>ACTIEF — vergrendeld</b></span>
          · {{ msg?.payload?.recoveryMonitor?.faultOrigin?.register }}
          · {{ msg?.payload?.recoveryMonitor?.faultOrigin?.reason }}<br>
          Bron: {{ msg?.payload?.recoveryMonitor?.faultOrigin?.source }}
          · {{ ngDate(msg?.payload?.recoveryMonitor?.faultOrigin?.ts, 'dd/MM HH:mm:ss') }}<br>
          Verzoek: {{ msg?.payload?.recoveryMonitor?.faultOrigin?.requestId || '--' }}
          · kenmerk {{ msg?.payload?.recoveryMonitor?.faultOrigin?.transitionToken || '--' }}
          · {{ ngNum(msg?.payload?.recoveryMonitor?.faultOrigin?.pendingAgeMs, 0) }} ms
        </div>
        <div v-if="msg?.payload?.faultLatched && !msg?.payload?.recoveryMonitor?.faultOrigin" style="color:#a40000">Vergrendeling actief; oorspronkelijke fout niet vastgelegd
            (mogelijk ontstaan vóór installatie). Niet afleiden uit een oudere time-out.</div>
        <div v-if="!msg?.payload?.faultLatched && msg?.payload?.recoveryMonitor?.lastRecordedFault" style="color:#64748b">
            Geen actieve schrijffout. Laatste historische fout:
            {{ msg?.payload?.recoveryMonitor?.lastRecordedFault?.register }}
            {{ msg?.payload?.recoveryMonitor?.lastRecordedFault?.reason }}
            · {{ ngDate(msg?.payload?.recoveryMonitor?.lastRecordedFault?.ts, 'dd/MM HH:mm:ss') }}
        </div>
        <div v-if="!msg?.payload?.faultLatched && !msg?.payload?.recoveryMonitor?.lastRecordedFault" style="color:#28624a">Geen actieve schrijffout; nog geen vastgelegde oorzaak.</div>
        <div style="color:#64748b;font-size:11px">De nieuwste 803-bevestiging is enkel een transportbevestiging,
            niet dat de historische fout automatisch veilig hersteld is.</div>
    </div>
    <div v-if="msg?.payload?.recoveryMonitor && msg?.payload?.recoveryMonitor?.alfenHealth" style="border-top:1px solid #d1dae4;padding-top:5px;margin-top:7px">
        <b>Alfen Modbus:</b>
        {{ msg?.payload?.recoveryMonitor?.alfenHealth?.state }}
        <span v-if="msg?.payload?.recoveryMonitor?.alfenHealth?.physicalStateAgeSec !== null">
          · status {{ msg?.payload?.recoveryMonitor?.alfenHealth?.physicalStateAgeSec }} s oud</span><br>
        <b>Opgevangen fouten (10 min):</b>
        {{ msg?.payload?.recoveryMonitor?.alfenHealth?.caughtErrorsLast10min }}
        · <b>Stop nog te bevestigen:</b>
        {{ msg?.payload?.recoveryMonitor?.alfenHealth?.stopConfirmationPending ? 'ja' : 'nee' }}
        <div v-if="msg?.payload?.recoveryMonitor?.alfenHealth?.lastCaughtError" style="color:#895b15;font-size:11px">
            Laatst gevangen: {{ msg?.payload?.recoveryMonitor?.alfenHealth?.lastCaughtError?.channel }}
            · {{ msg?.payload?.recoveryMonitor?.alfenHealth?.lastCaughtError?.error }}
            · {{ ngDate(msg?.payload?.recoveryMonitor?.alfenHealth?.lastCaughtError?.ts, 'dd/MM HH:mm:ss') }}
        </div>
        <div style="color:#64748b;font-size:11px">
            Alleen ontvangen Modbus-fouten; bibliotheekwaarschuwingen worden niet altijd gevangen.
            </div>
    </div>
    <div v-if="msg?.payload?.lastRecovery && msg?.payload?.lastRecovery?.ts" style="color:#596579">
        <b>Laatste resetpoging:</b> {{ msg?.payload?.lastRecovery?.accepted ? 'OK' : 'GEWEIGERD' }}
        <span v-if="msg?.payload?.lastRecovery?.failures && msg?.payload?.lastRecovery?.failures?.length">
      — {{ msg?.payload?.lastRecovery?.failures?.join(', ') }}</span>
    </div>
    <div v-if="msg?.payload?.smartAutomaticLive" style="color:#177245;font-weight:bold">
        SMART vrijgegeven: laden / stand-by / ontladen volgens plan; een Modbus-bevestiging is geen fysieke teruglezing.
    </div>
    <div v-if="msg?.payload?.activeBatteryOperatingMode==='SMART' && !msg?.payload?.smartAutomaticLive" style="color:#8a5512">SMART tijdelijk niet vrijgegeven: veilige SMA AUTO (803) gevraagd.</div>
    <div v-if="msg?.payload?.activeBatteryOperatingMode==='LEGACY'" style="color:#a40000">Oude EMS-logica actief tot
        je SMA of HANDMATIG kiest.</div>
</div>
</div>
</template>

<script>

export default {
    // D2 ui-template accepts only: data, computed, methods, watch, mounted, unmounted.
    // Each is regenerated from its own source, so all helpers live inside data().
    data() {
        // ---- AngularJS compatibility shim (D1 -> D2 port) ----
        const angular = { copy: x => (x === undefined ? undefined : JSON.parse(JSON.stringify(x))),
            isDefined: x => x !== undefined, isNumber: x => typeof x === 'number', isArray: Array.isArray };
        const s = { __w: [], __d: [], __ready: false, __pending: null, __bound: false };
        let scope = s;
        s.__setScope = function (p) { scope = p; };
        // external scripts (Chart.js 2.9.4 for the old canvas charts), loaded once per page
        s.__loadScripts = function (urls) {
            return Promise.all(urls.map(u => {
                window.__d2scripts = window.__d2scripts || {};
                if (!window.__d2scripts[u]) {
                    window.__d2scripts[u] = new Promise((res) => {
                        const el = document.createElement('script'); el.src = u; el.onload = res;
                        el.onerror = () => { console.error('script load failed', u); res(); };
                        document.head.appendChild(el);
                    });
                }
                return window.__d2scripts[u];
            }));
        };
        s.$watch = function (k, fn) { if (k === 'msg') s.__w.push(fn); };
        s.$on = function (ev, fn) { if (ev === '$destroy') s.__d.push(fn); };
        s.ngNum = function (v, d) {
            if (v === null || v === undefined || v === '' || isNaN(Number(v))) return '';
            v = Number(v);
            return d === null || d === undefined
                ? v.toLocaleString('en-US', { maximumFractionDigits: 3 })
                : v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
        };
        s.ngDate = function (v, f) {
            if (v === null || v === undefined || v === '') return '';
            const d = new Date(v); if (isNaN(d)) return '';
            const p = x => String(x).padStart(2, '0');
            return String(f).replace('yyyy', d.getFullYear()).replace('dd', p(d.getDate())).replace('MM', p(d.getMonth() + 1))
                .replace('HH', p(d.getHours())).replace('mm', p(d.getMinutes())).replace('ss', p(d.getSeconds()));
        };
        // ---- old controller (runs once; its functions use `scope`, re-pointed to the reactive data in mounted) ----
        s.__init = function () {

        };
        if (!false) s.__init();
        
        return s;
    },
    mounted() {
        const d = this.$data;
        this.d2bind();
        if (false) d.__init();   // this controller looks up its DOM elements when it starts
        // run the old controller's msg handlers only when the DOM exists and the scripts are loaded
        d.__loadScripts([]).then(() => {
            d.__ready = true;
            if (d.__pending) { const m = d.__pending; d.__pending = null; this.$nextTick(() => this.ngDispatch(m)); }
        });
    },
    unmounted() { (this.$data.__d || []).forEach(fn => { try { fn(); } catch (e) { } }); },
    methods: {
        // point the old controller's `scope` at the reactive data; scope.msg / scope.send come from D2
        d2bind() {
            const d = this.$data;
            if (d.__bound) return;
            d.__bound = true;
            const vm = this;
            d.__setScope(new Proxy(d, { get(t, k) { return k === 'msg' ? vm.msg : k === 'send' ? (m => vm.send(m)) : t[k]; } }));
        },
        ngDispatch(m) { this.$data.__w.forEach(fn => { try { fn(m); } catch (e) { console.error('[D2 template]', e); } }); }
    },
    watch: {
        msg: {
            handler(m) {
                this.d2bind();
                if (!m || (m.payload === undefined && m.topic === undefined)) return;
                if (!this.$data.__ready) { this.$data.__pending = m; return; }
                this.$nextTick(() => this.ngDispatch(m));
            },
            immediate: true
        }
    }
};
</script>

