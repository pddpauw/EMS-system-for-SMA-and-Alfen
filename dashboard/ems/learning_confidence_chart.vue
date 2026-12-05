<!-- Node-RED ui-template node "Learning confidence chart" (id d2w_a99de1ae15d4017f) -->
<template>
<div class="t-a99de1ae15d4017f">
<div style="font-family:Arial;font-size:11px;height:100%;"><div style="font-weight:600;margin-bottom:4px;">Betrouwbaarheid leren — bewaarde echte metingen per kwartier</div><canvas id="emsLearningQualityChart" style="width:100%;height:230px;"></canvas><div style="margin-top:4px;color:#666;">De geleerde mediaan telt vanaf 4 echte metingen. Per kwartier worden er tot 20 (weekdag) en 8 (weekend) bewaard.</div></div>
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


  let chart=null;
  function render(p){
    if(!p || !window.Chart) return; let el=document.getElementById('emsLearningQualityChart'); if(!el)return;
    let threshold=Array(96).fill(4);
    let data={labels:p.labels,datasets:[
      {type:'bar',label:'Metingen weekdag',data:p.home.weekday_retained,backgroundColor:'rgba(46,125,50,.55)',borderWidth:0},
      {type:'bar',label:'Metingen weekend',data:p.home.weekend_retained,backgroundColor:'rgba(239,108,0,.50)',borderWidth:0},
      {type:'line',label:'Leerdrempel',data:threshold,borderColor:'#c62828',backgroundColor:'transparent',pointRadius:0,borderWidth:1.5,borderDash:[5,3],fill:false}
    ]};
    let opts={responsive:true,maintainAspectRatio:false,animation:false,legend:{display:true,labels:{boxWidth:10,fontSize:10}},tooltips:{mode:'index',intersect:false},scales:{xAxes:[{stacked:false,ticks:{maxTicksLimit:12,fontSize:9},gridLines:{display:false}}],yAxes:[{ticks:{beginAtZero:true,stepSize:2,fontSize:9},scaleLabel:{display:true,labelString:'Bewaarde metingen'},gridLines:{color:'rgba(0,0,0,.07)'}}]}};
    if(chart){chart.data=data;chart.options=opts;chart.update(0);}else{chart=new window.Chart(el.getContext('2d'),{type:'bar',data:data,options:opts});}
  }
  scope.$watch('msg',function(m){if(m&&m.payload)setTimeout(function(){render(m.payload);},50);});
  scope.$on('$destroy',function(){if(chart)chart.destroy();chart=null;});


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

