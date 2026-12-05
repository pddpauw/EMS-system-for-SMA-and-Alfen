// Node-RED function node "Restore EMS financial history" (id ems_fin_restore_001)
try {
    let data = JSON.parse(msg.payload);
    if (!data || typeof data !== 'object') return null;
    if (!data.days || typeof data.days !== 'object') data.days = {};
    flow.set('ems_financial_history', data);
    return null;
} catch(e) {
    return null;
}
