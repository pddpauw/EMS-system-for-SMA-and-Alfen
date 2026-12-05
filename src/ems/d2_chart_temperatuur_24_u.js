// Node-RED function node "D2 chart: Temperatuur (24 u)" (id d2a_klim_bureau_chart_v1)
// Dashboard 1 -> 2: a message without topic has no series in D2 (nothing is drawn):
// give it the chart's own name; numeric text -> number.
if (msg.topic === undefined || msg.topic === null || msg.topic === '') msg.topic = "Temperatuur (24 u)";
if (typeof msg.payload === 'string' && msg.payload.trim() !== '' && isFinite(Number(msg.payload))) msg.payload = Number(msg.payload);
// the old chart also accepted a complete history
// [{series:[..], data:[[{x,y}..]..], labels:[..]}]; D2 wants points {x,y} per series (topic).
const a = msg.payload;
if (Array.isArray(a) && a.length && a[0] && Array.isArray(a[0].series)) {
    const d = a[0], out = [{ payload: [] }];          // empty array = clear the chart
    d.series.forEach((s, i) => {
        const pts = (d.data && d.data[i] || []).map(p => (p && typeof p === 'object')
            ? { x: typeof p.x === 'string' ? Date.parse(p.x) : p.x, y: p.y } : null).filter(Boolean);
        if (pts.length) out.push({ topic: String(s), payload: pts });
    });
    return [out];
}
return msg;
