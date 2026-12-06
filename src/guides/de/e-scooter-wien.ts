import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'de',
  slug: 'e-scooter-wien',
  topic: 'vienna',
  name: 'E-Scooter Wien: Anbieter, Abstellen, Regeln',
  title: 'E-Scooter Wien 2026: Voi, Lime, Preise, Abstellen, Regeln',
  description: 'E-Scooter Wien: Voi und Lime, was eine Fahrt kostet, wo du fahren und abstellen darfst und was in Parks, U-Bahn und Bim gilt, mit den Regeln seit Mai 2026.',
  headline: 'E-Scooter Wien: Voi und Lime, Preise, Abstellflächen, Sperrzonen und die Regeln seit Mai 2026',
  lede: 'Einen E-Scooter in Wien leihst du bei Voi oder Lime, deren Konzessionen bis Mitte 2027 laufen; auch danach lässt die Stadt höchstens zwei Betreiber zu. Du lädst die App des Anbieters, hinterlegst ein Zahlungsmittel und entsperrst den Scooter per QR-Code. Voi verlangt 1 € fürs Entsperren und 0,30 € pro Minute, zehn Minuten kosten also 4 € (Stand November 2026). Gefahren wird wie mit dem Fahrrad auf dem Radweg oder der Fahrbahn, nie auf dem Gehsteig. Abgestellt wird auf einer der rund 400 rot markierten Abstellflächen oder, weiter weg davon, in der Parkspur. Seit dem 1. Mai 2026 gelten in ganz Österreich eine Helmpflicht unter 16 und eine Grenze von 0,5 Promille. In die U-Bahn nehmen die Wiener Linien E-Scooter seit dem 1. September 2026 nur ausserhalb der Stosszeiten mit, in Bim und Bus gar nicht.',
  published: '2026-10-25',
  updated: '2026-12-06',
  city: 'at:Wien',
  sections: [
    {
      heading: 'Welche E-Scooter-Anbieter gibt es in Wien?',
      blocks: [
        'Leih-E-Scooter darf in Wien laut der E-Scooter-Verordnung des Magistrats, die seit dem 1. Juli 2023 gilt, nur aufstellen, wer mit der Stadt einen Konzessionsvertrag über höchstens drei Jahre hat. Ausgeschrieben werden die Konzessionen für die Bezirke 1 bis 9 und 20; anderswo bekommt jeder Betreiber, der die Bedingungen erfüllt, einen Vertrag. Laut ihrer Infoseite vergibt die Stadt Scooter-Konzessionen «nur noch an 2 ausgewählte Betreiber»; Namen nennt sie dort keine.',
        'Die Ausschreibung von 2023 gewannen laut dem Pressedienst der Stadt Bird, Lime, Link und Voi. Bird und Link waren danach nicht mehr auszuleihen: Seit Februar 2024 sind laut «Standard», den die «Autorevue» zitiert, nur noch Lime und Voi übrig; ihre Genehmigungen enden laut «MeinBezirk» Mitte 2027. Bolt bietet in Wien laut eigener Seite nur Autofahrten an. Dott führt auf seiner Seite Orte im Umland, etwa Mödling, Baden und Korneuburg, aber nicht Wien (beides Stand November 2026); seine Scooter siehst du auf der [Karte von Mödling](map:at:Mödling).',
        'Weil die Konzessionen Mitte 2027 enden, hat die Stadt das E-Scooter-Sharing am 28. Oktober 2026 europaweit neu ausgeschrieben: wieder für höchstens zwei Anbieter und rund 4200 Scooter, für drei Jahre mit zweimal einem Jahr Verlängerung. Bei der Vergabe zählen etwa technische Sperren gegen falsches Abstellen und Vorkehrungen gegen das Fahren zu zweit und auf dem Gehsteig. 2019 gab es in Wien noch rund 9000 Leih-Scooter von neun Anbietern. Wo gerade einer von Voi oder Lime steht, siehst du auf der [Karte von Wien](map:at:Wien).',
        {
          steps: [
            'Den nächsten Scooter auf der [Live-Karte von Wien](map:at:Wien) suchen und die App des Anbieters öffnen.',
            'Registrieren und ein Zahlungsmittel hinterlegen. Laut «Autorevue» musst du dafür mindestens 18 sein.',
            'QR-Code scannen, losfahren und die Fahrt auf einer Abstellfläche beenden. Jeden Schritt erklärt der Ratgeber [E-Scooter mieten](guide:how-to-rent).',
          ],
        },
      ],
    },
    {
      heading: 'Was kostet ein E-Scooter in Wien?',
      blocks: [
        'Voi verlangt in Wien 1 € fürs Entsperren und 0,30 € pro Minute; zehn Minuten kosten also 4 € (Stand November 2026). Laut «Autorevue» gibt es bei Voi auch Tagestickets und Abos, bei Lime Minutenpakete und ein Abo. Limes Preis zeigt dir seine App vor dem Start.',
        'Mit dem Programm «Lime Access» bekommt laut «Autorevue» dauerhaft 50 % Rabatt, wer einen gültigen Mobilpass hat, den die Stadt Wien Menschen mit geringem Einkommen ausstellt.',
      ],
    },
    {
      heading: 'Wo darfst du mit dem E-Scooter in Wien fahren?',
      blocks: [
        'Seit dem 1. Mai 2026 regelt § 68a der Strassenverkehrsordnung (StVO) das «Rollerfahren». Ein E-Scooter mit höchstens 600 Watt und 25 km/h gilt als Klein- und Miniroller (§ 2 Abs. 1 Z 22a StVO), und für dich gelten die Regeln für Radfahrer.',
        'Gibt es eine **Radfahranlage**, musst du sie benützen. So heisst in Österreich alles, was für Räder gebaut ist, vom Radweg bis zum Radfahrstreifen. Sonst fährst du auf der Fahrbahn. Auf dem **Gehsteig**, wie der Gehweg an der Strasse in Österreich heisst, und auf reinen Gehwegen darfst du nicht fahren, und über den **Schutzweg**, den Zebrastreifen, schiebst du.',
        'In eine Fussgängerzone darfst du nur, wo die Behörde sie für Räder und E-Scooter geöffnet hat, und dann im Schritttempo; ebenso langsam fährst du in der Wohnstrasse. In einer **Begegnungszone**, einer Strasse, die sich alle teilen, gilt höchstens 20 km/h, ausser die Behörde hat 30 km/h verordnet, und Fussgänger darfst du weder gefährden noch behindern (§ 76c StVO). Bei Leih-Scootern setzt die Stadt das technisch durch:',
        {
          table: {
            caption: 'Zonen für Leih-E-Scooter in Wien (Stadt Wien, Stand Dezember 2026)',
            head: ['Zone', 'Was gilt', 'Wo, zum Beispiel'],
            rows: [
              ['Fahr- und Abstellverbot', 'Fahren und Fahrt beenden technisch gesperrt', 'Parks wie der Stadtpark; Anlagen von Wiener Wohnen; Fussgängerzonen wie Graben, Kärntner Strasse und Schwedenplatz; Märkte wie Naschmarkt, Brunnenmarkt und Karmelitermarkt; das AKH; der Würstelprater'],
              ['Schrittgeschwindigkeit', 'Der Scooter bremst auf Schritttempo', 'Wohnstrassen; Fussgängerzonen wie der Praterstern und die Mitte der Mariahilfer Strasse'],
              ['20 km/h', 'Begegnungszone: höchstens 20 km/h', 'Mariahilfer Strasse, Neubaugasse, Rotenturmstrasse, Herrengasse, Landstrasser Hauptstrasse, Petersplatz'],
            ],
          },
        },
        'Die Zonen ändern sich: Ende Oktober 2026 etwa kamen in Margareten vier Parks und zwei Wohnhausanlagen dazu. Was gilt, zeigt dir die App. Mit dem eigenen Scooter bremst dich keine Zone, die StVO gilt aber genauso.',
      ],
    },
    {
      heading: 'E-Scooter abstellen in Wien: Abstellflächen, Parkspur, Gehsteig',
      blocks: [
        'Für Leih-Scooter gelten seit dem 19. Mai 2023 eigene Abstellregeln. Seit dem 1. Juli 2023 stehen sie in § 4 der E-Scooter-Verordnung, zuletzt geändert 2025:',
        {
          steps: [
            '**Abstellfläche:** rot am Boden markiert, für 8 bis 10 Scooter, oft bei WienMobil-Stationen. Laut Stadt gibt es rund 400, etwa am Heldentor, am Karlsplatz, Am Hauptbahnhof und an der Schönbrunner Schlossbrücke. Im Umkreis von 100 Metern darfst du nur dort abstellen, laut Stadt auch nicht in Fahrradständern.',
            '**Parkspur:** weiter weg am Fahrbahnrand, platzsparend und so, dass der Scooter nicht umfällt.',
            '**Gehsteig:** nur, wenn er mindestens 4 Meter breit ist, und dann auf der Seite der Fahrbahn, im rechten Winkel zum Gehsteigrand.',
          ],
        },
        'Nicht abstellen darfst du einen Leih-Scooter in Grünanlagen, ausser in den Fahrradständern dort, und in fünf Abstellverbotszonen, ausser auf einer Abstellfläche: rund um die Staatsoper, auf Stephansplatz, Graben und Kärntner Strasse, auf dem Rathausplatz, bei der Albertina und vor dem Oberen Belvedere. Tabu sind laut Stadt auch die Bodenmarkierungen für Blinde.',
        { note: 'In einer Sperrzone kannst du die Fahrt nicht beenden, und die Minuten laufen weiter. Plane den Halt darum vorher, am besten auf einer Abstellfläche.' },
        'Kontrolliert wird von der Parkraumüberwachung der MA 67, den «Park-Sheriffs». Steht ein Leih-Scooter falsch, muss der Betreiber ihn laut Verordnung unverzüglich, spätestens nach 15 Minuten, wegbringen oder richtig abstellen, sonst zahlt er laut Stadt 50 € Strafe pro Scooter. Die Stadt darf ihn ohne Verfahren entfernen und acht Wochen verwahren, auf Kosten des Betreibers. Der Betreiber muss dich in seinen Nutzungsbedingungen an die Abstellregeln binden; ob und was er dir weiterverrechnet, steht dort.',
        'Jeder Leih-Scooter trägt ein Nummernschild. Steht einer im Weg, meldest du ihn damit in der App «Sag’s Wien» oder beim Stadtservice Wien. Deinen eigenen Scooter stellst du wie ein Fahrrad ab: auf dem Gehsteig nur, wenn er breiter als 2,5 Meter ist, und an Haltestellen nur in Fahrradständern (§ 68 Abs. 4 StVO).',
      ],
    },
    {
      heading: 'E-Scooter in Parks: Schönbrunn, Belvedere, Augarten, Prater',
      blocks: [
        'Die Schlossgärten gehören zu den Österreichischen Bundesgärten. Im Schlosspark Schönbrunn, im Belvederegarten und im Augarten darfst du auf den Wegen nicht fahren und kein Fahrzeug abstellen. Radfahren ist verboten, und Sportgeräte mit Rollen wie Segways darfst du nicht einmal mitnehmen. Beende die Fahrt also vor dem Tor, in Schönbrunn etwa an der Abstellfläche an der Schlossbrücke.',
        'In den Parks der Stadt, etwa im Stadtpark, verbietet die Grünanlagenverordnung Fahrzeuge auf Wegen und Wiesen, und Rad fahren darfst du nur, wo es gekennzeichnet ist. Für Leih-Scooter sind Hunderte Parks Sperrzone.',
        'Im Prater ist der Würstelprater Sperrzone. Abstellflächen gibt es am Präuscherplatz und am Praterstern, über den du im Schritttempo rollst.',
      ],
    },
    {
      heading: 'E-Scooter-Regeln in Österreich: Helmpflicht, Alter, Promille',
      blocks: [
        'Die Verkehrsregeln setzt der Bund in der StVO. Die Novelle BGBl. I Nr. 17/2026, die der Nationalrat am 25. März 2026 beschlossen hat, gilt seit dem 1. Mai 2026 und hat die alten E-Scooter-Regeln in § 88b durch § 68a ersetzt. Das Wichtigste:',
        {
          table: {
            caption: 'E-Scooter-Regeln in Österreich (StVO, Stand 6. Dezember 2026)',
            head: ['Regel', 'Was gilt', 'Wo es steht'],
            rows: [
              ['Alter', 'Unter 12 nur unter Aufsicht einer Person ab 16 oder mit Radfahrausweis', '§ 68a Abs. 4 StVO'],
              ['Helm', 'Pflicht unter 16, seit 1. Mai 2026', '§ 68a Abs. 7 StVO'],
              ['Alkohol', 'Unter 0,5 Promille (0,25 mg/l Atemluft), seit 1. Mai 2026; vorher 0,8', '§ 68a Abs. 3 StVO'],
              ['Handy', 'Telefonieren nur mit Freisprecheinrichtung', '§ 68 Abs. 3 StVO'],
              ['Mitfahren, Gepäck', 'Niemand fährt mit; Lasten nur in einem Behältnis für Helm oder kleine Gegenstände, kein Anhänger, keine Taschen am Lenker', '§ 68a Abs. 2 StVO'],
              ['Ausrüstung', 'Bremse, Klingel, Rückstrahler, Blinker an den Lenkerenden, bei Dunkelheit und schlechter Sicht Licht', '§ 68a Abs. 5 StVO'],
            ],
          },
        },
        'Die Polizei kann dir gleich an Ort und Stelle ein **Organmandat** ausstellen, eine Strafe von höchstens 90 € (§ 50 Abs. 1 Verwaltungsstrafgesetz). Sonst kosten die meisten Verstösse bis 726 €, auch eine Fahrt mit 0,5 bis 0,8 Promille (§ 99 Abs. 3 lit. a StVO). Ab 0,8 Promille giltst du als beeinträchtigt (§ 5 Abs. 1 StVO), dann kostet es 800 bis 3700 €, ab 1,2 Promille 1200 bis 4400 € und ab 1,6 Promille oder wenn du den Test verweigerst 1600 bis 5900 € (§ 99 Abs. 1 bis 1b StVO).',
        'Wer aus Deutschland kommt, muss umdenken: Dort fährt man ab 14, und einen Helm schreibt das Gesetz nicht vor. Die deutschen Regeln stehen in den [E-Scooter-Regeln für Deutschland](guide:german-rules).',
      ],
    },
    {
      heading: 'E-Scooter in U-Bahn, Bim, Bus und Zug',
      blocks: [
        'Seit dem 1. September 2026 gelten bei den Wiener Linien für E-Scooter dieselben Mitnahmeregeln wie für Fahrräder, laut den Wiener Linien und wie ORF Wien und der Pressedienst der Stadt am 30. August 2026 berichteten:',
        {
          list: [
            '**U-Bahn:** deinen eigenen E-Scooter nimmst du nur ausserhalb der Stosszeiten mit, Montag bis Freitag von 9 bis 15 Uhr und ab 18.30 Uhr bis Betriebsschluss, an Wochenenden und Feiertagen ganztags. Pro Einstiegsraum dürfen höchstens zwei Fahrräder oder E-Scooter mit, Rollstühle und Kinderwagen haben Vorrang; ist kein Platz, wartest du auf den nächsten Zug.',
            '**Bim und Bus:** keine E-Scooter mehr, auch nicht zusammengeklappt, und auch keine Falt-E-Bikes. «Bim» sagt man in Wien zur Strassenbahn.',
            '**Tretroller ohne Motor** darfst du zusammengeklappt jederzeit in allen Fahrzeugen mitnehmen.',
            '**In den Stationen** schiebst du den Scooter, und auf die Rolltreppe darf er nicht. Wer am Bahnsteig fährt, kann gestraft werden.',
            '**Strafe:** 50 € für einen Verstoss gegen die Beförderungsbedingungen, etwa einen E-Scooter in der Bim.',
          ],
        },
        'Einen Leih-Scooter stellst du am besten auf einer Abstellfläche vor der Station ab; viele liegen an WienMobil-Stationen.',
        '**ÖBB:** Zusammengeklappt fährt dein eigener Scooter laut ÖBB-Handbuch (Fassungen ab 15. Oktober und ab 13. Dezember 2026) in allen ÖBB-Zügen kostenlos mit, auch in der S-Bahn, wenn er höchstens 90 × 60 × 40 cm misst; bis 110 × 80 × 40 cm darf er ins Mehrzweckabteil der Nahverkehrszüge und in die gekennzeichneten Gepäckregale von Railjet und Railjet Express. Grössere gelten als Fahrrad. Klapp ihn schon vor dem Einsteigen zusammen; der Akku muss fest montiert sein und darf im Zug nicht laden.',
        'Ohne Scooter kommst du mit WienMobil Rad weiter, dem Bikesharing der Wiener Linien, das laut Stadt Stationen in allen 23 Bezirken hat.',
      ],
    },
  ],
  faq: [
    {
      question: 'Welche E-Scooter-App brauche ich in Wien?',
      answer: 'Die von Voi oder Lime: Seit 2024 vermieten nur noch diese zwei in Wien E-Scooter, mit Konzessionen bis Mitte 2027; auch danach lässt die Stadt höchstens zwei Anbieter zu. Voi kostet 1 € fürs Entsperren und 0,30 € pro Minute (Stand November 2026). Freie Scooter siehst du auf der [Live-Karte von Wien](map:at:Wien).',
    },
    {
      question: 'Gilt in Wien eine Helmpflicht auf dem E-Scooter?',
      answer: 'Ja, für alle unter 16, seit dem 1. Mai 2026 in ganz Österreich (§ 68a Abs. 7 StVO). Ab 16 ist der Helm freiwillig. Wer ein Kind unter 12 beim Rollerfahren beaufsichtigt, muss dafür sorgen, dass es den Helm trägt.',
    },
    {
      question: 'Darf ich mit dem E-Scooter auf dem Gehsteig fahren?',
      answer: 'Nein, das verbietet § 68a StVO seit Mai 2026 ausdrücklich, auch auf Gehwegen. Du fährst auf der Radfahranlage oder der Fahrbahn und schiebst über den Zebrastreifen. Einen Leih-Scooter darfst du auf dem Gehsteig nur abstellen, wenn er mindestens 4 Meter breit ist.',
    },
    {
      question: 'Darf ich meinen E-Scooter in die U-Bahn mitnehmen?',
      answer: 'Ja, aber laut Wiener Linien seit dem 1. September 2026 nur ausserhalb der Stosszeiten: Montag bis Freitag von 9 bis 15 Uhr und ab 18.30 Uhr, am Wochenende und an Feiertagen ganztags. In Bim und Bus sind E-Scooter verboten, auch zusammengeklappt. Ein Verstoss kostet 50 €. In ÖBB-Zügen fährt er zusammengeklappt kostenlos mit, bis 90 × 60 × 40 cm in jedem Zug.',
    },
    {
      question: 'Wie viel Promille sind auf dem E-Scooter in Österreich erlaubt?',
      answer: 'Weniger als 0,5 Promille, seit dem 1. Mai 2026; vorher waren es 0,8. Mit 0,5 bis 0,8 Promille riskierst du bis 726 €. Ab 0,8 Promille giltst du als beeinträchtigt, und die Strafe beginnt bei 800 €. Wer den Alkotest verweigert, zahlt wie bei 1,6 Promille 1600 bis 5900 €.',
    },
    {
      question: 'Was brauche ich, wenn ich in Wien nachts E-Scooter fahre?',
      answer: 'Licht: Bei Dunkelheit und schlechter Sicht muss dein Scooter vorne einen Scheinwerfer mit weissem Licht und hinten ein rotes Rücklicht haben (§ 68a Abs. 5 StVO). Sonst gelten nachts dieselben Regeln wie am Tag. In die U-Bahn nimmst du deinen eigenen Scooter wochentags ab 18.30 Uhr bis Betriebsschluss mit.',
    },
    {
      question: 'Wie viele Leih-Scooter dürfen in der Wiener Innenstadt stehen?',
      answer: 'Laut E-Scooter-Verordnung höchstens 500 im 1. Bezirk und höchstens 1500 in den Bezirken 2 bis 9 und 20, Leih-Scooter und stationslose Leihräder zusammen. Die Infoseite der Stadt nennt dagegen 250 und 750 Scooter.',
    },
  ],
  sources: [
    { title: 'RIS: Strassenverkehrsordnung 1960, geltende Fassung', url: 'https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10011336' },
    { title: 'RIS: Strassenverkehrsordnung 1960, § 99 (Strafbestimmungen), gültig ab 30.7.2026', url: 'https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10011336&Paragraf=99' },
    { title: 'RIS: Verwaltungsstrafgesetz 1991, § 50 (Organstrafverfügung), gültig ab 17.10.2026', url: 'https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10005770&Paragraf=50' },
    { title: 'RIS: E-Scooter-Verordnung der Stadt Wien, Fassung ABl. 2025/19 (PDF)', url: 'https://www.ris.bka.gv.at/Dokumente/Gemeinderecht/GEMRE_WI_90101_W500_400_2025/GEMRE_WI_90101_W500_400_2025.pdf' },
    { title: 'Stadt Wien: Regeln für E-Scooter (aktualisiert 1.10.2026)', url: 'https://www.wien.gv.at/verkehr/scooter-roller-regeln' },
    { title: 'Stadt Wien, OTS: Neuausschreibung der Leih-E-Scooter-Konzessionen (28.10.2026)', url: 'https://www.ots.at/presseaussendung/OTS_20261028_OTS0011/stadt-wien-neuausschreibung-der-leih-e-scooter-konzessionen' },
    { title: 'MeinBezirk: Ab Mitte 2027, Stadt Wien schreibt Konzessionen für Leih-E-Scooter neu aus (28.10.2026)', url: 'https://www.meinbezirk.at/wien/c-wirtschaft/stadt-wien-schreibt-konzessionen-fuer-leih-e-scooter-neu-aus_a8980494' },
    { title: 'Stadt Wien, Presse: Scooter-Konzessionen an vier Betreiber (21.6.2023)', url: 'https://presse.wien.gv.at/presse/2023/06/21/sima-pipal-leixner-verwaltungsgericht-bestaetigt-stadt-wien-vergabe-der-scooter-konzessionen-an-vier-betreiber' },
    { title: 'VOL.AT: Margareten führt sechs neue Leih-Scooter-Sperrzonen ein (29.10.2026)', url: 'https://www.vol.at/margareten-fuehrt-sechs-neue-leih-scooter-sperrzonen-ein/10595498' },
    { title: 'Stadt Wien: WienMobil Rad', url: 'https://www.wien.gv.at/verkehr/wienmobil-rad' },
    { title: 'Stadt Wien, Open Data: Zonen für Leih-E-Scooter', url: 'https://data.wien.gv.at/daten/geo?service=WFS&request=GetFeature&version=1.1.0&typeName=ogdwien:ESCOOTPARKVERBOGD&srsName=EPSG:4326&outputFormat=json' },
    { title: 'Stadt Wien, Open Data: Abstellflächen für Leih-E-Scooter', url: 'https://data.wien.gv.at/daten/geo?service=WFS&request=GetFeature&version=1.1.0&typeName=ogdwien:SCOOTERABSTELLOGD&srsName=EPSG:4326&outputFormat=json' },
    { title: 'BMIMI: StVO-Reform im Nationalrat beschlossen (25.3.2026)', url: 'https://www.bmimi.gv.at/service/presse/hanke/2026/0325-stvo.html' },
    { title: 'Bundesgärten: Parkordnung Schönbrunn (PDF, 2014)', url: 'https://www.bundesgaerten.at/dam/jcr:52ea76ae-8d3a-451c-973d-cd27a0923f4c/Sch%C3%B6nbrunn_Parkordnung.pdf' },
    { title: 'Bundesgärten: Parkordnung Belvedere (PDF, 2014)', url: 'https://www.bundesgaerten.at/dam/jcr:40067720-b549-4c10-8274-70e3bfac58ae/Belvedere_Parkordnung.pdf' },
    { title: 'Bundesgärten: Parkordnung Augarten (PDF, 2014)', url: 'https://www.bundesgaerten.at/dam/jcr:7def3e7e-b1e0-407a-a88c-dcb5b75c7160/Augarten_Parkordnung.pdf' },
    { title: 'RIS: Wiener Grünanlagenverordnung, ABl. 2008/28 (PDF)', url: 'https://www.ris.bka.gv.at/Dokumente/Gemeinderecht/GEMRE_WI_90101_L470_000_2008/GEMRE_WI_90101_L470_000_2008.pdf' },
    { title: 'Wiener Linien: Neue Regeln für E-Scooter in den Öffis (ab 1.9.2026)', url: 'https://www.wienerlinien.at/news/e-scooter-befoerderungsbedingungen-neu-ab-september-2026' },
    { title: 'ORF Wien: E-Scooter-Mitnahme eingeschränkt (30.8.2026)', url: 'https://wien.orf.at/stories/3369060/' },
    { title: 'Stadt Wien, Presse: Wiener Linien schränken E-Scooter-Mitnahme ein (30.8.2026)', url: 'https://presse.wien.gv.at/presse/2026/08/30/mehr-platz-in-den-oeffis-wiener-linien-schraenken-die-mitnahme-von-e-scootern-ein' },
    { title: 'ÖBB: Handbuch für Reisen in Österreich, A.4.1.1.3 (gültig ab 13.12.2026)', url: 'https://www.oebb.at/static/tarife/de/handbuch_fuer_reisen_mit_den_oebb_in_oesterreich/index.html' },
    { title: 'ÖBB: Handbuch für Reisen in Österreich, A.4.1.1.3 (gültig 15.10. bis 12.12.2026)', url: 'https://www.oebb.at/static/tarife/de/handbuch_fuer_reisen_mit_den_oebb_in_oesterreich/index_15_10_2026.html' },
    { title: 'Voi: Tarif für Wien in den offenen Daten (NeTEx)', url: 'https://api.voiapp.io/gbfs/open/v1/317/netex.xml' },
    { title: 'Autorevue: E-Scooter in Wien, Anbieter und Preise im Vergleich', url: 'https://www.autorevue.at/ratgeber/e-scooter-wien-vergleich' },
    { title: 'Bolt: Wien', url: 'https://bolt.eu/de-at/cities/vienna/' },
    { title: 'Dott: Städte', url: 'https://ridedott.com/locations/' },
  ],
};

export default guide;
