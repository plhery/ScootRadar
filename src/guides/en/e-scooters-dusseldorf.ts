import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'en',
  slug: 'e-scooters-dusseldorf',
  topic: 'dusseldorf',
  name: 'Renting an e-scooter in Düsseldorf',
  title: 'E-scooters Düsseldorf 2026: apps, prices, parking, Rheinbahn',
  description: 'E-scooters in Düsseldorf: Lime, Bolt and Voi since 1 December 2026, Voi at €0.30 a minute, station-only parking in the centre, fines and the Rheinbahn ban.',
  headline: 'E-scooters in Düsseldorf: the three apps since December 2026, prices, SharingStations and the Rheinbahn ban',
  lede: 'To rent an e-scooter in Düsseldorf, use the Lime, Bolt or Voi app: since 1 December 2026 these three hold the city’s sharing concessions, at first for three years. Voi charges €0.30 a minute and nothing to unlock (as of 6 December 2026). Ride on the cycle path, never the pavement. In the Altstadt, Carlstadt, Stadtmitte and on the Königsallee you can end a ride only at a marked SharingStation. Rheinbahn bans e-scooters from its buses and trains.',
  published: '2026-12-06',
  updated: '2026-12-06',
  city: 'de:Düsseldorf',
  sections: [
    {
      heading: 'Which e-scooter apps work in Düsseldorf?',
      blocks: [
        'Since 1 December 2026, **Lime**, **Bolt** and **Voi** have run e-scooter and pedelec sharing in Düsseldorf: the city awarded them its concessions, at first for three years. The [Düsseldorf map](map:de:Düsseldorf) shows the scooters of all three. Dott is not among them. The city says the three will also be built into Rheinbahn’s **redy** app.',
        'German law lets you ride an e-scooter from 14 without a licence or a helmet. Bolt rents only to over-18s under its German terms. First time? Read [how to rent an e-scooter](guide:how-to-rent).',
      ],
    },
    {
      heading: 'What does an e-scooter cost in Düsseldorf?',
      blocks: [
        'Voi publishes its Düsseldorf price as open data: **€0 to unlock and €0.30 a minute** (as of 6 December 2026), so ten minutes cost €3 and twenty €6. Bolt advertises **from €0.15 a minute** plus a small unlock fee, a from-price for all of Germany that Bolt says varies by place, and sells passes, with unlimited unlocks from €0.99 a month. Lime shows its price in the app before you unlock.',
        'Bad parking can cost more than the ride. Bolt charges €15 if the scooter isn’t parked by its rules and a clear photo at the end of the ride doesn’t show that it was, and up to €100 to collect a scooter parked outside its permitted parking area.',
      ],
    },
    {
      heading: 'Where you can ride in Düsseldorf',
      blocks: [
        'Ride on the cycle path, the cycle lane or the advisory lane (Schutzstreifen) wherever there is one; only where there is none do you ride on the road. Pavements and pedestrian zones are off limits unless a sign allows e-scooters.',
        'Parks are off limits too. Düsseldorf’s street bylaw (Straßenordnung) bans motor vehicles, which in German law include e-scooters, from its public green spaces, cemeteries, playgrounds, woods and shore areas (Uferzonen), for riding and parking alike (§ 5).',
        'German fines apply, and several change on 1 March 2027 (more in [e-scooter rules in Germany](guide:german-rules)):',
        {
          table: {
            caption: 'E-scooter fines in Düsseldorf: today and from 1 March 2027 (German fines catalogue)',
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
        'From 0.5 ‰ of alcohol you face €500, 2 points and a one-month driving ban, €1,000 and three months with one earlier offence on record, €1,500 with more. Under 21 or on probation, any alcohol costs €250 and a point. From 1.1 ‰ riding is a crime.',
      ],
    },
    {
      heading: 'Where to park: SharingStations and no-parking zones',
      blocks: [
        'In the city centre, the Altstadt, Carlstadt and Stadtmitte (zone A, about 2.8 km²), you can end a ride only at a **SharingStation**: a bay marked on the ground in white with the word “SharingStation” and a sign. Outside the stations your app won’t end the ride, and the rental runs on until you park in one. On the Königsallee, free-floating parking ended on 5 October 2022, when the city set aside six bays there.',
        'Across the city, no-parking zones around the stations cover about 12 km², so outside the centre too your app may send you to a station. Connected Mobility Düsseldorf (CMD), the city’s mobility company, counts **378 SharingStations**, the largest network in North Rhine-Westphalia.',
        {
          note: 'If the app won’t end your ride, you are in a no-parking zone, shown red in the app: ride on to a station. At the edge of a zone, GPS drift can block the end of a ride; ride a little further into the service area. You pay until the ride ends.',
        },
        'Elsewhere, park the scooter upright where it blocks no path, pavement, cycle path, zebra crossing, pedestrian light, stop, driveway or entrance. A scooter in your way? Report it at scooter-melder.de, which passes it to the operator.',
      ],
    },
    {
      heading: 'Christmas market, Carnival and the Rheinkirmes',
      blocks: [
        'For big events CMD closes some SharingStations and sets up temporary ones; the operators’ apps show them.',
        {
          list: [
            '**Christmas market 2026** (20 November to 30 December): the KÖ I station is closed until 17 January 2027, with a stand-in on Corneliusplatz; KÖ II, KÖ III and Schadowstraße I and II until 4 January 2027, with a stand-in in the Schadowstraße.',
            '**Carnival:** from 9 to 18 February 2026 CMD closed some stations for safety and added stand-ins, such as Martin-Luther-Platz and Gustaf-Gründgens-Platz. Carnival 2027 peaks between Altweiber, Thursday 4 February, and Rosenmontag, 8 February: check your app for closures.',
            '**Rheinkirmes:** for the 2026 fair (17 to 26 July), CMD set up twelve temporary stations from 14 to 27 July, among them Kirmes I and II, Rheinallee, Barbarossaplatz and Theodor-Heuss-Brücke, and emptied and closed the Jugendherberge station. The 2027 fair runs from 16 to 25 July.',
          ],
        },
      ],
    },
    {
      heading: 'Rheinbahn, trains, the airport and Düsselbike',
      blocks: [
        'Since 1 March 2024 you may not take an e-scooter on Rheinbahn’s buses, trams or Stadtbahn trains, because of the fire risk. Pedelecs, electric wheelchairs and four-wheeled mobility scooters for people with reduced mobility may still travel.',
        'On Deutsche Bahn’s long-distance trains (ICE, IC/EC) your own scooter travels free as hand luggage if it is folded and safely stowed, and you don’t remove or charge the battery on board. On local trains, VRR’s tariff counts a fully folded e-scooter as hand luggage, but each transport company may exclude e-scooters, even folded ones.',
        '**Düsseldorf Airport:** the DUSsharing hub, two minutes’ walk from the terminal beside the rental car centre and the P7 car park (via Towerstraße), has e-scooters and e-bikes from Lime, Bolt and Voi.',
        '**Düsselbike**, the city’s rental bike since July 2026, can be the cheaper choice: €1 per 15 minutes, at most €15 a day, booked in the Donkey Republic app or in redy and returned at a Düsselbike station or a SharingStation.',
      ],
    },
    {
      heading: 'How Düsseldorf regulates shared e-scooters',
      blocks: [
        'Since April 2022 operators have needed a special-use permit (Sondernutzungserlaubnis) to rent out e-scooters on the street. The city then cut the fleet from 12,700 to 8,400 scooters: at most 1,800 in zone A, 4,900 in the districts around it (zone B) and 1,700 in the rest of the city (zone C). Operators pay €50 a year per scooter in zones A and B and €30 in zone C (fee schedule in force since 1 January 2026).',
        'On 26 November 2026 the city announced that it had awarded concessions for e-scooter and pedelec sharing to Lime, Bolt and Voi, from 1 December 2026, at first for three years. The tender provided for a two-year extension unless notice is given, and the special-use permit stays the legal basis. The concessions require:',
        {
          list: [
            'service across the whole city, with a minimum and a maximum fleet for each operator and a cap on the total number of e-scooters and pedelecs;',
            'at least 15% of each fleet as pedelecs;',
            'quick removal of vehicles parked in the way when they endanger others, and joint checks of the SharingStations by the three operators;',
            'zero-emission vehicles for battery swaps and moving scooters.',
          ],
        },
      ],
    },
    {
      heading: 'Did you know? Düsseldorf e-scooter facts',
      blocks: [
        {
          list: [
            '**From one station to 300 in four and a half years:** the first SharingStation opened in February 2022 on Horionplatz in Carlstadt, the 100th in August 2023 on Gustaf-Gründgens-Platz, the 200th in November 2024 on Eckenerstraße in Unterrath and the 300th in July 2026 at Blücherstraße 1a in Pempelfort.',
            '**5.2 million rides:** shared e-scooters and rental bikes made over 5.2 million trips in Düsseldorf in 2025, with peaks between 7 and 9 am and between 3 and 7 pm, which the city reads as commuting and everyday travel.',
            '**Strike day:** when local transport was on strike on Friday 21 February 2025, shared e-scooters and bikes were ridden about 2.3 times as often as the Friday before and covered 50,227 km instead of 13,469 km.',
            '**Kirmes rush:** in the ten days of the 2025 Rheinkirmes riders made 209,466 shared trips, almost 30% more than in 2024. Friday 18 July 2025 alone brought 28,204, the busiest day for shared scooters and bikes in 2025 up to then.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Which e-scooter apps can I use in Düsseldorf?',
      answer: 'Lime, Bolt and Voi, which have held the city’s sharing concessions since 1 December 2026; Dott is not among them. You need no driving licence; Bolt rents only to over-18s.',
    },
    {
      question: 'How much does a 10-minute e-scooter ride cost in Düsseldorf?',
      answer: '€3 with Voi, which charges €0.30 a minute and nothing to unlock (as of 6 December 2026). Bolt advertises from €0.15 a minute plus an unlock fee, a from-price for all of Germany. Lime shows its price in the app.',
    },
    {
      question: 'Why won’t the app let me end my ride in the Altstadt or on the Kö?',
      answer: 'In the Altstadt, Carlstadt, Stadtmitte and on the Königsallee, and in the no-parking zones around the stations elsewhere, you can end a ride only at a SharingStation, marked in white on the ground and by a sign. Ride on to one: you pay until the ride ends.',
    },
    {
      question: 'Can I take an e-scooter on Rheinbahn trams and buses?',
      answer: 'No. Since 1 March 2024 Rheinbahn has banned e-scooters from its buses, trams and Stadtbahn trains because of the fire risk. Deutsche Bahn’s long-distance trains still take your own folded scooter as hand luggage.',
    },
    {
      question: 'Can I rent an e-scooter at Düsseldorf Airport?',
      answer: 'Yes. The DUSsharing hub, two minutes’ walk from the terminal beside the P7 car park, has e-scooters and e-bikes from Lime, Bolt and Voi.',
    },
  ],
  sources: [
    { title: 'Kraftfahrt-Bundesamt: Bundeseinheitlicher Tatbestandskatalog, no. 608000, carrying a passenger on an e-scooter, €10 (database of 8 October 2026, German)', url: 'https://www.kba.de/DE/Themen/ZentraleRegister/FAER/BT_KAT_OWI/btkat_node.html' },
    { title: 'City of Düsseldorf: e-scooter and pedelec sharing newly regulated, Lime, Bolt and Voi from 1 December 2026, 26 November 2026 (German)', url: 'https://www.duesseldorf.de/aktuelles/news/detailansicht/newsdetail/e-scooter-und-pedelec-sharing-neu-geregelt-1' },
    { title: 'City of Düsseldorf: concession notice for e-scooter and pedelec sharing, EU notice 461064-2026, 6 July 2026 (PDF, German)', url: 'https://ted.europa.eu/de/notice/461064-2026/pdf' },
    { title: 'City of Düsseldorf: special-use permits for e-scooters and the caps for zones A to C (German)', url: 'https://www.duesseldorf.de/verkehrsmanagement/mobil-in-duesseldorf/clever-unterwegs/e-scooter/sondernutzungserlaubnis-fuer-e-scooter' },
    { title: 'ddorf-aktuell: Düsseldorf cuts its e-scooter fleet from 12,700 to 8,400, 22 February 2022 (German)', url: 'https://www.ddorf-aktuell.de/?p=46566' },
    { title: 'City of Düsseldorf: fee schedule for special uses of streets, in force from 1 January 2026 (German)', url: 'https://www.duesseldorf.de/stadtrecht/6/66/66-101-1' },
    { title: 'City of Düsseldorf: new rules restrict e-scooter parking on the Kö, 5 October 2022 (German)', url: 'https://www.duesseldorf.de/aktuelles/news/detailansicht/newsdetail/neue-regeln-schraenken-e-scooter-parken-auf-der-koe-ein-1' },
    { title: 'City of Düsseldorf: 300th SharingStation opened, 13 July 2026 (German)', url: 'https://www.duesseldorf.de/aktuelles/news/detailansicht/newsdetail/300-sharingstation-eroeffnet-1' },
    { title: 'City of Düsseldorf: street bylaw (Straßenordnung), §§ 1 and 5 on parks and green spaces (German)', url: 'https://www.duesseldorf.de/stadtrecht/3/32/32-101' },
    { title: 'CMD: SharingStations in Düsseldorf, parking rules and FAQ (German)', url: 'https://www.cmd.nrw/mobilitaetsangebote/sharingstation' },
    { title: 'CMD: closed and stand-in SharingStations, Christmas market 2026 (German)', url: 'https://www.cmd.nrw/ausweichstandorte-und-sperrungen-von-sharingstationen' },
    { title: 'CMD: temporary SharingStations for the Rheinkirmes 2026, archived 22 July 2026 (German)', url: 'https://web.archive.org/web/20260722020452/https://www.cmd.nrw/ausweichstandorte-und-sperrungen-von-sharingstationen' },
    { title: 'CMD: SharingStations at Carnival 2026, 11 February 2026 (German)', url: 'https://www.cmd.nrw/blog/duesseldorf-helau-so-kommt-ihr-zu-euren-karnevalsveranstaltungen' },
    { title: 'Karneval in Düsseldorf: dates for 2027 (German)', url: 'https://www.karneval-in-duesseldorf.de/' },
    { title: 'Rheinkirmes Düsseldorf: dates for 2027 (German)', url: 'https://www.rheinkirmes-duesseldorf.de/' },
    { title: 'CMD: temporary SharingStations at the Rheinkirmes 2025 and how they were used (German)', url: 'https://www.cmd.nrw/blog/temporaere-sharingstationen-zur-rheinkirmes-so-gut-wurden-sie-genutzt' },
    { title: 'CMD: e-scooter and bike use on the transport strike day of 21 February 2025 (German)', url: 'https://www.cmd.nrw/blog/oepnv-streik-so-stark-stieg-die-nutzung-von-e-scootern-und-bikes' },
    { title: 'CMD: Düsselbike, prices and student terms (German)', url: 'https://www.cmd.nrw/duesselbike' },
    { title: 'Voi: open fare and zone data for Düsseldorf and Neuss (NeTEx)', url: 'https://api.voiapp.io/gbfs/open/v1/174/netex.xml' },
    { title: 'Bolt: e-scooter rentals in Germany (German)', url: 'https://bolt.eu/de-de/scooters/' },
    { title: 'Bolt: terms for e-vehicles in Germany, valid from 1 December 2026 (German)', url: 'https://bolt.eu/de-de/legal/micromobility/tnc-e-vehicles/' },
    { title: 'Scooter-Melder: reporting badly parked e-scooters (German)', url: 'https://www.scooter-melder.de/' },
    { title: 'Rheinbahn: questions about travelling, the e-scooter ban from 1 March 2024 (German)', url: 'https://www.rheinbahn.de/service/faq/rund-um-die-fahrt' },
    { title: 'Rheinbahn: safety on buses and trains, the exemptions from the e-scooter ban (German)', url: 'https://www.rheinbahn.de/fahren/gut-zu-wissen/sicherheit' },
    { title: 'VRR: tariff handbook, as of 1 July 2026 (PDF, German)', url: 'https://www.vrr.de/fileadmin/user_upload/pdf/service/downloads/Tarifhandbuch/VRR_Handbuch_2026.pdf' },
    { title: 'Deutsche Bahn: taking an e-scooter on long-distance trains (German)', url: 'https://www.bahn.de/faq/15was-muss-ich-bei-der-mitnahme-meines-e-tretrollers-oder-e-scooter-beachten' },
    { title: 'Düsseldorf Airport: DUSsharing hub (German)', url: 'https://www.dus.com/de-de/anreisen/dussharing-hub' },
    { title: 'Elektrokleinstfahrzeuge-Verordnung (eKFV), current text (German)', url: 'https://www.gesetze-im-internet.de/ekfv/BJNR075610019.html' },
    { title: 'Fines catalogue (BKatV), annex with the fines (German)', url: 'https://www.gesetze-im-internet.de/bkatv_2013/anlage.html' },
    { title: 'Driving Licence Regulation (FeV), Annex 13: points (German)', url: 'https://www.gesetze-im-internet.de/fev_2010/anlage_13.html' },
    { title: 'Federal Law Gazette 2026 I No. 32: regulation amending the eKFV, the fines catalogue and the StVO, 30 January 2026 (German)', url: 'https://www.recht.bund.de/bgbl/1/2026/32/VO.html' },
  ],
};

export default guide;
