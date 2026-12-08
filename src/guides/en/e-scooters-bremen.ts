import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'en',
  slug: 'e-scooters-bremen',
  topic: 'bremen',
  name: 'Renting an e-scooter in Bremen',
  title: 'E-scooters in Bremen 2026: Dott, Lime, parking and BSAG',
  description: 'E-scooters in Bremen: Dott and Lime to 2028, the 1.80 m parking rule, €15 misparking charges, the Bürgerpark ban, BSAG’s tram ban and VBN trains.',
  headline: 'E-scooters in Bremen: Dott and Lime, the city’s parking rules, the Bürgerpark ban and BSAG',
  lede: 'Bremen lets two operators rent out e-scooters, and their permits run for three years from 1 August 2025: Dott, the former Tier, and Lime. Dott rents only to over-18s and shows its price in the app before you unlock. Ride on the cycle path, never through the Bürgerpark or the Stadtwald, and park on the footpath parallel to the road with 1.80 m left clear. The apps won’t end a ride in a green space or a no-parking zone, and from your second badly parked ride the operator charges €15. BSAG’s trams and buses take no e-scooters, even folded.',
  published: '2026-12-08',
  updated: '2026-12-08',
  city: 'de:Bremen',
  sections: [
    {
      heading: 'Which e-scooter apps work in Bremen?',
      blocks: [
        'Anyone renting out e-scooters on Bremen’s streets needs a special-use permit (Sondernutzungserlaubnis) from the Ordnungsamt, the city’s public order office, under § 18 of the Bremen State Roads Act, and the city grants two. Earlier rounds scored each applicant’s plans on points, which took heavy staff time for little difference between bids, so in 2025 the city drew lots. Six of seven applicants qualified, and on **5 June 2025** the draw went to **Tier Mobility** and **LimeBike Germany**. Their permits run for three years from **1 August 2025**.',
        'Tier is now **Dott**, whose German terms name TIER Mobility SE as the company you rent from. The [Bremen map](map:de:Bremen) shows the scooters of both Dott and **Lime**. Dott’s terms rent only to over-18s, although the law lets you ride from 14 without a licence. New to the apps? See [how to rent an e-scooter](guide:how-to-rent).',
        'The interior department told the State Participation Advisory Council on 19 November 2025 that the permits are next awarded in **summer 2028**, and that it will then make acoustic warning signals, which alert blind people to a scooter in their way, a condition of every permit.',
        'Each permit allows **1,350** scooters, split by zone:',
        {
          table: {
            caption: 'Shared e-scooter caps in Bremen (permits from 1 August 2025)',
            head: ['Zone', 'Per operator', 'Both operators'],
            rows: [
              ['Core city (Kernstadtzone)', '500', '1,000'],
              ['Outside the core city', '500', '1,000'],
              ['Bremen-Nord', '350', '700'],
              ['All of Bremen', '1,350', '2,700'],
            ],
          },
        },
        'Bremen-Nord’s share rose by **200** scooters to 700. Scooters are well used there to reach buses and trains, especially in the evening, and the area was not yet fully served, the Senate wrote in October 2024; a resolution of the Burglesum district council of 19 October 2023 backed the rise, and the State Disability Commissioner opposed it.',
      ],
    },
    {
      heading: 'What does an e-scooter cost in Bremen?',
      blocks: [
        'Dott charges for the time you ride and may add an unlock fee; both, and any passes on sale, are shown in the app before you unlock. Its German terms (updated 23 September 2025) list what else it can charge:',
        {
          table: {
            caption: 'Dott’s charges in Germany beyond the fare (terms of 23 September 2025)',
            head: ['Situation', 'What Dott may charge'],
            rows: [
              ['Scooter not parked or locked as instructed', 'Up to €300 to recover it'],
              ['An official fine Dott pays for you', 'The fine, plus a €50 administration fee'],
              ['Any breach of the terms', '€50, on top of any other fine or fee'],
              ['Riding out of the operating area', 'Dott may disable the scooter, and charge a fee if you don’t bring it back'],
            ],
          },
        },
      ],
    },
    {
      heading: 'Where can you ride an e-scooter in Bremen?',
      blocks: [
        'Ride on cycle paths, shared foot-and-cycle paths, cycle lanes and bicycle streets wherever there are any, and on the road only where there are none (§ 10 eKFV). Pavements and pedestrian zones are off limits unless an “Elektrokleinstfahrzeuge frei” plate lets e-scooters in, at walking pace; from **1 March 2027** a plate that admits bicycles admits them too. National rules, alcohol limits and fines are in [e-scooter rules in Germany](guide:german-rules).',
        '**Bürgerpark and Stadtwald.** Besides the riding ban in the table below, the Bürgerparkverein’s park rules, issued in agreement with the city (August 2025), let nobody stay in the grounds after **22:30** except to cross them or visit the restaurants, and anyone who breaks them can be banned from the park.',
        {
          table: {
            caption: 'Where Bremen’s own riding and parking rules apply',
            head: ['Place', 'Rule', 'Source'],
            rows: [
              ['Bürgerpark and Stadtwald', 'No riding e-scooters on any path; cycling only on paths opened to bicycles', 'Bürgerparkverein park rules (August 2025)'],
              ['Every public green space', 'You can’t end or pause a rental there, unless those in charge of it allow parking', 'Model permit from 1 August 2025, condition 6'],
              ['City centre (Innenstadt)', 'No-parking zones (“Negativzonen”); the app shows where', 'Hemelingen committee minutes (6 October 2025)'],
              ['Bremen Airport', 'A no-parking zone in April 2025, when the Neustadt committee asked for a parking area by Terminal 1; check the app', 'Neustadt committee resolution (3 April 2025)'],
            ],
          },
        },
        'The city may name more no-parking areas later, also for a limited time (condition 6).',
      ],
    },
    {
      heading: 'Parking a rental e-scooter in Bremen',
      blocks: [
        'Rental scooters can still be parked freely across the city, the State Disability Commissioner wrote in August 2025, with marked bays nowhere near covering it. Bremen’s permits make each operator bind you to these rules when you end a ride (conditions 4 and 5):',
        {
          list: [
            'Not on cycle paths, crossing points, emergency routes or driveways, at bus and tram stops or rail stops, on ramps or other features for disabled access, at junctions or by traffic lights.',
            'Not in front of building entrances, and not in the middle of a footpath.',
            'On a footpath, parallel to the road, with at least **1.80 m** of footpath left clear.',
            'Take a photo of the parked scooter when you end the ride; the operator checks it.',
          ],
        },
        'Park against these rules or in a no-parking zone and the operator must sanction you on a five-step scale the city sets (condition 7):',
        {
          table: {
            caption: 'What operators must charge for bad parking in Bremen (condition 7)',
            head: ['Breach', 'Consequence'],
            rows: [
              ['1st', 'A warning that names what you did wrong and what happens next time'],
              ['2nd', '€15'],
              ['3rd', '€15 and a one-week ban'],
              ['4th', '€15 and a four-week ban'],
              ['5th', 'Banned for good'],
            ],
          },
        },
        'After five rides parked by the rules you drop back one step. In October 2025 a police officer told the Hemelingen committee that badly parked e-scooters draw no fines: complaints go to the Ordnungsamt, which takes them up with the operators.',
        '**Parking bays.** In the Neustadt the city piloted parking areas marked by bike stands with an e-scooter-sharing sign (Senate, October 2024). In April 2026 the Neustadt committee heard that the interior department rated the pilot a success and that extending it is now up to the mobility department. Bays every 150 m or so across the city are not feasible, that department told the State Participation Advisory Council in November 2025, so they are to go at hotspots: places with more than **3,000** rentals in the previous 12 months.',
        {
          note: 'If the app won’t end your ride, you are probably in a green space or a no-parking zone (condition 6). Ride on to a spot where parking is allowed: you pay until the ride ends.',
        },
      ],
    },
    {
      heading: 'Patrols, and reporting a badly parked scooter',
      blocks: [
        'Each operator must patrol each of the three zones with at least one person for every 200 scooters, from 06:00 to 20:00 Monday to Thursday, 06:00 to midnight on Fridays and Saturdays, and 08:00 to 20:00 on Sundays. The patrols also move and stand up the other operator’s scooters (condition 3).',
        'Every scooter shows its operator’s phone number, also in Braille, and an email address (condition 10). Once told, the operator must move a scooter at least **50 m**, take it away or stand it back up within **three hours** between 06:00 and 22:00, and within **six hours** at night, if it blocks a footpath (leaving less than 1.80 m), a cycle path, a crossing point, a driveway, a stop or a ramp, stands in a no-parking zone or has fallen over. More than four scooters in one spot, or one left in a public bike rack, must go within **24 hours** (condition 9).',
        'Complaints about parked scooters also go to the Ordnungsamt at office@ordnungsamt.bremen.de, the police told the Hemelingen committee in October 2025; for one standing in front of a driveway, they gave verkehrsueberwachung@ordnungsamt.bremen.de.',
      ],
    },
    {
      heading: 'Trams, buses and trains: BSAG and VBN',
      blocks: [
        'BSAG’s trams and buses take no e-scooters, folded or not: “You may not bring a pedal scooter with an electric drive (e-scooter) onto the bus or tram,” its leaflet on the conditions of carriage says (July 2025). The ban has applied since **1 June 2024**. The conditions of the VBN, the transport association for Bremen and Lower Saxony (version of 23 April 2026, section 13.3), allow e-scooters on trains only; folding bikes and kick scooters without a motor ride free when folded, e-scooters don’t. ÜSTRA has the same ban in [Hanover](guide:hanover).',
        {
          list: [
            '**Regional trains and the Regio-S-Bahn:** your own e-scooter may travel in the bike or multi-purpose area, one vehicle per passenger, with a **FahrradTicket** for each trip; a day ticket runs until 03:00 the next morning. There is no right to carriage, and in case of doubt the staff decide. On **NordWestBahn** trains e-scooters go in the multi-purpose area even when folded, and rail-replacement buses may refuse them.',
            '**Batteries:** only one approved by the scooter’s maker, with a CE mark and no visible damage; no charging on board.',
            '**ICE and IC/EC:** Deutsche Bahn’s rules apply. A folded e-scooter travels free as hand luggage if safely stowed, and you may not remove or charge its battery on board.',
          ],
        },
        'A rental scooter doesn’t fold: end the ride before the stop, not on it, and rent again where you get off.',
      ],
    },
    {
      heading: 'Did you know?',
      blocks: [
        {
          list: [
            '**An accident fund for people hurt by parked scooters:** the operators must fund up to **€100,000 a year** for mobility-impaired people, among them children under 10, hurt by a parked scooter nobody had rented when whoever is liable can’t be found (permit, condition 13).',
            '**Scooters fished out of the water:** each operator reports its patrols to the Ordnungsamt every quarter, with the routes, where the crews worked and any special incidents, such as scooters recovered from the water (permit, condition 3).',
            '**A park kept up by a citizens’ society:** the Bürgerparkverein laid out the Bürgerpark from **1866**, now a garden monument of national rank, and alone maintains it and the Stadtwald, added in **1906** and listed since 2015.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Which e-scooter apps work in Bremen?',
      answer: 'Dott (formerly Tier) and Lime. Bremen grants two permits and drew lots for them in June 2025; they run for three years from 1 August 2025, and the next award is in summer 2028. The [Bremen map](map:de:Bremen) shows both. Dott rents only to over-18s.',
    },
    {
      question: 'Can I ride an e-scooter through the Bürgerpark or the Stadtwald?',
      answer: 'No. The Bürgerparkverein’s park rules (August 2025) ban riding e-scooters on all paths of the Bürgerpark and the Stadtwald, and the apps won’t let you end a rental in any public green space.',
    },
    {
      question: 'How much does bad parking cost in Bremen?',
      answer: 'The operator warns you the first time, then charges €15 for each of the next three breaches, with a one-week ban for the third and a four-week ban for the fourth; the fifth gets you banned for good. Five rides parked by the rules take you back one step. Dott can also charge up to €300 to recover a scooter not parked or locked as instructed.',
    },
    {
      question: 'Can I bring an e-scooter on BSAG trams or buses?',
      answer: 'No, not even folded. Your own e-scooter may go on regional trains with a FahrradTicket if there is room, and folded as free hand luggage on Deutsche Bahn’s long-distance trains. End a rental before you reach the stop.',
    },
    {
      question: 'How do I park a rental e-scooter correctly in Bremen?',
      answer: 'On the footpath, parallel to the road, with at least 1.80 m left clear, then take the end-of-ride photo. Keep off cycle paths, crossing points, driveways, stops, ramps and junctions and away from building entrances; in green spaces and no-parking zones the app won’t end the ride.',
    },
    {
      question: 'How do I report a badly parked e-scooter in Bremen?',
      answer: 'Call or email the operator: every scooter shows its phone number, also in Braille, and an email address, and the operator must move a blocking or fallen scooter within three hours by day and six at night. Complaints also go to the Ordnungsamt at office@ordnungsamt.bremen.de.',
    },
  ],
  sources: [
    { title: 'Senate Press Office: Two e-scooter operators drawn by lot (5 June 2025, German)', url: 'https://www.senatspressestelle.bremen.de/pressemitteilungen/zwei-anbieter-fuer-e-scooter-verleih-in-bremen-ausgelost-469708' },
    { title: 'Senate of Bremen: Revised special-use concept for e-scooter rental (15 October 2024, PDF, German)', url: 'https://www.rathaus.bremen.de/sixcms/media.php/13/top%2012_20241015_Anpassung_Sondernutzungskonzept_nach_Landesstrassengesetz.pdf' },
    { title: 'Ordnungsamt Bremen: Model special-use permit for e-scooters from 1 August 2025 (PDF, German)', url: 'https://amtliche-bekanntmachungen.bremen.de/sixcms/media.php/216/Anlagen.pdf' },
    { title: 'Landesteilhabebeirat Bremen: Minutes of the 48th meeting (19 November 2025, PDF, German)', url: 'https://www.teilhabebeirat.bremen.de/sixcms/media.php/13/Protokoll_der_48_Sitzung_des_Landesteilhabebeirates.pdf' },
    { title: 'State Disability Commissioner: Letter on e-scooters (19 August 2025, PDF, German)', url: 'https://www.teilhabebeirat.bremen.de/sixcms/media.php/13/2025-08-19%20Schreiben%20des%20Landesbehindertenbeauftragten%20an%20den%20Senator%20f%C3%BCr%20Inneres%20E-Scooter.pdf' },
    { title: 'Beirat Neustadt: Resolution on e-scooter parking at Bremen Airport (3 April 2025, PDF, German)', url: 'https://www.ortsamt-woltmershausen.bremen.de/sixcms/media.php/13/250403_FA_MobS_Scooter_Abstellfl%C3%A4che_Flughafen.pdf' },
    { title: 'Beirat Neustadt: Mobility committee minutes (30 April 2026, PDF, German)', url: 'https://www.ortsamt-woltmershausen.bremen.de/sixcms/media.php/13/260430_Prot_Mobs_N_14.pdf' },
    { title: 'Ortsamt Hemelingen: Committee minutes (6 October 2025, PDF, German)', url: 'https://www.ortsamt-hemelingen.bremen.de/sixcms/media.php/13/2025-10-06_Protokoll%20FA%20StadtteilentwWirtschaftMobilit.docx.pdf' },
    { title: 'Bremen Police: E-scooter offences, presentation to the Hemelingen committee (6 October 2025, PDF, German)', url: 'https://www.ortsamt-hemelingen.bremen.de/sixcms/media.php/13/Anlage%201%20E-Scooter%20FA%20Stadtteilentwicklung.pdf' },
    { title: 'Bürgerparkverein: Park rules for the Bürgerpark and Stadtwald (August 2025, PDF, German)', url: 'https://www.buergerpark-bremen.de/bilder/Parkordnung.pdf' },
    { title: 'BSAG: Conditions of carriage leaflet (July 2025, PDF)', url: 'https://www.bsag.de/fileadmin/user_upload/redakteure/tickets/pdf/Flyer_ENG_Befoerderungsbedingungen_DL_6s_2025_web.pdf' },
    { title: 'ADAC: E-scooter bans on local public transport (German)', url: 'https://www.adac.de/news/verkehr-e-scooter-mitnahmeverbot-nahverkehr/' },
    { title: 'VBN: Tariff and conditions of carriage 2026 (version of 23 April 2026, PDF, German)', url: 'https://www.vbn.de/fileadmin/content/_Tickets/Tarifbestimmungen/Tarifbestimmungen_und_Befoerderungsbedingungen_2026.pdf' },
    { title: 'eKFV § 10: Where e-scooters may ride (German)', url: 'https://www.gesetze-im-internet.de/ekfv/__10.html' },
    { title: 'Dott: Terms and conditions for Germany (23 September 2025)', url: 'https://ridedott.com/terms-and-conditions/germany/' },
    { title: 'Deutsche Bahn: Taking an e-scooter on long-distance trains (German)', url: 'https://www.bahn.de/faq/15was-muss-ich-bei-der-mitnahme-meines-e-tretrollers-oder-e-scooter-beachten' },
  ],
};

export default guide;
