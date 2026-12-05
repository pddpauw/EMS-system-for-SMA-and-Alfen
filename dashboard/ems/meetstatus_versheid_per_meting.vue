<!-- Node-RED ui-template node "Meetstatus (versheid per meting)" (id d2w_dash2_tpl_meet_v1) -->
<template>
<div class="t-dash2-tpl-meet-v1">
<div class="mst" v-if="msg?.payload">
    <div class="hd"><span :class="`dot ${(msg?.payload?.level) ?? ''}`" style="display:inline-block"></span>{{ msg?.payload?.headline }}</div>
    <div class="r" v-for="(r, $index) in (msg?.payload?.rows || [])" :key="$index">
        <span :class="`dot ${(r?.level) ?? ''}`"></span><span class="nm">{{ r?.name }}</span><span class="tx">{{ r?.text }}</span>
    </div>
    <div class="ft">Grenzen = dezelfde als de veiligheidscontroles van de EMS · {{ msg?.payload?.updated }}</div>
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
.t-dash2-tpl-meet-v1 .mst { font: 13px/1.4 Arial, sans-serif; color: #1d2330; }
.t-dash2-tpl-meet-v1 .mst .hd { font-weight: bold; margin-bottom: 4px; }
.t-dash2-tpl-meet-v1 .mst .r { display: flex; align-items: baseline; padding: 1px 0; }
.t-dash2-tpl-meet-v1 .mst .dot { width: 10px; height: 10px; border-radius: 50%; margin-right: 7px; flex: 0 0 10px; position: relative; top: 1px; }
.t-dash2-tpl-meet-v1 .mst .ok { background: #1e8e3e; }
.t-dash2-tpl-meet-v1 .mst .warn { background: #e0a100; }
.t-dash2-tpl-meet-v1 .mst .bad { background: #b42318; }
.t-dash2-tpl-meet-v1 .mst .na { background: #c3c8d1; }
.t-dash2-tpl-meet-v1 .mst .nm { flex: 0 0 140px; }
.t-dash2-tpl-meet-v1 .mst .tx { color: #5c6577; font-size: 12px; }
.t-dash2-tpl-meet-v1 .mst .ft { margin-top: 4px; font-size: 11px; color: #7a8395; }
</style>

