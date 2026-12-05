<!-- Node-RED ui-template node "Arduino offline-melding" (id d2w_arduino_alert) -->
<template>
  <div v-if="msg && Array.isArray(msg.payload) && msg.payload.length" class="ard-alert">
    <b>Arduino offline:</b> {{ msg.payload.join(', ') }}
  </div>
</template>
<style>
.ard-alert { background:#fdecea; border:1px solid #e3a5a0; color:#a52a1f; border-radius:6px; padding:6px 10px; font-size:13px; }
</style>
