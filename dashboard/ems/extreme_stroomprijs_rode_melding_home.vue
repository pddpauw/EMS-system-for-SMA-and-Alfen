<!-- Node-RED ui-template node "Extreme stroomprijs: rode melding Home" (id d2w_xp_home) -->
<template>
  <div v-if="msg && msg.payload && msg.payload.on" class="xp-home">
    <b>⚠ {{ msg.payload.text }}</b>
    <div class="xp-sub">Vermijd wasmachine, droogkast, vaatwasser en oven in die uren. De batterij wordt vooraf volgeladen; warm water en verwarming zijn aangepast.</div>
  </div>
</template>
<style>
.xp-home { background:#d64541; color:#fff; border-radius:6px; padding:8px 10px; font-size:14px; margin-bottom:4px; }
.xp-home .xp-sub { font-size:12px; margin-top:3px; }
</style>
