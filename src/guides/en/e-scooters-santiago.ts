import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'en',
  slug: 'e-scooters-santiago',
  topic: 'santiago-de-chile',
  name: 'Renting an e-scooter in Santiago',
  title: 'E-scooters Santiago 2026: Whoosh, JET, Lime and rules',
  description: 'Rent a Whoosh, JET or Lime e-scooter in Santiago, Chile: who runs where after the December 2026 Las Condes change, prices, helmet law and fines.',
  headline: 'E-scooters in Santiago: apps, the Las Condes change, rules and fines',
  lede: 'Three apps rent e-scooters in Santiago: Whoosh, JET (through its GO JET app) and Lime, and each commune decides which of them may operate. Since 1 December 2026, JET is the only one left in Las Condes. Chilean law treats these scooters as cycles: cycle lane or road, a helmet, and the pavement only in narrow cases. Whoosh and JET rent only to riders aged 18 or over.',
  published: '2026-12-05',
  updated: '2026-12-06',
  city: 'cl:Santiago',
  sections: [
    {
      heading: 'Which e-scooter apps work in Santiago in December 2026?',
      blocks: [
        'Greater Santiago’s communes (comunas) each give their own permits or tender the service, so every app covers a different patchwork of communes. On 5 December 2026 the [Santiago map](map:cl:Santiago) shows **Whoosh**, **JET** and **Lime**.',
        '**Las Condes changed on 1 December 2026.** Lo Barnechea ran a joint 24-month concession tender for itself, Las Condes and Vitacura. It awarded it to Lime on 10 September 2026, then on 30 October recorded Lime’s offer as withdrawn and re-awarded it to Whoosh. Whoosh pulled out too, so the concession never started. Las Condes says Lime and Whoosh stopped operating there from 1 December, JET stays on as a transitional operator, and a new tender will follow.',
        'In Vitacura, the map on 5 December 2026 shows Whoosh and Lime, with a few JET. Lo Barnechea ended its previous scooter and bike contract on 15 October 2026 and says it will announce when the service returns.',
        {
          table: {
            caption: 'Where each operator runs in Greater Santiago, by date',
            head: ['Operator', 'Communes'],
            rows: [
              ['**JET** (GO JET app)', 'Las Condes (alone since 1 December 2026), La Florida, Huechuraba, San Miguel, Buin and Paine (September 2026); Cerrillos and Colina since October 2026; e-bikes only in Peñalolén'],
              ['**Whoosh**', '12 communes in June 2026, the newest Renca, Quinta Normal and Cerro Navia; out of Las Condes since 1 December 2026'],
              ['**Lime**', 'Las Condes, Vitacura, San Miguel, La Florida and La Cisterna in June 2026; out of Las Condes since 1 December 2026'],
            ],
          },
        },
        'Check the operating area in the app before a ride into or out of Las Condes. New to shared scooters? Read [how to rent an e-scooter](guide:how-to-rent).',
      ],
    },
    {
      heading: 'What a ride costs, and Whoosh’s penalty fees',
      blocks: [
        'The app shows the price before you unlock. In June 2026, a 10-minute ride cost CLP 1,500 to 2,300 depending on the company, T13 reported. Whoosh sells subscriptions; JET’s monthly plan, JET PLUS, carried four in ten of its Santiago trips in October 2026.',
        'Whoosh can also charge your card for breaking its Chilean terms:',
        {
          table: {
            caption: 'Whoosh penalty fees in Chile, from its terms amended 29 December 2025',
            head: ['What you did', 'Fee (CLP)'],
            rows: [
              ['Ended the trip outside a “P” parking zone', '5,000'],
              ['Rode outside the permitted zone, left it standing outside a “P” zone over 30 minutes mid-rental, left a cable lock open, or let the battery run flat', '10,000'],
              ['Took it on the Metro, a bus, a car or a taxi, or into a building', '10,000'],
              ['Broke the traffic rules', '20,000'],
              ['Two people on one scooter, a child included, or a rider under 18', '40,000'],
              ['Rode under the influence of alcohol or drugs', '50,000'],
              ['Lost the scooter through a breach', '1,340,000'],
            ],
          },
        },
      ],
    },
    {
      heading: 'Chilean e-scooter rules, helmets and fines in December 2026',
      blocks: [
        'Chile’s Traffic Law (Ley 18.290), amended in 2018 by the Road Coexistence Law (Ley 21.088), counts a vehicle whose electric motor is rated at up to 0.25 kW and stops helping at 25 km/h as a cycle (ciclo). Rental scooters follow cycle rules:',
        {
          table: {
            caption: 'E-scooter rules in Santiago, as of 5 December 2026',
            head: ['Rule', 'What applies'],
            rows: [
              ['Speed', 'Assistance must stop at 25 km/h. JET caps its scooters at 20 km/h; Whoosh scooters slow down by themselves in zones marked orange in the app'],
              ['Age', '18 to rent a Whoosh or JET scooter'],
              ['Helmet, lights and reflective gear', 'A helmet always, as Las Condes reminds riders. From half an hour after sunset to half an hour before sunrise, and in poor visibility, a white or yellow front light, a red rear light and something reflective on you (Decree 102, articles 19 to 21)'],
              ['Where to ride', 'In the cycle lane; without one, in the right-hand lane of the road. On one-way streets with a bus-only lane on the right, keep to the left side of the left lane'],
              ['Pavements', 'Only where there is no cycle lane and you are under 14, an older adult, disabled or riding with a child under 7; or when the cycle lane, the road or the weather make it dangerous to go on. Always at walking pace, giving way to pedestrians'],
              ['Pedestrian crossings', 'Stop first, then cross at walking pace; get off if there are many people'],
              ['Passengers', 'None: Whoosh and JET allow one rider per scooter'],
            ],
          },
        },
        'Fines are set in monthly tax units (UTM): 1 UTM is **CLP 72,802 in December 2026**, says the tax office (SII). In November 2025, the Ministry of Transport said that from 1 January 2026 its inspectors would fine scooter riders **0.5 to 1 UTM** (CLP 36,401 to 72,802 this month) and remove scooters faster than 25 km/h. Las Condes set fines of **1 to 3 UTM** (CLP 72,802 to 218,406) from 1 June 2024 for riding without a helmet, on the pavement or ignoring traffic signs, among other breaches.',
        {
          note: 'Every Whoosh ride includes personal accident cover for your own medical costs, but it does not pay out if you rode without a helmet or outside the communes Whoosh covers.',
        },
      ],
    },
    {
      heading: 'Where to ride and park in Santiago',
      blocks: [
        {
          list: [
            '**Whoosh: end in a “P” zone.** The app marks its parking zones with a P on the map.',
            '**JET: end at a point GO JET shows, and take the photo.** Never leave it on a pavement, crossing, driveway or ramp, and photograph it parked in the app.',
            '**Mind the Las Condes border.** Lime and Whoosh no longer operate in Las Condes, so finish those rides before you cross into it, or switch to JET.',
            '**If the road feels unsafe, walk.** Las Condes tells riders to get off and go on foot.',
          ],
        },
      ],
    },
    {
      heading: 'Metro, buses and Bike Itaú',
      blocks: [
        'End your ride before the station: Whoosh’s terms ban its scooters from the Metro, buses, taxis and cars, with a CLP 10,000 fee.',
        '**Bike Itaú**, the docked bike-share run by Tembici, has 199 stations and 2,400 bikes in Santiago. As of December 2026, its Santiago page lists a single ride of up to 15 minutes at **CLP 1,390** (CLP 80 for each extra minute), a day pass at **CLP 2,990** with unlimited rides of up to an hour each, and a monthly plan at **CLP 7,990** with up to four two-hour rides a day.',
        'Heading to the coast? The [Viña del Mar map](map:cl:Viña del Mar) shows Whoosh and Lime there.',
      ],
    },
    {
      heading: 'Did you know?',
      blocks: [
        {
          list: [
            '**JET has passed 1.5 million rides in Santiago since it started there.** By October 2026, 124,000 people had ridden almost two million kilometres with it, the company told El Diario Santiago.',
            '**Many scooters checked were far over the limit.** When Ministry of Transport checks began in November 2025, about 35% of scooters tested with INACAP’s SC-25 device went well over 25 km/h; inspectors had seen some on cycle lanes at 90 km/h.',
            '**Most of Santiago’s communes have no shared scooters.** Fewer than 40% have the service, Whoosh told Forbes Chile in June 2026, though it counts Santiago as the Latin American capital with the most scooter trips.',
            '**Lime has been here longest of the three.** It arrived in Santiago in November 2018 and passed 7 million trips in the city in June 2025.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Which e-scooter apps work in Santiago?',
      answer: 'Whoosh, JET (with the GO JET app) and Lime, each in the communes that allow it. Since 1 December 2026, JET is the only one in Las Condes. In June 2026, Lime ran in five Santiago communes and Whoosh in 12. The [Santiago map](map:cl:Santiago) shows where the scooters are.',
    },
    {
      question: 'Why did Lime and Whoosh stop working in Las Condes?',
      answer: 'A joint concession for Las Condes, Vitacura and Lo Barnechea went to Lime on 10 September 2026 and, after Lime withdrew, to Whoosh on 30 October; Whoosh then withdrew too. Both stopped operating in Las Condes from 1 December 2026. JET stays as a transitional operator while Las Condes prepares a new tender.',
    },
    {
      question: 'How much does an e-scooter ride cost in Santiago?',
      answer: 'In June 2026, a 10-minute ride cost CLP 1,500 to 2,300 depending on the company. Whoosh’s penalty fees for breaking its terms run from CLP 5,000 to 50,000.',
    },
    {
      question: 'Is a helmet compulsory on e-scooters in Santiago?',
      answer: 'Yes. Rental scooters count as cycles, and cycle riders must wear a helmet. Las Condes fines 1 to 3 UTM for riding without one (CLP 72,802 to 218,406 in December 2026), and Whoosh’s accident cover excludes riding without one.',
    },
    {
      question: 'Can I ride an e-scooter on the pavement in Santiago?',
      answer: 'Only where there is no cycle lane and you are under 14, an older adult, disabled or riding with a child under 7, or when the cycle lane, road or weather make it dangerous to go on. Even then, go at walking pace and give way to pedestrians.',
    },
    {
      question: 'Can I take a rental e-scooter on the Santiago Metro?',
      answer: 'No. End the trip before you go into the station. Whoosh charges CLP 10,000 for taking its scooter on the Metro, a bus, a car or a taxi.',
    },
  ],
  sources: [
    { title: 'Chócale: Las Condes keeps JET after Lime and Whoosh leave (2 December 2026)', url: 'https://chocale.cl/2026/12/las-condes-mantendra-scooters-de-jet-tras-salida-de-lime-y-whoosh/' },
    { title: 'Mercado Público: tender 2735-73-R126 award act (30 October 2026)', url: 'https://www.mercadopublico.cl/Procurement/Modules/RFB/StepsProcessAward/PreviewAwardAct.aspx?qs=GjQxvdLOEJGJF4APfoki7Q==' },
    { title: 'Lo Barnechea: end of the scooter and bike contract (15 October 2026)', url: 'https://lobarnechea.cl/Noticias/termino-de-contrato-servicio-de-scooters-y-bicicletas/' },
    { title: 'Forbes Chile: the scooter boom in Chile (June 2026)', url: 'https://forbes.cl/negocios/2026-06-01/el-boom-de-los-scooters-en-chile-es-el-pais-con-mayor-frecuencia-de-uso-en-america-latina/' },
    { title: 'Araucanía Noticias: JET in Chile (September 2026)', url: 'https://araucanianoticias.cl/2026/en-la-semana-mundial-sin-auto-jet-reafirma-su-compromiso-con-la-movilidad-electrica-en-chile/0925316083' },
    { title: 'El Diario Santiago: JET in Cerrillos, Colina and Peñalolén (October 2026)', url: 'https://eldiariosantiago.cl/2026/10/17/jet-900-vehiculos-electricos-cerrillos-colina-penalolen/' },
    { title: 'T13 / Ex-Ante: the scooter market and its figures (June 2026)', url: 'https://www.t13.cl/noticia/ex-ante/scooters-electricos-nuevo-mercado-domina-movilidad-urbana-chile-las-cifras-5-6-2026' },
    { title: 'Whoosh: terms and conditions for Chile', url: 'https://whoosh.bike/terms_cl/es' },
    { title: 'Whoosh: frequently asked questions', url: 'https://whoosh.bike/faq/es_la' },
    { title: 'BCN: Ley 21.088, road coexistence law', url: 'https://www.bcn.cl/leychile/navegar?idNorma=1118358' },
    { title: 'BCN: Decree 102 of 2019, cycle safety equipment (consolidated text, as amended in January 2024)', url: 'https://www.bcn.cl/leychile/navegar?idNorma=1162453' },
    { title: 'Las Condes: scooter enforcement campaign (May 2024)', url: 'https://www.lascondes.cl/campana-de-fiscalizacion-de-scooters-electricos-en-las-condes/' },
    { title: 'SII: UTM values for 2026', url: 'https://www.sii.cl/valores_y_fechas/utm/utm2026.htm' },
    { title: 'T13: scooter checks and fines (November 2025)', url: 'https://www.t13.cl/noticia/nacional/parte-fiscalizacion-scooters-cuales-son-las-sanciones-desde-cuando-se-aplicaran-20-11-2025' },
    { title: 'Bike Itaú: Santiago plans', url: 'https://bikeitau.com.br/santiago/' },
  ],
};

export default guide;
