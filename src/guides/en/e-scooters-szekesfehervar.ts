import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'en',
  slug: 'e-scooters-szekesfehervar',
  topic: 'szekesfehervar',
  name: 'Renting an e-scooter in Székesfehérvár',
  title: 'E-scooters Székesfehérvár 2026: Lime, no-ride and slow zones',
  description: 'E-scooters in Székesfehérvár: Lime, the 14 places where the city bars rental scooters, its six 8 km/h zones, the company’s permit and Hungary’s rules.',
  headline: 'E-scooters in Székesfehérvár: Lime, where the city bars rental scooters or holds them to 8 km/h, and Hungary’s rules',
  lede: 'Lime rents e-scooters in Székesfehérvár. Since 1 July 2021 a city decree has barred riding rental e-scooters in 14 places, among them the pedestrian zones of the historic centre, the Sóstó nature reserve, several parks, playgrounds, cemeteries and the area in front of the railway station, and has held them to 8 km/h in six more, the other streets of the historic centre included. From 1 January 2027 Hungary’s highway code sets rules for every e-scooter: from 14, without alcohol, and 20 km/h at most on a rental one.',
  published: '2026-11-03',
  updated: '2026-12-24',
  city: 'hu:Székesfehérvár',
  sections: [
    {
      heading: 'Which e-scooter apps work in Székesfehérvár?',
      blocks: [
        'Lime rents e-scooters (elektromos roller) in Székesfehérvár through its app. At 04:49 on Tuesday 3 November 2026, Hungarian time, the [Székesfehérvár map](map:hu:Székesfehérvár) showed about 370 Lime scooters as last counted.',
        'The city’s zones below are written for every e-scooter and e-bike rental service, whichever company runs it, and any such company needs a city permit to put its scooters on public land. Lime shows its prices and its minimum age for riders in the app.',
        'Lime also rents scooters in [Szeged](guide:szeged) and [Budapest](guide:budapest), each with rules of its own. New to shared e-scooters? See [how to rent an e-scooter](guide:how-to-rent).',
      ],
    },
    {
      heading: 'Where can’t you ride a rental e-scooter in Székesfehérvár?',
      blocks: [
        'Székesfehérvár’s rules sit in the city assembly’s decree on the use of public space, 7/2011. (III. 31.), as decree 27/2021. (VI. 29.) amended it from 1 July 2021. On top of the KRESZ, Hungary’s highway code, its 31. § (5) sends the devices of e-scooter and bike rental services to Annex 4, which names the places where getting around on them is forbidden ("tilos közlekedni") and those where they are held to 8 km/h.',
        { note: '**No riding here.** Annex 4 rules out travel on rental e-scooters and e-bikes in 14 places, so the ban falls on whoever is riding one.' },
        {
          list: [
            'the pedestrian zones of the historic centre (Történelmi Belváros): Arany János utca, Szent II. János Pál Pápa tér, Géza nagyfejedelem tér, Városház tér, Liszt Ferenc utca, Fő utca, Hősök tere and Kossuth Lajos utca;',
            'the Sóstó nature reserve (Sóstó természetvédelmi terület);',
            'the grounds of the Halesz, Palotavárosi and Túrózsáki leisure parks (szabadidőpark);',
            'the promenade around the boating lake (Csónakázó tó), the Koronás park and the Rózsaliget rose garden;',
            'Zichy liget and Petőfi park;',
            'playgrounds and cemeteries;',
            'the grounds of the Rácbánya;',
            'Széna tér;',
            'the grounds of the Bregyóköz sports centre (Bregyóközi Sportcentrum);',
            'the area in front of the railway station.',
          ],
        },
        'The section that brings in the list, 31. § (5), is about rental devices. The annex’s own headings speak only of electric bikes and scooters ("elektromos kerékpárok, rollerek"), and the decree says nothing about scooters people own.',
      ],
    },
    {
      heading: 'Where must you slow to 8 km/h?',
      blocks: [
        'Annex 4’s second list names six zones where a rental e-scooter or e-bike may go no faster than 8 km/h:',
        {
          list: [
            'the streets of the historic centre outside its pedestrian zone;',
            'the park of the Aranybulla memorial (Aranybulla emlékhely);',
            'Szabadságharcos utca where it runs beside the Malom csatorna, the mill channel;',
            'the car parks on the site of the heating plant (Fűtőerőmű);',
            'the car parks beside Rákóczi út and József Attila utca;',
            'the car parks around the Sóstó Aréna.',
          ],
        },
        'Annex 4 doesn’t trace the edge of the historic centre. Elsewhere in the decree, for the fees it charges for public space, the historic Belváros is the area bounded by Budai út, Várkörút, Mátyás király körút and Piac tér (12. § (2)).',
        {
          table: {
            caption: 'Rental e-scooter rules in Székesfehérvár on 3 November 2026 and their sources',
            head: ['Where or what', 'What applies', 'Who it binds', 'Source'],
            rows: [
              ['Pedestrian zones of the historic centre, Sóstó, the leisure parks, the boating lake, playgrounds, cemeteries, the area in front of the station and the other places on the list', 'No riding a rental e-scooter or e-bike', 'The rider', 'Decree 7/2011, 31. § (5) and Annex 4, since 1 July 2021'],
              ['Other streets of the historic centre, the Aranybulla park, the mill-channel stretch of Szabadságharcos utca and three groups of car parks', 'No faster than 8 km/h', 'The rider', 'The same'],
              ['Rental scooters on public land', 'Public-space use permit; HUF 720 a device a month', 'The company', 'Decree 7/2011, 4. § (2) p) and Annex 3'],
              ['Alcohol', 'Forbidden to e-scooter riders; can bring criminal proceedings', 'The rider', 'Hungarian police, 1 July 2026'],
              ['Scooters with a design speed over 25 km/h', 'Treated as mopeds: licence, insurance, helmet', 'The rider', 'The same'],
              ['Rental scooters', '20 km/h at most, no passenger, from 14, helmet under 18', 'The rider', 'Decree 682/2026, from 1 January 2027'],
            ],
          },
        },
      ],
    },
    {
      heading: 'What the city asks of the rental company',
      blocks: [
        'A company that wants rental e-scooters or bikes on public land must hold a public-space use permit (közterület-használati engedély), a duty the 2021 amendment wrote into 4. § (2) p). Annex 3 prices it at HUF 720 a device a month, whichever of the city’s three fee zones the scooter is in.',
        'The mayor oversees public space with the notary (jegyző), the public-space inspectors (Közterület-felügyelet), the transport authority and the police (34. § (1)). Objects left on public land without a permit, or with the fee unpaid, can be ordered off and removed at the permit holder’s cost, and the fee is still owed for the time without one (34. § (4), 35. § (1)). For rental scooters, these duties fall on the company, not on riders.',
        'End your ride only where the Lime app lets you.',
      ],
    },
    {
      heading: 'Hungary’s rules: alcohol, faster scooters and the courts',
      blocks: [
        'In a release dated 1 July 2026, the Somogy County police set out some of the rules that apply to e-scooter riders:',
        {
          list: [
            '**No alcohol.** E-scooter riders are no exception to the alcohol ban, and a drunk rider can face criminal proceedings, depending on the level.',
            '**Over 25 km/h is a moped.** A scooter built to go faster than 25 km/h counts as a moped (segédmotoros kerékpár), so its rider needs a licence, insurance and a helmet.',
            '**Eyes and ears on the road.** Listening to music or handling a phone makes it harder to spot a sudden hazard and react in time.',
            '**Protective gear.** A rider has none of a car’s built-in protection, so the police urge wearing proper gear on every ride; a brightly coloured helmet also helps others see you.',
          ],
        },
        'When Telex looked into it on 16 June 2026, the KRESZ didn’t deal with e-scooters at all and case law had filled the gap. According to the Chief Prosecutor’s Office (Legfőbb Ügyészség), the Kúria, Hungary’s supreme court, sided with prosecutors: an e-scooter counts as a motor-driven vehicle (gépi meghajtású jármű), and driving drunk normally brings a driving ban, even on a vehicle that needs no licence. For alcohol, Telex concluded, an e-scooter is treated like a car, not a bicycle: zero tolerance.',
        'Telex’s example: a reader’s son rode a rented scooter in Budapest in September 2024 with at least 2.20 per mille of alcohol in his blood and fell almost at a police officer’s feet. On 28 January 2026 the Pest Central District Court fined him HUF 1.8 million and banned him from driving for a year and five months; prosecutors appealed for a longer ban.',
      ],
    },
    {
      heading: 'What changes in Hungary on 1 January 2027',
      blocks: [
        'E-scooters get their own chapter in the KRESZ, through government decree 682/2026. (XII. 4.). It is in force **from 1 January 2027** and splits them by speed:',
        {
          list: [
            '**No faster than 25 km/h on the flat:** riders must be 14 and free of alcohol, and those under 18 need a buckled bicycle or motorcycle helmet. They follow the rules and signs for cyclists.',
            '**Faster than 25 km/h:** riders must be 16, wear a buckled motorcycle helmet, hold a driving licence of any international category and follow the rules for two-wheeled mopeds.',
            '**Rented through an app:** no faster than 20 km/h.',
            '**On any of them:** passengers and trailers are banned, and the new sign “Motoros rollerrel behajtani tilos” means no entry.',
          ],
        },
        'Székesfehérvár’s zones above stay in force beside them.',
      ],
    },
    {
      heading: 'Did you know?',
      blocks: [
        {
          list: [
            '**Fountains are off limits too.** Since 1 January 2024 the same section that points to the scooter zones has barred stepping into the basin of a public fountain or taking water from it (31. § (6)).',
            '**Most of the scooter damage an insurer studied came from rented ones.** In an Allianz Hungária study cited by Telex in June 2026, 89% of the damage claims examined involved rented e-scooters, in one case in five the person responsible was never found, and failing to give way was the commonest mistake.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Which e-scooter companies operate in Székesfehérvár?',
      answer: 'Lime, through its app; [the map](map:hu:Székesfehérvár) shows its scooters. Any company renting out e-scooters needs the city’s public-space use permit, at HUF 720 a scooter a month.',
    },
    {
      question: 'Can you ride a rental e-scooter on Fő utca or Városház tér?',
      answer: 'No. They are among the pedestrian zones of the historic centre, the first of the 14 places where the city’s decree bars riding rental e-scooters. The historic centre’s other streets are 8 km/h zones.',
    },
    {
      question: 'Where is the 8 km/h limit in Székesfehérvár?',
      answer: 'On the streets of the historic centre outside its pedestrian zone, in the Aranybulla memorial park, on Szabadságharcos utca beside the mill channel, and in the car parks at the heating plant, beside Rákóczi út and József Attila utca and around the Sóstó Aréna (decree 7/2011, Annex 4).',
    },
    {
      question: 'Can you ride an e-scooter at Sóstó or around the boating lake?',
      answer: 'Not on a rental one. The decree bars riding rental e-scooters in the Sóstó nature reserve, the promenade around the boating lake, the Koronás park, the Rózsaliget, Zichy liget, Petőfi park, playgrounds and cemeteries. The car parks around the Sóstó Aréna are an 8 km/h zone.',
    },
    {
      question: 'Do the zones apply to my own e-scooter?',
      answer: 'The section that sets them, 31. § (5), is written for the devices of rental services; the annex’s headings name only electric bikes and scooters, and the decree doesn’t mention privately owned ones. Hungary’s national rules, the alcohol ban included, cover every e-scooter.',
    },
    {
      question: 'Can you ride an e-scooter after drinking in Hungary?',
      answer: 'No. From 1 January 2027 the highway code itself says so, the police said it in July 2026, and Telex reported in June 2026 that courts treat drink-riding an e-scooter like drink-driving a car, normally with a driving ban.',
    },
    {
      question: 'Do you need a helmet on an e-scooter in Hungary?',
      answer: 'From 1 January 2027, yes if you are under 18: a buckled bicycle or motorcycle helmet. On a scooter that goes faster than 25 km/h everyone needs a motorcycle helmet. The police ask all riders to wear protective gear.',
    },
  ],
  sources: [
    { title: 'Székesfehérvár City Assembly: decree 7/2011. (III. 31.) on the use of public space, consolidated to 1 June 2026 (Hungarian)', url: 'https://mikrodat.szekesfehervar.hu/app/cms/api/honlap/getfile/2d9bb9a4-5f18-11f1-9d50-0242ac140002/Szren1107esz_20260601.pdf?dt=2026.06.03%2008:54' },
    { title: 'Hungarian Police: Somogy County release, 1 July 2026 (Hungarian)', url: 'https://www.police.hu/hu/hirek-es-informaciok/legfrissebb-hireink/kozlekedesrendeszet/ittasan-szenvedett-balesetet-egy' },
    { title: 'Telex: e-scooters, drink-riding and the courts, 16 June 2026 (Hungarian)', url: 'https://telex.hu/belfold/2026/06/16/elektromos-roller-ittas-vezetes-jogszabaly-buntetes-kresz' },
    { title: 'Magyar Közlöny no. 187, 4 December 2026: Government Decree 682/2026. (XII. 4.) amending the KRESZ (Hungarian, PDF)', url: 'https://magyarkozlony.hu/hivatalos-lapok/YA2JT17Vl121hmN23B9I6b0dc4e3b4eae/dokumentumok/0ee8520b305399bf8198b086ef5e171a08feed27/letoltes' },
  ],
};

export default guide;
