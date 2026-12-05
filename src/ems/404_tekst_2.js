// Node-RED function node "404-tekst" (id eco_log_dl_err)
msg.statusCode = 404;
msg.headers = { 'Content-Type': 'text/plain; charset=utf-8' };
msg.payload = 'Geen Ecodan-log voor ' + (msg.ecoDay || '?') + ' (nog niets gelogd, of al opgeruimd).';
return msg;

