<!-- Node-RED ui-template node "Huisstijl Dashboard 2.0 (CSS, alle pagina's)" (id d2_style) -->
/* =====================================================================
   EMS huisstijl voor Dashboard 2.0 (alle pagina's) — licht thema
   Kleuren komen uit het thema 'EMS licht' (primary #0094CE); hier enkel
   lettertype, groepstitels en kleine afwerking, gelijk op elke pagina.
   ===================================================================== */
.v-application, .nrdb-app { font-family: Arial, Helvetica, sans-serif !important; }
/* group titles: blue, bold, like the old dashboard */
.nrdb-ui-group .v-card-title,
.nrdb-ui-group > .v-card-item .v-card-title,
.nrdb-ui-group-title { color: #0094CE !important; font-weight: 700 !important; font-size: 15px !important; letter-spacing: 0 !important; }
/* buttons: rounded, no uppercase shouting */
.nrdb-ui-button .v-btn, .nrdb-ui-widget .v-btn { text-transform: none !important; letter-spacing: 0 !important; border-radius: 6px !important; }
/* text widgets: label grey, value dark */
.nrdb-ui-text label, .nrdb-ui-text .nrdb-ui-text-label { color: #7a8395; }
/* phones: a bit tighter */
@media (max-width: 575px) {
  .nrdb-ui-group .v-card-title { font-size: 14px !important; }
}
/* ---------------------------------------------------------------------
   Layout (v3): groups keep their width (6 = 1/4, 12 = 1/2 of a laptop) and
   are only as tall as their content; the "D2 schikking" script (site widget)
   lets the next group move up into free space, like the old dashboard.
   --------------------------------------------------------------------- */
/* cards without a chart take the height of their content: no inner scroll bars */
#app #nrdb-ui-widget-d2w_354734b84d5c651e,
#app #nrdb-ui-widget-d2w_019466acde8b7997,
#app #nrdb-ui-widget-d2w_a4c18c979cb968a7,
#app #nrdb-ui-widget-d2w_4d889ab\.e3fd464,
#app #nrdb-ui-widget-d2w_bstat_tpl_v1,
#app #nrdb-ui-widget-d2w_evop_tpl,
#app #nrdb-ui-widget-d2w_ems344_card,
#app #nrdb-ui-widget-d2w_dash2_tpl_ev_v1,
#app #nrdb-ui-widget-d2w_dash2_tpl_meet_v1,
#app #nrdb-ui-widget-d2w_cc4a24d1bbff000e,
#app #nrdb-ui-widget-d2w_wp_ui,
#app #nrdb-ui-widget-d2w_39687ed5f049807f,
#app #nrdb-ui-widget-d2w_521f99e4beb74927,
#app #nrdb-ui-widget-d2w_ems_decision_template_001,
#app #nrdb-ui-widget-d2w_ems_fin_template_001,
#app #nrdb-ui-widget-d2w_af33c8e01b400004,
#app #nrdb-ui-widget-d2w_2b6b41412f2a846d,
#app #nrdb-ui-widget-d2w_ui_template_clients,
#app #nrdb-ui-widget-d2w_2660583d751f9dfa,
#app #nrdb-ui-widget-d2w_0e138f3c9adf49bd,
#app #nrdb-ui-widget-d2w_evop_home,
#app #nrdb-ui-widget-d2w_xp_home,
#app #nrdb-ui-widget-d2w_logboek { grid-row-end: auto !important; grid-template-rows: auto !important; overflow: visible !important; height: auto !important; }
/* gauges: value never wider than the gauge */
#app .nrdb-ui-gauge { overflow: hidden; }
/* buttons: always show their real colour; a disabled button (auto mode) is not greyed out */
#app .nrdb-ui-button .v-btn--disabled { opacity: 1 !important; }
#app .nrdb-ui-button .v-btn--disabled .v-btn__overlay { opacity: 0 !important; }
#app .nrdb-ui-button .v-btn { font-weight: 600; }

