import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'en',
  slug: 'e-scooters-yokohama',
  topic: 'yokohama',
  name: 'Renting an e-scooter in Yokohama',
  title: 'E-scooters in Yokohama 2026: LUUP, Lime, prices, rules',
  description: 'Yokohama e-scooters: LUUP at ¥50 + ¥15 a minute, Lime’s seated Rakumo at bay ports, rides to Tokyo and Kawasaki, the 16+ rules, parks and trains.',
  headline: 'E-scooters in Yokohama: LUUP and Lime, prices, rides to Tokyo, Japan’s 20 km/h rules and parking',
  lede: 'To rent an e-scooter in Yokohama, use LUUP or Lime. As of December 2026 LUUP charges ¥50 to unlock and ¥15 a minute, tax included (¥200 for ten minutes), ¥10 a minute less than in Tokyo, for every vehicle it rents; Lime rents only its seated Lime Rakumo, from ports around the bay. You must be 16 or over and need no licence. The law asks you to wear a helmet but sets no fine for going without. Ride on the left edge of the road or in the cycle lane, on a pavement only where a sign allows it and at 6 km/h, and don’t ride into a city park.',
  published: '2026-12-06',
  updated: '2026-12-24',
  city: 'jp:Yokohama',
  sections: [
    {
      heading: 'Which e-scooter apps work in Yokohama?',
      blocks: [
        'The [Yokohama map](map:jp:Yokohama) shows two operators. Both rent only from ports: you pick a vehicle up at one and leave it at another.',
        {
          list: [
            '**LUUP** began in Minato Mirai and has spread to the area around Yokohama Station and to Kannai and Motomachi-Chukagai; it had **440 ports** in the city in November 2025, with more planned. It rents three vehicles at one price: stand-up kickboards, e-assist bikes, and the seated **seatboard**, a scooter with a seat and a front basket of about 14 litres, which LUUP brought to Yokohama before any other city. For a kickboard or a seatboard you upload an age document and pass LUUP’s traffic-rules test with full marks on consecutive attempts; for the bikes alone you need neither.',
            '**Lime** arrived in September 2025 with eBoard, a Yokohama partner, and rents only the seated **Lime Rakumo**. It opened with ports at Yokohama Red Brick Warehouse, the Osanbashi passenger terminal, the Nippon Maru and Port Museum, Marine Tower and Hammerhead, among others. You may end a ride at any Lime port, and a beacon at each one stops you parking anywhere else. Before your first ride you must answer every question of Lime’s test in the app correctly.',
          ],
        },
        '**baybike**, docomo’s docked bike share (now called NOLL), rents e-assist bikes, and changes its prices on **5 January 2027 at 10:00**. A ride started before then costs ¥165 per 30 minutes; one started later costs ¥99 per 10 minutes, on the new bikes that arrive that day too, until a launch offer ends and those cost ¥120. The pass from a convenience store goes from ¥1,650 until 23:59 to ¥2,500 for 12 hours, on the older bikes only, and passes of 3 hours (¥900) and 6 hours (¥1,500) are added. A month stays at ¥3,300 and includes every ride up to 30 minutes, but only 30 rides once the offer ends; docomo hasn’t said when that is. Its bikes can’t be returned in docomo’s Tokyo or Kawasaki areas.',
        '**HELLO CYCLING** has the most bikes in the city: about 1,370 stations and 4,400 e-assist bikes on the [Yokohama map](map:jp:Yokohama) on 24 December 2026. You ride from one of its stations to another; its app shows the price of each station’s bikes.',
        'For the steps of a first rental, read [how to rent an e-scooter](guide:how-to-rent).',
      ],
    },
    {
      heading: 'How much does an e-scooter cost in Yokohama?',
      blocks: [
        'LUUP charges the same in Yokohama as in Kyoto and Nagoya: **¥50** to unlock and **¥15** a minute, tax included, for all three vehicles. Tokyo costs ¥25 a minute and Osaka ¥20. LUUP says prices can differ by area and asks you to check the fare in the app before each ride.',
        {
          table: {
            caption: 'LUUP and Lime prices in Yokohama, tax included (as of December 2026)',
            head: ['Operator', 'Unlock', 'Per minute', '10 min', '20 min'],
            rows: [
              ['LUUP (kickboard, seatboard, e-bike)', '¥50', '¥15', '¥200', '¥350'],
              ['Lime (Lime Rakumo)', 'Shown in the app', 'Shown in the app', '–', '–'],
            ],
          },
        },
        {
          list: [
            '**New LUUP riders:** for 10 days after you register, the first 30 minutes of every ride are free, as many times as you like.',
            '**Lime’s helmet discount:** upload a photo of yourself wearing a helmet before you ride and the ride costs 10% less (not with LimePass).',
          ],
        },
      ],
    },
    {
      heading: 'Riding between Yokohama, Kawasaki and Tokyo',
      blocks: [
        'Since 14 July 2025, LUUP lets you start a ride in one of three neighbouring cities and end it in another: Yokohama and Kawasaki, Kawasaki and Tokyo, or Yokohama and Tokyo. When these rides began, LUUP said a ride that starts in Tokyo is charged at Tokyo’s rate, which is now ¥25 a minute, even if it ends in Yokohama.',
        'Seatboards launched for rides within the Yokohama area only, so check the app before you take one across the city boundary. For Tokyo’s ports, prices and police rules, see the [Tokyo guide](guide:tokyo).',
      ],
    },
    {
      heading: 'Who can ride: age, licence and helmet',
      blocks: [
        'Shared scooters in Yokohama are **specified small motorised bicycles** (特定小型原動機付自転車), Japan’s class for e-scooters of up to **20 km/h**, which the [Tokyo guide](guide:tokyo) explains. For a rider:',
        {
          list: [
            '**Age 16 or over, no licence.** Riding under 16, or handing a scooter to someone under 16, is a criminal offence (see the fines below).',
            '**Helmet:** wearing one is an effort duty (努力義務) with no fine. The City of Yokohama’s own page puts it more strongly: always wear one, to protect your life.',
            '**Your own scooter** needs the compulsory 自賠責 insurance and a number plate, which in Yokohama you get from your ward office’s tax section.',
          ],
        },
      ],
    },
    {
      heading: 'Where you can ride in Yokohama',
      blocks: [
        '**On the road,** keep to the left edge or use a cycle track (自転車道). Kanagawa Prefectural Police point out that every painted bicycle lane (普通自転車専用通行帯) in the prefecture is the leftmost lane, so where there is one, you must ride in it.',
        '**On the pavement,** only where a sign allows bicycles, and only in 6 km/h mode with the green lamp flashing; keep to the roadway side and give way to pedestrians. In 6 km/h mode you may also use the strip at the left edge of the road (路側帯), unless it is marked for pedestrians only.',
        '**Right turns** are always two-stage: cross the junction along the left edge, stop at the far corner, turn to face your new direction and go on the green.',
        '**When a car passes you.** Since 1 April 2026 a driver passing without enough room must slow to a safe speed (the National Police Agency suggests about 1 m of room, or else 20–30 km/h), and you must keep as far left as you can.',
        '**Parks.** You may not ride or park a vehicle in a Yokohama city park outside the places set aside for it without the mayor’s permission (Park Ordinance, art. 6), and the city’s park FAQ says vehicles, bicycles included, are in principle not allowed in. That includes Yamashita Park on the waterfront, a city park: end the ride at a port outside and walk in.',
      ],
    },
    {
      heading: 'Fines: Japan’s blue tickets',
      blocks: [
        'E-scooters come under Japan’s **blue-ticket** system: for a minor offence you pay a fixed penalty (反則金), with no court and no criminal record. Since 1 April 2026 it also covers certain offences by cyclists aged 16 or over, e-assist bikes included. The national amounts for an e-scooter:',
        {
          table: {
            caption: 'E-scooter penalties under Japan’s Road Traffic Act (December 2026)',
            head: ['Offence', 'Rule', 'Penalty'],
            rows: [
              ['Riding under 16, or providing a scooter to someone under 16', 'Riders must be 16 or over', 'Up to 6 months’ prison or ¥100,000'],
              ['Wrong part of the road, or an unsigned pavement', 'Left edge of the road or a cycle track at 20 km/h', '¥6,000'],
              ['Pavement riding', '6 km/h mode on signed pavements; pedestrians first', '¥3,000'],
              ['Red light; not giving way at a crossing', 'Obey the lights; stop for pedestrians', '¥6,000'],
              ['No-entry sign, stop sign, lane rules', 'Obey signs and stop lines', '¥5,000'],
              ['Wrong right or left turn', 'Two-stage right turns', '¥3,000'],
              ['Carrying a passenger', 'One rider only', '¥5,000'],
              ['Holding a phone while riding', 'No calls or screen in hand', '¥12,000'],
              ['Drink-riding', 'No riding with 0.15 mg/l of breath alcohol or more, or drunk', 'Up to 3 years or ¥500,000; drunk, up to 5 years or ¥1,000,000'],
              ['Lending the scooter, supplying drink or riding along', 'Applies to whoever helps a drinking rider', 'Lending: as the rider; drink or riding along: up to 2 years or ¥300,000 (up to 3 years or ¥500,000 if the rider is drunk)'],
            ],
          },
        },
        { note: '**Kanagawa’s riders’ course.** If you commit one of the listed dangerous acts after another within the previous three years, the Kanagawa Public Safety Commission orders you onto the riders’ course for these scooters, held within three months (Road Traffic Act art. 108-3-5(1); Kanagawa’s criteria of 24 June 2026). It isn’t ordered if you were under 16 on the day of the latest act. Skipping the course can bring a fine of up to ¥50,000.' },
      ],
    },
    {
      heading: 'Parking, impounds and transit',
      blocks: [
        '**Ending a ride.** LUUP asks for your destination port when you start (you can change it on the way), and you send a photo of the vehicle parked inside the port to finish.',
        '**Left on the street.** Yokohama’s bicycle-parking ordinance covers mopeds, and in law an e-scooter is one. The city says a scooter left on the road is removed and stored: at once in the no-parking zones around stations, and elsewhere if it stays after a warning. To get one back you pay **¥3,000** in cash (the moped fee; a bicycle costs ¥1,500) and bring the key and ID. The city disposes of anything not collected within two months.',
        '**Trains and buses.** A shared scooter stays at its port. Yokohama Municipal Buses take a kickboard of your own only taken apart or folded in a bag, within 30 kg, 0.25 m³ and 2 m. The Municipal Subway and the Minatomirai Line carry two free items of hand luggage, each up to 2 m long, 250 cm in length, width and height combined and 30 kg, and bicycles only folded or dismantled in a bag. On buses and the subway, staff may turn you away when it’s crowded.',
      ],
    },
    {
      heading: 'Did you know?',
      blocks: [
        {
          list: [
            '**LUUP’s first Yokohama scooters needed a licence.** Its trial in Minato Mirai, from 21 October 2021 under an agreement with the City and the Yokohama Minato Mirai 21 association, ran under a special scheme that treated the kickboards as small special motor vehicles: 15 km/h at most, helmets optional, ¥110 for the first 10 minutes and ¥16.5 a minute after.',
            '**The seatboard is built not to look like a bicycle.** LUUP gave it that design because moped-class vehicles that look like bicycles have led riders to break the rules. It was unveiled on 18 November 2025 at the Dockyard Garden by Landmark Tower, the restored No. 2 dock of the old Yokohama Dock Company, Japan’s oldest stone dock for merchant ships.',
            '**Lime came for the cruise ships.** It chose Yokohama because the port had more cruise-ship calls than any other in Japan in 2023, and opened with 63 Lime Rakumo at 9 ports; seated scooters already made up more than 70% of Lime’s use in Japan.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Which e-scooter apps work in Yokohama?',
      answer: 'LUUP, with stand-up kickboards, seated seatboards and e-bikes, and Lime, with seated Lime Rakumo scooters at ports around the bay. With both, each ride starts and ends at a port.',
    },
    {
      question: 'How much does LUUP cost in Yokohama?',
      answer: 'As of December 2026, ¥50 to unlock plus ¥15 a minute, tax included, for every LUUP vehicle: ¥200 for 10 minutes and ¥350 for 20. In your first 10 days after registering, the first 30 minutes of each ride are free.',
    },
    {
      question: 'Do you need a driving licence or a helmet in Yokohama?',
      answer: 'No licence from age 16. LUUP asks for an age document and full marks on its rules test on consecutive attempts; Lime asks you to answer every question of its test correctly. A helmet is an effort duty with no fine, but the City of Yokohama asks you to wear one.',
    },
    {
      question: 'Can you ride an e-scooter on Yokohama’s pavements or in its parks?',
      answer: 'On a pavement only where a sign allows bicycles, in 6 km/h mode with the lamp flashing; riding on any other pavement carries a ¥6,000 penalty. City parks, Yamashita Park included, are closed to vehicles without the mayor’s permission.',
    },
    {
      question: 'Can you ride a LUUP scooter from Yokohama to Kawasaki or Tokyo?',
      answer: 'Yes, on a kickboard or an e-bike: since July 2025 a LUUP ride may start in Yokohama, Kawasaki or Tokyo and end in another, and a ride from Tokyo is charged at Tokyo’s rate. Seatboards launched for rides within Yokohama only.',
    },
  ],
  sources: [
    { title: 'LUUP: prices by area, new-rider offer and how to ride (Japanese)', url: 'https://luup.sc/service/' },
    { title: 'LUUP: seatboard launch in Yokohama (6 November 2025, Japanese)', url: 'https://luup.sc/news/2025-11-06-seated-e-scooter/' },
    { title: 'LUUP: seatboard launch day and Yokohama ports (19 November 2025, Japanese)', url: 'https://luup.sc/news/2025-11-19-yokohama/' },
    { title: 'LUUP: Kawasaki launch and rides between Yokohama, Kawasaki and Tokyo (15 July 2025, Japanese)', url: 'https://luup.sc/news/2025-07-15-kawasaki/' },
    { title: 'LUUP, City of Yokohama and Yokohama Minato Mirai 21: Minato Mirai trial (8 October 2021, Japanese)', url: 'https://luup.sc/news/2021-10-08-yokohama-minatomirai-start/' },
    { title: 'LUUP: Yokohama e-bikes, destination ports and return photos (1 April 2024, Japanese)', url: 'https://luup.sc/news/2024-04-01-yokohama-bike/' },
    { title: 'Lime Japan: Yokohama launch with eBoard (25 September 2025, Japanese)', url: 'https://prtimes.jp/main/html/rd/p/000000026.000147507.html' },
    { title: 'Lime Japan: Keikyu partnership and helmet-selfie discount (22 January 2026, Japanese)', url: 'https://prtimes.jp/main/html/rd/p/000000038.000147507.html' },
    { title: 'Business Insider Japan: Lime’s Japan launch, both vehicles specified small motorised bicycles, ID age check (August 2024, Japanese)', url: 'https://www.businessinsider.jp/post-292248' },
    { title: 'docomo bike share: baybike Yokohama fares (Japanese)', url: 'https://docomo-cycle.jp/yokohama/' },
    { title: 'docomo bike share: new bikes and fares in Yokohama from 5 January 2027 (17 December 2026, Japanese)', url: 'https://docomo-cycle.jp/yokohama/information/2026-12-17/' },
    { title: 'docomo bike share: fares before and after 5 January 2027, by area (17 December 2026, PDF, Japanese)', url: 'https://docomo-cycle.jp/assets/pdf/price/noll_new_price_tokyo_sendai_yokohama_kawasaki.pdf' },
    { title: 'City of Yokohama: e-scooter rules and helmets (1 April 2026, Japanese)', url: 'https://www.city.yokohama.lg.jp/kurashi/machizukuri-kankyo/kotsu/anzen/sonota/kickboard.html' },
    { title: 'City of Yokohama: bicycle-parking ordinance, removal fees (art. 16, Japanese)', url: 'https://cgi.city.yokohama.lg.jp/somu/reiki/reiki_honbun/g202RG00000834.html' },
    { title: 'City of Yokohama: removed bicycles and motorbikes, FAQ (27 November 2026, Japanese)', url: 'https://www.city.yokohama.lg.jp/kurashi/machizukuri-kankyo/kotsu/bycycle/ido-hokan-henkan/houchi-faq.html' },
    { title: 'City of Yokohama: Park Ordinance (art. 6, Japanese)', url: 'https://cgi.city.yokohama.lg.jp/somu/reiki/reiki_honbun/g202RG00000864.html' },
    { title: 'City of Yokohama: bicycles in parks, FAQ (10 August 2026, Japanese)', url: 'https://www.city.yokohama.lg.jp/kurashi/machizukuri-kankyo/midori-koen/koen/qa/rule/faqrule-5.html' },
    { title: 'City of Yokohama: Yamashita Park (Japanese)', url: 'https://www.city.yokohama.lg.jp/kurashi/machizukuri-kankyo/midori-koen/koen/renkei/yamashita-p-pfi.html' },
    { title: 'City of Yokohama: number plates for e-scooters (1 April 2026, Japanese)', url: 'https://www.city.yokohama.lg.jp/kurashi/koseki-zei-hoken/zeikin/y-shizei/keijidousyazei/tokuteigentsuki.html' },
    { title: 'Kanagawa Prefectural Police: e-scooter rules (29 May 2026, Japanese)', url: 'https://www.police.pref.kanagawa.jp/kotsu/jiko_boshi/mesf0055.html' },
    { title: 'Kanagawa Prefectural Police: where e-scooters may ride (Japanese)', url: 'https://www.police.pref.kanagawa.jp/assets/entry/f0055_01.txt' },
    { title: 'Kanagawa Public Safety Commission: riders’ course criteria (24 June 2026, PDF, Japanese)', url: 'https://www.police.pref.kanagawa.jp/assets/entry/syobnf49.pdf' },
    { title: 'National Police Agency: specified small motorised bicycles (Japanese)', url: 'https://www.npa.go.jp/bureau/traffic/anzen/tokuteikogata.html' },
    { title: 'National Police Agency: Traffic Rules for Specified Small Motorized Bicycles (PDF, English)', url: 'https://www.npa.go.jp/english/bureau/traffic/document/Traffic_Rules_for_Specified_Small_Motorized_Bicycles.pdf' },
    { title: 'National Police Agency: passing bicycles and e-scooters from 1 April 2026 (PDF, Japanese)', url: 'https://www.npa.go.jp/bureau/traffic/bicycle/202603.pdf' },
    { title: 'National Police Agency: bicycle rulebook and blue tickets from 1 April 2026 (PDF, Japanese)', url: 'https://www.npa.go.jp/bureau/traffic/bicycle/pdf/rulebook.pdf' },
    { title: 'Tokyo Metropolitan Police: e-scooter rules and penalties (12 August 2026, Japanese)', url: 'https://www.keishicho.metro.tokyo.lg.jp/kotsu/jikoboshi/electric_mobility/electric_kickboard.html' },
    { title: 'Tokyo Metropolitan Police: e-scooter riders’ course (Japanese)', url: 'https://www.keishicho.metro.tokyo.lg.jp/kotsu/jikoboshi/electric_mobility/kickboard_koushu.html' },
    { title: 'e-Gov: Road Traffic Act Enforcement Order, art. 44-3 (Japanese)', url: 'https://laws.e-gov.go.jp/law/335CO0000000270' },
    { title: 'Yokohama Municipal Bus: what you can bring on board (Japanese)', url: 'https://www.city.yokohama.lg.jp/kotsu/bus/norikata/norikata.html' },
    { title: 'Yokohama Municipal Subway: what you can bring on board (Japanese)', url: 'https://www.city.yokohama.lg.jp/kotsu/sub/norikata/norikata.html' },
    { title: 'Minatomirai Line: FAQ on bicycles and hand luggage (Japanese)', url: 'https://www.mm21railway.co.jp/info/faq01.html' },
  ],
};

export default guide;
