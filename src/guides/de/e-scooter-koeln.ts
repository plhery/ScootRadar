import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'de',
  slug: 'e-scooter-koeln',
  topic: 'cologne',
  name: 'E-Scooter Köln: Anbieter, Preise, Parken',
  title: 'E-Scooter Köln 2026: Anbieter, Preise, Parken, Karneval',
  description: 'E-Scooter Köln: sechs Anbieter, Voi und Dott 0,30 €/Min. ohne Entsperrgebühr, Parken in der Altstadt, Karneval, KVB-Verbot und ab April 2027 drei Anbieter.',
  headline: 'E-Scooter Köln: Anbieter, Preise, Parkzonen und was an Karneval gilt',
  lede: 'Einen E-Scooter in Köln leihst du ohne Führerschein bei Bolt, Dott, Lime, RideMovi, Ryde oder Voi; das Mindestalter legt jeder Anbieter selbst fest. Zehn Minuten kosten (Stand Dezember 2026) bei Voi und bei Dott 3 €; bei Bolt, Lime, RideMovi und Ryde zeigt die App den Preis. In der Altstadt beendest du die Fahrt nur an Stationen, am Rheinufer, auf Brücken und in Parks gar nicht, und an Karneval und den Weihnachtsmärkten sperrt die Stadt Ausleihe und Rückgabe in den Feierzonen. In Bahnen und Bussen der KVB sind E-Scooter verboten. Ab 1. April 2027 lässt die Stadt nur noch drei Anbieter mit zusammen 9999 Scootern zu.',
  published: '2026-10-13',
  updated: '2026-12-14',
  city: 'de:Köln',
  sections: [
    {
      heading: 'Welche E-Scooter-Anbieter gibt es in Köln?',
      blocks: [
        'Laut Stadt vermieten sechs Anbieter in Köln E-Scooter: **Bolt**, **Dott**, **Lime**, **RideMovi**, **Ryde** und **Voi**, im Herbst 2026 zusammen fast 20 000 Scooter. Dott hiess früher Tier: Wer Tier fuhr, nutzt heute die Dott-App, und Vertragspartner ist laut Dotts deutschen AGB weiter die TIER Mobility SE.',
        'Du leihst den Scooter in der App des Anbieters. Das Gesetz erlaubt E-Scooter ab 14, das Mindestalter für Leih-Scooter überlässt die Stadt den Anbietern: Bolt, Dott und Ryde vermieten laut ihren Bedingungen nur ab 18, RideMovi auch an 16- und 17-Jährige, wenn ein Elternteil das Konto für sie registriert. Schritt für Schritt: [E-Scooter mieten](guide:how-to-rent).',
        'Wo gerade ein Scooter frei ist, siehst du auf der [Karte rund um Köln](map:de:Köln); sie zeigt Bolt, Dott, Lime, RideMovi und Voi. Seit Dezember 2026 zeigt sie Ryde nicht mehr; seine Scooter findest du in der Ryde-App.',
      ],
    },
    {
      heading: 'Was kostet ein E-Scooter in Köln?',
      blocks: [
        {
          table: {
            caption: 'E-Scooter-Preise in Köln (Stand Dezember 2026)',
            head: ['Anbieter', 'Entsperren', 'Pro Minute', '10 Minuten', '20 Minuten'],
            rows: [
              ['Voi', '0,00 €', '0,30 €', '3,00 €', '6,00 €'],
              ['Dott', '0,00 €', '0,30 €', '3,00 €', '6,00 €'],
              ['Bolt, Lime, RideMovi, Ryde', 'in der App', 'in der App', 'in der App', 'in der App'],
            ],
          },
        },
        'Eine Viertelstunde kostet damit bei beiden 4,50 €: Voi und Dott verlangen 0,30 € pro Minute und nichts fürs Entsperren. Bolt nennt für Deutschland Minutenpreise ab 0,15 € plus eine Freischaltgebühr, je nach Stadt. Die Anbieter ändern ihre Preise oft; verbindlich ist der Preis, den die App vor dem Entsperren zeigt.',
      ],
    },
    {
      heading: 'Wo darf man in Köln mit dem E-Scooter fahren?',
      blocks: [
        'Du fährst auf dem Radweg, auch dem gemeinsamen Geh- und Radweg, dem Radfahrstreifen oder in der Fahrradstrasse und nur dort, wo es nichts davon gibt, auf der Fahrbahn. Gehwege und Fussgängerzonen sind tabu, auch **Domplatte**, **Hohe Strasse** und **Schildergasse**. Dotts App sperrt sie nicht, erlaubt ist das Fahren trotzdem nicht: Steig am Rand ab und schieb.',
        'In Grünanlagen wie Rheinpark oder Volksgarten ist das Abstellen verboten.',
        'Die deutschen Regeln, kurz: ab 14 ohne Führerschein, keine Helmpflicht, bauartbedingt höchstens 20 km/h, nur eine Person pro Scooter. Trotzdem ahndete die Kölner Polizei 2023 über 580 Fahrten zu zweit.',
        {
          table: {
            caption: 'Bussgelder für E-Scooter-Fahrer (Regelsätze, Stand Dezember 2026)',
            head: ['Verstoss', 'Heute', 'Ab 1. März 2027'],
            rows: [
              ['Auf Gehweg oder in Fussgängerzone gefahren', '15 €, mit Behinderung, Gefährdung oder Schaden 20 bis 30 €', '25 €, mit Behinderung, Gefährdung oder Schaden 30 bis 40 €'],
              ['Zu zweit auf einem Scooter', '10 €', '25 €'],
              ['Rote Ampel', '60 €, 1 Punkt', 'unverändert'],
              ['Handy in der Hand', '100 €, 1 Punkt', '55 €'],
              ['Ab 0,5 Promille', '500 €, 2 Punkte, 1 Monat Fahrverbot, auch fürs Auto', 'unverändert'],
              ['Falsch abgestellt', 'behindernd: 15 € (Stadt Köln)', 'auf Geh- oder Radweg: 55 €, mit Behinderung, Gefährdung, Schaden oder über eine Stunde 70 bis 100 €'],
            ],
          },
        },
        'Alles Weitere, auch was sich am 1. März 2027 ändert, steht in den [E-Scooter-Regeln für Deutschland](guide:german-rules).',
      ],
    },
    {
      heading: 'E-Scooter in der Kölner Altstadt parken: nur an Stationen',
      blocks: [
        'In der Altstadt und im Kolumbaviertel beendest du eine Fahrt nur an einer Rückgabestation, etwa am Breslauer Platz oder in der Komödienstrasse; im November 2025 hat die Stadt die Zone vergrössert. Wo die nächste Station liegt, zeigt dir die App.',
        {
          table: {
            caption: 'Fahrt beenden an bekannten Orten (Zonen der Stadt und von Dott, Stand November 2026)',
            head: ['Ort', 'Fahrt beenden'],
            rows: [
              ['Roncalliplatz, Hauptbahnhof, Breslauer Platz, Eigelstein', 'Nur an einer Station'],
              ['Hohe Strasse, Schildergasse, Neumarkt, Appellhofplatz', 'Nur an einer Station'],
              ['Alter Markt, Heumarkt, Gross St. Martin', 'Nur an einer Station'],
              ['Rheinauhafen, Rheinboulevard Deutz, Rheinpark', 'Gar nicht'],
              ['Hohenzollern-, Deutzer, Severins- und Zoobrücke', 'Gar nicht'],
              ['Volksgarten, Stadtgarten, Mediapark, Stadtwald', 'Gar nicht'],
              ['Ringe von Friesenplatz bis Rudolfplatz, Zülpicher Strasse, Belgisches Viertel', 'Nicht Freitag- und Samstagnacht (20 bis 6 Uhr)'],
            ],
          },
        },
        'Die Zonen ändern sich; massgeblich ist die Karte in deiner App.',
      ],
    },
    {
      heading: 'E-Scooter in Köln abstellen: Rhein, Brücken, Parks und Wochenendnächte',
      blocks: [
        'Seit dem 10. August 2021 beendest du in ganz Köln an diesen Stellen keine Fahrt:',
        {
          list: [
            'in den Fussgängerzonen links des Rheins;',
            'auf Brücken;',
            'am Rheinufer und in einem 30 m breiten Streifen dahinter;',
            'an Seen, Weihern und anderen Gewässern und ihren Ufern;',
            'in allen Grünanlagen.',
          ],
        },
        '**Freitag- und Samstagnacht** (20 bis 6 Uhr) kommen laut Stadt die Ringe zwischen Friesen- und Rudolfplatz, die Zülpicher Strasse, das Belgische Viertel und die Altstadt dazu. Stell den Scooter in diesen Nächten ausserhalb dieser Gebiete ab, auch wenn deine App dort das Beenden zulässt.',
        'Seit November 2025 richtet die Stadt auch rund um ihre Mobilstationen Parkverbote ein: Lässt dich die App neben einer Station die Fahrt nicht beenden, fahr auf die Fläche. Sonst darfst du auf dem Gehweg parken, wenn niemand behindert wird, mindestens 1,50 m frei bleiben und du weder Bordsteinkante noch Blindenleitstreifen blockierst.',
        {
          note: 'Lässt dich die App die Fahrt nicht beenden, stehst du in einer Stations- oder Verbotszone. Fahr zur nächsten Station oder aus der Zone hinaus: Solange die Fahrt läuft, zahlst du weiter.',
        },
        'Neben dem Bussgeld berechnen die Anbieter eigene Gebühren: Dott laut seinen deutschen AGB bis 300 € für die Rückholung, wenn du seine Park- und Sperranweisungen nicht befolgst, Bolt laut seinen Bedingungen (gültig ab 1. Dezember 2026) 15 €, wenn der Scooter falsch steht und kein deutliches Foto vom Fahrtende da ist. Mach nach dem Abstellen ein Foto vom Scooter: Es schützt dich, auch falls jemand ihn später umstösst.',
      ],
    },
    {
      heading: 'E-Scooter an Karneval, am 11.11. und bei Grossveranstaltungen',
      blocks: [
        'Bei grossen Festen schaltet die Stadt in den Feierzonen Ausleihe und Rückgabe aller Leihfahrzeuge ab. Durchfahren bleibt erlaubt. Wer dort ein KVB-Rad abgibt, zahlt laut KVB 20 € Sonderentgelt.',
        {
          table: {
            caption: 'Gesperrte Zonen für Leihfahrzeuge: Beispiele aus 2025 und 2026 (Stadt Köln und KVB)',
            head: ['Anlass', 'Zeitraum', 'Gesperrte Zonen'],
            rows: [
              ['Weihnachtsmärkte 2026', 'ab dem Aufbau bis 23. Dezember, am Heumarkt bis 10. Januar 2027', 'Roncalliplatz, Alter Markt, Heumarkt, Neumarkt, Rudolfplatz und ihre Umgebung'],
              ['11.11.2026', '10. November, 23 Uhr, bis 11. November', 'Altstadt, Chlodwigplatz, Bahnhofsvorplatz und Dom-Umgebung, Zülpicher Strasse und Uni-Wiese, Friesenplatz und Friesenstrasse'],
              ['Silvester 2025', '31. Dezember bis Neujahrsmorgen', 'Altstadt vom Hauptbahnhof bis zu den Museen, Rheinboulevard Deutz, Deutzer und Severinsbrücke'],
              ['Strassenkarneval 2026', '12. bis 17. Februar', 'Alter Markt, Heumarkt, Dom, Zülpicher Strasse, Kwartier Latäng, Severinstrasse, Rudolfplatz und mehr'],
              ['gamescom city festival 2026', '28. bis 30. August', 'Rudolfplatz, Hohenzollernring zwischen Brabanter Strasse und Friesenwall'],
            ],
          },
        },
        '**Am 11.11.2026**, einem Mittwoch, durfte man Leih-Scooter laut KVB vom Vorabend um 23 Uhr bis zum 11. November in sechs Zonen nicht abstellen: in der Altstadt, rund um den Chlodwigplatz, auf dem Bahnhofsvorplatz und rund um den Dom, in zwei Zonen an Zülpicher Strasse und Uni-Wiese sowie an Friesenplatz und Friesenstrasse. Mit Sperren rechnen musst du auch an Karneval 2027 (Weiberfastnacht ist am 4. Februar).',
        'Auch nach dem Kölsch gelten auf dem Scooter die Promillegrenzen fürs Auto: ab 1,1 Promille ist es eine Straftat, der Führerschein ist dann in der Regel weg; unter 21 oder in der Probezeit gilt 0,0. 2023 standen laut Polizei 83 der 400 in Köln verletzten E-Scooter-Fahrer unter Alkohol.',
      ],
    },
    {
      heading: 'E-Scooter und KVB: Mitnahmeverbot, KVB-Rad, Flughafen',
      blocks: [
        'Seit dem 1. März 2024 darfst du E-Tretroller nicht mehr in Stadtbahnen und Bussen der KVB mitnehmen, auch nicht zusammengeklappt, weil ihre Akkus brennen können. Mit dem Leih-Scooter heisst das: vor der Haltestelle abstellen, am Ziel einen neuen mieten.',
        '**Zum Flughafen Köln/Bonn:** Terminals und Flughafenbahnhof liegen ausserhalb des Gebiets von Dott (Stand November 2026). Nimm die Bahn und steig erst in der Stadt auf einen Scooter um.',
        '**KVB-Rad**, das Leihradsystem der KVB, ist für kurze Wege oft günstiger. Gratis zurückgeben kannst du das Rad an Stationen und in nicht eingefärbten Strassen und Zonen; in der gelben Zone kostet es 1 € extra, anderswo 20 €.',
        {
          table: {
            caption: 'KVB-Rad: Tarife (Stand November 2026)',
            head: ['Tarif', 'Preis'],
            rows: [
              ['Basistarif', '1 € pro 15 Minuten, höchstens 15 € in 24 Stunden'],
              ['Mit VRS-Chipkarte, digitalem Deutschlandticket oder VRS-Abo der KVB oder als Studierende einer Partnerhochschule', 'erste 30 Minuten gratis, dann 1 € pro halbe Stunde, höchstens 9 € in 24 Stunden'],
              ['Monats-Abo (10 €) oder Jahres-Abo (60 €)', 'erste 30 Minuten jeder Fahrt inklusive, dann 1 € pro halbe Stunde'],
              ['Tages-, 3-Tage- und Wochenpass', '1,79 €, 3,29 € und 5,99 € für 30, 60 und 120 Minuten Fahrzeit'],
            ],
          },
        },
      ],
    },
    {
      heading: 'Ab April 2027 nur noch drei Anbieter und 9999 Scooter',
      blocks: [
        'Seit 2022 brauchen die Anbieter in Köln eine Sondernutzungserlaubnis und zahlen laut Satzung (Fassung vom 10. Juni 2024) 7,10 bis 10,80 € pro Scooter und Monat. Zunächst pendelte sich die Flotte laut Stadt bei 10 000 bis 12 500 Scootern ein; mit zwei neuen Anbietern (Juni 2025 und März 2026) wuchs sie auf fast 20 000. Bisher bekommen die Anbieter monatliche Erlaubnisse ohne Obergrenze. Am 20. November 2026 hat die Stadt deshalb ein Auswahlverfahren gestartet:',
        {
          list: [
            'Bewerbungen nimmt sie bis zum 20. Dezember 2026 an, abschliessen will sie das Verfahren am 19. Februar 2027;',
            'die drei Anbieter mit den meisten Punkten für Abstellen, Fahrbetrieb und Sicherheit, Flottenmanagement sowie Kundenservice und Beschwerden erhalten Erlaubnisse vom 1. April 2027 bis 31. März 2029;',
            'zusammen dürfen sie 9999 Scooter verleihen, jeder bis zu 3333, rund die Hälfte von heute.',
          ],
        },
        'Wer zum Zug kommt, steht noch nicht fest. Mit den neuen Erlaubnissen muss am Ende jeder Fahrt ein Foto zeigen, dass der Scooter richtig steht. In Frankfurt verleihen nach einem solchen Verfahren seit Juli 2026 nur noch drei Anbieter: [E-Scooter in Frankfurt](guide:frankfurt). Ein komplettes Verbot liesse das Landesrecht kaum zu: Nach dem Fahrrad- und Nahmobilitätsgesetz von NRW sollen kommunale Satzungen E-Scooter nicht so einschränken, dass ihr Angebot dadurch verhindert wird.',
      ],
    },
    {
      heading: 'Schon gewusst? E-Scooter-Fakten aus Köln',
      blocks: [
        {
          list: [
            '**Im Rhein landen immer noch Scooter.** 2021 deckte der WDR auf, dass Hunderte im Fluss lagen; danach verhängte die Stadt das Parkverbot am Ufer. Im Juli 2026 zogen Freiwillige der Initiative K.R.A.K.E. bei Niedrigwasser am Altstadtufer trotzdem 18 heraus. Einer von ihnen hat nach eigenen Worten in fünf Jahren etwa 260 geborgen, «Tendenz steigend».',
            '**Die Polizei warnt auf Bierdeckeln.** Mit der Brauerei Malzmühle druckte sie 15 000 Deckel mit Sprüchen aus dem Kölschen Grundgesetz wie «Et hätt noch immer jot jejange». Seit August 2026 legen die Mühlen-Brauhäuser über 25 000 neue Deckel aus: «Drinkste ene met? – Dann lass den E-Scooter stehen».',
            '**Eine Patrouille räumt den Scootern hinterher.** Seit Mitte Mai 2026 geht laut Stadt eine Fusspatrouille durch die Altstadt, die die Verleiher gemeinsam bezahlen: Sie behebt Behinderungen durch umgefallene oder falsch abgestellte Scooter und sorgt dafür, dass sie auf den vorgesehenen Flächen stehen, vor allem rund um den Bahnhof.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Welche E-Scooter-App kann ich in Köln nutzen?',
      answer: 'Die von Bolt, Dott, Lime, RideMovi, Ryde oder Voi: Diese sechs Anbieter vermieten laut Stadt in Köln E-Scooter. Einen Führerschein brauchst du nicht; Bolt, Dott und Ryde vermieten nur ab 18, RideMovi mit Zustimmung eines Elternteils ab 16. Wo gerade ein freier Scooter steht, zeigt die [Live-Karte von Köln](map:de:Köln).',
    },
    {
      question: 'Wie viel kosten zehn Minuten E-Scooter in Köln?',
      answer: 'Bei Voi und bei Dott je 3 € (0,30 € pro Minute, Entsperren gratis), Stand Dezember 2026. Bolt, Lime, RideMovi und Ryde zeigen ihren Preis in der App.',
    },
    {
      question: 'Welcher E-Scooter-Anbieter ist in Köln am günstigsten?',
      answer: 'Voi und Dott kosten gleich viel: Beide verlangen 0,30 € pro Minute und nichts fürs Entsperren, 10 Minuten kosten also 3 €, 20 Minuten 6 € (Stand Dezember 2026). Bolt nennt für Deutschland Minutenpreise ab 0,15 € plus eine Freischaltgebühr, je nach Stadt; Lime, RideMovi und Ryde zeigen ihren Preis in der App.',
    },
    {
      question: 'Gibt es in Köln ein E-Scooter-Verbot?',
      answer: 'Nein, und ein komplettes Verbot liesse das NRW-Landesrecht kaum zu. Ab 1. April 2027 dürfen aber nur noch drei Anbieter zusammen 9999 Scooter verleihen, rund halb so viele wie heute; bewerben können sie sich bis zum 20. Dezember 2026. Verboten sind E-Scooter in Bahnen und Bussen der KVB.',
    },
    {
      question: 'Darf ich an Karneval mit dem E-Scooter fahren?',
      answer: 'Durchfahren ja, aber in den Feierzonen kannst du die Fahrt nicht beenden. Am 11.11.2026 galt das laut KVB vom 10. November, 23 Uhr, bis zum 11. November in der Altstadt, am Chlodwigplatz, rund um Dom und Bahnhofsvorplatz, an Zülpicher Strasse und Uni-Wiese sowie an Friesenplatz und Friesenstrasse. Auf dem Scooter gelten die Promillegrenzen fürs Auto.',
    },
    {
      question: 'Darf ich einen E-Scooter in Bahn und Bus der KVB mitnehmen?',
      answer: 'Nein. Seit dem 1. März 2024 sind E-Tretroller in Stadtbahnen und Bussen der KVB verboten, auch zusammengeklappt, wegen der Brandgefahr der Akkus. Leih-Scooter darfst du ohnehin nie mitnehmen.',
    },
  ],
  sources: [
    { title: 'Stadt Köln: Häufig gestellte Fragen zu E-Scootern', url: 'https://www.stadt-koeln.de/artikel/68437/index.html' },
    { title: 'Stadt Köln: Öffentliche Bekanntmachung zum E-Scooter-Auswahlverfahren, 20. November 2026 (PDF)', url: 'https://www.stadt-koeln.de/mediaasset/content/bekanntmachungen/2026/2026.11.20_0220-01_auswahlverfahren_e-scooter.pdf' },
    { title: 'Stadt Köln: Auswahlverfahren für Verleihfirmen von E-Scootern', url: 'https://www.stadt-koeln.de/leben-in-koeln/verkehr/mobilitaet/auswahlverfahren-fuer-verleihfirmen-von-e-scootern' },
    { title: 'Stadt Köln: Köln halbiert E-Scooter-Flotte ab April 2027 (20. November 2026)', url: 'https://www.stadt-koeln.de/politik-und-verwaltung/presse/mitteilungen/28798/index.html' },
    { title: 'Stadt Köln, Mitteilung 1701/2026: E-Scooter-Sharing und geplantes Zulassungsverfahren, September 2026 (PDF)', url: 'https://ratsinformation.stadt-koeln.de/getfile.asp?id=1099681&type=do' },
    { title: 'Stadt Köln: Adventsverkehr 2026, mit den Sperrzonen für Leihfahrzeuge an den Weihnachtsmärkten (17. November 2026)', url: 'https://www.stadt-koeln.de/politik-und-verwaltung/presseservice/adventsverkehr-2026-entspannt-die-koelner-innenstadt' },
    { title: 'Stadt Köln: Ausweitung der Abstellverbotszonen und feste Rückgabeorte (9. August 2021)', url: 'https://www.stadt-koeln.de/politik-und-verwaltung/presse/mitteilungen/23694/index.html' },
    { title: 'Stadt Köln: Netz von Mobilstationen vergrössert und verdichtet (21. November 2025)', url: 'https://www.stadt-koeln.de/politik-und-verwaltung/presse/mitteilungen/28061/index.html' },
    { title: 'Stadt Köln: Sondernutzungssatzung, Fassung vom 10. Juni 2024 (PDF)', url: 'https://www.stadt-koeln.de/mediaasset/content/satzungen/sondernutzungssatzung_10_06_2024.pdf' },
    { title: 'KVB: Keine E-Tretroller in Bahnen und Bussen', url: 'https://www.kvb.koeln/service/spielregeln/etretroller.html' },
    { title: 'KVB: Leihfahrzeuge zum Strassenkarneval 2026', url: 'https://www.kvb.koeln/unternehmen/presse/pressemitteilungen.html?view=1502' },
    { title: 'KVB: 11.11.2026, Sessionseröffnung, mit den Abstellverboten für Leihfahrzeuge (2. November 2026)', url: 'https://www.kvb.koeln/aktuelles/meldung.html?action=shownews&id=120' },
    { title: 'KVB-Rad: Tarife und Rückgabe', url: 'https://www.kvb-rad.de/koeln/de/' },
    { title: 'Dott: offener Datenfeed für Köln mit Tarif, Stationen und Zonen (GBFS)', url: 'https://gbfs.api.ridedott.com/public/v2/cologne/gbfs.json' },
    { title: 'Dott: Allgemeine Geschäftsbedingungen für Deutschland', url: 'https://ridedott.com/de/allgemeine/deutschland/' },
    { title: 'Voi: Tarif und Zonen für Köln in den offenen Daten (NeTEx)', url: 'https://api.voiapp.io/gbfs/open/v1/240/netex.xml' },
    { title: 'Bolt: E-Scooter mieten in Deutschland, Tarife', url: 'https://bolt.eu/de-de/scooters/' },
    { title: 'Bolt: Nutzungsbedingungen für E-Fahrzeuge, gültig ab 1. Dezember 2026', url: 'https://bolt.eu/de-de/legal/micromobility/tnc-e-vehicles/' },
    { title: 'Ryde: Geschäftsbedingungen für Deutschland', url: 'https://www.ryde-technology.com/terms-conditions-germany' },
    { title: 'RideMovi: Nutzung unter 18 Jahren', url: 'https://www.ridemovi.com/de/informative/unter-18-jahren' },
    { title: 'Bussgeldkatalog (BKatV), Anlage mit den Regelsätzen', url: 'https://www.gesetze-im-internet.de/bkatv_2013/anlage.html' },
    { title: 'WDR: Freiwillige ziehen E-Scooter aus dem Rhein (18. Juli 2026)', url: 'https://www1.wdr.de/nrw/koeln/e-scooter-koeln-rhein-bergung-100.html' },
    { title: 'Polizei Köln: Bierdeckel-Kampagne und Zahlen für 2023 (Englisch)', url: 'https://koeln.polizei.nrw/en/have-a-drink-then-leave-the-e-scooter' },
    { title: 'about-drinks: Kampagne von Mühlen Kölsch und Polizei (14. August 2026)', url: 'https://www.about-drinks.com/muehlen-koelsch-und-polizei-koeln-werben-fuer-mehr-verkehrssicherheit-bei-e-scootern/' },
    { title: 'Fahrrad- und Nahmobilitätsgesetz NRW, § 30', url: 'https://recht.nrw.de/lrgv/gesetz/01012022-fahrrad-und-nahmobilitaetsgesetz-des-landes-nordrhein-westfalen-fahrrad-und/' },
    { title: 'Elektrokleinstfahrzeuge-Verordnung (eKFV), § 10: zulässige Verkehrsflächen', url: 'https://www.gesetze-im-internet.de/ekfv/__10.html' },
  ],
};

export default guide;
