import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'en',
  slug: 'e-scooters-auckland',
  topic: 'auckland',
  name: 'Renting an e-scooter in Auckland',
  title: 'E-scooter Auckland 2026: Flamingo prices, Lime and NZ rules',
  description: 'Flamingo charges NZ$1 to unlock plus NZ$0.45 a minute; Lime shows its price in the app. NZ helmet and footpath rules, where to park, ferries and the airport.',
  headline: 'E-scooters in Auckland: Flamingo and Lime, prices, New Zealand’s rules, parking and the ferries',
  lede: 'You can rent an e-scooter in Auckland from Flamingo or Lime, the two companies Auckland Council licenses. Flamingo charges NZ$1 to unlock plus NZ$0.45 a minute (published rate, December 2026); Lime shows its price in the app. You need no driving licence, and no law requires a helmet, though Flamingo’s terms do. You may ride on the footpath with care, on shared paths and on the road, and since 1 October 2026 in cycle lanes.',
  published: '2026-10-16',
  updated: '2026-12-06',
  city: 'nz:auk:Auckland',
  sections: [
    {
      heading: 'Which e-scooter apps work in Auckland?',
      blocks: [
        'Two companies run shared e-scooters in Auckland: **Flamingo** and **Lime**. A company needs a licence from Auckland Council to run one, [Auckland Transport (AT) says](https://at.govt.nz/about-us/working-with-at/bike-and-e-scooter-share-services); the licence includes a code of practice, and the council decides how many operators and scooters there are.',
        'The [map of Auckland](map:nz:auk:Auckland) shows both companies’ scooters.',
        'In September 2024 the council chose Lime and Flamingo from seven applicants and licensed them for two years from 4 November 2024, keeping the cap at 3,000 scooters: 1,800 in and near the city centre and 1,200 in the suburbs. Lime could run up to 1,600 of them and Flamingo 1,400, the NZ Herald reported. When those licences ran out in November 2026, the council invited no new operators: it offered Flamingo and Lime the chance to re-apply, to keep services steady while the City Rail Link opened. In December 2026 its page lists both as licensed.',
        '**Visiting?** Get the apps before you land; you need no driving licence. Flamingo also runs in [Wellington](map:nz:wgn:Wellington) and [Christchurch](map:nz:can:Christchurch). New to shared e-scooters? See [how to rent an e-scooter](guide:how-to-rent).',
      ],
    },
    {
      heading: 'How much does an e-scooter cost in Auckland?',
      blocks: [
        'Flamingo publishes its Auckland rate, NZ$1 to unlock and NZ$0.45 a minute, and runs 24 hours a day. Lime shows its price in its app.',
        {
          table: {
            caption: 'Flamingo in Auckland (published rate, December 2026)',
            head: ['Ride', 'Price'],
            rows: [
              ['5 minutes', 'NZ$3.25'],
              ['10 minutes', 'NZ$5.50'],
              ['15 minutes', 'NZ$7.75'],
              ['20 minutes', 'NZ$10'],
              ['30 minutes', 'NZ$14.50'],
            ],
          },
        },
        'SuperGold, Community Services, Total Mobility and Hāpai Access card holders pay Flamingo half price, 50c to unlock and 22c a minute; students pay no unlock fee. Ending a ride in a marked box near a City Rail Link station earns NZ$1 off the next one. Flamingo’s terms allow charges of up to NZ$50, or more, for riding outside the area, parking in the way or in a no-parking zone, or an unclear end-of-ride photo.',
      ],
    },
    {
      heading: 'Do you need a licence or a helmet for an e-scooter in New Zealand?',
      blocks: [
        'No licence. NZTA, the national transport agency, has declared e-scooters with a power output of up to 300 W not to be motor vehicles, so you can ride one without a driving licence or registration, visitor or not. It renewed that declaration in September 2023, until 2028.',
        'No helmet law either: e-scooter riders aren’t legally required to wear one, though NZTA strongly recommends it.',
        { note: '**Flamingo’s terms require a helmet.** Its rental contract says you must wear an approved bicycle helmet when you ride, even though the law doesn’t ask for one.' },
        'Flamingo rents from 18; a parent or guardian may let a child of 12 or older ride on their account, supervised and wearing a helmet. Lime’s age rule is in its app.',
      ],
    },
    {
      heading: 'New Zealand’s e-scooter rules in 2026',
      blocks: [
        'The riding rules are national: the Land Transport (Road User) Rule 2004 treats an e-scooter as a “wheeled recreational device”, like a skateboard. Auckland Council adds conditions through its licences; the companies add zones and curfews. The same national rules apply in [Christchurch](guide:christchurch) and [Wellington](guide:wellington).',
        {
          table: {
            caption: 'E-scooter rules in Auckland on 6 December 2026',
            head: ['Rule', 'What applies', 'Set by'],
            rows: [
              ['Licence and registration', 'None for e-scooters of up to 300 W', 'National (NZTA)'],
              ['Minimum age', 'Flamingo 18, or 12 on a parent’s account', 'Operator'],
              ['Helmet', 'Not required by law; required by Flamingo’s terms', 'National; operator'],
              ['Footpath', 'Allowed: ride carefully and considerately, at a speed that is no hazard, and give way to people walking and using mobility devices', 'National'],
              ['Shared path', 'Allowed, with the same care', 'National'],
              ['Cycle lane', 'Allowed since 1 October 2026', 'National'],
              ['Road', 'Keep as near to the edge as you can', 'National'],
              ['Speed', 'Never a speed that endangers others; Flamingo tops out at 25 km/h and is slower in its slow zones', 'National; operator'],
              ['Phone', 'Flamingo’s terms bar using a phone while riding', 'Operator'],
              ['Alcohol', 'Flamingo bans riding under the influence; careless riding is an offence', 'Operator; national'],
              ['Passengers', 'One rider only', 'Operator'],
              ['Parking', 'Not blocking a path or entrance, not in a no-parking zone; end-of-ride photo; Flamingo may charge up to NZ$50, or more', 'Operator'],
            ],
          },
        },
        '**Cycle lanes are new.** A change to the national road rules opened them to e-scooters on 1 October 2026; until then, riding in one was illegal. Since the same day, a driver passing you in the same lane must leave at least 1.5 m.',
        '**There’s no set footpath speed limit.** A 15 km/h limit was proposed in 2020, in a government package called Accessible Streets, and never became law; the 2026 changes didn’t add one.',
        '**Drinking.** Police say e-scooter riders can be charged under the Land Transport Act 1998, with careless driving for instance, and Flamingo’s terms ban riding under the influence.',
      ],
    },
    {
      heading: 'Where to ride and park in Auckland’s city centre',
      blocks: [
        'Flamingo’s app shows its no-riding, no-parking and slow zones; Lime’s zones show in its app.',
        '**Slow zones.** The city centre and suburb centres are slow zones for Flamingo, among them Queen Street, Karangahape Road, Ponsonby Road, Parnell, Newmarket, Devonport, Takapuna and Onehunga.',
        '**The waterfront: ride, but don’t park.** Queens Wharf, most of Quay Street and Wynyard Quarter, and parts of the Viaduct, Britomart and Devonport Wharf are no-parking zones for Flamingo; the app shows where you may end a ride.',
        '**No-ride zones.** Flamingo bans riding on maunga (volcanic cones) such as Maungawhau / Mount Eden, Maungakiekie / One Tree Hill and Maungauika / North Head, in the lakeside park at Western Springs, and on Takapuna Beach.',
        '**Late at night.** Flamingo restricts its curfew areas from 10pm on Fridays and Saturdays, and Wynyard Quarter from 10pm every night; the app shows where.',
        '**Elsewhere**, Flamingo asks you to park to the side, ideally against street furniture, keeping paths and driveways clear. To report a scooter in the way, contact its company, as Auckland Council advises: Flamingo on 0800 352 646, Lime on 0800 467 001. The council’s code of practice (November 2026) gives them 60 minutes to deal with a badly parked or damaged scooter in and near the city centre and 75 minutes in the suburbs, and 75 minutes for a toppled one.',
      ],
    },
    {
      heading: 'Two rides: Tāmaki Drive and the Lightpath',
      blocks: [
        '**City to Bays.** AT calls it the city’s most popular cycling route: 10 km from the Downtown Ferry Terminal along Tāmaki Drive to Mission Bay and St Heliers. Take care crossing the port entrances.',
        '**Te Ara I Whiti, the Lightpath.** This hot-pink path for cycling and walking, on an old motorway off-ramp, runs from Upper Queen Street over the Canada Street bridge to Nelson Street, its LED lights pulsing as you pass. Ride it, but don’t park on it.',
      ],
    },
    {
      heading: 'Ferries, trains, buses and Auckland Airport',
      blocks: [
        '**Ferries.** AT says bikes and scooters travel free with a fare-paying passenger on most ferries, space permitting. E-scooters go on the back deck because of their batteries, switched off, and folded if they fold. Only the passenger’s own scooter may board, not a shared one, so end your ride at the Downtown Ferry Terminal and pick up another across the water, in Devonport for instance.',
        '**Trains and the City Rail Link.** The CRL opened on 13 September 2026, with new stations at Te Waihorotiu and Karanga-a-Hape and rebuilt ones at Maungawhau and Waitematā. Flamingo makes the area around each a mandatory parking zone: inside the yellow area in its app, end your ride at a marked spot, a blue P in the app and a white box on the street. AT’s train conditions (August 2026) let your own e-scooter on board when there’s room, switched off and folded if it folds, but not a hire scooter.',
        '**Buses.** A folded e-scooter can go on AT buses; non-folding scooters, electric ones included, can’t go on any bus except the NX1, AT says.',
        '**The airport.** Our map shows no shared scooters at Auckland Airport. Take the AirportLink bus to Puhinui Station (every 10 minutes, 4.30am–12.40am) and the train, or bus 38 to Onehunga, where Flamingo runs.',
      ],
    },
    {
      heading: 'Did you know?',
      blocks: [
        {
          list: [
            '**Without NZTA’s declaration, e-scooters could be ridden only on private property**, RNZ explained in 2024.',
            '**Auckland Council cancelled Beam’s licence on the spot in August 2024**, after an analysis indicated it had run almost 40% more scooters than allowed in the city centre and fringe, hidden by misleading data, the council said.',
            '**Auckland’s trains carried five million trips in the 75 days after the City Rail Link opened**, AT said on 2 December 2026.',
            '**The Lightpath was created by Monk Mackenzie Architects and LandLAB with artist Katz Maihi**, and a large pink Māori design runs along its surface.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Which e-scooter companies operate in Auckland?',
      answer: 'Flamingo and Lime. Auckland Council licensed both for two years from November 2024 and offered them the chance to re-apply when those licences ran out; its page lists both in December 2026. Our [Auckland map](map:nz:auk:Auckland) shows both.',
    },
    {
      question: 'Is a helmet compulsory on an e-scooter in New Zealand?',
      answer: 'Not by law, though NZTA strongly recommends one. Flamingo’s terms, though, require an approved bicycle helmet.',
    },
    {
      question: 'Can you ride an e-scooter on the footpath in NZ?',
      answer: 'Yes, carefully and considerately, at a speed that is no hazard, giving way to people walking. There’s no set speed limit; a 15 km/h limit was proposed in 2020 and never became law.',
    },
    {
      question: 'Are e-scooters allowed in cycle lanes in New Zealand?',
      answer: 'Yes, since 1 October 2026; before that it was illegal. A driver passing you in the same lane must leave at least 1.5 m.',
    },
    {
      question: 'Can you ride an e-scooter after drinking in New Zealand?',
      answer: 'Don’t. Police say e-scooter riders can be charged under the Land Transport Act 1998, with careless driving for instance, and Flamingo’s terms ban riding under the influence.',
    },
    {
      question: 'How old do you have to be to hire an e-scooter in Auckland?',
      answer: 'Flamingo rents from 18, or from 12 on a parent’s account, supervised and helmeted. Lime’s rule is in its app.',
    },
    {
      question: 'Can you take an e-scooter on the ferry to Devonport?',
      answer: 'Your own, yes: it travels free on most ferries, on the back deck, switched off. A shared scooter can’t board, so end the ride at the Downtown Ferry Terminal and take another in Devonport.',
    },
  ],
  sources: [
    { title: 'Auckland Transport: bike and e-scooter share services', url: 'https://at.govt.nz/about-us/working-with-at/bike-and-e-scooter-share-services' },
    { title: 'Auckland Council: Micromobility, licensing and regulating e-scooter and e-bike rental operators (December 2026)', url: 'https://www.aucklandcouncil.govt.nz/en/licences-regulations/e-scooter-licences-regulations-auckland.html' },
    { title: 'Auckland Council: the same page on the licences expiring in November 2026 (Wayback Machine, 3 September 2026)', url: 'https://web.archive.org/web/20260903104651/https://www.aucklandcouncil.govt.nz/en/licences-regulations/e-scooter-licences-regulations-auckland.html' },
    { title: 'Auckland Council: Rental Micromobility Code of Practice, version 6.0 (November 2026)', url: 'https://www.aucklandcouncil.govt.nz/content/dam/ac/docs/licence-and-compliance/rental-micromobility-code-of-practice.pdf' },
    { title: 'NZ Herald: Auckland Council awards next two e-scooter licences (23 September 2024)', url: 'https://www.nzherald.co.nz/business/companies/freight-logistics/auckland-council-awards-next-two-e-scooter-licences-e-bikes-cut-out/HWWX3TMVXNAZ5CFT65FCFKTV2A/' },
    { title: '1News: Two providers chosen to hold Auckland rental e-scooter licences (23 September 2024)', url: 'https://www.1news.co.nz/2024/09/23/two-providers-chosen-to-hold-auckland-rental-e-scooter-licences/' },
    { title: '1News: Beam e-scooters axed from Auckland streets after investigation (27 August 2024)', url: 'https://www.1news.co.nz/2024/08/27/beam-e-scooters-axed-from-auckland-streets-after-investigation/' },
    { title: 'FutureFive: Lime launches in Wellington (6 March 2026)', url: 'https://futurefive.co.nz/story/lime-rolls-out-shared-e-scooters-e-bikes-in-wellington' },
    { title: 'Christchurch City Council: Shared Micromobility report, Council agenda 11 December 2024', url: 'https://christchurch.infocouncil.biz/Open/2024/12/CNCL_20241211_AGN_10401_AT.htm' },
    { title: 'Greater Wellington: e-scooter guide (2024)', url: 'https://kurakete.gw.govt.nz/assets/Uploads/Road-safety/Scooter-Ready-e-scooter-guide-2024.pdf' },
    { title: 'RNZ: The rules that apply to electric scooters (23 May 2024)', url: 'https://www.rnz.co.nz/news/environment_climate/517651/the-rules-that-apply-to-electric-scooters-what-you-need-to-know' },
    { title: 'RNZ: Calls to get e-scooters off the footpath (25 March 2024)', url: 'https://www.rnz.co.nz/news/politics/512646/calls-to-get-e-scooters-off-the-footpath-as-injuries-soar' },
    { title: 'RNZ: Coroner’s findings on helmets and e-scooters (21 July 2026)', url: 'https://www.rnz.co.nz/news/community/755675/man-killed-in-lime-scooter-crash-wasn-t-wearing-helmet-had-been-drinking' },
    { title: 'RNZ: What you need to know about road rules changing on 1 October (1 October 2026)', url: 'https://www.rnz.co.nz/news/community/1662993/explainer-what-you-need-to-know-about-road-rules-changing-on-1-october' },
    { title: 'Auckland Transport: bikes and scooters on public transport', url: 'https://at.govt.nz/bus-train-ferry/luggage-bikes-animals/bikes-public-transport' },
    { title: 'Auckland One Rail: conditions of carriage, train services (from 11 August 2026)', url: 'https://at.govt.nz/media/rskdkqxq/auckland-one-rail-conditions-of-carriage-train-services.pdf' },
    { title: 'Auckland Transport: conditions of carriage, ferry services', url: 'https://at.govt.nz/media/nljptvjm/auckland-transport-conditions-of-carriage-ferry-services.pdf' },
    { title: 'Auckland Transport: conditions of carriage, bus services', url: 'https://at.govt.nz/media/hpugkoe4/auckland-transport-conditions-of-carriage-bus-services.pdf' },
    { title: 'Auckland Transport: City Rail Link hits 5 million passenger trips since opening (2 December 2026)', url: 'https://at.govt.nz/about-us/news-events/media-centre/2026-media-releases/city-rail-link-hits-five-million-passenger-trips-since-opening' },
    { title: 'Auckland Transport: AirportLink and route 38', url: 'https://at.govt.nz/AirportLink' },
    { title: 'Auckland Transport: City to Bays ride (map)', url: 'https://at.govt.nz/media/1981163/city-to-bays-ride.pdf' },
    { title: 'Tātaki Auckland Unlimited: Te Ara I Whiti, the Lightpath', url: 'https://www.aucklandnz.com/explore/te-ara-i-whiti-the-lightpath' },
    { title: 'Wikipedia: Nelson Street Cycleway', url: 'https://en.wikipedia.org/wiki/Nelson_Street_Cycleway' },
    { title: 'Flamingo: Auckland prices, zones and parking', url: 'https://rideflamingo.com/city/auckland' },
    { title: 'Flamingo: City Rail Link parking', url: 'https://rideflamingo.com/crl' },
    { title: 'Flamingo: discounts', url: 'https://rideflamingo.com/discounts' },
    { title: 'Flamingo: contact', url: 'https://rideflamingo.com/contact' },
    { title: 'Flamingo: terms of use (30 January 2023)', url: 'https://rideflamingo.com/terms' },
  ],
};

export default guide;
