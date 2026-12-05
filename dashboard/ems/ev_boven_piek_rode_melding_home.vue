<!-- Node-RED ui-template node "EV boven piek: rode melding Home" (id d2w_evop_home) -->
<template>
  <div v-if="msg && msg.payload && msg.payload.on" class="evop-home">
    <b>⚠ Laden gaat boven capaciteitstarief-piek</b>
    <span v-if="msg.payload.charging"> · EV {{ msg.payload.kw }} kW</span>
    <span v-if="msg.payload.qkw !== null && msg.payload.qkw !== undefined"> · kwartier {{ msg.payload.qkw }} kW (grens {{ msg.payload.capKw }} kW)</span>
  </div>
</template>
<style>
.evop-home { background:#c62828; color:#fff; border-radius:6px; padding:8px 10px; font-size:14px; text-align:center; margin-bottom:4px; }
</style>
