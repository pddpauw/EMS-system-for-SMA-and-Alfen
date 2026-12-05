<!-- Node-RED ui-template node "Learning insight summary" (id d2w_2b6b41412f2a846d) -->
<template>
<div class="t-2b6b41412f2a846d">
<div class="emsLearnWrap" v-if="msg?.payload">
  <div class="emsLearnGrid">
    <div class="emsLearnCard"><div class="emsLearnTitle">Actief leerprofiel</div><div class="emsLearnValue">{{  {'normal':'NORMAAL','holiday':'VAKANTIE'}[msg?.payload?.active_bucket] || (String(msg?.payload?.active_bucket ?? '')?.toUpperCase())  }}</div><div class="emsLearnSub">{{  {'weekday':'weekdag','weekend':'weekend'}[msg?.payload?.day_type] || msg?.payload?.day_type  }} · vakantiemodus {{ msg?.payload?.holiday_mode ? 'AAN' : 'UIT' }}</div></div>
    <div class="emsLearnCard"><div class="emsLearnTitle">Gemeten huisverbruik</div><div class="emsLearnValue" :class="msg?.payload?.live?.valid ? 'emsLearnGood' : 'emsLearnBad'">{{ msg?.payload?.live?.valid ? ((ngNum(msg?.payload?.live?.home_w, 0)) + ' W') : 'ONGELDIG' }}</div><div class="emsLearnSub" v-if="!msg?.payload?.live?.valid">{{ nlInv(msg?.payload?.live?.invalid_reasons) || 'geen geldige meting' }}</div><div class="emsLearnSub" v-if="msg?.payload?.live?.valid">laatst geldig {{ msg?.payload?.live?.last_valid_text }}</div></div>
    <div class="emsLearnCard"><div class="emsLearnTitle">Voorspeld huisverbruik vandaag (geleerd)</div><div class="emsLearnValue">{{ ngNum(msg?.payload?.learning?.forecast_total_kwh, 2) }} kWh</div><div class="emsLearnSub">nu {{ msg?.payload?.current_quarter_text }}: {{ ngNum(msg?.payload?.learning?.current_forecast_kwh, 3) }} kWh · {{ nlSrc(msg?.payload?.learning?.current_source) }}</div></div>
    <div class="emsLearnCard"><div class="emsLearnTitle">Betrouwbaarheid huidig kwartier</div><div class="emsLearnValue">{{ msg?.payload?.learning?.current_forecast_samples }} metingen</div><div class="emsLearnSub">bewaarde waarden: {{ msg?.payload?.learning?.current_retained_samples?.length ? (msg?.payload?.learning?.current_retained_samples?.join(', ') + ' kWh') : 'nog geen' }}</div></div>
  </div>

  <div class="emsLearnSection emsLearnRow">
    <div>
      <b>Leerdekking</b>
      <table class="emsLearnTable">
        <tr><td>Normaal, weekdag: kwartieren met ≥ 4 metingen</td><td>{{ msg?.payload?.learning?.normal?.weekday_learned_quarters }} / 96</td></tr>
        <tr><td>Normaal, weekend: kwartieren met ≥ 4 metingen</td><td>{{ msg?.payload?.learning?.normal?.weekend_learned_quarters }} / 96</td></tr>
        <tr><td>Vakantie, weekdag: kwartieren met ≥ 4 metingen</td><td>{{ msg?.payload?.learning?.holiday?.weekday_learned_quarters }} / 96</td></tr>
        <tr><td>Vakantie, weekend: kwartieren met ≥ 4 metingen</td><td>{{ msg?.payload?.learning?.holiday?.weekend_learned_quarters }} / 96</td></tr>
        <tr><td>Actief profiel laatst bijgewerkt</td><td>{{ msg?.payload?.learning?.active_profile_last_update || '--' }}</td></tr>
        <tr><td>Laatste geslaagde leerstap</td><td>{{ msg?.payload?.learning?.last_success_text }}</td></tr>
      </table>
    </div>
    <div>
      <b>Laatst afgesloten kwartier</b>
      <table class="emsLearnTable" v-if="msg?.payload?.last_record?.available">
        <tr><td>Kwartier</td><td>{{ msg?.payload?.last_record?.date }} {{ msg?.payload?.last_record?.quarter_start }}</td></tr>
        <tr><td>Geldig / dekking</td><td :class="msg?.payload?.last_record?.valid_home ? 'emsLearnGood' : 'emsLearnBad'">{{ msg?.payload?.last_record?.valid_home ? 'GELDIG' : 'ONGELDIG' }} · {{ ngNum((msg?.payload?.last_record?.coverage*100), 1) }}%</td></tr>
        <tr><td>Huis</td><td>{{ msg?.payload?.last_record?.home_kwh === null ? '--' : (ngNum(msg?.payload?.last_record?.home_kwh, 4)) + ' kWh' }}</td></tr>
        <tr><td>PV</td><td>{{ msg?.payload?.last_record?.pv_kwh === null ? '--' : (ngNum(msg?.payload?.last_record?.pv_kwh, 4)) + ' kWh' }}</td></tr>
        <tr><td>EV</td><td>{{ msg?.payload?.last_record?.ev_kwh === null ? '--' : (ngNum(msg?.payload?.last_record?.ev_kwh, 4)) + ' kWh' }}</td></tr>
        <tr><td>PV onbegrensd</td><td>{{ msg?.payload?.last_record?.pv_unrestricted_coverage === null ? '--' : (ngNum((msg?.payload?.last_record?.pv_unrestricted_coverage*100), 1)) + '%' }}</td></tr>
      </table>
      <div v-if="!msg?.payload?.last_record?.available" class="emsLearnSub">Nog geen afgesloten kwartier opgeslagen.</div>
    </div>
  </div>

  <div class="emsLearnSection">
    <b>Bronnen van de voorspelling vandaag</b>: 
    <span v-for="(v, k) in (msg?.payload?.learning?.source_counts || {})" :key="k">{{ nlSrc(k) }}: {{ v }}&nbsp;&nbsp;</span>
  </div>

  
  <div class="emsLearnSub" style="margin-top:8px">Bijgewerkt {{ msg?.payload?.updated_text }}</div>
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


  // NL-weergave (EMS v3.4.6 fase 4)
  var SRC = {"median_history": "geleerd (mediaan)", "fallback_night_1kwh_per_hour": "standaard nacht (1 kWh/u)", "fallback_day_2kwh_per_hour": "standaard dag (2 kWh/u)", "unknown": "onbekend"}, INV = {"grid_stale": "netmeting verouderd", "pv_stale": "PV-meting verouderd", "battery_stale": "batterijmeting verouderd", "ev_stale": "EV-meting verouderd", "battery_transition_async": "batterij schakelt (meters niet synchroon)"};
  scope.nlSrc = function(k){ return SRC[k] || k; };
  scope.nlInv = function(a){ return (a || []).map(function(x){ return INV[x] || x; }).join(', '); };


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

<style>
.t-2b6b41412f2a846d .emsLearnWrap {font-family:Arial,sans-serif;font-size:12px;color:#333}
.t-2b6b41412f2a846d .emsLearnGrid {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.t-2b6b41412f2a846d .emsLearnCard {border:1px solid #ddd;border-radius:4px;padding:8px;background:#fff;min-height:68px}
.t-2b6b41412f2a846d .emsLearnTitle {font-size:11px;color:#777;margin-bottom:4px}
.t-2b6b41412f2a846d .emsLearnValue {font-size:18px;font-weight:600;line-height:22px}
.t-2b6b41412f2a846d .emsLearnSub {font-size:11px;line-height:15px;color:#666;margin-top:4px}
.t-2b6b41412f2a846d .emsLearnGood {color:#2e7d32}
.t-2b6b41412f2a846d .emsLearnBad {color:#c62828}
.t-2b6b41412f2a846d .emsLearnWarn {color:#ef6c00}
.t-2b6b41412f2a846d .emsLearnSection {margin-top:10px;border-top:1px solid #eee;padding-top:8px}
.t-2b6b41412f2a846d .emsLearnRow {display:grid;grid-template-columns:1fr 1fr;gap:10px}
.t-2b6b41412f2a846d .emsLearnTable {width:100%;border-collapse:collapse}
.t-2b6b41412f2a846d .emsLearnTable td {padding:2px 4px;vertical-align:top;border-bottom:1px solid #f2f2f2}
.t-2b6b41412f2a846d .emsLearnTable td:first-child {color:#777;width:46%}@media(max-width:700px){
.t-2b6b41412f2a846d .emsLearnGrid {grid-template-columns:1fr 1fr}
.t-2b6b41412f2a846d .emsLearnRow {grid-template-columns:1fr}}
</style>

