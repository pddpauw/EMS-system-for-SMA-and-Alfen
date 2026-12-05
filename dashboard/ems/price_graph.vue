<!-- Node-RED ui-template node "price graph" (id d2w_019466acde8b7997) -->
<template>
<div class="t-019466acde8b7997">
<!-- ===================================================== -->
<!-- ELECTRICITY PRICE GRAPH — DST SAFE                     -->
<!-- Compatible with Chart.js 2.9.4                         -->
<!-- ===================================================== -->



<div style="
    height:300px;
    position:relative;
    overflow:hidden;
">

    <!-- DAY HEADERS -->
    <div id="v3PriceDayHeader" style="
        position:absolute;
        top:0;
        left:45px;
        height:26px;
        display:flex;
        overflow:hidden;
        font:bold 12px Arial;
        color:white;
        text-align:center;
        line-height:26px;
    ">

        <div style="
            background:rgba(255,99,132,1);
            overflow:hidden;
        ">
            gisteren
        </div>

        <div style="
            background:rgba(54,162,235,1);
            overflow:hidden;
        ">
            vandaag
        </div>

        <div style="
            background:rgba(75,192,192,1);
            overflow:hidden;
        ">
            morgen
        </div>

    </div>


    <!-- PRICE CHART -->
    <div style="
        position:absolute;
        top:29px;
        bottom:0;
        left:0;
        right:0;
    ">

        <canvas id="v3PriceChart"></canvas>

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


    

    "use strict";

    let chart = null;
    let latest = null;

    const canvas =
        document.getElementById("v3PriceChart");

    const header =
        document.getElementById("v3PriceDayHeader");

    // v4.10.1: fit the chart box to the dashboard widget (Dashboard 1): no scrollbar and
    // readable hours, whatever the widget height. The new dashboard has no md-card -> no-op.
    const fitBox = canvas && canvas.parentElement ? canvas.parentElement.parentElement : null;
    function fitToCard() {
        const card = fitBox && fitBox.closest ? fitBox.closest("md-card") : null;
        if (!card) return;
        const cs = getComputedStyle(card);
        const h = card.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0) - 2;
        card.style.overflow = "hidden";
        if (h > 80 && Math.abs(fitBox.clientHeight - h) > 1) fitBox.style.height = h + "px";
    }
    fitToCard();
    setTimeout(fitToCard, 300);
    setTimeout(fitToCard, 1500);
    window.addEventListener("resize", fitToCard);
    if (scope && typeof scope.$on === "function") scope.$on("$destroy", function () { window.removeEventListener("resize", fitToCard); });


    // =====================================================
    // 1. ALIGN DAY HEADERS WITH ACTUAL CHART POSITIONS
    // =====================================================
    //
    // The day widths are calculated using the actual
    // window.Chart.js plotting area.
    //
    // This supports different day lengths:
    //
    // 92 quarters: 23 hours
    // 96 quarters: 24 hours
    // 100 quarters: 25 hours
    //
    // =====================================================

    function syncHeader(c) {

        if (
            !latest ||
            !header ||
            !c.chartArea
        ) {
            return;
        }

        const starts = latest.dayStarts;

        if (
            !Array.isArray(starts) ||
            starts.length !== 3
        ) {
            return;
        }

        const n = latest.labels.length;

        const axis =
            c.scales["x-axis-0"];

        if (!axis || n < 2) {
            return;
        }

        const area = c.chartArea;


        // Find the boundary between two physical
        // quarter-hours.

        const split = function(i) {

            if (i <= 0) {
                return area.left;
            }

            if (i >= n) {
                return area.right;
            }

            return (
                axis.getPixelForTick(i - 1) +
                axis.getPixelForTick(i)
            ) / 2;

        };


        // Physical boundaries of the three days.

        const edges = [

            area.left,

            split(starts[1]),

            split(starts[2]),

            area.right

        ];


        // Align the full header with the plot area.

        header.style.left =
            area.left + "px";

        header.style.width =
            (area.right - area.left) + "px";


        // Set the actual width of each day.

        for (let i = 0; i < 3; i++) {

            const width = Math.max(
                0,
                edges[i + 1] - edges[i]
            );

            header.children[i].style.flex =
                "0 0 " + width + "px";

        }

    }


    // =====================================================
    // 2. AUTOMATIC Y-AXIS RANGE
    // =====================================================
    //
    // The existing chart used:
    //
    // min: -50
    // max: 40
    //
    // This could hide prices above 40 c€/kWh.
    //
    // We now calculate the range from the real
    // electricity-price data.
    //
    // =====================================================

    function yRange(datasets) {

        let min = Infinity;
        let max = -Infinity;


        datasets.forEach(function(ds) {

            (ds.data || []).forEach(function(v) {

                if (
                    typeof v === "number" &&
                    Number.isFinite(v)
                ) {

                    min = Math.min(min, v);

                    max = Math.max(max, v);

                }

            });

        });


        // Fallback when no valid prices are available.

        if (!Number.isFinite(min)) {

            return {
                min: -10,
                max: 40
            };

        }


        // Add 10% margin, with at least 3 c€/kWh.

        const pad = Math.max(
            3,
            (max - min) * 0.10
        );


        // Round axis limits to multiples of 5.

        const low =
            Math.floor((min - pad) / 5) * 5;

        const high = Math.max(

            low + 10,

            Math.ceil((max + pad) / 5) * 5

        );


        return {
            min: low,
            max: high
        };

    }


    // =====================================================
    // v3.4.16: CURRENT-TIME MARKER
    // =====================================================
    // Red vertical line at the current time + light band over the
    // current quarter (replaces the larger red dot).

    function nowPos(c) {
        const p = latest;
        if (!p || !(p.currentIndex >= 0) || !c.chartArea) return null;
        const axis = c.scales["x-axis-0"];
        if (!axis) return null;
        const i = p.currentIndex;
        const n = (p.labels || []).length;
        if (i >= n) return null;
        const x0 = axis.getPixelForTick(i);
        const x1 = i + 1 < n ? axis.getPixelForTick(i + 1) : c.chartArea.right;
        const fr = Math.max(0, Math.min(1, Number(p.nowFrac) || 0));
        return { x0: x0, x1: x1, x: x0 + fr * (x1 - x0) };
    }

    const nowMarker = {
        beforeDatasetsDraw: function(c) {
            const m = nowPos(c);
            if (!m) return;
            const a = c.chartArea;
            const left = Math.min(m.x0, m.x - 3);
            const right = Math.max(m.x1, m.x + 3);
            c.ctx.save();
            c.ctx.fillStyle = "rgba(255, 0, 0, 0.12)";
            c.ctx.fillRect(left, a.top, right - left, a.bottom - a.top);
            c.ctx.restore();
        },
        afterDatasetsDraw: function(c) {
            const m = nowPos(c);
            if (!m) return;
            const a = c.chartArea;
            const ctx = c.ctx;
            ctx.save();
            ctx.strokeStyle = "rgba(220, 0, 0, 0.9)";
            ctx.lineWidth = 1.5;
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.moveTo(m.x, a.top);
            ctx.lineTo(m.x, a.bottom);
            ctx.stroke();
            ctx.fillStyle = "rgba(220, 0, 0, 0.9)";
            ctx.font = "bold 10px Arial";
            ctx.textAlign = "center";
            ctx.textBaseline = "top";
            ctx.fillText("nu", Math.min(a.right - 8, Math.max(a.left + 8, m.x)), a.top + 1);
            ctx.restore();
        }
    };


    // =====================================================
    // 3. RECEIVE GRAPH DATA FROM NODE-RED
    // =====================================================

    scope.$watch("msg", function(msg) {

        const p =
            msg && msg.payload;


        if (
            !p ||
            !Array.isArray(p.labels) ||
            !Array.isArray(p.datasets) ||
            !canvas ||
            !window.Chart
        ) {
            return;
        }


        latest = p;


        // =================================================
        // 4. BUILD DST-SAFE VERTICAL GRID LINES
        // =================================================
        //
        // Use the positions calculated by:
        //
        // Build price graph payload
        //
        // Also draw lines at the day boundaries.
        //
        // =================================================

        const marks = new Set(

            (p.gridPositions || []).concat(

                (p.dayStarts || []).slice(1)

            )

        );


        const gridColors = p.labels.map(
            function(_, i) {

                return marks.has(i)

                    ? "rgba(90,90,90,0.45)"

                    : "rgba(0,0,0,0)";

            }
        );


        const gridWidths = p.labels.map(
            function(_, i) {

                return marks.has(i) ? 1 : 0;

            }
        );


        // =================================================
        // 5. CALCULATE DYNAMIC Y-AXIS
        // =================================================

        const range =
            yRange(p.datasets);


        // =================================================
        // 6. CREATE CHART ON FIRST MESSAGE
        // =================================================

        if (!chart) {

            chart = new window.Chart(

                canvas.getContext("2d"),

                {

                    type: "line",

                    data: {

                        labels: p.labels,

                        datasets: p.datasets

                    },


                    // Recalculate the day headers
                    // whenever window.Chart.js lays out the chart.

                    plugins: [

                        {
                            afterLayout: syncHeader
                        },

                        nowMarker

                    ],


                    options: {

                        responsive: true,

                        maintainAspectRatio: false,


                        // Avoid unnecessary animations.

                        animation: {
                            duration: 0
                        },


                        legend: {
                            display: false
                        },


                        // Show prices in c€/kWh.

                        tooltips: {

                            enabled: true,

                            callbacks: {

                                label: function(item, data) {

                                    return (

                                        data.datasets[
                                            item.datasetIndex
                                        ].label +

                                        ": " +

                                        Number(
                                            item.yLabel
                                        ).toFixed(2) +

                                        " c€/kWh"

                                    );

                                }

                            }

                        },


                        layout: {

                            padding: {

                                top: 5,

                                bottom: 20

                            }

                        },


                        // =================================
                        // X-AXIS
                        // =================================

                        scales: {

                            xAxes: [

                                {

                                    ticks: {

                                        display: true,

                                        autoSkip: false,

                                        maxRotation: 90,

                                        minRotation: 90,

                                        fontSize: 10,

                                        fontColor: "#000",

                                        callback: function(value) {

                                            return value || "";

                                        }

                                    },


                                    gridLines: {

                                        drawTicks: false,

                                        color: gridColors,

                                        lineWidth: gridWidths,

                                        zeroLineColor:
                                            "rgba(90,90,90,0.45)"

                                    }

                                }

                            ],


                            // =============================
                            // Y-AXIS
                            // =============================

                            yAxes: [

                                {

                                    ticks: {

                                        fontColor: "#000",

                                        min: range.min,

                                        max: range.max

                                    },


                                    gridLines: {

                                        color:
                                            "rgba(120,120,120,0.25)",

                                        zeroLineColor:
                                            "rgba(0,0,0,0.35)"

                                    }

                                }

                            ]

                        }

                    }

                }

            );

        }


        // =================================================
        // 7. UPDATE EXISTING CHART
        // =================================================
        //
        // IMPORTANT:
        //
        // Do NOT destroy and recreate the chart for
        // every electricity-price update.
        //
        // Reusing the chart reduces memory allocations.
        //
        // =================================================

        else {

            chart.data.labels =
                p.labels;

            chart.data.datasets =
                p.datasets;


            // Update vertical grid positions.

            chart.options.scales.xAxes[0]
                .gridLines.color =
                gridColors;

            chart.options.scales.xAxes[0]
                .gridLines.lineWidth =
                gridWidths;


            // Update Y-axis range.

            chart.options.scales.yAxes[0]
                .ticks.min =
                range.min;

            chart.options.scales.yAxes[0]
                .ticks.max =
                range.max;


            // Update without animation.

            chart.update(0);

        }

    });


    // =====================================================
    // 8. CLEAN UP WHEN DASHBOARD IS DESTROYED
    // =====================================================
    //
    // Prevent window.Chart.js instances from remaining in memory
    // after this dashboard component is removed.
    //
    // =====================================================

    scope.$on("$destroy", function() {

        if (chart) {

            chart.destroy();

            chart = null;

        }

    });





        };
        if (!true) s.__init();
        
        return s;
    },
    mounted() {
        const d = this.$data;
        this.d2bind();
        if (true) d.__init();   // this controller looks up its DOM elements when it starts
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

