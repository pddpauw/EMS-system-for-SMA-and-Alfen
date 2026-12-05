// Node-RED function node "Calculations" (id 32422050e4a54c9c)
// gesamt
var P_bez = msg.payload.P_bez;
P_bez = parseInt(P_bez.toFixed(1));
var P_bez2 = parseInt(P_bez.toFixed(0));
var P_ein = msg.payload.P_ein;
P_ein = parseInt(P_ein.toFixed(1));
var P_ein2 = parseInt(P_ein.toFixed(0));
var Q_ind = msg.payload.Q_ind;
var Q_kap = msg.payload.Q_kap;
var Q;
if (Q_ind > 0 && Q_kap == 0) {
    Q = Q_ind * (-1);
} else {
    Q = Q_kap;
}
Q = parseInt(Q.toFixed(0));
var cos_phi = msg.payload.cos_phi;
cos_phi = parseFloat(cos_phi.toFixed(2));
var Hz = msg.payload.Hz;
Hz = parseInt(Hz.toFixed(3));
// L1
var P1_bez = msg.payload.P1_bez;
P1_bez = parseInt(P1_bez.toFixed(1));
var Q1_ind = msg.payload.Q1_ind;
var Q1_kap = msg.payload.Q1_kap;
var Q1;
if (Q1_ind > 0 && Q1_kap == 0) {
    Q1 = Q1_ind * (-1);
} else {
    Q1 = Q1_kap;
}
Q1 = parseInt(Q1.toFixed(0));
var U1 = msg.payload.U1;
U1 = parseInt(U1.toFixed(2));
flow.set("U1", U1);
var cos_phi1 = msg.payload.cos_phi1;
cos_phi1 = parseFloat(cos_phi1.toFixed(2));
// L2
var P2_bez = msg.payload.P2_bez;
P2_bez = parseInt(P2_bez.toFixed(1));
var Q2_ind = msg.payload.Q2_ind;
var Q2_kap = msg.payload.Q2_kap;
var Q2;
if (Q2_ind > 0 && Q2_kap == 0) {
    Q2 = Q2_ind * (-1);
} else {
    Q2 = Q2_kap;
}
Q2 = parseInt(Q2.toFixed(0));
var U2 = msg.payload.U2;
U2 = parseInt(U2.toFixed(2));
flow.set("U2", U2);
var cos_phi2 = msg.payload.cos_phi2;
cos_phi2 = parseFloat(cos_phi2.toFixed(2));
// L3
var P3_bez = msg.payload.P3_bez;
P3_bez = parseInt(P3_bez.toFixed(1));
var Q3_ind = msg.payload.Q3_ind;
var Q3_kap = msg.payload.Q3_kap;
var Q3;
if (Q3_ind > 0 && Q3_kap == 0) {
    Q3 = Q3_ind * -1;
} else {
    Q3 = Q3_kap;
}
Q3 = parseInt(Q3.toFixed(0));
var U3 = msg.payload.U3;
U3 = parseInt(U3.toFixed(2));
flow.set("U3", U3);
var cos_phi3 = msg.payload.cos_phi3;
cos_phi3 = parseFloat(cos_phi3.toFixed(2));
// Ströme mit Vorzeichen
// var I1 = msg.payload.I1;
// var I2 = msg.payload.I2;
// var I3 = msg.payload.I3;
var E1 = msg.payload.P1_ein;
var P1_ein = parseInt(E1.toFixed(1));
var E2 = msg.payload.P2_ein;
var P2_ein = parseInt(E2.toFixed(1));
var E3 = msg.payload.P3_ein;
var P3_ein = parseInt(E3.toFixed(1));
//var I1a;
//var I2a;
//var I3a;
if (E1 > 0) {
    //I1a = I1 * (-1);
    P1_bez = -P1_ein;
} else {
    //I1a = I1;
}
if (E2 > 0) {
    //I2a = I2 * (-1);
    P2_bez = -P2_ein;
} else {
    //I2a = I2;
}
if (E3 > 0) {
    //I3a = I3 * (-1);
    P3_bez = -P3_ein;
} else {
    //I3a = I3;
}
if (P_ein > 0) {
    P_bez = -P_ein;
}
//var I11 = parseInt(I1a.toFixed(2));
//var I22 = parseInt(I2a.toFixed(2));
//var I33 = parseInt(I3a.toFixed(2));

var I11 = Math.round(P1_bez / U1);
var I22 = Math.round(P2_bez / U2);
var I33 = Math.round(P3_bez / U3);

msg.payload = { P_bez, P_bez2, P_ein, P_ein2, Q, cos_phi, Hz, P1_bez, P1_ein, Q1, I11, U1, cos_phi1, P2_bez, P2_ein, Q2, I22, U2, cos_phi2, P3_bez, P3_ein, Q3, I33, U3, cos_phi3 };
msg.topic = "Calculations";

// V3 direct flow-state update for grid values
flow.set("P_Grid", P_bez);
flow.set("P1_Grid", P1_bez);
flow.set("P2_Grid", P2_bez);
flow.set("P3_Grid", P3_bez);
flow.set("I1_Grid", I11);
flow.set("I2_Grid", I22);
flow.set("I3_Grid", I33);
flow.set("V1_Grid", U1);
flow.set("V2_Grid", U2);
flow.set("V3_Grid", U3);
flow.set("Frequency", Hz);
flow.set("CosPhi", cos_phi);
flow.set("CosPhi1", cos_phi1);
flow.set("CosPhi2", cos_phi2);
flow.set("CosPhi3", cos_phi3);

// Freshness marker for historical-consumption learning.
// This is set only when a new SMA Home Manager packet has been decoded.
flow.set("diag_grid_read_ts", Date.now());
flow.set("sma_hm_last_good", Date.now());

return msg;
