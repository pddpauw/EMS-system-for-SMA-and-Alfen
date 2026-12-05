<!-- Node-RED ui-template node "" (id d2w_521f99e4beb74927) -->
<template>
<div class="t-521f99e4beb74927">
<table class="diag-table">
    <tr>
        <th>Toestel</th>
        <th>Lezen</th>
        <th>Schrijven</th>
        <th>Waarde</th>
    </tr>

    <tr>
        <td>PV</td>
        <td><span class="diag-dot" :class="{'diag-ok': msg?.payload?.pv_read_status === 'ok', 'diag-err': msg?.payload?.pv_read_status === 'err', 'diag-na': msg?.payload?.pv_read_status === 'na'}"></span></td>
        <td><span class="diag-dot" :class="{'diag-ok': msg?.payload?.pv_write_status === 'ok', 'diag-err': msg?.payload?.pv_write_status === 'err', 'diag-na': msg?.payload?.pv_write_status === 'na'}"></span></td>
        <td>
            {{ msg?.payload?.pv_kw }} W<br>
            <span class="diag-small">limiet {{ msg?.payload?.pv_write_kw }} kW</span>
        </td>
    </tr>

    <tr>
        <td>Batterij</td>
        <td><span class="diag-dot" :class="{'diag-ok': msg?.payload?.batt_read_status === 'ok', 'diag-err': msg?.payload?.batt_read_status === 'err', 'diag-na': msg?.payload?.batt_read_status === 'na'}"></span></td>
        <td><span class="diag-dot" :class="{'diag-ok': msg?.payload?.batt_write_status === 'ok', 'diag-err': msg?.payload?.batt_write_status === 'err', 'diag-na': msg?.payload?.batt_write_status === 'na'}"></span></td>
        <td>
            {{ msg?.payload?.soc }} %<br>
            <span class="diag-small">opdracht {{ msg?.payload?.batt_write_value }} W</span>
        </td>
    </tr>

    <tr>
        <td>Laadpunt (Alfen)</td>
        <td><span class="diag-dot" :class="{'diag-ok': msg?.payload?.alfen_read_status === 'ok', 'diag-err': msg?.payload?.alfen_read_status === 'err', 'diag-na': msg?.payload?.alfen_read_status === 'na'}"></span></td>
        <td><span class="diag-dot" :class="{'diag-ok': msg?.payload?.alfen_write_status === 'ok', 'diag-err': msg?.payload?.alfen_write_status === 'err', 'diag-na': msg?.payload?.alfen_write_status === 'na'}"></span></td>
        <td>
            {{ msg?.payload?.ev_kw }} kW<br>
            <span style="font-size:11px;color:#666;">
                opdracht {{ msg?.payload?.alfen_write_value }} A
                <br>
                {{ msg?.payload?.alfen_write_reason }}
            </span>
        </td>
    </tr>
</table>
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
.t-521f99e4beb74927 .diag-table { width:100%; border-collapse:collapse; font-family:Arial; font-size:13px; }
.t-521f99e4beb74927 .diag-table th, .t-521f99e4beb74927 .diag-table td { padding:4px 5px; text-align:center; }
.t-521f99e4beb74927 .diag-table th:first-child, .t-521f99e4beb74927 .diag-table td:first-child { text-align:left; }
.t-521f99e4beb74927 .diag-dot { display:inline-block; width:14px; height:14px; border-radius:50%; box-shadow: inset 0 0 4px rgba(0,0,0,0.25); }
.t-521f99e4beb74927 .diag-ok { background:#45c878; }
.t-521f99e4beb74927 .diag-err { background:#d8314a; }
.t-521f99e4beb74927 .diag-na { background:#d9d9d9; box-shadow:none; }
.t-521f99e4beb74927 .diag-small { font-size:11px; color:#666; }
</style>

