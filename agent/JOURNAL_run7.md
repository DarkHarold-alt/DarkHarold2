# Siebter Lauf — der Diplomat (ab 2026-12-14)

Charakter: **Mira**, weiblich, 25. Kampfschwierigkeit: Normal (Voreinstellung).
SPECIAL (mit Gifted): ST 5 · PE 7 · EN 5 · CH 9 · IN 10 · AG 7 · LK 4 — Traits: Gifted, Good Natured.
Tag-Skills: Speech (70), Barter (61), Science (50). HP 30, AP 8, Tragkraft 150.
Absicht: Konflikte mit Worten lösen, wo das Spiel es erlaubt; Kampf nur, wenn er erzwungen ist
(als „Kampf erzwungen" mit Grund vermerkt). Perks: Presence / Magnetic Personality / Negotiator / Educated u. ä.

Editor-Werte gegen CE `skill.cc` `skillGetValue` nachgerechnet: Speech 5·CH 45 + Tag 20 − Gifted 10 + Good Natured 15
= 70, Barter 4·CH 36 + 20 − 10 + 15 = 61, Science 4·IN 40 + 20 − 10 = 50, Small Guns 5 + 4·AG 33 − 10 − 10 = 13. Stimmt.

Dev-Server: Port 8130 (Startkonfiguration `dh2-agent-7`), eigene IndexedDB. Exportierte Stände heißen
`r7_<nr>_<ort>` (in `<Hauptcheckout>/agent_saves/`). Helfer: `agent_saves/r7_helpers.js` im Worktree
(Kopie der Lauf-5-Helfer, gitignored). Fehlernummern: **CA360–CA379 / AG210–AG229**.

Erstellung: Editor per JS-Ereignissen (Plus/Minus `mousedown`, Traits/Tags `onclick`, Name über das Eingabefeld
des Popups, Geschlecht über `femoff`).

## Verlauf

### 1. Tempel der Prüfungen (Level 1) — Kampf erzwungen

- **Kampf erzwungen:** Ameisen und Skorpione greifen auf Sicht an, der Tempel hat keinen Gesprächsweg. Mit Fäusten
  (Unarmed 34 %, Good Natured −10) und 18–30 HP drei Tode. Gerettet hat Ausweichen: Ebene 0 direkt nach Norden zur
  verschlossenen Tür (108,55), **Lockpick 14 % beim ersten Versuch**, Skorpione und Ameisen am Topf nie berührt.
- Ebene 1: Sprengstoff aus dem Topf (115,97) nach mehreren Anläufen (Helfer lädt bei HP ≤ 6 neu statt zu sterben).
  Die versiegelte Tür ist das Objekt `AIBkDor` bei **(122,71)** — nicht (118,72) wie in Lauf 2 notiert (das war der
  Spielerstandort). Ein erster Sprengsatz bei (118,73) zerstörte sie nicht; bei (122,72) schon. Beide Male
  „detonates prematurely" (Traps 14 %, CE halbiert die Zeit), Mira lief rechtzeitig weg.
- Ebene 2: **Cameron per Sprechen** („Accidents do happen…"). `actemvil` Node015 besteht automatisch, wenn Speech
  getaggt ist (`metarule(METARULE_SKILL_CHECK_TAG, 14)`), sonst `roll_vs_skill(SPEECH)`. Option „I disagree…" erscheint
  nur mit getaggtem Speech — so auch im Spiel. +600 XP beim Betreten des Dorfs (wie Lauf 4).
- Tod → Hauptmenü lädt die Seite neu (`returnToMainMenu`, CE `_game_user_wants_to_quit = 2`): das sah zuerst wie ein
  äußeres Neuladen aus — ist es nicht. Helfer müssen danach neu geladen werden.

### 2. Arroyo, Klamath, Den (Level 2)

- Ältester: Flasche, 152 $. Arroyos Nebenquests (Pflanzen, Hund, Speer) ausgelassen: Kampf oder Gecko-Jagd.
- **Klamath, Whiskey Bob:** „$50 doesn't sound like nearly enough" → `kcbob` Node014 `roll_vs_skill(BARTER)` (61 %)
  bestanden, 65 $ statt 50 $; danach zurück zu Node012 (Option wieder „OK, I'll do it", Feilschen gesperrt über
  `LVAR_14_before`) — wie im Skript. Die Destille liegt auf der Fallenjägerwiese: zwei kleine Geckos griffen an
  (**Kampf erzwungen**, Tiere), Mira fiel auf 6 HP → neu geladen, Auftrag offen gelassen.
- **Sulik:** 350 $ Schulden bei Maida, kein Feilsch- oder Sprechzweig (Maida nennt nur den Betrag).
- Vics Haus: Radio, Rohrgewehr, 10mm JHP, Stimpak, Karten (Vic ist fort — kein Diebstahl an Anwesenden).
- Reise Klamath → Den mit neuem Helfer `DTRAV`: friedliche Begegnungen verlassen, bei Kampf neu laden (diesmal keine).
- **Den, Fred:** „Pay up the full amount!" → `dcfred` Node987 `roll_vs_skill(SPEECH, 0)` (70 %): erster Versuch
  misslungen (Node025: Fred will die Hälfte), nach Neuladen bestanden; Rebecca teilt (+100 $, Level 2).
  Die Option „Becky says you owe her $500" (Lüge) nicht genommen.
- Level 2: Speech 70 → 90, Barter 61 → 81 (je 10 Punkte, getaggt 2 %/Punkt).
- **Kirche:** Tyler — „Well, he wants to be sure." (IN ≥ 6) → `dctyler` Speech-Probe bestanden, „You manage to fast
  talk your way inside" +500 XP, Kisten +500 XP, Lara zahlt 200 $.
- **Vic:** Metzger („Can I see him?") erlaubt den Besuch; der Wächter (`dcvicgrd`) bietet mit Science die Option
  „I'm fairly skilled in the sciences, maybe I could help?" — lässt Mira hinein. Vic nimmt das Radio
  (`GVAR_DEN_FLAG_2 | 4194304`), Metzger will danach 1000 $. Der zweite Weg „Can't we work something out?"
  (`dcmetzge` Node026, CH > 5 und weiblich) ist ein sexueller Gefallen — nicht genommen; Vic bleibt, bis das Geld reicht.
- Smitty (Moms Essen): Stimpak. Rebeccas Buch vom Friedhof: 80 $.
- **Bewusst ausgelassen:** Laras Bandenkrieg gegen Tyler (Metzgers Erlaubnis einholen) — führt zu einem Kampf.
- **AG210** (behoben): die Waffen-Notiz bewertete leere Hände immer mit 0.

- Level 3: Perk **Presence**; Speech 100, Science 70, Barter 91. Annas Medaillon über Mom → Joey (+250 XP).
- Barter-Formel gegen CE `inventory.cc _barter_compute_value` nachgerechnet: Flick 80, Mira 81 → 1050 Basiswert
  kostet 2091 — stimmt auf den Dollar.

### 3. Modoc und die Slags (Level 4) — ganz ohne Kampf

- Jo: Geisterfarm-Auftrag (GECK-Hinweis als Lohn), Balthas: Jonny suchen. Laddie schließt sich nur über
  `GVAR_LADDIE_STATE` an (ausgelassen).
- Geisterfarm → Teppich → `gstcav1`: Slags friedlich, Vegeir gibt die Botschaft („Yes“). `gstcav2`: Jonny gefunden.
  Rückweg aus `gstcav1`: die Leiter bei **(101,144)** (Szenerie mit `destinationMap 24`) — das einzige Ausgangsgitter
  der Karte führt nur nach `gstcav2`.
- Jo nimmt die Botschaft, will aber Beweise: **Karl** (Den Ost, `mckarl` „What's your story?“ → `GVAR_KARL_STATE = 1`)
  und die **Pfähle** (`migstprp` description_p_proc: PE-Probe, PE 7 bestanden → „dummies, covered in brahmin innards“,
  `GVAR_MODOC_BODIES = 1`). Danach Jo: „Now will you talk to the leader of the Slags?“ → **+3500 XP, Modoc gerettet**,
  Level 4. Vegeir (Handel bestätigt): Sturmgewehr; Jonny-Geleit nach Modoc; Balthas: Kampflederjacke.
- Jo verspricht Ware „at basically my cost“, aber „What do you have to trade?“ ruft `gdialog_mod_barter(0)` — CE
  `game_dialog.cc gameDialogBarter` setzt damit den Modifikator auf 0 zurück (auch in CE kein Rabatt). DH2 = CE.
  Sturmgewehr (Angebotswert 1348) gegen Dynamit + Stimpak (Preis 1344) getauscht.
- Level 4: Barter 91 → 101, Repair 20 → 35.
- **Mit Sulik reden im Maisfeld:** „You cannot get there.“ Kein DH2-Fehler: CE `_can_talk_to` prüft
  `_combat_is_shot_blocked`, und `_make_straight_path_func` prüft auch das Startfeld — Mais ist NO_BLOCK, aber nicht
  SHOOT_THRU, blockiert also in CE genauso. Begleiter rüsten die Waffe aus dem Inventar selbst im Kampf aus
  (`_ai_switch_weapons`, portiert) — der Agent-Hinweis „better weapon in inventory“ ist nur eine Notiz.
- **Reise-Lehre (Agent):** Mit `encounter_interval=24` würfelt DH2 einmal pro 24 Spielstunden ab Öffnen der Weltkarte.
  Mein alter Reisehelfer hatte `r7_trav` mitten in einer Wegelagerer-Begegnung überschrieben, jedes Neuladen startete
  daher dort — das sah wie „immer dieselbe Begegnung“ aus. Der neue `DTRAV` (in `r7_helpers.js`) lädt neu, macht je
  Versuch eine andere Zahl kleiner Schritte (der Recorder sät pro Aktion aus Spielstand-Seed + Aktionsindex) und bricht
  ältere Läufe ab.
- **Horrigan-Szene** (`gammovie`, nach Tag 35, CE `wmRndEncounterOccurred`): läuft durch und gibt die Eingabe nach
  ~40 s frei (`ECBdyGrd` Sequenz 12 `game_ui_enable`). Mein Helfer hatte die Karte vorher mitten in der Szene verlassen
  (Klick auf das verborgene Weltkarten-Ziel) — danach blieb die Eingabe auf `desert1` gesperrt; Agentenfehler, der Helfer
  wartet jetzt auf `game_ui_enable`. Beobachtung (nicht behoben, kosmetisch): `animate_move_obj_to_tile(dude_obj, 22307, 1)`
  in Sequenz 1 bewegte Mira nicht (Weg mit 18 Schritten existiert, keine Warnung) — Kandidat für später.
- Ausgelassen: Cornelius' Uhr (Dynamit), Farrels Ratten (Kampf), Karl die Heimkehr-Botschaft überbringen.

### 4. Vault City und Gecko (Level 5) — friedlich, Kraftwerk repariert

- Reihenfolge nach der Lehre aus Lauf 4: **erst Harold** (gcharold Node048 setzt bei Plant 0 `GVAR_GECKO_ASSIGNED`
  und Plant 5), dann Vault City — Lynette nicht angesprochen.
- **Gordon** (geckjunk): Wirtschafts-Holodisk („I might be able to show the data…“ → „Okay, I'll take the disk“).
- **Lenny** schließt sich an: GECK-Frage → „Vault 13 owes us one“ → Necropolis-Erinnerung → „Will you join me?“
  (gclenny, kein Wurf). Gruppe: Sulik + Lenny, Mira CH 9.
- **Wallace** (vcwalace): zwei CE-treue Hürden. (1) `map_enter_p_proc` zeigt ihn nur 7–18 Uhr (nachts versteckt,
  `set_obj_visibility`). (2) `talk_p_proc` → Node003 (nur ein Float), solange `party_member_obj(PID_LENNY)` — der Ghul
  muss raus. „I need you to wait here“ (gclenny Node1002) ruft `party_remove` auf; danach redet Wallace.
  Tagespass per Speech-Kette „very important … First Citizen“ → „vital … good word“ → „can't tell you personally“ →
  „extreme urgency“ — ohne Bestechung, ohne Sklavenangebot.
- **Joshua**: Barkus, „Mira's Syndrome“-Lüge → frei (+500 XP, 459 = 2); Amanda: Float + 32 $ (459 = 3).
- **McClure**: „part that could fix Gecko's power plant“ → Plant 6; Gordons Disk übergeben, Herkunft ehrlich genannt
  (+750 XP, Level 5). **Randal** gibt den Regler (Hy-Mag).
- **Festus** (geckpwpl): Tür (110,123) per gelber Karte aus dem Spind (103,92). Drei Speech-Stufen auf Anhieb bestanden
  (Speech 100) → **Kraftwerk repariert, Plant 9, +4250 XP**.
- Level 5: Repair 35 → 50, Science 70 → 80.
- Agentenfehler: zweimal wählte meine automatische Antwortwahl die erste Option („None of your business“ bei McClure,
  zweimal die Absage bei Gordon). Seither nur noch explizite Antwortmuster (`DP([...])`); McClure neu geladen.
- Reisezeit Vault City ↔ Gecko: rund 2–3 Spieltage zu Fuß (Gebirge). Nicht nachgemessen, nur notiert.

### 5. Broken Hills (Level 6) — Verschwörung friedlich aufgedeckt, Luftreiniger an Radon gescheitert

- **CA360 (DH2-Fehler, behoben):** Ankunft in Broken Hills im Kampfmodus, ohne Feind. Die Kampfanfrage einer
  Karawanen-Begegnung (zwei Gruppen, `scriptsRequestCombat`) ging über die Weltkarte mit und startete in der Stadt
  mit dem Angreifer der alten Karte. CE `scripts.cc scriptRemove → _scripts_clear_combat_requests` (beim Kartenwechsel
  über `_obj_remove_all → _scr_remove_all`). Fix in `loadMap`.
- **Marcus**: Vermisstensuche „for free“ angenommen; Beitritt erst „when things calm down“ (hcmarcus Node001a: Mine
  7–9 **und** Verschwörung 7/8 bzw. Gefängnis 7). Rekrutierungsgrenze im Skript: Gruppe − 1 ≥ CH/2 + Magnetic
  Personality → bei CH 9 bis zu 4 Begleiter.
- **Verschwörung**: Bei Jacob als Mutantenhasserin ausgegeben („I hate them“ → „Why not fight back?“ → „Sure!“), Auftrag
  Manson und Franc zu befreien angenommen und sofort bei Marcus gemeldet („About Jacob and Aileen…“) →
  **+2500 XP, Karma +20, Stadtruf +10**; Jacob und Aileen sitzen in der Zelle — ohne Kampf. Level 6.
- **Perk Level 6**: Negotiator (Speech 110, Barter 111). Agentenfehler: mein Skill-Helfer drückte Enter in den
  Perk-Dialog (wählte Adrenaline Rush); Charakterbildschirm mit Esc verworfen (CE: alles zurück), neu gewählt.
  Skillpunkte erst beim Öffnen des Charakterbildschirms (CE `characterEditorUpdateLevel`) — 20 Punkte in Repair (70).
- **Zaius**: Luftreiniger-Auftrag, Barter-Kette (hczaius Node016a, Modifikator −25/−50/−75): Chancen 86 → 61 → 36 %
  (Barter 111) stimmen exakt; 500 → 600 → 700 $, dritter Wurf (37 vs 36) verfehlt → 700 $, Hälfte (350) vorab.
- **New Reno**: Renesco (newr3) — Minenteile für 100 $ (BH_MINE 3 → 5). Weg newr1 → newr2 (55) → newr3 (56).
- **Barterpreis geprüft** (Doc Holliday): 860 $ Grundwert → 599 $ = CE `_barter_compute_value`
  ((160+110)/(160+111) · 2 · 860 · 0,35; Skriptmodifikator −50 + Reaktion −15). Liz: 3 Stimpaks gegen Dynamit + Rad-X.
- **Kampf erzwungen — Minenboden (broken2 Ebene 2)**: ~25 Riesenameisen, Skorpione, ein Lesser Deathclaw zwischen
  Eingang (149,143) und Luftreiniger (40,69); nur ein Ein-/Ausgang. Dazu **Radongas** (broken2 `CauseDamage`): alle
  20 Ticks 10–15 Schaden an Mira und jedem Begleiter, außer in Power Armor, solange BH_MINE < 7. DH2 = CE geprüft:
  10 Ticks/s außerhalb des Kampfes (CE `_script_chk_timed_events`), 5 s je Kampfrunde (`_combat_sequence`), der Timer
  feuert danach (`processTimeJump`). Drei Versuche: Luftreiniger zweimal repariert (+1500 XP, BH_MINE 7), beide Male
  auf dem Rückweg durch Ameisen gestorben; einmal vorher am Radon. **Verschoben, bis Mira Power Armor hat.**
  Agentennotiz: der Kampfmodus schützt nicht vor Radon (5 s je Runde); kein Bug.
- Zurückgeladen auf `r7_66_stims` (broken1, Minenteile, 3 Stimpaks, Level 6, 221 $).

### 6. NCR, Vault 15, Vault 13, San Francisco, Navarro (Level 6 → 8) — alles ohne Kampf

- **Vault 15**: Rebecca → „I'll try to help you“ (293 = 11) → Dalia („a young girl's life is at stake“) räumt den Weg.
  **Phil** im geheimen Eingang: „Hand over the girl…“ → „if we fight, one of us will die… let's end this peacefully“ →
  Zellenschlüssel. Chrissy befreit, Rebecca berichtet Zeke; Zeke gibt die V15-Schlüsselkarte („Where is the vault
  entrance?“), die Aufzugstür öffnet ohne Fallenschaden (+2500 XP). Computer BSComp1 (Ebene 2): Science 80 %, erster
  Wurf verfehlt (94), zweiter gelingt → Vault 13 auf der Karte (bscomp1: `roll_vs_skill` ohne Abzug, Wiederholung
  erlaubt).
- **Vault 13 / Gruthar**: GECK-Frage → „not exactly sure what it is myself“ → „You don't know me well enough to trust
  me…“ → Vertrauen (Gruthar „sense little evil in you“), Computerauftrag (487 = 1, +2000 XP, Level 7).
  Das Sprachmodul fehlt noch: Vault-City-Tresor (vivltdor: `get_critter_stat(dude_obj, STAT_st) < 8`) — mit der
  Navarro-Rüstung jetzt ST 9. **GECK bewusst noch nicht genommen**, damit Gruthar ihn nach der Reparatur übergibt.
- **San Francisco / Matt** (fcfmatt): BoS-Gespräch bis „What the hell. I must be crazy, but I'll do it.“ → 565 = 3,
  Navarro auf der Karte.
- **Reise SF → Navarro**: über 30 Neuladungen (Höhlen-Aliens, Geckos in cave2, Gebirgsbegegnungen), zwei Tode
  (Seite lädt ins Hauptmenü). Outdoorsman: CE `wmRndEncounterOccurred` nimmt den besten Wert der Gruppe (Sulik 50) —
  Mira mit 20 Punkten mehr hätte nichts geändert. Am Ende eine Reise ohne Begegnung.
  Agentennotiz: EXITTO(-2) in sfchina lief über das Ausgangsgitter nach sfchina2; Wegpunkte (98,158) → (101,164).
- **Navarro, komplett per Gespräch** (Sulik und Lenny vor dem Tor „wait here“, sonst Alarm — ccqmstr Node001
  `METARULE_PARTY_COUNT`):
  - Chris: „Ever hear of the Enclave?“ → „I want to join“ → „I'm serious“ (Speech −10) → Passwort, +1500 XP.
  - Torwache: „new recruit“ → „Sheepshead“. Dornan (Drill Sergeant): „The base didn't issue me any“ → zur Waffenkammer.
  - **Quartermaster** sagt nur „I'm busy right now“: ccqmstr Node007 setzt `LVAR_Suited_Up = 1` *vor* der Abfrage
    `== 0` — Originalskript, CE identisch, kein DH2-Fehler. Die **Fortgeschrittene Powerrüstung** liegt im Spind
    (117,56) der Waffenkammer — als „standard issue“ genommen und angezogen (ST 5 → 9).
  - Vertibird-Pläne: Techniker (cctech1 „Where are they kept?“ → MVAR_Plans) → Quincy „I was told by a tech…“ →
    „Yeah, that's the guy“ (Raul) → Freigabe → Spind (73,68), +3500 XP. Kein Alarm.
  - Tanker-FOB: Koch („Where's Enclave main base located?“ → „Fob?“) setzt GVAR_NAVARRO_FOB = 1. Türwache: die
    Putzkolonnen-Ausrede scheitert ohne Wurf (er hatte sie gerade angekündigt), „we got a call from base security“
    gelingt → Kommandant: „The Fob is in the locker over there.“ Spind (73,84). Versehentlich das Kartenspiel aus
    demselben Spind mitgenommen (Slot 0) — Agentenfehler, belanglos.
- Stand: Level 8, 30 500 XP, APA, Vertibird-Pläne, Tanker-FOB, Gruppe Sulik + Lenny. Save `r7_89_nav_party`.

### 7. Broken Hills abgeschlossen, Vault City Bürgerin, G.E.C.K. (Level 8 → 11)

- **Matt** (fcfmatt): Vertibird-Pläne abgegeben → 565 = 4, +20 000 XP, Level 10. Level-ups: L7 Lockpick +20,
  L9 Perk **Magnetic Personality** (über `pickPerk`), L10 Lockpick 55 / First Aid 59 / Doctor 46.
- **Broken Hills, Mine mit APA**: Begleiter oben geparkt, Mira allein in der Fortgeschrittenen Powerrüstung —
  broken2 `CauseDamage` verschont Power-Armor-Träger, kein Radonschaden. Luftreiniger (hspurify) mit den Minenteilen
  repariert: 302 = 7, +1500 XP.
  **Kampf erzwungen**: Riesenameisen auf Minenebene 2 greifen beim Anblick an (Tiere, kein Dialog, einziger Weg).
  Hinweis: ein ferner Kleiner Todeskrallen-Gegner hielt den Kampf offen — CE `_combat_should_end` beendet ihn nicht,
  solange ein Feindseliger übrig ist; erst „Kampf beenden“ (Enter, CE `combatAttemptEnd`). DH2 = CE, kein Bug.
- **Marcus** angeworben: „You wanna travel with me?“ → „Yes“, ohne Wurf (CH 9 mit Magnetic Personality →
  Gruppenlimit reicht für drei Begleiter: Sulik, Lenny, Marcus). Zaius zahlt den Rest (302 = 9).
- **Vault City, Bürgerschaft per Gespräch**: Die Torwache (VCGatGrd) verlangt den Tagespass und durchsucht Mira
  („you're clean“); Marcus und Lenny mussten vorher draußen „wait here“ (Wache Node007/Node008: Mutanten/Ghule
  dürfen nicht hinein). Der Vault-Eingang lässt nur Bürger durch. **McClure** („I repaired Gecko's plant“,
  vcmclure Node046): Bürgerpapiere ohne Test, GVAR_VAULT_CITIZENSHIP = 1, Ruf +10.
- **Sprachmodul**: vctyvlt Ebene 1. Die verklemmte Tür (VIVltDor) geht mit ST 9 auf („raw physical strength“),
  der Fußspind (109,131) liegt aber hinter der verschlossenen, verminten Nachbartür (VIVltDr2, Lockpick −50 → 5 %).
  Sieben Versuche bis zum Erfolg; ein kritischer Fehlschlag hätte das Schloss verklemmt (`jam_lock`) — deshalb
  vorher gespeichert. Falle nicht ausgelöst.
- **Reise Vault City → Vault 13** mit einer Neuladung (Kampfbegegnung).
- **Vault 13**: OSComptr „Open it up and look inside“ → Sabotage am Sprachmodul; Modul eingesetzt → „The system is
  repaired.“ Gruthar: „You have restored my faith in humans“ → **G.E.C.K. übergeben**, +5000 / +4000 XP, Level 11.
  Kein Deathclaw angegriffen.
- **NavCom-Teile**: Spind (97,106) auf vault13 Ebene 2, Lockpick nach 3 Versuchen. Kein Alarm.
- Stand: Level 11, 62 395 XP, Speech 110, Barter 111, Science 80. G.E.C.K., NavCom-Teile, Tanker-FOB, APA.
  Gruppe Sulik, Marcus, Lenny. Save `r7_111_navcom`.

### 8. San Francisco, Tanker — Lauf gestoppt (Level 11)

- **Tanker-Bedingungen** (fstnkcmp): Abfahrt braucht `GVAR_SAN_FRAN_TANKER` Bit 8 (Treibstoff) und Bit 4 (NavCom im
  Navigationsrechner, Feld 13916 = (116,69) Ebene 0). Statusabfrage am Brückenterminal setzt Bit 1 (und FALLOUT_2 = 6).
  **Matt** (fcfmatt) setzt Bit 4 + 8 nur in Node028 — dem Dialog für niedrige Intelligenz. Der normale Node020 gibt
  die 20 000 XP, aber keinen Treibstoff, keine NavCom. Originalskript, kein DH2-Fehler; vermerkt.
- Friedliche Treibstoffwege gibt es (Badger gegen Geld oder Suze-Gefallen, Dave Handy über die Vikki-Nebenquest,
  Shi-Chemiker gegen gehärtete Powerrüstung) — nicht mehr erreicht.
- **Tanker-Wege** (Treppen-/Leiterziele nach CE `dest & 0x3FFFFFF`, Ebene `dest >> 29` dekodiert):
  Deck (Ebene 0) → Luke (82,104) → Laderaum (Ebene 1). Die Brücke (Ebene 0, (89,68)) erreicht man über die
  Laderaum-Treppe (97,68). Der **Navigationsraum** (Konsole (116,69), bedienbar nur aus dem Raum (115–120,70–74))
  ist nur über den Laderaum hinter der **FOB-Tür** (125,89) und die Leiter (124,83) erreichbar; vom Deck aus nicht
  (mit dem Spiel-Pathfinder geprüft).
- **Kampf erzwungen, nicht gewonnen:** Der Laderaum ist voller Aliens (Tough Aliens, Floater, Centauren, ~16 Tiere,
  kein Dialog). Versuche:
  1. Ganze Gruppe, Kampf: Sulik fiel, kaum Treffer.
  2. Mira allein in APA zur Brücke durchgelaufen (DASH): gelang, nur ein verkrüppeltes Bein. Suze (Badgers Freundin) starb im Laderaum
     durch die Aliens. Der Navigationsrechner war von der Brücke aus aber nicht erreichbar (s. o.).
  3. Allein zum FOB-Terminal: Aliens versperren die Gänge (99,77), (109,103); bei (109,111) HP 19 → abgebrochen.
  4. Mit Marcus + Lenny als Ablenkung: Lenny fast tot, Mira festgesetzt.
  5. Marcus mit 250 Schuss 5mm (beim Waffenhändler gekauft, per Steal/Plant übergeben): Lenny starb an Marcus'
     Minigun-Salve (Eigenbeschuss, 177 Schaden).
  6. Nur Marcus: nach 5 Minuten 14 Aliens übrig, Marcus 37/130 HP → abgebrochen.
  Ein Diplomaten-Build (Small Guns 33, Unarmed 42, Schlagringe) kommt hier nicht durch; der Kampf ist im Spiel
  vorgesehen (Kapitän Ron Meyers: „I heard what you did for my men“).
- **Geprüft, CE-treu (kein Fehler):**
  - Marcus wechselte bei zu wenig AP für die Minigun auf die **Leuchtfackel** und warf sie (CE `_ai_try_attack` →
    `COMBAT_BAD_SHOT_NOT_ENOUGH_AP` → `_ai_switch_weapons`). Danach boxte er mit leeren Händen: Floater haben im
    Proto `bodyType` 0 (Zweibeiner) und keine Waffe — CE `_ai_try_attack` zieht dann keine Waffe. Die Fackel aus seinem
    Inventar genommen, danach blieb die Minigun in der Hand.
  - Steal/Plant an einem Begleiter lässt seine Handwaffe in der Hand (CE `inventoryOpenLooting` nimmt sie nur für die
    Sitzung heraus; DH2 blendet sie nur aus).
  - Tanker-Händler (fctnkmer) handelt nur 8–21 Uhr (Node007 sonst); der Waffenhändler hat keine Stimpaks.
- Agentennotiz: einmal hing die Seite (alle Aufrufe liefen 45 s ins Leere) — vermutlich zwei Hintergrundschleifen
  gleichzeitig (DASH + Warteschleife); nach Neuladen nicht wieder aufgetreten, kein Fehlerbericht.
- Stand am Ende: Level 11, Saves `r7_115_bridge` (Brücke, nach dem Durchlauf), `r7_124_marcus_only` (Deck an der
  Luke, Marcus in der Gruppe, Sulik + Lenny warten am Hafen bzw. auf Deck, Fackel entfernt, 250 Schuss bei Marcus).

## Diplomatie-Bilanz

**Per Gespräch gelöst** (ohne Kampf): Cameron (Tempel), Whiskey Bobs Preis, Freds Schulden (Den), Tyler/Kirche,
Vic beim Metzger (Science-Option), Modoc ↔ Slags (Geisterfarm, Beweise von Karl und den Pfählen), Gecko-Kraftwerk
repariert statt abgeschaltet, Wallace' Tagespass ohne Bestechung, Joshua frei, Broken-Hills-Verschwörung aufgedeckt,
Vault 15 (Rebecca, Dalia, Phil, Zeke — Chrissy ohne Schuss befreit), Gruthar/Vault 13 (Vertrauen, Computer
repariert, G.E.C.K. übergeben), Matt (BoS), **Navarro komplett ohne Alarm** (Passwort, Rüstung, Vertibird-Pläne,
Tanker-FOB), Vault-City-Bürgerschaft über McClure. Begleiter: Sulik (bezahlt), Lenny und Marcus ohne Wurf (CH 9 +
Magnetic Personality).

**Kampf erzwungen** (immer Tiere ohne Dialog): Tempel der Prüfungen, Geckos an Bobs Destille, Riesenameisen in der
Broken-Hills-Mine, Aliens im Tanker-Laderaum (nicht gewonnen → Lauf gestoppt).

**Skill-Checks und Formeln gegen CE geprüft:** Speech-/Barter-/Science-Proben (`roll_vs_skill`, getaggte
Auto-Erfolge), Barter-Preis (`_barter_compute_value`, auf den Dollar), Begleiter-Limit nach CH, Reaktion/Karma in den
Wach- und Ratsskripten, Treppen- und Leiterziele, Radon nur ohne Power Armor.

**DH2-Fehler in diesem Lauf:** CA360 (Kampfanfrage einer Begegnung ging in die Stadt mit, behoben),
AG210 (Agent-Waffennotiz, behoben). Sonst nur Originalskript-Eigenheiten (Matt Node020, ccqmstr Node007).

**Nicht erreicht:** Treibstoff, NavCom-Einbau, Bohrinsel (Granite, Horrigan, Murray), Abspann. Grund: der Laderaum
des Tankers ist ein erzwungener Kampf gegen ~16 Aliens, den die Diplomatin auch mit Marcus nicht übersteht.
