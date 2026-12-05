// Node-RED function node "als download" (id v460_logs_ok)
// v4.6.0: all logs of the last 30 days as one .tar.gz download
const d = new Date(), pad = n => String(n).padStart(2, '0');
const name = 'ems_logs_' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '.tar.gz';
msg.headers = { 'Content-Type': 'application/gzip', 'Content-Disposition': 'attachment; filename="' + name + '"' };
node.status({ fill: 'green', shape: 'dot', text: name + ' · ' + Math.round((msg.payload ? msg.payload.length : 0) / 1024) + ' kB' });
return msg;

