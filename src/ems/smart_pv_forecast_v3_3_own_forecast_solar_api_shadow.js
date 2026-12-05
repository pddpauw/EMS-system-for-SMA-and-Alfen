// Node-RED function node "SMART PV forecast v3.3 — own Forecast.Solar API (SHADOW)" (id af33c8e01b400001)
// HTTP ERROR GUARD (v2026-10-29)
// A failed HTTP request may put an error string in msg.payload.
// Avoid treating this as a JSON response. Preserve last valid forecast
// and timestamp: existing freshness checks decide when it expires.
const _status = Number(msg.statusCode);
const _httpBad = Number.isFinite(_status) && _status >= 400;
// v4.10.5: every non-JSON text is an error (also "TimeoutError: ...", "no response
// from server"), not only RequestError/Error (4/12: parse warnings every hour).
const _payloadText = typeof msg.payload === 'string' ? msg.payload.trim() : null;
const _payloadError = _payloadText !== null &&
    !(_payloadText.startsWith('{') || _payloadText.startsWith('['));
const _exceptionText = msg.error &&
    (msg.error.message || String(msg.error));
if (_httpBad || _payloadError || _exceptionText) {
    const _reason = _exceptionText ||
        (_httpBad ? `HTTP ${_status}` : String(msg.payload).slice(0, 180));
    node.status({fill:'yellow', shape:'ring', text:'Forecast HTTP error (last valid kept)'});
    flow.set('smart_pv_last_http_error', {
        ts: Date.now(),
        reason: String(_reason).slice(0, 180)
    });
    return null;
}

/* SMART PV HTTP TAP v3.3 — SHADOW ONLY
 * A standalone hourly SMART forecast request feeds this node.
 * Existing PV forecast and live EMS wiring remain unchanged.
 * Read-only: never modifies existing forecast/EMS actuator context keys.
 * Builds both today and tomorrow using at most 1 hour short-gap interpolation.
 * Never carries a last nonzero power forecast through the night.
 */
const now=Date.now(),d=new Date(now);
const dateKey=x=>x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');
let data=msg.payload;
if(typeof data==='string'){
    try{data=JSON.parse(data);}catch(e){node.status({fill:'yellow',shape:'ring',text:'invalid JSON (last valid kept)'});return null;}   // v4.10.5: warning comes from Parse/store
}
const watts=data&&data.result&&data.result.watts||data&&data.watts;
if(!watts||typeof watts!=='object'){node.warn('SMART PV tap: missing watts');return null;}
for(const offset of [0,1]){
    const label=offset===0?'today':'tomorrow';
    const date=dateKey(new Date(d.getFullYear(),d.getMonth(),d.getDate()+offset));
    const sums=Array(96).fill(0),counts=Array(96).fill(0);
    for(const [key,value] of Object.entries(watts)){
        const ts=new Date(key.replace(' ','T'));
        const v=Number(value);
        if(!Number.isFinite(ts.getTime())||dateKey(ts)!==date||!Number.isFinite(v)||v<0)continue;
        const q=ts.getHours()*4+Math.floor(ts.getMinutes()/15);
        if(q>=0&&q<96){sums[q]+=v;counts[q]++;}
    }
    const observed=counts.filter(x=>x>0).length;
    // Reconstruct only short sparse-data gaps, not long tail gaps.
    // Preserve genuine zero-power samples.
    const anchors=counts.map((c,i)=>c>0?sums[i]/c:null);
    const arr=anchors.slice();
    for(let i=0;i<96;i++){
        if(anchors[i]!==null)continue;
        // Search ORIGINAL observations only, never a previously filled value.
        let prev=i-1;while(prev>=0&&anchors[prev]===null)prev--;
        let next=i+1;while(next<96&&anchors[next]===null)next++;
        if(prev>=0&&next<96&&next-prev<=5){
            arr[i]=anchors[prev]+(anchors[next]-anchors[prev])*(i-prev)/(next-prev);
        }else arr[i]=0;
    }
    // Fewer than four dated points is insufficient to derive a daily profile.
    const valid=observed>=4;
    flow.set('smart_pv_'+label+'_valid',valid);
    flow.set('smart_pv_'+label+'_date',valid?date:null);
    flow.set('smart_pv_'+label+'_ts',valid?now:0);
    flow.set('smart_pv_'+label+'_observed_points',observed);
    flow.set('smart_pv_'+label+'_w',valid?arr.map(x=>Math.round(Math.max(0,x))):[]);
}
node.status({fill:flow.get('smart_pv_today_valid')?'green':'yellow',shape:'dot',
    text:'SMART PV today '+flow.get('smart_pv_today_observed_points')+
         ' / tomorrow '+flow.get('smart_pv_tomorrow_observed_points')+' points'});
return {topic:'smart_pv_refreshed',payload:true};


