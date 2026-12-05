// Node-RED function node "Restore EMS learning profile" (id ems_learn_restore_fn_001)
try {
    let profile = JSON.parse(msg.payload);

    if (profile && typeof profile === 'object') {
        flow.set('ems_learning_profile', profile);
        flow.set('ems_learning_restored_ts', Date.now());
    }

    return null;

} catch (e) {
    return null;
}
