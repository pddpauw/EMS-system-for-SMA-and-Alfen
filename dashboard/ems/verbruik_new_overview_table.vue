<!-- Node-RED ui-template node "Verbruik_new overview table" (id d2w_39687ed5f049807f) -->
<template>
<div class="t-39687ed5f049807f">
<table class="v3-table">
  <tr><th></th><th>Totaal</th><th>L1</th><th>L2</th><th>L3</th></tr>
  <tr><td class="v3-section">Huis W</td><td>{{ ngNum(msg?.payload?.home?.tot, 0) }}</td><td>{{ ngNum(msg?.payload?.home?.l1, 0) }}</td><td>{{ ngNum(msg?.payload?.home?.l2, 0) }}</td><td>{{ ngNum(msg?.payload?.home?.l3, 0) }}</td></tr>
  <tr><td>Huis A</td><td></td><td>{{ ngNum(msg?.payload?.home?.i1, 1) }}</td><td>{{ ngNum(msg?.payload?.home?.i2, 1) }}</td><td>{{ ngNum(msg?.payload?.home?.i3, 1) }}</td></tr>
  <tr><td class="v3-section">Net W</td><td>{{ ngNum(msg?.payload?.grid?.tot, 0) }}</td><td>{{ ngNum(msg?.payload?.grid?.l1, 0) }}</td><td>{{ ngNum(msg?.payload?.grid?.l2, 0) }}</td><td>{{ ngNum(msg?.payload?.grid?.l3, 0) }}</td></tr>
  <tr><td>Net A</td><td></td><td>{{ ngNum(msg?.payload?.grid?.i1, 1) }}</td><td>{{ ngNum(msg?.payload?.grid?.i2, 1) }}</td><td>{{ ngNum(msg?.payload?.grid?.i3, 1) }}</td></tr>
  <tr><td>Spanning V</td><td></td><td>{{ ngNum(msg?.payload?.grid?.v1, 0) }}</td><td>{{ ngNum(msg?.payload?.grid?.v2, 0) }}</td><td>{{ ngNum(msg?.payload?.grid?.v3, 0) }}</td></tr>
  <tr><td class="v3-section">PV W</td><td>{{ ngNum(msg?.payload?.pv?.tot, 0) }}</td><td>{{ ngNum(msg?.payload?.pv?.l1, 0) }}</td><td>{{ ngNum(msg?.payload?.pv?.l2, 0) }}</td><td>{{ ngNum(msg?.payload?.pv?.l3, 0) }}</td></tr>
  <tr><td>PV A</td><td></td><td>{{ ngNum(msg?.payload?.pv?.i1, 1) }}</td><td>{{ ngNum(msg?.payload?.pv?.i2, 1) }}</td><td>{{ ngNum(msg?.payload?.pv?.i3, 1) }}</td></tr>
  <tr><td class="v3-section">Batterij W</td><td>{{ ngNum(msg?.payload?.batt?.tot, 0) }}</td><td>{{ ngNum(msg?.payload?.batt?.l1, 0) }}</td><td>{{ ngNum(msg?.payload?.batt?.l2, 0) }}</td><td>{{ ngNum(msg?.payload?.batt?.l3, 0) }}</td></tr>
  <tr><td>Batterij A</td><td></td><td>{{ ngNum(msg?.payload?.batt?.i1, 1) }}</td><td>{{ ngNum(msg?.payload?.batt?.i2, 1) }}</td><td>{{ ngNum(msg?.payload?.batt?.i3, 1) }}</td></tr>
  <tr><td>Batterij SoC</td><td>{{ ngNum(msg?.payload?.batt?.soc, 0) }}%</td><td colspan="3"></td></tr>
  <tr><td class="v3-section">Overig</td><td colspan="4" class="v3-small">Frequentie {{ ngNum(msg?.payload?.misc?.freq, 2) }} Hz | cos φ {{ ngNum(msg?.payload?.misc?.cosphi, 2) }} | PV-rendement {{ ngNum(msg?.payload?.misc?.pvEff, 0) }}</td></tr>
  <tr><td class="v3-section">EV W</td><td>{{ ngNum(msg?.payload?.ev?.tot, 0) }}</td><td>{{ ngNum(msg?.payload?.ev?.l1, 0) }}</td><td>{{ ngNum(msg?.payload?.ev?.l2, 0) }}</td><td>{{ ngNum(msg?.payload?.ev?.l3, 0) }}</td></tr>
</table>
<div class="v3-small" style="margin:6px 2px 2px; white-space:normal; line-height:1.35;" :style="{'color': msg?.payload?.energyStatus === 'VALID_MEASURED_SNAPSHOT' ? '#27632b' : '#b45309'}">
 <b>Energiebalans:</b> {{ msg?.payload?.energyStatusNl }} · {{ msg?.payload?.energyDetailNl }} · meting {{ msg?.payload?.sampleAgeSec }} s oud.
 <br />Huis = PV + net + batterij − EV (berekend op één moment; geen fysiek gesynchroniseerde meter).
 <span v-if="msg?.payload?.home?.smoothTot != null"><br />Afgevlakt huisverbruik voor het EMS: {{ ngNum(msg?.payload?.home?.smoothTot, 0) }} W (los van de momentwaarden).</span>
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

<style>
.t-39687ed5f049807f .v3-table { width:100%; border-collapse:collapse; font-size:13px; }
.t-39687ed5f049807f .v3-table th, .t-39687ed5f049807f .v3-table td { padding:4px 5px; border-bottom:1px solid #eee; text-align:right; }
.t-39687ed5f049807f .v3-table th:first-child, .t-39687ed5f049807f .v3-table td:first-child { text-align:left; }
.t-39687ed5f049807f .v3-section { font-weight:bold; color:#0094CE; padding-top:8px; }
.t-39687ed5f049807f .v3-small { font-size:12px; color:#666; }
</style>

