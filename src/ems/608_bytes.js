// Node-RED function node "= 608 Bytes" (id 5b0f264f97a6b162)
// Only allow standard 608-byte or extended 612-byte SMA telemetry packets
if (msg.payload.length === 608 || msg.payload.length === 612) {
    return msg;
}
// Throw away discovery pings and tiny background packets safely
return null; 
