import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'de',
  slug: 'e-scooter-frankfurt',
  topic: 'frankfurt',
  name: 'E-Scooter Frankfurt: Anbieter, Preise, Parken',
  title: 'E-Scooter Frankfurt 2026: Anbieter, Preise, Parkzonen',
  description: 'E-Scooter Frankfurt: Bolt, Lime und Voi seit Juli 2026, Voi für 0,27 € pro Minute, die Parkzonen, Zeil, Mainbrücken, Messe und U-Bahn-Verbot.',
  headline: 'E-Scooter Frankfurt: Anbieter, Preise, Parkzonen und Verbote',
  lede: 'E-Scooter in Frankfurt leihst du seit dem 1. Juli 2026 nur noch bei Bolt, Lime und Voi, ohne Führerschein. Voi verlangt im Standardtarif 0,27 € pro Minute, für zehn Minuten also 2,70 € (Stand Dezember 2026), und die App zeigt die Entsperrgebühr, bevor du losfährst. Bolt nennt für Deutschland ab 0,15 € pro Minute plus eine kleine Entsperrgebühr. In der Innenstadt, im Bahnhofsviertel, in Bockenheim, in Höchst und an der Berger Strasse beendest du die Fahrt nur auf einer markierten Abstellfläche, auf den Mainbrücken, in Fussgängerzonen und in Parks gar nicht. In U-Bahn und Strassenbahn sind E-Scooter seit Oktober 2024 verboten.',
  published: '2026-10-13',
  updated: '2026-12-24',
  city: 'de:Frankfurt',
  sections: [
    {
      heading: 'Welche E-Scooter-Anbieter gibt es in Frankfurt seit Juli 2026?',
      blocks: [
        'Seit dem 1. Juli 2026 verleihen in Frankfurt nur noch drei Anbieter E-Scooter: **Bolt** (dunkelgrün), **Lime** (grün-weiss) und **Voi** (rot). Die Stadt hat die Sondernutzungserlaubnisse in einem Auswahlverfahren vergeben, nach Kriterien wie der Sicherheit beim Bereitstellen und Parken, der Fahrsicherheit und dem Umgang mit Beschwerden. Wer den Zuschlag bekam, sagte die Stadt im Juli 2026 nicht, mit Verweis auf laufende verwaltungsrechtliche Verfahren; alle drei Anbieter bestätigten der hessenschau, dass sie eine Genehmigung haben.',
        'Jeder Anbieter darf höchstens 3500 Scooter aufstellen, zusammen also 10 500 statt bisher 12 000, davon je höchstens 800 im zentralen Innenstadtbereich. Dott, Ryde und RideMovi gingen leer aus und haben den Verleih eingestellt. Tier heisst heute Dott und ist damit ebenfalls weg.',
        'Die [Karte von Frankfurt](map:de:Frankfurt) zeigt die freien Scooter von Lime, Voi und Bolt, bei Lime auch die Reichweite, bei Voi und Bolt den Akkustand.',
        'Gemietet wird in der App des Anbieters. Das Gesetz erlaubt E-Scooter ab 14, Bolt vermietet laut seinen Bedingungen aber erst ab 18; bei Lime und Voi zeigt dir die App das Mindestalter. Schritt für Schritt: [So mietest du einen E-Scooter](guide:how-to-rent).',
      ],
    },
    {
      heading: 'Was kostet ein E-Scooter in Frankfurt?',
      blocks: [
        'Du zahlst fürs Entsperren und pro Minute. Voi nennt seinen Frankfurter Minutenpreis und zeigt die Entsperrgebühr in der App, bevor du losfährst, Bolt nennt einen Ab-Preis für ganz Deutschland, und Lime zeigt den Preis in der App.',
        {
          table: {
            caption: 'E-Scooter-Preise in Frankfurt (Standardtarif laut Voi und Bolt, Stand Dezember 2026)',
            head: ['Anbieter', 'Entsperren', 'Pro Minute', '10 Minuten', '20 Minuten'],
            rows: [
              ['Voi', 'in der App', '0,27 €', '2,70 € plus Entsperren', '5,40 € plus Entsperren'],
              ['Bolt', 'kleine Gebühr, Betrag in der App', 'ab 0,15 € (für Deutschland)', 'in der App', 'in der App'],
            ],
          },
        },
        'Verbindlich ist der Preis, den die App vor dem Entsperren zeigt. Wer oft fährt, spart bei Bolt mit einem Abo für unbegrenzte Freischaltungen ab 0,99 € im Monat oder mit Minutenpässen (Preise für Deutschland).',
      ],
    },
    {
      heading: 'Wo darf man in Frankfurt mit dem E-Scooter fahren?',
      blocks: [
        'Du fährst auf dem Radweg oder Radfahrstreifen und nur dort, wo es keinen gibt, auf der Fahrbahn. Gehwege sind tabu, ebenso Fussgängerzonen, ausser ein Schild erlaubt es. Was das in Frankfurt heisst:',
        {
          list: [
            '**Zeil und Fressgass:** Beide sind Fussgängerzonen. Zwischen Hauptwache und Konstablerwache und in der Grossen Bockenheimer Strasse steigst du ab und schiebst. Die Stadtpolizei kontrolliert dort: Im Juni 2026 prüfte sie an einem Dienstag 66 Fahrzeuge; 25 Fahrer waren unerlaubt in der Fussgängerzone unterwegs.',
            '**Römerberg und Altstadt:** Die Altstadt rund um den Römerberg ist meist Fussgängerbereich. Achte auf die Sperrzonen in der App und schieb im Zweifel.',
            '**Mainbrücken:** Darüber fährst du auf Radweg oder Fahrbahn, starten oder beenden kannst du dort aber keine Fahrt. Über den Eisernen Steg, eine Fussgängerbrücke, schiebst du besser.',
            '**Parks, Wallanlagen und Mainufer:** Die Grünanlagensatzung der Stadt gilt für 45 Parks, die Wallanlagen und beide Mainufer. Sie verbietet dort, mit Kraftfahrzeugen zu fahren, sie abzustellen oder zu schieben, und ein E-Scooter ist nach der eKFV ein Kraftfahrzeug. Eine Fahrt beenden kannst du dort ohnehin nicht. Am Museumsufer nimmst du besser den Schaumainkai als die Uferpromenade.',
          ],
        },
        'Unser Rat: Quere Strassenbahnschienen möglichst im rechten Winkel, damit das Vorderrad nicht in die Rille rutscht.',
      ],
    },
    {
      heading: 'E-Scooter in Frankfurt parken: Parkverbotszonen und Abstellflächen',
      blocks: [
        'In mehreren Vierteln gilt für Leih-Scooter ein Parkverbot mit Ausnahmen: Dort beendest du die Fahrt nur auf einer markierten Abstellfläche, sonst lässt dich die App die Fahrt nicht beenden. Im Juni 2026 zählte traffiQ 263 solche Flächen:',
        {
          table: {
            caption: 'Parkverbotszonen und Abstellflächen in Frankfurt (traffiQ, Stand Juni 2026)',
            head: ['Gebiet', 'Abstellflächen'],
            rows: [
              ['Innenstadt innerhalb des Anlagenrings und Bahnhofsviertel', '126'],
              ['Bockenheim', '12'],
              ['Höchster Innenstadt, zwischen Main und Bahnhof (Zone neu 2026)', '12'],
              ['Berger Strasse, vom Nordend bis Bornheim (Zone neu 2026)', '35'],
              ['Einzelne Flächen im übrigen Stadtgebiet', '78'],
              ['Zusammen', '263'],
            ],
          },
        },
        'Dazu kommt die **100-Meter-Regel**: Im Umkreis von 100 m um jede Abstellfläche, auch ausserhalb der Zonen, parkst du nur auf der Fläche selbst.',
        'Laut Stadt kannst du an diesen Stellen eine Miete weder starten noch beenden:',
        {
          list: [
            'in Fussgängerzonen wie Zeil und Fressgass;',
            'auf den Mainbrücken und anderen Strassenbrücken;',
            'in Parks und Grünanlagen, auch an den Mainufern und in den Wallanlagen, und auf dem Grünstreifen am Strassenrand;',
            'in Wäldern, Natur- und Landschaftsschutzgebieten wie dem Stadtwald;',
            'auf Spielplätzen und Friedhöfen.',
          ],
        },
        'Ausserhalb der Zonen darfst du auf dem Gehweg parken, wenn mindestens 1,50 m frei bleiben.',
        {
          note: 'Lässt dich die App die Fahrt nicht beenden, stehst du neben statt auf einer Abstellfläche, in deren 100-Meter-Umkreis, auf einer Brücke oder in einer Grünanlage. Fahr zur nächsten Fläche, die die App zeigt: Solange die Fahrt läuft, zahlst du weiter.',
        },
      ],
    },
    {
      heading: 'Falsch geparkter E-Scooter in Frankfurt: Kosten und Melden',
      blocks: [
        'Behinderst du mit dem abgestellten Scooter andere, können Stadt oder Polizei nach dem Bussgeldkatalog des Bundes 20 € verlangen, gefährdest du sie, 30 €. Ab 1. März 2027 kostet unzulässiges Parken auf Geh- oder Radweg ab 55 €. Dazu kommt, was der Anbieter berechnet: Bolt verlangt laut seinen deutschen Bedingungen (gültig ab 1. Dezember 2026) 15 €, wenn der Scooter falsch steht und kein deutliches Abstellfoto da ist, und bis 100 € Abholgebühr ausserhalb des erlaubten Parkbereichs. Was Lime und Voi berechnen, steht in ihren Nutzungsbedingungen.',
        'Wie teuer schon ein paar Meter sind: Die Stadt liess einen Scooter, der in der Goethestrasse auf einem Blindenleitsystem stand, umsetzen, stellte dem Anbieter dafür 74 € in Rechnung, und das Verwaltungsgericht Frankfurt gab ihr im Juli 2024 recht.',
        'Steht dir ein Scooter im Weg, meldest du ihn in der App oder an der Hotline des Anbieters, auf scooter-melder.de oder in der Falschparker-App von Nivel, die die Stadt nutzt. Laut traffiQ ist eine Beschwerde im Schnitt nach zweieinhalb Stunden erledigt.',
      ],
    },
    {
      heading: 'E-Scooter-Regeln in Frankfurt: Alkohol und Bussgelder',
      blocks: [
        'Im Auswahlverfahren mussten die Anbieter nachweisen, wie sie gegen Verstösse wie Fahren in der Fussgängerzone, auf dem Gehweg oder zu zweit vorgehen. Gegen Fahrten unter Alkohol oder Drogen nannte traffiQ einen Reaktionstest in der App vor dem Ausleihen als mögliches Mittel.',
        '2025 zählte das Polizeipräsidium Frankfurt in seinem Gebiet, Autobahnen eingeschlossen, 487 Unfälle mit E-Scootern, fast ein Drittel aller in Hessen; Alkohol nannte es als eine der Hauptursachen.',
        'Sonst gelten die deutschen Regeln: keine Helmpflicht (ein Helm ist trotzdem ratsam), nur eine Person pro Scooter. Die wichtigsten Bussgelder:',
        {
          list: [
            '**Gehweg oder Fussgängerzone:** 15 €, ab 1. März 2027 25 €, mit Behinderung oder Gefährdung mehr.',
            '**Zu zweit:** 10 €, ab 1. März 2027 25 €.',
            '**Rote Ampel:** 60 € und ein Punkt in Flensburg. **Handy in der Hand:** 100 € und ein Punkt, ab 1. März 2027 55 €.',
            '**Alkohol:** ab 0,5 Promille 500 €, zwei Punkte und ein Monat Fahrverbot, auch fürs Auto; ab 1,1 Promille eine Straftat, der Führerschein ist dann in der Regel weg; unter 21 oder in der Probezeit 0,0 Promille. Bolt verbietet laut seinen Bedingungen (gültig ab 1. Dezember 2026) jeden Alkohol.',
          ],
        },
        'Alles Weitere, auch was sich am 1. März 2027 ändert, steht in den [E-Scooter-Regeln für Deutschland](guide:german-rules).',
      ],
    },
    {
      heading: 'E-Scooter-Verbot in U-Bahn und Strassenbahn: VGF, RMV und Call a Bike',
      blocks: [
        'Seit dem 1. Oktober 2024 verbietet die VGF wegen der Brand- und Explosionsgefahr ihrer Akkus E-Tretroller in U-Bahn und Strassenbahn. Das gilt auch für deinen eigenen Scooter; E-Bikes, E-Rollstühle und Seniorenmobile sind nicht betroffen.',
        'In S-Bahn und Regionalzügen behandelt der RMV einen eigenen E-Scooter wie ein Fahrrad: Er fährt kostenlos mit, wenn Platz ist, Rollstühle und Kinderwagen haben aber Vorrang, und einen Anspruch darauf hast du nicht. Den Akku darfst du an Bord weder ausbauen noch laden. Einen Leih-Scooter stellst du am besten vor dem Bahnhof ab und mietest am Ziel einen neuen.',
        'Lieber Fahrrad? **DB Call a Bike** hat in Frankfurt Räder, die du an seinen Stationen ausleihst und zurückgibst. Wer öfter fährt, nimmt ein Abo: Member kostet 10 € im Jahr, Member Plus 8 € im Monat mit 30 Freiminuten pro Fahrt (Stand November 2026).',
      ],
    },
    {
      heading: 'Messe, Hauptbahnhof und Flughafen: Tipps für Besucher',
      blocks: [
        '**Messe Frankfurt:** Die Hausordnung verbietet das Fahren mit E-Scootern während Veranstaltungen in den Hallen und in den Veranstaltungsbereichen im Freigelände; auf dem übrigen Gelände gilt die Strassenverkehrsordnung. Zur Buchmesse im Oktober und zu anderen grossen Messen kommst du am bequemsten mit U4 oder S-Bahn.',
        '**Hauptbahnhof:** Er liegt in der Parkverbotszone von Innenstadt und Bahnhofsviertel, dort parkst du nur auf markierten Flächen. Wo gerade Scooter von Lime, Voi und Bolt stehen, zeigt die [Live-Karte von Frankfurt](map:de:Frankfurt).',
        '**Flughafen:** Rechne an den Terminals nicht mit einem Leih-Scooter. Nimm vom Regionalbahnhof die S8 oder S9: In rund zwölf Minuten bist du am Hauptbahnhof.',
      ],
    },
    {
      heading: 'Schon gewusst? E-Scooter-Fakten aus Frankfurt',
      blocks: [
        {
          list: [
            'In Frankfurt rollten die ersten Leih-E-Scooter Hessens: Am Samstag, dem 22. Juni 2019, stellte Tier 400 Scooter an 80 Standorten auf, für 15 Cent pro Minute.',
            'Rund 10,49 Millionen Fahrten mit Leih-E-Scootern zählte die Stadt im Jahr 2025.',
            'Im «Shared Micromobility City Performance Index» von ScooP2City, einem Vergleich von 41 Städten und Regionen, kam Frankfurt 2026 auf Platz 1 in Deutschland und Platz 2 in Europa, hinter Antwerpen.',
            'Am Streiktag, dem 2. Februar 2024, als U-Bahn und Strassenbahn stillstanden, zählte allein Voi 12 000 Fahrten in Frankfurt, so viele wie sonst nur in der Hochsaison.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Warum gibt es Dott in Frankfurt nicht mehr?',
      answer: 'Dott ist im Auswahlverfahren der Stadt leer ausgegangen, ebenso Ryde und RideMovi. Seit dem 1. Juli 2026 verleihen nur noch Bolt, Lime und Voi.',
    },
    {
      question: 'Was kostet ein E-Scooter in Frankfurt pro Minute?',
      answer: 'Bei Voi im Standardtarif 0,27 € pro Minute: 2,70 € für zehn und 5,40 € für zwanzig Minuten (Stand Dezember 2026); die App zeigt die Entsperrgebühr, bevor du losfährst. Bolt nennt für Deutschland ab 0,15 € pro Minute plus eine kleine Entsperrgebühr; seinen Frankfurter Preis zeigt, wie bei Lime, die App vor dem Entsperren.',
    },
    {
      question: 'Wie viele E-Scooter gibt es in Frankfurt?',
      answer: 'Erlaubt sind höchstens 10 500 Leih-Scooter, 3500 pro Anbieter, davon je höchstens 800 in der Innenstadt. Wo gerade freie stehen, zeigt die [Live-Karte von Frankfurt](map:de:Frankfurt).',
    },
    {
      question: 'Darf ich mit dem E-Scooter über die Zeil fahren?',
      answer: 'Nein, die Zeil ist wie die Fressgass Fussgängerzone: absteigen und schieben. Fahren kostet 15 €, ab 1. März 2027 25 €, und die Polizei kontrolliert dort.',
    },
    {
      question: 'Darf ich einen E-Scooter in U-Bahn oder S-Bahn mitnehmen?',
      answer: 'In U-Bahn und Strassenbahn nicht, auch keinen eigenen: Die VGF verbietet E-Scooter dort seit dem 1. Oktober 2024. In S-Bahn und Regionalzug behandelt der RMV einen eigenen E-Scooter wie ein Fahrrad und nimmt ihn kostenlos mit, wenn Platz ist. Einen Leih-Scooter stellst du am besten vor dem Bahnhof ab.',
    },
    {
      question: 'Gibt es Leih-E-Scooter am Frankfurter Flughafen?',
      answer: 'Rechne nicht damit. Nimm die S8 oder S9, in rund zwölf Minuten bist du am Hauptbahnhof, und miete dort einen Scooter.',
    },
  ],
  sources: [
    { title: 'traffiQ: Frankfurt reguliert E-Scooter-Verleih stärker (26. Februar 2026)', url: 'https://www.traffiq.de/traffiq/medien/presse-informationen/presse-information/mehr-ordnung-und-sicherheit-frankfurt-reguliert-e-scooter-verleih-staerker.html' },
    { title: 'traffiQ: Neue Abstellflächen und Parkverbotszonen (Juni 2026, PDF)', url: 'https://www.traffiq.de/fileadmin/user_upload/pdfs/Presse/2026/traffiQ_2026-113_E-Scooter-Stellplaetze.pdf' },
    { title: 'traffiQ: E-Scooter-Stellplätze mit digitalem Kontrollsystem, Projektstart im Bahnhofsviertel (7. Juni 2024)', url: 'https://www.traffiq.de/traffiq/medien/presse-informationen/presse-information/e-scooter-stellplaetze-mit-digitalem-kontrollsystem-projektstart-im-bahnhofsviertel.html' },
    { title: 'hessenschau: Nun macht Frankfurt strengere Vorgaben (26. Februar 2026)', url: 'https://www.hessenschau.de/panorama/immer-wieder-aerger-um-e-scooter-nun-macht-frankfurt-strengere-vorgaben-v1,e-scooter-frankfurt-regeln-100.html' },
    { title: 'hessenschau: Nur noch drei E-Scooter-Verleiher in Frankfurt (Juli 2026)', url: 'https://www.hessenschau.de/wirtschaft/nur-noch-drei-e-scooter-verleiher-in-frankfurt-v2,scooter-frankfurt-verleiher-100.html' },
    { title: 'Stadt Frankfurt: Mit dem E-Scooter, häufige Fragen (Archivkopie vom 12. November 2025)', url: 'https://web.archive.org/web/20251112184555/https://frankfurt.de/themen/verkehr/e-scooter/e-scooter' },
    { title: 'Stadt Frankfurt: Grünanlagensatzung (PDF)', url: 'https://media.frag-den-staat.de/files/foi/487672/Gruenanlagensatzung.pdf' },
    { title: 'VGF: Mitnahmeverbot für E-Tretroller in U-Bahn und Strassenbahn', url: 'https://www.vgf-ffm.de/de/fahrtinfo/mitnahme-verbot-e-tretroller' },
    { title: 'RMV: Mitnahme von Fahrrädern, E-Scootern und Co.', url: 'https://www.rmv.de/c/de/tickets/regeln/tarifinformationen/mitnahme-von-fahrraedern-e-scootern-und-co' },
    { title: 'Messe Frankfurt: Hausordnung, Stand Juni 2025 (PDF)', url: 'https://eurobike.com/content/dam/messefrankfurt-fairnamic/2026/documents/de/eurobike-2026-hausordnung.pdf' },
    { title: 'Voi: Tarif und Zonen für Frankfurt (NeTEx, Stand 6. Dezember 2026)', url: 'https://api.voiapp.io/gbfs/open/v1/192/netex.xml' },
    { title: 'Bolt: E-Scooter in Deutschland', url: 'https://bolt.eu/de-de/scooters/' },
    { title: 'Bolt: Nutzungsbedingungen für E-Fahrzeuge, gültig ab 1. Dezember 2026', url: 'https://bolt.eu/de-de/legal/micromobility/tnc-e-vehicles/' },
    { title: 'DB Call a Bike: Preise', url: 'https://www.callabike.de/de/preise' },
    { title: 'Bussgeldkatalog-Verordnung (BKatV), Anlage', url: 'https://www.gesetze-im-internet.de/bkatv_2013/anlage.html' },
    { title: 'Elektrokleinstfahrzeuge-Verordnung (eKFV), § 1', url: 'https://www.gesetze-im-internet.de/ekfv/__1.html' },
    { title: 'Elektrokleinstfahrzeuge-Verordnung (eKFV), § 10', url: 'https://www.gesetze-im-internet.de/ekfv/__10.html' },
    { title: 'Verordnung zur Änderung der eKFV, der Bussgeldkatalog-Verordnung und der StVO, BGBl. 2026 I Nr. 32 (30. Januar 2026)', url: 'https://recht.bund.de/bgbl/1/2026/32/VO.html' },
    { title: 'bahnhof.de: Vom Hauptbahnhof zum Flughafen Frankfurt', url: 'https://www.bahnhof.de/en/frankfurt-main-hbf/journey-to-frankfurt-airport' },
    { title: 'Journal Frankfurt: Kontrolle auf Zeil und Fressgass (11. Juni 2026)', url: 'https://www.journal-frankfurt.de/journal_news/stadtleben-2/Kontrolle-in-Frankfurt-Polizei-stoppt-schnelle-E-Scooter-45781.html' },
    { title: 'Journal Frankfurt: Verkehrsunfallstatistik 2025 der Polizei Frankfurt (11. Juni 2026)', url: 'https://www.journal-frankfurt.de/journal_news/wohnenverkehr-153/Verkehrsunfallstatistik-Frankfurt-E-Scooter-immer-haeufiger-in-Unfaelle-verwickelt-45783.html' },
    { title: 'VG Frankfurt, 3. Juli 2024, 12 K 138/24.F (anwaltonline)', url: 'https://www.anwaltonline.com/verkehrsrecht/urteile/36770/kostenbescheid-wegen-umsetzen-von-elektro-scooter-ist-rechtmaessig' },
    { title: 'hessenschau: Erster E-Scooter-Anbieter ist in Frankfurt gestartet (22. Juni 2019)', url: 'https://www.hessenschau.de/wirtschaft/erster-e-scooter-anbieter-ist-in-frankfurt-gestartet,e-scooter-verleih-100.html' },
    { title: 'hessenschau: Studie: Frankfurt top bei E-Scootern und Leihrädern (4. Juni 2026)', url: 'https://www.hessenschau.de/wirtschaft/studie-frankfurt-top-bei-e-scootern-und-leihraedern--umland-bleibt-schwachstelle-v1,roller-frankfurt-102.html' },
    { title: 'Journal Frankfurt: E-Scooter-Boom wegen Streiks (Februar 2024)', url: 'https://www.journal-frankfurt.de/journal_news/Urbanes-Frankfurt-58/E-Scooter-in-Frankfurt-E-Scooter-Boom-in-Frankfurt-wegen-Streiks-41951.html' },
  ],
};

export default guide;
