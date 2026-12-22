import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'en',
  slug: 'e-scooters-gavle',
  topic: 'gavle',
  name: 'E-scooters in Gävle, Sweden',
  title: 'E-scooters Gävle: Voi has left, a new tender for 2027',
  description: 'E-scooters in Gävle: Voi’s contract has run out and none are for hire until a new tender for 2027. The usual May–October season, slow zones, parking and fines.',
  headline: 'E-scooters in Gävle: none to rent until the 2027 tender, and where to ride and park',
  lede: 'There are no e-scooters to rent in Gävle this winter. Voi, the only company the municipality allowed, took its scooters away at the end of November 2026, when its contract had run out, and Gävle kommun will choose the operator for 2027 by a new tender, Gefle Dagblad reported on 25 November. Hire scooters are normally out from May to October, the municipality says. In 2026 a Voi cost SEK 10 to unlock and SEK 3 a minute, so 10 minutes cost SEK 40. The rules stay the same for your own scooter and for the next company’s: ride on the cycle lane or the road, never on the pavement; under-15s must wear a helmet; park a hire scooter in an approved place, such as a cycle rack.',
  published: '2026-10-29',
  updated: '2026-12-22',
  sections: [
    {
      heading: 'Electric scooter rental in Gävle: Voi has left, and a new tender decides 2027',
      blocks: [
        'Gävle chooses its e-scooter company by public procurement, and only the winner may put out hire e-scooters and e-bikes in the town. Voi won the last one, and ran the service from spring 2023. Its contract has run out, and the municipality will procure the operator for 2027 as it did for the last four seasons, Gefle Dagblad reported on 25 November 2026. Voi’s scooters were gone from the streets on 29 November. Until then, Gävle kommun (the Municipality of Gävle) allowed (page updated 11 September 2026):',
        {
          table: {
            caption: 'E-scooter companies in Gävle in the 2026 season',
            head: ['Company', 'Allowed in Gävle, as the municipality says'],
            rows: [
              ['Voi', 'Yes, the only one, under the agreement it won, which has run out'],
              ['Bolt, Lime, Qick, Ryde and others', 'No'],
            ],
          },
        },
        'At 15:55 on Thursday 29 October 2026 our map showed about 940 Voi scooters in Gävle as they stood at that moment: a snapshot, not the fleet size.',
      ],
    },
    {
      heading: 'How much did a Voi scooter cost in Gävle?',
      blocks: [
        'In November 2026 Voi’s open data gave SEK 10 to unlock and SEK 3 a minute in Gävle, so 10 minutes cost SEK 40 and 20 minutes SEK 70. The next company sets its own prices, and shows them in its app before you unlock.',
        'New to hire scooters? See [how to rent an e-scooter](guide:how-to-rent).',
      ],
    },
    {
      heading: 'Gävle kommun’s terms under Voi: the season, slow zones and removals',
      blocks: [
        'A Gävle kommun traffic planner told a Swedish cycling conference (Cykelkonferensen) in 2023 that the municipality had tendered the service as a concession in September and October 2022, signed the contract in December 2022 and started it in spring 2023, for two years with two optional one-year extensions (“2+1+1”). The municipality’s own page (updated 11 September 2026) says:',
        {
          list: [
            '**The season:** e-scooters and e-bikes are normally out in the snow-free season, May to October.',
            '**Slow zones:** in the low-speed zones the scooter limits its own speed. They include Drottninggatan, parts of Nygatan and Centralplan.',
            '**Ending a ride:** park in a designated place in central Gävle, such as a cycle rack; the app shows every approved place. Outside central Gävle you can’t end a ride just anywhere.',
            '**Removals:** Voi’s operations team watches the fleet every day and moves scooters and e-bikes that are badly parked, outside the operating area or bunched together, most of them in the mornings and evenings.',
          ],
        },
        'Our map draws Drottninggatan’s pedestrian street, from Vågskrivargatan to Centralplan, and Centralplan as slow zones from zoom 14, credited to the municipality, on OpenStreetMap’s streets.',
        'On 5 May 2026 the municipality said the scooters were back for the season; they were still out on 29 October. On those 2+1+1 terms, 2026 was the last season the agreement could cover, so check the municipality’s page before spring for the new operator.',
      ],
    },
    {
      heading: 'E-scooter rules in Sweden: what applies in Gävle',
      blocks: [
        'An e-scooter, or elsparkcykel as Gävle kommun’s own pages call it, counts as a bicycle if it goes no faster than 20 km/h and its motor is rated at no more than 250 W, says the Swedish Transport Agency (Transportstyrelsen, 14 August 2026), so cyclists’ rules apply. The law sets no minimum age; under-15s must wear a helmet, and the agency recommends one for everyone.',
        {
          table: {
            caption: 'E-scooter rules in Gävle and who sets them, October 2026',
            head: ['Rule', 'What it means', 'Set by', 'If you break it'],
            rows: [
              ['Where to ride', 'The cycle lane if there is one, otherwise the road; from 15 you may use the road anyway, with care, where the limit is 50 km/h or less', 'The law', 'SEK 500'],
              ['Pavements', 'Never ride on a pavement or footway; you may wheel the scooter there', 'The law', 'SEK 500'],
              ['Pedestrian streets', 'Walking pace; give way to people on foot', 'The law', 'SEK 1,000'],
              ['Red lights', 'Stop, as on a bicycle', 'The law', 'SEK 1,500'],
              ['One rider', 'No passengers', 'The law', 'SEK 500 for the rider and SEK 500 for the passenger'],
              ['Helmet', 'Compulsory under 15, recommended for all', 'The law', 'No fine for the rider'],
              ['Alcohol', 'No fixed limit, but you may not ride if drink or drugs stop you riding safely', 'The law', '–'],
              ['Slow zones', 'The scooter limits its own speed there', 'The municipality, with Voi', '–'],
              ['Parking', 'In an approved place, such as a cycle rack; never on a pavement, footway or cycle lane, nor where it blocks the way', 'The law since 1 September 2022; the municipality', 'A parking fine, the municipality warns'],
            ],
          },
        },
        'The police issue these fines on the spot (ordningsbot), at the amounts for cyclists set by the Prosecutor-General (1 November 2025). The same national rules apply in Stockholm and Uppsala: see our [Stockholm guide](guide:stockholm) and [Uppsala guide](guide:uppsala).',
      ],
    },
    {
      heading: 'Where to park an e-scooter in Gävle',
      blocks: [
        'Since 1 September 2022 Swedish law has banned leaving an e-scooter on a footway or cycle lane except in a marked parking place or a cycle rack. Gävle kommun says you may not park on a pavement, footway or cycle path, nor leave a scooter where it blocks one, and that riders who park wrongly risk a parking fine.',
        'In autumn 2025 the municipality tried out new racks for Voi’s scooters and e-bikes in central Gävle; it says they made free scooters easier to find and the streets tidier and safer, so they came back at the start of the 2026 season, mainly near Stortorget, Gävle central station, the town hall (Rådhuset) and Kungsbäck (5 May 2026). The municipality also plans to mark parking places on the ground.',
        'To report a badly parked scooter, tell the company through the QR code on it or its website, as the municipality said of Voi’s.',
        {
          note: 'In Gävle a hire scooter belongs in an approved parking place, such as a cycle rack, never on the pavement or a foot-and-cycle path. The app shows where ending a ride is allowed.',
        },
      ],
    },
    {
      heading: 'Where to ride: the station, the university, Boulognerskogen and Furuvik',
      blocks: [
        'Ride on the cycle lane, or the road, and expect your scooter to slow down on Drottninggatan, parts of Nygatan and Centralplan. Outside central Gävle you can’t end a ride just anywhere, so check the app before you ride out to Furuvik. Each landowner below sets its own rules:',
        {
          table: {
            caption: 'What the owners of these places say, October 2026',
            head: ['Place', 'Who says so', 'What it says'],
            rows: [
              ['University of Gävle (Högskolan i Gävle), Kungsbäcksvägen 47', 'The university', 'No e-scooters, bicycles or other wheeled transport indoors: you may not ride or use them in its buildings, and for fire safety no bike batteries may be taken in (11 June 2026). Some of the municipality’s racks are near Kungsbäck'],
              ['Boulognerskogen', 'Gävle kommun', 'Cycling in the park is fine, on pedestrians’ terms, along the signposted foot-and-cycle paths (October 2025)'],
              ['Furuviksparken', 'Furuvik', 'About 10 km south of Gävle, reached by an asphalted, lit cycle path all the way from town, by bus 501 or by train, whose platform is just outside the main entrance'],
            ],
          },
        },
      ],
    },
    {
      heading: 'Can you take an e-scooter on an X-trafik bus or the train?',
      blocks: [
        'X-trafik, the public transport of Gävleborg county, lets you bring a folding e-scooter free of charge as hand luggage on its town buses, regional buses and X-tåg trains, if there is room. It must stay fully folded for the whole trip and be no larger than 120 cm and no heavier than 15 kg. An e-scooter that doesn’t fold may not come aboard any X-trafik vehicle, and you may not charge a battery on board. End a hire-scooter ride at a rack near the stop before you board.',
        '**On SJ’s trains**, SJ says, fold the e-scooter and put it in the luggage rack or under the seat in front of you, not overhead; you may not charge it on board.',
      ],
    },
    {
      heading: 'Did you know?',
      blocks: [
        {
          list: [
            '**Over half a million rides.** In 2025, 27,214 people made 587,872 e-scooter trips in Gävle, the municipality said on 5 May 2026.',
            '**Picked by tender.** Gävle chose one company for its hire scooters through a concession tender in 2022, and Voi’s service under the contract began in spring 2023, a municipal traffic planner said in 2023.',
            '**40 to 80 moves a day.** Voi’s team usually moved 40 to 80 scooters and e-bikes a day in Gävle, most in the mornings and evenings, the municipality says.',
            '**A park from 1865.** Boulognerskogen was added to the town park in 1865 and, together with Stadsträdgården (the town garden), is one of Sweden’s largest town parks, the municipality says.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Which e-scooter companies operate in Gävle?',
      answer: 'None now. Voi was the only one allowed; its contract has run out and its scooters left at the end of November 2026. Gävle kommun will choose the operator for 2027 by a new tender, Gefle Dagblad reported on 25 November.',
    },
    {
      question: 'Can you rent an e-scooter in Gävle in winter?',
      answer: 'No. The municipality says hire scooters are normally out in the snow-free season, May to October, and Voi, the last company, left at the end of November 2026.',
    },
    {
      question: 'Where can I park a hire scooter in Gävle?',
      answer: 'In an approved place, such as a cycle rack; the app shows them all. Never on a pavement or foot-and-cycle path. Outside central Gävle you can’t end a ride just anywhere.',
    },
    {
      question: 'How old do you have to be to ride a hire scooter in Gävle?',
      answer: 'Swedish law sets no minimum age, but under-15s must wear a helmet. A hire company may set its own age limit.',
    },
    {
      question: 'Can I take an e-scooter on an X-trafik bus in Gävle?',
      answer: 'Only one that folds, kept fully folded, no larger than 120 cm and no heavier than 15 kg, if there is room. An e-scooter that doesn’t fold may not come aboard.',
    },
  ],
  sources: [
    { title: 'Gävle kommun: Hyr elsparkcykel och elcykel i Gävle, renting an e-scooter (updated 11 September 2026)', url: 'https://www.gavle.se/bygga-trafik-och-miljo/cykla-i-gavle/hyr-elsparkcykel-och-elcykel-i-gavle/' },
    { title: 'Gävle kommun: Smarter parking for the season’s e-bikes and e-scooters (5 May 2026)', url: 'https://www.gavle.se/bygga-trafik-och-miljo/smartare-parkering-for-sasongens-elcyklar-och-elsparkcyklar/' },
    { title: 'Gävle kommun: Upphandlad mikromobilitet, procured micromobility, Cykelkonferensen 2023 (Drive Sweden)', url: 'https://www.drivesweden.net/sites/default/files/2024-03/rt9_upphandling-enligt-luk-erfarenheter-fran-gavle.pdf' },
    { title: 'Gävle kommun: Boulognerskogen (updated 16 October 2025)', url: 'https://www.gavle.se/kultur-och-fritid/natur-och-friluftsliv/parker-och-natur/parker/boulognerskogen/' },
    { title: 'Transportstyrelsen: Elsparkcykel (updated 14 August 2026)', url: 'https://www.transportstyrelsen.se/sv/vagtrafik/fordon/fordonsregler/regler-for-olika-fordonsslag/elsparkcykel/' },
    { title: 'Riksdagen: Trafikförordningen (1998:1276)', url: 'https://www.riksdagen.se/sv/dokument-och-lagar/dokument/svensk-forfattningssamling/trafikforordning-19981276_sfs-1998-1276/' },
    { title: 'Åklagarmyndigheten: Fixed fines, annex 1A (1 November 2025)', url: 'https://www.aklagare.se/globalassets/dokument/ordningsbotskatalog/bilaga-1a.pdf' },
    { title: 'Gefle Dagblad: Voi-avtalet har löpt ut, Voi’s contract has run out, 25 November 2026', url: 'https://www.gd.se/gavle/voi-avtalet-slut-nu-vantar-ny-upphandling' },
    { title: 'Voi: Open data for Gävle, zone 296 (NeTEx, published 6 November 2026)', url: 'https://api.voiapp.io/gbfs/open/v1/296/netex.xml' },
    { title: 'X-trafik: Cykel i kollektivtrafiken, bikes and e-scooters on board (read 6 November 2026)', url: 'https://xtrafik.se/cykel-i-kollektivtrafiken' },
    { title: 'SJ: Luggage rules', url: 'https://www.sj.se/en/about-sj/terms-and-conditions/luggage-rules' },
    { title: 'Högskolan i Gävle: Ordningsregler på campus, campus rules (11 June 2026)', url: 'https://www.hig.se/student/din-studiemiljo/ditt-campus/ordningsregler-pa-campus' },
    { title: 'Högskolan i Gävle: Contact and maps (11 September 2026)', url: 'https://www.hig.se/om-hogskolan/kontakt-och-kartor' },
    { title: 'Furuvik: Hitta hit, getting there (read 29 October 2026)', url: 'https://www.furuvik.se/hitta-hit' },
  ],
};

export default guide;
