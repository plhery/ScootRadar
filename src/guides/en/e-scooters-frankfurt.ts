import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'en',
  slug: 'e-scooters-frankfurt',
  topic: 'frankfurt',
  name: 'Renting an e-scooter in Frankfurt',
  title: 'E-scooters Frankfurt 2026: apps, prices, parking, VGF ban',
  description: 'E-scooters in Frankfurt: Bolt, Lime and Voi since July 2026, Voi at €0.27 a minute, the 263 parking bays, the Zeil, the parks and the U-Bahn ban.',
  headline: 'E-scooters in Frankfurt: three apps, 263 parking bays and the U-Bahn ban',
  lede: 'To rent an e-scooter in Frankfurt, use the Bolt, Lime or Voi app: since 1 July 2026 they are the only three the city allows. Voi charges €0.27 a minute (as of December 2026), €2.70 for ten minutes, and the app shows the unlock fee before you ride. In the city centre, the Bahnhofsviertel, Bockenheim, Höchst and along Berger Strasse you can end a ride only on a marked bay. The Zeil and the parks are off limits for riding, and VGF bans e-scooters from its U-Bahn trains and trams.',
  published: '2026-12-05',
  updated: '2026-12-24',
  city: 'de:Frankfurt',
  sections: [
    {
      heading: 'Which e-scooter apps work in Frankfurt?',
      blocks: [
        'Renting out e-scooters on Frankfurt’s streets needs a special-use permit from the city. Since **1 July 2026** it has gone to three operators only, chosen on how they handle parking, riding safety and complaints: **Bolt**, **Lime** and **Voi**. Together they may put out at most **10,500 scooters**, down from 12,000: up to 3,500 each, and 2,400 in all in the central city area, split equally. Dott, Ryde and RideMovi, which also rented scooters here until June 2026, no longer offer any in Frankfurt.',
        'German law lets you ride from 14 without a licence, but Bolt’s terms rent only to over-18s; Lime and Voi show their own rules in the app. The [Frankfurt map](map:de:Frankfurt) shows the scooters of all three. First time? Read [how to rent an e-scooter](guide:how-to-rent).',
      ],
    },
    {
      heading: 'How much does an e-scooter cost in Frankfurt?',
      blocks: [
        {
          table: {
            caption: 'E-scooter prices in Frankfurt (standard rates, as of December 2026)',
            head: ['Operator', 'Unlock', 'Per minute', '10 minutes', '20 minutes'],
            rows: [
              ['Voi', 'In the app', '€0.27', '€2.70 plus unlocking', '€5.40 plus unlocking'],
              ['Bolt (all of Germany)', 'Small fee', 'From €0.15, varies by location', 'In the app', 'In the app'],
              ['Lime', 'In the app', 'In the app', 'In the app', 'In the app'],
            ],
          },
        },
        'The app shows the final price before you unlock. If you ride often, Bolt sells weekly and monthly passes and unlimited unlocks from €0.99 a month (prices for all of Germany).',
      ],
    },
    {
      heading: 'Where to park: Frankfurt’s 263 bays and no-parking zones',
      blocks: [
        'Frankfurt builds marked parking bays for shared scooters, and within **100 metres** of each one you may not leave a scooter anywhere but on the bay: the app won’t end your ride. Where the bays sit close together, whole districts become no-parking zones. In June 2026 traffiQ counted **263** bays:',
        {
          table: {
            caption: 'No-parking zones and bays for shared e-scooters in Frankfurt (traffiQ, June 2026)',
            head: ['Area', 'Bays'],
            rows: [
              ['City centre inside the Anlagenring, and the Bahnhofsviertel', '126'],
              ['Berger Strasse, from the Nordend into Bornheim (new in 2026)', '35'],
              ['Bockenheim', '12'],
              ['Höchst town centre, between the Main and the station (new in 2026)', '12'],
              ['Single bays elsewhere in the city, each with its 100 m circle', '78'],
              ['Total', '263'],
            ],
          },
        },
        'The city plans bays and no-parking zones across the whole of Frankfurt by 2029, so expect more.',
        {
          note: 'If the app won’t end your ride, you are beside a bay rather than on it, inside a bay’s 100-metre circle or in a no-parking zone. Ride to the nearest bay the app shows: the minutes keep running until the ride ends.',
        },
        '**What bad parking costs.** If your scooter obstructs people, the standard fine is €20, or €30 if it endangers them; from 1 March 2027, parking on a pavement or cycle path where it isn’t allowed costs €55. Bolt’s terms add **€15** if you park badly without a clear end-of-ride photo, and up to **€100** to fetch a scooter left outside the parking area. The city charges too: it billed an operator **€74** for moving one scooter left on the tactile paving for blind people in Goethestrasse, and the Frankfurt administrative court upheld the bill in July 2024.',
        'A scooter in your way? Report it in Nivel’s free Falschparker app: the report goes to the operator and to traffiQ, the city’s transport company, which says operators fix complaints in two and a half hours on average.',
      ],
    },
    {
      heading: 'Where you can ride: the Zeil, the parks and the Messe',
      blocks: [
        'Ride on cycle paths and cycle lanes wherever there are any; only where there are none may you take the road. Pavements and pedestrian zones are off limits unless a sign allows e-scooters.',
        {
          list: [
            '**Zeil and Fressgass:** both are pedestrian zones, so get off and push. In one four-hour check on a Tuesday in June 2026, city police caught 25 riders of e-scooters and other electric vehicles there, and fine proceedings followed.',
            '**Parks, the Wallanlagen and the Main riverbanks:** the city’s rules for its green spaces (Grünanlagensatzung) ban riding, parking or even pushing a motor vehicle in 45 parks, the Wallanlagen around the city centre and along both banks of the Main. In German law an e-scooter is a motor vehicle, and a breach can cost €5 to €1,000.',
            '**Messe Frankfurt:** the fairground’s house rules ban riding e-scooters in the halls and the outdoor event areas while a fair is on.',
          ],
        },
        'In 2025 Frankfurt police counted 487 crashes involving e-scooters in their area, almost a third of all those in Hesse, with 294 people hurt. Alcohol, riding where you may not, two on one scooter and red lights are among the causes they name.',
      ],
    },
    {
      heading: 'E-scooter fines in Frankfurt, now and from 1 March 2027',
      blocks: [
        'Frankfurt follows the German rules. A federal regulation of January 2026 (BGBl. 2026 I Nr. 32) brings e-scooters closer to bicycles on **1 March 2027** and changes several fines:',
        {
          table: {
            caption: 'E-scooter fines in Germany (standard amounts, as of December 2026)',
            head: ['Offence', 'Fine today', 'From 1 March 2027'],
            rows: [
              ['Riding on the pavement or in a pedestrian zone', '€15, up to €30 with obstruction, danger or damage', '€25, up to €40'],
              ['Carrying a passenger', 'Banned: €10', '€25'],
              ['Running a red light', '€60, or €100 if red for over a second', 'Unchanged'],
              ['Phone in your hand', '€100', '€55, as for cyclists'],
              ['0.5 ‰ alcohol or 3.5 ng/ml THC', '€500 and a one-month driving ban', 'Unchanged'],
            ],
          },
        },
        'The alcohol and cannabis limits are those for car drivers, and zero if you are under 21 or on a probationary licence (€250). Bolt’s terms ban any alcohol at all. More in [e-scooter rules in Germany](guide:german-rules).',
      ],
    },
    {
      heading: 'U-Bahn, S-Bahn, the airport and Call a Bike',
      blocks: [
        {
          list: [
            '**U-Bahn and trams:** since 1 October 2024, VGF, which runs them, has banned e-scooters because of the fire risk from their batteries, following a recommendation of the German transport companies’ association (VDV). E-bikes, electric wheelchairs and mobility scooters may still travel.',
            '**S-Bahn and regional trains:** RMV treats your own e-scooter like a bicycle. It travels free when there’s room, but wheelchairs and prams come first and you have no right to take it; you may not remove or charge the battery on board. With a rental, end the ride outside the station and rent another at the other end.',
            '**Frankfurt Airport:** don’t plan on finding a scooter at the terminals. The S8 and S9 run from the airport’s regional station to the Hauptbahnhof in about 12 minutes; rent in town.',
            '**DB Call a Bike:** Deutsche Bahn’s bikes, which you return to a Call a Bike station, are in Frankfurt and also in Offenbach, Darmstadt and Eschborn. Member costs €10 a year, Member Plus €8 a month with 30 free minutes per ride, and VGF season-ticket holders get a discount.',
          ],
        },
      ],
    },
    {
      heading: 'Did you know?',
      blocks: [
        {
          list: [
            '**Hesse’s first:** on Saturday 22 June 2019 Tier put out Hesse’s first rental e-scooters in Frankfurt, 400 of them at 80 places, at 15 cents a minute.',
            '**10.49 million rides:** that’s about how many trips rental e-scooters made in Frankfurt in 2025, the city says.',
            '**Top in Germany:** a 2026 study by the ScooP2City research project, comparing shared scooters and bikes in 41 European cities and regions, ranked Frankfurt first in Germany and second in Europe, behind Antwerp.',
            '**Strike day:** when a Verdi strike stopped the U-Bahn and trams on 2 February 2024, Voi counted 12,000 rides in Frankfurt, a number it normally reaches only in high season.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Which e-scooter apps work in Frankfurt?',
      answer: 'Bolt, Lime and Voi, the only three operators the city has allowed since 1 July 2026. Dott, Ryde and RideMovi no longer rent scooters in Frankfurt.',
    },
    {
      question: 'How much does an e-scooter cost in Frankfurt?',
      answer: 'Voi charges €0.27 a minute, €2.70 for ten minutes (as of December 2026); the app shows the unlock fee before you ride. Bolt advertises from €0.15 a minute plus an unlock fee, a from-price for all of Germany. Check Lime’s price in its app before you unlock.',
    },
    {
      question: 'Why won’t the app let me end my ride in Frankfurt?',
      answer: 'In the city centre, the Bahnhofsviertel, Bockenheim, Höchst and along Berger Strasse, and within 100 metres of any of the city’s marked bays, you can end a ride only on a bay. Ride to the nearest one the app shows: you pay until the ride ends.',
    },
    {
      question: 'Can I ride an e-scooter on the Zeil or by the Main?',
      answer: 'Not on the Zeil or the Fressgass: both are pedestrian zones, and city police check there. Along the Main riverbanks, in the Wallanlagen and in the city’s parks, the green-space rules ban riding, parking and even pushing an e-scooter.',
    },
    {
      question: 'Can I take an e-scooter on the Frankfurt U-Bahn or S-Bahn?',
      answer: 'Not on the U-Bahn or trams: VGF has banned e-scooters there since 1 October 2024. On the S-Bahn and regional trains, RMV carries your own e-scooter free like a bicycle when there’s room. With a rental, end the ride before the station.',
    },
    {
      question: 'Can I rent an e-scooter at Frankfurt Airport?',
      answer: 'Don’t count on it. Take the S8 or S9 to the Hauptbahnhof, about 12 minutes, and rent one in town.',
    },
  ],
  sources: [
    { title: 'Kraftfahrt-Bundesamt: Bundeseinheitlicher Tatbestandskatalog, no. 608000, carrying a passenger on an e-scooter, €10 (database of 8 October 2026, German)', url: 'https://www.kba.de/DE/Themen/ZentraleRegister/FAER/BT_KAT_OWI/btkat_node.html' },
    { title: 'City of Frankfurt and traffiQ: Frankfurt regulates e-scooter rental more strictly, 26 February 2026 (German)', url: 'https://www.traffiq.de/traffiq/medien/presse-informationen/presse-information/mehr-ordnung-und-sicherheit-frankfurt-reguliert-e-scooter-verleih-staerker.html' },
    { title: 'traffiQ: new bays and no-parking zones in Höchst and on Berger Strasse, 18 June 2026 (PDF, German)', url: 'https://www.traffiq.de/fileadmin/user_upload/pdfs/Presse/2026/traffiQ_2026-113_E-Scooter-Stellplaetze.pdf' },
    { title: 'hessenschau: only three e-scooter operators left in Frankfurt, 2 July 2026 (German)', url: 'https://www.hessenschau.de/wirtschaft/nur-noch-drei-e-scooter-verleiher-in-frankfurt-v2,scooter-frankfurt-verleiher-100.html' },
    { title: 'Voi: Frankfurt tariff in its open data (NeTEx)', url: 'https://api.voiapp.io/gbfs/open/v1/192/netex.xml' },
    { title: 'Bolt: e-scooters in Germany (German)', url: 'https://bolt.eu/de-de/scooters/' },
    { title: 'Bolt: terms for e-vehicles in Germany, from 1 December 2026 (German)', url: 'https://bolt.eu/de-de/legal/micromobility/tnc-e-vehicles/' },
    { title: 'VG Frankfurt, 3 July 2024, 12 K 138/24.F: cost of moving an e-scooter upheld (anwaltonline, German)', url: 'https://www.anwaltonline.com/verkehrsrecht/urteile/36770/kostenbescheid-wegen-umsetzen-von-elektro-scooter-ist-rechtmaessig' },
    { title: 'Journal Frankfurt: police check e-scooters on the Zeil and Fressgass, 11 June 2026 (German)', url: 'https://www.journal-frankfurt.de/journal_news/stadtleben-2/Kontrolle-in-Frankfurt-Polizei-stoppt-schnelle-E-Scooter-45781.html' },
    { title: 'City of Frankfurt: Grünanlagensatzung, rules for green spaces (PDF, German)', url: 'https://media.frag-den-staat.de/files/foi/487672/Gruenanlagensatzung.pdf' },
    { title: 'Messe Frankfurt: house rules, June 2025 (PDF, German)', url: 'https://eurobike.com/content/dam/messefrankfurt-fairnamic/2026/documents/de/eurobike-2026-hausordnung.pdf' },
    { title: 'Journal Frankfurt: Frankfurt police road accident statistics 2025, 11 June 2026 (German)', url: 'https://www.journal-frankfurt.de/journal_news/wohnenverkehr-153/Verkehrsunfallstatistik-Frankfurt-E-Scooter-immer-haeufiger-in-Unfaelle-verwickelt-45783.html' },
    { title: 'Elektrokleinstfahrzeuge-Verordnung (eKFV) § 1: e-scooters are motor vehicles', url: 'https://www.gesetze-im-internet.de/ekfv/__1.html' },
    { title: 'Elektrokleinstfahrzeuge-Verordnung (eKFV) § 8: no passengers', url: 'https://www.gesetze-im-internet.de/ekfv/__8.html' },
    { title: 'Elektrokleinstfahrzeuge-Verordnung (eKFV) § 10: where e-scooters may ride', url: 'https://www.gesetze-im-internet.de/ekfv/__10.html' },
    { title: 'Bussgeldkatalog-Verordnung (BKatV), Anlage', url: 'https://www.gesetze-im-internet.de/bkatv_2013/anlage.html' },
    { title: 'Bundesgesetzblatt 2026 I Nr. 32: amendment of the eKFV and other road traffic rules', url: 'https://www.recht.bund.de/bgbl/1/2026/32/VO.html' },
    { title: 'VGF: ban on e-scooters in U-Bahn trains and trams (German)', url: 'https://www.vgf-ffm.de/de/fahrtinfo/mitnahme-verbot-e-tretroller' },
    { title: 'RMV: taking bicycles, e-scooters and similar vehicles on board (German)', url: 'https://www.rmv.de/c/de/tickets/regeln/tarifinformationen/mitnahme-von-fahrraedern-e-scootern-und-co' },
    { title: 'bahnhof.de: from Frankfurt Hauptbahnhof to the airport', url: 'https://www.bahnhof.de/en/frankfurt-main-hbf/journey-to-frankfurt-airport' },
    { title: 'DB Call a Bike: prices (German)', url: 'https://www.callabike.de/de/preise' },
    { title: 'DB Call a Bike: Frankfurt (German)', url: 'https://www.callabike.de/de/frankfurt' },
    { title: 'hessenschau: first e-scooter operator starts in Frankfurt, 22 June 2019 (German)', url: 'https://www.hessenschau.de/wirtschaft/erster-e-scooter-anbieter-ist-in-frankfurt-gestartet,e-scooter-verleih-100.html' },
    { title: 'hessenschau: study puts Frankfurt top for e-scooters and rental bikes, 4 June 2026 (German)', url: 'https://www.hessenschau.de/wirtschaft/studie-frankfurt-top-bei-e-scootern-und-leihraedern--umland-bleibt-schwachstelle-v1,roller-frankfurt-102.html' },
    { title: 'Journal Frankfurt: e-scooter boom during the strike of 2 February 2024 (German)', url: 'https://www.journal-frankfurt.de/journal_news/Urbanes-Frankfurt-58/E-Scooter-in-Frankfurt-E-Scooter-Boom-in-Frankfurt-wegen-Streiks-41951.html' },
  ],
};

export default guide;
