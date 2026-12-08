import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'en',
  slug: 'e-scooters-dresden',
  topic: 'dresden',
  name: 'E-scooters in Dresden: operators, Red Zones and rules',
  title: 'E-scooters in Dresden 2026: operators, Red Zones and rules',
  description: 'Dresden e-scooter guide: Bolt and RideMovi rentals, 15 Red Zones, Hauptstrasse rules, Bolt parking fees, TU Dresden campus rules, and VVO tram and ferry rules.',
  headline: 'E-scooters in Dresden: operators, Red Zones, rules and public transport',
  lede: 'Bolt and RideMovi rent e-scooters in Dresden under city permits that cap each fleet, spread it out to the edge of town and keep it out of 15 Red Zones in the city centre. Every rental ends with a photo of the parked scooter, and Bolt rents only to over-18s. Ride on cycle paths or the road, not on Hauptstrasse, and fold a private scooter to take it free on DVB trams and buses.',
  published: '2026-12-08',
  updated: '2026-12-08',
  city: 'de:Dresden',
  sections: [
    {
      heading: 'Which e-scooter apps work in Dresden?',
      blocks: [
        'Renting out e-scooters on Dresden’s streets needs a special-use permit (Sondernutzungserlaubnis) of up to three years under the sharing guidelines the city council adopted in July 2022. Bolt, Voi and RideMovi each received one on **18 July 2025**, for up to **833 scooters** each and three years from 1 August 2025; the new fleets replaced Lime’s e-scooters.',
        'The city’s sharing page lists **RideMovi** e-scooters since August 2025 and **Bolt** since March 2026; find both on our [Dresden map](map:de:Dresden). Voi, the third permit holder, has rented e-bikes in Dresden since April 2026, and the city lists its e-scooters from autumn 2026. Lime now rents only e-bikes here.',
        'The permits stop the fleets from crowding the centre. Each operator may keep at most **30%** of its scooters (about 250) in the inner-city area 1 and 35% in area 2, must keep at least 25% in area 3 and 10% in the outer area 4, and has to restore that split at least every second working day.',
        'Each operator must also run a hotline from **06:00 to 22:00** every day, with its number shown on the scooter, and fix reported problems within 12 hours. To report a badly parked or damaged scooter, contact the operator named on it: the city says it is not the right place for such reports. Bolt also takes reports in its app or through an online form.',
        'For a bicycle instead, the city’s **MOBIbike** scheme, run by the transport company DVB with the nextbike app, has about 2,000 bikes (as of July 2025). With a DVB season ticket or Deutschlandticket and the MOBI add-on, rides of up to 30 minutes are free, several times a day; anyone else can rent through nextbike too, and returning a bike at a MOBIpunkt earns ten free minutes.',
      ],
    },
    {
      heading: 'How much does an e-scooter cost in Dresden?',
      blocks: [
        'On its German scooter page, Bolt advertises rides from **€0.15 a minute** and passes with unlimited unlocks from **€0.99 a month** (as of December 2026), adding that the minute rate can vary by location and that the app shows the current price before you ride. Until you have completed five rides, Bolt limits your scooter to **15 km/h**. For the rental steps themselves, see [how to rent an e-scooter](guide:how-to-rent).',
        'Parking badly can cost more than the ride. Bolt’s German terms for e-vehicles (in force from 1 December 2026) set these fees, on top of any official fine:',
        {
          table: {
            caption: 'Fees in Bolt’s German terms for e-vehicles (from 1 December 2026)',
            head: ['When', 'Bolt’s fee', 'Details'],
            rows: [
              ['Not parked by its rules, and no clear end-of-ride photo shows that it was', '€15', 'Not charged if you are not at fault (6.6.6)'],
              ['Left outside the permitted parking area', 'Up to €100', 'Pick-up fee, unless you show there was no loss or a much smaller one (6.6.2)'],
              ['Left without notice', 'Up to €120', 'Search fee, plus all charges until the scooter is recovered (6.6.4)'],
              ['Bolt handles a fine or notice you caused', 'Up to €30', 'Administration fee on top of the fine (6.7.3)'],
            ],
          },
        },
        'Bolt’s terms also require riders to be at least **18** and set a strict **0.0 ‰** alcohol limit, and at certain times Bolt asks for a short reaction test before you can unlock a scooter.',
      ],
    },
    {
      heading: 'Where you can and can’t ride in Dresden',
      blocks: [
        'Federal rules apply: a scooter built for at most **20 km/h**, one rider only, and no helmet required. Ride on cycle paths and cycle lanes, or on the road where there are none; pavements and pedestrian zones are closed to e-scooters unless an “Elektrokleinstfahrzeuge frei” plate lets them in. From **1 March 2027**, a plate that lets in bicycles will let in e-scooters too, at walking pace. The details are in [e-scooter rules in Germany](guide:german-rules). Three Dresden rules matter most:',
        {
          list: [
            '**Hauptstrasse** in the Innere Neustadt: on 21 October 2025 the city began painting six “Bitte Langsam” (please slow down) pictograms on it, and announced that it would be signed as a pedestrian zone with a “Rad frei” plate instead of a footway with one, to be finished by the end of October. Either way, “Rad frei” admits bicycles, not e-scooters: until 1 March 2027 you push your scooter here, and from then on you may ride at walking pace.',
            '**City parks:** under Dresden’s parks bylaw (Grünanlagensatzung, 2011), driving or parking “motor vehicles of any kind” in the green spaces on the city’s list needs a permit from the parks office, and doing so without one can cost up to **€1,000**. The bylaw doesn’t name e-scooters, but § 1 of the federal e-scooter regulation (eKFV) defines them as motor vehicles, so treat the city’s parks as closed to them.',
            '**TU Dresden:** the university’s house rules of 3 September 2026 apply the road traffic rules on its grounds and bar e-scooters from buildings and from the railings and handrails at building entrances. Only scooters with a removable battery may stand in marked storage rooms or marked parking areas, with the battery taken off; batteries may go inside only in an approved fireproof battery box or bag, and charging private scooter batteries is not allowed.',
          ],
        },
        {
          table: {
            caption: 'E-scooter fines in Germany (standard amounts, as of December 2026)',
            head: ['Offence', 'Today', 'From 1 March 2027'],
            rows: [
              ['Riding on a pavement or in a pedestrian zone', '€15; €20–30 with obstruction, danger or damage', '€25; €30–40'],
              ['Carrying a passenger', 'Banned (§ 8 eKFV): €10', '€25'],
              ['Running a red light', '€60 and 1 point; €100–180 and 1 point with danger, damage or a red of over a second', 'Unchanged'],
              ['Holding a phone while riding', '€100 and 1 point; €150–200, 2 points and a one-month ban with danger or damage', '€55'],
              ['Parked where it obstructs or endangers others', '€20 if it obstructs, €30 if it endangers (§ 1(2) StVO)', '€55 on a pavement or cycle path; €70–100 with obstruction, danger, damage or over an hour'],
            ],
          },
        },
        'The drink limits are those for drivers: any alcohol or cannabis under 21 or on probation costs **€250** and a point; from **0.5 ‰** or **3.5 ng/ml THC** you face **€500, 2 points and a one-month driving ban**, more for a repeat. From **1.1 ‰** riding is a crime, and from 0.3 ‰ it can be one if you show signs of impairment.',
      ],
    },
    {
      heading: 'Parking rules and Dresden’s 15 Red Zones',
      blocks: [
        'Rentals are free-floating, alongside fixed and virtual stations, and the city plans shared parking areas for all sharing schemes. Each rental must end with a photo of the parked scooter, which the operator keeps, and a check of its GPS position that stops you ending a ride in a no-parking zone.',
        'Outside fixed stations, the guidelines’ Annex D (21 February 2022) makes the operators keep their scooters:',
        {
          list: [
            'off pavements narrower than **2 metres**, and on wider ones leaving at least 2 metres clear;',
            'in groups of at most **four**, at least **50 metres** from the next group or station;',
            '**20 metres** from public transport stops, and off bridges, ramps, dropped kerbs, tactile paving, crossings, roadways and cycle lanes, car parking spaces, parks, playgrounds, emergency routes, driveways and roadside greenery.',
          ],
        },
        'The guidelines’ Annex B (22 December 2021) marks **15 Red Zones** where shared scooters may not be parked, all year where the map shows them solid red and during certain markets and events where it shows them hatched: Altmarkt, Fürstenzug, Neumarkt, Schlossplatz, Schlossstrasse, Theaterplatz and the Zwinger, Neustädter Markt and Hauptstrasse, Brühlsche Terrasse, Prager Strasse, Lennéstrasse, Lingnerallee, and the Marienbrücke, Augustusbrücke and Albertbrücke. It also marks the Carolabrücke, part of which collapsed on 11 September 2024; it was demolished by September 2025.',
        'The map is not legally binding, and the city can add no-parking zones at any time; operators must add them to their apps within four weeks of being told. Before you park, check the zones in your app.',
      ],
    },
    {
      heading: 'DVB trams, buses, Elbe ferries and trains',
      blocks: [
        'Unlike in [Leipzig](guide:leipzig), where LVB carries no e-scooters at all, Dresden’s trams and buses take a folded private e-scooter free. The VVO conditions of carriage (as of 1 August 2026) admit folded electric scooters when conditions permit (Part A § 11(3)), and a valid ticket covers one folded e-scooter as luggage (Part B 9.2(1)); a second item needs a reduced single ticket (9.2(2)).',
        'Unfolded vehicles that need insurance, e-scooters among them, are generally excluded (§ 11(3)); there is no right to have things carried, and you must follow the staff’s instructions (§ 11(1)).',
        'The **Elbe ferries** go further: VVO’s special rules (Part D, Annex 2, no. 6) say such vehicles are generally carried if the vehicle, the ferry and the landing stage allow it, and the ferry crew decides. MOBIbikes ride free on the ferries in Dresden’s fare zone.',
        'Deutsche Bahn’s long-distance trains (ICE, IC/EC and others) take a folded e-scooter free as hand luggage if it is stowed safely; you may not remove, charge or use its battery on board.',
      ],
    },
    {
      heading: 'Did you know?',
      blocks: [
        {
          list: [
            'A lottery picked Dresden’s e-scooter operators. Six firms applied for the three permits in 2025; after checking that they met the criteria, the city drew lots, and Bolt, Voi and RideMovi won.',
            'Dresden charges operators about four times as much per e-scooter as per rental bike: under its special-use fee bylaw, an e-scooter costs **€3.35 a month**, a shared bicycle €0.85 and a shared e-moped €1.70.',
            'Dresden’s scooters must report when they fall over: the permits require a gyroscope sensor so the operator knows when a scooter is lying down, and the 2025 call admitted only scooters with swappable batteries and air-filled tyres.',
            'During a week of traffic checks on cyclists’ safety in August 2026, Dresden police recorded 65 offences on the Monday and Tuesday, 57 of them by cyclists; 22 cyclists and one e-scooter rider were riding the wrong way along a cycle path.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Which e-scooter apps work in Dresden?',
      answer: 'Bolt and RideMovi rent e-scooters in Dresden. Voi also holds a permit and rents e-bikes here; the city lists its e-scooters from autumn 2026. Lime now rents only e-bikes.',
    },
    {
      question: 'Can you ride an e-scooter on Hauptstrasse in Dresden Neustadt?',
      answer: 'Not yet. Hauptstrasse is signed for walkers with a “Rad frei” plate, which in October 2025 the city announced it was changing from a footway to a pedestrian zone. Either way, the plate admits bicycles but not e-scooters until 1 March 2027; from then on you may ride there at walking pace.',
    },
    {
      question: 'Where are Dresden’s e-scooter no-parking Red Zones?',
      answer: 'Annex B of the city’s sharing guidelines lists Altmarkt, Neumarkt, Fürstenzug, Schlossplatz, Schlossstrasse, Theaterplatz and the Zwinger, Brühlsche Terrasse, Prager Strasse, Neustädter Markt and Hauptstrasse, Lennéstrasse, Lingnerallee, and the Marien-, Augustus- and Albertbrücke. Its map marks some areas as closed all year and others only during markets and events. The city can add zones, so check the app before you park.',
    },
    {
      question: 'Can you take a private e-scooter on Dresden trams, buses and Elbe ferries?',
      answer: 'Yes, folded: one folded e-scooter rides free with a valid ticket on VVO trams, buses and trains, if there is room and the staff agree. Unfolded scooters are generally excluded, except on the Elbe ferries, which carry them if the ferry and landing stage allow it and the crew agrees.',
    },
    {
      question: 'How old do you have to be to ride an e-scooter in Dresden?',
      answer: 'Federal law lets you ride from 14, with no licence, but Bolt’s German terms require you to be at least 18.',
    },
  ],
  sources: [
    { title: 'City of Dresden: Multimobil & Sharing (German)', url: 'https://www.dresden.de/de/stadtraum/verkehr/sharing.php' },
    { title: 'City of Dresden: New e-scooters and e-bikes from 1 August 2025 (28 July 2025, German)', url: 'https://www.dresden.de/de/rathaus/aktuelles/pressemitteilungen/07/Pm_037.php' },
    { title: 'City of Dresden: E-scooter call for expressions of interest (May 2025, PDF, German)', url: 'https://www.dresden.de/media/pdf/Strassenbau/Sharing_2025-05-06_Interessenbekundung_E-Scooter.pdf' },
    { title: 'City of Dresden: Sharingleitlinien Mobilität (14 July 2022, PDF, German)', url: 'https://www.dresden.de/media/pdf/verkehr/Sharingleitlinien-Mobilitaet-Dresden-5.pdf' },
    { title: 'City of Dresden: Annex B, Red Zones (22 December 2021, PDF, German)', url: 'https://www.dresden.de/media/pdf/verkehr/Sharingleitlinien_Mobilitaet_Rote_Zonen_mit_Abstellverbot.pdf' },
    { title: 'City of Dresden: Annex D, parking outside fixed stations (21 February 2022, PDF, German)', url: 'https://www.dresden.de/media/pdf/verkehr/Sharingleitlinien_Vorgaben_Stationen_und_Abstellen_ausserhalb.pdf' },
    { title: 'City of Dresden: Sondernutzungssatzung, special-use fees (PDF, German)', url: 'https://www.dresden.de/media/pdf/verkehr/satzung_sondernutzung.pdf' },
    { title: 'City of Dresden: Grünanlagensatzung (27 January 2011, PDF, German)', url: 'https://www.dresden.de/media/pdf/gruenflaechen/Satzung_sondernutzung_gruenanlagen.pdf' },
    { title: 'City of Dresden: New pictograms on Hauptstrasse (22 October 2025, German)', url: 'https://www.dresden.de/de/rathaus/aktuelles/pressemitteilungen/10/Pm_048.php' },
    { title: 'City of Dresden: Carolabrücke (German)', url: 'https://www.dresden.de/de/stadtraum/zentrale-projekte/carolabruecke.php' },
    { title: 'TU Dresden: Hausordnung (3 September 2026, PDF, German)', url: 'https://www.verw.tu-dresden.de/AmtBek/PDF-Dateien/2026-11/20_AB26_208_Hausordnung.pdf' },
    { title: 'Bolt: E-scooters in Germany (German)', url: 'https://bolt.eu/de-de/scooters/' },
    { title: 'Bolt: Terms for e-vehicles in Germany (from 1 December 2026, German)', url: 'https://bolt.eu/de-de/legal/micromobility/tnc-e-vehicles/' },
    { title: 'VVO: Kleingedrucktes, conditions of carriage and tariff (1 August 2026, PDF, German)', url: 'https://www.vvo-online.de/doc/VVO-Broschuere-VVO-Kleingedrucktes.pdf' },
    { title: 'Deutsche Bahn: Taking an e-scooter on the train (German)', url: 'https://www.bahn.de/faq/15was-muss-ich-bei-der-mitnahme-meines-e-tretrollers-oder-e-scooter-beachten' },
    { title: 'eKFV: Elektrokleinstfahrzeuge-Verordnung (German)', url: 'https://www.gesetze-im-internet.de/ekfv/' },
    { title: 'Federal Law Gazette 2026 I No. 32: StVO and fines amendments from 1 March 2027 (German)', url: 'https://www.recht.bund.de/bgbl/1/2026/32/VO.html' },
    { title: 'Bußgeldkatalog (BKatV), annex (German)', url: 'https://www.gesetze-im-internet.de/bkatv_2013/anlage.html' },
    { title: 'Kraftfahrt-Bundesamt: Bundeseinheitlicher Tatbestandskatalog, carrying a passenger on an e-scooter (German)', url: 'https://www.kba.de/DE/Themen/ZentraleRegister/FAER/BT_KAT_OWI/btkat_node.html' },
    { title: 'Driving Licence Regulation (FeV), Annex 13: points (German)', url: 'https://www.gesetze-im-internet.de/fev_2010/anlage_13.html' },
    { title: 'Road Traffic Act (StVG) § 24c: alcohol ban for novices and under-21s (German)', url: 'https://www.gesetze-im-internet.de/stvg/__24c.html' },
    { title: 'Criminal Code (StGB) § 316: drunk driving (German)', url: 'https://www.gesetze-im-internet.de/stgb/__316.html' },
    { title: 'Dresden police: Press release 419/26 (26 August 2026, German)', url: 'https://medienservice.sachsen.de/medien/news/1099568' },
  ],
};

export default guide;
