// Node-RED function node "Piekbewaking instellingen (v4.6)" (id v460_peak_set)
// =====================================================================
// v4.6.0 Peak guard settings (Financieel card -> ems_settings, saved to file)
// Input: the card's output (it also forwards its own input: only topic
// 'peak_cfg' is handled). Output: JSON of all settings -> 'save EMS settings'.
// =====================================================================
if (msg.topic !== 'peak_cfg' || !msg.payload || typeof msg.payload !== 'object') return null;
const s = flow.get('ems_settings') || {};
const p = msg.payload;
const before = JSON.stringify([s.peak_enabled, s.peak_cap_kw, s.peak_reserve_soc]);
if (typeof p.peak_enabled === 'boolean') s.peak_enabled = p.peak_enabled;
if (Number.isFinite(Number(p.peak_cap_kw))) s.peak_cap_kw = Math.min(20, Math.max(4, Math.round(Number(p.peak_cap_kw) * 2) / 2));
if (Number.isFinite(Number(p.peak_reserve_soc))) s.peak_reserve_soc = Math.min(50, Math.max(0, Math.round(Number(p.peak_reserve_soc) / 5) * 5));
if (JSON.stringify([s.peak_enabled, s.peak_cap_kw, s.peak_reserve_soc]) === before) return null;
flow.set('ems_settings', s);
node.status({ fill: s.peak_enabled === false ? 'grey' : 'green', shape: 'dot',
    text: (s.peak_enabled === false ? 'uit' : 'aan') + ' · ' + (s.peak_cap_kw || 8) + ' kW · min. reserve ' + (s.peak_reserve_soc ?? 5) + ' %' });
return { payload: JSON.stringify(s) };

