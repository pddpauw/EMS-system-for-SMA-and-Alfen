// Node-RED function node "Validate/store temperature forecast — READ ONLY" (id ems_weather_parse_temp_v1)
// Open-Meteo hourly ambient temperature: forecast only, never hardware control.
// Persists validated hourly UTC timestamps to a single bounded Flow Context object.
// No write when HTTP is invalid: the optimiser's existing conservative baseline remains.
const now=Date.now();
const http=Number(msg.statusCode);
let data=msg.payload;
try { if(typeof data==='string')data=JSON.parse(data); } catch(e) { data=null; }
const h=data&&data.hourly;
const time=h&&h.time;
const values=h&&h.temperature_2m;
const ok=Number.isFinite(http)&&http===200&&
    Array.isArray(time)&&Array.isArray(values)&&time.length===values.length&&
    time.length>=24&&time.length<=384&&
    data.hourly_units?.temperature_2m==='°C';
if(!ok){
    flow.set('ems_temperature_last_failure_v1',{ts:now,httpStatus:msg.statusCode||null,
        reason:'WEATHER_INVALID_HTTP_OR_BODY'});
    node.status({fill:'yellow',shape:'ring',text:'Temperature forecast unavailable; baseline only'});
    return null;
}
const out=[];
for(let i=0;i<time.length;i++){
    // A null Open-Meteo temperature must NOT become 0 C through Number(null).
    // That would silently invent cold weather and increase battery demand.
    const rawTime=time[i],rawTemperature=values[i];
    if(!Number.isFinite(rawTime)||!Number.isFinite(rawTemperature)){
        node.status({fill:'yellow',shape:'ring',text:'Weather missing/non-numeric hourly value'});
        return null;
    }
    const ts=rawTime*1000, c=rawTemperature;
    if(!Number.isFinite(ts)||!Number.isFinite(c)||c<-40||c>50||
       (i>0&&ts-out[out.length-1].ts!==3600000)){
        node.status({fill:'yellow',shape:'ring',text:'Temperature timestamp/value invalid'});
        return null;
    }
    out.push({ts,c});
}
// Require data covering now, not a stale cached forecast from another day.
if(out[0].ts>now+3600000||out[out.length-1].ts<now+18*3600000){
    node.status({fill:'yellow',shape:'ring',text:'Temperature forecast does not cover horizon'});
    return null;
}
flow.set('ems_temperature_forecast_v1',{
    lastSuccessTs:now,source:'Open-Meteo',latitude:Number(env.get('HOME_LAT')),longitude:Number(env.get('HOME_LON')),
    hourly:out,unit:'C',method:'Hourly temperature_2m (forecast, not observation)'
});
flow.set('ems_temperature_last_failure_v1',null);
node.status({fill:'green',shape:'dot',text:'Temperature forecast OK: '+out.length+' hourly points'});
return null;

