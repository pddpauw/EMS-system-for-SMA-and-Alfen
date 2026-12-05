// Node-RED function node "gelukt?" (id v460_logs_chk)
// v4.6.0: exec finished -> read the archive, or report the error to the browser
const rc = msg.payload && typeof msg.payload === 'object' ? msg.payload : { code: msg.payload };
if (Number(rc.code) === 0) { msg.filename = '/tmp/ems_logs_30d.tar.gz'; return [msg, null]; }
msg.statusCode = 500;
msg.headers = { 'Content-Type': 'text/plain; charset=utf-8' };
msg.payload = 'Logboeken bundelen mislukt (code ' + rc.code + '): ' + String(rc.message || '').slice(0, 300);
node.status({ fill: 'red', shape: 'ring', text: 'fout ' + rc.code });
return [null, msg];

