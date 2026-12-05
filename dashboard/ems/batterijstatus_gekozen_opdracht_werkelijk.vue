<!-- Node-RED ui-template node "Batterijstatus (gekozen / opdracht / werkelijk)" (id d2w_bstat_tpl_v1) -->
<template>
<div class="t-bstat-tpl-v1">
<div :class="`bst ${(msg?.payload?.level) ?? ''}`" v-if="msg?.payload">
    <div class="hd">
        <span v-if="msg?.payload?.level==='ok'">🟢</span>
        <span v-if="msg?.payload?.level==='info'">🔵</span>
        <span v-if="msg?.payload?.level==='pause'">⏸️</span>
        <span v-if="msg?.payload?.level==='transit'">⏳</span>
        <span v-if="msg?.payload?.level==='warn'">🟠</span>
        <span v-if="msg?.payload?.level==='error'">🔴</span>
        <span v-if="msg?.payload?.level==='stale'">⚪</span>
        {{ msg?.payload?.headline }}
    </div>
    <div class="rs" v-if="msg?.payload?.reason">{{ msg?.payload?.reason }}</div>
    <table>
        <tr><td class="k">Gekozen</td><td>{{ msg?.payload?.selected }}</td></tr>
        <tr><td class="k">EMS-opdracht</td><td>{{ msg?.payload?.requested }}</td></tr>
        <tr><td class="k">Werkelijk</td><td>{{ msg?.payload?.measured }}</td></tr>
        <tr><td class="k">SoC</td><td>{{ msg?.payload?.soc }}</td></tr>
    </table>
    <div class="dt" v-for="(d, $index) in (msg?.payload?.details || [])" :key="$index">• {{ d }}</div>
    <div class="ft">{{ msg?.payload?.code }} · {{ msg?.payload?.updated }}</div>
</div>
<div class="bst stale" v-if="!msg?.payload">Batterijstatus: wacht op eerste gegevens…</div>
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
.t-bstat-tpl-v1 .bst { font: 13px/1.45 Arial, sans-serif; border-radius: 6px; padding: 9px 11px; border-left: 6px solid #8a94a6; background: #f4f6f9; color: #1d2330; }
.t-bstat-tpl-v1 .bst.ok { border-color: #1e8e3e; background: #e9f6ec; }
.t-bstat-tpl-v1 .bst.info { border-color: #1a73b8; background: #e8f1fa; }
.t-bstat-tpl-v1 .bst.pause { border-color: #d39b00; background: #fff6d9; }
.t-bstat-tpl-v1 .bst.transit { border-color: #e07b00; background: #fff0e0; }
.t-bstat-tpl-v1 .bst.warn { border-color: #e07b00; background: #ffe9d6; }
.t-bstat-tpl-v1 .bst.error { border-color: #b42318; background: #fde8e7; }
.t-bstat-tpl-v1 .bst.stale { border-color: #8a94a6; background: #eef0f3; }
.t-bstat-tpl-v1 .bst .hd { font-size: 15px; font-weight: bold; margin-bottom: 2px; }
.t-bstat-tpl-v1 .bst .rs { color: #3d4555; margin-bottom: 6px; }
.t-bstat-tpl-v1 .bst table { width: 100%; border-collapse: collapse; }
.t-bstat-tpl-v1 .bst td { padding: 1px 0; vertical-align: top; }
.t-bstat-tpl-v1 .bst td.k { color: #5c6577; width: 92px; }
.t-bstat-tpl-v1 .bst .dt { margin-top: 4px; color: #3d4555; }
.t-bstat-tpl-v1 .bst .ft { margin-top: 6px; font-size: 11px; color: #7a8395; }
</style>

