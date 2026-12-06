import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'en',
  slug: 'e-scooters-vienna',
  topic: 'vienna',
  name: 'Renting an e-scooter in Vienna',
  title: 'E-scooters Vienna 2026: Voi, Lime, parking, U-Bahn rules',
  description: 'E-scooters in Vienna: Voi and Lime, Voi at €1 plus €0.30 a minute, the red parking bays, the no-ride zones, the U-Bahn hours and Austria’s 2026 rules.',
  headline: 'E-scooters in Vienna: Voi and Lime, red parking bays, no-ride zones and the U-Bahn hours',
  lede: 'To rent an e-scooter in Vienna, use the Voi or Lime app: the city grants concessions to two operators only, and Lime’s and Voi’s run until mid-2027. Voi charges €1 to unlock and €0.30 a minute (as of 6 December 2026), so ten minutes cost €4. You ride as a cyclist would, on the cycle path or the road, never along the pavement; within 100 metres of one of the city’s red-marked bays, you may end the ride only on the bay. Since 1 May 2026 Austria has required a helmet under 16 and set a 0.5 ‰ limit for e-scooters. Since 1 September 2026 Wiener Linien has carried e-scooters on the U-Bahn only off-peak, and not at all on trams and buses.',
  published: '2026-12-06',
  updated: '2026-12-06',
  city: 'at:Wien',
  sections: [
    {
      heading: 'Which e-scooter apps work in Vienna?',
      blocks: [
        'Under Vienna’s E-Scooter Ordinance, in force since 1 July 2023, every operator needs a concession from the city for up to three years. The 2023 tender went to Bird, Lime, Link and Voi; today **Lime** and **Voi** hold the concessions, and the city caps their fleets at about 4,200 scooters; in 2019 nine operators ran about 9,000.',
        'Because these concessions end in mid-2027, the city opened a Europe-wide tender on 28 October 2026: again at most two operators and about 4,200 scooters, for three years plus two optional one-year extensions. Bids score points for technical parking locks, for stopping two people riding one scooter and riding on the pavement, and for using bike racks as little as possible.',
        'The [Vienna map](map:at:Wien) shows the scooters of Voi and Lime. Dott doesn’t rent scooters in Vienna; it runs in [Mödling](map:at:Mödling), south of the city. According to Autorevue you must be 18 to rent in Vienna. First time? Read [how to rent an e-scooter](guide:how-to-rent).',
      ],
    },
    {
      heading: 'How much does an e-scooter cost in Vienna?',
      blocks: [
        {
          table: {
            caption: 'E-scooter prices in Vienna (standard rates, as of 6 December 2026)',
            head: ['Operator', 'Unlock', 'Per minute', '10 minutes', '20 minutes'],
            rows: [
              ['Voi', '€1.00', '€0.30', '€4.00', '€7.00'],
              ['Lime', 'In the app', 'In the app', 'In the app', 'In the app'],
            ],
          },
        },
        'Autorevue reports that Voi sells day tickets and subscriptions and Lime minute packs and a subscription, and that **Lime Access** gives holders of the Mobilpass, the city’s pass for people on low incomes, a permanent 50% discount.',
      ],
    },
    {
      heading: 'Where you can ride, and Vienna’s no-ride zones',
      blocks: [
        'Since **1 May 2026**, § 68a of Austria’s Road Traffic Act (StVO) has covered e-scooters of up to 600 W and 25 km/h, and their riders follow the rules for cyclists. Where there is a cycle path or cycle lane, you must use it; otherwise ride on the road. Riding along the pavement (“Gehsteig”) or a footpath is banned, and so is riding over a zebra crossing (“Schutzweg”): push the scooter across.',
        'You may enter a pedestrian zone only where cycling is allowed there, and then at walking pace; the same pace applies in a residential street (“Wohnstraße”). In a shared space (“Begegnungszone”) the limit is 20 km/h unless signs allow 30, and you must neither endanger nor hinder people on foot. On a rental scooter, the city enforces its zones through the apps:',
        {
          table: {
            caption: 'Zones for rental e-scooters in Vienna (City of Vienna, December 2026)',
            head: ['Zone', 'What the scooter does', 'Examples'],
            rows: [
              ['No riding, no parking', 'Won’t ride in, and the ride can’t end there', 'Parks such as the Stadtpark; council estates; the pedestrian zones of Stephansplatz, Graben and Kärntner Straße; markets such as the Naschmarkt; the AKH hospital; the Würstelprater'],
              ['Walking pace', 'Slows to walking pace', 'Residential streets; pedestrian zones open to cycling, such as Praterstern and the middle of Mariahilfer Straße'],
              ['20 km/h', 'Limited to 20 km/h', 'Shared spaces such as parts of Mariahilfer Straße, Neubaugasse, Rotenturmstraße, Herrengasse and Landstraßer Hauptstraße'],
            ],
          },
        },
        'The zones change (on 29 October 2026 Margareten closed four more parks and two housing estates to rental scooters); your app shows the current ones.',
        '**Palace gardens:** the park rules of Schönbrunn, the Belvedere gardens and the Augarten forbid riding or parking any vehicle on their paths. End your ride before the gate; Schönbrunn has a bay on the Schönbrunner Schlossbrücke.',
      ],
    },
    {
      heading: 'Parking: red bays, the 100-metre rule and the parking lane',
      blocks: [
        'Under § 4 of the E-Scooter Ordinance, a rental scooter is parked in this order:',
        {
          steps: [
            '**On a bay (“Abstellfläche”):** marked in red, with room for 8 to 10 scooters, often near a WienMobil station; the city has set up about 400. Within **100 metres** of a bay you may park only on it, not even in nearby bike racks.',
            '**In the parking lane (“Parkspur”):** further from a bay, at the edge of the road, so that the scooter can’t fall over or block traffic.',
            '**On the pavement:** only where it is at least **4 metres** wide, on the road side and at a right angle to the kerb.',
          ],
        },
        'Never park in a public park (except in its bike racks) or on the guidance strips for blind people. Five no-parking zones allow only their own bays: around the State Opera; the pedestrian zones of Stephansplatz, Graben and Kärntner Straße; the Rathausplatz; in front of the Albertina; and in front of the Upper Belvedere.',
        { note: 'In a no-parking zone the app won’t end your ride, and the minutes keep running. Plan your stop at a bay.' },
        'Parking wardens (MA 67) check. The operator must move a badly parked scooter within **15 minutes** and faces a €50 fine for each one; the city may also remove it and keep it for eight weeks. What the operator charges you for a breach is in its terms. Every rental scooter has a number plate: report one in the way in the **Sag’s Wien** app.',
      ],
    },
    {
      heading: 'Austria’s e-scooter rules and fines',
      blocks: [
        'The StVO amendment BGBl. I Nr. 17/2026 moved the e-scooter rules from § 88b to § 68a on **1 May 2026**:',
        {
          table: {
            caption: 'E-scooter rules in Austria (StVO, as of 6 December 2026)',
            head: ['Rule', 'What applies', 'Law'],
            rows: [
              ['Age', 'Under 12 only supervised by someone aged 16 or over, or with a cycling licence (“Radfahrausweis”)', '§ 68a(4)'],
              ['Helmet', 'Compulsory under 16; whoever supervises a child under 12 must make them wear it', '§ 68a(7)'],
              ['Alcohol', 'Below 0.5 ‰ in the blood (0.25 mg/l in the breath); 0.8 ‰ before May 2026', '§ 68a(3)'],
              ['Passengers, loads', 'No passenger, no trailer, no bags on the handlebars; only a small container for a helmet or small items', '§ 68a(2)'],
              ['Phone', 'Calls only hands-free', '§ 68(3)(e) with § 68a(1)'],
              ['Equipment', 'Brakes, bell, reflectors, indicators on the handlebar ends, lights in the dark', '§ 68a(5)'],
            ],
          },
        },
        'The police can fine you on the spot (“Organmandat”) up to **€90** (§ 50 VStG). Otherwise most breaches, including riding with 0.5 to 0.8 ‰, cost up to **€726** (§ 99(3)(a) StVO). From 0.8 ‰ you count as impaired: €800–3,700; from 1.2 ‰, €1,200–4,400; from 1.6 ‰, or if you refuse the test, €1,600–5,900 (§ 99).',
        'Coming from Germany? There you may ride from 14 and no law requires a helmet: see the [German e-scooter rules](guide:german-rules).',
      ],
    },
    {
      heading: 'U-Bahn, trams, buses and ÖBB trains',
      blocks: [
        'Since **1 September 2026**, Wiener Linien has applied its bicycle rules to e-scooters:',
        {
          list: [
            '**U-Bahn:** off-peak only: Monday to Friday 09:00–15:00 and from 18:30 to the end of service, and all day at weekends and on public holidays. At most two bikes or e-scooters per door area; wheelchairs and prams go first.',
            '**Trams and buses:** no e-scooters, even folded. Kick scooters without a motor may travel folded at any time.',
            '**In stations:** push the scooter, and keep it off the escalators.',
            '**Fine:** €50, for example for an e-scooter on a tram.',
          ],
        },
        'Arriving on a rental scooter? End the ride on a bay outside the station.',
        '**ÖBB trains**, the S-Bahn included: a folded scooter of up to 90 × 60 × 40 cm travels free on every train, and one of up to 110 × 80 × 40 cm in regional trains’ multipurpose areas and the marked racks of Railjet and Railjet Express; bigger ones count as bicycles. Fold it before boarding, never stow it above the seats, and don’t charge its battery on board.',
      ],
    },
    {
      heading: 'Did you know?',
      blocks: [
        {
          list: [
            '**Fines on operators fell by almost 97%.** After the 2023 rules took effect, the city fined operators between 2,500 and 7,200 times a month; in 2026 it was about 120 times a month, and about 54,000 times in all since June 2023.',
            '**Two caps for the centre.** The ordinance allows at most 500 rental scooters and dockless bikes together in the 1st district and 1,500 in districts 2 to 9 and 20; the city’s rules page speaks of 250 scooters in the centre, instead of up to 2,500 before, and 750 in the inner districts.',
            '**The city can trace every rental scooter.** A digital dashboard shows the GPS position of each one at any time, and afterwards too, so the city can fine operators for badly parked scooters.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Which e-scooter apps work in Vienna?',
      answer: 'Voi and Lime, whose concessions run until mid-2027; the tender for the next ones again admits at most two operators. See their scooters on the [Vienna map](map:at:Wien).',
    },
    {
      question: 'How much does an e-scooter cost in Vienna?',
      answer: 'Voi charges €1 to unlock and €0.30 a minute, so 10 minutes cost €4 and 20 minutes €7 (as of 6 December 2026). Lime shows its price in the app before you unlock; with a Mobilpass, Lime Access gives 50% off.',
    },
    {
      question: 'Do I need a helmet on an e-scooter in Vienna?',
      answer: 'Only if you are under 16: that has been the law across Austria since 1 May 2026 (§ 68a(7) StVO). From 16 a helmet is your choice.',
    },
    {
      question: 'Can I take an e-scooter on the U-Bahn, trams or buses?',
      answer: 'On the U-Bahn only off-peak: Monday to Friday 09:00–15:00 and from 18:30, and all day at weekends and on holidays. Trams and buses take no e-scooters, even folded; a breach costs €50. ÖBB trains carry a folded scooter of up to 90 × 60 × 40 cm free.',
    },
    {
      question: 'Where can I park a rental e-scooter in Vienna?',
      answer: 'On a red-marked bay; within 100 metres of one, nowhere else. Further away, in the parking lane, or on a pavement at least 4 metres wide, at a right angle to the kerb. Never in a park, except in its bike racks.',
    },
  ],
  sources: [
    { title: 'RIS: Road Traffic Act (StVO 1960), §§ 5, 68, 68a, 76c, 99 and 103, current version (German)', url: 'https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10011336' },
    { title: 'RIS: Administrative Penal Act (VStG), § 50, current version (German)', url: 'https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10005770&Paragraf=50' },
    { title: 'BMIMI: StVO reform passed by the National Council (25 March 2026, German)', url: 'https://www.bmimi.gv.at/service/presse/hanke/2026/0325-stvo.html' },
    { title: 'BMIMI: New rules for e-scooters, e-mopeds and e-bikes (German)', url: 'https://www.bmimi.gv.at/service/einfach-erklaert/verkehr/e-scooter_e-mopeds_e-bikes.html' },
    { title: 'RIS: City of Vienna E-Scooter Ordinance, as amended by ABl. 2025/19 (PDF, German)', url: 'https://www.ris.bka.gv.at/Dokumente/Gemeinderecht/GEMRE_WI_90101_W500_400_2025/GEMRE_WI_90101_W500_400_2025.pdf' },
    { title: 'City of Vienna: Rules for e-scooters (updated 1 October 2026, German)', url: 'https://www.wien.gv.at/verkehr/scooter-roller-regeln' },
    { title: 'City of Vienna: New tender for the rental e-scooter concessions (OTS, 28 October 2026, German)', url: 'https://www.ots.at/presseaussendung/OTS_20261028_OTS0011/stadt-wien-neuausschreibung-der-leih-e-scooter-konzessionen' },
    { title: 'MeinBezirk: Vienna re-tenders the rental e-scooter concessions from mid-2027 (German)', url: 'https://www.meinbezirk.at/wien/c-wirtschaft/stadt-wien-schreibt-konzessionen-fuer-leih-e-scooter-neu-aus_a8980494' },
    { title: 'City of Vienna press service: Concessions awarded to four operators (21 June 2023, German)', url: 'https://presse.wien.gv.at/presse/2023/06/21/sima-pipal-leixner-verwaltungsgericht-bestaetigt-stadt-wien-vergabe-der-scooter-konzessionen-an-vier-betreiber' },
    { title: 'VOL.AT: Margareten introduces six new no-parking zones for rental scooters (29 October 2026)', url: 'https://www.vol.at/margareten-introduces-six-new-no-parking-zones-for-rental-scooters/10597253' },
    { title: 'City of Vienna Open Data: Zones for rental e-scooters', url: 'https://data.wien.gv.at/daten/geo?service=WFS&request=GetFeature&version=1.1.0&typeName=ogdwien:ESCOOTPARKVERBOGD&srsName=EPSG:4326&outputFormat=json' },
    { title: 'City of Vienna Open Data: Parking bays for rental e-scooters', url: 'https://data.wien.gv.at/daten/geo?service=WFS&request=GetFeature&version=1.1.0&typeName=ogdwien:SCOOTERABSTELLOGD&srsName=EPSG:4326&outputFormat=json' },
    { title: 'Voi: Vienna tariff in its open data (NeTEx)', url: 'https://api.voiapp.io/gbfs/open/v1/317/netex.xml' },
    { title: 'Autorevue: E-scooters in Vienna, operators and prices compared (German)', url: 'https://www.autorevue.at/ratgeber/e-scooter-wien-vergleich' },
    { title: 'Federal Gardens: Schönbrunn park rules (PDF, German and English)', url: 'https://www.bundesgaerten.at/dam/jcr:52ea76ae-8d3a-451c-973d-cd27a0923f4c/Sch%C3%B6nbrunn_Parkordnung.pdf' },
    { title: 'Federal Gardens: Belvedere park rules (PDF, German)', url: 'https://www.bundesgaerten.at/dam/jcr:40067720-b549-4c10-8274-70e3bfac58ae/Belvedere_Parkordnung.pdf' },
    { title: 'Federal Gardens: Augarten park rules (PDF, German)', url: 'https://www.bundesgaerten.at/dam/jcr:7def3e7e-b1e0-407a-a88c-dcb5b75c7160/Augarten_Parkordnung.pdf' },
    { title: 'Wiener Linien: New rules for e-scooters on public transport from 1 September 2026 (German)', url: 'https://www.wienerlinien.at/news/e-scooter-befoerderungsbedingungen-neu-ab-september-2026' },
    { title: 'City of Vienna press service: Wiener Linien restrict e-scooters (30 August 2026, German)', url: 'https://presse.wien.gv.at/presse/2026/08/30/mehr-platz-in-den-oeffis-wiener-linien-schraenken-die-mitnahme-von-e-scootern-ein' },
    { title: 'ÖBB: Handbook for travelling with ÖBB in Austria, A.4.1.1.3 (German)', url: 'https://www.oebb.at/static/tarife/de/handbuch_fuer_reisen_mit_den_oebb_in_oesterreich/index.html' },
  ],
};

export default guide;
