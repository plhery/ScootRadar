import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'de',
  slug: 'e-scooter-hannover',
  topic: 'hanover',
  name: 'E-Scooter Hannover: Anbieter, Preise, Parken',
  title: 'E-Scooter Hannover 2026: Anbieter, Preise, Parken, ÜSTRA',
  description: 'E-Scooter Hannover: Voi 0,22 € pro Minute, Dott 0,49 € plus 0,22 €, die fünf Anbieter, Parken in der City, kein Scooter in der ÜSTRA und was der Rat neu regelt.',
  headline: 'E-Scooter Hannover: Anbieter, Preise, Parkzonen und was die neuen Regeln ändern',
  lede: 'Einen E-Scooter in Hannover leihst du ab 18 und ohne Führerschein bei Bolt, Dott (früher Tier), Lime, Voi oder Ryde. Im Standardtarif kostet die Minute bei Voi und bei Dott 0,22 € (Stand Dezember 2026). Dott verlangt dazu 0,49 € fürs Entsperren, zehn Minuten kosten dort 2,69 €; Voi zeigt die Entsperrgebühr in der App, bevor du losfährst. In der Innenstadt parkst du auf markierten Abstellflächen, in Parks wie der Eilenriede und am Maschsee gar nicht. In Stadtbahnen und Bussen der ÜSTRA sind E-Scooter seit dem 1. April 2024 verboten, auch zusammengeklappt.',
  published: '2026-10-13',
  updated: '2026-12-24',
  city: 'de:Hannover',
  sections: [
    {
      heading: 'Welche E-Scooter-Anbieter gibt es in Hannover?',
      blocks: [
        'Laut Stadt vermieten fünf Anbieter in Hannover E-Scooter: **Bolt**, **Dott**, **Lime**, **Voi** und **Ryde**. Dott hiess früher Tier; wer Tier fuhr, nutzt heute die Dott-App. Ryde aus Norwegen ist erst seit Mai 2026 in der Stadt.',
        'Du leihst den Scooter in der App des Anbieters, laut Stadt ab 18, obwohl das Gesetz eigene E-Scooter schon ab 14 erlaubt. Schritt für Schritt: [E-Scooter mieten](guide:how-to-rent).',
        'Wo gerade ein Scooter steht, zeigt die [Karte rund um Hannover](map:de:Hannover) für Bolt, Dott, Lime und Voi. Seit Dezember 2026 zeigt sie Ryde nicht mehr; seine Scooter findest du in der Ryde-App.',
        'Dotts Gebiet reicht über die Stadtgrenze hinaus bis Langenhagen, Laatzen und Garbsen.',
      ],
    },
    {
      heading: 'Was kostet ein E-Scooter in Hannover?',
      blocks: [
        {
          table: {
            caption: 'E-Scooter-Preise in Hannover im Standardtarif (laut Voi, Dott und Bolt, Stand Dezember 2026)',
            head: ['Anbieter', 'Entsperren', 'Pro Minute', '10 Minuten', '20 Minuten'],
            rows: [
              ['Voi', 'in der App', '0,22 €', '2,20 € plus Entsperren', '4,40 € plus Entsperren'],
              ['Dott', '0,49 €', '0,22 €', '2,69 €', '4,89 €'],
              ['Bolt', 'kleine Gebühr, Betrag in der App', 'ab 0,15 € (für Deutschland)', 'in der App', 'in der App'],
            ],
          },
        },
        '**Welcher Anbieter ist am günstigsten?** Voi und Dott verlangen im Standardtarif gleich viel pro Minute, 0,22 €, also entscheidet das Entsperren: Dott nimmt dafür 0,49 €, bei Voi zeigt es dir die App, bevor du losfährst. Den Hannover-Preis von Bolt, Lime und Ryde zeigt die App. Wer oft fährt, spart bei Bolt mit einem Abo für unbegrenzte Freischaltungen ab 0,99 € im Monat oder mit Wochen- und Monatspässen (Preise für Deutschland).',
        'Die Anbieter ändern ihre Preise oft; verbindlich ist der Preis, den die App vor dem Entsperren zeigt.',
      ],
    },
    {
      heading: 'Wo darf man in Hannover mit dem E-Scooter fahren?',
      blocks: [
        'Du fährst auf dem Radweg, dem Radfahrstreifen oder in der Fahrradstrasse und nur dort, wo es nichts davon gibt, auf der Fahrbahn. Gehwege sind tabu.',
        '**Fussgängerzonen:** Auch die Fussgängerzonen der Innenstadt sind tabu, etwa Bahnhofstrasse, Georgstrasse zwischen Steintor und Ständehausstrasse und Lister Meile ab dem Weisskreuzplatz. Dort heisst es absteigen und schieben.',
        '**Parks:** In der Eilenriede, im Maschpark und im Georgengarten fährst du nach den Vorgaben der Stadt nur auf ausgeschilderten Radwegen, nie über Wiesen oder Grünstreifen. Den Grossen Garten und den Berggarten in Herrenhausen besuchst du am besten zu Fuss.',
        '**Tempo und Schienen:** Dott begrenzt seine Scooter in Hannover auf 19 km/h. Die Stadtbahn fährt vielerorts auf der Strasse: Schienen querst du am besten im rechten Winkel, damit das Vorderrad nicht in die Rille rutscht.',
      ],
    },
    {
      heading: 'E-Scooter in Hannover abstellen: Innenstadt, Hauptbahnhof, Parks',
      blocks: [
        'In der Innenstadt hat die Stadt 2024 und 2025 rund 60 feste Abstellflächen markiert, jede für mindestens 20 Scooter. Sonst darfst du auf dem Gehweg parken, wenn niemand behindert wird: Laut der Vereinbarung der Stadt mit den Anbietern müssen mindestens 2 m frei bleiben; die Stadt rät zu 2,5 m. Zum Wartebereich von Haltestellen hältst du 10 m Abstand. Tabu sind Radwege, Kreuzungen, Ampeln und Überwege, abgesenkte Bordsteine, Blindenleitstreifen und Grünanlagen.',
        {
          table: {
            caption: 'Fahrt beenden an bekannten Orten (laut Dotts Zonen, Stand Dezember 2026)',
            head: ['Ort', 'Fahrt beenden'],
            rows: [
              ['Hauptbahnhof und Ernst-August-Platz, Bahnhofstrasse, Kröpcke, Raschplatz', 'Nur an markierten Flächen, etwa am «Mobility HUB» am Ernst-August-Platz oder in der Kurt-Schumacher-Strasse'],
              ['Marktkirche, Neues Rathaus, Steintor, Klagesmarkt', 'Nur an markierten Flächen'],
              ['Opernplatz, Ballhofplatz, mittlere Lister Meile', 'Gar nicht'],
              ['Eilenriede mit Zoo und Lister Turm, Maschsee-Ufer, Maschpark', 'Gar nicht'],
              ['Grosser Garten, Berggarten, Georgengarten, Ihme-Zentrum', 'Gar nicht'],
              ['Heinz-von-Heiden-Arena, Schützenplatz, Messegelände', 'Gar nicht'],
              ['Expo Plaza, Bahnhof Hannover Messe/Laatzen', 'Ja, wenn niemand behindert wird'],
              ['Flughafen Hannover-Langenhagen', 'Gar nicht: ausserhalb von Dotts Gebiet'],
            ],
          },
        },
        'Andere Anbieter ziehen ihre Zonen womöglich anders; massgeblich ist die Karte in deiner App.',
        {
          note: 'Lässt dich die App die Fahrt nicht beenden, stehst du in einer Verbotszone oder neben statt auf einer markierten Fläche. Fahr zur nächsten Fläche, die die App zeigt: Solange die Fahrt läuft, zahlst du weiter.',
        },
        'Wer behindernd parkt, zahlt laut Stadt 20 €, wer andere gefährdet, 30 €. Dazu kommen die Anbieter: Laut ihrer Vereinbarung mit der Stadt müssen sie am Fahrtende ein Foto verlangen und bei Verstössen mindestens 20 € berechnen oder das Konto sperren.',
        'Steht dir ein Scooter im Weg, melde ihn dem Anbieter, am besten mit Foto und genauem Ort. Die Kontakte nennt die Stadt auf ihrer E-Scooter-Seite; für Bolt, Lime und Voi geht es auch über scooter-melder.de.',
      ],
    },
    {
      heading: 'E-Scooter-Regeln in Hannover: Bussgelder, Alkohol, Unfälle',
      blocks: [
        'In Hannover gelten die deutschen Regeln: ab 14 ohne Führerschein, Leih-Scooter ab 18, keine Helmpflicht (die Polizei Hannover rät zum Helm), bauartbedingt höchstens 20 km/h, nur eine Person pro Scooter.',
        {
          table: {
            caption: 'Bussgelder für E-Scooter-Fahrer (BKatV und BGBl. 2026 I Nr. 32, Stand Dezember 2026)',
            head: ['Verstoss', 'Heute', 'Ab 1. März 2027'],
            rows: [
              ['Auf Gehweg oder in Fussgängerzone gefahren', '15 € (20–30 € mit Behinderung, Gefährdung oder Schaden)', '25 € (30–40 €)'],
              ['Nebeneinander gefahren', '15 € (20–30 €)', 'erlaubt, wenn niemand behindert wird'],
              ['Zu zweit auf einem Scooter', 'verboten (§ 8 eKFV): 10 € laut Tatbestandskatalog des KBA', '25 €'],
              ['Rote Ampel', '60 €, 1 Punkt; 100–180 € mit Gefährdung, Schaden oder bei über 1 Sekunde Rot', 'unverändert'],
              ['Handy in der Hand', '100 €, 1 Punkt; 150–200 €, 2 Punkte und 1 Monat Fahrverbot mit Gefährdung oder Schaden', '55 € (wie Radfahrende)'],
              ['Ab 0,5 Promille', '500 €, 2 Punkte, 1 Monat Fahrverbot, auch fürs Auto; mit einer früheren Eintragung 1000 €, mit mehreren 1500 €, jeweils 3 Monate', 'unverändert'],
              ['Falsch abgestellt', 'behindernd 20 €, gefährdend 30 € (Stadt Hannover)', 'unzulässig auf Geh- oder Radweg: 55 €; 70–100 € mit Behinderung, Gefährdung, Schaden oder über eine Stunde'],
            ],
          },
        },
        'Auf dem Scooter gelten die Promillegrenzen fürs Auto: Ab 1,1 Promille ist es eine Straftat, der Führerschein ist dann in der Regel weg; unter 21 oder in der Probezeit gilt 0,0.',
        '2025 verunglückten in Stadt und Region Hannover laut Polizei 355 Menschen auf E-Scootern, ein Fünftel mehr als im Vorjahr. 23 wurden schwer verletzt, und erstmals kamen zwei ums Leben.',
        'Alles Weitere, auch was sich am 1. März 2027 ändert, steht in den [E-Scooter-Regeln für Deutschland](guide:german-rules).',
      ],
    },
    {
      heading: 'Maschseefest, Schützenfest, Messe: E-Scooter bei Grossveranstaltungen',
      blocks: [
        'Schützenplatz, Arena, Maschsee-Ufer und Messegelände liegen das ganze Jahr in Dotts Parkverbotszonen: Dort beendest du keine Dott-Fahrt. Stell den Scooter vorher ab, lauf das letzte Stück und prüf vor dem Fest die Zonen in der App.',
        {
          table: {
            caption: 'Grosse Termine in Hannover (laut Stadt und Veranstaltern) und wo du eine Dott-Fahrt beendest',
            head: ['Veranstaltung', 'Nächster Termin', 'Fahrt beenden'],
            rows: [
              ['Weihnachtsmarkt in der Altstadt', '23. November bis 22. Dezember 2026', 'An der Marktkirche nur an markierten Flächen'],
              ['Frühlingsfest, Schützenplatz', '27. März bis 18. April 2027', 'Ausserhalb des Schützenplatzes'],
              ['Hannover Messe; Agritechnica', '5. bis 8. April 2027; 14. bis 20. November 2027', 'Am Bahnhof Hannover Messe/Laatzen oder an der Expo Plaza'],
              ['Schützenfest, Schützenplatz', '2. bis 11. Juli 2027', 'Ausserhalb des Schützenplatzes'],
              ['Maschseefest', '28. Juli bis 15. August 2027', 'Abseits der Ufer'],
              ['Heimspiele von Hannover 96', 'laut Spielplan', 'Ausserhalb von Arena und Schützenplatz'],
            ],
          },
        },
      ],
    },
    {
      heading: 'E-Scooter und ÜSTRA: Mitnahmeverbot, S-Bahn, Flughafen, sprintRad',
      blocks: [
        'Seit dem 1. April 2024 darfst du E-Tretroller nicht mehr in Stadtbahnen und Bussen der **ÜSTRA** und der **regiobus** mitnehmen, auch nicht zusammengeklappt; Grund ist die Brandgefahr der Akkus. Elektromobile für Menschen mit Behinderung sind etwas anderes und dürfen unter Bedingungen mit.',
        'In S-Bahn und Regionalzügen gilt ein eigener, zusammengeklappter E-Tretroller laut GVH-Tarif als Handgepäck, sonst gelten die Regeln für Fahrräder. Mit einem Leih-Scooter beendest du die Fahrt vor dem Bahnhof und mietest am Ziel einen neuen.',
        '**Zum Flughafen:** Er liegt ausserhalb von Dotts Gebiet; für die anderen Anbieter schau in deren App. Nimm die S5 ab Hauptbahnhof: Laut Flughafen braucht sie etwa 18 Minuten bis zur Station unter Terminal C.',
        '**sprintRad**, das Leihrad der ÜSTRA, läuft über die App von Donkey Republic: laut ÜSTRA 1100 Fahrräder in Hannover und Ronnenberg.',
        {
          list: [
            '**Mit ÜSTRA-Abo, Deutschlandticket, Jobticket oder Deutschland-Semesterticket:** die ersten 30 Minuten jeder Fahrt gratis, so oft du willst.',
            '**Ohne Abo:** Den Preis zeigt die App von Donkey Republic.',
          ],
        },
      ],
    },
    {
      heading: 'Neue E-Scooter-Regeln: Ab wann nur noch drei Anbieter in Hannover?',
      blocks: [
        'Heute regelt eine freiwillige Vereinbarung von 2023 zwischen Stadt und Anbietern das Leihgeschäft, ohne Obergrenze und ohne Gebühr. Am 24. September 2026 hat der Rat einstimmig die Vorgaben für eine Ausschreibung beschlossen:',
        {
          list: [
            '**drei Anbieter**, die die Stadt in der Ausschreibung auch nach Qualität auswählt (Produkt, Service, Sicherheit), mit Verträgen über drei Jahre;',
            '**höchstens 2500 Scooter je Anbieter, 7500 insgesamt**. Die Verwaltung hatte 6000 vorgeschlagen;',
            'erstmals eine **Gebühr** pro Scooter und Monat, einheitlich für die ganze Stadt und zwischen den Sätzen, die die Verwaltung für das übrige Stadtgebiet (5,22 €) und die Innenstadt (9,63 €) vorgeschlagen hatte; die genaue Höhe berechnet sie neu;',
            'in der **Innenstadt** Fahrtende nur noch auf markierten Flächen; im übrigen Stadtgebiet kommen nach und nach Flächen dazu, im Umkreis von meist 150 m parkst du dann nur dort.',
          ],
        },
        'Vom **1. Dezember 2026 bis zum 11. Januar 2027** läuft laut Stadt das Auswahlverfahren; damit wird das Angebot auf höchstens drei Unternehmen und 7500 Scooter begrenzt. Derzeit sind laut Stadt alle fünf Anbieter aktiv.',
      ],
    },
    {
      heading: 'Schon gewusst? E-Scooter-Fakten aus Hannover',
      blocks: [
        {
          list: [
            '**Laden mit Sonnenstrom.** Laut Ratsbeschluss vom 24. September 2026 entwickelt die Verwaltung bis zum Sommer 2027 ein Konzept, um solarbetriebene Mobility Hubs mit Lademöglichkeiten für E-Scooter zu erproben.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Welche E-Scooter-App kann ich in Hannover nutzen?',
      answer: 'Die von Bolt, Dott, Lime, Voi oder Ryde: Diese fünf Anbieter vermieten laut Stadt in Hannover E-Scooter. Du musst mindestens 18 sein, einen Führerschein brauchst du nicht. Wo gerade ein freier Scooter steht, zeigt die [Live-Karte von Hannover](map:de:Hannover).',
    },
    {
      question: 'Was kostet ein E-Scooter in Hannover?',
      answer: 'Im Standardtarif (Stand Dezember 2026) bei Dott 0,49 € plus 0,22 € pro Minute, zehn Minuten also 2,69 € und zwanzig 4,89 €, bei Voi ebenfalls 0,22 € pro Minute; die App zeigt die Entsperrgebühr, bevor du losfährst. Bolt nennt für Deutschland ab 0,15 € pro Minute plus eine kleine Entsperrgebühr. Den Hannover-Preis von Bolt, Lime und Ryde zeigt die App.',
    },
    {
      question: 'Darf ich meinen E-Scooter in der ÜSTRA mitnehmen?',
      answer: 'Nein. Seit dem 1. April 2024 sind E-Tretroller in Stadtbahnen und Bussen der ÜSTRA und der regiobus verboten, auch zusammengeklappt. In der S-Bahn darf ein eigener, zusammengeklappter Scooter als Handgepäck mit.',
    },
    {
      question: 'Gibt es in Hannover ein E-Scooter-Verbot?',
      answer: 'Nein, aber neue Regeln: Der Rat hat am 24. September 2026 beschlossen, künftig nur noch drei Anbieter mit zusammen höchstens 7500 Scootern zuzulassen. Welche drei es werden, entscheidet das Auswahlverfahren, das vom 1. Dezember 2026 bis 11. Januar 2027 läuft; derzeit sind laut Stadt alle fünf aktiv. Verboten sind das Fahren auf Gehwegen und in Fussgängerzonen sowie die Mitnahme in Stadtbahnen und Bussen der ÜSTRA.',
    },
    {
      question: 'Kann ich mit dem E-Scooter zum Flughafen Hannover fahren?',
      answer: 'Mit einem Dott nicht: Der Flughafen liegt ausserhalb seines Gebiets, dort kannst du keine Fahrt beenden. Nimm die S5 ab Hauptbahnhof, laut Flughafen etwa 18 Minuten bis unter Terminal C, und steig erst in der Stadt auf einen Scooter um.',
    },
  ],
  sources: [
    { title: 'Kraftfahrt-Bundesamt: Bundeseinheitlicher Tatbestandskatalog (Datenbank, Stand 8. Oktober 2026)', url: 'https://www.kba.de/DE/Themen/ZentraleRegister/FAER/BT_KAT_OWI/btkat_node.html' },
    { title: 'Stadt Hannover: E-Scooter in Hannover (Stand 3. Dezember 2026)', url: 'https://www.hannover.de/Service/Presse-Medien/Hannover.de/Aktuelles/Service-2019/E-Scooter-in-Hannover' },
    { title: 'Rat der Stadt Hannover, Drucksache 1366/2026: E-Scooter-Betrieb im Stadtgebiet', url: 'https://e-government.hannover-stadt.de/lhhsimwebre.nsf/DS/1366-2026' },
    { title: 'Rat der Stadt Hannover, Drucksache 1893/2026: Änderungsantrag zu Flottengrösse und Gebühr', url: 'https://e-government.hannover-stadt.de/lhhsimwebre.nsf/DS/1893-2026' },
    { title: 'Stadt Hannover: Vereinbarung zum Verleihbetrieb für E-Scooter (6. Januar 2023, PDF)', url: 'https://www.hannover.de/content/download/915068/file/Vereinbarung%20zum%20Verleihbetrieb%20f%C3%BCr%20E-Scooter%2006.01.2023.pdf' },
    { title: 'GVH: Beförderungsbedingungen und Tarifbestimmungen (Stand 1. Mai 2026, PDF)', url: 'https://www.uestra.de/fileadmin/user_upload/PDF/Tarif_und_Bef%C3%B6rderungsbedingungen/GVH_ABB_und_Tarifbestimmungen.pdf' },
    { title: 'ÜSTRA: sprintRad', url: 'https://www.uestra.de/service-und-mobilitaet/mobilitaetsangebote/sprintrad/' },
    { title: 'Flughafen Hannover: Anreise mit der S-Bahn', url: 'https://www.hannover-airport.de/verkehrsanbindung/anreise/' },
    { title: 'Polizeidirektion Hannover: Verkehrssicherheitsbericht 2025', url: 'https://www.pd-h.polizei-nds.de/verkehr/verkehrssicherheitsbericht-2025-der-polizeidirektion-hannover-116779.html' },
    { title: 'Dott: offener Datenfeed für Hannover mit Tarif und Zonen (GBFS)', url: 'https://gbfs.api.ridedott.com/public/v2/hannover/gbfs.json' },
    { title: 'Voi: Tarif für Hannover in den offenen Daten (NeTEx)', url: 'https://api.voiapp.io/gbfs/open/v1/292/netex.xml' },
    { title: 'Bolt: E-Scooter in Deutschland', url: 'https://bolt.eu/de-de/scooters/' },
    { title: 'Rat der Stadt Hannover, Drucksache 1366/2026, Anlage 4: Entwurf des Sondernutzungsvertrags (Stand 21. Mai 2026, PDF)', url: 'https://e-government.hannover-stadt.de/lhhsimwebdd.nsf/826681B525EEBCA0C1258E1B0017852F/$FILE/1366-2026_Anlage4.pdf' },
    { title: 'Bundesgesetzblatt 2026 I Nr. 32: Änderung der eKFV, StVO und BKatV (in Kraft 1. März 2027)', url: 'https://www.recht.bund.de/bgbl/1/2026/32/VO.html' },
    { title: 'Bussgeldkatalog-Verordnung (BKatV), Anlage (gesetze-im-internet.de)', url: 'https://www.gesetze-im-internet.de/bkatv_2013/anlage.html' },
    { title: 'Fahrerlaubnis-Verordnung (FeV), Anlage 13: Punkte (gesetze-im-internet.de)', url: 'https://www.gesetze-im-internet.de/fev_2010/anlage_13.html' },
  ],
};

export default guide;
