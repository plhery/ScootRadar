import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'en',
  slug: 'e-scooters-stuttgart',
  topic: 'stuttgart',
  name: 'Renting an e-scooter in Stuttgart',
  title: 'E-scooters in Stuttgart: Voi, Bolt, Lime, Dott and rules',
  description: 'E-scooters in Stuttgart: Voi, Bolt, Lime and Dott, ten minutes from €2.89, where to park, the Königstraße and the parks, the Wasen, VVS and fines.',
  headline: 'E-scooters in Stuttgart: Voi, Bolt, Lime and Dott, prices, parking, the Wasen and VVS',
  lede: 'To rent an e-scooter in Stuttgart, use the Voi, Bolt or Lime app: you must be 18 but need no driving licence. Voi charges €0.49 to unlock and €0.24 a minute (as of 24 December 2026), so ten minutes cost €2.89. Ride on the cycle path or the road, never on the pavement or the Königstraße. At the busiest spots you may park only on a marked bay, and never in a park. VVS takes your own folded e-scooter free at any time, but never a rental.',
  published: '2026-12-06',
  updated: '2027-01-02',
  city: 'de:Stuttgart',
  sections: [
    {
      heading: 'Which e-scooter apps work in Stuttgart?',
      blocks: [
        'Renting out e-scooters on Stuttgart’s streets needs a special-use permit from the city. Four operators held one from **1 January 2025 to 31 December 2026**: **Voi**, **Bolt**, **Lime** and **Dott**, formerly TIER, which some city pages still call “Tier” or “TIER/DOTT”. On the [Stuttgart map](map:de:Stuttgart) you see those of Voi, Bolt and Lime; Dott’s own data has listed none since 1 January 2027.',
        'You must be 18 to rent one, although German law lets you ride your own e-scooter from 14, and you need no driving licence. The city makes the operators check their riders: before a ride you show in a test in the app that you are fit to ride, and afterwards you upload a photo of the parked scooter, which the operator checks with AI. First time? Read [how to rent an e-scooter](guide:how-to-rent).',
      ],
    },
    {
      heading: 'How much does an e-scooter cost in Stuttgart?',
      blocks: [
        {
          table: {
            caption: 'E-scooter prices in Stuttgart (standard rates, as of 24 December 2026)',
            head: ['Operator', 'Unlock', 'Per minute', '10 minutes', '20 minutes'],
            rows: [
              ['Voi', '€0.49', '€0.24', '€2.89', '€5.29'],
              ['Bolt', '€0.99', '€0.22', '€3.19', '€5.39'],
              ['Dott', '€0.99', '€0.24', '€3.39', '€5.79'],
              ['Lime (before VAT)', '€1.00', '€0.22', '€3.20', '€5.40'],
            ],
          },
        },
        'Voi is the cheapest for any ride up to 25 minutes; on longer rides Bolt’s lower minute rate wins. Lime gives its Stuttgart prices before VAT, and a few of its scooters have a lower rate. You pay for every minute you start, and the price your app shows before you unlock is the one that counts.',
      ],
    },
    {
      heading: 'Where you can ride in Stuttgart',
      blocks: [
        'Where there is a cycle path or cycle lane you must use it; where there is none, ride on the road. Pavements and pedestrian zones are off limits unless an “Elektrokleinstfahrzeuge frei” sign allows e-scooters. A “Rad frei” sign lets you ride against the traffic in a one-way street, but it allows you nothing else.',
        'That rules out the **Königstraße**, the 1.1 km shopping street from the Hauptbahnhof, a pedestrian zone since 1978: get off and push.',
        'Stuttgart’s green-space bylaw bans riding and parking e-scooters in all of the city’s public parks and green spaces: bicycles and pedelecs may use the paths, e-scooters may not (Grünflächensatzung § 3). The city also bans parking in gardens and landscape protection areas.',
      ],
    },
    {
      heading: 'Where you can park in Stuttgart',
      blocks: [
        'At the busiest spots in the city centre and the districts you may park only on a marked bay. Elsewhere you may still leave a scooter on the pavement, if you block or endanger no one and leave at least 2 metres to walk past. By September 2025 the city had marked out 36 bays and 47 no-parking zones, which the apps enforce: inside one, you can’t end your ride. They cover green spaces, pedestrian zones and other places unfit for parking.',
        'Each operator has its own area. Dott’s leaves out Degerloch, at the top of the Zacke. Neither Bolt’s nor Dott’s reaches the airport or the Messe, and Lime doesn’t let you end a ride there: take the S-Bahn.',
        {
          note: 'If the app won’t let you end your ride, you are probably in a no-parking zone. The map in the app shows where you may park.',
        },
        'A scooter left on a cycle path or in the middle of the pavement, in other people’s way, can be removed by the city, and you may then be fined. The operators charge too: Bolt €15 if you park against its rules without a clear photo at the end of the ride, and up to €100 outside its parking area (terms from 1 December 2026); Dott up to €300 for retrieving a scooter you didn’t park or lock as told (terms of 23 September 2025).',
      ],
    },
    {
      heading: 'Road rules and fines',
      blocks: [
        'Stuttgart follows German law: no helmet is required, though the city and the police advise one, a scooter may be built for at most 20 km/h, and only one person may ride it. The fines change on **1 March 2027** (BGBl. 2026 I Nr. 32):',
        {
          table: {
            caption: 'E-scooter fines in Germany (standard amounts, as of December 2026)',
            head: ['Offence', 'Today', 'From 1 March 2027'],
            rows: [
              ['Riding on the pavement or in a pedestrian zone', '€15; €20–30 with obstruction, danger or damage', '€25; €30–40'],
              ['Carrying a passenger', 'Banned (§ 8 eKFV): €10', '€25'],
              ['Running a red light', '€60 and 1 point; €100–180 and 1 point with danger, damage or a red of over a second', 'Unchanged'],
              ['Phone in hand', '€100 and 1 point; €150–200, 2 points and a one-month ban with danger or damage', '€55'],
              ['Parked where it obstructs or endangers others', '€20 if it obstructs, €30 if it endangers (§ 1(2) StVO)', '€55 on a pavement or cycle path; €70–100 with obstruction, danger, damage or over an hour'],
            ],
          },
        },
        'The drink limits are those for drivers, and a driving ban covers your car too. From 0.5 ‰ you face €500, 2 points and a one-month ban, €1,000 and three months with an earlier offence on record; under 21 or on probation, any alcohol costs €250 and a point; from 1.1 ‰, or from 0.3 ‰ with signs of impairment, it is a crime. More in [German e-scooter rules](guide:german-rules).',
        'In 2024 Stuttgart police recorded 147 crashes involving e-scooters and other small electric vehicles. Riders caused 106 of them, 33 of those under alcohol or drugs; one person died, 12 were seriously and 114 slightly injured. In the first half of 2025 there were 77 such crashes.',
      ],
    },
    {
      heading: 'The Cannstatter Wasen during the Volksfest',
      blocks: [
        'For the Cannstatter Volksfest (25 September to 11 October in 2026), Bolt, Dott, Lime and Voi once again shut the fairground and the streets around it to parking: you can’t end a ride where the crowds are. Instead, end it at one of four bays agreed with the city: **Benzstraße**, a few metres from Mercedesstraße; **Schönestraße**, at the corner of König-Karl-Straße; and **Eisenbahnstraße** and **Frösnerstraße**, at Bad Cannstatt station. Staff of all four operators patrol the area to guide riders.',
        'Between 22:00 and 05:00 the apps make you pass a reaction test before you can rent. On Lime, three failed attempts lock your account for two hours.',
      ],
    },
    {
      heading: 'Buses, trains and bike-share',
      blocks: [
        'Munich, Cologne and Frankfurt ban e-scooters from their city trains; Stuttgart’s buses and trains still take them, on VVS rules:',
        {
          list: [
            '**Folded**, your own e-scooter counts as luggage and travels free at any time.',
            '**Unfolded**, it counts as a bicycle (at most 2 m long and 40 kg): not on the Stadtbahn on weekdays 06:00–08:30 and 16:00–18:30, with a child ticket on the S-Bahn and regional trains on weekdays 06:00–09:00, and never on SSB buses or the Seilbahn.',
            '**Rental e-scooters** don’t fold, so they may not go on buses or trains at all.',
          ],
        },
        '**RegioRadStuttgart**, the regional bike-share, ended on 30 November 2026; its stations and app were switched off on 1 December. The city has chosen Lime to rent out pedelecs from January 2027, 1,000 of them in Stuttgart, from RegioRad’s old stations.',
      ],
    },
    {
      heading: 'How Stuttgart regulates e-scooters, and 2027',
      blocks: [
        'The council adopted the rules on 22 June 2023, and they have applied since January 2024: at most 6,000 rental scooters in the city and 1,500 per operator, of which each may place at most 800 in the inner districts and 100 in the central city. Operators pay the city a fee per scooter and month: €7.50 in the core zone, €6 in the other inner districts and €4.50 elsewhere, a scale meant to bring more scooters to the neighbourhoods outside the core zone.',
        'Reviewing the rules on 20 October 2026, the city reported fewer complaints and 10% more use per scooter in 2025 than in 2024. Most rides cover the last mile from a bus or train stop, at commuting times.',
        'The permits ran to 31 December 2026. The city said in 2025 that new ones would follow a selection on minimum and award criteria, open to operators from all over Germany; we had found no result by 2 January 2027. That day Voi, Bolt and Lime had scooters out and Dott had none, so check the map for the apps that do.',
      ],
    },
    {
      heading: 'Did you know?',
      blocks: [
        {
          list: [
            '**Anyone may move a badly parked e-scooter.** The city says any passer-by may move a scooter that blocks or endangers others a few metres to clear the way.',
            '**Deutsche Bahn adds parking at three stations.** Bad Cannstatt, Zuffenhausen and Vaihingen stations each have three DB mobility hubs with room for scooters, besides the city’s bays.',
            '**Riders go to the Wasen by scooter, not home.** Most riders take a rental scooter to the Volksfest but other transport home, the Stuttgarter Zeitung reported; even so, Lime’s rides from Bad Cannstatt station doubled during the festival.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Which e-scooter apps work in Stuttgart?',
      answer: 'Voi, Bolt and Lime had scooters out on 2 January 2027; Dott (formerly TIER) had none left. The four held the city’s permits until 31 December 2026, and we have found no word yet on who gets the next ones. You must be 18 to rent, and you need no driving licence.',
    },
    {
      question: 'Which e-scooter is cheapest in Stuttgart?',
      answer: 'Voi, for any ride up to 25 minutes: €0.49 to unlock and €0.24 a minute, so ten minutes cost €2.89 (as of 24 December 2026). On longer rides Bolt, at €0.99 to unlock and €0.22 a minute, costs less.',
    },
    {
      question: 'Can I ride an e-scooter on the Königstraße or in a park?',
      answer: 'Not on the Königstraße, a pedestrian zone: push your scooter. The city’s green-space bylaw bans riding and parking e-scooters in its public parks and green spaces, and the apps won’t let you end a ride there.',
    },
    {
      question: 'Can I take an e-scooter on the S-Bahn, Stadtbahn or bus in Stuttgart?',
      answer: 'Your own, folded, free at any time. Unfolded, it follows the rules for bicycles, which keep it off the Stadtbahn at weekday rush hours and off SSB buses. Rental scooters don’t fold and may not go on at all.',
    },
    {
      question: 'Can I ride an e-scooter to Stuttgart Airport?',
      answer: 'Not to end your ride there with Bolt, Dott or Lime: Bolt’s and Dott’s areas don’t reach the airport or the Messe, and Lime doesn’t let you end a ride there. Take the S-Bahn.',
    },
  ],
  sources: [
    { title: 'Kraftfahrt-Bundesamt: Bundeseinheitlicher Tatbestandskatalog, no. 608000, carrying a passenger on an e-scooter, €10 (database of 8 October 2026, German)', url: 'https://www.kba.de/DE/Themen/ZentraleRegister/FAER/BT_KAT_OWI/btkat_node.html' },
    { title: 'City of Stuttgart: renting e-scooters (3 November 2025, German)', url: 'https://www.stuttgart.de/leben/mobilitaet/elektromobilitaet/e-scooter/' },
    { title: 'City of Stuttgart: e-scooter questions and answers (30 October 2025, German)', url: 'https://www.stuttgart.de/leben/mobilitaet/elektromobilitaet/e-scooter/faqs-e-scooter' },
    { title: 'City of Stuttgart: new measures, permits for 2025–2026 and parking bays (16 January 2025, German)', url: 'https://www.stuttgart.de/pressemitteilungen/2025/januar/e-scooter-in-stuttgart-neue-massnahmen-fuer-mehr-verkehrssicherheit' },
    { title: 'City of Stuttgart: two years of e-scooter rules reviewed (20 October 2026, German)', url: 'https://www.stuttgart.de/service/aktuelle-meldungen/2026/oktober/zwei-jahre-sonderregeln-fuer-e-scooter-in-stuttgart-stadt-zieht-positive-bilanz' },
    { title: 'City of Stuttgart: Lime to run the region’s bike-share from 2027 (6 October 2025, German)', url: 'https://www.stuttgart.de/service/aktuelle-meldungen/2025/oktober/neuer-partner-fuer-das-fahrradverleihsystem-in-der-region-stuttgart-gefunden-lime-wird-ab-2027-neuer-partner-der-kommunen' },
    { title: 'City of Stuttgart: green-space bylaw (Grünflächensatzung, German)', url: 'https://www.stuttgart.de/rathaus/verwaltung/stadtrecht/1/1-13-gruenflaechensatzung-der-landeshauptstadt-stuttgart' },
    { title: 'City of Stuttgart: special-use fees from 1 January 2026 (Sondernutzungssatzung, Anlage 1, German)', url: 'https://www.stuttgart.de/rathaus/verwaltung/stadtrecht/6/6-7-anlage-1-anlage-1-zur-sondernutzungssatzung-gebuehrenverzeichnis-ab-01.01.2026' },
    { title: 'Stuttgart City Council GRDrs 760/2022: e-scooter special-use permits and fees (PDF, German)', url: 'https://www.domino1.stuttgart.de/web/ksd/ksdRedSystem.nsf/0/350AA0B9CA670B13C12589CD005861D1/$File/04C74C52FD177BE1C12588EF00446ED2.pdf' },
    { title: 'Landtag of Baden-Württemberg, Drucksache 17/9326: e-scooters in Stuttgart, crashes, bays and permits (September 2025, PDF, German)', url: 'https://www.landtag-bw.de/files/live/sites/LTBW/files/dokumente/WP17/Drucksachen/9000/17_9326_D.pdf' },
    { title: 'Stuttgarter Zeitung: the Wasen a no-parking zone for e-scooters during the Volksfest (updated 24 September 2026, German)', url: 'https://www.stuttgarter-zeitung.de/lokales/stuttgart/cannstatter-volksfest-e-scooter-sollen-nicht-zur-stolperfalle-werden-wasen-wird-wieder-verbotszone-79046921.html' },
    { title: 'Stuttgarter Zeitung: the Königstraße, a pedestrian zone since 1978 (25 December 2013, German)', url: 'https://www.stuttgarter-zeitung.de/lokales/stuttgart/von-zeit-zu-zeit-die-koenigstrasse-in-stuttgart-die-koenigstrasse-pulsader-der-stadt-78936623.html' },
    { title: 'VVS: taking bicycles and e-scooters on buses and trains (German)', url: 'https://www.vvs.de/fahrradmitnahme' },
    { title: 'RegioRadStuttgart: the service ends on 30 November 2026 (German)', url: 'https://www.regioradstuttgart.de/de/ende' },
    { title: 'MobiData BW: Voi’s fares (GBFS)', url: 'https://api.mobidata-bw.de/sharing/gbfs/v3/voi_de/system_pricing_plans' },
    { title: 'Voi: Stuttgart zones (NeTEx)', url: 'https://api.voiapp.io/gbfs/open/v1/175/netex.xml' },
    { title: 'MobiData BW: Bolt Stuttgart prices and areas (GBFS)', url: 'https://api.mobidata-bw.de/sharing/gbfs/v3/bolt_stuttgart/gbfs' },
    { title: 'MobiData BW: Dott Stuttgart prices and areas (GBFS)', url: 'https://api.mobidata-bw.de/sharing/gbfs/v3/dott_stuttgart/gbfs' },
    { title: 'MobiData BW: Lime Baden-Württemberg prices and zones (GBFS)', url: 'https://api.mobidata-bw.de/sharing/gbfs/v3/lime_bw/gbfs' },
    { title: 'Bolt: terms for e-vehicles in Germany, from 1 December 2026 (German)', url: 'https://bolt.eu/de-de/legal/micromobility/tnc-e-vehicles/' },
    { title: 'Dott: terms for Germany, 23 September 2025 (German)', url: 'https://ridedott.com/de/allgemeine/deutschland/' },
    { title: 'Fines catalogue (BKatV), annex with the fines (German)', url: 'https://www.gesetze-im-internet.de/bkatv_2013/anlage.html' },
    { title: 'Driving Licence Regulation (FeV), Annex 13: points (German)', url: 'https://www.gesetze-im-internet.de/fev_2010/anlage_13.html' },
    { title: 'Federal Law Gazette 2026 I No. 32: eKFV, fines catalogue and StVO amended from 1 March 2027 (German)', url: 'https://www.recht.bund.de/bgbl/1/2026/32/VO.html' },
  ],
};

export default guide;
