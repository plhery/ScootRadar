import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'en',
  slug: 'e-scooters-essen',
  topic: 'essen',
  name: 'Renting an e-scooter in Essen',
  title: 'E-scooters in Essen 2026: apps, parking bays & Ruhrbahn ban',
  description: 'E-scooters in Essen: Bolt, Dott, Lime, Ryde and Voi, the 54 city-centre parking bays, the no-ride zones and fines, and why Ruhrbahn bans scooters.',
  headline: 'E-scooters in Essen: apps, the city-centre parking bays, no-ride zones and the Ruhrbahn ban',
  lede: 'To rent an e-scooter in Essen, use the Bolt, Dott, Lime, Ryde or Voi app; Bolt, Dott and Ryde rent only to over-18s. Since 1 January 2026 a ride in the city centre can end only on one of 54 marked bays. Ride on the cycle path, never the pavement, and keep out of the city’s no-ride zones, from Kettwiger Straße to the parks, the bridges and the paths along the Ruhr. Ruhrbahn has banned e-scooters from its buses, trams and U-Bahn since 1 March 2024.',
  published: '2026-12-06',
  updated: '2026-12-24',
  city: 'de:Essen',
  sections: [
    {
      heading: 'Which e-scooter apps work in Essen?',
      blocks: [
        '**Bolt**, **Dott**, **Lime**, **Ryde** and **Voi** rent out e-scooters in Essen, and the city’s December 2024 list of operators also named **RideMovi**. In September 2026 the city counted six operators with about 5,200 scooters between them, up from three at the start. Free scooters show on the [Essen map](map:de:Essen). Tier riders now use the Dott app: Dott’s German terms name TIER Mobility SE as the company you rent from.',
        'German law lets you ride an e-scooter from 14 without a licence or a helmet. Bolt, Dott and Ryde rent only to over-18s under their German terms; Lime and Voi show their minimum age in the app. First time? Read [how to rent an e-scooter](guide:how-to-rent).',
      ],
    },
    {
      heading: 'What does an e-scooter cost in Essen?',
      blocks: [
        'Bolt advertises **from €0.15 a minute** plus a small unlock fee, a from-price for all of Germany that it says varies by place, and passes with unlimited unlocks **from €0.99 a month** (as of December 2026). The other apps show their Essen price before you unlock.',
        'Bad parking can cost more than the ride. Bolt charges €15 if the scooter isn’t parked by its rules and a clear photo at the end of the ride doesn’t show that it was, and up to €100 to collect a scooter parked outside its permitted parking area. Dott’s German terms let it charge up to €300 if you ignore its parking and locking instructions and it has to fetch the scooter; where riders break the rules in Essen, Dott told Radio Essen in October 2026, penalties go as far as a blocked account. Ryde can charge up to €50 if you take a scooter outside its operating area, and may end a ride by itself after 60–65 minutes.',
      ],
    },
    {
      heading: 'Where to park: the city-centre bays',
      blocks: [
        'Since 1 January 2026 you can end a ride in the city centre, the Stadtkern and parts of the Nord-, West-, Ost- and Südviertel, only on a marked bay. There are 54; the city named sites such as Hirschlandplatz, the Lichtburg, the GOP, Limbecker Platz, Kennedyplatz, Gänsemarkt, Europaplatz, Grüne Mitte, Gildehof and Rheinischer Platz. Each bay has a blue parking sign with an “E-Scooter” plate and white corner lines, and the apps’ geofencing lets a ride end only there: anywhere else the minutes keep running.',
        'The rule came with the renewal of the operators’ special-use permits (Sondernutzungserlaubnisse) from 1 January 2026. The plan the council adopted on 26 February 2025 splits the city into 290 hexagonal cells (Waben) 300 m across. Where scooters are much used, each cell gets one or two bays for at least six scooters, ideally 150–200 m apart and never more than 300 m; where few are used, free-floating stays.',
        'The city brings the bays in district by district, and the rule applies in each phase only once all its bays are in place:',
        {
          list: [
            '**Phase 1:** the city centre, in force since 1 January 2026;',
            '**Phase 2:** Holsterhausen and Frohnhausen, which were to get their bays in autumn 2026, Radio Essen reported on 13 October 2026;',
            '**Phase 3:** Südviertel, Rüttenscheid and Huttrop;',
            '**Phase 4:** Altendorf, Altenessen-Süd, Steele and Kray;',
            '**Phase 5:** the district centres of Borbeck, Bochold, Stoppenberg and Freisenbruch.',
          ],
        },
        'Until then you may leave a scooter at the edge of the road or the pavement, or beside bike racks, but not on a cycle path, in front of a driveway or in a bike rack. The city asks you to keep 2 m of pavement clear; its FAQ makes 1.5 m the minimum, and 2 m at busy places such as stations. Report a scooter in your way to its operator through scooter-melder.de.',
      ],
    },
    {
      heading: 'Road rules and fines in Essen',
      blocks: [
        'Ride on the cycle path or cycle lane wherever there is one, even one without a blue sign; only where there is none do you ride on the road (§ 10 eKFV). Pavements and pedestrian zones are off limits unless a sign allows e-scooters, and the city stresses that this holds even with the motor switched off. Several federal rules and fines change on 1 March 2027: see [e-scooter rules in Germany](guide:german-rules).',
        {
          table: {
            caption: 'E-scooter fines in Essen: today and from 1 March 2027 (German fines catalogue)',
            head: ['Offence', 'Today', 'From 1 March 2027'],
            rows: [
              ['Riding on the pavement or in a pedestrian zone', '€15; €20–30 with obstruction, danger or damage', '€25; €30–40'],
              ['Carrying a passenger', 'Banned (§ 8 eKFV): €10', '€25'],
              ['Running a red light', '€60 and 1 point; €100–180 with danger, damage or a red of over a second', 'Unchanged'],
              ['Phone in hand', '€100 and 1 point; €150–200, 2 points and a one-month ban with danger or damage', '€55'],
              ['Parked where it obstructs or endangers others', '€20 if it obstructs, €30 if it endangers', '€55 on a pavement or cycle path; €70–100 with obstruction, danger, damage or over an hour'],
            ],
          },
        },
        'From 0.5 ‰ of alcohol or 3.5 ng/ml of THC you face €500, 2 points and a one-month driving ban, €1,000 and three months with one earlier offence on record, €1,500 with more. Under 21 or on probation, any alcohol or cannabis costs €250 and a point. From 1.1 ‰ riding is a crime, and from 0.3 ‰ it can be, with signs of impairment.',
      ],
    },
    {
      heading: 'Essen’s no-ride zones (Sperrzonen)',
      blocks: [
        'On top of the pedestrian zones, the city’s list of no-ride zones (as of October 2021) keeps e-scooters out of:',
        {
          list: [
            '**The city centre:** Kettwiger Straße, Limbecker Straße, Hirschlandplatz, Burgplatz, the south, east and north sides of Kennedyplatz, Willy-Brandt-Platz (except the through route on its west side), Flachsmarkt, Kopstadtplatz, Viehofer Straße and Viehofer Platz, the Markt, Kornmarkt and Salzmarkt, and round the Münsterkirche;',
            '**District centres:** the market squares of Altenessen, Karnap, Katernberg and Kupferdreh, Frohnhauser Platz, Ehrenzeller Platz in Altendorf, Stadtwaldplatz, Borbeck’s Marktstraße, Kaiser-Otto-Platz, Grendplatz and the shopping streets of Steele, and Grafenstraße and Hufergasse in Werden;',
            '**Everywhere:** all parks and green spaces, cemeteries, woods and bridges, the area round Baldeneysee, and the whole Ruhr, Kettwiger Stausee included.',
          ],
        },
        'Riding in a park can also be fined under the city’s public-order ordinance (Ordnungsbehördliche Verordnung, as amended on 9 October 2026). It bans riding any vehicle in parks and other green spaces, gardens, cemeteries and on the banks of rivers and lakes, and parking on tree beds, lawns or roadside greenery (§ 4(2) no. 2). Unless another law already punishes the act, the fine is at least €5 and at most €500 if negligent, €1,000 if intentional (§ 15(1)).',
        'On 16 September 2026 the council rejected an EBB-FDP motion that would have had operators stop scooters in no-ride zones such as Kettwiger Straße and slow them to 6 km/h near schools, nurseries and stations. The city says the Kraftfahrt-Bundesamt doesn’t allow such controls in a scooter’s type approval, and that only the police may deal with moving riders, so its Ordnungsamt patrols with them.',
      ],
    },
    {
      heading: 'Ruhrbahn, VRR trains and the Mobilitätsgarantie',
      blocks: [
        'Since 1 March 2024 you may not take an e-scooter on Ruhrbahn’s buses, trams or U-Bahn in Essen and Mülheim, because of the risk of battery fires, until there are clear safety standards. Ruhrbahn has been adding e-scooter bays at its mobility hubs (Mobilstationen), the city wrote in September 2026, and asked the operators for more scooters along the line of U-Bahn stations under repair, to relieve its rail replacement service.',
        'Cologne’s KVB and Düsseldorf’s Rheinbahn have the same ban: see e-scooters in [Cologne](guide:cologne) and [Düsseldorf](guide:dusseldorf). On local trains, VRR’s tariff counts a fully folded e-scooter as hand luggage, but each transport company may exclude e-scooters, even folded ones (VRR handbook, July 2026).',
        '**Mobilitätsgarantie NRW:** if your bus or train in North Rhine-Westphalia leaves your stop at least 20 minutes late, or is cancelled, you may switch to a shared e-scooter, a bike, a taxi or a long-distance train. With a valid ticket, the operator of your line refunds up to €30 for a planned departure between 05:00 and 19:59 and up to €60 at other times; claim within 14 days with your ticket and receipt. Strikes and storms don’t count.',
        '**metropolradruhr**, the Ruhr’s bike share, run by Donkey Republic since April 2026, costs €1 an hour, at most €10 a day (December 2026), and users of Ruhrbahn’s ZÄPP app ride the first 30 minutes free. The [Essen map](map:de:Essen) shows its bikes and stations: choose Bikes.',
      ],
    },
    {
      heading: 'Did you know?',
      blocks: [
        {
          list: [
            '**Cyclists filled the reports:** at a joint police and Ordnungsamt check on Kettwiger Straße on 22 July 2026, e-scooter riders got 37 of the 71 warnings, but of the 18 offences reported to the traffic authority, 12 were cyclists’.',
            '**Barcelona and London:** announcing its ban, Ruhrbahn’s operations manager pointed to e-scooters that had caught fire by themselves on underground trains in both cities, both of which have banned them.',
            '**Riders hurt themselves most:** of the 27 people seriously hurt in crashes involving e-scooters in Essen in 2025, 25 were e-scooter riders, police figures show; the city says that is usually because riders go without a helmet.',
            '**Some leeway:** GPS inaccuracy leaves some room, the city told Radio Essen. In the station’s test in January 2026, Bolt and Lime let a ride end about 20 m from a bay, and Voi in front of the Grillo-Theater, some 70 m from the bay on Kennedyplatz.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Which e-scooter apps work in Essen?',
      answer: 'Bolt, Dott (formerly Tier), Lime, Ryde and Voi; the city counted six operators in September 2026. You need no driving licence; Bolt, Dott and Ryde rent only to over-18s.',
    },
    {
      question: 'Why won’t the app let me end my ride in Essen’s city centre?',
      answer: 'Since 1 January 2026 a ride in the city centre can end only on one of its 54 marked bays, which have a blue parking sign, an “E-Scooter” plate and white corner lines. Ride on to a bay: you pay until the ride ends.',
    },
    {
      question: 'Do I have to use a bay in Rüttenscheid or Holsterhausen?',
      answer: 'Not until all the bays of that district’s phase are in place. Holsterhausen and Frohnhausen come next, then the Südviertel, Rüttenscheid and Huttrop. Until then you may park freely, keeping the pavement clear.',
    },
    {
      question: 'Can I ride an e-scooter on Kettwiger Straße, in parks or around Baldeneysee?',
      answer: 'No. Kettwiger Straße is a pedestrian zone and on the city’s list of no-ride zones, as are all parks, cemeteries, woods and bridges, the area round Baldeneysee and the Ruhr. Riding in a park can cost €5 to €500, or up to €1,000 if intentional.',
    },
    {
      question: 'Can I take an e-scooter on Ruhrbahn buses, trams or the U-Bahn?',
      answer: 'No. Since 1 March 2024 Ruhrbahn has banned e-scooters from its buses and trains in Essen and Mülheim because of the risk of battery fires. On local trains, VRR counts a fully folded e-scooter as hand luggage, unless the transport company excludes it.',
    },
  ],
  sources: [
    { title: 'City of Essen: E-scooters (German)', url: 'https://www.essen.de/leben/mobilitaet/escooter_in_essen.de.html' },
    { title: 'City of Essen: E-scooter FAQ (German)', url: 'https://www.essen.de/leben/mobilitaet/escooter_faq.de.html' },
    { title: 'City of Essen: List of e-scooter no-ride zones, as of 11 October 2021 (PDF, German)', url: 'https://media.essen.de/media/wwwessende/aemter/0115_1/E_Scooter_Sperrzonen_Essen_Liste.pdf' },
    { title: 'City of Essen: Ordnungsbehördliche Verordnung, as amended on 9 October 2026 (PDF, German)', url: 'https://media.essen.de/media/wwwessende/aemter/15/SR101neu.pdf' },
    { title: 'City of Essen: Vorlage 1791/2024/6, rules for parking e-scooters, 2nd supplement (PDF, German)', url: 'https://ris.essen.de/sdnetrim/UGhVM0hpd2NXNFdFcExjZe2U9bd3dNfu_UQh29mbOrBDc2tmVdiHN_jdVTD9WQYO/Vorlage_1791-2024-6_2._Nachtrag.pdf' },
    { title: 'City of Essen: Vorlage 1814/2025/6, parking bays in the city centre (13 November 2025, PDF, German)', url: 'https://ris.essen.de/sdnetrim/UGhVM0hpd2NXNFdFcExjZXl84Y_iPtuGpYewWYoq6COFaS26hXQwrWlBvPYc8oFH/Vorlage_1814-2025-6.pdf' },
    { title: 'City of Essen: Rules for parking e-scooters in the Stadtkern, Nordviertel and part of the Südviertel (31 October 2025, German)', url: 'https://www.essen.de/meldungen/pressemeldung_1579970.de.html' },
    { title: 'City of Essen: Vorlage 1016/2026/3, e-scooters on pavements (22 June 2026, PDF, German)', url: 'https://ris.essen.de/sdnetrim/UGhVM0hpd2NXNFdFcExjZYD9LJxeVY7kc72Rcy3P_MYBwaoxDvNv8VPgtU1WBalg/Vorlage_1016-2026-3.pdf' },
    { title: 'City of Essen: Vorlage 1510/2026/6, reply to a petition on e-scooters (10 September 2026, PDF, German)', url: 'https://ris.essen.de/webservice/oparl/v1.0/body/1/files/download/UGhVM0hpd2NXNFdFcExjZYIXsxbs5pymyBvbcDhyJRSSOl08D9pdgVqIEpoAY3RR/Vorlage_1510-2026-6.pdf' },
    { title: 'Essen City Council: Minutes on motion 1268/2026, geofencing for rental e-scooters (16 September 2026, PDF, German)', url: 'https://ris.essen.de/sdnetrim/UGhVM0hpd2NXNFdFcExjZWvXExFJnQere68AKl5EjYLnvUL9Y3nSPwZr0d31vlT3/Beschlusstext_1268-2026-EBB-FDP_-oeffentlich-_Rat_der_Stadt_Essen_16.09.2026.pdf' },
    { title: 'City of Essen: Minutes of the committee for law, public safety and order (2 September 2026, PDF, German)', url: 'https://ris.essen.de/sdnetrim/UGhVM0hpd2NXNFdFcExjZVdgTTLOyWm8oJ4sjNHWJg80b48uRbyFZZhPAZEoYlaQ/Oeffentliche_Niederschrift_Ausschuss_fuer_Recht-_oeffentliche_Sicherheit_und_Ordnung_02.09.2026.pdf' },
    { title: 'Radio Essen: Rental e-scooters in Essen, how well do the parking zones work? (13 October 2026, German)', url: 'https://www.radioessen.de/artikel/leih-e-scooter-in-essen-wie-gut-funktionieren-die-parkzonen-2765055' },
    { title: 'Radio Essen: E-scooter parking bays in Essen tested (30 January 2026, German)', url: 'https://www.radioessen.de/artikel/e-scooter-parkplaetze-in-essen-im-test-2558688' },
    { title: 'Ruhrbahn: No e-scooters on buses and trains from 1 March (23 February 2024, German)', url: 'https://www.ruhrbahn.de/essen/aktuelles/meldung/ab-1-maerz-keine-e-tretroller-mehr-in-bus-und-bahn' },
    { title: 'VRR: Tariff and sales handbook, as of 1 July 2026 (PDF, German)', url: 'https://www.vrr.de/fileadmin/user_upload/pdf/service/downloads/Tarifhandbuch/VRR_Handbuch_2026.pdf' },
    { title: 'mobil.nrw: Mobilitätsgarantie NRW (German)', url: 'https://www.mobil.nrw/fahren/mobigarantie.html' },
    { title: 'RVR: metropolradruhr (German)', url: 'https://www.rvr.ruhr/themen/mobilitaet/metropolradruhr/' },
    { title: 'Ruhrbahn: Bike sharing with metropolradruhr (German)', url: 'https://www.ruhrbahn.de/essen/service/flexibel-mobil-ans-ziel/bikesharing-mit-metropolradruhr' },
    { title: 'Bolt: E-scooters (German)', url: 'https://bolt.eu/de-de/scooters/' },
    { title: 'Bolt: Terms of use for e-vehicles in Germany, valid from 1 December 2026 (German)', url: 'https://bolt.eu/de-de/legal/micromobility/tnc-e-vehicles/' },
    { title: 'Dott: Terms for Germany, updated 23 September 2025 (German)', url: 'https://ridedott.com/de/allgemeine/deutschland/' },
    { title: 'Ryde: Locations', url: 'https://www.ryde-technology.com/Locations' },
    { title: 'Ryde: Terms and conditions for Germany', url: 'https://www.ryde-technology.com/terms-conditions-germany' },
    { title: 'Scooter-Melder (German)', url: 'https://www.scooter-melder.de/' },
  ],
};

export default guide;
