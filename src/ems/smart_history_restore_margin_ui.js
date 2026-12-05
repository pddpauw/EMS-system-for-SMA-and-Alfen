// Node-RED function node "SMART history restore + margin UI" (id af33c8e01b40000c)
/* Read-only SMART archive restore. Does not touch live EMS settings. */
const raw=msg.payload;
try{
 const a=typeof raw==='string'?JSON.parse(raw):raw;
 if(a&&Array.isArray(a.days)&&a.version===1){
    // Bounded in-memory archive; only valid day objects retained.
    a.days=a.days.filter(d=>d&&typeof d.date==='string'&&Array.isArray(d.slots)).slice(-120);
    flow.set('smart_price_history_v32',a);
    const margin=Number(a.marginC);
    if(Number.isFinite(margin))flow.set('smart_min_net_saving_c',Math.max(0,Math.min(20,margin)));
    node.status({fill:'green',shape:'dot',text:'SMART archive restored '+a.days.length+' days'});
 }
}catch(e){node.warn('SMART history file missing/invalid: starting fresh. '+e.message);}
const current=flow.get('smart_min_net_saving_c');
const settings=flow.get('ems_settings')||{};
const fallback=Number.isFinite(Number(settings.winter_battery_delta))?Number(settings.winter_battery_delta):9;
return [{payload:typeof current==='number'?current:fallback}, {payload:'restore',topic:'smart_history_restore'}];

