import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'en',
  slug: 'e-scooters-antwerp',
  topic: 'antwerp',
  name: 'Renting an e-scooter in Antwerp',
  title: 'E-scooters in Antwerp 2026: prices, dropzones, rules, map',
  description: 'E-scooters in Antwerp: Voi, Lime and Bolt prices, dropzones inside the Leien, 8 km/h on the Meir, Belgian fines and crossing the Scheldt to Linkeroever.',
  headline: 'E-scooters in Antwerp: Voi, Lime and Bolt, dropzones inside the Leien and crossing the Scheldt',
  lede: 'To rent an e-scooter in Antwerp, use the Voi, Lime or Bolt app. Each charges €0.99 to unlock, then Voi €0.25 and Lime €0.27 a minute, Bolt €1.13 a kilometre. Inside the Leien you can end a ride only in a marked dropzone, and on the Meir and the Grote Markt scooters slow to 8 km/h from 11:00 to 19:00. You must be 16 (18 on Bolt) and ride on the cycle path or the road, never the pavement. The city’s shared scooters are limited to 20 km/h, so the helmet rule of September 2026 doesn’t apply to them.',
  published: '2026-12-06',
  updated: '2026-12-06',
  city: 'be:Antwerpen',
  sections: [
    {
      heading: 'Which e-scooter apps work in Antwerp?',
      blocks: [
        'The city names three operators: **Voi**, **Lime** and **Bolt**. The [Antwerp map](map:be:Antwerpen) shows the scooters of all three, on Linkeroever across the Scheldt too. The city’s rules, in force since 1 October 2026, limit shared e-scooters to 20 km/h, below the 25 km/h Belgian law allows. A permit granted under them runs for at most five years and can’t be renewed; operators licensed under the earlier rules have three months to meet the new ones. In [Brussels](guide:brussels), by contrast, shared e-scooters end on 31 December 2026.',
        'You must be at least 16 to ride a shared scooter, the city says; Bolt’s Belgian terms ask for 18. Bolt keeps you at 15 km/h for your first five rides, detects two people riding one scooter and, at peak hours, makes you pass a short reaction test before you unlock, which it brought in against riding under the influence. First time? Read [how to rent an e-scooter](guide:how-to-rent).',
      ],
    },
    {
      heading: 'What does an e-scooter cost in Antwerp?',
      blocks: [
        'All three charge €0.99 to unlock. Voi and Lime then charge by the minute. Bolt charges by the kilometre, in the hope, it said at its Antwerp launch in March 2025, that riders will rush less and ride more safely. Your app shows the current price before you unlock.',
        {
          table: {
            caption: 'E-scooter prices in Antwerp (Voi as of 6 December 2026; Lime and Bolt as the city lists them, July 2026)',
            head: ['App', 'Unlock', 'Then', 'Examples'],
            rows: [
              ['Voi', '€0.99', '€0.25 a minute', '10 min €3.49, 20 min €5.99'],
              ['Lime', '€0.99', '€0.27 a minute', '10 min €3.69, 20 min €6.39'],
              ['Bolt', '€0.99', '€1.13 a kilometre', '2 km €3.25, 3 km €4.38'],
            ],
          },
        },
        'Bolt also sells day, multi-day, week and month passes. The city’s **Velo** bike share can work out cheaper for a day of short hops: a day pass costs €5, a week €12 and a year €58, and every ride of up to 30 minutes is included.',
      ],
    },
    {
      heading: 'Where to park: dropzones inside the Leien',
      blocks: [
        'Since **1 July 2025** the whole area inside the Leien has been a no-park zone for shared scooters: there you can end a ride only in a **dropzone**. The zone is bounded by the Scheldt, Brouwersvliet, Italiëlei, Frankrijklei, Britselei, Amerikalei, Jan Van Gentstraat and Van der Sweepstraat.',
        'A dropzone is a white box on the ground marked “dropzone” with a pictogram, next to an information sign. In busy shopping streets there is one within 150 metres, elsewhere within 250 metres. If you try to leave the scooter outside one, the app won’t end the ride and you keep paying.',
        'The same applies across the city in nature areas, cemeteries, sports grounds, playgrounds and on the bridges over the Ring. Anywhere else, leave the scooter in a dropzone or where it is in nobody’s way. When Belgium’s new traffic codes take effect on 1 June 2027, a scooter parked on the pavement will have to leave at least 1.50 metres clear.',
        {
          table: {
            caption: 'What bad parking can cost in Antwerp (December 2026)',
            head: ['Who charges', 'When', 'Amount'],
            rows: [
              ['The city (municipal fine, GAS)', 'The scooter hinders other road users', '€58'],
              ['Bolt', 'The ride isn’t ended on a permitted spot', '€20'],
              ['Bolt', 'The scooter is parked outside a permitted spot and has to be collected', 'Up to €100'],
              ['Bolt', 'The scooter is left somewhere unauthorised and has to be searched for', 'Up to €120, plus the ride fee'],
              ['Bolt', 'The scooter isn’t found or returned within 48 hours', 'Up to €500'],
            ],
          },
        },
      ],
    },
    {
      heading: 'No-go zones and 8 km/h zones',
      blocks: [
        'In a **no-go zone** a shared scooter brakes by itself until it stops, and you can’t end a ride there either. Antwerp’s no-go zones are its nature areas and cemeteries, **Antwerpen-Centraal** station and the entrances of the **Brabant tunnels** on the Leien.',
        'In slow zones such as the **Meir** and the **Grote Markt**, shared scooters slow to **8 km/h** at most between 11:00 and 19:00.',
      ],
    },
    {
      heading: 'Belgian rules and fines',
      blocks: [
        'Belgian law treats you like a cyclist: ride on the cycle path where there is one, otherwise on the road, never on the pavement. You may ride in a pedestrian zone only where its sign admits bicycles, and then at walking pace.',
        {
          table: {
            caption: 'Belgian e-scooter rules and on-the-spot fines (2026)',
            head: ['Rule', 'What applies', 'Fine'],
            rows: [
              ['Pedestrian zone', 'Only where the sign shows a bicycle, at walking pace', '€191 for riding faster'],
              ['Passenger', 'Never: one person per scooter', '€64'],
              ['Helmet', 'Since 1 September 2026 on scooters that can go faster than 20 km/h (a moped helmet, or a bike helmet that covers the temples and the back of the head); not on Antwerp’s shared scooters, which can’t', '€64'],
              ['Phone', 'Not in your hand while riding; only in a holder', '€191'],
              ['Alcohol', 'Limit 0.5 g/l, as for drivers; from there a 12-hour riding ban', '€197 (0.5–0.8 g/l), €462 (0.8–1.0), €636 (1.0–1.2); above 1.2 g/l a court case'],
            ],
          },
        },
        'A €10.67 administrative surcharge (2026 rate) comes on top of these amounts. If the prosecutor offers a settlement instead, it costs more: €94 for an offence such as a passenger, €259 for one such as a phone in your hand, €264 for 0.5–0.8 g/l.',
      ],
    },
    {
      heading: 'Crossing the Scheldt to Linkeroever',
      blocks: [
        'The premetro tunnel under the Scheldt has been closed for renovation since 4 May 2026: no trams run between P+R Melsele on the left bank and Opera in the centre. De Lijn expects the works to end by the summer 2027 construction holiday, barring setbacks. Three crossings stay open:',
        {
          list: [
            '**Sint-Annatunnel:** the pedestrian tunnel between the Sint-Jansvliet and Frederik van Eedenplein, free day and night, with lifts and escalators (the escalators are serviced every Thursday). Cyclists may ride through at walking pace, 5 km/h at most; mopeds and speed pedelecs must be pushed.',
            '**Kennedyfietstunnel:** the cycle tunnel, entered at the D’Herbouvillekaai (at the Generaal Armstrongweg) and on Linkeroever along the Beatrijslaan. Cyclists ride through it.',
            '**Sint-Annaveer:** the free ferry for pedestrians and cyclists sails day and night, every 15 minutes in the daytime and every 30 at night (every 20 in the evening during Winter in Antwerpen, 4 December to 3 January). Until 31 March 2027 it docks at the temporary pontoons in front of the Cruise Terminal instead of the Steenplein. Cyclists wheel their bikes onto the pontoon.',
          ],
        },
        'The Slim over de Schelde app shows whether the lifts, escalators and ferry are running.',
        '**De Lijn** doesn’t carry e-scooters on its Antwerp trams and buses. Only a folding scooter travels free, folded before you board and for the whole ride.',
      ],
    },
    {
      heading: 'Did you know?',
      blocks: [
        {
          list: [
            '**An e-scooter casualty every eight hours:** the emergency departments of Antwerp’s ZAS hospitals treated 1,580 e-scooter patients in a year and a half, more each year than the 937 e-scooter accidents police recorded in all of Flanders in 2024. Half of the accidents left the rider unable to work for a time.',
            '**A third of a dropzone each:** the city’s rules let an operator fill only its share of the places in a marked bay, a third each with three operators, and elsewhere park no more than five scooters together, at least 50 metres apart.',
            '**Six kilometres of track ripped out:** in the premetro tunnels, parts of them more than fifty years old, crews removed 6 km of track and overhead line, 5,250 m³ of ballast and 7,000 m² of fireproofing. In normal times more than 2 million people a month ride the trams under the city.',
            '**Europe’s busiest bike share for its size:** Velo counted a record 7,168,640 rides in 2024, the most in Europe relative to the number of inhabitants, and 12% of Antwerp’s residents hold a subscription.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Why can’t I end my e-scooter ride inside the Leien in Antwerp?',
      answer: 'Since 1 July 2025 the whole area inside the Leien is a no-park zone: you can end a ride there only in a marked dropzone, which you find within 150 metres in busy shopping streets and within 250 metres elsewhere. Anywhere else in the zone the app won’t end the ride and you keep paying.',
    },
    {
      question: 'How old do you have to be to rent an e-scooter in Antwerp?',
      answer: 'At least 16, the city says. Bolt’s Belgian terms ask for 18.',
    },
    {
      question: 'Is a helmet compulsory on a shared e-scooter in Antwerp?',
      answer: 'No. Since 1 September 2026 a helmet is compulsory only on e-scooters that can go faster than 20 km/h, and Antwerp limits its shared scooters to 20 km/h. On a faster private scooter, riding without one costs €64.',
    },
    {
      question: 'Can you take an e-scooter on De Lijn trams or buses in Antwerp?',
      answer: 'No. De Lijn carries only a folding scooter, free, if it is folded before you board and stays folded for the whole ride.',
    },
    {
      question: 'How do I cross to Linkeroever while the premetro tunnel is closed?',
      answer: 'The trams under the Scheldt are expected back by the summer 2027 construction holiday. Until then, cyclists may ride through the Kennedyfietstunnel, or at walking pace through the free Sint-Annatunnel, and the free Sint-Annaveer ferry sails day and night from the Cruise Terminal pontoons until 31 March 2027.',
    },
  ],
  sources: [
    { title: 'Slim naar Antwerpen: shared e-scooters, prices, zones and age (Dutch)', url: 'https://www.slimnaarantwerpen.be/nl/deelmobiliteit/deelsteps' },
    { title: 'Slim naar Antwerpen: micromobility rules for operators, in force since 1 October 2026 (Dutch)', url: 'https://www.slimnaarantwerpen.be/nl/mobiliteitsaanbieders/reglement-micromobiliteit' },
    { title: 'Voi Antwerp: GBFS feed', url: 'https://api.voiapp.io/gbfs/be/7a4cb689-a2ee-409d-a5fe-49d2e8d50717/v2/335/gbfs.json' },
    { title: 'City of Antwerp: no-park zone and dropzones inside the Leien (20 June 2025, Dutch)', url: 'https://pers.antwerpen.be/uitbreiding-no-park-zone-voor-deelsteps-binnen-leien' },
    { title: 'City of Antwerp: no-go, no-park and slow zones (24 June 2022, Dutch)', url: 'https://pers.antwerpen.be/gebruik-deelsteps-in-antwerpen-strenger-gereglementeerd' },
    { title: 'Slim naar Antwerpen: Bolt launches shared e-scooters in Antwerp (March 2025, Dutch)', url: 'https://www.slimnaarantwerpen.be/nl/nieuws/bolt-lanceert-elektrische-deelsteps-in-antwerpen' },
    { title: 'Bolt Belgium: electric scooters', url: 'https://bolt.eu/en-be/scooters/' },
    { title: 'Bolt Belgium: e-vehicle terms from 1 December 2026 (Dutch)', url: 'https://bolt.eu/nl-be/legal/micromobility/new-terms-for-e-vehicles/' },
    { title: 'Justel: Royal Decree of 9 March 2014 on municipal fines for parking (Dutch)', url: 'https://www.ejustice.just.fgov.be/eli/besluit/2014/03/09/2014014326/justel' },
    { title: 'Vlaanderen.be: electric scooters without a seat (Dutch)', url: 'https://www.vlaanderen.be/mobiliteit-en-openbare-werken/te-voet-fiets-bromfiets/elektrische-step-zonder-zadel' },
    { title: 'Wegcode.be: helmets on e-scooters faster than 20 km/h (Dutch)', url: 'https://www.wegcode.be/nl/nieuws/helm-verplicht-op-e-steps-met-een-maximumsnelheid-van-meer-dan-20-km-u~boxcfov1nc' },
    { title: 'Slim naar Antwerpen: the helmet rule since 1 September 2026 and shared scooters (Dutch)', url: 'https://www.slimnaarantwerpen.be/nl/nieuws/nieuwe-helmplicht-voor-elektrische-steps-sinds-1-september-2026' },
    { title: 'Wegcode.be: Royal Decree of 30 September 2005 on the degrees of offences (Dutch)', url: 'https://www.wegcode.be/nl/regelgeving/2005014182~5yjza0ajqn' },
    { title: 'Wegcode.be: fines by degree, 2026 (Dutch)', url: 'https://www.wegcode.be/nl/verkeersovertredingen/overtredingen-per-graad' },
    { title: 'Wegcode.be: alcohol fines and riding bans (Dutch)', url: 'https://www.wegcode.be/nl/verkeersovertredingen/rijden-onder-invloed' },
    { title: 'Wegcode.be: what changes for e-scooter riders under the new code (Dutch)', url: 'https://www.wegcode.be/nl/code-van-de-openbare-weg/wat-verandert-er-voor-jou/wat-verandert-er-voor-steppers' },
    { title: 'Flemish Government: new traffic rules postponed to 1 June 2027 (Dutch)', url: 'https://www.vlaanderen.be/vlaamse-regering/beslissingen-van-de-vlaamse-regering/vlaamse-wegcode-wijziging-datum-inwerkingtreding-0' },
    { title: 'De Lijn: Antwerp metro tunnel renovation (Dutch)', url: 'https://www.delijn.be/nl/content/projecten/tunnelrenovatie-metro-antwerpen/' },
    { title: 'Slim naar Antwerpen: asbestos delays the metro tunnel works (29 September 2026, Dutch)', url: 'https://www.slimnaarantwerpen.be/nl/nieuws/bijkomende-asbestverwijdering-zorgt-voor-vertraging-renovatiewerken-aan-antwerpse-metrotunnel' },
    { title: 'Slim naar Antwerpen: pedestrian and cycle tunnels under the Scheldt (Dutch)', url: 'https://www.slimnaarantwerpen.be/nl/fiets/voetgangers-en-fietstunnel-onder-de-schelde' },
    { title: 'De Lijn: the Sint-Annatunnel during the works (Dutch)', url: 'https://www.delijn.be/nl/content/tunnelrenovatie-metro-antwerpen/voetgangerstunnel/' },
    { title: 'MDK: Sint-Anna ferry timetable and pontoon works (Dutch)', url: 'https://www.agentschapmdk.be/nl/veerdiensten/veerdienst-sint-anna' },
    { title: 'De Lijn: general conditions of carriage (Dutch)', url: 'https://www.delijn.be/nl/content/algemene-reisvoorwaarden' },
    { title: 'Velo Antwerpen: App Store listing with day, week and year passes (Dutch)', url: 'https://apps.apple.com/be/app/velo-antwerpen/id534476508?l=nl' },
    { title: 'VRT NWS: record year for Velo (18 February 2025, Dutch)', url: 'https://www.vrt.be/vrtnws/nl/2025/02/18/recordjaar-voor-deelfietsensysteem-velo-in-antwerpen-meest-gebr/' },
    { title: 'ZAS: an e-scooter emergency patient every eight hours (6 June 2025, Dutch)', url: 'https://www.zas.be/nieuws/zas-e-step' },
  ],
};

export default guide;
