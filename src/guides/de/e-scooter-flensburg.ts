import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'de',
  slug: 'e-scooter-flensburg',
  topic: 'flensburg',
  name: 'E-Scooter Flensburg: Anbieter, Preise, Parken',
  title: 'E-Scooter Flensburg 2026: Anbieter, Preise, Parken, Bus',
  description: 'E-Scooter Flensburg: Voi und Dott, was eine Fahrt kostet, wo du fahren und parken darfst und was an der Hafenspitze, im Bus und Richtung Dänemark gilt.',
  headline: 'E-Scooter Flensburg: Anbieter, Preise, Parken und wann du an der Hafenspitze schiebst',
  lede: 'E-Scooter in Flensburg leihst du ohne Führerschein bei Voi oder Dott, bei Dott laut AGB ab 18. Bei Voi kostet die Fahrt 0,49 € fürs Entsperren und 0,25 € pro Minute (Stand November 2026), Dott zeigt seinen Preis in der App. Du fährst auf dem Radweg, nicht auf dem Gehweg und nicht durch die Fussgängerzone um Holm und Grosse Strasse; dort und in Grünanlagen ist das Fahrtende grundsätzlich gesperrt. An der Hafenspitze schiebst du von April bis Oktober zwischen 10 und 21 Uhr, und in die Busse von Aktiv Bus darf seit März 2024 kein E-Scooter.',
  published: '2026-10-25',
  updated: '2026-12-24',
  city: 'de:Flensburg',
  sections: [
    {
      heading: 'Welche E-Scooter-Anbieter gibt es in Flensburg?',
      blocks: [
        'Die Stadt nennt drei Verleiher: **Dott** (früher TIER), **Voi** und **VAOW**, eine Flensburger Firma, die laut Stadt am 1. Oktober 2024 dazukam (undatierte Seite, gelesen am 25. Oktober 2026). Auf der eigenen Website von VAOW steht allerdings nichts mehr von einem Verleih, nur Software (24. Dezember 2026). Bird und Lime haben sich laut Stadt zurückgezogen.',
        '**Voi** startete laut seiner Pressemitteilung am 15. April 2025 mit 250 Scootern als dritter Anbieter; Flensburg war damals sein nördlichster Standort in Deutschland. **Dott** führt Flensburg auf seiner Standortliste (Stand November 2026).',
        'Du leihst den Scooter in der App des Anbieters, ohne Führerschein. Dott vermietet laut seinen AGB ab 18, bei Voi zeigt dir die App das Mindestalter. Schritt für Schritt: [E-Scooter mieten](guide:how-to-rent).',
        'Am Samstag, 24. Oktober 2026, kurz vor 16 Uhr zeigte die [Karte von Flensburg](map:de:Flensburg) knapp 370 Voi- und knapp 300 Dott-Scooter, die zu diesem Zeitpunkt frei waren, einige davon in Harrislee und in Handewitt bei Weiche. Wo du nicht parken darfst, zeigt dir die App des Anbieters.',
      ],
    },
    {
      heading: 'Was kostet ein E-Scooter in Flensburg?',
      blocks: [
        'Bei Voi kostet das Entsperren 0,49 € und jede Minute 0,25 €: Zehn Minuten kosten 2,99 €, eine Viertelstunde 4,24 € (Stand November 2026). Dott zeigt dir in der App «den Preis, der in deiner Region gilt». Verbindlich ist bei beiden der Preis, den die App vor dem Entsperren anzeigt.',
        {
          table: {
            caption: 'Preise und Pässe der Anbieter in Flensburg (Stand November 2026)',
            head: ['Anbieter', 'Preis', 'Pässe'],
            rows: [
              ['Voi', '0,49 € fürs Entsperren, dann 0,25 € pro Minute', 'Tages-, Wochen- und Monatspässe laut Startmitteilung von 2025'],
              ['Dott', 'In der App, «der Preis, der in deiner Region gilt»', 'Pässe für Tag, Woche oder Monat (laut Website)'],
            ],
          },
        },
        'Teuer wird Falschparken. Laut Dotts AGB (letzte Aktualisierung 23. September 2025) kostet es bis zu 300 € Rückholkosten, wenn du Park- und Sperranweisungen nicht befolgst; zahlt Dott ein Bussgeld für dich, kommen 50 € Verwaltungsgebühr dazu. Voi sanktioniert laut Startmitteilung wiederholte Regelverstösse.',
      ],
    },
    {
      heading: 'Wo darf man in Flensburg mit dem E-Scooter fahren?',
      blocks: [
        'Du fährst auf Radweg, Radfahrstreifen oder in der Fahrradstrasse, sonst auf der Fahrbahn; ab 1. März 2027 gilt die Radwegpflicht wie für Fahrräder, wo ein blaues Radwegschild steht. Auf gemeinsamen Geh- und Radwegen haben Fussgänger Vorrang. Gehweg und Fussgängerzone sind tabu (15 €, ab 1. März 2027 25 €), ausser ein Schild «Elektrokleinstfahrzeuge frei» erlaubt es, ab 1. März 2027 auch «Radverkehr frei»; dann fährst du Schritttempo. Diese Regeln setzt der Bund; das Fahren kontrolliert laut Stadt die Polizei.',
        '**Holm und Grosse Strasse:** Der Holm ist laut Stadtchronik seit 1968 Fussgängerzone; 1976 richtete die Stadt die geschlossene Zone vom Holm über die Grosse Strasse bis zum Nordermarkt ein. Du schiebst, ausser ein Schild «Elektrokleinstfahrzeuge frei» erlaubt das Fahren, ab 1. März 2027 auch «Radverkehr frei».',
        '**Hafenspitze:** Seit Juli 2025 ist die Fussgängerzone «Am Kanalschuppen» zwischen dem Spielplatz Hafenspitze und dem Kanalschuppen eine Schiebestrecke. Laut Stadt müssen dort von April bis Oktober täglich von 10 bis 21 Uhr «Fahrräder, E-Roller und ähnliche Fahrzeuge geschoben werden»; die Ausweichroute über den Hafendamm ist ausgeschildert. Das ist eine Regel der Stadt für alle Fahrenden, keine Sperrzone eines Anbieters; die App zeigt sie womöglich nicht. Sonst ist die Zone laut Stadt im Schritttempo befahrbar, für dich aber nur mit Schild «Elektrokleinstfahrzeuge frei», ab 1. März 2027 auch mit «Radverkehr frei».',
        '**Strände:** Die Strandsatzung der Stadt von 2023 verbietet an den Stränden Ostseebad und Solitüde ganzjährig, mit Kraftfahrzeugen zu fahren oder sie abzustellen. E-Scooter sind laut Stadt Kraftfahrzeuge: Fahr also nicht auf den Strand und stell dort keinen ab.',
        '**Einbahnstrassen:** Bei «Radverkehr frei» ist die Lage bis Ende Februar 2027 widersprüchlich: Die StVO lässt dich mitfahren, die eKFV verlangt «Elektrokleinstfahrzeuge frei». Ab 1. März 2027 ist die Gegenrichtung erlaubt, wo «Radverkehr frei» sie öffnet. Die Seite der Stadt weicht hier und bei Fahrradstrassen ab und nennt alte Bussgelder; es gelten StVO und eKFV.',
        '**Geofencing:** Wo ein Anbieter das Fahren sperrt oder bremst, zeigt dir seine App.',
      ],
    },
    {
      heading: 'E-Scooter in Flensburg abstellen: Gehweg, Innenstadt, Parks',
      blocks: [
        'Verbieten kann die Stadt Leih-Scooter laut eigener Aussage nicht. Geschäftsgebiet und Verbotszonen hat sie mit den Anbietern in einer freiwilligen Vereinbarung festgelegt; die Zonen «umfassen beispielsweise Grünanlagen oder die Fussgängerzonen» und werden laut Stadt im laufenden Betrieb angepasst. Für Abstellregeln und Verbotszonen sind die Anbieter selbst verantwortlich. Im März 2022 nannte die Verwaltung eine vereinbarte Höchstzahl von 250 Scootern je Anbieter; 2023 riet sie, vorerst weder Gebühren zu erheben noch feste Abstellflächen einzurichten.',
        'Laut Stadt stellst du den Scooter wie ein Fahrrad auf dem Gehweg ab, so dass Menschen mit Gehbehinderung und Kinderwagen weiter durchkommen; ist der Gehweg zu schmal, nimmst du die nächste geeignete Stelle.',
        {
          table: {
            caption: 'Wo du in Flensburg abstellst und wo nicht (gelesen am 25. Oktober 2026)',
            head: ['Ort', 'Was gilt', 'Wer es festlegt'],
            rows: [
              ['Fussgängerzone, Grün- und Parkanlagen, private Flächen', 'Fahrt lässt sich grundsätzlich nicht beenden; die genauen Zonen zeigt die App', 'Anbieter in Abstimmung mit der Stadt (Stand 2023)'],
              ['Campus von Universität und Hochschule', 'In den «definierten Bereichen»; wo sie liegen, zeigt die App', 'Laut Europa-Universität'],
              ['Kai im Hafen', 'Mindestens 2 m Abstand zur Kaikante', 'Hafenbehörde der Stadt (seit April 2025)'],
              ['Strände Ostseebad und Solitüde', 'Kein Fahren und kein Abstellen, ganzjährig', 'Stadt, Strandsatzung (2023)'],
              ['Gehwege und Eingänge', 'Freihalten; blockierende Leih-Scooter muss der Anbieter umgehend wegräumen', 'Bund (StVO); Stadt und Anbieter (Vereinbarung)'],
            ],
          },
        },
        {
          note: 'Lässt dich die App die Fahrt nicht beenden, stehst du in einer Verbotszone oder ausserhalb des Gebiets. Fahr weiter: Solange die Fahrt läuft, zahlst du. Voi verlangt laut Startmitteilung nach jeder Fahrt ein Parkfoto, Dott kann eines verlangen.',
        },
        'Ab 1. März 2027 gilt: Stellt ein Anbieter seine Leih-Scooter auf, ist das kein Parken; stellst du einen nach der Fahrt ab, schon.',
      ],
    },
    {
      heading: 'E-Scooter-Regeln in Flensburg: Bussgelder, Punkte, Alkohol',
      blocks: [
        'In Flensburg gelten die deutschen Regeln: ab 14 ohne Führerschein, Leih-Scooter bei Dott ab 18, keine Helmpflicht (die Stadt rät dringend zum Helm), bauartbedingt höchstens 20 km/h, nur eine Person pro Scooter.',
        '**Punkte in Flensburg** meint das Fahreignungsregister des Kraftfahrt-Bundesamts, das an der Fördestrasse in Flensburg sitzt. Dort landen Verstösse, die Punkte bringen, auch auf dem E-Scooter; Punkte gibt es erst ab 60 €.',
        {
          table: {
            caption: 'Bussgelder für E-Scooter-Fahrer (Regelsätze, Stand Oktober 2026)',
            head: ['Verstoss', 'Heute', 'Ab 1. März 2027'],
            rows: [
              ['Auf Gehweg oder in Fussgängerzone gefahren', '15 €, bis 30 € mit Behinderung, Gefährdung oder Schaden', '25 €, bis 40 €'],
              ['Nebeneinander gefahren', '15 €, bis 30 €', 'Erlaubt, wenn niemand behindert wird'],
              ['Zu zweit gefahren', '10 €', '25 €'],
              ['Rote Ampel', '60 € und 1 Punkt; länger als 1 Sekunde rot: 100 € und 1 Punkt', 'Unverändert'],
              ['Handy in der Hand', '100 € und 1 Punkt', '55 €'],
              ['Unzulässig auf Geh- oder Radweg geparkt', 'Behindernd 20 €, gefährdend 30 €', '55 €, mit Behinderung 70 €'],
            ],
          },
        },
        'Auf dem Scooter gelten die Promillegrenzen fürs Auto: ab 0,5 Promille 500 €, 2 Punkte und 1 Monat Fahrverbot, auch für dein Auto. Wer unsicher fährt, macht sich schon ab 0,3 Promille strafbar, ab 1,1 Promille in jedem Fall; der Führerschein ist dann in der Regel weg. Unter 21 oder in der Probezeit gilt 0,0.',
        'Alles Weitere, auch was sich am 1. März 2027 ändert, steht in den [E-Scooter-Regeln für Deutschland](guide:german-rules).',
      ],
    },
    {
      heading: 'E-Scooter in Bus, Zug und Richtung Dänemark',
      blocks: [
        '**Leih-Scooter** lassen sich nicht zusammenklappen; die Regeln hier gelten für deinen eigenen.',
        '**Stadtbus:** Seit dem 1. März 2024 befördert Aktiv Bus «bis auf Weiteres» keine Elektro-Tretroller mehr, wegen der Brandgefahr der Akkus. Laut SH-Tarif gilt das Verbot im Busverkehr generell, auch mit Kennzeichen, bis auf wenige Ausnahmen wie im Hamburger Verkehrsverbund.',
        '**Regionalzug:** Im Nahverkehrszug darf ein eigener E-Scooter laut SH-Tarif mit, wenn Platz ist. Ist er so gross wie ein Fahrrad, brauchst du eine Fahrradtageskarte (6 € für die gewählte Strecke); kleinere oder zusammengeklappte fahren wie Handgepäck kostenlos mit.',
        '**Fernverkehr der Deutschen Bahn:** Zusammengeklappt und sicher verstaut fährt dein Scooter in allen Fernzügen kostenlos als Handgepäck mit. Den eingebauten Akku darfst du unterwegs weder herausnehmen noch laden. Lässt er sich nicht klappen, gilt er als Traglast und darf nur mit, wenn du ihn sicher unterbringst, etwa im Gepäckregal.',
        '**DSB:** Im dänischen Intercity brauchst du laut DSB für einen Tretroller («løbehjul»), der grösser ist als normales Gepäck (100 × 60 × 30 cm), eine Fahrradplatzkarte für 20 Kronen; ob das für deinen E-Scooter gilt, fragst du vor der Fahrt bei DSB nach.',
        '**Leih-Scooter nach Dänemark:** Bei Voi ist Dänemark Sperrzone, dort endet die Fahrt nicht (Stand November 2026). Verlässt du Dotts Geschäftsgebiet, darf Dott den Scooter laut AGB abschalten und eine Gebühr verlangen, wenn du ihn nicht zurückbringst; wo das Gebiet endet, zeigt dir die App. Bis zur Busstation Kruså fahren die Stadtbuslinien 1 und 7 zum Flensburger Tarif, auch mit Deutschlandticket.',
        '**Schiffe:** Im SH-Tarif gilt das E-Scooter-Verbot auch für die Kieler Fördeschifffahrt, siehe [E-Scooter Kiel](guide:kiel); auf einem Ausflugsschiff in Flensburg fragst du vor dem Ablegen an Bord nach.',
      ],
    },
    {
      heading: 'Campus, Rumregatta und SG-Heimspiele',
      blocks: [
        '**Campus:** Der Campus von Europa-Universität und Hochschule liegt im höher gelegenen Sandberg, laut Universität 2 km bergauf vom Hauptbahnhof; die Steigung schaffen die Scooter «locker».',
        '**Rumregatta:** Die nächste Rumregatta im Historischen Hafen läuft laut Tourismusagentur vom 6. bis 9. Mai 2027; tagsüber gilt dann an der Hafenspitze die Schiebestrecke.',
        '**SG Flensburg-Handewitt:** Zu jedem Heimspiel fährt Aktiv Bus kostenlose Shuttles von Exe und Förde Park zur Campushalle, E-Scooter nehmen sie nicht mit. Freie Scooter nach dem Abpfiff zeigt die [Live-Karte von Flensburg](map:de:Flensburg).',
      ],
    },
  ],
  faq: [
    {
      question: 'Welche E-Scooter gibt es in Flensburg?',
      answer: 'Voi und Dott; die Stadt nennt ausserdem VAOW. Einen Führerschein brauchst du nicht; Dott vermietet laut AGB ab 18.',
    },
    {
      question: 'Was kostet ein E-Scooter in Flensburg?',
      answer: 'Bei Voi 0,49 € fürs Entsperren und 0,25 € pro Minute, zehn Minuten also 2,99 € (Stand November 2026). Dott zeigt seinen Preis in der App. Beide bieten ausserdem Pässe für Tag, Woche oder Monat.',
    },
    {
      question: 'Darf ich mit dem E-Scooter auf den Strand?',
      answer: 'Nein: Die Strandsatzung von 2023 verbietet an den Stränden Ostseebad und Solitüde ganzjährig, mit Kraftfahrzeugen zu fahren oder sie abzustellen, und E-Scooter sind laut Stadt Kraftfahrzeuge.',
    },
    {
      question: 'Wo stelle ich in Flensburg einen Leih-Scooter ab?',
      answer: 'Am Rand des Gehwegs wie ein Fahrrad, mit Platz für Menschen mit Gehbehinderung und Kinderwagen. In der Fussgängerzone, in Grünanlagen und auf privaten Flächen lässt sich die Fahrt grundsätzlich nicht beenden; die genauen Zonen zeigt die App.',
    },
    {
      question: 'Darf ich an der Hafenspitze mit dem E-Scooter fahren?',
      answer: 'Von April bis Oktober zwischen 10 und 21 Uhr nicht: Zwischen Spielplatz Hafenspitze und Kanalschuppen schiebst du, laut Stadt wie alle Fahrenden. Sonst nur, wo ein Schild «Elektrokleinstfahrzeuge frei» es erlaubt, ab 1. März 2027 auch «Radverkehr frei».',
    },
    {
      question: 'Darf ich meinen E-Scooter im Bus mitnehmen?',
      answer: 'Nein. Aktiv Bus nimmt seit dem 1. März 2024 keine E-Tretroller mehr mit, und laut SH-Tarif gilt das Verbot mit wenigen Ausnahmen in allen Bussen. Im Regionalzug darf ein eigener mit, wenn Platz ist, im Fernzug der Deutschen Bahn zusammengeklappt als Handgepäck.',
    },
    {
      question: 'Kann ich mit dem Leih-Scooter nach Dänemark fahren?',
      answer: 'Mit Voi nicht: Bei Voi ist Dänemark Sperrzone, dort endet die Fahrt nicht (Stand November 2026). Verlässt du Dotts Gebiet, darf Dott den Scooter laut AGB abschalten und eine Gebühr verlangen. Nach Kruså kommst du mit den Stadtbuslinien 1 und 7 zum Flensburger Tarif, auch mit dem Deutschlandticket; einen eigenen E-Scooter nimmt der Bus nicht mit.',
    },
  ],
  sources: [
    { title: 'Stadt Flensburg: Mit dem E-Tretroller (E-Scooter)', url: 'https://www.flensburg.de/Stadtentwicklung/Verkehr-Mobilit%C3%A4t-Klima/Verkehrsplanung/Mit-dem-E-Tretroller-E-Scooter-/' },
    { title: 'Stadt Flensburg: Aktuelles aus der Verkehrsplanung', url: 'https://www.flensburg.de/Wohnen-Wirtschaft/Verkehr-Mobilit%C3%A4t-Klima/Aktuelles-aus-der-Verkehrsplanung/' },
    { title: 'Stadt Flensburg: Mitteilungsvorlage ASO-21/2023 zu E-Scootern (PDF)', url: 'https://ratsinfo.flensburg.de/sdnetrim/UGhVM0hpd2NXNFdFcExjZaQ-j3vyUWoJA_JfOrIyoOgJR5IlbEguuQeS7mzQU6Wl/Mitteilungsvorlage_ASO-21-2023.pdf' },
    { title: 'Stadt Flensburg: Evaluation der E-Scooter, SUPA-24/2022 (PDF)', url: 'https://ratsinfo.flensburg.de/sdnetrim/UGhVM0hpd2NXNFdFcExjZZbSS4VEkXLX0mxdgrwJ1I4Rn905NHbfHJGAeZwamnPK/Mitteilungsvorlage_SUPA-24-2022_1._Ergaenzung.pdf' },
    { title: 'Stadt Flensburg: Strandsatzung 2023 (PDF)', url: 'https://www.flensburg.de/PDF/Strandsatzung.PDF?ObjSvrID=2306&ObjID=16142&ObjLa=1&Ext=PDF' },
    { title: 'Stadt Flensburg: Hafenbenutzungsordnung 2025 (PDF)', url: 'https://www.flensburg.de/PDF/Hafenbenutzungsordnung.PDF?ObjSvrID=2306&ObjID=1178&ObjLa=1&Ext=PDF' },
    { title: 'Stadt Flensburg: Stadtgeschichte', url: 'https://www.flensburg.de/Leben-Soziales/Freizeit-Kultur/Stadtportrait/Stadtgeschichte.php?object=tx%7C4204.5.1&ModID=7&FID=2306.33092.1&NavID=2306.12' },
    { title: 'Voi: Start in Flensburg (Pressemitteilung 2025, PDF)', url: 'https://storage.mfn.se/1ccd3881-4e8c-4776-8b5b-3a40796af8cb/e-scooter-anbieter-voi-startet-in-flensburg.pdf' },
    { title: 'Voi: Tarif und Zonen für Flensburg (NeTEx)', url: 'https://api.voiapp.io/gbfs/open/v1/360/netex.xml' },
    { title: 'Dott: Unsere Standorte', url: 'https://ridedott.com/de/unsere-standorte/' },
    { title: 'Dott: Fahr mit uns', url: 'https://ridedott.com/de/fahr-mit-uns/' },
    { title: 'Dott: Allgemeine Geschäftsbedingungen Deutschland (23. September 2025)', url: 'https://ridedott.com/de/allgemeine/deutschland/' },
    { title: 'Aktiv Bus: Keine Mitnahme von Elektro-Tretrollern (Februar 2024)', url: 'https://aktiv-bus.de/fahrkarten/keine-mitnahme-von-elektro-tretrollern/' },
    { title: 'Aktiv Bus: Fahrkarten Dänemark', url: 'https://aktiv-bus.de/fahrkarten-daenemark/' },
    { title: 'Aktiv Bus: Shuttle-Busse zu den SG-Heimspielen', url: 'https://aktiv-bus.de/fahrplan/shuttlebusse/' },
    { title: 'NAH.SH: Fahrradmitnahme im SH-Tarif', url: 'https://www.nah.sh/de/fahrkarten/fahrradmitnahme/' },
    { title: 'Deutsche Bahn: Mitnahme von E-Tretrollern und E-Scootern', url: 'https://www.bahn.de/faq/15was-muss-ich-bei-der-mitnahme-meines-e-tretrollers-oder-e-scooter-beachten' },
    { title: 'DSB: Bagage, cykel eller barnevogn i toget', url: 'https://www.dsb.dk/find-produkter-og-services/Bagage-cykel-eller-barnevogn/' },
    { title: 'Europa-Universität Flensburg: Auf den Campus kommen', url: 'https://www.uni-flensburg.de/die-universitaet/unser-hochschulcampus/auf-den-campus-kommen-anfahrt' },
    { title: 'Flensburger Förde: Rumregatta', url: 'https://www.flensburger-foerde.de/events/detail/rumregatta' },
    { title: 'Kraftfahrt-Bundesamt: Fahreignungsregister', url: 'https://www.kba.de/DE/Themen/ZentraleRegister/FAER/faer_node.html' },
    { title: 'Elektrokleinstfahrzeuge-Verordnung (eKFV), § 10: zulässige Verkehrsflächen', url: 'https://www.gesetze-im-internet.de/ekfv/__10.html' },
  ],
};

export default guide;
