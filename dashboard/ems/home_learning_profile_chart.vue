<!-- Node-RED ui-template node "Home learning profile chart" (id d2w_f418db37b1d8c8e9) -->
<template>
<div class="t-f418db37b1d8c8e9">
<div style="font-family:Arial;font-size:11px;height:100%;overflow:hidden;">
  <div style="font-weight:600;margin-bottom:4px;">
    Geleerd huisverbruik — kWh per kwartier
  </div>

  <div style="position:relative;height:230px;width:100%;overflow:hidden;">
    <canvas id="emsLearningHomeChart"></canvas>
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

  

    let chart = null;
    let lastSignature = null;

    function clean(a) {
        return (a || []).map(v =>
            (
                v === null ||
                v === undefined ||
                isNaN(Number(v))
            )
                ? null
                : Number(v)
        );
    }

    function makeSignature(p) {

        /*
         * Only redraw when data that is actually shown
         * in this chart changes.
         */
        return JSON.stringify({
            forecast:
                p.home.forecast_kwh,
            weekday:
                p.home.weekday_kwh,
            weekend:
                p.home.weekend_kwh
        });
    }

    function render(p) {

        if (
            !p ||
            !p.home ||
            !window.Chart
        ) {
            return;
        }

        let signature =
            makeSignature(p);

        /*
         * Dashboard overview may refresh every 30 seconds,
         * but the learning chart normally changes only at
         * a completed 15-minute learning interval.
         *
         * Avoid unnecessary window.Chart.js canvas redraws.
         */
        if (
            chart &&
            signature === lastSignature
        ) {
            return;
        }

        lastSignature =
            signature;

        let el =
            document.getElementById(
                'emsLearningHomeChart'
            );

        if (!el) {
            return;
        }

        let forecast =
            clean(
                p.home.forecast_kwh
            );

        let weekday =
            clean(
                p.home.weekday_kwh
            );

        let weekend =
            clean(
                p.home.weekend_kwh
            );

        if (!chart) {

            chart =
                new window.Chart(
                    el.getContext('2d'),
                    {
                        type: 'line',

                        data: {
                            labels:
                                p.labels,

                            datasets: [
                                {
                                    label:
                                        'Voorspelling vandaag',

                                    data:
                                        forecast,

                                    borderColor:
                                        '#1565c0',

                                    backgroundColor:
                                        'transparent',

                                    pointRadius: 0,
                                    borderWidth: 2,
                                    lineTension: 0.1,
                                    spanGaps: true
                                },

                                {
                                    label:
                                        'Geleerd weekdag',

                                    data:
                                        weekday,

                                    borderColor:
                                        '#2e7d32',

                                    backgroundColor:
                                        'transparent',

                                    pointRadius: 0,
                                    borderWidth: 1.5,
                                    lineTension: 0.1,
                                    spanGaps: true
                                },

                                {
                                    label:
                                        'Geleerd weekend',

                                    data:
                                        weekend,

                                    borderColor:
                                        '#ef6c00',

                                    backgroundColor:
                                        'transparent',

                                    pointRadius: 0,
                                    borderWidth: 1.5,
                                    borderDash: [5, 3],
                                    lineTension: 0.1,
                                    spanGaps: true
                                }
                            ]
                        },

                        options: {
                            responsive: true,
                            maintainAspectRatio: false,
                            animation: false,
                            responsiveAnimationDuration: 0,

                            legend: {
                                display: true,
                                labels: {
                                    boxWidth: 10,
                                    fontSize: 10
                                }
                            },

                            tooltips: {
                                mode: 'index',
                                intersect: false
                            },

                            scales: {
                                xAxes: [
                                    {
                                        ticks: {
                                            maxTicksLimit: 12,
                                            fontSize: 9
                                        },

                                        gridLines: {
                                            display: false
                                        }
                                    }
                                ],

                                yAxes: [
                                    {
                                        scaleLabel: {
                                            display: true,
                                            labelString:
                                                'kWh / 15 min'
                                        },

                                        ticks: {
                                            beginAtZero: true,
                                            fontSize: 9
                                        },

                                        gridLines: {
                                            color:
                                                'rgba(0,0,0,.07)'
                                        }
                                    }
                                ]
                            }
                        }
                    }
                );
        }
        else {

            /*
             * Update the existing chart instead of replacing
             * the complete data/options objects.
             */
            chart.data.labels =
                p.labels;

            chart.data.datasets[0].data =
                forecast;

            chart.data.datasets[1].data =
                weekday;

            chart.data.datasets[2].data =
                weekend;

            chart.update(0);
        }
    }

    scope.$watch(
        'msg',
        function(m) {

            if (
                m &&
                m.payload
            ) {
                setTimeout(
                    function() {
                        render(
                            m.payload
                        );
                    },
                    50
                );
            }
        }
    );

    scope.$on(
        '$destroy',
        function() {

            if (chart) {
                chart.destroy();
            }

            chart = null;
            lastSignature = null;
        }
    );



        };
        if (!false) s.__init();
        
        return s;
    },
    mounted() {
        const d = this.$data;
        this.d2bind();
        if (false) d.__init();   // this controller looks up its DOM elements when it starts
        // run the old controller's msg handlers only when the DOM exists and the scripts are loaded
        d.__loadScripts(["https://cdn.jsdelivr.net/npm/chart.js@2.9.4/dist/Chart.min.js"]).then(() => {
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

