import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'en',
  slug: 'e-scooters-los-angeles',
  topic: 'los-angeles',
  name: 'E-scooters in Los Angeles',
  title: 'Scooter rental in Los Angeles 2026: Lime, Veo, costs',
  description: 'LA has Lime and Veo scooters; Bird shut down on 30 Nov 2026. Veo is $1.25 to unlock plus 55¢ or 60¢ a minute plus tax. 18+, licence, $197 sidewalk fine.',
  headline: 'E-scooters in Los Angeles: Lime and Veo, what a ride costs, the rules, and where you can’t ride',
  lede: 'LADOT, the city’s transportation department, still lists Bird, Lime, GCOO and Veo as scooter providers in Los Angeles, but Bird shut down its rentals on 30 November 2026; our map shows Lime and Veo. Veo charges $1.25 to unlock plus 55¢ or 60¢ a minute plus tax (as of 6 December 2026); Lime shows its prices in the app. LADOT requires you to be 18, state law asks for a driving licence, scooters top out at 15 mph, and LADOT puts the sidewalk fine at $197. You can’t ride on the Venice Beach boardwalk, inside Metro stations, or on LAX’s roads, sidewalks and terminals.',
  published: '2026-10-17',
  updated: '2026-12-14',
  city: 'us:ca:Los Angeles',
  sections: [
    {
      heading: 'Which scooter apps work in Los Angeles?',
      blocks: [
        'LADOT runs a yearly permit programme for dockless scooters and bikes, set in the Municipal Code. Its page still lists four providers: Bird, Lime, GCOO and Veo.',
        {
          list: [
            '**Bird** has gone. It shut down rentals on 30 November 2026, and by 2 December LA was no longer on its list of locations. That day Bolt agreed to buy some of Bird’s and Spin’s North American markets, but TechCrunch counted Los Angeles among the cities Bird had already left. Spin, Bird’s sister brand, says it has “temporarily exited the Los Angeles market”.',
            '**Lime**, which added e-bikes in April 2025 and announced seated LimeGliders that October. The [map of Los Angeles](map:us:ca:Los Angeles) shows its scooters from Downtown and Hollywood to Westwood and Venice.',
            '**Veo**, on the west side, with stand-up scooters and e-bikes: Santa Monica and, next door in LA, Venice, Mar Vista, West LA and Westwood.',
            '**GCOO** is on LADOT’s list too, but our map doesn’t show its scooters.',
          ],
        },
        '**Visiting?** Get the app before you go: you need a smartphone with data to unlock and end a ride. State law asks for “a valid driver’s license or instruction permit”. LADOT’s page asks for “a valid California driver’s license”, but its permit rules just say “Driver’s License”. Carry yours. New to this? See [how to rent an e-scooter](guide:how-to-rent).',
      ],
    },
    {
      heading: 'How much does a scooter cost in Los Angeles?',
      blocks: [
        'Veo publishes its LA rates in its open data: $1.25 to unlock, then 55¢ a minute on its e-bikes and 55¢ or 60¢ on its scooters, plus tax. Lime and GCOO show their prices in their apps.',
        {
          table: {
            caption: 'Published rates in Los Angeles on 6 December 2026, with Metro Bike for comparison',
            head: ['Ride', 'Veo scooter or e-bike', 'Metro Bike classic, single ride'],
            rows: [
              ['Unlock', '$1.25', 'None'],
              ['Rate', '55¢ or 60¢ a minute plus tax', '$1.75 per 30 minutes'],
              ['10 minutes', '$6.75 to $7.25 plus tax', '$1.75'],
              ['20 minutes', '$12.25 to $13.25 plus tax', '$1.75'],
              ['40 minutes', '$23.25 to $25.25 plus tax', '$3.50'],
            ],
          },
        },
        '**Metro Bike**, the county’s bike share, has classic and electric bikes; an electric one costs $1 to unlock on a single ride. A 30-day pass costs $17 and a year $150, each with rides of up to 30 minutes free ([prices](https://bikeshare.metro.net/) as of December 2026).',
        '**Low-income riders.** LADOT’s permit rules make every operator offer a plan with unlimited trips under 30 minutes, no deposit and a cash option, to riders with incomes at or below 200% of the federal poverty line, and a way to ride without a smartphone. LADOT’s [flyer of low-income plans](https://ladot.lacity.gov/sites/default/files/documents/ladot-dockless-mobility-low-income-plans.pdf) lists Lime Access at $1.25 for trips up to 30 minutes, with proof that you’re enrolled in a government assistance programme (read 14 December 2026). A rider told us in December 2026 that Lime Access charged them an unlock fee plus a rate per minute instead, so check the price the app shows before you ride.',
      ],
    },
    {
      heading: 'Los Angeles scooter rules: age, helmets, speed and sidewalks',
      blocks: [
        'Most rules come from the California Vehicle Code (CVC), which gives a scooter rider a driver’s duties; LADOT adds its permit rules.',
        {
          table: {
            caption: 'Shared e-scooter rules in Los Angeles on 6 December 2026, and who sets them',
            head: ['Rule', 'What applies', 'Set by'],
            rows: [
              ['Age', '18 to ride a shared scooter', 'LADOT permit rules'],
              ['Licence', 'A valid driving licence or instruction permit', 'CVC § 21235; LADOT'],
              ['Helmet', 'Required under 18; recommended for adults', 'CVC § 21235; LADOT'],
              ['Speed', '15 mph at most, even where the posted limit is higher', 'CVC § 22411; LADOT'],
              ['Which streets', 'Not on streets posted above 25 mph unless you ride in a bike lane or protected bike lane', 'CVC § 21235'],
              ['Bike lanes', 'Ride in the bike lane where there is one, otherwise close to the right curb', 'CVC §§ 21228 and 21229'],
              ['Left turns', 'Stop near the right curb, get off and cross on foot, as a pedestrian', 'CVC §§ 21228 and 21229'],
              ['Passengers', 'One rider only', 'CVC § 21235'],
              ['Hands and ears', 'Keep at least one hand on the handlebars; no earphones in both ears', 'CVC §§ 21235 and 27400'],
              ['Alcohol', 'Riding under the influence of alcohol or drugs is illegal', 'CVC § 21221.5'],
            ],
          },
        },
        { note: '**No riding on sidewalks.** State law allows it only to enter or leave an adjacent property. LAPD tickets sidewalk riders, and LADOT puts the fine at $197. Repeat offences cost more: state law raises the most a court can fine, before fees, from $100 to $200 for a second offence within a year and $250 for a third.' },
      ],
    },
    {
      heading: 'Where you can’t ride: Venice Beach and the campuses',
      blocks: [
        {
          list: [
            '**Venice Beach.** Ocean Front Walk is for pedestrians only, and e-scooters are “not legal to ride on the beach bike path or Ocean Front Walk”, in the words of a 2021 City Council motion; a 2022 ordinance makes rental shops nearby tell their customers so.',
            '**West Hollywood** runs its own scooter programme, operated by Lime; since 7 August 2026 Lime riders there must park in virtual parking areas shown in the app.',
            '**Campuses.** UCLA’s approved rental is Veo’s e-bikes, and other operators’ shared vehicles found on campus are impounded. Around USC, LADOT has since September 2023 barred ending a trip inside its geofence except at one of 23 drop zones.',
          ],
        },
        'State law lets scooters use bike paths, trails and bikeways unless a local ordinance bans them there.',
      ],
    },
    {
      heading: 'Parking a scooter in Los Angeles',
      blocks: [
        'LADOT wants scooters upright in the furniture zone, the strip between curb and walkway with trees and poles, ideally at a bike rack, leaving 6 feet of sidewalk clear. Never park:',
        {
          list: [
            'in front of driveways, crosswalks or transit stops;',
            'near ADA ramps or fire hydrants, or along blue, yellow or red curbs;',
            'on grass, or on a sidewalk less than 3 feet wide.',
          ],
        },
        '**Downtown** has LADOT “Parking Zones”, shown in the apps.',
        'Report a badly parked scooter to MyLA311: the operator must deal with it within two hours, 7 am to 10 pm. One left unmoved for five days can be impounded.',
      ],
    },
    {
      heading: 'Metro and LAX',
      blocks: [
        '**Metro.** Its code of conduct bans riding any wheeled device, kick scooters included, in stations and on trains and buses, so end a shared ride outside the station. A ride costs $1.75 when you tap a bank card or phone, with free transfers for two hours and caps of $5 a day and $18 over seven days.',
        '**LAX.** Airport rules ban riding scooters on LAX’s roadways and sidewalks and inside the terminals, and a dockless scooter left more than five feet from an airport bike rack or other designated spot can be confiscated. The LAX/Metro Transit Center at Aviation Boulevard and 96th Street, open since June 2025, serves the C and K lines and has a bike hub, and airport shuttles run from it to the terminals.',
      ],
    },
    {
      heading: 'Crossing into Santa Monica and Culver City',
      blocks: [
        'Both cities run their own programmes, with their own rules.',
        {
          list: [
            '**Santa Monica.** Veo has been the City’s only operator since Spin shut down on 30 November 2026, and the [Santa Monica map](map:us:ca:Santa Monica) shows its scooters. The City’s rules, updated in November 2025, make shared scooters shut off or slow to 1 mph on the Pier and Pier Bridge, Third Street Promenade, city parks, the beach bike path, Ocean Front Walk and the rest of the beach. End your ride in a drop zone shown in the app, and the operator must take $1 off.',
            '**Culver City.** Bird, the City’s only operator, shut down its rentals on 30 November 2026, so Culver City has no scooter share now.',
          ],
        },
      ],
    },
    {
      heading: 'Riding at night',
      blocks: [
        'LADOT’s rules make rental scooters keep their front and back lights on, visible from 300 feet at night.',
        'The [Los Angeles map](map:us:ca:Los Angeles) shows the nearest Lime or Veo scooter and the walk to it.',
      ],
    },
    {
      heading: 'Did you know?',
      blocks: [
        {
          list: [
            '**LADOT calls its pilot the largest dockless programme in the country.** Launched in March 2019, it permitted some 37,000 vehicles.',
            '**Rental shops near Ocean Front Walk must hand over their bikes and scooters at least 300 feet inland**, under a 2022 city ordinance that spares the shared operators LADOT permits.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Can you ride an electric scooter on the sidewalk in Los Angeles?',
      answer: 'No. California law bans it except to enter or leave a property, and LAPD tickets riders: LADOT puts the fine at $197, and repeat offences within a year can cost more. Use the street or a bike lane.',
    },
    {
      question: 'Do you need a driving licence to ride a scooter in LA?',
      answer: 'Yes. State law requires a valid driving licence or instruction permit, and LADOT also requires you to be 18. Carry your licence when you ride.',
    },
    {
      question: 'Can you ride a scooter on the Venice Beach boardwalk?',
      answer: 'No. Ocean Front Walk is for pedestrians only, and the City says e-scooters may not be ridden on it or on the beach bike path.',
    },
    {
      question: 'Do you need a helmet on a scooter in California?',
      answer: 'Only under 18, under state law. LA’s shared scooters are for adults, so LADOT recommends a helmet but doesn’t require one.',
    },
    {
      question: 'Can you ride a scooter to LAX?',
      answer: 'Not to the terminals: airport rules ban riding scooters on LAX’s roadways and sidewalks and inside the terminals. End your ride at the LAX/Metro Transit Center, on the C and K lines, and take the airport shuttle from there to your terminal.',
    },
    {
      question: 'Is Lime in Los Angeles?',
      answer: 'Yes. Lime is on LADOT’s list of providers, with scooters and e-bikes, and the [Los Angeles map](map:us:ca:Los Angeles) shows its scooters.',
    },  ],
  sources: [
    { title: 'LADOT: Micromobility', url: 'https://ladot.lacity.gov/projects/transportation-services/shared-mobility/micromobility' },
    { title: 'LADOT: On-Demand Mobility Rules and Guidelines (PDF)', url: 'https://ladot.lacity.gov/sites/default/files/2026-04/final-year-two-rules-and-guidelines-updated-sla.pdf' },
    { title: 'LADOT: Dockless Mobility low-income plans (PDF)', url: 'https://ladot.lacity.gov/sites/default/files/documents/ladot-dockless-mobility-low-income-plans.pdf' },
    { title: 'TechCrunch: Uber rival Bolt to acquire Bird and Spin assets in North American expansion, 2 December 2026', url: 'https://techcrunch.com/2026/12/02/uber-rival-bolt-to-acquire-bird-and-spin-assets-in-north-america-expansion/' },
    { title: 'Daily Bruin: Bird Scooters discontinues rental operations throughout UCLA, 1 December 2026 (archived copy)', url: 'https://web.archive.org/web/20261203231840/https://dailybruin.com/2026/12/01/bird-scooters-discontinues-rental-operations-throughout-ucla' },
    { title: 'Santa Monica Daily Press: Spin scooters go into winter hibernation pending sale, 3 December 2026', url: 'https://www.smdp.com/spin-scooters-go-into-winter-hibernation-pending-sale/' },
    { title: 'UCLA Transportation: California e-scooter laws', url: 'https://transportation.ucla.edu/micromobility/safety' },
    { title: 'California Vehicle Code § 21235 (California Public Law, verified 23 November 2026)', url: 'https://california.public.law/codes/vehicle_code_section_21235' },
    { title: 'California Vehicle Code § 42001: infraction fines (California Public Law, verified 23 November 2026)', url: 'https://california.public.law/codes/vehicle_code_section_42001' },
    { title: 'LA City Council motion on Ocean Front Walk rentals, 5 October 2021 (PDF)', url: 'https://d22tgksh1zpp6f.cloudfront.net/OnlineDocs/2021/21-1119_mot_10-05-21.pdf' },
    { title: 'LA Ordinance 187667: rentals at Venice Beach, 2022 (PDF)', url: 'https://d22tgksh1zpp6f.cloudfront.net/OnlineDocs/2021/21-1119_ord_187667_12-19-22.pdf' },
    { title: 'LADOT weekly update: USC geofence, 12 October 2023', url: 'https://ladot.lacity.gov/dotnews/weekly-update-october-12-2023' },
    { title: 'Veo: Los Angeles open data (GBFS)', url: 'https://cluster-prod.veoride.com/api/shares/name/xla/gbfs' },
    { title: 'NBC Los Angeles: Lime to introduce LimeGliders in Los Angeles, 24 October 2025', url: 'https://www.nbclosangeles.com/news/local/lime-to-introduce-limegliders-in-los-angeles/3795604/' },
    { title: 'Metro Bike Share: passes and prices', url: 'https://bikeshare.metro.net/' },
    { title: 'Metro Bike Share: Electric Metro Bike', url: 'https://bikeshare.metro.net/how-it-works/electric/' },
    { title: 'Metro: Customer Code of Conduct (PDF)', url: 'https://media.metro.net/about_us/ethics/images/codeofconduct_customer.pdf' },
    { title: 'Metro: fares', url: 'https://www.metro.net/fares/' },
    { title: 'Metro: LAX/Metro Transit Center opens', url: 'https://www.metro.net/about/media-relations/now-boarding-metros-lax-metro-transit-center-station-officially-opens-connecting-communities-bringing-faster-easier-travel-for-angelenos-visitors/' },
    { title: 'Los Angeles World Airports: Rules and Regulations, Section 3, General, revised 30 June 2026 (PDF)', url: 'https://www.lawa.org/sites/lawa/files/2026-06/Section%203%20%E2%80%93%20General.pdf' },
    { title: 'Santa Monica: shared mobility rules, November 2025 (PDF)', url: 'https://www.santamonica.gov/media/SM-AdminGuidelines_Fall2025Update.pdf' },
    { title: 'Culver City: operating agreement with Bird, July 2026 to June 2027 (PDF)', url: 'https://culver-city.legistar1.com/culver-city/attachments/568c9f8a-1c97-4317-b103-96ed9a4ea1a5.pdf' },
    { title: 'City of West Hollywood: Dockless Mobility', url: 'https://engage.weho.org/dockless-mobility' },
    { title: 'UCLA Transportation: approved scooter and bike vendors', url: 'https://transportation.ucla.edu/content/approved-electric-scooter-and-electric-bike-vendors' },
  ],
};

export default guide;
