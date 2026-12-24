import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'en',
  slug: 'e-scooters-bristol',
  topic: 'bristol',
  name: 'E-scooter hire in Bristol',
  title: 'Dott scooters Bristol 2026: prices, discounts, no-go zones',
  description: 'Dott in Bristol costs £1 to unlock and 25p a minute. Uni students get 35% off, NHS staff and Blue Light Card holders 50%. You must be 18 with a driving licence.',
  headline: 'E-scooter hire in Bristol: Dott’s prices, the no-go zones and where to park',
  lede: 'You can hire an e-scooter in Bristol from Dott, the only operator of the West of England’s scheme, at any hour: Travelwest lists it as available 24/7. It costs £1 to unlock and 25p a minute, so 10 minutes cost £3.50, and you must be 18 or over with a full or provisional driving licence. End every ride in a parking bay shown in the app, or you risk a £10 charge. Your own e-scooter is illegal on Bristol’s roads and pavements.',
  published: '2026-10-13',
  updated: '2026-12-24',
  city: 'gb:Bristol',
  sections: [
    {
      heading: 'Bristol e-scooter hire: Dott, and what replaced Voi',
      blocks: [
        'One company, **Dott**, runs Bristol’s shared e-scooters and e-bikes, under a contract with the West of England Mayoral Combined Authority (WECA). Its zones cover Bristol, [Bath](guide:bath) and parts of South Gloucestershire, but not North Somerset, where the airport is. There is no Lime, Voi, Bolt or Beryl here.',
        '**Voi** launched the trial on 29 October 2020. **Tier** took over Bristol on 14 October 2023 and added e-bikes, and since 3 September 2024, after Tier merged with Dott, the scheme has carried the **Dott** name. The contract, extended in January 2025, ends in 2027.',
        'On 25 August 2026 WECA issued an invitation to tender for the next contract, which is to run from **15 January 2027 to 30 June 2031** and can be extended to June 2035 at most. The tender planned the choice of operator for 21 December 2026; we had found no name by 24 December. The national trial that makes hire e-scooters legal is due to run until May 2028.',
        'On the morning of 13 October 2026 about 2,200 Dott e-scooters around Bristol were free to rent at that moment; the [map of Bristol](map:gb:Bristol) shows where they stand. Tap a scooter to open the Dott app, where you unlock and pay.',
      ],
    },
    {
      heading: 'How much does a Dott scooter cost in Bristol?',
      blocks: [
        'Dott charges **£1 to unlock and 25p a minute** for e-scooters and e-bikes alike, in Bristol, Bath and Yate: the rate on Travelwest and in Dott’s data as of November 2026. The app shows the price before you unlock.',
        {
          table: {
            caption: 'Dott prices in Bristol and Bath, as of November 2026',
            head: ['Option', 'Price', 'What you get'],
            rows: [
              ['Pay as you go', '£1 + 25p a minute', '10 minutes £3.50, 20 minutes £6.00, 30 minutes £8.50'],
              ['2 Ride Pass', '£3.99', 'Two rides of up to 20 minutes within 24 hours'],
              ['Unlimited Free Unlocks', '£5.99 for 30 days', 'No unlock fee; 25p a minute'],
              ['Dott Pro', '£9.99 for 30 days', 'Rides of up to 20 minutes for £1.50 each'],
            ],
          },
        },
        'Dott Pro pays for itself after three 20-minute rides in 30 days, and Unlimited Free Unlocks after about six rides. Beyond a pass’s 20 minutes you pay by the minute; the app shows the rate.',
        'Travelwest’s UK Access Scheme takes 35% to 80% off pay-as-you-go rides for up to 12 months, though not off passes:',
        {
          table: {
            caption: 'UK Access Scheme discounts on Dott rides (Travelwest, as of November 2026)',
            head: ['Discount', 'Who qualifies', 'Unlock + per minute', '10 minutes'],
            rows: [
              ['35%', 'University students and apprentices', '65p + 16.25p', '£2.28'],
              ['50%', 'NHS staff and Blue Light Card holders (veterans included); 1625 Independent People card holders', '50p + 12.5p', '£1.75'],
              ['80%', 'Older or disabled person’s bus pass or railcard holders; Jobcentre Plus discount card holders; people on Universal Credit, Income Support or an HC2 certificate; refugees and asylum seekers', '20p + 5p', '70p'],
            ],
          },
        },
        'Seasonal offers, such as the free Sunday unlocks launched in May 2026, show in the app while they run. New to hire scooters? See [how to rent an e-scooter](guide:how-to-rent).',
      ],
    },
    {
      heading: 'Are e-scooters legal in Bristol? Age, licence and fines',
      blocks: [
        'Hire scooters are legal because the West of England is one of England’s 21 trial areas. You must be **18 or over** with a **full or provisional driving licence** (category Q, included in every UK car, moped and motorcycle licence). Visitors can use a full EU or EEA licence, or another country’s full driving licence within 12 months of entering the UK, but never a foreign provisional one.',
        {
          table: {
            caption: 'The rules that get riders fined or banned in Bristol, October 2026',
            head: ['Rule', 'What it means', 'If you break it'],
            rows: [
              ['Pavements', 'Never: use the road, cycle lanes and shared-use paths', '£50 fixed penalty'],
              ['One rider', 'No passengers, and nobody else riding on your licence', 'A Dott ban: “one strike and you’re out”'],
              ['Phone', 'Not in your hand while riding', '£200 and 6 points'],
              ['Drink and drugs', 'Drink-drive law applies', 'Court, a driving ban, possibly prison'],
              ['Speed', '12.5 mph, less in slow zones', 'The scooter slows itself'],
              ['Helmet', 'Recommended, not compulsory', '–'],
            ],
          },
        },
        'Dott’s e-bikes are open from **16**, with no driving licence, at the same price. The national rules are in [our guide to e-scooter law in the UK](guide:uk-law).',
        {
          note: 'A private e-scooter is illegal on Bristol’s roads, pavements and cycle lanes and in its parks. Riding one counts as riding an uninsured motor vehicle: a £300 fixed penalty and 6 points. Avon and Somerset Police seize illegal e-scooters, and WECA’s Scoot Safe campaign says they are then destroyed.',
        },
      ],
    },
    {
      heading: 'Dott Bristol no-go zones: where you can and can’t ride',
      blocks: [
        'Dott’s Bristol area reaches into South Gloucestershire (Lyde Green, Longwell Green, Winterbourne, Yate and Chipping Sodbury) and, more recently, Whitchurch village, says Travelwest. Inside it, scooters stop in no-ride zones and slow down in slow zones:',
        {
          table: {
            caption: 'Riding zones in Dott’s data, 3 November 2026 (zones change: check the app)',
            head: ['Where', 'Riding', 'Good to know'],
            rows: [
              ['Harbourside: Millennium Square, Anchor Square, Pero’s Bridge, Narrow Quay, M Shed, SS Great Britain', 'No riding', 'Bays about 115 m from Millennium Square'],
              ['Queen Square (the green), College Green, Corn Street, Castle Park', 'No riding', 'King Street, Welsh Back and the road round Queen Square are open'],
              ['Cabot Circus', 'No riding', 'A bay about 65 m away'],
              ['Broadmead, The Galleries', 'Slow: 10 mph', 'Union Street is normal'],
              ['Park Street, Stokes Croft, Gloucester Road, East Street, North Street', 'Normal', 'Park Street is steep'],
              ['Cotham Hill at Whiteladies Road', 'Slow: 7.5 mph', '–'],
              ['The Downs', 'No riding on the grass', 'The roads across are open'],
              ['Brandon Hill, Eastville Park, St Andrew’s Park, Blaise Castle', 'No riding', 'Many other parks too'],
              ['Bristol & Bath Railway Path, Concorde Way', 'Normal, since 4 December 2025', 'Few bays along them'],
              ['Clifton Suspension Bridge (most of it), Leigh Woods, Ashton Court', 'Outside the area', 'Leaving a scooter there risks £15'],
            ],
          },
        },
        'The railway path is open between Bitton, Emersons Green and Temple Meads, and the Concorde Way to Ashley Down, says Travelwest. Southmead Hospital and UWE’s Frenchay campus are slow zones too.',
      ],
    },
    {
      heading: 'Dott Bristol parking: bays, photos and fines',
      blocks: [
        'A ride can only end in a **parking bay**, marked on the street or shown in the app; Dott’s data listed about 1,260 in its Bristol area on 3 November 2026. Find the one nearest your destination before you set off, park close to a wall or a bike stand, clear of doorways, ramps, bus stops and crossings, and take the photo the app asks for.',
        'Since WECA’s Scoot Safe campaign began on 20 August 2025, poor parking risks a **£10** charge, or **£15** outside the operating area. More than 36,000 charges had been issued by October 2026, and bad parking fell from 2.4% to 0.7% of trips.',
        'Bristol City Council sought views on up to 200 new marked bays until 11pm on 31 October 2026. To report a badly parked Dott, use [ridedott.com/report](https://ridedott.com/report) or call 0800 048 8993.',
      ],
    },
    {
      heading: 'Temple Meads, GWR trains and Bristol Airport',
      blocks: [
        'Temple Meads station and the Temple Quarter campus are no-ride zones, with about 10 bays within 300 metres of the forecourt, the nearest about 140 metres away: end your ride there and walk in. Bristol Parkway is no-ride too, with a bay about 150 metres away.',
        '**No e-scooters on GWR.** Great Western Railway has banned them from its trains and stations since 21 May 2023.',
        '**Bristol Airport is outside the scheme**, in North Somerset, more than 4 miles from the nearest bay. Take the A1 Airport Flyer bus from the bus station or Temple Meads. Heading elsewhere? See [e-scooter hire in the UK](guide:uk-hire) for all 21 trial areas.',
      ],
    },
    {
      heading: 'Hills, match days and the Balloon Fiesta',
      blocks: [
        {
          list: [
            '**Park Street** climbs steeply from College Green to the Wills Memorial Building: rideable, but take the descent slowly. **Christmas Steps** is a stepped lane: walk it.',
            '**Clifton Suspension Bridge** is mostly outside the area. End your ride at a bay in Clifton and walk across.',
            '**Match days:** Ashton Gate (Bristol City, Bristol Bears) and the Memorial Stadium (Bristol Rovers) are no-ride zones. Park at a bay nearby and walk.',
            '**Balloon Fiesta:** Ashton Court, where the next one runs from 13 to 15 August 2027, is outside the area. Ride to a bay in Bedminster or near the Harbourside and walk on.',
          ],
        },
      ],
    },
    {
      heading: 'E-scooters in Bath and Yate',
      blocks: [
        'The same app and prices work in **Bath**, though its Dott area is separate from Bristol’s. Keynsham, between the two, lies outside both areas, so check the app’s map before heading out of either city. Since 4 December 2025 Bath’s area has reached Southdown, Odd Down and Combe Down, says Travelwest. On 13 October 2026 about 260 scooters in Bath were free to rent at that moment ([map of Bath](map:gb:Bath)).',
        'In Dott’s data on 3 November 2026, the Roman Baths and the Abbey, Stall Street, Union Street, Parade Gardens and Sydney Gardens were no-ride zones and Bath Spa station a 10 mph zone; Milsom Street, Pulteney Bridge, the Royal Crescent and the University of Bath were open.',
        '**Yate and Chipping Sodbury** have been part of the Bristol area since a pilot began on 22 August 2025; about 50 scooters there were free to rent that morning ([map of Yate](map:gb:Yate)). The pilot now runs until July 2027, after which, WECA says, it will become a permanent part of the scheme.',
      ],
    },
    {
      heading: 'Did you know?',
      blocks: [
        {
          list: [
            '**Bristol started with 100 scooters**, and Bath with 50, in October 2020. Tim Bowles, the region’s mayor at the time, pitched them for “the big hills” of Bristol and Bath.',
            '**The first scooters were limited to 3 to 10 mph**, depending on the zone, before the cap rose to 12.5 mph with police support.',
            '**Most often, a scooter replaces a walk.** In a winter 2022 survey of Voi riders, quoted in WECA’s evaluation report, Bristol’s scooter trips replaced walking (32%) more often than the bus (18%) or the car (15%).',
            '**Pink, green, then red and blue.** Voi’s pink scooters made way for green Tier ones in October 2023, and Dott’s new fleet of spring 2026 wears red and blue.',
            '**16 million trips since 2020.** The scheme passed that mark by August 2026, and in July 2026 weekly journeys topped 100,000 several times.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Does Bristol have Lime or Voi scooters?',
      answer: 'No. Dott is the only operator in Bristol, Bath and South Gloucestershire. Voi ran the scheme from 2020 until Tier took over in October 2023, and Tier’s scooters became Dott’s in September 2024.',
    },
    {
      question: 'Is Dott 24 hours in Bristol?',
      answer: 'Yes. Travelwest lists Dott’s e-scooters and e-bikes as available 24/7 in the West of England. Drink-drive law applies at any hour.',
    },
    {
      question: 'Can I ride my own e-scooter in Bristol?',
      answer: 'No. As everywhere in the UK, a private e-scooter is illegal on roads, pavements and cycle lanes and in parks, and the police can seize it. You may ride one only on private land with the owner’s permission.',
    },
    {
      question: 'How much does a Dott e-bike cost in Bristol?',
      answer: 'The same as a scooter: £1 to unlock and 25p a minute, with the same passes and discounts. You can ride one from 16 without a driving licence.',
    },
    {
      question: 'Who will run Bristol’s e-scooters from 2027?',
      answer: 'Not known by 24 December 2026. Dott’s contract ends in 2027, and WECA’s tender for the next one, to run from 15 January 2027 to 30 June 2031, planned to choose the operator on 21 December 2026. Hire e-scooters also depend on the national trial, due to run until May 2028.',
    },
  ],
  sources: [
    { title: 'Travelwest: E-scooter and e-bike hire', url: 'https://travelwest.info/e-scooter-e-bike-hire/' },
    { title: 'Travelwest: e-scooter and e-bike discounts', url: 'https://travelwest.info/e-scooter-e-bike-hire/save-money-on-hop-on-hop-off-e-scooter-and-e-bike-rental/' },
    { title: 'WECA: Public e-scooters trial', url: 'https://www.westofengland-ca.gov.uk/what-we-do/transport/future-transport-zone/public-e-scooters-trial/' },
    { title: 'Dott Help Centre: charges on a Dott pass', url: 'https://help.ridedott.com/en/articles/222-i-don-t-understand-why-i-was-charged-riding-on-a-dott-pass' },
    { title: 'WECA: E-scooter trial evaluation report', url: 'https://www.westofengland-ca.gov.uk/what-we-do/transport/future-transport-zone/public-e-scooters-trial/evaluation-report/' },
    { title: 'WECA: Trial begins in Yate and Chipping Sodbury (21 August 2025)', url: 'https://www.westofengland-ca.gov.uk/news/e-bike-and-e-scooter-trial-begins-in-yate-and-chipping-sodbury/' },
    { title: 'WECA: Dott’s free Sunday unlocks (6 May 2026)', url: 'https://www.westofengland-ca.gov.uk/news/dott-launches-new-west-summerpass-and-free-sunday-unlocks-promo/' },
    { title: 'WECA: Trial to continue after record numbers (25 August 2026)', url: 'https://www.westofengland-ca.gov.uk/news/trial-to-continue-in-the-west-after-record-numbers/' },
    { title: 'WECA’s tender notice for Integrated Micromobility Services 2027 (25 August 2026, copy on D3 Tenders)', url: 'https://d3tenders.com/contract/?ocid=ocds-h6vhtk-06eb1d' },
    { title: 'WECA: Scoot Safe (20 August 2025)', url: 'https://www.westofengland-ca.gov.uk/news/scoot-safe-say-mayor-and-police-crime-commissioner/' },
    { title: 'Travelwest: 200 proposed new parking bays (October 2026)', url: 'https://travelwest.info/news/have-your-say-on-200-proposed-new-e-scooter-and-e-bike-parking-bays/' },
    { title: 'Travelwest: South Bath and railway path changes (December 2025)', url: 'https://travelwest.info/news/south-bath-and-railway-path-changes-for-dott-trial/' },
    { title: 'Dott: open data for Bristol', url: 'https://gbfs.api.ridedott.com/public/v2/bristol/gbfs.json' },
    { title: 'Dott: open data for Bath', url: 'https://gbfs.api.ridedott.com/public/v2/bath/gbfs.json' },
    { title: 'GOV.UK: Using a rental e-scooter', url: 'https://www.gov.uk/guidance/e-scooter-trials-guidance-for-users' },
  ],
};

export default guide;
