import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'de',
  slug: 'e-scooter-herne',
  topic: 'herne',
  name: 'E-Scooter Herne: Anbieter, Preise, Parken',
  title: 'E-Scooter Herne 2026: Dott, Voi, Lime, Ryde, Parken',
  description: 'E-Scooter in Herne leihen: Dott, Voi, Lime oder Ryde, ab 18. Zehn Minuten Voi kosten 1,80 €. Wo du parkst und was in Parks, Bus, U35 und auf Crange gilt.',
  headline: 'E-Scooter Herne: Anbieter, Preise, Parkzonen und was in Bus, U35 und zur Cranger Kirmes gilt',
  lede: 'Einen E-Scooter in Herne leihst du ab 18 und ohne Führerschein bei Dott, Voi, Lime oder Ryde. Bei Voi kosten zehn Minuten 1,80 € (Stand November 2026), bei den anderen zeigt die App den Preis. Abstellen darfst du fast überall, nur nicht in Parks, an Haltestellen und in den Verbotszonen der App; an sechs Knotenpunkten wie dem Bahnhof Herne gehört der Scooter in die grün markierte Fläche. In Bus, Strassenbahn und U35 fährt er nicht mit.',
  published: '2026-11-24',
  updated: '2026-12-14',
  city: 'de:Herne',
  sections: [
    {
      heading: 'Welche E-Scooter-Anbieter gibt es in Herne?',
      blocks: [
        'Vier Anbieter vermieten E-Scooter in Herne: **Dott**, das früher Tier hiess, **Voi**, **Lime** und **Ryde** aus Norwegen. Tier, Lime und Voi nennt die Stadt auf ihrer Seite (Stand Juli 2025), dazu Bolt, das Herne aber nicht unter seinen Städten führt. Dott und Ryde führen Herne auf ihren Websites (Stand November 2026).',
        'Am Dienstag, 24. November 2026, um 22:59 Uhr zeigte die [Karte von Herne](map:de:Herne) rund 320 Dott- und 230 Voi-Scooter, die zu diesem Zeitpunkt frei waren. Von Ryde zeigte sie am selben Abend um 20:34 Uhr rund 90 Scooter nach der letzten Zählung, von Lime am Montag, 23. November, um 20:59 Uhr rund 190. Sie standen in Herne-Mitte und Sodingen wie in Wanne-Eickel, am dichtesten um den Bahnhof Herne, die Bahnhofstrasse und den Hauptbahnhof Wanne-Eickel. Seit Dezember 2026 zeigt die Karte Ryde nicht mehr; seine Scooter findest du in der Ryde-App.',
        'Gemietet wird in der App: Scooter suchen, QR-Code scannen, losfahren. Schritt für Schritt: [So mietest du einen E-Scooter](guide:how-to-rent).',
      ],
    },
    {
      heading: 'Was kostet ein E-Scooter in Herne?',
      blocks: [
        {
          table: {
            caption: 'E-Scooter-Preise in Herne (Stand November 2026)',
            head: ['Anbieter', 'Entsperren', 'Pro Minute', '10 Minuten', '20 Minuten'],
            rows: [
              ['Voi', '0,00 €', '0,18 €', '1,80 €', '3,60 €'],
            ],
          },
        },
        'Voi rechnet in Herne wie in Bochum und Witten, die bei Voi ein gemeinsames Gebiet bilden. Bei Dott, Lime und Ryde zeigt die App den Preis, bevor du entsperrst.',
        'Teuer wird Falschparken. Dott berechnet laut seinen Bedingungen (September 2025) bis zu 300 € Rückholkosten, wenn du Park- und Sperranweisungen nicht befolgst, und 50 € Verwaltungsgebühr, wenn er ein Bussgeld für dich zahlt. Ryde kann laut seinen Bedingungen bis zu 50 € verlangen, wenn du den Scooter aus seinem Gebiet bringst, das die App rot umrandet.',
      ],
    },
    {
      heading: 'E-Scooter in Herne abstellen: Verbote und Parking-Zones',
      blocks: [
        'Die Parkregeln haben Stadt und Anbieter in einer Absichtserklärung vereinbart. Abstellen darfst du im ganzen Stadtgebiet, solange du niemanden behinderst, vor allem keine Menschen im Rollstuhl, mit Rollator oder Kinderwagen: Auf dem Gehweg bleiben mindestens 90 cm frei, Radwege ganz.',
        {
          list: [
            '**Tabu** sind Grün- und Parkanlagen, Ein- und Ausfahrten, Hauseingänge, Rettungs- und Fluchtwege, Gleisbereiche und die Warteflächen von Bus und Bahn; zur Haltestelle hältst du mindestens zehn Meter Abstand.',
            '**No-Parking-Zones** legt die Stadt fest, die Apps zeigen sie. Sie decken (Stand April 2024) Volksgarten Eickel, Stadtgarten Wanne-Eickel, Behrenspark und Kunstwald Teutoburgia fast ganz ab, den Revierpark Gysenberg nur zum kleineren Teil. Das Parkverbot gilt trotzdem im ganzen Park, auch wo die App das Abstellen zulässt.',
            '**Parking-Zones** mit grüner Markierung und Piktogramm hat die Stadt an sechs Knotenpunkten von Bus und Bahn angelegt: Akademie Mont-Cenis, Auf der Wenge, Bahnhof Herne, Hölkeskampring, Schloss Strünkede und Hauptbahnhof Wanne-Eickel. Endet deine Fahrt dort, stellst du den Scooter in die Fläche.',
          ],
        },
        {
          note: 'Lässt dich die App die Fahrt nicht beenden, stehst du in einer Verbotszone, und die Miete läuft weiter. Fahr ein Stück weiter, bis die App das Abstellen erlaubt.',
        },
        'Steht ein Leih-Scooter im Weg, meldest du das dem Anbieter; die Kontaktdaten stehen laut Stadt auf dem Scooter.',
      ],
    },
    {
      heading: 'Wo darf man in Herne mit dem E-Scooter fahren? Fussgängerzone, Parks, Kanal',
      blocks: [
        'Du fährst auf dem Radweg, auch dem gemeinsamen Geh- und Radweg, dem Radfahrstreifen oder in der Fahrradstrasse und nur dort, wo es nichts davon gibt, auf der Fahrbahn. Gehwege und Fussgängerzonen wie die Bahnhofstrasse in Herne-Mitte sind tabu, dort schiebst du. Die Stadt betont, dass ein Zusatzzeichen «Radfahrer frei» eine Fläche nicht für E-Scooter öffnet, nur «Elektrokleinstfahrzeuge frei»; ab 1. März 2027 genügt bundesweit auch «Radverkehr frei», dann im Schritttempo. Auch auf Wegen am Rhein-Herne-Kanal entscheidet das Schild.',
        'In Parks gilt dasselbe: Auf Fusswegen, etwa im Stadtgarten, im Revierpark Gysenberg oder im Schlosspark Strünkede, steigst du ab und schiebst. Abstellen darfst du den Leih-Scooter in Grün- und Parkanlagen nicht.',
      ],
    },
    {
      heading: 'Bahnhof Herne, Hauptbahnhof Wanne-Eickel und die U35',
      blocks: [
        {
          list: [
            '**Bahnhof Herne:** Hier liegt eine Parking-Zone der Stadt, und hier hält die U35 der BOGESTRA, die CampusLinie: nach Norden bis Schloss Strünkede, nach Süden über Herne-Mitte nach Bochum und zur Ruhr-Universität. Auch an Schloss Strünkede und am Hölkeskampring gibt es Parking-Zones.',
            '**Hauptbahnhof Wanne-Eickel:** Auch hier markiert die Stadt eine Parking-Zone. Am Hauptbahnhof fahren Busse der HCR, der BOGESTRA und der Vestischen ab, dazu die Strassenbahnlinien 306 und 316 (HCR, November 2025).',
          ],
        },
        'In keinen dieser Busse und Bahnen darf ein E-Scooter mit: Den Leih-Scooter stellst du vorher ab.',
      ],
    },
    {
      heading: 'E-Scooter in Bus und Bahn: HCR, BOGESTRA, VRR und DB',
      blocks: [
        {
          list: [
            '**HCR:** Seit dem 1. April 2024 nimmt die Strassenbahn Herne–Castrop-Rauxel in ihren Bussen «vorerst» keine E-Scooter mit. Sie folgt einer Empfehlung des Verbands Deutscher Verkehrsunternehmen, der die Akkus für brandgefährlich hält. E-Bikes, Pedelecs, Elektro-Rollstühle und Elektromobile sind nicht betroffen.',
            '**BOGESTRA:** Seit demselben Tag sind E-Scooter auch in ihren Bussen, Strassenbahnen und in der U35 verboten (halloherne, März 2024; ADAC, November 2025). Auch die Vestische nimmt keine mit.',
            '**Regionalzug und S-Bahn:** Im VRR zählt ein «vollständig im kleinstmöglichen Packmass» zusammengeklappter E-Scooter als Handgepäck, doch jedes Verkehrsunternehmen darf ihn per Hausrecht ausschliessen, auch zusammengeklappt. Aufgeklappt gilt er als Fahrrad: im Zug nur in den gekennzeichneten Bereichen, im Bus gar nicht (Tarifhandbuch, Stand 1. Juli 2026).',
            '**ICE und IC:** Zusammengeklappt fährt ein E-Scooter kostenlos als Handgepäck mit; den Akku darfst du unterwegs weder herausnehmen noch laden.',
          ],
        },
        '**Mobilitätsgarantie NRW:** Fährt dein Bus oder Zug mindestens 20 Minuten zu spät ab oder fällt er aus, darfst du auf ein Sharing-Angebot umsteigen, auch auf einen Leih-Scooter. Erstattet werden bis zu 30 € bei geplanter Abfahrt zwischen 5 und 19:59 Uhr, sonst bis zu 60 €. Den Antrag stellst du binnen 14 Tagen beim Verkehrsunternehmen der Linie, online über mobil.nrw.',
      ],
    },
    {
      heading: 'Über die Stadtgrenze: Bochum, Gelsenkirchen, Herten und Recklinghausen',
      blocks: [
        'Wo eine Fahrt enden darf, legt jeder Anbieter mit seinem Gebiet fest. Prüf vor einer Fahrt über die Stadtgrenze in der App, ob dein Ziel noch darin liegt.',
        {
          list: [
            '**Bochum:** Vois Gebiet umfasst Bochum, Herne und Witten. Lime und Ryde fahren in beiden Städten, und Dott führt beide als Standorte; ob deine Fahrt drüben enden darf, zeigt die App. RideMovis Bochumer Gebiet reicht nicht nach Herne. Mehr im Ratgeber für [Bochum](guide:bochum).',
            '**Gelsenkirchen:** Westlich von Wanne-Eickel verbietet die Stadt Leih-Scooter laut ADAC im ganzen Stadtgebiet (November 2025). Fahr nur bis zur Grenze.',
            '**Herten und Recklinghausen:** Dott führt [Herten](map:de:Herten) und Recklinghausen nördlich der Grenze als Standorte; ob deine Fahrt dort enden darf, zeigt die App. Mehr im Ratgeber für [Recklinghausen](guide:recklinghausen).',
          ],
        },
      ],
    },
    {
      heading: 'Mit dem E-Scooter zur Cranger Kirmes',
      blocks: [
        'Die Cranger Kirmes am Rhein-Herne-Kanal ist das grösste Volksfest in Nordrhein-Westfalen. Für 2026 (6. bis 16. August) nannte die Stadt in ihrem Mobilitätskonzept vier zentrale Abstellstellen für E-Scooter:',
        {
          list: [
            'Dorstener Strasse auf Höhe Heinitzstrasse',
            'Dorstener Strasse an der Kreuzung Rathaus-/Heerstrasse',
            'Hauptstrasse auf Höhe Florastrasse',
            'Rathausstrasse auf Höhe Cranger Heide',
          ],
        },
        'Rund um den Festplatz gilt ausserdem eine eigene Abstellverbotszone der Stadt. Die Abstellstellen gab die Stadt 2024, 2025 und 2026 jeweils im Juli mit dem Verkehrskonzept bekannt. Ohne Scooter fuhren 2026 Busse von den Bahnhöfen Wanne-Eickel und Herne bis an den Festplatz.',
        '**2027** wird die Kirmes laut Veranstalter vom 5. bis 15. August laufen: am Donnerstag, 5. August, ab 14 Uhr, eröffnet wird am Freitag, 6. August. Welche Zonen dann gelten, zeigt die App.',
      ],
    },
    {
      heading: 'E-Scooter-Regeln in Herne: Alter, Helm, Alkohol, Bussgelder',
      blocks: [
        'In Herne gelten die deutschen Regeln: Einen eigenen E-Scooter fährst du ab 14 ohne Führerschein, einen Leih-Scooter laut Stadt ab 18. Einen Helm empfiehlt die Stadt, Pflicht ist er nicht. Auf einem Scooter fährt nur eine Person, bauartbedingt höchstens 20 km/h. Ein eigener Scooter braucht eine Versicherungsplakette.',
        {
          table: {
            caption: 'Bussgelder für E-Scooter-Fahrer (Regelsätze, Stand Oktober 2026)',
            head: ['Verstoss', 'Heute', 'Ab 1. März 2027'],
            rows: [
              ['Auf Gehweg oder in Fussgängerzone gefahren', '15 €, bis 30 € mit Behinderung, Gefährdung oder Schaden', '25 €, bis 40 €'],
              ['Zu zweit auf einem Scooter', '10 €', '25 €'],
              ['Rote Ampel', '60 €, 1 Punkt', 'unverändert'],
              ['Handy in der Hand', '100 €, 1 Punkt', '55 €'],
              ['Ab 0,5 Promille', '500 €, 2 Punkte, 1 Monat Fahrverbot, auch fürs Auto', 'unverändert'],
              ['Falsch abgestellt', 'behindernd 20 €, gefährdend 30 € (§ 1 StVO)', 'unzulässig auf Geh- oder Radweg: 55 €, mit Behinderung 70 €'],
            ],
          },
        },
        'Auf dem Scooter gelten die Promillegrenzen fürs Auto. Strafbar machst du dich schon ab 0,3 Promille, wenn du durch Ausfallerscheinungen auffällst, ab 1,1 Promille in jedem Fall. Unter 21 oder in der Probezeit gilt 0,0.',
        'Alles Weitere, auch was sich am 1. März 2027 ändert: [E-Scooter-Regeln für Deutschland](guide:german-rules).',
      ],
    },
    {
      heading: 'Was die Stadt Herne für Leih-Scooter regelt',
      blocks: [
        'Die Nutzungsregeln stehen in der Absichtserklärung von Stadt und Anbietern: die Parkregeln oben und die Parking-Zones. Je Anbieter nennt die Stadt höchstens 300 Scooter (Stand Juli 2025). Die No-Parking-Zones für das Stadtgebiet und rund um die Cranger Kirmes legt die Stadt selbst fest. Fragen beantwortet der Fachbereich Tiefbau und Verkehr an der Langekampstrasse 36; Beschwerden zu einem Scooter gehen an den Anbieter.',
      ],
    },
    {
      heading: 'Schon gewusst? Herne und die E-Scooter',
      blocks: [
        {
          list: [
            '**Früher als das Gesetz.** Im Mai 2019 brachte Herne mit dem Anbieter Circ rund 120 E-Scooter auf die Strasse, laut Stadt als erste in Deutschland, in einem Sonderprojekt. Bundesweit erlaubt wurden E-Scooter erst mit der Elektrokleinstfahrzeuge-Verordnung im Juni 2019.',
            '**Vier Millionen auf elf Hektar.** Zur Cranger Kirmes 2026 erwartete die Stadt über vier Millionen Besucher auf dem rund elf Hektar grossen Festplatz; am letzten Tag rechnete der Veranstalter mit rund 3,9 Millionen, die Hitze hatte für eine kleine Delle gesorgt.',
            '**Immer am ersten Freitag im August** eröffnet der Oberbürgermeister die Kirmes, mit Fassanstich und dem Ruf «Piel op no Crange!», Plattdeutsch für «Auf nach Crange!».',
            '**Das Verbot soll nicht für immer gelten.** Als die HCR das Verbot ankündigte, hoffte ihr Geschäftsführer Karsten Krüger, E-Scooter wieder mitnehmen zu können, sobald ausreichende Sicherheitsstandards vorliegen.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Welche E-Scooter-Apps kann ich in Herne nutzen?',
      answer: 'Die von Dott, Voi, Lime und Ryde, laut Stadt ab 18 und ohne Führerschein. Freie Scooter zeigt auch die [Live-Karte von Herne](map:de:Herne).',
    },
    {
      question: 'Was kosten zehn Minuten E-Scooter in Herne?',
      answer: 'Bei Voi 1,80 €: Entsperren gratis, 0,18 € pro Minute (Stand November 2026). Bei Dott, Lime und Ryde zeigt die App den Preis vor dem Entsperren.',
    },
    {
      question: 'Wo darf ich in Herne einen Leih-Scooter abstellen?',
      answer: 'Fast überall, wenn auf dem Gehweg 90 cm frei bleiben. Nicht in Parks, Einfahrten, vor Hauseingängen und näher als zehn Meter an einer Haltestelle. An sechs Knotenpunkten, etwa am Bahnhof Herne und am Hauptbahnhof Wanne-Eickel, gehört er in die grün markierte Parking-Zone.',
    },
    {
      question: 'Darf ich im Stadtgarten oder im Gysenbergpark E-Scooter fahren?',
      answer: 'Auf Fusswegen nicht: Dort schiebst du, wie auf jedem Gehweg. Fahren darfst du auf Radwegen und wo ein Schild «Elektrokleinstfahrzeuge frei» steht. Abstellen darfst du den Leih-Scooter im Park nicht.',
    },
    {
      question: 'Darf ich einen E-Scooter in den Bus oder die U35 mitnehmen?',
      answer: 'Nein. Seit dem 1. April 2024 schliessen die HCR und die BOGESTRA E-Scooter aus, auch die Vestische nimmt keine mit. In Regionalzug und S-Bahn zählt ein vollständig zusammengeklappter eigener Scooter im VRR als Handgepäck, sofern das Verkehrsunternehmen ihn nicht ausschliesst.',
    },
    {
      question: 'Kann ich mit dem Leih-Scooter nach Bochum oder Gelsenkirchen fahren?',
      answer: 'Nach Bochum mit Voi, dessen Gebiet beide Städte umfasst; bei Dott, Lime und Ryde zeigt die App, ob die Fahrt in Bochum enden darf. In Gelsenkirchen sind Leih-Scooter laut ADAC verboten (November 2025).',
    },
    {
      question: 'Wo stelle ich den E-Scooter zur Cranger Kirmes ab?',
      answer: '2026 nannte die Stadt vier Abstellstellen an Dorstener, Haupt- und Rathausstrasse; rund um den Festplatz gilt eine Abstellverbotszone. Die Kirmes 2027 läuft vom 5. bis 15. August.',
    },
  ],
  sources: [
    { title: 'Stadt Herne: E-Scooter in Herne (Stand Juli 2025)', url: 'https://www.herne.de/Wirtschaft-und-Infrastruktur/Verkehr/Vernetzte-Mobilitaet/E-Scooter-in-Herne/' },
    { title: 'Stadt Herne: 5 Jahre Stadtumbau Herne-Mitte, mit der Fussgängerzone Bahnhofstrasse (Mai 2019, PDF)', url: 'https://www.herne.de/PDF/bauen/Projekte-in-Herne/Herne-Mitte/Herne-Mitte_Zwischenbericht.pdf' },
    { title: 'Stadt Herne: E-Scooter No-Parking-Zonen (offene Daten, Stand April 2024)', url: 'https://opendata.ruhr/dataset/e-scooter-no-parking-zonen' },
    { title: 'Stadt Herne: Abstellverbotszone für E-Scooter in der Umgebung der Cranger Kirmes (offene Daten, Stand Juni 2024)', url: 'https://opendata.ruhr/dataset/abstellverbotszone-fur-e-scooter-in-der-umgebung-der-cranger-kirmes' },
    { title: 'Cranger Kirmes: Sicher zum Rummelplatz, und auch wieder zurück (29. Juli 2026, PDF)', url: 'https://cranger-kirmes.de/wp-content/uploads/2026/07/pm-cranger-kirmes-2026-busse-pkw-fahrrader-strassensperrungen-1.pdf' },
    { title: 'Cranger Kirmes: Das war Crange 2026 (16. August 2026, PDF)', url: 'https://cranger-kirmes.de/wp-content/uploads/2026/08/pm-cranger-kirmes-2026-das-war-crange-2026.pdf' },
    { title: 'Cranger Kirmes: Crange. Imma lekka, Kirmes 2027 vom 5. bis 15. August (19. November 2026, PDF)', url: 'https://cranger-kirmes.de/wp-content/uploads/2026/11/pm-crange-imma-lekka.pdf' },
    { title: 'Cranger Kirmes: Mobilitätskonzept 2025 (PDF)', url: 'https://cranger-kirmes.de/wp-content/uploads/2025/07/PM-Cranger-Kirmes-2025-Mobilitaetskonzept.pdf' },
    { title: 'Cranger Kirmes: Rund um den Verkehr 2024 (PDF)', url: 'https://cranger-kirmes.de/wp-content/uploads/2024/07/PM-Cranger-Kirmes-2024-Rund-um-den-Verkehr-1.pdf' },
    { title: 'HCR: Mitnahme von Elektro-Tretrollern in HCR-Bussen nicht mehr gestattet (ab 1. April 2024)', url: 'https://www.hcr-herne.de/pressemitteilungen/mitnahme-von-elektro-tretrollern-in-hcr-bussen-nicht-mehr-gestattet/' },
    { title: 'HCR: Veränderte Busabfahrten am Wanne-Eickel Hbf, Busse statt Bahnen auf den Linien 306 und 316 (November 2025)', url: 'https://www.hcr-herne.de/pressemitteilungen/bauarbeiten-sorgen-fuer-veraenderte-busabfahrten-am-wanne-eickel-hbf-und-busse-statt-bahnen-auf-den-linien-306-und-316/' },
    { title: 'halloherne.de: Bogestra verbannt E-Scooter aus Bus und Bahn (18. März 2024)', url: 'https://www.halloherne.de/artikel/bogestra-verbannt-e-scooter-aus-bus-und-bahn-67418' },
    { title: 'halloherne.de: U35-Aufzug verzögert sich weiter (21. November 2026)', url: 'https://www.halloherne.de/artikel/u35-aufzug-verzoegert-sich-weiter-82863' },
    { title: 'BOGESTRA: Ab 12.10. wieder Halt an U35-Station Ruhr-Universität (9. Oktober 2026)', url: 'https://www.bogestra.de/unternehmen/alle-news/news-details/weiter-kein-halt-an-u35-station-ruhr-universitaet' },
    { title: 'ADAC: E-Scooter im Nahverkehr, wo die Mitnahme verboten ist (17. November 2025)', url: 'https://www.adac.de/news/verkehr-e-scooter-mitnahmeverbot-nahverkehr/' },
    { title: 'Vestische: Mitnahme', url: 'https://www.vestische.de/mitnahme' },
    { title: 'VRR: Handbuch Tarif und Vertrieb (Stand 1. Juli 2026, PDF)', url: 'https://www.vrr.de/fileadmin/user_upload/pdf/service/downloads/Tarifhandbuch/VRR_Handbuch_2026.pdf' },
    { title: 'Deutsche Bahn: Mitnahme von E-Tretrollern und E-Scootern', url: 'https://www.bahn.de/faq/15was-muss-ich-bei-der-mitnahme-meines-e-tretrollers-oder-e-scooter-beachten' },
    { title: 'mobil.nrw: Mobilitätsgarantie NRW', url: 'https://www.mobil.nrw/fahren/mobigarantie.html' },
    { title: 'Voi: Tarif und Zonen für Bochum, Herne und Witten in den offenen Daten (NeTEx)', url: 'https://api.voiapp.io/gbfs/open/v1/301/netex.xml' },
    { title: 'Dott: Unsere Standorte', url: 'https://ridedott.com/de/unsere-standorte/' },
    { title: 'Dott: Allgemeine Geschäftsbedingungen Deutschland (23. September 2025)', url: 'https://ridedott.com/de/allgemeine/deutschland/' },
    { title: 'Ryde: Standorte', url: 'https://www.ryde-technology.com/Locations' },
    { title: 'Ryde: Nutzungsbedingungen Deutschland', url: 'https://www.ryde-technology.com/terms-conditions-germany' },
    { title: 'Bolt: Städte', url: 'https://bolt.eu/de-de/cities/' },
    { title: 'Gesetze im Internet: Elektrokleinstfahrzeuge-Verordnung (eKFV)', url: 'https://www.gesetze-im-internet.de/ekfv/BJNR075610019.html' },
    { title: 'Gesetze im Internet: Bussgeldkatalog-Verordnung, Anlage', url: 'https://www.gesetze-im-internet.de/bkatv_2013/anlage.html' },
    { title: 'Kraftfahrt-Bundesamt: Tatbestandskatalog (Stand 8. Oktober 2026)', url: 'https://www.kba.de/DE/Themen/ZentraleRegister/FAER/BT_KAT_OWI/btkat_node.html' },
  ],
};

export default guide;
