<!-- Node-RED ui-template node "EMS Decision Engine dashboard" (id d2w_ems_decision_template_001) -->
<template>
<div class="t-ems-decision-template-001">
<div class="ems-card" v-if="msg && msg?.payload">
  <div class="ems-section">
    <div class="ems-title">1. Context</div>
    <div class="ems-grid">
      <div class="ems-k">Batterijmodus</div><div class="ems-v">{{ msg?.payload?.context?.mode }}</div>
      <div class="ems-k">Prijsgegevens</div><div class="ems-v">{{ msg?.payload?.context?.priceValid ? 'OK' : 'ONGELDIG' }}</div>
      <div class="ems-k">Afname</div><div class="ems-v">{{ msg?.payload?.context?.buy }}</div>
      <div class="ems-k">Injectie</div><div class="ems-v">{{ msg?.payload?.context?.sell }}</div>
      <div class="ems-k">Kwartier</div><div class="ems-v">{{ msg?.payload?.context?.quarter }}</div>
      <div class="ems-k">EV aangesloten / laden toegestaan</div><div class="ems-v">{{ msg?.payload?.context?.evConnected }} / {{ msg?.payload?.context?.evEnabled }}</div>
      <div class="ems-k">EV-laadmodus</div><div class="ems-v">{{ msg?.payload?.context?.evMode }}</div>
      <div class="ems-k">Batterij-actie / SoC</div><div class="ems-v">{{ msg?.payload?.context?.batteryMode }} / {{ msg?.payload?.context?.soc }}</div>
      <div class="ems-k">PV-omvormer</div><div class="ems-v">{{ msg?.payload?.context?.solarMode }}</div>
    </div>
  </div>

  <div class="ems-section">
    <div class="ems-title">2. Huidige beslissingen</div>
    <div class="ems-decision-grid">
      <div class="ems-decision" :class="{'ems-active': msg?.payload?.decisions?.ev?.status === 'ACTIVE', 'ems-stop': msg?.payload?.safety}">
        <b>EV:</b> {{ msg?.payload?.decisions?.ev?.target }} / {{ msg?.payload?.decisions?.ev?.amps }}
        <span class="ems-small">werkelijk {{ msg?.payload?.decisions?.ev?.actual }}</span><br>
        <span class="ems-small">{{ msg?.payload?.decisions?.ev?.reason }}</span>
      </div>
      <div class="ems-decision" :class="{'ems-active': msg?.payload?.decisions?.battery?.status === 'CHARGE'}">
        <b>Batterij:</b> {{ msg?.payload?.decisions?.battery?.mode }} / {{ msg?.payload?.decisions?.battery?.target }}<br>
        <span class="ems-small">{{ msg?.payload?.decisions?.battery?.reason }}</span>
      </div>
      <div class="ems-decision" :class="{'ems-stop': msg?.payload?.decisions?.solar?.status === 'STOPPED', 'ems-active': msg?.payload?.decisions?.solar?.status !== 'STOPPED'}">
        <b>PV:</b> {{ msg?.payload?.decisions?.solar?.target }}
        <span class="ems-small">werkelijk {{ msg?.payload?.decisions?.solar?.actual }}</span><br>
        <span class="ems-small">{{ msg?.payload?.decisions?.solar?.reason }}</span>
      </div>
    </div>
  </div>

  <div class="ems-section">
    <div class="ems-title">3. Redenering en timing</div>
    <div class="ems-grid" style="margin-bottom:6px;">
      <div class="ems-k">Laatste beslissing</div><div class="ems-v">{{ msg?.payload?.timing?.lastDecision }} ({{ msg?.payload?.timing?.lastDecisionAge }})</div>
      <div class="ems-k">Volgende EMS-cyclus</div><div class="ems-v">{{ msg?.payload?.timing?.nextDecision }}</div>
      <div class="ems-k">PV-test</div><div class="ems-v">{{ msg?.payload?.timing?.probeStatus }}</div>
      <div class="ems-k">Volgende PV-test</div><div class="ems-v">{{ msg?.payload?.timing?.nextProbe }}</div>
      <div class="ems-k">Afname-uitstel</div><div class="ems-v">{{ msg?.payload?.timing?.importGrace }}</div>
    </div>
    <ul class="ems-trace">
      <li v-for="(t, $index) in (msg?.payload?.trace || [])" :key="$index">{{ t }}</li>
    </ul>
  </div>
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
.t-ems-decision-template-001 .ems-card { font-family:Arial; font-size:12px; line-height:1.35; }
.t-ems-decision-template-001 .ems-section { border:1px solid #e5e5e5; border-radius:8px; padding:8px; margin-bottom:8px; background:#fff; }
.t-ems-decision-template-001 .ems-title { font-weight:bold; font-size:14px; color:#0094CE; margin-bottom:6px; }
.t-ems-decision-template-001 .ems-grid { display:grid; grid-template-columns:1fr 1fr; gap:4px 8px; }
.t-ems-decision-template-001 .ems-k { color:#666; }
.t-ems-decision-template-001 .ems-v { font-weight:bold; text-align:right; }
.t-ems-decision-template-001 .ems-decision-grid { display:grid; grid-template-columns:1fr; gap:6px; }
.t-ems-decision-template-001 .ems-decision { border-radius:7px; padding:7px; background:#f7f7f7; border-left:5px solid #bbb; }
.t-ems-decision-template-001 .ems-active { border-left-color:#45c878; }
.t-ems-decision-template-001 .ems-warn { border-left-color:#ff9800; }
.t-ems-decision-template-001 .ems-stop { border-left-color:#d8314a; }
.t-ems-decision-template-001 .ems-small { font-size:11px; color:#666; }
.t-ems-decision-template-001 .ems-trace { padding-left:0; margin:0; list-style:none; }
.t-ems-decision-template-001 .ems-trace li { padding:2px 0; }
.t-ems-decision-template-001 .ems-trace li:before { content:'✓ '; color:#45c878; font-weight:bold; }
</style>

