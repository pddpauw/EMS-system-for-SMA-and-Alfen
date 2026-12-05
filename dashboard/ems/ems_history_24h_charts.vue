<!-- Node-RED ui-template node "EMS history 24h charts" (id d2w_ems_hist_template_001) -->
<template>
<div class="t-ems-hist-template-001">
<div class="ems-hist-wrap">
    <div class="ems-hist-title">EMS-historiek — laatste 24 uur</div>
    <div class="ems-hist-sub">
        Bijgewerkt: {{ msg?.payload?.updated }} | metingen: {{ msg?.payload?.samples }} | interval: 60 s
    </div>

    <div class="ems-hist-legend">
        <b>Tekens:</b> huis- en EV-verbruik positief, PV-opbrengst negatief, batterij laden positief, ontladen negatief.<br>
        <b>Batterijmodus</b> = keuze op het dashboard. <b>Handmatige keuze</b> = gekozen actie in HANDMATIG. <b>Batterij-actie</b> = werkelijke EMS-opdracht.
    </div>

    <div class="ems-hist-chart"><canvas id="emsPriceChart"></canvas></div>
    <div class="ems-hist-chart"><canvas id="emsEnergyChart"></canvas></div>
    <div class="ems-hist-chart"><canvas id="emsControlChart"></canvas></div>
    <canvas id="emsStateCanvas" class="ems-state-panel"></canvas>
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


    
    let priceChart, energyChart, controlChart;

    const COLORS = {
        priceBuy: '#1565c0',
        priceSell: '#ef6c00',
        solar: '#f9a825',
        battery: '#2e7d32',
        home: '#6a1b9a',
        ev: '#d81b60',
        grey: '#9e9e9e',
        forecast: '#5c6bc0',
        probe: '#ff1744'
    };

    let sharedArea = { left: 54, right: 314, width: 260 };

    function fmtTime(ts) {
        let d = new Date(ts);
        return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    }

    function labels(points) { return points.map(p => fmtTime(p.ts)); }

    function mkLine(label, data, color, dashed) {
        return {
            label: label,
            data: data,
            borderColor: color,
            backgroundColor: color,
            fill: false,
            pointRadius: 0,
            borderWidth: 1.8,
            borderDash: dashed ? [5, 4] : [],
            lineTension: 0.15,
            spanGaps: true
        };
    }

    function destroy(c) { if (c) c.destroy(); }

    function chartOptions(yLabel, showXAxisLabels) {
        return {
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            legend: { display: true, labels: { boxWidth: 10, fontSize: 10 } },
            tooltips: { mode: 'index', intersect: false },
            scales: {
                xAxes: [{
                    offset: false,
                    ticks: { maxTicksLimit: 8, fontSize: 10, display: showXAxisLabels },
                    gridLines: { display: true, color: 'rgba(0,0,0,0.06)' }
                }],
                yAxes: [{
                    scaleLabel: { display: true, labelString: yLabel },
                    ticks: { fontSize: 10, padding: 4 },
                    gridLines: { color: 'rgba(0,0,0,0.08)' }
                }]
            }
        };
    }

    function drawLineChart(canvasId, existing, chartLabels, datasets, yLabel, showXAxisLabels) {
        destroy(existing);
        let el = document.getElementById(canvasId);
        if (!el) return existing;
        return new window.Chart(el.getContext('2d'), {
            type: 'line',
            data: { labels: chartLabels, datasets: datasets },
            options: chartOptions(yLabel, showXAxisLabels)
        });
    }

    function updateSharedAreaFromCharts() {
        let charts = [priceChart, energyChart, controlChart].filter(c => c && c.chartArea);
        if (!charts.length) return;

        let left = Math.max.apply(null, charts.map(c => c.chartArea.left));
        let right = Math.min.apply(null, charts.map(c => c.chartArea.right));

        charts.forEach(function(c) {
            if (!c.options.layout) c.options.layout = {};
            c.options.layout.padding = c.options.layout.padding || {};
            c.options.layout.padding.left = Math.max(0, left - c.chartArea.left);
            c.options.layout.padding.right = Math.max(0, c.chartArea.right - right);
            c.update(0);
        });

        charts = [priceChart, energyChart, controlChart].filter(c => c && c.chartArea);
        left = Math.max.apply(null, charts.map(c => c.chartArea.left));
        right = Math.min.apply(null, charts.map(c => c.chartArea.right));

        sharedArea.left = left;
        sharedArea.right = right;
        sharedArea.width = right - left;
    }

    function xForIndex(i, count) {
        if (count <= 1) return sharedArea.left;
        return sharedArea.left + (i / (count - 1)) * sharedArea.width;
    }

    function stateRows() {
        return [
            {
                title: 'Batterijmodus',
                get: p => p.ems_mode || 'SMA',
                states: [
                    { name: 'SMART', color: '#2e7d32' },
                    { name: 'SMA', color: '#757575' },
                    { name: 'MANUAL', label: 'HANDMATIG', color: '#f9a825' }
                ]
            },
            {
                title: 'Handmatige keuze',
                get: p => p.battery_mode_user || p.battery_mode || 'AUTO',
                states: [
                    { name: 'AUTO', color: '#66bb6a' },
                    { name: 'HOLD', label: 'STAND-BY', color: '#ffa726' },
                    { name: 'CHARGE', label: 'LADEN', color: '#2e7d32' }
                ]
            },
            {
                title: 'Batterij-actie',
                get: p => p.battery_control_actual || p.battery_control || 'AUTO',
                states: [
                    { name: 'AUTO', color: '#66bb6a' },
                    { name: 'HOLD', label: 'STAND-BY', color: '#ffa726' },
                    { name: 'CHARGE', label: 'LADEN', color: '#2e7d32' }
                ]
            },
            {
                title: 'PV-omvormer',
                get: p => p.solar_control || 'AUTO',
                states: [
                    { name: 'AUTO', color: '#f9a825' },
                    { name: 'MANUAL', label: 'HANDMATIG', color: '#ef5350' }
                ]
            }
        ];
    }

    function drawStateCanvas(points) {
        let canvas = document.getElementById('emsStateCanvas');
        if (!canvas || !points || !points.length) return;

        let rect = canvas.getBoundingClientRect();
        let dpr = window.devicePixelRatio || 1;
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;

        let ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, rect.width, rect.height);

        let width = rect.width;
        let height = rect.height;
        let rows = stateRows();
        let rowTop = 8;
        let blockH = 56;
        let stateGap = 12;
        let titleX = 4;
        let stateLabelX = 8;
        let plotStart = sharedArea.left;
        let plotEnd = sharedArea.right;

        ctx.font = '10px Arial';
        ctx.textBaseline = 'middle';

        // Full-height vertical hour markers aligned with window.Chart.js plot area.
        ctx.strokeStyle = 'rgba(0,0,0,0.08)';
        ctx.lineWidth = 1;
        let lastHour = null;
        points.forEach(function(p, i) {
            let d = new Date(p.ts);
            let h = d.getHours();
            let m = d.getMinutes();
            if (m !== 0 || h === lastHour) return;
            lastHour = h;
            let x = xForIndex(i, points.length);
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, height - 18);
            ctx.stroke();
        });

        rows.forEach(function(row, r) {
            let top = rowTop + r * blockH;

            ctx.fillStyle = '#f0f0f0';
            ctx.fillRect(0, top, width, blockH - 4);

            ctx.fillStyle = '#111';
            ctx.font = 'bold 11px Arial';
            ctx.fillText(row.title, titleX, top + 9);

            let firstLineY = top + 21;

            row.states.forEach(function(state, sIdx) {
                let y = firstLineY + sIdx * stateGap;

                ctx.fillStyle = '#555';
                ctx.font = '9px Arial';
                ctx.fillText(state.label || state.name, stateLabelX, y);

                ctx.strokeStyle = 'rgba(0,0,0,0.14)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(plotStart, y);
                ctx.lineTo(plotEnd, y);
                ctx.stroke();
            });

            for (let i = 0; i < points.length; i++) {
                let selected = row.get(points[i]);
                let sIdx = row.states.findIndex(s => s.name === selected);
                if (sIdx < 0) continue;

                let state = row.states[sIdx];
                let y = firstLineY + sIdx * stateGap;
                let x1 = xForIndex(i, points.length);
                let x2 = xForIndex(Math.min(i + 1, points.length - 1), points.length);
                let w = Math.max(2, x2 - x1 + 1);

                ctx.strokeStyle = state.color;
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.moveTo(x1, y);
                ctx.lineTo(x1 + w, y);
                ctx.stroke();
            }
        });

        let probeTop = rowTop + rows.length * blockH;
        ctx.fillStyle = '#f0f0f0';
        ctx.fillRect(0, probeTop, width, 44);

        ctx.fillStyle = '#111';
        ctx.font = 'bold 11px Arial';
        ctx.fillText('PV-test', titleX, probeTop + 9);

        ctx.fillStyle = '#555';
        ctx.font = '9px Arial';
        ctx.fillText('PV max', stateLabelX, probeTop + 25);

        let probeY = probeTop + 25;
        ctx.strokeStyle = 'rgba(0,0,0,0.14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(plotStart, probeY);
        ctx.lineTo(plotEnd, probeY);
        ctx.stroke();

        points.forEach(function(p, i) {
            if (!p.solar_probe_active) return;
            let x = xForIndex(i, points.length);
            ctx.fillStyle = COLORS.probe;
            ctx.beginPath();
            ctx.arc(x, probeY, 3.5, 0, Math.PI * 2);
            ctx.fill();
        });

        ctx.fillStyle = '#666';
        ctx.font = '10px Arial';
        ctx.textBaseline = 'top';
        ctx.textAlign = 'center';

        let minLabelGapPx = 44;
        let lastLabelX = -999;

        points.forEach(function(p, i) {
            let d = new Date(p.ts);
            let h = d.getHours();
            let m = d.getMinutes();
            if (m !== 0 || h % 2 !== 0) return;
            let x = xForIndex(i, points.length);
            if (x - lastLabelX < minLabelGapPx) return;
            ctx.fillText(fmtTime(p.ts), x, height - 16);
            lastLabelX = x;
        });

        ctx.textAlign = 'left';
    }

    // v3.4.12: rebuild the points array from the compact column payload.
       function emsDecodeHist(m) {
           if (!m || !m.payload || Array.isArray(m.payload.points) || !m.payload.cols) return;
           const c = m.payload.cols, n = c.dt.length, pts = new Array(n);
           let t = c.t0;
           for (let i = 0; i < n; i++) {
               t += c.dt[i];
               const p = { ts: t * 1000 };
               for (const k in c.num) p[k] = c.num[k][i];
               pts[i] = p;
           }
           for (const k in c.st) {
               let i = 0;
               for (const run of c.st[k]) {
                   for (let j = 0; j < run[1] && i < n; j++, i++) pts[i][k] = run[0];
               }
           }
           m.payload.points = pts;
       }
       scope.$watch('msg', function(msg) {
           emsDecodeHist(msg);
        if (!msg || !msg.payload || !Array.isArray(msg.payload.points)) return;
        let points = msg.payload.points;
        if (!points.length) return;

        let l = labels(points);

        priceChart = drawLineChart(
            'emsPriceChart',
            priceChart,
            l,
            [
                mkLine('Afname c/kWh', points.map(p => p.afname), COLORS.priceBuy, false),
                mkLine('Injectie c/kWh', points.map(p => p.injectie), COLORS.priceSell, true)
            ],
            'c/kWh',
            false
        );

        energyChart = drawLineChart(
            'emsEnergyChart',
            energyChart,
            l,
            [
                mkLine('Huis kW', points.map(p => p.home_kw), COLORS.home, false),
                mkLine('EV kW', points.map(p => p.ev_kw), COLORS.ev, true),
                mkLine('PV-opbrengst kW (−)', points.map(p => p.pv_kw), COLORS.solar, false),
                mkLine('Batterij kW (+ laden / − ontladen)', points.map(p => p.batt_kw), COLORS.battery, false)
            ],
            'kW',
            false
        );

        controlChart = drawLineChart(
            'emsControlChart',
            controlChart,
            l,
            [
                mkLine('PV-limiet kW', points.map(p => p.solar_limit_kw), COLORS.solar, false),
                mkLine('Batterij-opdracht kW', points.map(p => p.battery_setpoint_kw), COLORS.battery, true),
                mkLine('Batterij SoC ÷10', points.map(p => p.soc / 10), COLORS.grey, true)
            ],
            'kW / SOC÷10',
            false
        );

        setTimeout(function() {
            updateSharedAreaFromCharts();
            drawStateCanvas(points);
        }, 80);
    });

    let resizeHandler = function() {
    let msg = scope.msg;
    if (msg && msg.payload && Array.isArray(msg.payload.points)) {
    setTimeout(function() {
    updateSharedAreaFromCharts();
    drawStateCanvas(msg.payload.points);
    }, 150);
    }
    };
    
    window.addEventListener('resize', resizeHandler);
    
    scope.$on('$destroy', function() {
    window.removeEventListener('resize', resizeHandler);
    destroy(priceChart);
    destroy(energyChart);
    destroy(controlChart);
    });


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

<style>
.t-ems-hist-template-001 .ems-hist-wrap {
        font-family: Arial;
        font-size: 12px;
        width: 100%;
    }
.t-ems-hist-template-001 .ems-hist-title {
        font-weight: bold;
        font-size: 14px;
        margin-bottom: 4px;
    }
.t-ems-hist-template-001 .ems-hist-sub {
        color: #666;
        margin-bottom: 8px;
    }
.t-ems-hist-template-001 .ems-hist-chart {
        height: 170px;
        margin-bottom: 8px;
    }
.t-ems-hist-template-001 .ems-hist-legend {
        font-size: 11px;
        color: #555;
        line-height: 16px;
        margin-bottom: 6px;
    }
.t-ems-hist-template-001 .ems-state-panel {
        width: 100%;
        height: 309px;
        border: 1px solid #ddd;
        background: #fafafa;
        position: relative;
        overflow: hidden;
        margin-top: 8px;
    }
</style>

