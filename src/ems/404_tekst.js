// Node-RED function node "404-tekst" (id ems343_dl_err)
msg.statusCode = 404;
msg.headers = { 'Content-Type': 'text/plain; charset=utf-8' };
msg.payload = 'Geen logbestand voor week ' + (msg.emsWeek || '?') + ' (nog niets gelogd, of de week is al opgeruimd).';
return msg;

