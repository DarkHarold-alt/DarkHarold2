# Claudes Reisetagebuch — DH1, zweiter Durchlauf (möglichst viele Quests)

Gespielt über `window.dh2agent` in `play.html#agent&nomovies&game=dh1` (Lua-Backend), wie im ersten Lauf
(`JOURNAL_DH1.md`). Ziel diesmal: das Ende erreichen und unterwegs so viele Nebenquests wie möglich
erledigen. Max hatte im ersten Lauf vor den Vats zu wenig Level, deshalb wird früh gelevelt.

Charakter: **Albert** (vorgefertigter Charakter), Schwierigkeit Easy. SPECIAL: ST 5 · PE 6 · EN 4 · CH 9 ·
IN 6 · AG 4 · LK 6 — Traits: Skilled, Good Natured. Tag-Skills: Small Guns, Speech, Barter. Start: HP 28.
Gewählt, weil Charisma, Intelligenz und Sprechen viele Gesprächswege öffnen, die Max verschlossen blieben.

## Verlauf

1. **Höhle vor Vault 13.** Die Ratten griffen gruppenweise an; mit der 10mm-Pistole ohne Schaden durch.
2. **Shady Sands.** Ian schloss sich ohne Bezahlung an: Albert bot ihm einen Anteil an der Beute statt der
   üblichen Gebühr. Aradesh erzählte von den Radskorpionen, Seth führte Albert zur Höhle.
3. **Radskorpion-Höhle.** Neun Skorpione, keiner traf Albert. Danach Level 2, alle Punkte in Small Guns.
   Zurück im Dorf dankte Aradesh. Razlo nahm die Giftsäcke und machte daraus ein Gegengift (+250 XP),
   allerdings erst am Morgen: nachts schickt er Besucher weg. Kurz mit Tandi gesprochen.
4. **Junktown, erster Versuch.** Albert kam mit gezogener Pistole ans Tor. Kalnor ermahnte ihn und griff an,
   weil die Waffe nach dem Gespräch noch in der Hand war. Das ist Skriptverhalten (wie im ersten Lauf).
   Neu geladen, Pistole vor der Abreise weggesteckt, danach kein Problem.
5. **Killian und Gizmo.** Nach dem ersten Gespräch mit Killian tauchte der Attentäter Kenji auf. Albert half,
   ihn zu erschießen; Killian heuerte ihn danach an, Beweise gegen Gizmo zu sammeln, und gab ihm Wanze und
   Tonbandgerät. Im Casino ging der erste Versuch schief: Ein unbedachter Gesprächsweg ließ Gizmo Albert
   hinauswerfen, und beim zweiten Ansprechen griff Leibwächter Izo an (Skript: verärgerter Gizmo).
   Neu geladen und den Gesprächsbaum im Skript nachgelesen: Wer mit dem Tonbandgerät in der Tasche auf
   Gizmos Mordangebot eingeht, hat sein Geständnis. Killian nahm das Band an (+500 XP), Level 3.

6. **Hub, Beth und ein Ladefehler.** Albert wollte bei Beth die Metallrüstung kaufen, aber nach dem Laden
   eines Spielstands im Hub war ihr Angebot leer. Ursache war ein Engine-Fehler beim Laden (siehe unten). Nach dem
   Fix kaufte Albert die Rüstung für 674 Kronkorken (AC 14). Beim Sheriff und bei Irwin gab es keinen Auftrag
   für ihn; Irwin will erst einen stärkeren Helden.
7. **Crimson Caravan.** Demetre und Keri heuerten Albert an, Abfahrt erst am 3. Januar. Albert ruhte zwei
   Wochen. Auf der Hinfahrt besiegte die Karawane vier Raider, Ziel war die Brotherhood. Den Rückweg habe ich
   zweimal versucht: 12 bzw. 7 Raider und eine Gottesanbeterin. Beim ersten Versuch hielt Albert die
   Schrotflinten-Munition in der Hand statt der Waffe (meine falsche uid nach dem Laden), beim zweiten
   hatte er nach wenigen Runden 5 HP. Für Level 3 ist der Rückweg zu groß; das kenne ich schon aus dem
   ersten Lauf (Originalverhalten). Albert blieb deshalb bei der Brotherhood, der Lohn der Rückfahrt fiel weg.
8. **Brotherhood.** Cabbot nahm Albert als Anwärter an: Die Aufnahmeprüfung ist der Gang in den Glow.
   Albert reiste allein ohne Begegnung zurück in den Hub. Bei Beth kaufte er Schrotpatronen und zwei
   Granaten, bei Mitch ein Seil und drei RadAway, bezahlt mit den Ersatzwaffen. Rad-X gab es nirgends.
9. **Necropolis.** Im Hotel gibt es nur Ghule. Unten in der Kanalisation lagen vier Riesenratten, dann
   führte der Weg in die Unterwelt der Undergrounder. Beim ersten Gespräch mit ihrem Anführer griff er an.
   Mein Raster für die Antworten hatte einen Ast gewählt, der im Skript Kampf bedeutet. Darauf habe ich einen
   Helfer gebaut, der den Gesprächsbaum aus dem Lua-Skript liest (siehe Werkzeug). Mit ihm verlief das
   Gespräch friedlich, und der Anführer erklärte den Weg zur Vault.
10. **Watershed.** Der Einstieg zu Vault 12 ist ein Kanaldeckel in einem ummauerten Raum. Man erreicht ihn
    nur über eine Leiter, die oben in einem Gebäude des Watershed endet. In das Gebäude führt allein der
    Pumpenraum, den die Supermutanten bewachen. Harry sprach Albert unterwegs an. Viele seiner Antworten
    führen in den Kampf, eine davon ins Aufgeben, und dann landet man in den Vats. Nach einem missglückten
    ersten Versuch half der Gesprächshelfer, mit Regeln für Skillwürfe: Der zweite Speech-Wurf gelang,
    Harry ließ Albert in Ruhe.
11. **Vault 12 und der Wasserchip.** Der Ghul-Wachposten am Eingang greift jeden an, der ihm näher als sechs
    Felder kommt. Das ist Skriptverhalten, ein Gespräch gibt es nicht. Albert erschoss ihn. Mit dem Aufzug
    ging es zur untersten Ebene, wo zwei weitere Wachen fielen. Am Wassercomputer nahm Albert den Chip im
    ersten Versuch heraus (+2500 XP, Level 4). Die 17 Skillpunkte gingen in Repair (jetzt 73).
12. **Die Wasserpumpe.** Mit Repair über 60 lohnte sich die Pumpe der Undergrounder. Das Ersatzteil lag in
    der Kanalisation unter dem Watershed. Albert holte es, kämpfte gegen Ratten und baute es oben im
    Pumpenraum ein (+1000 XP).

13. **Chip abgeliefert.** Zurück in Vault 13 nahm der Overseer den Chip (+7500 XP, Level 6). Die Punkte
    gingen in Sneak (79) und Lockpick (69). Ein Perk war nicht offen: Mit dem Trait Skilled kommt er nur
    alle vier Level, und Awareness war schon gewählt.
14. **Der Glow.** Mit dem Seil am Kraterrand ging es hinunter. Die Holodisk für die Brotherhood liegt bei
    einer Leiche auf der ersten Ebene, zusammen mit einer gelben Schlüsselkarte. Unten verteilen vier
    unsichtbare Strahlungsfelder (Spatial-Skripte, je 20–50 Rad pro Feld) die meiste Strahlung. Die
    Routenplanung um die Felder half nur halb: Ian läuft auf eigenem Weg hinterher, und betritt er ein Feld,
    bekommt Albert die Strahlung ab. Das Skript bestraft immer den Spieler, und in CE prüft jedes bewegte
    Objekt die Spatials, also ist das Originalverhalten. (Ian hätte man im Gespräch entlassen und später
    wieder aufnehmen können, das fand ich erst in Schritt 28.) Albert
    kam mit etwa 525 Rad heraus und nahm seine drei RadAway.
15. **Zwei Engine-Fehler auf der Weltkarte.** Auf der Reise stieg die Strahlung weiter, bis über 10 000,
    und die RadAway wirkten nicht. Siehe Engine-Fehler. Nach den Fixes wirkten sie (−375 Rad, Stand 159),
    und es kam die normale Strahlungsmeldung.
16. **Brotherhood-Anwärter.** Cabbot nahm die Holodisk; Albert ist jetzt Initiate. Unterwegs zwei
    Radskorpion-Begegnungen, ohne Probleme.

17. **Militärbasis, Tor.** Die Mutanten am Tor und am Zaun ließen sich mit Speech belügen (jede Wache
    einzeln; nach dem Laden eines Spielstands sind die Skriptvariablen außer den LVARs wieder auf null, wie
    in CE, also muss man erneut reden). Ohne passende Antworten endete der erste Versuch im Kampf.
18. **Die verschlossene Tür.** Die Dietriche (pid 84) nimmt das Türskript nicht an, es verlangt den
    elektronischen Dietrich (pid 77); das steht so in den Originaldaten. Mit dem Skill Lockpick (−60) und
    Laden nach zwei Fehlversuchen (ab dem dritten geht der Alarm los) ging die Tür beim fünften Laden auf.
19. **Aufzug zu den Vats.** Über `mbstrg12` mit dem Aufzug in `mbvats12`. Dort führt der einzige Gang zum
    zweiten Aufzug an Krupper vorbei. Ohne die Robe der Kathedrale greift er beim ersten Blick an.
    Schleichen hilft nicht: Er schaut genau in den Gang, und auch ein Weg, der nur die Felder in seinem
    Blickfeld mit freier Sicht meidet, existiert nicht.
20. **Kampf mit Krupper.** Mit der Schrotflinte (95 %) fällt er in zwei bis drei Zügen. Dabei steigt eine
    Wache in den Kampf ein: CE gibt einem Beitretenden sofort einen Zug (`combat_add_noncoms`) und danach
    den regulären, und ihr Skript (VTeam7) löst nach mehr als zwei Zügen den Basisalarm aus. Das ist
    Originalverhalten. Mit Alarm sind alle Mutanten feindlich; Ian lief den Wachen entgegen und starb.
    Dabei kam ein Engine-Fehler heraus: Der Kampf hing in Ians Zug (siehe Engine-Fehler, behoben).

**Stand nach Schritt 20:** Level 6 in `mbvats12`, Spielstand `r2_37_krupper_10`. Weiter ging es nur mit
der Robe der Kathedrale.

### Fortsetzung: Robe, Vats, Kathedrale

21. **Die Robe.** Zur Kathedrale (Feld südlich vom Boneyard, auf der Weltkarte noch unentdeckt, direkt
    angelaufen). Durch die vordere Tür kommt man per Skript ins Innere (Ebene 1). Zwei Figuren tragen eine
    Robe im Inventar: Lasher und der Ladenbesitzer; der Laden verkauft keine. Lasher gibt sie im Gespräch
    nicht her. Diebstahl (Steal 54) schlug einmal fehl (Kampf, neu geladen), beim nächsten Versuch klappte
    er. Robe als Rüstung (RK 9 statt 14), angezogen erst vor den Vats.
22. **Kein Weg aus der Kathedrale (Engine-Fehler, behoben).** Die Ausgangstüren liegen jenseits der
    DH2-Laufgrenze am schwarzen Rand; Albert kam nicht hin. Siehe Engine-Fehler.
23. **Zurück in die Basis.** Torwachen wieder belogen. Die Tür öffnet der Skill Lockpick mit −60 (etwa
    9 %). Nach dem Laden kam immer dasselbe Ergebnis: Der Aktionsrekorder setzt den Zufall pro Aktion neu,
    also bringt dieselbe Aktion nach demselben Laden denselben Wurf. Erst mit einem Schritt vorher änderte
    sich der Wurf, beim vierten Laden ging die Tür auf. Im Gang zum Aufzug wieder Fallenschaden (41 HP),
    ausgeruht. Im Aufzug stand Albert schon auf dem Auslösefeld; erst nachdem Ian aus der Kabinentür
    geschoben war und Albert hinaus- und wieder hineinging, kam das Bedienfeld.
24. **Krupper mit Robe.** Er hält Albert für ein Kind der Kathedrale und redet. Nach dem Gespräch startet
    sein Skript einen Timer von 20 Sekunden; sieht er Albert danach noch, greift er an (beim Ausruhen in
    seiner Nähe passiert). Also sofort zum zweiten Aufzug. Unten +2000 XP fürs unbemerkte Eindringen.
25. **Die Vats.** Am Steuercomputer: Science-Probe für den Zugang, im Menü die Codes, dann ein Hack der
    Firewall (Science −10, beim zweiten Fehlschlag Alarm). Er klappte im zweiten Anlauf. Gewählt: drei
    Minuten Countdown. Zurück über beide Aufzüge nach `mbent` und hinaus: +10 000 XP, Level 8.
    - Erster Versuch: auf der Reise eine Supermutanten-Patrouille, 50 Schaden auf einen Schlag, Albert (nur
      Robe, 34 HP) tot. Auf der Weltkarte kann man nicht speichern, also ab dem Computer wiederholt.
    - Zweiter Versuch: In `mbent` erste Hilfe benutzt. Die kostet in fallout1-ce 30 Minuten
      (`skill.cc`), der Countdown lief ab, während Albert noch in der Basis war: Spielende, Hauptmenü.
      Originalverhalten. Dritter Versuch mit Stimpak statt erster Hilfe, Metallrüstung angezogen, gespeichert
      (`r2_54`), hinaus.
26. **Speech für den Master.** Die 34 Punkte der zwei Level gingen in Speech (108 → 176, Tag-Skill). Das
    Gespräch mit dem Master besteht aus mehreren Speech-Proben. Unterwegs sechs Radskorpione besiegt.
27. **Der Weg zum Master.** In der Kathedrale führt der Abgang hinter einer roten und einer schwarzen Tür.
    Die rote öffnet das Abzeichen der Kathedrale, das Albert schon trug. Die schwarze nimmt nur den
    schwarzen Schlüssel (trägt Morpheus oben im Turm) oder Dietriche mit −60. Im Turm wurden die
    Nightkin sofort feindlich. Ihr Skript greift an, wenn sie den Spieler sehen und die Gruppe größer als
    eins ist (`metarule(16)`, Gruppengröße samt Spieler, wie in fallout1-ce `getPartyMemberCount`). (Hier
    stand zuerst, Ian lasse sich nicht wegschicken; das war falsch, siehe Schritt 28.) Die schwarze Tür ging mit Dietrichen auf (einmal brachen
    sie, neu geladen). Der Abgang selbst liegt aber im Blickfeld des Nightkin-Wächters bei Lasher,
    auch schleichend. Dreimal sah er Albert, und dessen Waffe traf mit über 100 Schaden. Zweimal starb
    Albert sofort, einmal starb Ian und Albert blieb mit 22 HP stehen.

## Fortsetzung: Ian wartet, der Master, das Ende

28. **Kampf gegen den Wächter: aussichtslos.** Metallrüstung an (Laser DR 75), Buffout und Mentats, Kampf
    aus der Türöffnung mit der Schrotflinte, gezielt auf die Augen. Der Wächter hat 90 HP und RK 29, die
    Schrotflinte machte nach seiner Rüstung 2–9 pro Treffer, er selbst etwa 19 pro Runde, und Ian starb an
    einem einzigen Feuerstoß (118). Neu geladen. Ein Blick in Ians Skript zeigte dann den Weg, an den sich der
    Spieler erinnert hatte: Ians normales Gesprächsmenü hat eine Option, mit der man ihn entlässt. Er bleibt
    dann stehen, wo er ist, und spricht man ihn später wieder an, bietet er an, wieder mitzukommen. Das ist
    reines Skriptverhalten (`party_remove`, Status 3 → Wiedereintritt), kein Engine-Thema; die CE-Funktionen
    zum Nachziehen der Gruppe betreffen nur echte Mitglieder.
29. **Allein hinunter.** Ian am Eingang von Ebene 1 entlassen (an der schwarzen Tür ging es auch, aber auf
    dem Weg dorthin sieht der Wächter die Gruppe; zweimal starb Albert so). In der Robe ließ der Wächter
    Albert allein durch. Im Versteck des Masters: Der Weg führt durch eine Geheimwand, die ein Riegel am
    Bücherregal öffnet (Lockpick am Regal, dann benutzen; die Wand schließt nach 20 Sekunden wieder). Eine
    Mutantenwache fragt nach dem Anliegen; mit Speech 176 geblufft, +750 XP. Aufzug nach unten.
30. **Die Bombe: verworfen.** Auf der Bombenebene (zwei verschlossene Türen, Lockpick −40 und Dietriche
    −20) ließ sich der Sprengkopf mit Science scharf machen (braucht 70, Albert hatte mit Mentats 71, Wurf
    −40). Aber jede Berührung des Computers setzt eine Kartenvariable, und jede Wache, die Albert danach
    sieht, greift an; eine stand direkt daneben. Auf der Flucht gestorben. Originalverhalten.
31. **Vrees Beweis.** Der Sieg im Gespräch mit dem Master hängt an einer Option, die nur mit Vrees
    Autopsie-Holodisk (oder dem Gespräch mit ihr) erscheint. Also zurück: Ian wieder aufgenommen, aus der
    Kathedrale, zur Brotherhood (unterwegs Raider: Albert gestorben, neu geladen; danach mit
    Metallrüstung Radskorpione und eine Schlacht zwischen Skorpionen und Maulwurfsratten überstanden).
    Bei Vree die Frage nach den Mutationen (braucht IN 7, Mentats) und die Nachfrage nach Beweisen: die Disk.
32. **Der Master.** Zurück, Ian wieder am Eingang entlassen, derselbe Weg hinunter. Vor dem Master liegt ein
    psychisches Feld: Es macht bei jedem Schritt Schaden (56 → 10 HP) und senkt Werte. Beim ersten Versuch
    war die Wirkung der Mentats von Vree abgelaufen (IN 6), und die IN-7-Option fehlte; neu geladen, Mentats
    vor der Tür genommen, mit IN 7 angekommen. Die Kette aus mehreren Speech-Proben, die Disk als Beweis, die
    letzte Probe bestanden: Der Master zündet seine eigene Bombe, 240 Sekunden Countdown.
33. **Flucht und Ende.** Zwei Stimpaks, Aufzug, an der Wache vorbei (wieder geblufft), Geheimwand,
    Treppe, Ian am Eingang wieder aufgenommen, Ausgangstür, von der Karte: mit 66 Sekunden Rest. Auf der
    Weltkarte die Explosion: +10 000 XP, Level 9, und weil die Vats schon zerstört waren, der Sprung nach
    Vault 13 (`v13ent`). Dort beendet das Skript des Spielers das Spiel (`metarule(13)`), die Seite kehrt ins
    Hauptmenü zurück. Filme und Abspann übersprang der Agent-Modus (`nomovies`). **Spiel gewonnen.**

34. **Das Ende mit Filmen (Nachtest, 26.12.2026).** `r2_95_escape_ground` war nicht mehr vorhanden (weder
    exportiert noch im Browser), daher ab `r2_55_vats_blown`: der Sieg über den Master von Hand gesetzt (die
    drei Variablen, die `master.int` setzt), danach nur Spielcode. Kathedralen-Explosion, Vault 13, sieben
    Folien mit Sprecher, Rede des Overseers, Schlussfilm, Abspann. Drei Fehler gefunden und behoben:
    CA392 (Folie konnte hängen), CA393 (Schlussszene schwarz), CA394 (Schlussfilm lief zweimal).
    Danach die Varianten: weibliche Figur (Film `walkw`) und schlechter Ruf (der Held erschießt den
    Overseer) laufen. Tasten wirkten hinter Folien und Abspann weiter: CA396, behoben.

**Stand:** Ende erreicht, Level 9, Ian lebt. Der Stand vor dem Verlassen der Kathedrale
(`r2_95_escape_ground`) ist nicht erhalten.

## Werkzeug (Agent-Helfer, kein Engine-Code)

- `play_helpers.js`: `levelUp(skill)` (Charakterbildschirm: Zeile anklicken, Plus pro Punkt, Enter),
  `hunt(uid)` (Weg über `goto`, Angriff in Reichweite), `coordTrip(x, y)` (Weltkarte zu Koordinaten mit
  Zufallsbegegnungen), `leaveFight()`, `D()` / `C(k)` für Gespräche. `fight()` greift nur Kampfteilnehmer
  an und läuft auf Gegner außer Reichweite zu.
- Beobachtung: Nach dem Laden eines Spielstands haben Objekte einer Karte, die erst danach betreten wird,
  andere uids als beim vorigen Besuch. Alte uids aus einem früheren Versuch zielen ins Leere. Kein Fehler,
  nur Vorsicht beim Wiederholen.
- `talkGraph(uid, script, {prefer, avoid})` führt ein Gespräch anhand des Skripts. Es liest
  `data/scripts/<name>.lua` und die Dialogdatei der Skriptnummer (`message_str(n, …)`). So ordnet es jede
  angezeigte Antwort ihrem Zielknoten zu. Knoten, die `Hostile = 1` setzen oder angreifen, meidet es. Bei
  einem Skillwurf zählt ein Knoten nur dann als feindlich, wenn alle Zweige es sind. Gibt es keine sichere
  oder keine bekannte Antwort mehr, bricht es ab. Ins Ergebnis kommen nur Knotennamen, kein Spieltext.
- `walkWp(punkte)` geht Wegpunkt für Wegpunkt; Gespräche unterwegs laufen über `talkGraph`, Kämpfe über
  `fight`. `w.hold = true` lässt `fight` stehen bleiben statt auf Gegner zuzulaufen.
- Die Wegsuche gibt bei langen Wegen auf: Ein Feld 50 Schritte entfernt war unerreichbar, sein Nachbar mit
  49 Schritten nicht. CE begrenzt die Suche ebenso, deshalb Wegpunkte.
- `levelUp` wartet jetzt kurz: Die Punkte eines neuen Levels kommen erst beim Öffnen des Charakterbildschirms.
- `bfsRoute(ziel, meiden)` plant eine Route über die ganze Ebene (Breitensuche, ohne die Grenze der
  Wegsuche) um Kreise herum, `walkRoute` geht sie ab. Zwischen zwei Wegpunkten wählt `goto` aber den
  eigenen kürzesten Weg, und der schnitt beim ersten Versuch die Strahlungsfelder. In der Nähe von Feldern
  muss man deshalb Feld für Feld gehen.
- `goto(uid)` pendelte vor Gizmos Schreibtisch zwischen zwei Feldern hin und her, statt anzukommen. Mit
  `walk` auf das Nachbarfeld und `use` ging es. Agent-API, nicht Engine; noch nicht untersucht.
- `elevator(level, mapID)` nimmt immer das nächste Aufzugsfeld; für einen anderen Aufzug auf derselben
  Ebene erst hinlaufen. Einmal meldete es Erfolg, das Panel blieb aber offen; der Knopf der Etage direkt
  geklickt half. `level` ist die Ebene der Zielkarte, nicht die Nummer des Knopfs.
- Nach dem Laden eines Spielstands tragen die Objekte neue uids; Türen und Regale über die Position suchen.
- `observe().player.ammo.spare` zeigte 156 bei „acht Schrotpatronen“ im Inventar. Die Zahl stimmte: `amount`
  in `inventory()` zählt bei Munition Schachteln (8 zu je 20, die oberste angebrochen), nicht Patronen.
  `inventory()` meldet bei Munition jetzt zusätzlich `rounds`.
- Der Raider-Tod auf dem Weg zur Brotherhood war kein Munitionsmangel: Bei einem Schuss mit 57 % ließ ein
  kritischer Fehlschuss Albert die Schrotflinte fallen (fallout1-ce `actions.cc show_damage_to_object`,
  `DAM_DROP` → `obj_drop` legt die Waffe vor die Füße; Originalverhalten, DH2 macht es genauso). Der
  Kampfhelfer hob sie nicht auf, Albert boxte weiter und starb. `fight()` hebt eine fallen gelassene Waffe
  jetzt auf und nimmt sie wieder in die Hand (`rearm`). Ein kritischer Treffer auf den Arm lässt dagegen in
  CE nichts fallen: dort wird die Waffe des Angreifers übergeben, und `obj_drop` findet sie nicht im
  Inventar des Getroffenen.
- Tod und Spielende laden die Seite neu, und das JS des Agenten geht verloren. Um zu sehen, was beim
  Verlassen der Kathedrale geschah, habe ich Karte, Modus, Countdown und XP alle 100 ms in den
  `sessionStorage` geschrieben und den Aufrufer von `returnToMainMenu` mitgeschrieben (nur gelesen).

## Engine-Fehler

- **Behoben (e1a8cfe2): Exportierte Zeiger nach dem Laden auf 0.** Beim Laden eines Spielstands blieb der
  Schalter für den aufgeschobenen Skriptstart stehen, wie ihn das letzte Kartenladen hinterlassen hatte. Die
  `start`-Prozeduren liefen deshalb erst bei der ersten Prozedur jedes Skripts, also die der Objekte vor der
  des Kartenskripts. Dessen Startcode legt die Exporte neu an (Wert 0) und überschrieb so die Zeiger, die
  die Objekte gerade gesetzt hatten. Im Hub fand Beth dadurch ihre Warenkiste nicht. Jetzt schiebt das Laden
  die Starts ausdrücklich auf, und `runLoadGameProcs` startet sie in CE-Reihenfolge (fallout1-ce scripts.cc
  `scr_load_all_scripts`): erst das Kartenskript, dann Spatials, Gegenstände, Kreaturen.
- **Behoben (28f32fc1, 253bbd2f): Die verlassene Karte lief auf der F1-Weltkarte weiter.** In fallout1-ce
  ruft `world_map` beim Betreten `map_save_in_game(true)`: `queue_leaving_map` entfernt die Skript-Timer
  der Karte, es folgt genau ein Map-Update nach 600 Ticks, dann ist der Kartenname leer, und kein weiteres
  wird eingereiht, auch nicht von Mitternacht (`gtime_q_add`). In DH2 lief alles weiter. Das
  Kartenskript des Glow-Kraters gab bei jedem Update Strahlung. Nach der ersten Mitternacht kam ein Update
  mit der ganzen Zeit seit dem letzten, über 11 000 Rad, und Albert starb. Außerdem hielt ein
  sekündlicher Skript-Timer der Karte die Queue fest. Die Weltkarte verarbeitet pro Reiseschritt nur einen
  Ereigniszeitpunkt, also kamen RadAway, Strahlungseffekte und Mitternacht nie an. Jetzt
  `gameTick.ts leaveMapForWorldmap`. Offen (in `wiki/dh1_plan.md`): CE ruft beim Betreten der Weltkarte
  auch `map_exit_p_proc` auf; DH2 macht das erst beim Laden der nächsten Karte.
- **Behoben: Kampf hing nach Skriptschaden während eines Kampfzugs.** Ian lief in seinem Zug durch die
  Fallen der Vats. `critter_dmg` löscht die Laufanimation (CE `register_clear`), und mit ihr ging der
  Callback verloren, der den Zug fortsetzt. Der Kampf blieb dann in Ians Zug stehen, ob er überlebte oder
  starb. In fallout1-ce beendet `register_clear` → `anim_set_end` die Sequenz mit `combat_anim_finished`,
  und `combat_turn_run` macht weiter, sobald die Treffer- oder Todesanimation fertig ist. Jetzt gibt
  `critter_dmg` im Kampf den Callback des unterbrochenen Laufens an `critterDamage` weiter, und
  `critterDamage` reicht ihn auch an `critterKill` durch (danach geht der Zug weiter). Außerhalb des Kampfs
  verfällt der Rest der Sequenz wie in CE.
- **Behoben (2cf769ae): Ausgang der Kathedrale hinter der Laufgrenze.** `[dh2] walk_limit` (DH2-Zusatz,
  CE hat keine solche Grenze) lässt niemanden über den schwarzen Kartenrand laufen und weitet die Grenze
  nur über Ausgangsgitter aus. Die Ausgangstüren der Kathedrale auf Ebene 1 (`CHOCDOOR`, Benutzen setzt den
  Spieler auf Ebene 0) liegen jenseits davon, also war die Kathedrale eine Falle. Jetzt weiten auch Türen
  die Grenze aus (`camera.ts walkBorderBounds`).
- Agent-API: `barterPut` mit negativer Menge legte einen negativen Stapel an; jetzt nur Mengen ab 1.

## Dev-Konsolen-Abkürzungen

Keine Abkürzung, die das Spiel verändert hätte. Zur Planung habe ich ab Schritt 21 aber mehr gelesen,
als `observe()` zeigt: Inventare auf der Karte (wer eine Robe, wer den schwarzen Schlüssel trägt) und die
Skripte von Türen und Wachen. Im Diebstahlfenster gibt es keinen Agent-Helfer für einen einzelnen
Gegenstand; die Robe und der Versuch beim Master liefen über die Replay-Steuerung des Fensters
(`stMove`, `stDone`), die genau einen Zug im Fenster ausführt. Ab Schritt 28 ebenso: Skripte und
Kartendaten (Ian, Wachen, Türen, Bombe, Master, Vree) und Werte wie Globalvariablen und Kreaturenwerte
gelesen, um Wege zu planen; ein Aufzugsknopf einmal per DOM-Klick gedrückt (wie ein Mausklick).

## Spielstände

| Name                       | Karte    | Notiz                                              |
| -------------------------- | -------- | -------------------------------------------------- |
| r2_00_start                | v13ent   | neues Spiel, Albert                                |
| r2_01_shady_sands          | shadyw   | erste Ankunft                                      |
| r2_02_scorp_quest          | shadyw   | Aufträge von Aradesh, Razlo, Seth                  |
| r2_03_caves                | caves    | am Höhleneingang                                   |
| r2_04_cave_cleared         | caves    | alle neun Skorpione tot                            |
| r2_05_level2               | caves    | nach dem Level-up                                  |
| r2_06_shady_done           | shadyw   | Gegengift, Tandi gesprochen, Pistole weggesteckt   |
| r2_07_killian_job          | junkkill | Kenji tot, Auftrag gegen Gizmo                     |
| r2_08_confession           | junkcsno | Geständnis auf Band                                |
| r2_09_junktown_shotgun     | junkent  | Schrotflinte gekauft                               |
| r2_10_hub_beth             | hubdwntn | an Beths Theke (zeigt den Ladefehler)              |
| r2_11_hub_metal_armor      | hubdwntn | Metallrüstung angelegt                             |
| r2_12_caravan_signed       | hubdwntn | bei der Crimson Caravan angeheuert                 |
| r2_13_departure_day        | hubdwntn | Abfahrtstag 3. Januar                              |
| r2_14_brotherhood_caravan  | brohdent | Karawane an der Brotherhood                        |
| r2_15_bos_initiation       | brohdent | Aufnahmeprüfung angenommen                         |
| r2_16_hub_supplies         | hubdwntn | Seil, RadAway, Munition                            |
| r2_17_necropolis           | hotel    | erste Ankunft                                      |
| r2_18_underground_leader   | hallded  | Gespräch mit dem Anführer friedlich                |
| r2_19_watershed_building   | watrshd  | im Gebäude über dem Vault-Einstieg                 |
| r2_20_vault12              | vaultnec | in Vault 12                                        |
| r2_21_water_chip           | vaultnec | Wasserchip genommen, Level 4                       |
| r2_22_pump_fixed           | watrshd  | Pumpe repariert                                    |
| r2_23_chip_delivered       | vault13  | Chip abgeliefert, Level 6                          |
| r2_24_glow_entrance        | glowent  | am Kraterrand, Strahlung 32                        |
| r2_25_glow_tape            | glowent  | Holodisk geholt, RadAway genommen, ~500 Rad        |
| r2_26_bos_tape             | hubent   | im Hub (Stadtnummer verwechselt), vor dem Fix-Test |
| r2_27_bos_initiate         | brohdent | Holodisk abgegeben, Initiate                       |
| r2_29_mb_gate              | mbent    | vor dem Tor der Militärbasis                       |
| r2_30_mb_bluffed           | mbent    | Torwachen belogen                                  |
| r2_31_mb_door              | mbent    | vor der verschlossenen Tür                         |
| r2_32_mb_door_open         | mbent    | Tür aufgebrochen                                   |
| r2_33_mb_inside            | mbstrg12 | in der Basis                                       |
| r2_34_mb_elevator          | mbstrg12 | am Aufzug                                          |
| r2_35_vats_level1          | mbvats12 | im Vorraum des Aufzugs, HP 48                      |
| r2_36_vats_before_krupper  | mbvats12 | geheilt, Schrotflinte in der Hand, schleichend     |
| r2_37_krupper_10           | mbvats12 | zehn Felder vor Krupper, unentdeckt                |
| r2_38_cathedral            | childrn1 | vor der Kathedrale                                 |
| r2_41_robe                 | childrn1 | Robe gestohlen (Lasher)                            |
| r2_42_robe_outside         | childrn1 | wieder draußen                                     |
| r2_44_mb_bluffed           | mbent    | Torwachen erneut belogen                           |
| r2_47_mb_inside            | mbstrg12 | in der Basis                                       |
| r2_49_vats_robe            | mbvats12 | mit Robe in den Vats                               |
| r2_50_krupper_passed       | mbvats12 | an Krupper vorbei (sein Timer läuft)               |
| r2_53_at_computer          | mbvats12 | Ebene 1, am Steuercomputer                         |
| r2_54_vats_countdown_mbent | mbent    | Countdown läuft, Metallrüstung an                  |
| r2_55_vats_blown           | desert3  | Vats zerstört, Level 8                             |
| r2_56_speech176            | desert3  | Punkte in Speech                                   |
| r2_59_red_door             | childrn1 | rote Tür offen                                     |
| r2_61_black_door           | childrn1 | schwarze Tür offen                                 |
| r2_62_before_stairs        | childrn1 | schleichend vor dem Blickfeld des Wächters         |
| r2_65_ian_waits            | childrn1 | Ian an der schwarzen Tür entlassen                 |
| r2_67_secret_door          | mstrlr12 | durch die Geheimwand                               |
| r2_69_mstrlr34             | mstrlr34 | untere Ebene des Verstecks                         |
| r2_76_mentats_bomb         | mstrlr34 | am Bombencomputer (Weg verworfen)                  |
| r2_79_cathedral_ground     | childrn1 | Ian wieder dabei, Ebene 0                          |
| r2_82_vree_disk            | brohd34  | Vrees Holodisk                                     |
| r2_84_ian_waits_entry      | childrn1 | Ian am Eingang von Ebene 1 entlassen               |
| r2_90_mentats_master       | mstrlr34 | Mentats, vor dem Weg zum Master                    |
| r2_91_master_convinced     | mstrlr34 | Master überzeugt, Countdown läuft                  |
| r2_94_ian_rejoined_escape  | childrn1 | Ian wieder dabei, auf der Flucht                   |
| r2_95_escape_ground        | childrn1 | Ebene 0, 66 Sekunden Rest, vor dem Ende            |
