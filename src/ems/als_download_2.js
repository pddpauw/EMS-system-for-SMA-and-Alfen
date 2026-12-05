// Node-RED function node "als download" (id eco_log_dl_ok)
msg.headers = {
    'Content-Type': 'application/x-ndjson; charset=utf-8',
    'Content-Disposition': 'attachment; filename="ecodan_' + msg.ecoDay + '.jsonl"'
};
node.status({ fill: 'green', shape: 'dot', text: msg.ecoDay + ' · ' + Math.round(String(msg.payload).length / 1024) + ' kB' });
return msg;

