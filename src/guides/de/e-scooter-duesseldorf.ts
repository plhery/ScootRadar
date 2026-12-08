import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'de',
  slug: 'e-scooter-duesseldorf',
  topic: 'dusseldorf',
  name: 'E-Scooter Düsseldorf: Anbieter, Preise, Parken',
  title: 'E-Scooter-Sharing Düsseldorf 2026: Anbieter, Preise, Parken',
  description: 'E-Scooter in Düsseldorf: Seit 1. Dezember 2026 nur noch Bolt, Lime und Voi. Preise, 378 Sharingstationen, Weihnachtsmarkt-Sperrungen und Rheinbahn-Verbot.',
  headline: 'E-Scooter Düsseldorf: Anbieter seit Dezember 2026, Preise, Sharingstationen und Event-Regeln',
  lede: 'Seit dem 1. Dezember 2026 vermieten in Düsseldorf nur noch drei konzessionierte Anbieter E-Scooter ohne Führerschein: Lime, Bolt und Voi; Dott ist nicht dabei. Zehn Minuten kosten bei Voi 3,00 € (Stand Dezember 2026), bei Bolt und Lime zeigt die App den Preis. In Altstadt, Carlstadt, Stadtmitte und auf der Kö beendest du die Fahrt nur an einer markierten Sharingstation, sonst zahlst du weiter. In Bussen und Bahnen der Rheinbahn sind E-Scooter seit dem 1. März 2024 verboten.',
  published: '2026-10-13',
  updated: '2026-12-08',
  city: 'de:Düsseldorf',
  sections: [
    {
      heading: 'Welche E-Scooter-Anbieter gibt es in Düsseldorf?',
      blocks: [
        'Seit dem **1. Dezember 2026** betreiben nach der neuen Konzessionsvergabe der Stadt drei Anbieter das E-Scooter- und Pedelec-Sharing in Düsseldorf: **Lime**, **Bolt** und **Voi** (Mitteilung der Landeshauptstadt vom 26. November 2026). Dott ist nicht dabei.',
        'Gemietet wird in der App des Anbieters; künftig werden alle drei Konzessionsnehmer zudem in Rheinbahns **redy**-App integriert. Bei Bolt musst du laut Nutzungsbedingungen 18 sein, obwohl das Gesetz E-Scooter schon ab 14 erlaubt; welches Mindestalter Lime und Voi verlangen, prüfst du in der App. Schritt für Schritt: [So mietest du einen E-Scooter](guide:how-to-rent).',
        'Die [Karte rund um Düsseldorf](map:de:Düsseldorf) zeigt die Scooter aller drei Anbieter.',
        'Mit «E-Roller» sind oft auch Elektro-Mopeds zum Sitzen gemeint: Die brauchen Führerschein und Helm, um sie geht es hier nicht.',
      ],
    },
    {
      heading: 'Was kostet ein E-Scooter in Düsseldorf?',
      blocks: [
        'Voi nennt seinen Düsseldorfer Tarif in den offenen Daten; Bolt und Lime zeigen den verbindlichen Ortspreis in der App:',
        {
          table: {
            caption: 'E-Scooter-Preise in Düsseldorf (Stand Dezember 2026)',
            head: ['Anbieter', 'Entsperren', 'Pro Minute', '10 Minuten', '20 Minuten'],
            rows: [
              ['Voi', '0,00 €', '0,30 €', '3,00 €', '6,00 €'],
              ['Bolt, Lime', 'in der App', 'in der App', 'in der App', 'in der App'],
            ],
          },
        },
        'Eine Viertelstunde kostet bei Voi 4,50 €. Bolt nennt für Deutschland Minutenpreise ab 0,15 € plus eine kleine Freischaltgebühr; der Minutentarif hängt vom Ort ab. Dazu verkauft Bolt Wochen- und Monatspässe und ein Abo mit unbegrenzten Freischaltungen ab 0,99 € im Monat. Verbindlich ist der Preis, den die App vor dem Entsperren zeigt.',
        'Günstiger für kurze Wege ist das Leihrad Düsselbike mit 1 € pro 15 Minuten (siehe unten). Freie Scooter rund um dich zeigt die [Live-Karte von Düsseldorf](map:de:Düsseldorf).',
      ],
    },
    {
      heading: 'Wo darf man in Düsseldorf mit dem E-Scooter fahren?',
      blocks: [
        'Du fährst auf dem Radweg, auch dem gemeinsamen Geh- und Radweg, dem Radfahrstreifen oder in der Fahrradstrasse und nur dort, wo es nichts davon gibt, auf der Fahrbahn. Gehwege und Fussgängerzonen sind tabu.',
        '**Altstadt:** Grosse Teile sind Fussgängerzone. Wo das Schild steht, steigst du ab und schiebst, auch wenn die App dich weiterfahren lässt.',
        '**Rheinuferpromenade:** Fahr nur, wo ein Radweg ausgeschildert ist, sonst schieb.',
        '**Rheinbrücken:** Über die Oberkasseler Brücke, die Rheinkniebrücke und die Theodor-Heuss-Brücke fährst du auf dem Radweg.',
        '**Parks:** Die Düsseldorfer Strassenordnung verbietet, mit Kraftfahrzeugen – dazu zählen E-Scooter (§ 1 eKFV) – in öffentlichen Grünanlagen, auf Friedhöfen und Spielplätzen, in Wäldern und Uferzonen zu fahren oder zu parken (§ 5 Abs. 1).',
        '**Stadtgrenze:** Voi rechnet Neuss zum selben Tarifgebiet wie Düsseldorf. Was in Neuss gilt, steht in [E-Scooter in Neuss](guide:neuss).',
      ],
    },
    {
      heading: 'E-Scooter in Düsseldorf parken: Sharingstationen in der Innenstadt',
      blocks: [
        'In **Altstadt, Carlstadt und Stadtmitte** beendest du die Fahrt nur an einer Sharingstation, erkennbar an der weissen Bodenmarkierung «SharingStation» und dem zugehörigen Schild. Auf der **Königsallee** gilt das seit dem 5. Oktober 2022 mit sechs eigenen Parkflächen: Ausserhalb der Stationen wird das Abstellen laut CMD digital durch die Anbieter unterbunden, und der Verleihvorgang läuft weiter.',
        'CMD zählt **378 Sharingstationen** (Stand Dezember 2026, das grösste Netz Nordrhein-Westfalens); bis 2030 sollen es rund 600 werden. Rund um die Stationen liegen Parkverbotszonen, stadtweit etwa 12 km², laut Stadt so viel wie 1680 Fussballfelder.',
        'Alle drei Konzessionsnehmer – Lime, Bolt und Voi – nutzen dieselben Sharingstationen und zeigen sie in ihren Apps an. Massgeblich ist die Karte in deiner App.',
        {
          note: 'Lässt dich die App die Fahrt nicht beenden, stehst du in einer Parkverbotszone oder neben statt auf der Station. Am Rand einer Station kann auch das GPS danebenliegen: Schieb den Scooter ein Stück weiter auf die Fläche. Solange die Fahrt läuft, zahlst du weiter.',
        },
        'Ausserhalb der Verbotszonen stellst du frei ab, aufrecht und ohne Geh- oder Radweg, Zebrastreifen, Haltestellen oder Eingänge zu versperren. Steht dir ein Scooter im Weg, melde ihn über scooter-melder.de oder bei der Hotline, deren Nummer auf dem Scooter steht.',
        'Falsch abstellen kostet: Bolt verlangt laut seinen Nutzungsbedingungen (Fassung ab 1. Dezember 2026) 15 €, wenn der Scooter falsch steht und kein deutliches Foto vom Ende der Fahrt da ist, und bis zu 100 € Abholgebühr ausserhalb des erlaubten Parkbereichs.',
      ],
    },
    {
      heading: 'E-Scooter-Regeln in Düsseldorf: Bussgelder und Alkohol',
      blocks: [
        'In Düsseldorf gelten die deutschen Regeln: ab 14 ohne Führerschein, Leih-Scooter bei Bolt ab 18, keine Helmpflicht, bauartbedingt höchstens 20 km/h, nur eine Person pro Scooter. Mit der Verordnung vom 30. Januar 2026 (BGBl. 2026 I Nr. 32) ändern sich zum **1. März 2027** mehrere Regelsätze im Bussgeldkatalog (BKatV):',
        {
          table: {
            caption: 'Bussgelder für E-Scooter-Fahrer (BKatV und BGBl. 2026 I Nr. 32, Stand Dezember 2026)',
            head: ['Verstoss', 'Heute', 'Ab 1. März 2027'],
            rows: [
              ['Auf Gehweg oder in Fussgängerzone gefahren', '15 €; 20–30 € mit Behinderung, Gefährdung oder Schaden', '25 €; 30–40 €'],
              ['Zu zweit auf einem Scooter', 'verboten (§ 8 eKFV)', '25 €'],
              ['Rote Ampel', '60 € und 1 Punkt; 100–180 € mit Gefährdung, Schaden oder bei über 1 Sekunde Rot', 'unverändert'],
              ['Handy in der Hand', '100 € und 1 Punkt; 150–200 €, 2 Punkte und 1 Monat Fahrverbot mit Gefährdung oder Schaden', '55 € (wie Radfahrende)'],
              ['Ab 0,5 Promille', '500 €, 2 Punkte und 1 Monat Fahrverbot; mit einer Voreintragung 1000 € und 3 Monate, mit mehreren 1500 €', 'unverändert'],
              ['Falsch abgestellt', 'behindernd 20 €, gefährdend 30 € (§ 1 StVO)', 'auf Geh- oder Radweg 55 €; 70–100 € mit Behinderung, Gefährdung, Schaden oder über eine Stunde'],
            ],
          },
        },
        'Auf dem Scooter gelten die Promillegrenzen fürs Auto: Ab 1,1 Promille ist es eine Straftat, der Führerschein ist dann in der Regel weg; unter 21 oder in der Probezeit gilt 0,0 (sonst 250 € und 1 Punkt).',
        'Alles Weitere, auch was sich am 1. März 2027 ändert, steht in den [E-Scooter-Regeln für Deutschland](guide:german-rules).',
      ],
    },
    {
      heading: 'E-Scooter an Weihnachtsmarkt, Karneval und Rheinkirmes',
      blocks: [
        'Bei grossen Festen sperrt CMD einzelne Sharingstationen und kündigt Ausweichflächen vorher auf cmd.nrw an.',
        '**Weihnachtsmarkt (20. November bis 30. Dezember 2026):** Laut CMD sind **KÖ I** (21. Oktober 2026 bis 17. Januar 2027), **Schadowstrasse I & II** (5. November 2026 bis 4. Januar 2027) sowie **KÖ II & KÖ III** (18. November 2026 bis 4. Januar 2027) gesperrt. Als Ausweichstandorte sind **Corneliusplatz** (21. Oktober 2026 bis 17. Januar 2027) und **Schadowstrasse** (5. November 2026 bis 4. Januar 2027) freigeschaltet.',
        '**Karneval:** 2026 waren vom 9. bis 18. Februar aus Sicherheitsgründen einzelne Stationen gesperrt. CMD empfahl:',
        {
          list: [
            'zu Altweiber (12. Februar, 11:11 Uhr am Rathaus) die Stationen Reuterkaserne I und II oder die Ausweichflächen am Martin-Luther-Platz und am Gustaf-Gründgens-Platz;',
            'zum Kinder- und Jugendumzug (14. Februar) und zum Kö-Treiben (15. Februar) Martin-Luther-Platz, Berliner Allee (Zurheide II) und Graf-Adolf-Platz.',
          ],
        },
        'Für Karneval 2027 (Altweiber ist am 4. Februar) prüfst du die gesperrten Stationen vorher in der App oder bei CMD.',
        '**Rheinkirmes:** Zur Kirmes 2026 (17. bis 26. Juli) richtete CMD vom 14. bis 27. Juli zwölf temporäre Stationen ein, etwa Kirmes I und II, an der Rheinallee und am Barbarossaplatz. Die nächste Rheinkirmes läuft laut Veranstalter vom 16. bis 25. Juli 2027.',
      ],
    },
    {
      heading: 'E-Scooter in Bus und Bahn: Rheinbahn, Flughafen, Düsselbike',
      blocks: [
        'Seit dem 1. März 2024 darfst du E-Scooter nicht mehr in Bussen, Strassenbahnen und U-Bahnen der **Rheinbahn** mitnehmen: Sie schliesst sie «aus Brandschutzgründen» aus. Ausgenommen sind Pedelecs, Elektro-Rollstühle und vierrädrige Elektromobile für Menschen mit eingeschränkter Mobilität.',
        'Deinen eigenen Scooter nimmst du laut VRR-Handbuch (Stand 1. Juli 2026) in S-Bahn und Regionalzug vollständig zusammengeklappt als Handgepäck mit, sonst wie ein Fahrrad in den gekennzeichneten Abstellbereichen. Jedes Verkehrsunternehmen darf E-Tretroller aber per Hausrecht ausschliessen, auch zusammengeklappte. In ICE und IC fährt ein zusammengeklappter Scooter laut Deutscher Bahn kostenlos als Handgepäck mit; den Akku darfst du unterwegs weder herausnehmen noch laden.',
        '**Flughafen:** Am **DUSsharing hub**, laut Flughafen zwei Gehminuten vom Terminal neben dem Mietwagenzentrum am P7 (Zufahrt über die Towerstrasse), stehen E-Scooter und E-Bikes von Lime, Bolt und Voi; weitere Abhol- und Abstellzonen gibt es in der Airport City und an P13 und P24.',
        '**Düsselbike**, das Leihrad der Stadt, fährt seit dem 1. Juli 2026, seit September im ganzen Stadtgebiet mit 2500 Rädern; insgesamt sollen es rund 400 Stationen werden. Du buchst in der App von Donkey Republic oder in redy, der App der Rheinbahn (zzgl. einmalig 1 € Verifizierung bei der ersten Fahrt), und gibst das Rad nur an Sharingstationen oder Düsselbike-Stationen zurück.',
        {
          table: {
            caption: 'Düsselbike: Tarife (Stand Dezember 2026)',
            head: ['Tarif', 'Preis'],
            rows: [
              ['Einzelfahrt', '1 € pro 15 Minuten (max. 15 €/Tag)'],
              ['1-Stunden-Pass, 4-Stunden-Pass (72 h), Tagespass', '2,50 €, 5 €, 10 €'],
              ['Monatsabo, Jahresabo (30 Min./Fahrt inkl.)', '10 €, 60 €'],
              ['Studierende von Hochschule Düsseldorf, Kunstakademie, Robert Schumann Hochschule und Heinrich-Heine-Universität (dort ab 1. Dezember 2026 geplant)', '60 Minuten gratis pro Buchung, danach 0,50 € pro angefangene 30 Minuten, höchstens 4,50 € am Tag'],
            ],
          },
        },
      ],
    },
    {
      heading: 'Obergrenze, Gebühren, Konzession: Wie Düsseldorf E-Scooter regelt',
      blocks: [
        'Seit 2022 brauchen die Anbieter eine Sondernutzungserlaubnis; die Stadt begrenzte die Flotte damals auf 8400 Scooter (davon 1800 in Zone A, 4900 in Zone B und 1700 in Zone C). Pro Scooter und Jahr zahlen die Anbieter laut Gebührentarif in der seit 1. Januar 2026 geltenden Fassung 50 € in den Zonen A und B und 30 € in Zone C.',
        'Seit dem **1. Dezember 2026** gelten nun verbindliche **Konzessionen für zunächst drei Jahre**, vergeben an **Lime, Bolt und Voi** (Mitteilung der Stadt vom 26. November 2026). Rechtliche Grundlage bleibt laut Ausschreibung die Sondernutzungserlaubnis; ohne Kündigung verlängert sich der Vertrag um zwei Jahre. Die Konzessionen verpflichten die drei Anbieter zu stadtweiter Verfügbarkeit mit Mindest- und Höchstquoten je Flotte und einer begrenzten Gesamtzahl an E-Scootern und Pedelecs, einem Anteil von **mindestens 15 Prozent Pedelecs** pro Flotte, gemeinsamen Kontrollen an den Sharingstationen, KI zur Kontrolle des Abstellens oder im Flottenmanagement, emissionsfreien Servicefahrzeugen für Akkutausch und Umverteilung sowie der Integration in die **redy**-App.',
      ],
    },
    {
      heading: 'Schon gewusst? E-Scooter-Fakten aus Düsseldorf',
      blocks: [
        {
          list: [
            '**Von einer auf 300 Stationen in viereinhalb Jahren – und 5,2 Millionen Fahrten 2025.** Die erste Sharingstation eröffnete im Februar 2022 am Horionplatz, die 100. im August 2023 am Gustaf-Gründgens-Platz, die 200. im November 2024 an der Eckenerstrasse in Unterrath und die 300. im Juli 2026 an der Blücherstrasse in Pempelfort. 2025 zählte die Stadt über 5,2 Millionen Sharing-Fahrten, mit Spitzen von 7 bis 9 und 15 bis 19 Uhr.',
            '**Spitzentag zur Kirmes.** In den zehn Tagen der Rheinkirmes 2025 zählte CMD 209 466 Sharing-Fahrten, fast 30 Prozent mehr als 2024; am Freitag, dem 18. Juli 2025, allein 28 204, so viele wie bis dahin an keinem anderen Tag des Jahres.',
            '**Wenn die Bahnen streiken, rollen die Scooter.** Am Streiktag im Nahverkehr, dem 21. Februar 2025, wurden geteilte E-Scooter und Räder laut CMD etwa 2,3-mal so oft genutzt wie am Freitag davor und legten 50 227 statt 13 469 Kilometer zurück.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Welche E-Scooter-App kann ich in Düsseldorf nutzen?',
      answer: 'Seit dem 1. Dezember 2026 halten Lime, Bolt und Voi die Konzessionen der Stadt Düsseldorf; Dott ist nicht dabei. Einen Führerschein brauchst du nicht; bei Bolt musst du 18 sein. Freie Scooter zeigt die [Live-Karte von Düsseldorf](map:de:Düsseldorf).',
    },
    {
      question: 'Wie viel kosten zehn Minuten E-Scooter in Düsseldorf?',
      answer: 'Bei Voi 3,00 € (0,30 € pro Minute, Entsperren gratis, Stand Dezember 2026). Bolt nennt für Deutschland Minutenpreise ab 0,15 € plus kleine Freischaltgebühr; den genauen Düsseldorfer Preis von Bolt und Lime zeigt die App vor dem Entsperren.',
    },
    {
      question: 'Warum kann ich meine Fahrt in der Altstadt nicht beenden?',
      answer: 'Weil du in Altstadt, Carlstadt, Stadtmitte und auf der Kö nur an einer markierten Sharingstation abstellen darfst; daneben sperrt die App das Beenden. Fahr zur nächsten Station, die die App zeigt: Bis dahin zahlst du weiter.',
    },
    {
      question: 'Gibt es E-Scooter am Düsseldorfer Flughafen?',
      answer: 'Ja, am DUSsharing hub zwei Gehminuten vom Terminal neben dem Mietwagenzentrum am P7 (Zufahrt über die Towerstrasse) mit E-Scootern und E-Bikes von Lime, Bolt und Voi sowie weiteren Zonen in der Airport City und an P13 und P24.',
    },
    {
      question: 'Darf ich einen E-Scooter in der Rheinbahn mitnehmen?',
      answer: 'Nein. Seit dem 1. März 2024 schliesst die Rheinbahn E-Scooter aus Brandschutzgründen von der Mitnahme in ihren Bussen, Strassenbahnen und U-Bahnen aus. In ICE und IC der Deutschen Bahn fährt ein zusammengeklappter Scooter dagegen kostenlos als Handgepäck mit.',
    },
  ],
  sources: [
    { title: 'Landeshauptstadt Düsseldorf: E-Scooter- und Pedelec-Sharing neu geregelt – Lime, Bolt und Voi ab 1. Dezember 2026 (26. November 2026)', url: 'https://www.duesseldorf.de/aktuelles/news/detailansicht/newsdetail/e-scooter-und-pedelec-sharing-neu-geregelt-1' },
    { title: 'CMD: Sharingstationen in Düsseldorf', url: 'https://www.cmd.nrw/mobilitaetsangebote/sharingstation' },
    { title: 'CMD: Ausweichstandorte und Sperrungen von Sharingstationen (Weihnachtsmarkt 2026)', url: 'https://www.cmd.nrw/ausweichstandorte-und-sperrungen-von-sharingstationen' },
    { title: 'Stadt Düsseldorf: 300. Sharingstation eröffnet (13. Juli 2026)', url: 'https://www.duesseldorf.de/aktuelles/news/detailansicht/newsdetail/300-sharingstation-eroeffnet-1' },
    { title: 'Stadt Düsseldorf: E-Scooter-Parken auf der Kö (5. Oktober 2022)', url: 'https://www.duesseldorf.de/aktuelles/news/detailansicht/newsdetail/neue-regeln-schraenken-e-scooter-parken-auf-der-koe-ein-1' },
    { title: 'Stadt Düsseldorf: Gebührentarif zur Sondernutzungssatzung (in Kraft 1. Januar 2026)', url: 'https://www.duesseldorf.de/stadtrecht/6/66/66-101-1' },
    { title: 'Stadt Düsseldorf: Sondernutzungserlaubnis für E-Scooter (Kontingente A–C)', url: 'https://www.duesseldorf.de/verkehrsmanagement/mobil-in-duesseldorf/clever-unterwegs/e-scooter/sondernutzungserlaubnis-fuer-e-scooter' },
    { title: 'Stadt Düsseldorf: Düsseldorfer Strassenordnung (§ 5 Grünanlagen)', url: 'https://www.duesseldorf.de/stadtrecht/3/32/32-101' },
    { title: 'Voi: Tarif- und Zonendatei für Düsseldorf und Neuss (NeTEx, Stand 5. Dezember 2026)', url: 'https://api.voiapp.io/gbfs/open/v1/174/netex.xml' },
    { title: 'Bolt: E-Scooter mieten in Deutschland', url: 'https://bolt.eu/de-de/scooters/' },
    { title: 'Bolt: Allgemeine Nutzungsbedingungen für E-Fahrzeuge (gültig ab 1. Dezember 2026)', url: 'https://bolt.eu/de-de/legal/micromobility/tnc-e-vehicles/' },
    { title: 'CMD: Sharingstationen an Karneval 2026', url: 'https://www.cmd.nrw/blog/duesseldorf-helau-so-kommt-ihr-zu-euren-karnevalsveranstaltungen' },
    { title: 'CMD: Temporäre Sharingstationen zur Rheinkirmes 2025 (1. August 2025)', url: 'https://www.cmd.nrw/blog/temporaere-sharingstationen-zur-rheinkirmes-so-gut-wurden-sie-genutzt' },
    { title: 'CMD: ÖPNV-Streik vom 21. Februar 2025 (24. Februar 2025)', url: 'https://www.cmd.nrw/blog/oepnv-streik-so-stark-stieg-die-nutzung-von-e-scootern-und-bikes' },
    { title: 'Rheinkirmes Düsseldorf: Termin 2027', url: 'https://www.rheinkirmes-duesseldorf.de/' },
    { title: 'Rheinbahn: Fragen und Antworten rund um die Fahrt', url: 'https://www.rheinbahn.de/service/faq/rund-um-die-fahrt' },
    { title: 'Rheinbahn: Sicherheit in Bus und Bahn', url: 'https://www.rheinbahn.de/fahren/gut-zu-wissen/sicherheit' },
    { title: 'VRR: Handbuch Tarif und Vertrieb (Stand 1. Juli 2026, PDF)', url: 'https://www.vrr.de/fileadmin/user_upload/pdf/service/downloads/Tarifhandbuch/VRR_Handbuch_2026.pdf' },
    { title: 'Deutsche Bahn: Mitnahme von E-Tretrollern und E-Scootern', url: 'https://www.bahn.de/faq/15was-muss-ich-bei-der-mitnahme-meines-e-tretrollers-oder-e-scooter-beachten' },
    { title: 'Flughafen Düsseldorf: DUSsharing hub', url: 'https://www.dus.com/de-de/anreisen/dussharing-hub' },
    { title: 'CMD: Düsselbike, Tarife und Studierendenkonditionen', url: 'https://www.cmd.nrw/duesselbike' },
    { title: 'Bundesgesetzblatt 2026 I Nr. 32: Änderung der eKFV, StVO und BKatV (in Kraft 1. März 2027)', url: 'https://www.recht.bund.de/bgbl/1/2026/32/VO.html' },
    { title: 'Bussgeldkatalog-Verordnung (BKatV), Anlage (gesetze-im-internet.de)', url: 'https://www.gesetze-im-internet.de/bkatv_2013/anlage.html' },
    { title: 'Fahrerlaubnis-Verordnung (FeV), Anlage 13: Punkte', url: 'https://www.gesetze-im-internet.de/fev_2010/anlage_13.html' },
    { title: 'Elektrokleinstfahrzeuge-Verordnung (eKFV)', url: 'https://www.gesetze-im-internet.de/ekfv/BJNR075610019.html' },
    { title: 'Landeshauptstadt Düsseldorf: Konzession E-Scooter- und Pedelec-Sharing, EU-Bekanntmachung 461064-2026 (6. Juli 2026, PDF)', url: 'https://ted.europa.eu/de/notice/461064-2026/pdf' },
    { title: 'CMD: Temporäre Sharingstationen zur Rheinkirmes 2026 (archiviert am 22. Juli 2026)', url: 'https://web.archive.org/web/20260722020452/https://www.cmd.nrw/ausweichstandorte-und-sperrungen-von-sharingstationen' },
    { title: 'Karneval in Düsseldorf: Termine 2027', url: 'https://www.karneval-in-duesseldorf.de/' },
  ],
};

export default guide;
