import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'en',
  slug: 'e-scooters-hanover',
  topic: 'hanover',
  name: 'Renting an e-scooter in Hanover',
  title: 'E-scooters Hanover 2026: apps, prices, parking, ÜSTRA ban',
  description: 'E-scooters in Hanover: Bolt, Dott, Lime, Voi and Ryde, Voi at €0.22 a minute, the city-centre bays, the ÜSTRA ban and the cut to three operators.',
  headline: 'E-scooters in Hanover: five apps, city-centre bays and the ÜSTRA ban',
  lede: 'To rent an e-scooter in Hanover, use the Bolt, Dott, Lime, Voi or Ryde app; you must be 18 but need no licence. Voi and Dott both charge €0.22 a minute (as of December 2026). Dott adds €0.49 to unlock, so ten minutes cost €2.69; Voi’s app shows the unlock fee before you ride. In the city centre you end a ride on a marked bay, and never in a park. ÜSTRA has banned e-scooters from its trams and buses since April 2024, even folded, and a selection running until 11 January 2027 will leave at most three operators.',
  published: '2026-12-06',
  updated: '2026-12-24',
  city: 'de:Hannover',
  sections: [
    {
      heading: 'Which e-scooter apps work in Hanover?',
      blocks: [
        'The city says five operators rent out e-scooters in Hanover: **Bolt**, **Dott**, **Lime**, **Voi** and **Ryde**. The [Hanover map](map:de:Hannover) shows all but Ryde’s scooters, which it stopped showing in December 2026: look for them in the Ryde app. Dott’s area reaches beyond the city limits into Langenhagen, Laatzen and Garbsen.',
        'German law lets you ride your own e-scooter from 14, but the city sets a minimum age of **18** for rental scooters; you need no driving licence. Bolt limits new riders to **15 km/h** until they have finished five rides. First time? Read [how to rent an e-scooter](guide:how-to-rent).',
      ],
    },
    {
      heading: 'How much does an e-scooter cost in Hanover?',
      blocks: [
        {
          table: {
            caption: 'E-scooter prices in Hanover (standard rates, as of December 2026)',
            head: ['Operator', 'Unlock', 'Per minute', '10 minutes', '20 minutes'],
            rows: [
              ['Voi', 'In the app', '€0.22', '€2.20 plus unlocking', '€4.40 plus unlocking'],
              ['Dott', '€0.49', '€0.22', '€2.69', '€4.89'],
              ['Bolt (all of Germany)', 'Small fee', 'From €0.15, varies by location', 'In the app', 'In the app'],
              ['Lime, Ryde', 'In the app', 'In the app', 'In the app', 'In the app'],
            ],
          },
        },
        'The app shows the final price before you unlock. If you ride often, Bolt sells weekly and monthly passes and unlimited unlocks from €0.99 a month (prices for all of Germany).',
      ],
    },
    {
      heading: 'Where you can ride in Hanover',
      blocks: [
        'Ride on cycle paths, cycle lanes and bicycle streets, and only where there are none, on the road. Pavements are off limits, and so are the signed pedestrian zones of the city centre: get off and push. E-scooters may go no faster than **20 km/h**.',
        'In parks and other green spaces you may ride only on signed cycle paths, and never across lawns, verges or tree pits, under the rules the city agreed with the operators in 2023.',
        'Helmets are not compulsory, but Hanover police recommend one. In 2025 they counted **355** people hurt or killed on e-scooters in the city and region of Hanover, 20.7% more than in 2024: 23 were seriously and 330 slightly injured, and for the first time two riders were killed.',
      ],
    },
    {
      heading: 'Where to park: city-centre bays and no-parking zones',
      blocks: [
        'In 2024 and 2025 the city marked about **60 parking bays** in the city centre, each for at least 20 scooters. Elsewhere you may park on the pavement if nobody is hindered: the city says 2.5 m of clear width is best, and its agreement with the operators requires at least **2 m**. Keep **10 m** from the waiting area of bus and tram stops, and don’t park on cycle paths, at junctions and crossings, on dropped kerbs or tactile paving, in public bike racks or in green spaces.',
        {
          table: {
            caption: 'Where a Dott ride can end in Hanover (as of 6 December 2026)',
            head: ['Place', 'Ending a ride'],
            rows: [
              ['Hauptbahnhof, Raschplatz, Bahnhofstrasse, Kröpcke, Steintor, Marktkirche, Neues Rathaus, Klagesmarkt', 'Only on a marked bay'],
              ['Opernplatz, Ballhofplatz', 'Not at all'],
              ['Eilenriede with the zoo and Lister Turm, Maschpark, Maschsee shores', 'Not at all'],
              ['Grosser Garten, Berggarten, Georgengarten, Ihme-Zentrum', 'Not at all'],
              ['Heinz-von-Heiden-Arena, Schützenplatz, exhibition grounds (Messegelände)', 'Not at all'],
              ['Expo Plaza, Hannover Messe/Laatzen station', 'Yes, if nobody is hindered'],
              ['Hannover Airport', 'Not at all: outside Dott’s area'],
            ],
          },
        },
        'Other operators may draw their zones differently; the map in your app decides.',
        {
          note: 'If the app won’t let you end the ride, you are in a no-parking zone, or beside a bay rather than on it. Ride to the nearest bay the app shows: you pay until the ride ends.',
        },
        '**What bad parking costs.** Police fines are in the table below. On top of them, the city’s agreement makes operators ask for a photo at the end of every ride and charge at least **€20** or block the account for a breach. Bolt’s terms charge up to **€100** to fetch a scooter parked outside its permitted area, and Dott’s up to **€300** if you ignore its parking rules.',
        'A scooter in your way? Report it to the operator, ideally with a photo and the exact spot; for Bolt, Lime and Voi also at scooter-melder.de.',
      ],
    },
    {
      heading: 'E-scooter fines in Hanover, now and from 1 March 2027',
      blocks: [
        'Hanover follows the German rules, which bring e-scooters closer to bicycles on **1 March 2027** (BGBl. 2026 I Nr. 32):',
        {
          table: {
            caption: 'E-scooter fines in Germany (standard amounts, as of December 2026)',
            head: ['Offence', 'Fine today', 'From 1 March 2027'],
            rows: [
              ['Riding on the pavement or in a pedestrian zone', '€15; €20–30 with obstruction, danger or damage', '€25; €30–40'],
              ['Carrying a passenger', 'Banned (§ 8 eKFV): €10', '€25'],
              ['Running a red light', '€60 and 1 point; €100–180 with danger, damage or a red of over a second', 'Unchanged'],
              ['Phone in hand', '€100 and 1 point; €150–200, 2 points and a one-month ban with danger or damage', '€55'],
              ['From 0.5 ‰ alcohol', '€500, 2 points and a one-month driving ban; €1,000 and three months with one earlier offence on record, €1,500 with more', 'Unchanged'],
              ['Parked where it obstructs or endangers others', '€20 if it obstructs, €30 if it endangers', '€55 on a pavement or cycle path; €70–100 with obstruction, danger, damage or over an hour'],
            ],
          },
        },
        'The alcohol limits are those for car drivers: from 0.3 ‰ with signs of impairment riding drunk can be a crime, from 1.1 ‰ it is one, and under 21 or on a probationary licence the limit is zero (€250 and 1 point). More in [e-scooter rules in Germany](guide:german-rules).',
      ],
    },
    {
      heading: 'ÜSTRA, S-Bahn and the airport',
      blocks: [
        {
          list: [
            '**ÜSTRA trams and buses, regiobus and sprinti:** since 1 April 2024 you may not take an e-scooter aboard, even folded, because its battery is a fire risk. E-bikes, electric wheelchairs and the four-wheeled mobility scooters of people with disabilities may still travel.',
            '**S-Bahn and regional trains:** under the GVH tariff your own e-scooter travels free as hand luggage when folded, and otherwise under the rules for bicycles. With a rental, end the ride outside the station and rent another at the other end.',
            '**Hannover Airport:** it lies outside Dott’s area. The S5 runs from the Hauptbahnhof to the station beneath Terminal C in about 18 minutes; rent in town.',
          ],
        },
      ],
    },
    {
      heading: 'Three operators and at most 7,500 scooters',
      blocks: [
        'A voluntary agreement of 2023 between the city and the operators governs rental scooters today, with no limit on their number and no fee. The city intends to replace it with time-limited special-use permits. From **1 December 2026 to 11 January 2027** it is running a selection procedure through which the offer will be limited citywide to **at most three companies** and **7,500 e-scooters** in all. For now, the city says, all five operators are active.',
        'On **24 September 2026** the council unanimously adopted the rules the permits are to be based on:',
        {
          list: [
            'at most **2,500 scooters per operator**, so 7,500 with three; the administration had proposed 6,000 in all;',
            'operators chosen on quality as well as on minimum criteria: the best product, service and safety standards;',
            'a **fee** per scooter and month, the same across the city and between the administration’s proposals of €5.22 for the outer districts and €9.63 for the city centre; with the exact amount to be worked out by the administration;',
            'in the city centre (Zone 1) parking only on marked bays; in the rest of the city (Zone 2) bays will be added step by step, and within usually 150 m of one you will have to park on it;',
            'permits for three years.',
          ],
        },
      ],
    },
    {
      heading: 'Did you know?',
      blocks: [
        {
          list: [
            '**Short hops:** a research lab of ETH Zurich and Bolt analysed more than 1.2 million e-scooter trips in Hanover. 95% were made by residents, mostly aged 18 to 30, and the average trip was 1 to 1.5 km and about six minutes; trips under a kilometre fell significantly once the city-centre parking rules came in.',
            '**One hour to lock a faulty scooter:** under the 2023 agreement, operators must lock a reported defective scooter within an hour and remove it within six, and should keep at least one full-time local service post for every 200 scooters.',
            '**Five to a spot:** the same agreement lets an operator place at most five scooters in one spot, at least 100 m from its own and other operators’ scooters.',
            '**Solar charging:** the council has asked the administration for a concept, by summer 2027, to test solar-powered mobility hubs where e-scooters can charge.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Which e-scooter apps work in Hanover?',
      answer: 'Bolt, Dott, Lime, Voi and Ryde: the city says all five rent scooters in Hanover, and the [Hanover map](map:de:Hannover) shows all but Ryde’s, which are in the Ryde app. A selection running until 11 January 2027 will limit the city to at most three operators.',
    },
    {
      question: 'How much does an e-scooter cost in Hanover?',
      answer: 'Dott charges €0.49 to unlock plus €0.22 a minute, €2.69 for ten minutes. Voi charges €0.22 a minute too, and its app shows the unlock fee before you ride (as of December 2026). Bolt, Lime and Ryde show their price in the app.',
    },
    {
      question: 'Can I take an e-scooter on ÜSTRA trams and buses?',
      answer: 'No. Since 1 April 2024 e-scooters have been banned from ÜSTRA and regiobus trams and buses, even folded. On S-Bahn and regional trains your own folded scooter travels as hand luggage.',
    },
    {
      question: 'Where can I park an e-scooter in central Hanover?',
      answer: 'Around the Hauptbahnhof, Kröpcke, Steintor, the Marktkirche and the Neues Rathaus a Dott ride ends only on a marked bay, and on Opernplatz, in the parks and on the Maschsee shores not at all. Elsewhere park on the pavement, leaving at least 2 m clear.',
    },
    {
      question: 'Can I ride an e-scooter to Hannover Airport?',
      answer: 'Not on Dott: the airport lies outside its area, so you can’t end a ride there. Take the S5 from the Hauptbahnhof, about 18 minutes to the station beneath Terminal C, and rent a scooter in town.',
    },
  ],
  sources: [
    { title: 'Kraftfahrt-Bundesamt: Bundeseinheitlicher Tatbestandskatalog, no. 608000, carrying a passenger on an e-scooter, €10 (database of 8 October 2026, German)', url: 'https://www.kba.de/DE/Themen/ZentraleRegister/FAER/BT_KAT_OWI/btkat_node.html' },
    { title: 'City of Hanover: E-Scooter in Hannover (updated 3 December 2026)', url: 'https://www.hannover.de/Service/Presse-Medien/Hannover.de/Aktuelles/Service-2019/E-Scooter-in-Hannover' },
    { title: 'Hanover city council, Drucksache 1366/2026: E-Scooter-Betrieb im Stadtgebiet', url: 'https://e-government.hannover-stadt.de/lhhsimwebre.nsf/DS/1366-2026' },
    { title: 'Hanover city council, Drucksache 1893/2026: amendment on fleet size and fee', url: 'https://e-government.hannover-stadt.de/lhhsimwebre.nsf/DS/1893-2026' },
    { title: 'Hanover city council, Drucksache 1366/2026, Anlage 4: draft special-use contract (PDF)', url: 'https://e-government.hannover-stadt.de/lhhsimwebdd.nsf/826681B525EEBCA0C1258E1B0017852F/$FILE/1366-2026_Anlage4.pdf' },
    { title: 'City of Hanover: Vereinbarung zum Verleihbetrieb für E-Scooter (2023, PDF)', url: 'https://www.hannover.de/content/download/915068/file/Vereinbarung%20zum%20Verleihbetrieb%20f%C3%BCr%20E-Scooter%2006.01.2023.pdf' },
    { title: 'Hannover.de: Mitnahmeverbot von Elektrorollern in Bus und Bahn (March 2024)', url: 'https://www.hannover.de/Service/Presse-Medien/Hannover.de/Aktuelles/Service-2024/Mitnahmeverbot-von-Elektrorollern-in-Bus-und-Bahn' },
    { title: 'GVH: Beförderungsbedingungen und Tarifbestimmungen (as of 1 May 2026, PDF)', url: 'https://www.uestra.de/fileadmin/user_upload/PDF/Tarif_und_Bef%C3%B6rderungsbedingungen/GVH_ABB_und_Tarifbestimmungen.pdf' },
    { title: 'Hannover Airport: getting here by S-Bahn', url: 'https://www.hannover-airport.de/verkehrsanbindung/anreise/' },
    { title: 'Polizeidirektion Hannover: Verkehrssicherheitsbericht 2025', url: 'https://www.pd-h.polizei-nds.de/verkehr/verkehrssicherheitsbericht-2025-der-polizeidirektion-hannover-116779.html' },
    { title: 'Dott: open data for Hanover (GBFS)', url: 'https://gbfs.api.ridedott.com/public/v2/hannover/gbfs.json' },
    { title: 'Dott: Allgemeine Geschäftsbedingungen Deutschland', url: 'https://ridedott.com/de/allgemeine/deutschland/' },
    { title: 'Voi: open data tariff for Hanover (NeTEx)', url: 'https://api.voiapp.io/gbfs/open/v1/292/netex.xml' },
    { title: 'Bolt: E-Scooter in Deutschland', url: 'https://bolt.eu/de-de/scooters/' },
    { title: 'Bolt: Allgemeine Nutzungsbedingungen für E-Fahrzeuge (from 1 December 2026)', url: 'https://bolt.eu/de-de/legal/micromobility/tnc-e-vehicles/' },
    { title: 'Bundesgesetzblatt 2026 I Nr. 32: amendment of the eKFV, StVO and BKatV (in force 1 March 2027)', url: 'https://www.recht.bund.de/bgbl/1/2026/32/VO.html' },
    { title: 'Bussgeldkatalog-Verordnung (BKatV), Annex', url: 'https://www.gesetze-im-internet.de/bkatv_2013/anlage.html' },
    { title: 'Driving Licence Regulation (FeV), Annex 13: points', url: 'https://www.gesetze-im-internet.de/fev_2010/anlage_13.html' },
    { title: 'VISION mobility: ETH Zurich, new data show the impact of smarter parking rules in Hanover (4 December 2025)', url: 'https://vision-mobility.de/en/news/eth-zurich-new-data-show-the-impact-of-smarter-parking-rules-in-hanover-388978.html' },
  ],
};

export default guide;
