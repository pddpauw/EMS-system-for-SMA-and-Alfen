// Node-RED function node "als download" (id ems343_dl_ok)
msg.headers = {
    'Content-Type': 'application/x-ndjson; charset=utf-8',
    'Content-Disposition': 'attachment; filename="ems_incidents_' + msg.emsWeek + '.jsonl"'
};
node.status({ fill: 'green', shape: 'dot', text: msg.emsWeek + ' · ' + Math.round(String(msg.payload).length / 1024) + ' kB' });
return msg;

