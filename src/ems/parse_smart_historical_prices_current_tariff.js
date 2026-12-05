// Node-RED function node "Parse SMART historical prices (current tariff)" (id af33c8e01b400010)
/* One-shot price archive backfill from Energy-Charts (read-only API).
 * NEVER changes live day_price_* variables or EMS decision inputs.
 * Uses identical tariff parameters as 2026-10-23 existing price parser;
 * back-calculated past tariffs therefore assume same CURRENT contract.
 */
const qms=900000;
const fmt=x=>x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const round2=v=>Math.round((v+Number.EPSILON)*100)/100;
if (msg.statusCode && Number(msg.statusCode) !== 200) {
    if (Number(msg.statusCode) === 429) {
        const headers = msg.headers || {};
        const raw = headers["retry-after"] ?? headers["Retry-After"];
        const seconds = Number(raw);
        const deadline = Number.isFinite(seconds) && seconds >= 0
            ? Date.now() + Math.max(60, seconds) * 1000
            : typeof raw === "string" && Number.isFinite(Date.parse(raw))
                ? Date.parse(raw)
                : Date.now() + 3 * 60 * 1000;
        flow.set("energy_charts_cooldown_until_ms",
            Math.max(Number(flow.get("energy_charts_cooldown_until_ms")) || 0,
                     deadline));
    }
    node.warn('SMART price backfill HTTP ' + msg.statusCode);
    return null;
}
let data=msg.payload;
try{if(typeof data==='string')data=JSON.parse(data);}catch(e){node.warn('SMART price backfill bad JSON');return null;}
const raw=(data&&Array.isArray(data.price))?data.price:null;
const times=data&&data.unix_seconds;
if(!raw||!Array.isArray(times)||raw.length!==times.length||raw.length<24){
 node.warn('SMART price backfill missing timestamps/prices');return null;
}
const toSpot=p=>Number(Array.isArray(p)?(p.length>1?p[1]:p[0]):
    p&&typeof p==='object'?(p.price??p.value??p.y):p);
const spots=raw.map(toSpot);
if(spots.some(x=>!finite(x))){node.warn('SMART price backfill invalid spot numbers');return null;}
const days={};
const startMs=new Date(msg.startDate+'T00:00:00').getTime();
const endMs=new Date(new Date(msg.endDate+'T12:00:00').getFullYear(),
    new Date(msg.endDate+'T12:00:00').getMonth(),new Date(msg.endDate+'T12:00:00').getDate()+1).getTime();
for(let i=0;i<times.length;i++){
 const start=Number(times[i])*1000,finish=(i+1<times.length?Number(times[i+1])*1000:endMs);
 const pieces=(finish-start)/qms;
 if(!finite(start)||!Number.isInteger(pieces)||pieces<1||pieces>4||start<startMs||finish>endMs){
   node.warn('SMART backfill timestamp gap/size near record '+i);return null;
 }
 const spot=spots[i];
 const din=0.0131630*100+spot*0.0010190*100;
 const full=(din+(0.0504399+0.0019261+0.0474780+0.0039296187)*100)*1.06;
 const sell=spot*0.0010000*100-0.0130500*100;
 for(let j=0;j<pieces;j++){
  const ts=start+j*qms,local=new Date(ts),date=fmt(local);
  if(!days[date])days[date]={date,dayType:[0,6].includes(local.getDay())?'WEEKEND':'WEEKDAY',
      source:'BACKFILL',slots:[]};
  days[date].slots.push({start_ms:ts,q:local.getHours()*4+Math.floor(local.getMinutes()/15),
      buyC:round2(full),sellC:round2(sell)});
 }
}
const results=[];
for(const day of Object.values(days)){
 const st=new Date(day.date+'T00:00:00').getTime();
 const a=new Date(day.date+'T00:00:00');a.setDate(a.getDate()+1);
 const len=(a.getTime()-st)/qms;
 if(![92,96,100].includes(len)||day.slots.length!==len)continue;
 if(day.slots.every((x,i)=>x.start_ms===st+i*qms))results.push(day);
}
node.status({fill:results.length>=20?'green':'yellow',shape:'dot',
    text:'SMART backfilled '+results.length+' complete dates'});
if(!results.length)return null;
msg.topic='smart_history_backfill';msg.payload=results;
return msg;

