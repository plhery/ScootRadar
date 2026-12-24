import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'de',
  slug: 'e-scooter-oberhausen',
  topic: 'oberhausen',
  name: 'E-Scooter Oberhausen: Anbieter, Preise, Parken',
  title: 'E-Scooter Oberhausen 2026: Anbieter, Preise, Regeln',
  description: 'E-Scooter Oberhausen: Voi, Dott, Bolt, Lime und Ryde, was Voi pro Minute kostet, wo du fährst und parkst, was Verstösse kosten und was bei der STOAG gilt.',
  headline: 'E-Scooter Oberhausen: Anbieter, Preise, Parken und was bei STOAG, VRR und DB gilt',
  lede: 'Einen E-Scooter in Oberhausen leihst du ohne Führerschein bei Voi, Dott, Bolt, Lime oder Ryde: Scooter in der App suchen, QR-Code scannen, losfahren; Dott, Bolt und Ryde vermieten ab 18. Voi verlangt 0,18 € pro Minute und nichts fürs Entsperren, zehn Minuten kosten also 1,80 € (Stand November 2026); die anderen zeigen ihren Preis in der App. Du fährst auf Radweg oder Fahrbahn, nicht auf dem Gehweg und nicht durch die Fussgängerzone der Innenstadt, wo Polizei und Ordnungsdienst 2026 mehrfach kontrolliert haben. In Bussen und Bahnen der STOAG sind E-Scooter seit dem 1. März 2024 verboten.',
  published: '2026-10-26',
  updated: '2026-12-24',
  city: 'de:Oberhausen',
  sections: [
    {
      heading: 'Welche E-Scooter-Anbieter gibt es in Oberhausen?',
      blocks: [
        'Fünf Anbieter vermieten E-Scooter in Oberhausen: **Voi**, **Dott** (früher Tier), **Bolt**, **Lime** und **Ryde**. Voi startete laut eigener Mitteilung «in Duisburg und Oberhausen», laut Radio Oberhausen am 1. August 2025; die Zahl seiner Scooter wurde nach Vois Angaben «gemeinsam mit den Städten festgelegt». Dott und Ryde führen Oberhausen auf ihren Websites (Stand November 2026).',
        'Wie das Mieten in der App geht: [So mietest du einen E-Scooter](guide:how-to-rent).',
        'Am Montag, 26. Oktober 2026, zeigte die [Karte von Oberhausen](map:de:Oberhausen) kurz nach 7 Uhr rund 240 Dott-, 260 Voi- und 140 Bolt-Scooter, die zu diesem Zeitpunkt frei waren, dazu rund 360 Lime-Scooter nach der letzten Zählung.',
        'Leihräder gibt es beim metropolradruhr. Dessen Betreiber ist seit April 2026 Donkey Republic: Das Unternehmen werde «ab 1. April 2026 den Betrieb aufnehmen», schrieb der Regionalverband Ruhr im Dezember 2025. Die [Karte von Oberhausen](map:de:Oberhausen) zeigt die Räder und Stationen unter «Bikes»; laut den Daten des Betreibers kosten sie 1 € pro Stunde, höchstens 10 € in 24 Stunden (Stand 24. Dezember 2026).',
      ],
    },
    {
      heading: 'Was kostet ein E-Scooter in Oberhausen?',
      blocks: [
        'Voi verlangt in Oberhausen nichts fürs Entsperren und 0,18 € pro Minute (Stand November 2026). Zehn Minuten kosten also 1,80 €, eine Viertelstunde 2,70 € und 20 Minuten 3,60 €, wie in Duisburg.',
        {
          table: {
            caption: 'Gebühren laut den Bedingungen der Anbieter (Stand November 2026; Bolt: gültig ab 1. Dezember 2026, Dott: 23. September 2025)',
            head: ['Anbieter', 'Falsch abgestellt', 'Weitere Gebühr'],
            rows: [
              ['Bolt', '15 €, wenn der Scooter falsch steht und kein deutliches Abstellfoto da ist', 'bis zu 100 € Abholgebühr ausserhalb des erlaubten Parkbereichs'],
              ['Dott', 'bis zu 300 € Rückholkosten, wenn du Park- und Sperranweisungen nicht befolgst', '50 € Verwaltungsgebühr, wenn Dott ein Bussgeld für dich zahlt'],
            ],
          },
        },
      ],
    },
    {
      heading: 'Wo darf man in Oberhausen mit dem E-Scooter fahren? Innenstadt',
      blocks: [
        'Du fährst auf dem Radweg, auch dem gemeinsamen Geh- und Radweg, dem Radfahrstreifen oder in der Fahrradstrasse und nur dort, wo es nichts davon gibt, auf der Fahrbahn. Gehwege und Fussgängerzonen sind tabu, auch mit ausgeschaltetem Motor, ausser ein Zusatzschild «Elektrokleinstfahrzeuge frei» erlaubt es. Diese Regeln setzt der Bund in der Elektrokleinstfahrzeuge-Verordnung (eKFV).',
        '**Innenstadt:** Die Polizei kontrolliert dort nach eigenen Angaben regelmässig, oft mit dem Kommunalen Ordnungsdienst. Am 12. Mai 2026 waren beide zwischen 11 und 19 Uhr vor allem in der Fussgängerzone auf der Marktstrasse unterwegs und stellten 37 E-Scooter-Fahrer und 55 Radfahrer fest, die verbotswidrig durch die Fussgängerzone fuhren. Auch am 1. Juni und am 9. Oktober ahndete die Polizei Fahrten durch die Fussgängerzone, im Juni dazu Mitfahrer auf E-Scootern. Hier steigst du also ab und schiebst.',
        'Wo du mit dem Leih-Scooter fahren und die Fahrt beenden darfst, zeigt die App.',
      ],
    },
    {
      heading: 'E-Scooter in Oberhausen parken',
      blocks: [
        'Es gelten die Regeln für Fahrräder: Auf dem Gehweg darfst du abstellen, solange niemand behindert oder gefährdet wird; ab 1. März 2027 steht das ausdrücklich in der StVO. Wo Leih-Scooter stehen dürfen, regelt jede Stadt selbst.',
        'Die Anbieter setzen eigene Regeln. Dott verlangt laut AGB, auf ausgewiesenen Parkplätzen innerhalb der Betriebsgebiete zu parken, und wo es keine gibt, so, dass keine Gebäudeeingänge blockiert und Fussgänger nicht behindert werden. Bolt schreibt in seinen Bedingungen: «Für das Parken von E-Scootern gelten die für Fahrräder geltenden Parkvorschriften entsprechend»; in den roten Bereichen der App stellst du nicht ab.',
        {
          note: 'Lässt dich die App die Fahrt nicht beenden, stehst du in einer Verbotszone, und die Miete läuft weiter. Fahr ein Stück weiter: Die App zeigt, wo du abstellen darfst.',
        },
      ],
    },
    {
      heading: 'E-Scooter-Regeln in Oberhausen: Bussgelder und Alkohol',
      blocks: [
        'In Oberhausen gelten die deutschen Regeln: ab 14 ohne Führerschein, Leih-Scooter bei Dott, Bolt und Ryde ab 18, keine Helmpflicht, bauartbedingt höchstens 20 km/h. Ein eigener Scooter braucht eine Versicherungsplakette.',
        {
          table: {
            caption: 'Bussgelder für E-Scooter-Fahrer (Regelsätze, Stand Oktober 2026)',
            head: ['Verstoss', 'Heute', 'Ab 1. März 2027'],
            rows: [
              ['Auf Gehweg oder in Fussgängerzone gefahren', '15 €, bis 30 € mit Behinderung, Gefährdung oder Schaden', '25 €, bis 40 €'],
              ['Zu zweit auf einem Scooter', '10 €', '25 €'],
              ['Rote Ampel', '60 €, 1 Punkt; länger als 1 Sekunde rot: 100 €, 1 Punkt', 'unverändert'],
              ['Handy in der Hand', '100 €, 1 Punkt', '55 €'],
              ['Ab 0,5 Promille', '500 €, 2 Punkte, 1 Monat Fahrverbot, auch fürs Auto', 'unverändert'],
              ['Falsch abgestellt', 'behindernd 20 €, gefährdend 30 € (§ 1 StVO)', 'unzulässig auf Geh- oder Radweg: 55 €, mit Behinderung 70 €'],
            ],
          },
        },
        'Auf dem Scooter gelten die Promillegrenzen fürs Auto: Wer unsicher fährt, macht sich schon ab 0,3 Promille strafbar, ab 1,1 Promille in jedem Fall, und der Führerschein ist dann in der Regel weg. Unter 21 oder in der Probezeit gilt 0,0.',
        'Kontrolliert wird nicht nur in der City: Am 22. September 2026 ahndeten Polizei und Ordnungsdienst in Königshardt und Schmachtendorf laut Polizei Fahrten zu zweit auf einem E-Scooter und eine Fahrt mit dem Handy in der Hand. Wegen technisch veränderter E-Scooter gab es zudem zwei Strafanzeigen wegen Fahrens ohne Fahrerlaubnis.',
        'Alles Weitere, auch was sich am 1. März 2027 ändert, steht in den [E-Scooter-Regeln für Deutschland](guide:german-rules).',
      ],
    },
    {
      heading: 'E-Scooter in Bus und Bahn: Was bei STOAG, VRR und DB gilt',
      blocks: [
        'Seit dem 1. März 2024 dürfen laut STOAG «aus Sicherheitsgründen keine E-Tretroller (sogenannte E-Scooter) mehr in Bussen und Bahnen der STOAG mitgenommen werden». Sie folgt damit einer Empfehlung des Branchenverbands VDV. Elektro-Rollstühle und die für den Nahverkehr zugelassenen Aufsitz-Elektromobile sind nicht betroffen.',
        'Die Strassenbahn 112 fährt laut STOAG-Fahrplan vom Hauptbahnhof über die Neue Mitte und den OLGA-Park nach Sterkrade, in der anderen Richtung nach Mülheim. Willst du so zum Centro, lässt du den Scooter stehen.',
        'Im VRR-Tarif zählt ein «vollständig im kleinstmöglichen Packmass» zusammengeklappter E-Scooter als Handgepäck, doch jedes Verkehrsunternehmen darf ihn per Hausrecht ausschliessen, auch zusammengeklappt (Tarifhandbuch, Stand 1. Juli 2026). In allen Fernzügen der Deutschen Bahn fährt dein eigener E-Scooter zusammengeklappt kostenlos als Handgepäck mit; den eingebauten Akku darfst du laut DB unterwegs weder herausnehmen noch laden noch etwa als Powerbank nutzen. Leih-Scooter lassen sich nicht zusammenklappen.',
        '**Mobilitätsgarantie NRW:** Fährt dein Bus oder Zug mindestens 20 Minuten später ab als geplant, darfst du auf ein Sharing-Angebot umsteigen, auch auf einen E-Scooter. Erstattet werden bis zu 30 € bei geplanter Abfahrt zwischen 5 und 19:59 Uhr, sonst bis zu 60 €, gegen dein Ticket und den Beleg des Anbieters. Den Antrag stellst du binnen 14 Tagen beim Verkehrsunternehmen der Linie, online über mobil.nrw.',
      ],
    },
    {
      heading: 'Gasometer und Neue Mitte: Tipps für Oberhausen',
      blocks: [
        {
          list: [
            '**Gasometer:** Die Ausstellung «Mythos Wald» läuft bis zum 28. November 2027, und am 28. und 29. November 2026 gibt es rund um den Gasometer zum ersten Mal einen Weihnachtsmarkt.',
            '**Neue Mitte:** Laut STOAG planen Oberhausen und Essen, die Strassenbahn 105 um rund 3,5 km von Essen Unterstrasse bis zur Neuen Mitte zu verlängern. Dann gäbe es erstmals seit den 1970er Jahren wieder eine umsteigefreie Strassenbahn zwischen beiden Städten (Stand Mai 2026).',
          ],
        },
      ],
    },
    {
      heading: 'Duisburg, Mülheim, Essen: E-Scooter in den Nachbarstädten',
      blocks: [
        {
          list: [
            '**Duisburg:** Voi hat für Duisburg und Oberhausen ein gemeinsames Gebiet, zum selben Preis: Vom Centro fährst du ohne neue Miete etwa nach Meiderich oder Hamborn (Stand November 2026). Was dort gilt, steht in [E-Scooter in Duisburg](guide:duisburg); die freien Scooter zeigt die [Karte von Duisburg](map:de:Duisburg).',
            '**Mülheim an der Ruhr:** Die Strassenbahn 112 fährt hinüber, und Dott führt auch Mülheim auf seiner Website (Stand November 2026). Im Zentrum dort mietest und parkst du laut Stadt Mülheim nur an Stationen: [E-Scooter in Mülheim an der Ruhr](guide:muelheim).',
            '**Essen:** In der Innenstadt beendest du die Fahrt nur auf einer markierten Parkfläche: [E-Scooter in Essen](guide:essen).',
          ],
        },
        'Ob du in der Nachbarstadt die Fahrt beenden darfst, zeigt die App.',
      ],
    },
  ],
  faq: [
    {
      question: 'Welche E-Scooter-Apps kann ich in Oberhausen nutzen?',
      answer: 'Die von Voi, Dott, Bolt, Lime und Ryde. Einen Führerschein brauchst du nicht; Dott, Bolt und Ryde vermieten ab 18. Freie Scooter zeigt die [Live-Karte von Oberhausen](map:de:Oberhausen).',
    },
    {
      question: 'Was kostet ein E-Scooter in Oberhausen?',
      answer: 'Bei Voi 0,18 € pro Minute, Entsperren gratis, also 1,80 € für zehn Minuten (Stand November 2026). Teuer wird Falschparken: Bolt verlangt bis zu 100 € Abholgebühr, Dott bis zu 300 € Rückholkosten.',
    },
    {
      question: 'Wie komme ich ohne Scooter vom Hauptbahnhof zum Centro?',
      answer: 'Mit der Strassenbahn 112 über die Neue Mitte. Den Scooter lässt du vorher stehen: In Bussen und Bahnen der STOAG darf er seit dem 1. März 2024 nicht mit.',
    },
    {
      question: 'Darf ich einen E-Scooter in Bus oder Bahn der STOAG mitnehmen?',
      answer: 'Nein, seit dem 1. März 2024 nicht, laut STOAG aus Sicherheitsgründen. Sonst zählt im VRR ein vollständig zusammengeklappter E-Scooter als Handgepäck, doch jedes Verkehrsunternehmen darf ihn ausschliessen. In den Fernzügen der Deutschen Bahn fährt er zusammengeklappt kostenlos mit.',
    },
    {
      question: 'Darf ich in der Oberhausener Innenstadt mit dem E-Scooter fahren?',
      answer: 'Auf Radwegen und Fahrbahnen ja, durch die Fussgängerzone nicht; das verbietet die eKFV des Bundes. Die Polizei kontrolliert dort regelmässig, oft mit dem Ordnungsdienst; am 12. Mai 2026 erwischten sie in der Fussgängerzone der Marktstrasse 37 E-Scooter-Fahrer. Das kostet heute 15 €, ab 1. März 2027 25 €.',
    },
    {
      question: 'Kann ich mit dem Leih-Scooter nach Duisburg oder Mülheim fahren?',
      answer: 'Mit Voi nach Duisburg ja: Beide Städte bilden ein gemeinsames Voi-Gebiet (Stand November 2026). Sonst zeigt dir die App des Anbieters, wo du die Fahrt beenden darfst. In Mülheims Zentrum gibst du den Scooter laut Stadt nur an einer Station zurück.',
    },
  ],
  sources: [
    { title: 'Voi: Start in Duisburg und Oberhausen (31. Juli 2025, PDF)', url: 'https://storage.mfn.se/56928c26-f54c-49bf-9449-ddd1b655915f/e-scooter-anbieter-voi-startet-in-duisburg-und-oberhausen.pdf' },
    { title: 'Voi: Tarif und Zonen für Duisburg und Oberhausen in den offenen Daten (NeTEx)', url: 'https://api.voiapp.io/gbfs/open/v1/383/netex.xml' },
    { title: 'Radio Oberhausen: Weiterer E-Scooter-Anbieter startet heute (1. August 2025)', url: 'https://www.radiooberhausen.de/artikel/weiterer-e-scooter-anbieter-startet-heute-2398396' },
    { title: 'Dott: Unsere Standorte', url: 'https://ridedott.com/de/unsere-standorte/' },
    { title: 'Dott: Allgemeine Geschäftsbedingungen Deutschland (23. September 2025)', url: 'https://ridedott.com/de/allgemeine/deutschland/' },
    { title: 'Bolt: Allgemeine Nutzungsbedingungen für E-Fahrzeuge (gültig ab 1. Dezember 2026)', url: 'https://bolt.eu/de-de/legal/micromobility/tnc-e-vehicles/' },
    { title: 'Ryde: Standorte', url: 'https://www.ryde-technology.com/Locations' },
    { title: 'Ryde: Nutzungsbedingungen Deutschland', url: 'https://www.ryde-technology.com/terms-conditions-germany' },
    { title: 'Regionalverband Ruhr: Neuer Betriebspartner für das Metropolradruhr (18. Dezember 2025)', url: 'https://www.rvr.ruhr/news/startseite-news/news/metropolradruhr-neuer-betriebspartner-des-fahrradverleihsystems-steht-fest/' },
    { title: 'Polizei Oberhausen: Kontrolleinsatz «Sichere Innenstadt» auf der Marktstrasse (13. Mai 2026)', url: 'https://www.presseportal.de/blaulicht/pm/62138/6274412' },
    { title: 'Polizei Oberhausen: 100 Verstösse bei Zweiradkontrollen in der Innenstadt (5. Juni 2026)', url: 'https://www.presseportal.de/blaulicht/pm/62138/6288380' },
    { title: 'Polizei Oberhausen: Kontrollen in Königshardt und Schmachtendorf (24. September 2026)', url: 'https://www.presseportal.de/blaulicht/pm/62138/6358282' },
    { title: 'Polizei Oberhausen: Schwerpunkteinsatz «Sichere Innenstadt» (13. Oktober 2026)', url: 'https://www.presseportal.de/blaulicht/pm/62138/6369969' },
    { title: 'STOAG: Keine E-Tretroller mehr bei der STOAG (27. Februar 2024)', url: 'https://www.stoag.de/presse/keine-e-tretroller-mehr-bei-der-stoag.html' },
    { title: 'STOAG: Fahrräder, Tretroller und Co', url: 'https://www.stoag.de/service/fahrraeder-tretroller-und-co.html' },
    { title: 'STOAG: Fahrplan der Strassenbahnlinie 112 (PDF)', url: 'https://www.stoag.de/fileadmin/dokumente/fahrplaene/HP_FP/112.pdf' },
    { title: 'STOAG: Direkte Strassenbahnverbindung zwischen Oberhausen und Essen (15. Mai 2026)', url: 'https://www.stoag.de/dialog/neuigkeiten/detail/direkte-strassenbahnverbindung-zwischen-oberhausen-und-essen-1.html' },
    { title: 'VRR: Handbuch Tarif und Vertrieb (Stand 1. Juli 2026, PDF)', url: 'https://www.vrr.de/fileadmin/user_upload/pdf/service/downloads/Tarifhandbuch/VRR_Handbuch_2026.pdf' },
    { title: 'Deutsche Bahn: Mitnahme von E-Tretrollern und E-Scootern', url: 'https://www.bahn.de/faq/15was-muss-ich-bei-der-mitnahme-meines-e-tretrollers-oder-e-scooter-beachten' },
    { title: 'mobil.nrw: Mobilitätsgarantie NRW', url: 'https://www.mobil.nrw/fahren/mobigarantie.html' },
    { title: 'Stadt Mülheim an der Ruhr: E-Scooter-Sharing (9. September 2025)', url: 'https://cms.muelheim-ruhr.de/rathaus/aemter-und-einrichtungen/ordnungsamt/strassenverkehrsbehoerde/sondernutzung-oeffentlicher/e' },
    { title: 'Gasometer Oberhausen: Mythos Wald und Weihnachtsmarkt', url: 'https://www.gasometer.de/de' },
    { title: 'Elektrokleinstfahrzeuge-Verordnung (eKFV), § 10: zulässige Verkehrsflächen', url: 'https://www.gesetze-im-internet.de/ekfv/__10.html' },
  ],
};

export default guide;
