<!-- Node-RED ui-template node "EMS financial overview" (id d2w_ems_fin_template_001) -->
<template>
<div class="t-ems-fin-template-001">
<div class="fin-card" v-if="msg?.payload?.rows">
  <div class="fin-sub">Bijgewerkt {{ msg?.payload?.updated }} · klik een periode aan</div>

  <table class="fin-strip">
    <tr><th></th><th title="netto kost">kost €</th><th>bespaard €</th><th>c/kWh</th></tr>
    <tr class="p" v-for="(r, $index) in (msg?.payload?.rows || [])" :key="$index" :class="{sel: r?.key === sel}" @click="pick(r.key)">
      <td>{{ r?.label?.replace('Voorbije ', '') }}</td>
      <td :class="r?.view?.strip?.net >= 0 ? 'fin-neg' : 'fin-pos'">{{ e(r?.view?.strip?.net) }}</td>
      <td class="fin-pos">{{ e(r?.view?.strip?.saved) }}</td>
      <td>{{ c(r?.view?.strip?.ck) }}</td>
    </tr>
  </table>

  <div v-for="(r, $index) in ([row()] || [])" :key="$index">
    <div class="fin-note" v-if="r?.span && r?.data?.days_with_data < r?.span" style="margin:0 0 5px 0">
      Gegevens voor {{ r?.data?.days_with_data }} van {{ r?.span }} dagen.</div>

    <div class="fin-block">
      <div class="fin-block-title">1. Energie (kWh)</div>
      <div class="fin-grid2">
        <div class="fin-grp" style="margin-top:0">Van</div>
        <div class="fin-sl">net (afname)</div><div class="fin-n">{{ k(r?.view?.energy?.src?.[0], r) }}</div>
        <div class="fin-sl">zonnepanelen</div><div class="fin-n">{{ k(r?.view?.energy?.src?.[1], r) }}</div>
        <div class="fin-sl">batterij (ontladen)</div><div class="fin-n">{{ k(r?.view?.energy?.src?.[2], r) }}</div>
        <div class="fin-grp">Naar</div>
        <div class="fin-sl">warmtepomp</div><div class="fin-n">{{ k(r?.view?.energy?.use?.[0], r) }}</div>
        <div class="fin-sl">EV-laden</div><div class="fin-n">{{ k(r?.view?.energy?.use?.[1], r) }}</div>
        <div class="fin-sl">overig huis</div><div class="fin-n">{{ k(r?.view?.energy?.use?.[2], r) }}</div>
        <div class="fin-sl">batterij (laden)</div><div class="fin-n">{{ k(r?.view?.energy?.use?.[3], r) }}</div>
        <div class="fin-sl">injectie net</div><div class="fin-n">{{ k(r?.view?.energy?.use?.[4], r) }}</div>
        <div class="fin-rule"></div>
        <div class="fin-b">Totaal (van = naar)</div><div class="fin-n fin-b">{{ k(r?.view?.energy?.total, r) }}</div>
      </div>
      <div class="fin-note" v-if="r?.view?.energy?.partial">Gemeten sinds {{ msg?.payload?.v41_since }}.</div>
    </div>

    <div class="fin-block">
      <div class="fin-block-title">2. Kost</div>
      <div class="fin-grid">
        <div></div><div class="fin-head">€</div><div class="fin-head">kWh</div><div class="fin-head">c/kWh</div>
        <div class="fin-b">Afname net</div><div class="fin-n fin-neg fin-b">{{ e(r?.view?.cost?.imp?.eur) }}</div><div class="fin-n">{{ k(r?.view?.cost?.imp?.kwh, r) }}</div><div class="fin-n">{{ c(r?.view?.cost?.imp?.ck) }}</div>
        <template v-for="(p, pi) in (r?.view?.cost?.parts || [])" :key="'p' + pi">
        <div class="fin-sl">{{ short(p?.l) }}</div>
        <div class="fin-n">{{ e(p?.eur) }}</div><div class="fin-n">{{ k(p?.kwh, r) }}</div><div class="fin-n">{{ c(p?.ck) }}</div>
        </template>
        <div>− injectie net</div><div class="fin-n fin-pos">{{ e(r?.view?.cost?.inc?.eur) }}</div><div class="fin-n">{{ k(r?.view?.cost?.inc?.kwh, r) }}</div><div class="fin-n">{{ c(r?.view?.cost?.inc?.ck) }}</div>
        <div class="fin-rule"></div>
        <div class="fin-b">= Netto stroomkost</div><div class="fin-n fin-b">{{ e(r?.view?.cost?.net) }}</div><div></div><div></div>
        <div>− EV-terugbetaling</div><div class="fin-n fin-pos">{{ e(r?.view?.cost?.reimb?.eur) }}</div><div class="fin-n">{{ k(r?.view?.cost?.reimb?.kwh, r) }}</div><div></div>
        <div class="fin-rule"></div>
        <div class="fin-b">= Netto kost</div><div class="fin-n fin-b" :class="r?.view?.cost?.netAfter >= 0 ? 'fin-neg' : 'fin-pos'">{{ e(r?.view?.cost?.netAfter) }}</div><div></div><div></div>
      </div>
      <div class="fin-note" v-if="hasUn(r)">* deel van vóór {{ msg?.payload?.v41_since }}, toen nog niet per verbruiker gemeten.</div>
    </div>

    <div class="fin-block">
      <div class="fin-block-title">3. Besparingen (schatting)</div>
      <div class="fin-grid">
        <div></div><div class="fin-head">€</div><div class="fin-head">kWh</div><div class="fin-head">c/kWh</div>
        <template v-for="(l, li) in (r?.view?.save?.lines || [])" :key="'l' + li">
        <div>{{ short(l?.l) }}</div>
        <div class="fin-n fin-pos">{{ e(l?.eur) }}</div><div class="fin-n">{{ l?.kwh === null ? '–' : k(l?.kwh, r) }}</div><div class="fin-n">{{ c(l?.ck) }}</div>
        </template>
        <div class="fin-rule"></div>
        <div class="fin-b">Totaal bespaard</div><div class="fin-n fin-b fin-pos">{{ e(r?.view?.save?.total) }}</div><div></div><div></div>
      </div>
      <div class="fin-note">Wat het zonder zonnepanelen, batterij en sturing méér had gekost. Zit al in blok 2.
        <span v-if="r?.view?.save?.partial">Zonnepanelen en warmtepomp sinds {{ msg?.payload?.v4_since }}.</span></div>
    </div>
  </div>
  <div class="fin-block" v-if="pk()">
    <div class="fin-block-title">4. Capaciteitstarief (kwartierpiek)</div>
    <div class="pk-live" v-if="pk()?.live">
      <b>Nu:</b> {{ pkTxt(pk()?.live?.status) }}<span v-if="pk()?.live?.shaveKw > 0"> ({{ kw(pk()?.live?.shaveKw) }} kW)</span><span v-if="pk()?.live?.evMaxKw !== null"> · EV max {{ kw(pk()?.live?.evMaxKw) }} kW</span><br>
      <span v-if="pk()?.live?.needSoc !== null">Batterij nodig voor warm water om {{ pk()?.live?.needAt }}: {{ pk()?.live?.needSoc }} %<br></span>
      Dit kwartier tot nu {{ kw(pk()?.live?.qKwh) }} kWh → verwacht {{ kw(pk()?.live?.qFcKw) }} kW · toegelaten nu {{ kw(pk()?.live?.allowedKw) }} kW
      <span v-if="pk()?.live?.effCapKw > pk()?.capKw + 0.05"><br>Deze maand al {{ kw(pk()?.live?.effCapKw) }} kW gehaald: tot daar kost een kwartier niets extra.</span>
    </div>
    <div class="fin-grid2">
      <div>Piek deze maand</div><div class="fin-n fin-b">{{ kw(pk()?.monthKw) }} kW</div>
      <div class="fin-sl" v-if="pk()?.monthAt">op {{ pk()?.monthAt }}</div><div v-if="pk()?.monthAt"></div>
      <div>Gemiddelde 12 maanden</div><div class="fin-n">{{ kw(pk()?.avg12) }} kW</div>
      <div class="fin-sl">bron: {{ pk()?.avg12Src }}</div><div></div>
      <div>Kost capaciteitstarief / maand</div><div class="fin-n fin-neg">{{ e(pk()?.eurMonth) }} €</div>
      <div class="fin-sl">elke kW minder: −{{ pk()?.eurPerKwMonth?.toFixed(2)?.replace('.', ',') }} €/maand</div><div></div>
    </div>
    <div class="fin-note" style="margin-top:6px">Maandpieken (laatste 13 maanden) · rood gestreept = grens, grijs = 12-maandgemiddelde</div>
    <svg class="pk-svg" viewBox="0 0 300 100" v-for="(ch, $index) in ([pkChart(pk()?.months, pk()?.capKw, pk()?.avg12)] || [])" :key="$index">
      <line v-for="(t, $index) in (ch?.ticks || [])" :key="$index" :x1="(ch?.L)" x2="300" :y1="(t?.y)" :y2="(t?.y)" stroke="#eee" stroke-width="0.5"></line>
      <text v-for="(t, $index) in (ch?.ticks || [])" :key="$index" :x="(ch?.L - 3)" :y="(t?.y + 3)" text-anchor="end">{{ t?.v }}</text>
      <rect v-for="(b, $index) in (ch?.bars || [])" :key="$index" class="bar" :class="{cur: b?.cur, over: b?.over}" :x="(b?.x)" :y="(b?.y)" :width="(b?.w)" :height="(b?.h)" rx="1"><title>{{ b?.tip }}</title></rect>
      <text v-for="(b, $index) in (ch?.bars || [])" :key="$index" :x="(b?.lx)" y="98" text-anchor="middle">{{ b?.lbl }}</text>
      <line v-if="ch?.capY !== null" class="cap" :x1="(ch?.L)" x2="300" :y1="(ch?.capY)" :y2="(ch?.capY)"></line>
      <line v-if="ch?.avgY !== null" class="avg" :x1="(ch?.L)" x2="300" :y1="(ch?.avgY)" :y2="(ch?.avgY)"></line>
    </svg>
    <div class="fin-note">Dagpieken deze maand</div>
    <svg class="pk-svg" viewBox="0 0 300 100" v-for="(ch, $index) in ([pkChart(pk()?.days, pk()?.capKw, null)] || [])" :key="$index">
      <line v-for="(t, $index) in (ch?.ticks || [])" :key="$index" :x1="(ch?.L)" x2="300" :y1="(t?.y)" :y2="(t?.y)" stroke="#eee" stroke-width="0.5"></line>
      <text v-for="(t, $index) in (ch?.ticks || [])" :key="$index" :x="(ch?.L - 3)" :y="(t?.y + 3)" text-anchor="end">{{ t?.v }}</text>
      <rect v-for="(b, $index) in (ch?.bars || [])" :key="$index" class="bar" :class="{over: b?.over}" :x="(b?.x)" :y="(b?.y)" :width="(b?.w)" :height="(b?.h)" rx="1"><title>{{ b?.tip }}</title></rect>
      <text v-for="(b, $index) in (ch?.bars || [])" :key="$index" :x="(b?.lx)" y="98" text-anchor="middle">{{ b?.lbl }}</text>
      <line v-if="ch?.capY !== null" class="cap" :x1="(ch?.L)" x2="300" :y1="(ch?.capY)" :y2="(ch?.capY)"></line>
    </svg>
    <div class="pk-row" style="margin-top:6px"><span class="lbl">Piekbewaking</span>
      <button class="pk-btn" :class="{on: pk()?.enabled}" @click="pkSet({peak_enabled: !pk().enabled})">{{ pk()?.enabled ? 'aan' : 'uit' }}</button></div>
    <div class="pk-row"><span class="lbl">Grens per kwartier</span>
      <button class="pk-btn" @click="pkSet({peak_cap_kw: pk().capKw - 0.5})">−</button><span class="pk-val">{{ kw(pk()?.capKw) }} kW</span>
      <button class="pk-btn" @click="pkSet({peak_cap_kw: pk().capKw + 0.5})">+</button></div>
    <div class="pk-row"><span class="lbl">Minimumreserve thuisbatterij</span>
      <button class="pk-btn" @click="pkSet({peak_reserve_soc: pk().reserveSoc - 5})">−</button><span class="pk-val">{{ pk()?.reserveSoc }} %</span>
      <button class="pk-btn" @click="pkSet({peak_reserve_soc: pk().reserveSoc + 5})">+</button></div>
    <div class="fin-note">Fluvius rekent de hoogste kwartierpiek per maand (gemiddelde van 12 maanden, min. 2,5 kW).
      De grens gaat altijd voor (ook voor de EV). De batterij wordt in de goedkoopste kwartieren geladen voor de volgende warmwaterbeurt; lukt het kwartier dan nog niet, dan pauzeert warm water even tot het volgende kwartier.</div>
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

  
    var KEY = 'ems_fin_period';
    scope.sel = 'd0';
    try { var s = window.localStorage.getItem(KEY); if (s) scope.sel = s; } catch (e) { }
    scope.pick = function (k) { scope.sel = k; try { window.localStorage.setItem(KEY, k); } catch (e) { } };
    scope.row = function () {
      var rows = (scope.msg && scope.msg.payload && scope.msg.payload.rows) || [];
      for (var i = 0; i < rows.length; i++) if (rows[i].key === scope.sel) return rows[i];
      return rows[0];
    };
    scope.e = function (v) { v = Number(v); return isFinite(v) ? v.toFixed(1).replace('.', ',') : '–'; };
    scope.k = function (v, r) {
      v = Number(v); if (!isFinite(v) || v === null) return '–';
      return v.toFixed(r && r.span >= 7 ? 0 : 1).replace('.', ',');
    };
    var SHORT = { 'waarvan warmtepomp': 'warmtepomp', 'waarvan EV-laden': 'EV-laden', 'waarvan batterij laden': 'batterij laden',
      'waarvan overig huis': 'overig huis', 'Zonnepanelen (eigen verbruik)': 'zonnepanelen', 'Batterij (→ huis en → net)': 'batterij',
      'Verschuiving warmtepomp': 'verschuiving WP', 'Vermeden negatieve injectie': 'neg. injectie vermeden' };
    scope.short = function (l) { if (/^niet verdeeld/.test(l)) return 'niet verdeeld *'; return SHORT[l] || l; };
    scope.hasUn = function (r) { var p = r && r.view && r.view.cost && r.view.cost.parts || []; for (var i = 0; i < p.length; i++) if (/^niet verdeeld/.test(p[i].l)) return true; return false; };
    scope.c = function (v) { return (v === null || v === undefined) ? '–' : Number(v).toFixed(1).replace('.', ','); };
    // ---- v4.6.0 capacity tariff ----
    scope.kw = function (v) { v = Number(v); return (v === null || !isFinite(v)) ? '–' : v.toFixed(1).replace('.', ','); };
    scope.pk = function () { return scope.msg && scope.msg.payload && scope.msg.payload.peak; };
    scope.pkSet = function (patch) {
      var p = scope.pk();
      if (p) {   // show the new value at once (the card itself refreshes every minute)
        if ('peak_enabled' in patch) p.enabled = patch.peak_enabled;
        if ('peak_cap_kw' in patch) p.capKw = Math.min(20, Math.max(4, Math.round(patch.peak_cap_kw * 2) / 2));
        if ('peak_reserve_soc' in patch) p.reserveSoc = Math.min(50, Math.max(0, Math.round(patch.peak_reserve_soc / 5) * 5));
      }
      scope.send({ topic: 'peak_cfg', payload: patch });
    };
    var PKTXT = { OK: 'onder de grens', BATTERIJ_ONTLAADT: 'batterij ontlaadt voor capaciteitstarief', EV_BEPERKT: 'EV-laden beperkt', EV_BOVEN_PIEK: 'EV handmatig boven de piek (zelf toegelaten)',
      EV_GEPAUZEERD: 'EV-laden gepauzeerd', VERWARMING_PAUZE: 'verwarming even gepauzeerd', EV_DEADLINE_BOVEN_PIEK: 'EV moet op tijd vol: boven de grens',
      WARMWATER_PAUZE: 'warm water even gepauzeerd (tot volgend kwartier)', UIT: 'uitgeschakeld', GEEN_METING: 'geen netmeting', NEGATIEVE_PRIJS: 'negatieve prijs: niet begrensd' };
    scope.pkTxt = function (s) { return PKTXT[s] || s; };
    // bar chart: x = slots, y = kW; returns bars + y scale for a 300 x 100 viewBox
    scope.pkChart = function (list, capKw, avgKw) {
      var W = 300, H = 100, L = 22, B = 14, T = 6, n = list.length || 1, max = Math.max(capKw || 0, avgKw || 0, 4);
      for (var i = 0; i < list.length; i++) if (list[i].kw > max) max = list[i].kw;
      max = Math.ceil(max / 4) * 4;
      var y = function (v) { return T + (H - T - B) * (1 - v / max); };
      var bw = (W - L) / n, bars = [];
      for (var j = 0; j < list.length; j++) {
        var v = list[j].kw;
        bars.push({ x: L + j * bw + bw * 0.15, w: Math.max(1, bw * 0.7), y: v === null ? y(0) : y(v), h: v === null ? 0 : Math.max(0, y(0) - y(v)),
          over: v !== null && capKw && v > capKw + 0.05 && (list[j].cur || list[j].d), cur: !!list[j].cur, lbl: list[j].label || (list[j].d % 5 === 1 ? String(list[j].d) : ''),
          lx: L + j * bw + bw / 2, tip: (list[j].label || list[j].d) + ': ' + (v === null ? 'geen meting' : scope.kw(v) + ' kW' + (list[j].at ? ' (' + list[j].at + ')' : '')) });
      }
      var ticks = []; for (var t = 0; t <= max; t += max / 4) ticks.push({ v: t, y: y(t) });
      return { bars: bars, ticks: ticks, capY: capKw ? y(capKw) : null, avgY: avgKw ? y(avgKw) : null, L: L, W: W, base: y(0) };
    };
  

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
.t-ems-fin-template-001 .fin-card { font-size: 12px; width: 100%; }
.t-ems-fin-template-001 .fin-sub { color: #888; font-size: 11px; margin-bottom: 6px; }
.t-ems-fin-template-001 .fin-strip { width: 100%; border-collapse: collapse; margin-bottom: 8px; table-layout: fixed; font-size: 12px; }
.t-ems-fin-template-001 .fin-strip th { font-weight: normal; color: #888; font-size: 11px; text-align: right; padding: 2px 3px; }
.t-ems-fin-template-001 .fin-strip td { text-align: right; padding: 4px 3px; border-top: 1px solid #eee; font-variant-numeric: tabular-nums; white-space: nowrap; }
.t-ems-fin-template-001 .fin-strip th:first-child, .t-ems-fin-template-001 .fin-strip td:first-child { text-align: left; width: 30%; }
.t-ems-fin-template-001 .fin-strip tr.p { cursor: pointer; }
.t-ems-fin-template-001 .fin-strip tr.p:hover td { background: rgba(0, 148, 206, 0.06); }
.t-ems-fin-template-001 .fin-strip tr.sel td { background: rgba(0, 148, 206, 0.14); color: #006a94; font-weight: bold; }
.t-ems-fin-template-001 .fin-block { border: 1px solid #eee; border-radius: 6px; padding: 6px 7px; margin-bottom: 7px; background: #fff; }
.t-ems-fin-template-001 .fin-block-title { font-weight: bold; font-size: 13px; margin-bottom: 4px; color: #0094CE; }
.t-ems-fin-template-001 .fin-grid { display: grid; grid-template-columns: minmax(0, 1fr) 42px 40px 34px; column-gap: 5px; row-gap: 1px; align-items: baseline; }
.t-ems-fin-template-001 .fin-grid2 { display: grid; grid-template-columns: minmax(0, 1fr) 46px; column-gap: 5px; row-gap: 1px; align-items: baseline; }
.t-ems-fin-template-001 .fin-grid > div, .t-ems-fin-template-001 .fin-grid2 > div { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.t-ems-fin-template-001 .fin-head { color: #888; font-size: 11px; text-align: right; }
.t-ems-fin-template-001 .fin-sl { padding-left: 8px; color: #555; }
.t-ems-fin-template-001 .fin-grp { grid-column: 1 / -1; color: #888; font-size: 11px; margin-top: 3px; }
.t-ems-fin-template-001 .fin-rule { grid-column: 1 / -1; border-top: 1px solid #ccc; margin: 2px 0 1px 0; height: 0; }
.t-ems-fin-template-001 .fin-n { text-align: right; font-variant-numeric: tabular-nums; }
.t-ems-fin-template-001 .fin-b { font-weight: bold; }
.t-ems-fin-template-001 .fin-neg { color: #b71c1c; }
.t-ems-fin-template-001 .fin-pos { color: #1b5e20; }
.t-ems-fin-template-001 .fin-note { color: #888; font-size: 11px; margin-top: 4px; line-height: 1.3; }
.t-ems-fin-template-001 .pk-row { display: flex; align-items: center; gap: 6px; margin: 3px 0; flex-wrap: wrap; }
.t-ems-fin-template-001 .pk-row .lbl { flex: 1 1 auto; color: #555; }
.t-ems-fin-template-001 .pk-btn { border: 1px solid #0094CE; background: #fff; color: #0094CE; border-radius: 4px; padding: 1px 8px; cursor: pointer; font-size: 12px; min-width: 26px; }
.t-ems-fin-template-001 .pk-btn.on { background: #0094CE; color: #fff; }
.t-ems-fin-template-001 .pk-val { min-width: 52px; text-align: center; font-weight: bold; font-variant-numeric: tabular-nums; }
.t-ems-fin-template-001 .pk-live { background: rgba(0, 148, 206, 0.07); border-radius: 4px; padding: 4px 6px; margin: 4px 0; line-height: 1.35; }
.t-ems-fin-template-001 .pk-svg { width: 100%; height: auto; display: block; }
.t-ems-fin-template-001 .pk-svg text { font-size: 8px; fill: #888; }
.t-ems-fin-template-001 .pk-svg .bar { fill: #0094CE; }
.t-ems-fin-template-001 .pk-svg .bar.cur { fill: #006a94; }
.t-ems-fin-template-001 .pk-svg .bar.over { fill: #c62828; }
.t-ems-fin-template-001 .pk-svg .cap { stroke: #c62828; stroke-dasharray: 3 2; stroke-width: 1; }
.t-ems-fin-template-001 .pk-svg .avg { stroke: #555; stroke-width: 1; }
</style>

