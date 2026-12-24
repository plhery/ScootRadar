import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'en',
  slug: 'e-scooters-san-francisco',
  topic: 'san-francisco',
  name: 'E-scooters in San Francisco',
  title: 'San Francisco scooters 2026: Lime, costs, rules, parking',
  description: 'Lime rents scooters in San Francisco while Spin’s are suspended: what a ride costs, the 18+, licence, helmet and sidewalk rules, where to park, BART and Muni.',
  headline: 'E-scooters in San Francisco: Lime, what a ride costs, the rules, where to park, and where you can’t ride',
  lede: 'You rent e-scooters in San Francisco from Lime. SFMTA’s permits, which run to 30 June 2027, go to Lime and Spin, but Spin suspended its service in the city on 1 December 2026. As of November 2026 Lime’s price under its permit is $1 to unlock and $0.55 a minute before tax. Lime requires you to be 18, state law asks for a driving licence, scooters top out at 15 mph, sidewalks are off-limits, and you lock the scooter to a bike rack where there is one. You can’t ride on the Embarcadero Promenade or across the Golden Gate Bridge, and shared scooters can’t board Muni or BART.',
  published: '2026-10-17',
  updated: '2026-12-24',
  city: 'us:ca:San Francisco',
  sections: [
    {
      heading: 'Which scooter apps work in San Francisco?',
      blocks: [
        'The San Francisco Municipal Transportation Agency (SFMTA) permits two companies under its Powered Scooter Share Program, **Lime** and **Spin**, both of which have held a permit since 2019, and names no other. Spin “has suspended scooter share operations in San Francisco as of December 1, 2026”, SFMTA says, which leaves Lime’s scooters to rent.',
        {
          list: [
            '**The permits.** After a board vote on 5 May 2026, SFMTA extended both by a year, to 30 June 2027. The board lets SFMTA extend them again, up to 30 June 2028, without a new application.',
            '**The fleets.** Up to 3,250 scooters each, and Lime’s may include up to 500 seated LimeGliders. For Dreamforce, Fleet Week and other autumn events, SFMTA let each company run up to 3,750 until 26 November 2026.',
            '**The area.** Each company serves an area SFMTA approves, with no more than 40% of its fleet downtown and scooters spread across the Richmond, the Sunset, the Mission, the southeast and other neighbourhoods.',
            '**Spin**, suspended since 1 December 2026, has belonged to Bird since 2023, and Bolt has agreed to buy the two companies’ operations in “select” North American markets, TechCrunch reported on 2 December 2026.',
          ],
        },
        'The [map of San Francisco](map:us:ca:San Francisco) shows where Lime’s scooters stand. SFMTA counted 2,618 Lime and 2,120 Spin scooters out on an average day in 2025.',
        '**Riders on low incomes.** SFMTA makes each company offer a plan with no deposit and at least 50% off, or unlimited rides under 30 minutes, to people earning up to twice the federal poverty level. CalFresh, PG&E CARE or Muni Lifeline eligibility can show you qualify. Each must also offer a way to pay in cash.',
        '**Visiting?** Get the Lime app before you go; it takes a debit or credit card. State law asks for “a valid driver’s license or instruction permit”. Carry yours. New to this? See [how to rent an e-scooter](guide:how-to-rent).',
      ],
    },
    {
      heading: 'How much does a scooter cost in San Francisco?',
      blocks: [
        'Lime’s price is the one in its May 2024 permit application, which its SFMTA permit, extended in June 2026, takes in; the app shows today’s, with any fees.',
        {
          table: {
            caption: 'Lime’s prices under its SFMTA permit as of November 2026, before tax (from its May 2024 application)',
            head: ['Option', 'What you pay'],
            rows: [
              ['Standard ride', '$1 to unlock, then $0.55 a minute'],
              ['10-minute ride', '$6.50'],
              ['20-minute ride', '$12.00'],
              ['LimePrime and passes', '$5.99 a month for free unlocks; 30 minutes for $7.99, 60 minutes for $14.99'],
              ['Lime Access', '50% off for eligible riders on low incomes'],
            ],
          },
        },
      ],
    },
    {
      heading: 'San Francisco scooter rules: age, licence, helmets, speed and sidewalks',
      blocks: [
        'Most rules come from the California Vehicle Code (CVC), which gives a scooter rider a driver’s duties; San Francisco’s Transportation Code and SFMTA’s permits set what the companies must do, and Lime’s terms add the rest.',
        {
          table: {
            caption: 'Shared e-scooter rules in San Francisco on 17 October 2026, and who sets them',
            head: ['Rule', 'What applies', 'Set by'],
            rows: [
              ['Age', '18 to ride Lime', 'Lime’s terms and permit application'],
              ['Licence', 'A valid driving licence or instruction permit', 'CVC § 21235'],
              ['Helmet', 'Required under 18; recommended for adults', 'CVC § 21235'],
              ['Speed', '15 mph at most, even where the posted limit is higher', 'CVC § 22411; SFMTA permit'],
              ['Which streets', 'Not on streets posted above 25 mph unless you ride in a bike lane or protected bike lane', 'CVC § 21235'],
              ['Bike lanes', 'Ride in the bike lane where there is one, otherwise close to the right curb', 'CVC §§ 21228 and 21229'],
              ['Left turns', 'On a two-way street, get off and walk the scooter across the crosswalk', 'CVC § 21228'],
              ['Sidewalks', 'Banned, except to enter or leave an adjacent property; shared scooters detect it and warn you', 'CVC § 21235; SF Transportation Code § 916'],
              ['Passengers', 'One rider only', 'CVC § 21235'],
              ['Hands and ears', 'Keep at least one hand on the handlebars; no earphones in both ears', 'CVC §§ 21235 and 27400'],
              ['Phone', 'Don’t use one while riding', 'Lime’s terms'],
              ['Alcohol', 'Riding under the influence of alcohol or drugs is illegal', 'CVC § 21221.5'],
            ],
          },
        },
        { note: '**Ride on a sidewalk and the scooter tells you.** Since 1 September 2023 the Transportation Code has made every shared scooter in San Francisco detect sidewalk riding and play a message such as “No Sidewalk Riding”. In October 2025 the Board of Supervisors urged SFMTA and the police to treat it as a moving violation.' },
        'SFMTA can fine the companies up to $500 per offence, and their permits make them deter sidewalk riding with warnings, fines or account suspensions.',
      ],
    },
    {
      heading: 'Where you can’t ride or park: the Embarcadero, the Golden Gate Bridge and the parks',
      blocks: [
        'Some places are off-limits to scooters, or to parking them:',
        {
          list: [
            '**The Embarcadero Promenade.** SFMTA bans riding on the waterfront promenade from Third Street at Oracle Park to the entrance of Pier 45 at Fisherman’s Wharf. Ride in the street or the bike lane.',
            '**Parking on the Embarcadero.** Since 1 October 2025 SFMTA lets you end a ride on Port land between Taylor and Howard Streets only at the bike racks by Piers 43, 41, 31, 27 and 9, the Pier ½ corral north of the Ferry Building and the corral by Ferry Plaza. Pier 40 and Bayfront Park are no-parking too.',
            '**The waterfront until April 2027.** Under the City’s El Niño flood emergency, SFMTA told the companies on 20 November 2026 to allow no parking between the flood barriers and the water, planned from Pier ½ to Pier 24, through April 2027. On the highest tides it adds zones with no riding or parking on the bay side of the Embarcadero, from the piers below Telegraph Hill to South Beach, and on the shore of Mission Bay: **20–26 December 2026**, **18–24 January** and **17–21 February 2027**, and other days when flooding threatens. The order covers Lyft’s Bay Wheels bikes too. Follow the zones in the app.',
            '**Fisherman’s Wharf.** SFMTA bans parking on Port land north of Jefferson Street and west of Taylor Street, around Pier 45, Al Scoma Way and the Hyde Street Pier.',
            '**Chinatown** is an SFMTA no-parking zone, roughly between Broadway, Kearny Street, California Street and Powell Street.',
            '**The Golden Gate Bridge.** The bridge district doesn’t allow e-scooters on the bridge sidewalks, though e-bikes may cross.',
            '**Yerba Buena Gardens.** The Park Code bans riding bicycles and e-scooters in the Gardens, as the Board of Supervisors confirmed in 2024.',
          ],
        },
        '**Market Street is open.** SFMTA’s car-free rules have kept private cars off downtown Market Street since January 2020, but they let scooters through.',
      ],
    },
    {
      heading: 'Parking a scooter in San Francisco',
      blocks: [
        'Every shared scooter in San Francisco has a built-in lock, and SFMTA’s parking rules say where to lock it:',
        {
          steps: [
            'Lock it to a bike rack, upright and inside the rack’s footprint.',
            'No rack nearby? Lock it to a sign pole or a parking meter pole.',
            'No pole either? Park it upright in the furniture zone, the strip by the curb with trees, poles and signs.',
          ],
        },
        '**Never park** on a sidewalk narrower than 9 feet, at corners, curb ramps or crosswalks, against building fronts, in front of doors, driveways or stairs, at bus stops, in loading or blue zones, by fire hydrants, or locked to a tree.',
        '**If you don’t.** SFMTA investigators answer 311 reports and cite the company, and the City may remove a scooter left in one spot for more than 7 days. See a scooter in the way? Report it on 311 or the SF311 app.',
      ],
    },
    {
      heading: 'BART, Muni, cable cars, Caltrain and SFO',
      blocks: [
        '**BART.** Shared scooters such as Lime’s may not enter BART stations or trains: park outside the paid area. A folding scooter of your own may come aboard if you keep it folded and don’t ride it.',
        '**Muni.** SFMTA’s permits bar shared scooters from Muni vehicles and platforms. Your own folding scooter may come aboard folded and kept with you, off the seats. Cable cars take no bikes at all.',
        '**Caltrain** takes your own scooter, folded under the seat or, if it doesn’t fold, in the bike car.',
        '**SFO.** Take BART from the International Terminal: about 29 minutes to Powell Street for Union Square, 28 to Civic Center and 33 to Embarcadero, then pick up a scooter.',
      ],
    },
    {
      heading: 'Hills, fog, night rides and Oakland',
      blocks: [
        {
          list: [
            '**Hills.** Lime’s terms, as filed with its permit application, say weather and road conditions can drain a battery, and make checking the charge your job: do it before a long climb.',
            '**Fog and wet streets.** Lime’s terms say bad weather and road conditions, rain among them, may affect handling and braking, and ask you not to ride, or to end your ride safely, if you feel unsafe.',
            '**Night.** After dark state law requires a white front light and reflectors, which SFMTA makes the companies fit.',
            '**Oakland.** Across the bay, the [Oakland map](map:us:ca:Oakland) shows Lime’s scooters; see [e-scooters in Oakland](guide:oakland) for the city’s rules.',
          ],
        },
        'The [San Francisco map](map:us:ca:San Francisco) shows the nearest Lime scooter and the walk to it.',
      ],
    },
    {
      heading: 'Did you know?',
      blocks: [
        {
          list: [
            '**Lime riders took 1.76 million trips in San Francisco in 2025**, and Spin riders about 707,000, SFMTA’s figures show.',
            '**October 2025 was a record month**: Lime riders took more than 260,000 trips, the most SFMTA has recorded for the programme, KQED reported.',
            '**Complaints doubled in a year**: 311 reports about scooter parking and riding rose from over 5,000 in 2024 to more than 11,000 in 2025, mostly from North Beach, KQED found.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Do you need a helmet to ride a scooter in San Francisco?',
      answer: 'Only if you’re under 18, under California law. Lime riders must be 18, so for them a helmet is recommended, not required.',
    },
    {
      question: 'Can you ride an electric scooter on the sidewalk in San Francisco?',
      answer: 'No. State law allows it only to enter or leave an adjacent property, and every shared scooter in the city must detect sidewalk riding and warn you.',
    },
    {
      question: 'How much does a Lime scooter cost in San Francisco?',
      answer: 'As of November 2026, $1 to unlock and $0.55 a minute before tax: the price in the 2024 permit application that Lime’s SFMTA permit takes in. The app shows today’s, with any fees. LimePrime, at $5.99 a month, makes unlocking free.',
    },
    {
      question: 'Can you ride a scooter across the Golden Gate Bridge?',
      answer: 'No. The bridge district doesn’t allow e-scooters on the bridge sidewalks. E-bikes may cross.',
    },
    {
      question: 'Can you take a Lime scooter on BART or Muni?',
      answer: 'No. BART bans shared scooters from its stations and trains, and SFMTA from Muni vehicles and platforms. A folding scooter of your own may come aboard folded.',
    },
    {
      question: 'How do I get from SFO to a scooter?',
      answer: 'Take BART from the International Terminal: it reaches Powell Street in about 29 minutes, and you pick up a Lime in the city.',
    },
  ],
  sources: [
    { title: 'SFMTA: Powered Scooter Share Permit Program', url: 'https://www.sfmta.com/projects/powered-scooter-share-permit-program' },
    { title: 'SFMTA: Lime’s permit to 30 June 2027, with the parking rules (PDF)', url: 'https://www.sfmta.com/media/45283/download' },
    { title: 'SFMTA: temporary fleet expansion to 26 November 2026, 27 August 2026 (PDF)', url: 'https://www.sfmta.com/media/45745/download' },
    { title: 'SFMTA: no-parking zones on the waterfront and in Chinatown, September 2025 (PDF)', url: 'https://www.sfmta.com/media/43308/download' },
    { title: 'SFMTA Board: scooter share permit extension, 5 May 2026 (PDF)', url: 'https://www.sfmta.com/media/44948/download' },
    { title: 'SFMTA Board: sidewalk riding detection, Resolution 230418-034, 18 April 2023 (PDF)', url: 'https://www.sfmta.com/media/35095/download' },
    { title: 'SFMTA: Lime’s permit application, with its user agreement, 1 May 2024 (PDF)', url: 'https://www.sfmta.com/media/39705/download' },
    { title: 'Board of Supervisors Ordinance 228-24: Yerba Buena Gardens (PDF)', url: 'https://sfbos.archive.sf.gov/sites/default/files/o0228-24.pdf' },
    { title: 'Board of Supervisors Resolution 540-25: sidewalk riding (PDF)', url: 'https://sfbos.archive.sf.gov/sites/default/files/r0540-25.pdf' },
    { title: 'Lime: User Agreement, as of 18 October 2026 (Wayback Machine)', url: 'https://web.archive.org/web/20261018064750/https://www.li.me/user-agreement' },
    { title: 'UCLA Transportation: California e-scooter laws', url: 'https://transportation.ucla.edu/micromobility/safety' },
    { title: 'Spin: Spin joins Bird, September 2023', url: 'https://www.spin.app/blog-posts/spin-joins-bird-will-continue-to-operate-as-independent-subsidiary-under-spin-brand' },
    { title: 'SFMTA: emergency memorandum on geofencing for shared micromobility, 20 November 2026 (PDF)', url: 'https://www.sfmta.com/media/50535/download?inline' },
    { title: 'TechCrunch: Uber rival Bolt to acquire Bird and Spin assets in North American expansion, 2 December 2026', url: 'https://techcrunch.com/2026/12/02/uber-rival-bolt-to-acquire-bird-and-spin-assets-in-north-america-expansion/' },
    { title: 'Golden Gate Bridge: bikes and pedestrians', url: 'https://www.goldengate.org/bridge/visiting-the-bridge/bikes-pedestrians/' },
    { title: 'SFMTA: car-free Market Street, 22 March 2021', url: 'https://www.sfmta.com/blog/creating-better-market-street-car-free-enforcement-resume' },
    { title: 'BART: bikes and scooters on BART', url: 'https://www.bart.gov/guide/bikes' },
    { title: 'SFMTA: bikes and scooters on Muni', url: 'https://www.sfmta.com/getting-around/bike/bikes-muni' },
    { title: 'Caltrain: scooters', url: 'https://www.caltrain.com/rider-information/scooter' },
    { title: 'SFO: day trips from SFO by BART', url: 'https://www.flysfo.com/passengers/travel-tips/day-trips-from-sfo' },
    { title: 'KQED: SF’s e-scooter complaints more than doubled, 6 May 2026', url: 'https://www.kqed.org/news/12082380/sfs-e-scooter-complaints-more-than-doubled-the-city-moves-to-extend-lime-spin-permits-anyway' },
  ],
};

export default guide;
