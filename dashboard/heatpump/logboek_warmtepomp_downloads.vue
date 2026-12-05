<!-- Node-RED ui-template node "Logboek (warmtepomp + downloads)" (id d2w_logboek) -->
<template>
<div class="lgb">
  <h4>Warmtepomp</h4>
  <div v-if="!d" class="dim">Wachten op gegevens van de warmtepomp…</div>
  <div v-else class="log">
    <div v-for="(l, i) in (d?.writer?.fail || [])" :key="'f' + i" class="bad">mislukt: {{ l }}</div>
    <div v-if="d?.writer?.pending">wacht op bevestiging: {{ d?.writer?.pending }}</div>
    <div v-for="(l, i) in (d?.log || [])" :key="'l' + i">{{ l }}</div>
    <div v-if="!(d?.log || []).length" class="dim">Nog geen meldingen.</div>
  </div>
  <h4>Downloaden</h4>
  <a class="btn" href="/ems-logs" download>Alle logboeken (30 dagen)</a>
  <div class="dim">Warmtepomp (per dag) en EMS-incidenten/fouten (per week), als .tar.gz</div>
  <div class="links">
    <div>Warmtepomp: <a href="/ecodan-log" target="_blank">vandaag</a> · <a href="/ecodan-log?dag=gisteren" target="_blank">gisteren</a></div>
    <div>EMS-incidenten: <a href="/ems-log" target="_blank">deze week</a> · <a href="/ems-log?week=vorige" target="_blank">vorige week</a></div>
    <div>EMS-gegevens: <a href="/ems-export" target="_blank">momentopname</a></div>
  </div>
</div>
</template>

<script>
export default {
    // Dashboard 2.0 (v13): heat-pump log + download links, page Instellingen.
    // Same message as the heat-pump card (planner output, topic 'wp'); other topics are ignored.
    data() { return { d: null }; },
    watch: {
        msg: { handler: function (m) { if (m && m.topic === 'wp' && m.payload) this.d = m.payload; }, deep: false }
    },
    mounted() {
        const m = this.msg;
        if (m && m.topic === 'wp' && m.payload) this.d = m.payload;
    }
};
</script>

<style>
.lgb { font-size:12px; line-height:1.35; width:100%; }
.lgb h4 { margin:4px 0 5px; font-size:13px; font-weight:bold; color:#0094CE; }
.lgb h4 + .log, .lgb h4 + .dim { margin-bottom:6px; }
.lgb .log { max-height:170px; overflow:auto; font-family:monospace; font-size:11px; background:#f6f7f9; border-radius:4px; padding:4px 6px; margin-bottom:8px; }
.lgb .bad { color:#d64541; }
.lgb .dim { color:#888; font-size:11px; }
.lgb .btn { display:inline-block; border:1px solid #0094CE; color:#0094CE; border-radius:4px; padding:3px 10px; text-decoration:none; margin-bottom:2px; }
.lgb .btn:hover { background:#0094CE; color:#fff; }
.lgb .links { margin-top:8px; }
.lgb .links a { color:#0094CE; }
</style>

