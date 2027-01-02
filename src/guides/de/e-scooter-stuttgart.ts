import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'de',
  slug: 'e-scooter-stuttgart',
  topic: 'stuttgart',
  name: 'E-Scooter Stuttgart: Anbieter, Preise, Parken',
  title: 'E-Scooter Stuttgart 2027: Ausleihen, Preise, Regeln, Parken',
  description: 'E-Scooter in Stuttgart ausleihen: Voi, Dott, Lime und Bolt, zehn Minuten ab 2,89 € (Stand Dezember 2026), die Regeln, Parken in der City, Bus und Bahn.',
  headline: 'E-Scooter Stuttgart: Anbieter, Preise, Parkzonen und was auf dem Wasen gilt',
  lede: 'Einen E-Scooter in Stuttgart leihst du ab 18 und ohne Führerschein bei Voi, Lime oder Bolt, jeweils über deren App: Sie zeigt freie Scooter auf einer Karte, und mit ihr entsperrst du einen. Zehn Minuten kosten 2,89 € bei Voi, 3,19 € bei Bolt und 3,39 € bei Dott; Lime nennt 1,00 € plus 0,22 € pro Minute, zzgl. MwSt. (Stand 24. Dezember 2026). Bis 25 Minuten ist Voi am günstigsten, danach Bolt. In der City beendest du die Fahrt nur an markierten Flächen, in Fussgängerzonen, in Parks, am Flughafen und an der Messe gar nicht. Deinen eigenen Scooter nimmst du zusammengeklappt jederzeit kostenlos in Bus und Bahn des VVS mit, einen Leih-Scooter nie.',
  published: '2026-10-13',
  updated: '2027-01-02',
  city: 'de:Stuttgart',
  sections: [
    {
      heading: 'Welche E-Scooter-Anbieter gibt es in Stuttgart?',
      blocks: [
        'In Stuttgart hatten bis zum 31. Dezember 2026 vier Anbieter eine Erlaubnis der Stadt: **Voi**, **Dott**, **Lime** und **Bolt**. Am 2. Januar 2027 standen Scooter von Voi, Lime und Bolt auf der Strasse; Dotts eigene Daten nennen seit dem 1. Januar keinen mehr. Dott hiess früher TIER; wer TIER fuhr, nutzt seit Oktober 2024 die Dott-App. Die Seiten der Stadt nennen noch «Tier» oder «TIER/DOTT», gemeint ist derselbe Anbieter.',
        'Gemietet wird in der App des Anbieters, ab 18, obwohl das Gesetz E-Scooter schon ab 14 erlaubt. Du brauchst ein Smartphone mit Internet: Die Karte in der App zeigt freie Scooter, du entsperrst einen per App und beendest dort auch die Fahrt. Laut Stadt weist du zu Beginn der Miete mit einem Test nach, dass du fahrtüchtig bist, und lädst nach der Fahrt ein Foto des abgestellten Scooters hoch. Schritt für Schritt: [So mietest du einen E-Scooter](guide:how-to-rent).',
        'Wessen Scooter gerade frei sind, zeigt die [Karte rund um Stuttgart](map:de:Stuttgart). Die Stadt erlaubt höchstens 6000.',
        'Mit «E-Roller» sind oft auch Elektro-Mopeds gemeint, wie sie etwa stella vermietet: Für die brauchst du Führerschein und Helm, um sie geht es hier nicht.',
      ],
    },
    {
      heading: 'Was kostet ein E-Scooter in Stuttgart?',
      blocks: [
        {
          table: {
            caption: 'E-Scooter-Preise in Stuttgart (Stand 24. Dezember 2026)',
            head: ['Anbieter', 'Entsperren', 'Pro Minute', '10 Minuten', '20 Minuten'],
            rows: [
              ['Voi', '0,49 €', '0,24 €', '2,89 €', '5,29 €'],
              ['Bolt', '0,99 €', '0,22 €', '3,19 €', '5,39 €'],
              ['Lime (zzgl. MwSt.)', '1,00 €', '0,22 €', '3,20 €', '5,40 €'],
              ['Dott', '0,99 €', '0,24 €', '3,39 €', '5,79 €'],
            ],
          },
        },
        'Bis 25 Minuten ist Voi am günstigsten, weil es fürs Entsperren am wenigsten verlangt; auf längeren Fahrten ist es Bolt mit 0,22 € pro Minute. Laut Stadt zählt jede angefangene Minute. Verbindlich ist der Preis, den die App vor dem Entsperren zeigt.',
        'Wo der nächste Scooter steht, zeigt die [Live-Karte von Stuttgart](map:de:Stuttgart).',
      ],
    },
    {
      heading: 'Wo darf man in Stuttgart mit dem E-Scooter fahren?',
      blocks: [
        'Du fährst auf dem Radweg, auch dem gemeinsamen Geh- und Radweg, dem Radfahrstreifen oder in der Fahrradstrasse und nur dort, wo es nichts davon gibt, auf der Fahrbahn. «Gehwege und Fussgängerzonen sind tabu», schreibt die Stadt.',
        '**Königstrasse:** Die grosse Einkaufsstrasse ist Fussgängerzone, ebenso Nebenstrassen wie Schulstrasse und Calwer Strasse. Keine App sperrt sie oder bremst dich dort. Absteigen und schieben musst du trotzdem, sonst kostet es 15 bis 30 €.',
        '**Parks:** Die Grünflächensatzung der Stadt verbietet, mit einem E-Scooter durch ihre öffentlichen Grünanlagen zu fahren oder ihn dort abzustellen; auf die Wege dürfen nur Fahrräder und Pedelecs. Laut Stadt stellst du ihn auch in Gärten und Landschaftsschutzgebieten nicht ab.',
        '**Kessel:** «Den Kessel und die Halbhöhe verbinden unzählige Treppen», schreibt die Stadt, und über die Stäffele kommst du mit keinem Scooter. Nach Degerloch oder in die Halbhöhe fährst du deshalb auf Umwegen über die Strasse. Schau vorher auf den Akku, nimm dir bergauf Zeit und brems bergab früh. Dott begrenzt seine Scooter in Stuttgart auf 19 km/h.',
      ],
    },
    {
      heading: 'E-Scooter in Stuttgart abstellen: City, Hauptbahnhof, Parks',
      blocks: [
        'In stark besuchten Bereichen stellst du den Scooter laut Stadt nur auf gekennzeichneten Flächen ab. In der City liegen sie etwa in der Kronprinz-, Gymnasium- oder Marktstrasse. Bei Lime sind fast die ganze Königstrasse und der Schillerplatz Parkverbotszone, der Marktplatz nicht.',
        {
          table: {
            caption: 'Fahrt beenden an bekannten Orten (Zonen der vier Anbieter, Stand November 2026)',
            head: ['Ort', 'Fahrt beenden'],
            rows: [
              ['Königstrasse, Schillerplatz, Marktplatz, Theodor-Heuss-Strasse', 'Nur an markierten Flächen; bei Lime am Marktplatz und in der Theodor-Heuss-Strasse frei'],
              ['Hauptbahnhof, Vorplatz (Arnulf-Klett-Platz)', 'Nicht auf dem Vorplatz; markierte Flächen rund 170 bis 230 m entfernt, etwa in der Kriegsberg- und der Kronenstrasse'],
              ['Bahnhof Bad Cannstatt', 'An markierten Flächen, etwa in der Frösner- und der Seelbergstrasse'],
              ['Schlossgarten, Rosensteinpark, Wilhelma, Killesberg, König-Karls- und Rosensteinbrücke, Wasen-Festplatz', 'Gar nicht'],
              ['Flughafen, Messe, Fernsehturm', 'Gar nicht: ausserhalb der Gebiete von Voi, Bolt und Dott, bei Lime Parkverbotszone'],
            ],
          },
        },
        'Sonst stellst du den Scooter frei ab, solange niemand behindert wird; auf dem Gehweg bleiben mindestens 2 m frei. Ob der Scooter richtig steht, prüfen die Anbieter laut Stadt mit künstlicher Intelligenz anhand deines Fotos. Mitte 2025 zählte die Stadt 36 Abstellflächen und 47 Verbotszonen. Jeder Anbieter setzt die Zonen selbst um: Massgeblich ist die Karte in deiner App.',
        {
          note: 'Lässt dich die App die Fahrt nicht beenden, stehst du in einer Verbotszone oder neben statt auf einer markierten Fläche. Fahr zur nächsten Fläche, die die App zeigt: Solange die Fahrt läuft, zahlst du weiter.',
        },
        'Behindert ein abgestellter Scooter andere, kann die Stadt ihn entfernen, und dem Verursacher droht eine Strafgebühr oder ein Bussgeld. Dazu kommen die Gebühren der Anbieter laut ihren deutschen Bedingungen: Dott bis 300 € fürs Einsammeln, Bolt 15 € ohne klares Abstellfoto (Bedingungen gültig ab 1. Dezember 2026).',
        'Steht dir ein Scooter im Weg, darfst du ihn laut Stadt ein paar Meter umstellen oder an der Hotline melden, die auf dem Scooter steht.',
      ],
    },
    {
      heading: 'E-Scooter-Regeln in Stuttgart: Bussgelder, Alkohol, Unfälle',
      blocks: [
        'In Stuttgart gelten die deutschen Regeln: ab 14 ohne Führerschein, Leih-Scooter ab 18, keine Helmpflicht (Stadt und Polizei raten zum Helm), bauartbedingt höchstens 20 km/h, nur eine Person pro Scooter.',
        {
          table: {
            caption: 'Bussgelder für E-Scooter-Fahrer (Regelsätze, Stand Dezember 2026)',
            head: ['Verstoss', 'Heute', 'Ab 1. März 2027'],
            rows: [
              ['Auf Gehweg oder in Fussgängerzone gefahren', '15 € (bis 30 € mit Behinderung, Gefährdung oder Schaden)', '25 € (bis 40 €)'],
              ['Zu zweit auf einem Scooter', 'verboten (§ 8 eKFV), laut Stadt 10 €', '25 €'],
              ['Rote Ampel', '60 € und 1 Punkt; mit Gefährdung, Schaden oder bei über 1 Sekunde Rot 100 bis 180 € und 1 Punkt', 'unverändert'],
              ['Handy in der Hand', '100 € und 1 Punkt; mit Gefährdung oder Schaden 150 bis 200 €, 2 Punkte und 1 Monat Fahrverbot', '55 € (wie Radfahrende)'],
              ['Ab 0,5 Promille', '500 €, 2 Punkte, 1 Monat Fahrverbot, auch fürs Auto; mit einer Voreintragung 1000 € und 3 Monate', 'unverändert'],
              ['Falsch abgestellt', 'behindernd 20 €, gefährdend 30 € (§ 1 StVO)', 'auf Geh- oder Radweg 55 €; mit Behinderung, Gefährdung, Schaden oder über 1 Stunde 70 bis 100 €'],
            ],
          },
        },
        'Auf dem Scooter gelten die Promillegrenzen fürs Auto: Ab 1,1 Promille ist es eine Straftat, der Führerschein ist dann in der Regel weg; unter 21 oder in der Probezeit gilt 0,0.',
        '2024 zählte die Polizei in Stuttgart 147 Unfälle mit E-Scootern und ähnlichen Elektrokleinstfahrzeugen. 106 verursachten deren Fahrer, 33 davon unter Alkohol oder Drogen. Ein Unfall in Bad Cannstatt endete tödlich.',
        'Alles Weitere, auch was sich am 1. März 2027 ändert, steht in den [E-Scooter-Regeln für Deutschland](guide:german-rules).',
      ],
    },
    {
      heading: 'E-Scooter zum Cannstatter Wasen: Volksfest und Frühlingsfest',
      blocks: [
        'Beim **Cannstatter Volksfest** vom 25. September bis 11. Oktober 2026 konntest du laut Stuttgarter Zeitung auf dem Festgelände und drumherum bei keinem der vier Anbieter eine Fahrt beenden. Abstellen ging nur ausserhalb dieser Zone oder an vier Flächen, die die Anbieter mit der Stadt vereinbart hatten:',
        {
          list: [
            'Benzstrasse, wenige Meter von der Mercedesstrasse;',
            'Schönestrasse, Ecke König-Karl-Strasse;',
            'Eisenbahnstrasse;',
            'Frösnerstrasse am Bahnhof Bad Cannstatt.',
          ],
        },
        'Von 22 bis 5 Uhr gab es Scooter nur nach einem Reaktionstest in der App, und Lime sperrte nach drei Fehlversuchen das Konto für zwei Stunden. Laut Lime verdoppelten sich während des Volksfests die Fahrten ab dem Bahnhof Bad Cannstatt.',
        'Auch beim **Frühlingsfest** 2026 konntest du Leih-Scooter laut Stuttgarter Zeitung vor Ort nur an vier festen Stationen abgeben und ausleihen, nachts nur nach einem Reaktionstest. Rechne beim nächsten Fest auf dem Wasen wieder damit und prüf die Zonen vorher in der App.',
      ],
    },
    {
      heading: 'E-Scooter in Bus und Bahn: VVS, Zacke, Flughafen und RegioRad',
      blocks: [
        'Anders als in München, Köln oder Frankfurt sind E-Scooter in Stuttgarts Stadtbahnen und Bussen nicht verboten. Für deinen eigenen gilt beim VVS:',
        {
          list: [
            '**Zusammengeklappt** gilt er als «Sache» und fährt jederzeit kostenlos in S-Bahn, Stadtbahn und Bus mit.',
            '**Nicht zusammengeklappt** zählt er als Fahrrad: nicht in der Stadtbahn montags bis freitags von 6 bis 8:30 und von 16 bis 18:30 Uhr (ausser an Feiertagen), nie in SSB-Bussen oder in der Seilbahn.',
            '**Leih-Scooter** lassen sich nicht klappen und dürfen laut Stadt nie mit: Fahrt vor der Haltestelle beenden, am Ziel einen neuen mieten.',
          ],
        },
        'Die **Zacke** vom Marienplatz nach Degerloch schiebt bergauf einen Wagen für Fahrräder. Auf ihr gelten laut SSB die Regeln des VVS: Zusammengeklappt fährt dein eigener E-Scooter als «Sache» mit. Oben in Degerloch beendest du eine Fahrt bei Bolt, Lime und Voi, nicht aber bei Dott.',
        '**Flughafen und Messe** liegen ausserhalb der Gebiete von Voi, Bolt und Dott, und Lime lässt dich dort keine Fahrt beenden. Nimm die S-Bahn oder die Stadtbahn.',
        '**RegioRadStuttgart:** Das Leihradsystem von DB Connect ist am **30. November 2026** offiziell ausgelaufen. Seit dem 1. Dezember 2026 sind die Stationen deaktiviert und die App abgeschaltet. Als Nachfolger hat die Stadt Lime gewählt: Ab Januar 2027 vermietet Lime Pedelecs, 1000 davon in Stuttgart, an den bisherigen Abstellflächen von RegioRad.',
      ],
    },
    {
      heading: 'Obergrenze und Erlaubnis: Wer verleiht ab 2027 in Stuttgart E-Scooter?',
      blocks: [
        'Seit Januar 2024 brauchen die Anbieter nach einem Beschluss des Gemeinderats vom 22. Juni 2023 eine Sondernutzungserlaubnis der Stadt. Erlaubt sind höchstens 6000 Leih-Scooter, 1500 je Anbieter, davon je Anbieter höchstens 800 in den Innenstadtbezirken und 100 in der Kernstadt. Pro Scooter und angefangenem Monat zahlen sie laut dem seit Januar 2026 geltenden Gebührenverzeichnis 7,50 € in der Kernstadt, 6 € in den übrigen Innenstadtbezirken und 4,50 € im Rest der Stadt, damit die Scooter auch in die Stadtteile kommen.',
        'Nach zwei Jahren zog die Stadt im Oktober 2026 eine positive Bilanz: Je Scooter stieg die Nutzung 2025 um zehn Prozent, bei der Stadt und bei den Anbietern gingen weniger Beschwerden ein. Die meisten Fahrten führen zu den Zeiten des Berufsverkehrs von einer Haltestelle von Bus und Bahn bis zum Ziel.',
        'Die aktuellen Erlaubnisse vergab die Stadt im Dezember 2024 nach einem Auswahlverfahren; sie galten vom 1. Januar 2025 bis zum 31. Dezember 2026. Die nächsten vergibt die Stadt laut einer Antwort an den Landtag vom September 2025 in einem neuen Auswahlverfahren, bei dem sich bisherige und neue Anbieter aus ganz Deutschland bewerben können. Ein Ergebnis haben wir bis zum 2. Januar 2027 nicht gefunden: Welche Apps Scooter haben, zeigt die Karte.',
        'Ab 1. März 2027 ist das gewerbliche Aufstellen von Leih-Scootern laut Strassenverkehrs-Ordnung kein Parken mehr, sodass die Städte es als Sondernutzung erlauben können; Stuttgart behandelt es schon heute so.',
      ],
    },
    {
      heading: 'Schon gewusst? E-Scooter-Fakten aus Stuttgart',
      blocks: [
        {
          list: [
            '**Wie viele Stäffele Stuttgart hat, weiss niemand.** Die Stadt zählt «mehr als 400 Freilufttreppen», aber: «Ganz genau weiss die Anzahl niemand.» Ihre Tourismusseite nennt rund 20 Kilometer Stufen, eine Meldung der Stadt von 2025 rund 30.',
            '**Die Zacke ist keine Touristenbahn.** Laut Stadt ist sie die einzige Zahnradbahn in Deutschland, die nicht touristischen Zwecken dient. Ab Dezember 2026 fährt sie laut Stadt dauerhaft bis kurz vor 23 Uhr.',
            '**147 Unfälle, zweimal.** 2021 zählte die Polizei in Stuttgart 147 Unfälle mit E-Scootern, rund 80 Prozent davon verursacht von den Fahrenden. 2024 waren es wieder genau 147.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Wie leihe ich in Stuttgart einen E-Scooter aus?',
      answer: 'Über die App von Voi, Lime oder Bolt; Dott (früher TIER) hatte am 2. Januar 2027 keine Scooter mehr in der Stadt. Du musst 18 sein, einen Führerschein brauchst du nicht. Die App zeigt freie Scooter auf einer Karte, du entsperrst einen per App und beendest dort auch die Fahrt, in der City nur auf markierten Flächen. Freie Scooter zeigt die [Live-Karte von Stuttgart](map:de:Stuttgart).',
    },
    {
      question: 'Welcher E-Scooter-Anbieter ist in Stuttgart am günstigsten?',
      answer: 'Für Fahrten bis 25 Minuten Voi: 0,49 € fürs Entsperren und 0,24 € pro Minute, zehn Minuten kosten also 2,89 € (Stand 24. Dezember 2026). Auf längeren Fahrten ist Bolt mit 0,99 € plus 0,22 € pro Minute günstiger.',
    },
    {
      question: 'Was kostet Lime in Stuttgart?',
      answer: 'Die meisten Lime-Scooter in Stuttgart kosten 1,00 € fürs Entsperren und 0,22 € pro Minute, zehn Minuten also 3,20 €, jeweils zzgl. MwSt.; manche kosten 0,25 € pro Minute (Stand 6. Dezember 2026). Verbindlich ist der Preis in der Lime-App.',
    },
    {
      question: 'Darf ich einen E-Scooter in der S-Bahn in Stuttgart mitnehmen?',
      answer: 'Einen eigenen ja: Zusammengeklappt gilt er beim VVS als «Sache» und fährt jederzeit kostenlos in S-Bahn, Stadtbahn und Bus mit. Sonst zählt er als Fahrrad, mit dessen Sperrzeiten. Leih-Scooter lassen sich nicht klappen und dürfen nie mit.',
    },
    {
      question: 'Gibt es Leih-E-Scooter am Stuttgarter Flughafen?',
      answer: 'Nein. Flughafen und Messe liegen ausserhalb der Gebiete von Voi, Bolt und Dott, und Lime lässt dich dort keine Fahrt beginnen oder beenden. Nimm die S-Bahn in die Stadt und steig dort auf einen Scooter um.',
    },
  ],
  sources: [
    { title: 'Stadt Stuttgart: E-Scooter ausleihen', url: 'https://www.stuttgart.de/leben/mobilitaet/elektromobilitaet/e-scooter/' },
    { title: 'Stadt Stuttgart: Häufige Fragen zu E-Scootern', url: 'https://www.stuttgart.de/leben/mobilitaet/elektromobilitaet/e-scooter/faqs-e-scooter' },
    { title: 'Stadt Stuttgart: Neue Massnahmen für E-Scooter (16. Januar 2025)', url: 'https://www.stuttgart.de/pressemitteilungen/2025/januar/e-scooter-in-stuttgart-neue-massnahmen-fuer-mehr-verkehrssicherheit' },
    { title: 'Gemeinderat Stuttgart, GRDrs 760/2022: Sondernutzungserlaubnisse für E-Scooter (PDF)', url: 'https://www.domino1.stuttgart.de/web/ksd/ksdRedSystem.nsf/0/350AA0B9CA670B13C12589CD005861D1/$File/04C74C52FD177BE1C12588EF00446ED2.pdf' },
    { title: 'Landtag Baden-Württemberg, Drucksache 17/9326: E-Scooter in Stuttgart (September 2025, PDF)', url: 'https://www.landtag-bw.de/files/live/sites/LTBW/files/dokumente/WP17/Drucksachen/9000/17_9326_D.pdf' },
    { title: 'Stuttgarter Zeitung: E-Scooter beim Cannstatter Volksfest (25. September 2026)', url: 'https://www.stuttgarter-zeitung.de/lokales/stuttgart/cannstatter-volksfest-e-scooter-sollen-nicht-zur-stolperfalle-werden-wasen-wird-wieder-verbotszone-79046921.html' },
    { title: 'Bundesgesetzblatt 2026 I Nr. 32: Änderung der StVO, eKFV und BKatV (in Kraft 1. März 2027)', url: 'https://www.recht.bund.de/bgbl/1/2026/32/VO.html' },
    { title: 'Bussgeldkatalog-Verordnung (BKatV), Anlage (gesetze-im-internet.de)', url: 'https://www.gesetze-im-internet.de/bkatv_2013/anlage.html' },
    { title: 'Fahrerlaubnis-Verordnung (FeV), Anlage 13: Punkte (gesetze-im-internet.de)', url: 'https://www.gesetze-im-internet.de/fev_2010/anlage_13.html' },
    { title: 'Bundesverkehrsministerium: FAQ zur Novelle der Elektrokleinstfahrzeuge-Verordnung', url: 'https://www.bmv.de/SharedDocs/DE/Artikel/StV/Strassenverkehr/elektrokleinstfahrzeuge-verordnung-faq-novelle.html' },
    { title: 'VVS: Fahrradmitnahme', url: 'https://www.vvs.de/fahrradmitnahme' },
    { title: 'SSB: Regeln für die Zahnradbahn (Stand Mai 2024, PDF)', url: 'https://www.ssb-ag.de/fileadmin/Images/News/Presse/Regeln_Zahnradbahn.pdf' },
    { title: 'Stadt Stuttgart: Zahnradbahn, längere Betriebszeit soll zum Regelbetrieb werden (1. Oktober 2026)', url: 'https://www.stuttgart.de/service/aktuelle-meldungen/2026/oktober/stuttgarter-zahnradbahn-laengere-betriebszeit-soll-zum-regelbetrieb-werden' },
    { title: 'Stadt Stuttgart: Grünflächensatzung (16. Juli 2015)', url: 'https://www.stuttgart.de/rathaus/verwaltung/stadtrecht/1/1-13-gruenflaechensatzung-der-landeshauptstadt-stuttgart' },
    { title: 'RegioRadStuttgart: Einstellung zum 30. November 2026', url: 'https://www.regioradstuttgart.de/de/ende' },
    { title: 'Stadt Stuttgart: Lime wird neuer Partner für das Fahrradverleihsystem in der Region (6. Oktober 2025)', url: 'https://www.stuttgart.de/service/aktuelle-meldungen/2025/oktober/neuer-partner-fuer-das-fahrradverleihsystem-in-der-region-stuttgart-gefunden-lime-wird-ab-2027-neuer-partner-der-kommunen' },
    { title: 'MobiData BW: Tarife von Voi (GBFS)', url: 'https://api.mobidata-bw.de/sharing/gbfs/v3/voi_de/system_pricing_plans' },
    { title: 'Voi: Zonen für Stuttgart (NeTEx)', url: 'https://api.voiapp.io/gbfs/open/v1/175/netex.xml' },
    { title: 'MobiData BW: Datenfeed von Bolt in Stuttgart (GBFS, Datenlizenz Deutschland – Namensnennung – Version 2.0)', url: 'https://api.mobidata-bw.de/sharing/gbfs/v3/bolt_stuttgart/gbfs' },
    { title: 'MobiData BW: Datenfeed von Dott in Stuttgart (GBFS, Datenlizenz Deutschland – Namensnennung – Version 2.0)', url: 'https://api.mobidata-bw.de/sharing/gbfs/v3/dott_stuttgart/gbfs' },
    { title: 'MobiData BW: Datenfeed von Lime in Baden-Württemberg (GBFS, Datenlizenz Deutschland – Namensnennung – Version 2.0)', url: 'https://api.mobidata-bw.de/sharing/gbfs/v3/lime_bw/gbfs' },
    { title: 'Dott: Allgemeine Geschäftsbedingungen Deutschland (23. September 2025)', url: 'https://ridedott.com/de/allgemeine/deutschland/' },
    { title: 'Bolt: Allgemeine Nutzungsbedingungen für E-Fahrzeuge (gültig ab 1. Dezember 2026)', url: 'https://bolt.eu/de-de/legal/micromobility/tnc-e-vehicles/' },
    { title: 'Stadt Stuttgart: Zwei Jahre Sonderregeln für E-Scooter, Stadt zieht positive Bilanz (20. Oktober 2026)', url: 'https://www.stuttgart.de/service/aktuelle-meldungen/2026/oktober/zwei-jahre-sonderregeln-fuer-e-scooter-in-stuttgart-stadt-zieht-positive-bilanz' },
    { title: 'Elektrokleinstfahrzeuge-Verordnung (eKFV), § 10: zulässige Verkehrsflächen', url: 'https://www.gesetze-im-internet.de/ekfv/__10.html' },
  ],
};

export default guide;
