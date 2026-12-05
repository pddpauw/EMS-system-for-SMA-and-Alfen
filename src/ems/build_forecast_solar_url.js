// Node-RED function node "Build Forecast.Solar URL" (id 578a4553256f4974)
// Forecast.Solar configuration.
// IMPORTANT: update these values for your PV installation.
// Forecast.Solar convention: azimuth 0 = south, -90 = east, 90 = west.
const LAT = Number(env.get('HOME_LAT'));   // uit ems_geheim.json
const LON = Number(env.get('HOME_LON'));   // uit ems_geheim.json
const DECLINATION = 35;     // panel tilt in degrees
const AZIMUTH = 0;          // 0=south, -90=east, 90=west
const KWP = 17.0;           // installed PV peak power in kWp

msg.url = `https://api.forecast.solar/estimate/${LAT}/${LON}/${DECLINATION}/${AZIMUTH}/${KWP}`;
msg.method = 'GET';
msg.payload = null;
return msg;
