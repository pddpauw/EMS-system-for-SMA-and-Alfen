<!-- Node-RED ui-template node "SMART economic planning — READ ONLY" (id d2w_af33c8e01b400004) -->
<template>
<div class="t-af33c8e01b400004">
<div style="background:#fafafa;border:1px solid #ccd5dc;border-radius:8px;padding:14px;font-family:Arial,sans-serif;line-height:1.45;">
    <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
        <b style="font-size:17px;">SMART economische planning — v3.3</b><span style="background:#fff0bc;padding:5px 10px;border-radius:5px;color:#6a4a00;font-weight:bold;">ECONOMISCH PLAN • UITVOERING APART</span>
    </div>
    <div v-if="!msg?.payload?.valid" style="color:#af2020;font-weight:bold;">{{ nlStatus(msg?.payload?.status) || nl(msg?.payload?.reason)
        || 'Geen geldig plan' }}</div>
    <div v-if="msg?.payload?.valid">
        <div style="font-size:17px;font-weight:bold;margin-bottom:8px;">Economisch plan (geen Modbus-opdracht):
            {{ nl(msg?.payload?.currentQuarterAction) }}</div>
        <div style="font-size:12px;color:#526472;margin-bottom:6px;">Controleer hieronder <b>Werkelijke uitvoering</b>:
            alleen de routeropdracht kan laden/ontladen activeren. Het gemeten batterijvermogen bewijst pas fysieke
            uitvoering.</div>
        <div v-if="msg?.payload?.currentLive" style="padding:10px 12px;margin:8px 0 12px;border-left:4px solid #516a7b;background:#edf0f2;font-size:13px;">
            <div style="font-size:15px;font-weight:bold;margin-bottom:6px;">Werkelijke uitvoering (momentopname router)</div>
            <div v-if="msg?.payload?.currentLive?.writerFaultLatched" style="color:#b71c1c;font-weight:bold;padding-bottom:4px;">GEBLOKKEERD: Modbus-schrijffout naar de batterij.
                SMART mag niet laden of ontladen.</div>
            <div>Gekozen modus: <b>{{ nl(msg?.payload?.currentLive?.selectedMode) || 'onbekend' }}</b></div>
            <div>Router: <b>{{ nl(msg?.payload?.currentLive?.routerStatus) || 'onbekend' }}</b></div>
            <div>EMS-opdracht: <b>{{ nl(msg?.payload?.currentLive?.routerControl) || 'onbekend' }}</b> /
                <b>{{ ngNum(msg?.payload?.currentLive?.routerTargetW, 0) }} W</b>
            </div>
            <div>Gemeten batterij: <b>{{ ngNum(msg?.payload?.currentLive?.actualBatteryW, 0) }} W</b> (+ = ontladen, −
                = laden)</div>
            <div>40151 transportbevestiging:
                <b>{{ msg?.payload?.currentLive?.last40151TransportAck === null ? 'geen' : msg?.payload?.currentLive?.last40151TransportAck }}</b>
                · wacht op antwoord:
                <b>{{ msg?.payload?.currentLive?.write40151Pending || msg?.payload?.currentLive?.write40149Pending ? 'ja' : 'nee' }}</b>
            </div>
            <div style="font-size:11px;color:#546675;margin-top:5px;">Momentopname bij de berekening (meestal elke 60 s),
                geen live waarde. Een 802/803-transportbevestiging is geen fysieke teruglezing van de omvormer. Alleen
                ter info.</div>
        </div>
        <div v-if="msg?.payload?.demandForecastModel" style="padding:9px 12px;margin:10px 0;background:#eef7ed;border-left:4px solid #4a8d53;font-size:12px;">
            <div style="font-size:15px;font-weight:bold;margin-bottom:4px;">Verbruiksvoorspelling v3.4 — uit recent gemeten kwartieren</div>
            <div>Voorspeld huisverbruik op de planningshorizon:
                <b>{{ ngNum(msg?.payload?.demandForecastModel?.adjustedHomeModelKwh, 1) }} kWh</b>
                <span v-if="msg?.payload?.demandForecastModel?.unadjustedHomeModelKwh !== undefined">(zonder temperatuurcorrectie
                {{ ngNum(msg?.payload?.demandForecastModel?.unadjustedHomeModelKwh, 1) }} kWh)</span></div>
            <div v-if="msg?.payload?.demandForecastModel?.revision === 'RECENT_MEASURED_V34'">
                Basis: gewogen gemiddelde van hetzelfde kwartier op vorige dagen (recente dagen tellen zwaarder,
                halveringstijd {{ msg?.payload?.demandForecastModel?.halfLifeDays }} dagen) —
                <b>{{ msg?.payload?.demandForecastModel?.measuredQuarterCount }}</b> gemeten kwartieren over
                <b>{{ msg?.payload?.demandForecastModel?.measuredDayCount }}</b> dagen.</div>
            <div v-if="msg?.payload?.demandForecastModel?.horizonQuarterSources">Bron per kwartier:
                gemeten {{ msg?.payload?.demandForecastModel?.horizonQuarterSources?.measured_recent }} ·
                leerprofiel {{ msg?.payload?.demandForecastModel?.horizonQuarterSources?.learned_profile }} ·
                vaste reserve {{ msg?.payload?.demandForecastModel?.horizonQuarterSources?.fixed_fallback }} ·
                warmtepompplanning {{ msg?.payload?.demandForecastModel?.horizonQuarterSources?.wp_plan || 0 }}</div>
            <div v-if="msg?.payload?.demandForecastModel?.heatPumpPlan">Warmtepomp:
                <span v-if="msg?.payload?.demandForecastModel?.heatPumpPlan?.splitQuarters > 0">volgens de warmtepompplanning
                <b>{{ ngNum(msg?.payload?.demandForecastModel?.heatPumpPlan?.forecastHeatPumpKwh, 1) }} kWh</b> in
                {{ msg?.payload?.demandForecastModel?.heatPumpPlan?.splitQuarters }} kwartieren (correctie verwarming
                ×{{ ngNum(msg?.payload?.demandForecastModel?.heatPumpPlan?.factor, 2) }}{{ msg?.payload?.demandForecastModel?.heatPumpPlan?.factorReady ? '' : ' standaard' }},
                warm water ×{{ ngNum(msg?.payload?.demandForecastModel?.heatPumpPlan?.dhwFactor, 2) }}{{ msg?.payload?.demandForecastModel?.heatPumpPlan?.dhwFactorReady ? '' : ' standaard' }})</span>
                <span v-if="msg?.payload?.demandForecastModel?.heatPumpPlan?.splitQuarters === 0">nog in het gewone model —
                {{ msg?.payload?.demandForecastModel?.heatPumpPlan?.splitLearnedQuarterSlots }}/96 kwartieren met gemeten warmtepompverbruik{{ msg?.payload?.demandForecastModel?.heatPumpPlan?.planFresh ? '' : ' · warmtepompplanning niet actueel' }}</span></div>
            <div>Buitentemperatuurprognose:
                <b>{{ msg?.payload?.demandForecastModel?.temperatureDataValid ? 'ACTUEEL' : 'NIET BESCHIKBAAR / VEROUDERD (geen temperatuurcorrectie)' }}</b>
                <span v-if="msg?.payload?.demandForecastModel?.temperatureDataValid">(leeftijd {{ ngNum(msg?.payload?.demandForecastModel?.temperatureDataAgeHours, 1) }} h,
                    laagste {{ ngNum(msg?.payload?.demandForecastModel?.minimumForecastTemperatureC, 1) }} °C)</span>
            </div>
            <div>Temperatuurcorrectie (geleerd: echt ÷ voorspeld verbruik, laatste 7 dagen, begrensd 70–160%):</div>
            <div v-for="(t, band) in (msg?.payload?.demandForecastModel?.temperatureScale || {})" :key="band" style="padding-left:10px;">
                {{ band === 'VERY_COLD' ? 'onder 0 °C' : band === 'COLD' ? '0–5 °C' : band === 'COOL' ? '5–10 °C' : 'vanaf 10 °C' }}:
                <b>{{ t?.ready ? (ngNum((t?.factor * 100), 0)) + '%' : 'nog te weinig data (100%)' }}</b>
                <span style="color:#576e5d;">— {{ t?.quarters }} kwartieren, {{ ngNum(t?.actualKwh, 1) }} kWh echt / {{ ngNum(t?.baseKwh, 1) }} kWh voorspeld</span>
            </div>
            <div>Fout van de vastgelegde voorspellingen (laatste periode):
                gemiddeld <b>{{ msg?.payload?.demandForecastModel?.forecastErrorMAEKwh === null ? '—' : (ngNum(msg?.payload?.demandForecastModel?.forecastErrorMAEKwh, 3)) + ' kWh/kwartier' }}</b>,
                afwijking <b>{{ msg?.payload?.demandForecastModel?.forecastErrorBiasPct === null ? '—' : (ngNum(msg?.payload?.demandForecastModel?.forecastErrorBiasPct, 1)) + '%' }}</b>
                (positief = meer echt verbruik dan voorspeld)</div>
            <div style="font-size:11px;color:#576e5d;margin-top:4px;">Minimum 1 kW (0,25 kWh/kwartier). Geen vaste
                buffer meer. Alleen echte gemeten huislast, exclusief EV. De foutcijfers bevatten nog de periode van het
                oude model en verbeteren geleidelijk.</div>
        </div>
        <div v-if="msg?.payload?.exportShadow" style="padding:9px 12px;margin:10px 0;background:#fdf6ea;border-left:4px solid #c08a2e;font-size:12px;">
            <div style="font-size:14px;font-weight:bold;margin-bottom:4px;">Ontladen naar het net — {{ msg?.payload?.exportShadow?.live ? 'LIVE (schakelaar AAN)' : 'schakelaar UIT: alleen berekening' }}</div>
            <div>
                <b v-if="msg?.payload?.exportShadow?.reason === 'EXPORT_WOULD_BE_PLANNED'" style="color:#8a5a12;">Export zou lonen op deze horizon (schakelaar staat UIT)</b>
                <b v-else-if="msg?.payload?.exportShadow?.reason === 'EXPORT_PLANNED_LIVE'" style="color:#8a5a12;">Teruglevering gepland</b>
                <b v-else-if="msg?.payload?.exportShadow?.reason === 'NO_PROFITABLE_EXPORT'">Geen winstgevende export: eigen verbruik is meer waard</b>
                <b v-else-if="msg?.payload?.exportShadow?.reason === 'NO_AUDITED_EXPORT_ADVANTAGE'">Geen voordeel na herkomstcontrole</b>
                <b v-else-if="msg?.payload?.exportShadow?.reason === 'WAITING_FOR_NEXT_RUN'">Wordt berekend bij de volgende planning (± 1 min)</b>
                <b v-else>{{ nl(msg?.payload?.exportShadow?.reason) }}</b>
            </div>
            <div v-if="msg?.payload?.exportShadow?.reason === 'EXPORT_WOULD_BE_PLANNED' || msg?.payload?.exportShadow?.reason === 'EXPORT_PLANNED_LIVE'">
                Batterij → net: <b>{{ ngNum(msg?.payload?.exportShadow?.batteryExportKwh, 1) }} kWh</b>
                aan gemiddeld <b>{{ ngNum(msg?.payload?.exportShadow?.averageExportPriceC, 1) }} c/kWh</b>
                (opbrengst € {{ ngNum(msg?.payload?.exportShadow?.exportRevenueEur, 2) }})
                <span v-if="msg?.payload?.exportPlanGainEur !== null && msg?.payload?.exportPlanGainEur !== undefined"> · voordeel t.o.v. plan zonder export: <b>€ {{ ngNum(msg?.payload?.exportPlanGainEur, 2) }}</b></span>
                <span v-if="!msg?.payload?.exportShadow?.live"> · extra voordeel: <b>€ {{ ngNum(msg?.payload?.exportShadow?.extraObjectiveEur, 2) }}</b></span>
                <span v-if="msg?.payload?.exportShadow?.extraGridChargeKwh > 0.05"> · daarvoor {{ ngNum(msg?.payload?.exportShadow?.extraGridChargeKwh, 1) }} kWh extra netladen</span>
                <div v-for="(w, $index) in (msg?.payload?.exportShadow?.windows || [])" :key="$index" style="padding-left:10px;">
                    {{ w?.from }}–{{ w?.to }}: {{ ngNum(w?.kwh, 2) }} kWh aan {{ ngNum(w?.avgPriceC, 1) }} c<span v-if="w?.estimatedPrice"> (geschatte prijs)</span>
                </div>
            </div>
            <div style="font-size:11px;color:#7a6440;margin-top:4px;">Nooit export tijdens EV-laden of bij een injectieprijs ≤ 0; L1 max 33 A inclusief PV-export; netstroom alleen exporteren als de latere
                injectieprijs aankoop + verliezen + je minimale nettomarge overtreft.</div>
        </div>
        <div v-if="msg?.payload?.loadFollow && msg?.payload?.loadFollow?.reason !== 'NOT_A_DISCHARGE_QUARTER'" style="padding:6px 12px;margin:10px 0;background:#eef3fb;border-left:4px solid #4a6fa5;font-size:12px;">
            <b>Ontladen volgt echt verbruik:</b>
            <span v-if="msg?.payload?.loadFollow?.allowed">ja, tot <b>+{{ ngNum(msg?.payload?.loadFollow?.extraKw, 1) }} kW</b> boven het plan
                ({{ ngNum(msg?.payload?.loadFollow?.extraStoredKwh, 1) }} kWh) — nu {{ ngNum(msg?.payload?.loadFollow?.valueNowCperStoredKwh, 1) }} c/kWh waard, later {{ ngNum(msg?.payload?.loadFollow?.futureMarginalCperStoredKwh, 1) }} c</span>
            <span v-if="!msg?.payload?.loadFollow?.allowed">nee — opgeslagen energie is later evenveel of meer waard
                ({{ ngNum(msg?.payload?.loadFollow?.futureMarginalCperStoredKwh, 1) }} c vs nu {{ ngNum(msg?.payload?.loadFollow?.valueNowCperStoredKwh, 1) }} c)</span>
        </div>
        <div v-if="msg?.payload?.chargeCounterfactual" style="padding:9px 12px;margin:10px 0;background:#f5f1fd;border-left:4px solid #8162b0;font-size:12px;">
            <div style="font-size:14px;font-weight:bold;margin-bottom:4px;">Economische tegenproef: toch NU netladen?
            </div>
            <div>Status: <b>{{ nl(msg?.payload?.chargeCounterfactual?.reason) }}</b> — uitsluitend vergelijking, geen extra
                laadopdracht.</div>
            <div v-for="(x, $index) in (msg?.payload?.chargeCounterfactual?.candidates || [])" :key="$index" style="margin-top:4px;">
                Hypothese minstens {{ ngNum(x?.forcedExtraGridKwh, 1) }} kWh extra NU:
                <b>{{ nl(x?.result) }}</b>
                <span v-if="x?.changeObjectiveEur !== null">· verandering economische doelfunctie €{{ ngNum(x?.changeObjectiveEur, 3) }}</span>
            </div>
            <div v-if="msg?.payload?.chargeCounterfactual?.best && msg?.payload?.chargeCounterfactual?.best?.changeObjectiveEur > 0.02" style="font-weight:bold;color:#5a327e;margin-top:4px;">Mogelijke gemiste laadkans — nog niet automatisch
                overnemen; controleer prognose en auditeer marges.</div>
            <div v-if="msg?.payload?.cheapWindowCoverage" style="margin-top:5px;">Bekende prijsvensters binnen +2 c/kWh
                van huidige prijs: <b>{{ msg?.payload?.cheapWindowCoverage?.qualifyingQuarters }} kwartieren</b>;
                theoretische laadcapaciteit
                <b>{{ ngNum(msg?.payload?.cheapWindowCoverage?.theoreticalGridInputCapacityKwh, 2) }} kWh</b>, beschikbare
                batterijruimte {{ ngNum(msg?.payload?.cheapWindowCoverage?.additionalAvailableBatteryRoomKwh, 2) }} kWh.
            </div>
            <div style="font-size:11px;color:#766989;margin-top:5px;">Tegenproef gebruikt dezelfde batterijverliezen,
                minimale nettomarge en herkomst-audit. Een positief getal is een modelvergelijking, geen bewezen winst
                in de praktijk. De LIVE-regeling blijft het bestaande geauditeerde plan volgen.</div>
        </div>
        <div v-if="msg?.payload?.gridChargeDecision" style="padding:10px 12px;margin:8px 0 12px;border-left:4px solid #1683b4;background:#e9f4fb;font-size:13px;">
            <div style="font-size:15px;font-weight:bold;margin-bottom:6px;">Waarom (niet) laden van het net</div>
            <div><b>{{ msg?.payload?.gridChargeDecision?.explanation }}</b></div>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 12px;margin-top:8px;">
                <div>Afnameprijs nu: <b>{{ ngNum(msg?.payload?.gridChargeDecision?.currentBuyC, 2) }} c/kWh</b></div>
                <div>Vereiste latere afnameprijs:
                    <b>{{ ngNum(msg?.payload?.gridChargeDecision?.minimumFutureVerifiedBuyC, 2) }} c/kWh</b>
                </div>
                <div>Beste theoretische nettomarge bij NU laden:
                    <b v-if="msg?.payload?.gridChargeDecision?.bestLaterVerifiedNetSavingC === null">n/a</b><b v-if="msg?.payload?.gridChargeDecision?.bestLaterVerifiedNetSavingC !== null">{{ ngNum(msg?.payload?.gridChargeDecision?.bestLaterVerifiedNetSavingC, 2) }} c/kWh</b>
                </div>
                <div>Vereiste nettomarge: <b>{{ ngNum(msg?.payload?.requiredNetSavingAfterLossesC, 2) }} c/kWh</b></div>
                <div>Prijstoets:
                    <b>{{ msg?.payload?.gridChargeDecision?.precheckAllowsGridNow ? 'OK' : 'GEEN BEVESTIGDE KANS' }}</b>
                </div>
                <div>L1-ruimte om te laden: <b>{{ ngNum(msg?.payload?.gridChargeDecision?.currentL1HeadroomKw, 2) }} kW</b>
                </div>
            </div>
            <div v-if="msg?.payload?.gridChargeDecision?.precheckAllowsGridNow && msg?.payload?.gridChargeDecision?.chargeNowKw <= 0" style="margin-top:8px;padding:8px;border:1px solid #c3dce8;background:#f8fcff;line-height:1.5;">
                <b>Waarom toch geen netlading?</b> De prijsvergelijking toont enkel een <i>mogelijke</i>
                winstgevende toekomstige ontlading, niet dat er vandaag extra batterij-energie nodig is.
                <div>Prijsvoordeel <b>boven</b> je ingestelde minimum:
                    <b>{{ ngNum((msg?.payload?.gridChargeDecision?.bestLaterVerifiedNetSavingC - msg?.payload?.requiredNetSavingAfterLossesC), 2) }} c/kWh</b>
                    (theoretisch beste kwartier; geen gegarandeerde opbrengst).
                </div>
                <div>Huidige batterijvoorraad:
                    <b>{{ ngNum((msg?.payload?.batterySoc * msg?.payload?.capacityKwh / 100), 2) }} kWh</b>;
                    geplande PV-lading komende horizon: <b>{{ ngNum(msg?.payload?.plannedPvChargeKwh, 2) }} kWh</b>.
                </div>
                <div>PV-overschot momenteel:
                    <b v-if="msg?.payload?.currentLiveFeasibility?.observedSolarSurplusKw === null">onbekend</b><b v-if="msg?.payload?.currentLiveFeasibility?.observedSolarSurplusKw !== null">{{ ngNum(msg?.payload?.currentLiveFeasibility?.observedSolarSurplusKw, 2) }} kW</b>;
                    geplande netlading nu: <b>{{ ngNum(msg?.payload?.currentQuarterChargeGridKw, 2) }} kW</b>.
                </div>
                <div v-if="msg?.payload?.gridChargeDecision?.auditDisallowedGridNow">
                    De conservatieve herkomst-/rendementscontrole heeft netlading in dit kwartier uitgesloten.</div>
                <div v-if="!msg?.payload?.gridChargeDecision?.auditDisallowedGridNow">
                    De globale planning kiest bij de huidige voorspellingen en reeds opgeslagen energie voor een andere
                    actie.
                    Dat bewijst niet dat het plan overal optimaal is.</div>
            </div>
            <div style="font-size:11px;color:#526472;margin-top:6px;">Dit is een economische uitleg, geen fysieke
                opdracht en geen onafhankelijke controle van de omvormer.</div>
        </div>
        <!-- v3.4.7: ontlaadgrens (alleen weergave) -->
        <div v-if="msg?.payload?.quarterTailDischarge" style="padding:10px 12px;margin:8px 0 12px;border-left:4px solid #2e7d32;background:#eef6ee;font-size:13px;">
            <div v-if="msg?.payload?.quarterTailDischarge?.marginalStoredValueCperKwh !== null && msg?.payload?.quarterTailDischarge?.marginalStoredValueCperKwh !== undefined">
                <div style="font-weight:bold;font-size:14px;margin-bottom:4px;">Ontladen loont nu vanaf {{ ngNum((msg?.payload?.quarterTailDischarge?.marginalStoredValueCperKwh / (msg?.payload?.etaDischarge || 0.93)), 1) }} c/kWh</div>
                <div>Afnameprijs nu: <b>{{ ngNum(msg?.payload?.gridChargeDecision?.currentBuyC, 1) }} c/kWh</b> →
                    <b v-if="msg?.payload?.gridChargeDecision?.currentBuyC >= (msg?.payload?.quarterTailDischarge?.marginalStoredValueCperKwh / (msg?.payload?.etaDischarge || 0.93))" style="color:#1b5e20">ontladen loont</b>
                    <b v-if="msg?.payload?.gridChargeDecision?.currentBuyC < (msg?.payload?.quarterTailDischarge?.marginalStoredValueCperKwh / (msg?.payload?.etaDischarge || 0.93))" style="color:#8a5a00">bewaren voor later (nog {{ ngNum((msg?.payload?.quarterTailDischarge?.marginalStoredValueCperKwh / (msg?.payload?.etaDischarge || 0.93)) - msg?.payload?.gridChargeDecision?.currentBuyC, 1) }} c/kWh te weinig)</b></div>
            </div>
            <div v-if="msg?.payload?.quarterTailDischarge?.marginalStoredValueCperKwh === null || msg?.payload?.quarterTailDischarge?.marginalStoredValueCperKwh === undefined">
                <b>Ontladen:</b> de batterij is leeg, er is niets om te ontladen.</div>
            <div style="font-size:11px;color:#4f6a4f;margin-top:5px;">De grens is wat de laatste kWh in de batterij later
                nog waard is volgens het plan: in een duurder kwartier, of omdat ze goedkoop wordt bijgeladen (7 % verlies bij
                laden en bij ontladen + je minimale nettomarge). Ligt de prijs nu hoger, dan ontlaadt het plan nu.
                Teruglevering aan het net en de EV-bescherming volgen hun eigen regels.</div>
        </div>
        <div v-if="msg?.payload?.nextActionWindows && msg?.payload?.nextActionWindows?.length" style="padding:10px 12px;margin:8px 0 12px;border-left:4px solid #7a75b5;background:#f4f2fb;font-size:12px;">
            <div style="font-weight:bold;font-size:14px;margin-bottom:5px;">Volgende geplande batterijvensters
                (economisch plan)</div>
            <div v-for="(w, $index) in (msg?.payload?.nextActionWindows || [])" :key="$index" style="padding:3px 0;border-bottom:1px solid #e2dff0;">
                <b>{{ w?.from }}–{{ w?.to }}</b>:
                <span v-if="w?.kind === 'GRID_CHARGE'">netladen <b>{{ ngNum(w?.gridKwh, 2) }} kWh</b><span v-if="w?.pvKwh > 0"> + PV {{ ngNum(w?.pvKwh, 2) }} kWh</span></span>
                <span v-if="w?.kind === 'PV_CHARGE'">PV-laden <b>{{ ngNum(w?.pvKwh, 2) }} kWh</b></span>
                <span v-if="w?.kind === 'DISCHARGE'">ontladen <b>{{ ngNum(w?.dischargeKwh, 2) }} kWh</b></span>
                <i v-if="w?.estimatedPrice" style="color:#a36300"> (prijsraming)</i>
            </div>
            <div style="font-size:11px;color:#655d86;margin-top:6px;">Deze vensters zijn een samenvatting van het
                bestaande, reeds berekende plan, geen nieuwe Modbus-opdrachten. LIVE-regeling blijft afhankelijk van de
                router en actuele veiligheidscontroles.</div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px 14px;">
            <div>Batterij SoC: <b>{{ ngNum(msg?.payload?.batterySoc, 0) }}%</b></div>
            <div>Verwachte SoC op het einde: <b>{{ ngNum(msg?.payload?.expectedEndSoc, 1) }}%</b></div>
            <div>Gepland laden met PV nu: <b>{{ ngNum(msg?.payload?.currentQuarterChargePvKw, 2) }} kW</b></div>
            <div>Haalbaar laden met PV (gemeten):
                <b v-if="msg?.payload?.currentLiveFeasibility?.feasiblePvChargeKw === null">ONBEKEND</b><b v-if="msg?.payload?.currentLiveFeasibility?.feasiblePvChargeKw !== null">{{ ngNum(msg?.payload?.currentLiveFeasibility?.feasiblePvChargeKw, 2) }} kW</b>
            </div>
            <div>Gepland laden van het net nu: <b>{{ ngNum(msg?.payload?.currentQuarterChargeGridKw, 2) }} kW</b></div>
            <div>Ontladen nu: <b>{{ ngNum(msg?.payload?.currentQuarterDischargeToHomeKw, 2) }} kW</b></div>
            <div>Gepland laden van het net: <b>{{ ngNum(msg?.payload?.plannedGridChargeKwh, 2) }} kWh</b></div>
            <div>Gepland laden met PV: <b>{{ ngNum(msg?.payload?.plannedPvChargeKwh, 2) }} kWh</b></div>
            <div>Gepland ontladen: <b>{{ ngNum(msg?.payload?.plannedDischargeToHomeKwh, 2) }} kWh</b></div>
            <div>Bevestigde ontlading van netenergie:
                <b>{{ ngNum(msg?.payload?.gridProfitabilityAudit?.matchedGridDischargeKwh, 2) }} kWh</b>
            </div>
            <div>Marge in dit plan: <b>{{ ngNum(msg?.payload?.requiredNetSavingAfterLossesC, 1) }} c/kWh</b></div>
            <div>Laagste gecontroleerde nettomarge:
                <b v-if="msg?.payload?.gridProfitabilityAudit?.minVerifiedNetSavingC === null">n/a</b><b v-if="msg?.payload?.gridProfitabilityAudit?.minVerifiedNetSavingC !== null">{{ ngNum(msg?.payload?.gridProfitabilityAudit?.minVerifiedNetSavingC, 2) }} c/kWh</b>
            </div>
            <div>Controle netenergie:
                <b v-if="msg?.payload?.gridProfitabilityAudit?.paidGridLots === 0">n.v.t. (geen netladen)</b><b v-if="msg?.payload?.gridProfitabilityAudit?.paidGridLots > 0">{{ msg?.payload?.gridProfitabilityAudit?.passed ? 'OK (voorzichtig)' : 'AFGEKEURD' }}</b>
            </div>
            <div>Controlerondes: <b>{{ msg?.payload?.gridProfitabilityAudit?.optimiserPasses }}</b></div>
            <div>PV-overschot nu:
                <b v-if="msg?.payload?.currentLiveFeasibility?.observedSolarSurplusKw === null">ONBEKEND</b><b v-if="msg?.payload?.currentLiveFeasibility?.observedSolarSurplusKw !== null">{{ ngNum(msg?.payload?.currentLiveFeasibility?.observedSolarSurplusKw, 2) }} kW</b>
            </div>
            <div>Actualiteit metingen: <b>{{ msg?.payload?.currentLiveFeasibility?.valid ? 'OK' : 'VEROUDERD / ONBEKEND' }}</b>
            </div>
        </div>
        <hr style="border:0;border-top:1px solid #ddd;margin:12px 0;">
        <b>Economische opbouw (schattingen, geen gerealiseerde besparing)</b>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px 14px;margin-top:6px;">
            <div>Netkost zonder SMART: <b>€{{ ngNum(msg?.payload?.baselineCostEur, 2) }}</b></div>
            <div>Netkost met SMART: <b>€{{ ngNum(msg?.payload?.estimatedCostEur, 2) }}</b></div>
            <div>Besparing binnen de horizon: <b>€{{ ngNum(msg?.payload?.estimatedSavingsEur, 2) }}</b></div>
            <div>Extra waarde restenergie: <b>€{{ ngNum(msg?.payload?.incrementalTerminalValueEur, 2) }}</b></div>
            <div>Totaal incl. restenergie:
                <b>€{{ ngNum(msg?.payload?.estimatedTotalBenefitIncludingTerminalEur, 2) }}</b>
            </div>
            <div>Doelfunctie incl. marge: <b>€{{ ngNum(msg?.payload?.estimatedObjectiveBenefitAfterGridMarginEur, 2) }}</b>
            </div>
            <div>Prijshorizon: <b>{{ ngNum(msg?.payload?.priceForecast?.horizonHours, 1) }} h</b></div>
            <div>Geschatte prijskwartieren: <b>{{ msg?.payload?.priceForecast?.estimatedQuarters }}</b></div>
            <div>PV-voorspelling vandaag: <b>{{ msg?.payload?.forecastPvTodayValid ? 'OK' : 'ONTBREEKT' }}</b></div>
            <div>PV-voorspelling morgen: <b>{{ msg?.payload?.forecastPvTomorrowValid ? 'OK' : 'ONTBREEKT' }}</b></div>
            <div>Historiek weekdagen/weekends:
                <b>{{ msg?.payload?.priceForecast?.historyDays?.weekdayDays }} / {{ msg?.payload?.priceForecast?.historyDays?.weekendDays }}</b>
            </div>
            <div>Waarde restenergie: <b>{{ ngNum(msg?.payload?.priceForecast?.terminalStoredValueC, 1) }} c/kWh</b></div>
        </div>
        <div style="margin-top:12px;color:#946019;font-size:12px;">{{ nlStatus(msg?.payload?.status) }}</div>
        <div style="color:#66798a;font-size:11px;margin-top:4px;">Een voorzichtige herkomstcontrole bewijst niet dat het plan
            overal optimaal of in de praktijk winstgevend is. Geschatte prijzen zijn niet bevestigd. Deze planning
            schrijft niets naar de batterij; de EMS-Engine voert het plan uit wanneer SMART actief is.
        </div>
    </div>
</div>
</div>
</template>

<script>

export default {
    // D2 ui-template accepts only: data, computed, methods, watch, mounted, unmounted.
    // Each is regenerated from its own source, so all helpers live inside data().
    data() {
        // ---- AngularJS compatibility shim (D1 -> D2 port) ----
        const angular = { copy: x => (x === undefined ? undefined : JSON.parse(JSON.stringify(x))),
            isDefined: x => x !== undefined, isNumber: x => typeof x === 'number', isArray: Array.isArray };
        const s = { __w: [], __d: [], __ready: false, __pending: null, __bound: false };
        let scope = s;
        s.__setScope = function (p) { scope = p; };
        // external scripts (Chart.js 2.9.4 for the old canvas charts), loaded once per page
        s.__loadScripts = function (urls) {
            return Promise.all(urls.map(u => {
                window.__d2scripts = window.__d2scripts || {};
                if (!window.__d2scripts[u]) {
                    window.__d2scripts[u] = new Promise((res) => {
                        const el = document.createElement('script'); el.src = u; el.onload = res;
                        el.onerror = () => { console.error('script load failed', u); res(); };
                        document.head.appendChild(el);
                    });
                }
                return window.__d2scripts[u];
            }));
        };
        s.$watch = function (k, fn) { if (k === 'msg') s.__w.push(fn); };
        s.$on = function (ev, fn) { if (ev === '$destroy') s.__d.push(fn); };
        s.ngNum = function (v, d) {
            if (v === null || v === undefined || v === '' || isNaN(Number(v))) return '';
            v = Number(v);
            return d === null || d === undefined
                ? v.toLocaleString('en-US', { maximumFractionDigits: 3 })
                : v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
        };
        s.ngDate = function (v, f) {
            if (v === null || v === undefined || v === '') return '';
            const d = new Date(v); if (isNaN(d)) return '';
            const p = x => String(x).padStart(2, '0');
            return String(f).replace('yyyy', d.getFullYear()).replace('dd', p(d.getDate())).replace('MM', p(d.getMonth() + 1))
                .replace('HH', p(d.getHours())).replace('mm', p(d.getMinutes())).replace('ss', p(d.getSeconds()));
        };
        // ---- old controller (runs once; its functions use `scope`, re-pointed to the reactive data in mounted) ----
        s.__init = function () {


  // NL-weergave van optimiser-codes (EMS v3.4.5 fase 2)
  var M = { HOLD:'stand-by', CHARGE_GRID:'laden van het net', CHARGE_PV:'laden met PV', CHARGE:'laden', DISCHARGE:'ontladen naar huis',
    DISCHARGE_EXPORT:'ontladen naar het net', IDLE:'niets', AUTO:'AUTO (SMA beslist)',
    ALREADY_GRID_CHARGING:'laadt al van het net', AUDIT_FAILED:'herkomstcontrole afgekeurd', CURRENT_PRICE_NOT_VERIFIED:'huidige prijs niet bevestigd',
    EVALUATED_READ_ONLY:'berekend (alleen ter info)', FRACTIONAL_DISCHARGE_PROFITABLE:'gedeeltelijk ontladen loont', L1_HEADROOM_TOO_SMALL:'te weinig L1-ruimte',
    NOT_A_DISCHARGE_QUARTER:'geen ontlaadkwartier', NOT_EVALUATED:'niet berekend', NOT_NEEDED_OR_NOT_ECONOMIC:'niet nodig of niet rendabel',
    NO_VERIFIED_PROFITABLE_LATER_DISCHARGE:'geen bevestigde winstgevende ontlading later', WAITING_FOR_NEXT_RUN:'wacht op de volgende berekening',
    NO_PHYSICAL_OR_ECONOMIC_FEASIBILITY:'fysiek of economisch niet haalbaar', PAID_GRID_AUDIT_REJECTS:'herkomstcontrole netladen keurt af',
    AUDITED_COMPARISON:'gecontroleerde vergelijking', EXTRA_DISCHARGE_WORTH_MORE_NOW:'extra ontladen is nu meer waard',
    NO_ENERGY_OR_POWER_LEFT:'geen energie of vermogen over', STORED_ENERGY_WORTH_MORE_LATER:'opgeslagen energie is later meer waard',
    SMART_AUTO_HOLD:'SMART stand-by', SMART_AUTO_CHARGE:'SMART laden', SMART_AUTO_DISCHARGE:'SMART ontladen', SMART_AUTO_DISCHARGE_EXPORT:'SMART ontladen naar het net',
    SMART_AUTO_RELEASE:'SMART: SMA beslist', SMART_SAFETY_FALLBACK_SMA_AUTO:'SMART: veilige terugval naar SMA AUTO',
    SMART:'SMART', SMA:'SMA', MANUAL:'HANDMATIG', OK:'OK', FAIL:'afgekeurd' };
  // v3.4.6: alle batterijroute-codes en de statusregel van de planning
  var MR = {"MANUAL_CHARGE": "Handmatig laden actief", "MANUAL_HOLD": "Handmatig stand-by (0 W)", "MANUAL_AUTO": "Handmatig AUTO: de SMA beslist zelf", "MANUAL_NO_L1_HEADROOM": "Gepauzeerd: te weinig stroomruimte op fase L1", "MANUAL_L1_HEADROOM_STABILIZING_HOLD": "Gepauzeerd: L1-ruimte is terug, 15 s stabiel afwachten", "MANUAL_PAUSED_DATA_STALE_EXTERNAL_HOLD": "Gepauzeerd (0 W): metingen tijdelijk niet actueel", "MANUAL_PAUSED_STALE_TELEMETRY_EXTERNAL_HOLD": "Gepauzeerd (0 W): metingen tijdelijk niet actueel", "MANUAL_DATA_STALE_NO_CONFIRMED_802_AUTO": "Metingen niet actueel en geen bevestigde externe regeling: terugval naar SMA AUTO", "MANUAL_RECOVERY_STABILIZING_EXTERNAL_HOLD": "Metingen hersteld: 30 s stabiel afwachten (0 W)", "MANUAL_RECOVERY_STABILIZING_SMA_AUTO": "Metingen hersteld: 30 s stabiel afwachten (SMA AUTO)", "MANUAL_CHARGE_PROTECTIVE_HOLD_WRONG_DIRECTION": "Beveiliging: batterij ontlaadde tijdens laadopdracht, daarom stand-by", "MANUAL_CHARGE_HALTED_UNEXPECTED_DISCHARGE": "Geblokkeerd: batterij bleef ontladen tijdens laadopdracht. Controleer en kies opnieuw LADEN", "MANUAL_DISCHARGE_TEST": "Ontlaadtest actief", "MANUAL_DISCHARGE_TEST_END_AUTO": "Ontlaadtest beëindigd: SMA AUTO", "MANUAL_DISCHARGE_SOC_INVALID_AUTO": "Ontlaadtest gestopt: SoC-meting ongeldig", "MANUAL_DISCHARGE_TELEMETRY_OR_EV_FAILSAFE_AUTO": "Ontlaadtest gestopt: metingen of EV-toestand niet veilig", "MANUAL_DISCHARGE_HOLD_INVALID_SETPOINT": "Ontlaadtest: ongeldig setpoint, stand-by", "MANUAL_PREVIEW_MEASUREMENTS_STALE": "Handmatig: metingen niet actueel", "MANUAL_OWNED": "Handmatig", "MANUAL_OR_TIMER_READY": "Handmatig klaar", "MANUAL_BATTERY_OVERRIDE": "Handmatige batterijsturing", "MODBUS_FAULT_LATCHED_MANUAL_RESET_REQUIRED": "Modbus-schrijffout vergrendeld: wacht op automatisch herstel of reset", "WAIT_PREARM_ZERO_ACK": "Overschakelen naar externe regeling (1/3): 0 W voorbereiden", "WAIT_EXTERNAL_802_ACK": "Overschakelen naar externe regeling (2/3): 802 activeren", "WAIT_POST_ENABLE_ZERO_ACK": "Overschakelen naar externe regeling (3/3): 0 W bevestigen", "WAIT_HOLD_ZERO_ACK": "Wacht op bevestiging 0 W", "WAIT_AUTO_803_ACK_BEFORE_EV_HOLD": "Wacht op bevestiging SMA AUTO (803)", "WAIT_NEUTRAL_BEFORE_DISCHARGE": "Wacht tot de batterij op 0 W staat", "FAILSAFE_AUTO_REQUEST": "Veilige terugval: SMA AUTO gevraagd", "PHYSICAL_DISCHARGE_DURING_CHARGE_REQUEST": "Batterij ontlaadt tijdens laadopdracht", "SMART_WAIT_NEUTRAL_BEFORE_DIRECTION_CHANGE": "SMART: wacht op 0 W vóór richtingswissel", "SMART_WAIT_PHYSICAL_NEUTRAL": "SMART: wacht tot de batterij fysiek op 0 W staat", "SMA_AUTO": "SMA beslist zelf", "SMA_EV_PROTECTION_HOLD_REQUESTED": "EV laadt: batterij op stand-by (niet ontladen naar de auto)", "SMA_EV_HOLD_REQUIRES_EXTERNAL_802": "EV laadt: stand-by vereist eerst externe regeling", "SMA_EV_PROTECTION_UNAVAILABLE_AUTO_FALLBACK": "EV-bescherming niet beschikbaar: SMA AUTO", "SMART_AUTO_CHARGE": "SMART: laden in goedkoop kwartier", "SMART_AUTO_HOLD": "SMART: energie bewaren voor een duurder kwartier", "SMART_AUTO_RELEASE": "SMART: SMA beslist zelf", "SMART_AUTO_DISCHARGE": "SMART: ontladen in duur kwartier", "SMART_AUTO_DISCHARGE_EXPORT": "SMART: ontladen + teruglevering aan het net (hoge injectieprijs)", "SMART_AUTO_DISCHARGE_QUARTER_TAIL": "SMART: ontladen (einde kwartier)", "DISCHARGE_FRACTIONAL_QUARTER_TAIL": "SMART: ontladen (einde kwartier)", "SMART_HOLD_DISCHARGE_SAFETY": "SMART: ontladen veiligheidshalve gestopt, stand-by", "SMART_HOLD_NO_SAFE_NET_HEADROOM": "SMART: geen veilige netruimte om te ontladen, stand-by", "SMART_HOLD_SMALL_CHARGE_REQUEST": "SMART: laadvraag te klein, stand-by", "SMART_SAFETY_FALLBACK_SMA_AUTO": "SMART: metingen of veiligheid niet OK, terugval naar SMA AUTO", "SMART_RECOVERY_STABILIZING_SMA_AUTO": "SMART: metingen hersteld, 30 s stabiel afwachten", "SMART_WAIT_QUARTER_PLAN_SMA_AUTO": "SMART: wacht op gevalideerd plan voor dit kwartier", "SMART_INVALID_ACTION_SMA_AUTO": "SMART: ongeldige planopdracht, SMA AUTO", "SMART_DATA_OR_SAFETY_BLOCK": "SMART: metingen of veiligheid blokkeren", "SMART_PLAN_STALE_OR_INVALID": "SMART: plan verouderd of ongeldig", "SMART_SAFETY_GATE_BLOCKED": "SMART: veiligheidscontrole blokkeert", "SMART_UNSUPPORTED_SETPOINT": "SMART: niet-ondersteunde opdracht", "SMART_READY": "SMART klaar", "LEGACY_NOT_MIGRATED": "Geen batterijmodus gekozen"};
  for (var k in MR) if (!M[k]) M[k] = MR[k];
  var ST = {"TODAY_PV_MISSING": "PV-voorspelling vandaag ontbreekt", "TOMORROW_PV_MISSING": "PV-voorspelling morgen ontbreekt", "PV_AFTER_TOMORROW_UNKNOWN": "PV na morgen onbekend", "TOMORROW_PRICES_ESTIMATED": "prijzen morgen geschat", "HISTORICAL_PRICE_EXTRAPOLATION": "prijzen deels geraamd uit de historiek", "PRICE_HISTORY_LOW_CONFIDENCE": "weinig prijshistoriek", "Prices not validated": "prijzen niet gevalideerd", "Dated today prices missing/incomplete": "prijzen van vandaag ontbreken of zijn onvolledig", "Battery SoC invalid or stale": "batterij-SoC ongeldig of verouderd", "Price extrapolation exceeded capacity": "prijsraming te lang", "Non-finite load/PV forecast": "ongeldige verbruiks- of PV-voorspelling", "Unexpected horizon length": "onverwachte planningshorizon", "Grid-origin matching audit failed; no safe recommendation": "herkomstcontrole netenergie afgekeurd; geen veilig advies"};
  scope.nlStatus = function(x){ if (x === null || x === undefined || x === '') return x; var s = String(x); for (var k in ST) s = s.split(k).join(ST[k]); return s; };
  scope.nl = function(x){ if (x === null || x === undefined || x === '') return x; var s = String(x); return M[s] || s; };


        };
        if (!false) s.__init();
        
        return s;
    },
    mounted() {
        const d = this.$data;
        this.d2bind();
        if (false) d.__init();   // this controller looks up its DOM elements when it starts
        // run the old controller's msg handlers only when the DOM exists and the scripts are loaded
        d.__loadScripts([]).then(() => {
            d.__ready = true;
            if (d.__pending) { const m = d.__pending; d.__pending = null; this.$nextTick(() => this.ngDispatch(m)); }
        });
    },
    unmounted() { (this.$data.__d || []).forEach(fn => { try { fn(); } catch (e) { } }); },
    methods: {
        // point the old controller's `scope` at the reactive data; scope.msg / scope.send come from D2
        d2bind() {
            const d = this.$data;
            if (d.__bound) return;
            d.__bound = true;
            const vm = this;
            d.__setScope(new Proxy(d, { get(t, k) { return k === 'msg' ? vm.msg : k === 'send' ? (m => vm.send(m)) : t[k]; } }));
        },
        ngDispatch(m) { this.$data.__w.forEach(fn => { try { fn(m); } catch (e) { console.error('[D2 template]', e); } }); }
    },
    watch: {
        msg: {
            handler(m) {
                this.d2bind();
                if (!m || (m.payload === undefined && m.topic === undefined)) return;
                if (!this.$data.__ready) { this.$data.__pending = m; return; }
                this.$nextTick(() => this.ngDispatch(m));
            },
            immediate: true
        }
    }
};
</script>

