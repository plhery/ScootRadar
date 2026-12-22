import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'en',
  slug: 'e-scooters-lisbon',
  topic: 'lisbon',
  name: 'Renting an e-scooter in Lisbon',
  title: 'Lisbon e-scooters 2026: Lime, Bolt, rules and the ban',
  description: 'Lisbon voted on 21 October 2026 to ban shared e-scooters, likely gone by the end of January 2027. Until then: Lime or Bolt, no-go zones, hotspot parking.',
  headline: 'E-scooters in Lisbon: Lime and Bolt, the no-go zones, and why your ride ends only at a hotspot',
  lede: 'You can rent an e-scooter in Lisbon from Lime or Bolt in their apps, which show the price before you unlock. Shared scooters are capped at 20 km/h, banned from pavements, bus lanes, parks and big squares such as Praça do Comércio and Rossio, and a ride can only end at a designated parking spot, a “hotspot”. Free minutes with the Navegante pass are for Lisbon residents only; visitors pay the app price, or ride Gira bikes for €2 a day. On 21 October 2026 the city council voted to end shared e-scooters, which it expects gone by the end of January 2027.',
  published: '2026-10-13',
  updated: '2026-12-22',
  city: 'pt:Lisboa',
  sections: [
    {
      heading: 'Which e-scooters can you rent in Lisbon?',
      blocks: [
        'As of December 2026, two operators run shared e-scooters in Lisbon: **Lime** and **Bolt**. Lime also rents e-bikes. **Bird** no longer lists any Portuguese city on its website, and its open data has shown no scooters in Lisbon since 8 December. LINK, still listed in older guides, has left Portugal.',
        'Lisbon has no bylaw for them. Since 9 January 2023 the rules have come from a collaboration agreement between the city council and the operators, amended in June 2025, which the council voted on 21 October 2026 to end. The agreement also caps each operator’s fleet by season: up to 1,750 vehicles from 1 April to 31 October and 1,500 from 1 November to 31 March.',
        'The [map of Lisbon](map:pt:Lisboa) shows the scooters free to rent now, from every operator, with each one’s battery or range.',
      ],
    },
    {
      heading: 'How much does an e-scooter cost in Lisbon?',
      blocks: [
        'Each app shows the price before you unlock.',
        {
          table: {
            caption: 'E-scooter prices in Lisbon, as the operators publish them (30 October 2026)',
            head: ['Operator', 'Unlock', 'Per minute', 'Passes'],
            rows: [
              ['Bolt', 'A small fee', 'From €0.15 (Bolt’s rate for Portugal)', 'Unlimited unlocks from €0.99 a month; weekly and monthly passes'],
              ['Lime', 'In the app', 'In the app', '–'],
            ],
          },
        },
        'At certain hours Bolt may ask you to pass a reaction test before you unlock. New to shared scooters? See [how to rent an e-scooter](guide:how-to-rent).',
        '**Free minutes for residents.** If you live in Lisbon and hold a monthly Navegante transport pass, the scooters are free for up to 66 minutes a month with each operator, and only the first 10 minutes of a ride are free. Lime gives 66 minutes a month: you sign up at [navegante.li.me](https://navegante.li.me/) with your pass and Portuguese tax number. Visitors can’t use it.',
      ],
    },
    {
      heading: 'Where you can’t ride an e-scooter in Lisbon',
      blocks: [
        'Shared scooters here are limited to **20 km/h**, below the 25 km/h the law allows for an e-scooter. Ride in the cycle lane where there is one, otherwise on the road, keeping right and never against the traffic. The agreement and the “critical zones” its 2025 addendum added keep shared scooters out of:',
        {
          list: [
            'pavements, pedestrian streets, squares, gardens and parks, unless a sign allows it;',
            'bus lanes;',
            'the central carriageways of the main avenues, such as Avenida da Liberdade and Avenida D. João II;',
            'the areas around the big interchange stations, such as Cais do Sodré, Entrecampos, Sete Rios and Oriente;',
            'the areas around busy landmarks such as Praça do Comércio, Rossio, the Castelo de São Jorge, Parque Eduardo VII, Jardim da Estrela and Campo Pequeno;',
            'tunnels, viaducts and road bridges.',
          ],
        },
        'Geofencing enforces this: in these zones the app stops you riding or ending your ride. Each app shows the zones on its map.',
      ],
    },
    {
      heading: 'E-scooter parking in Lisbon: rides end only at hotspots',
      blocks: [
        'A ride can only end at a hotspot, a designated parking spot marked in the app. Parking is banned at Metro entrances, bus and tram stops, crossings, taxi ranks and monument entrances.',
        { note: 'If the app won’t let you end your ride, you are outside a hotspot or in a no-parking zone. Move to the nearest spot the app shows: since the ride can only end there, you keep paying by the minute until you get there.' },
        'The municipal police and EMEL, the city’s parking company, can remove badly parked scooters: in 2025 the police removed 5,505 scooters and bicycles, about 15 a day. The operator pays, but the agreement requires operators to set penalties for bad parking and riding in their terms, and Bolt passes fines and impound fees on to the rider.',
        'At the big stations, end the ride at a hotspot outside the station area and walk in.',
      ],
    },
    {
      heading: 'Portugal’s e-scooter rules in one table',
      blocks: [
        'Portuguese law treats an e-scooter of up to 0.25 kW and 25 km/h as a bicycle. You need no licence, the law sets no minimum age (the operators require 18), and insurance isn’t compulsory. The traffic code, the Código da Estrada, applies as for cyclists:',
        {
          table: {
            caption: 'E-scooter rules and fines in Portugal (Código da Estrada, October 2026)',
            head: ['Rule', 'What to do', 'Fine'],
            rows: [
              ['Pavement', 'Never ride on it (only children up to 10 may); push the scooter', '€30–150'],
              ['Direction', 'Ride with the traffic, keeping right', '€125–625 for riding against it'],
              ['Phone, earphones', 'Don’t use your phone; one earbud at most', '€125–625'],
              ['Alcohol', 'Limit 0.5 g/l, as for drivers; 1.2 g/l or more is a crime', '€125–625 (0.5–0.8 g/l); €250–1,250 (0.8–1.2 g/l)'],
              ['Passenger', 'One rider only', '€60–300'],
              ['Lights', 'On from dusk to dawn and in poor visibility', '€30–150'],
              ['Helmet', 'Not compulsory, but strongly advised', 'None today; €60–300 in the PSD bill'],
            ],
          },
        },
        'A helmet was compulsory from 2014 until January 2021. Two bills that would bring it back passed a first vote in Parliament on 30 September 2026, but they are not law yet.',
      ],
    },
    {
      heading: 'Hills, tram rails, the airport and crossing the Tagus',
      blocks: [
        {
          list: [
            '**Hills and calçada.** Lisbon is steep and climbs are slow at 20 km/h. The black-and-white stone paving of the old town, the calçada portuguesa, is slippery when wet: slow down in the rain.',
            '**Tram rails.** Cross the rails of the 28 and the other tram lines as close to a right angle as you can: small wheels catch in the groove.',
            '**Airport.** Before you ride there, check in Lime’s or Bolt’s app that there is a hotspot by your terminal: without one, you can’t end the ride.',
            '**Ferries to Cacilhas.** The TTSL ferries take scooters only as hand luggage, so a shared one can’t board. End your ride near Cais do Sodré, cross to Cacilhas and look for Lime on the [map of Almada](map:pt:Almada). The 25 de Abril and Vasco da Gama bridges carry motorways and are off limits.',
            '**Metro and trains.** The Metro and CP’s urban trains take scooters on board, but a shared one’s ride can only end at a hotspot: end it near the station and walk in.',
            '**Beyond the city.** Bolt and Lime (since 2024) also run in neighbouring [Oeiras](map:pt:Oeiras), where Lisbon’s agreement and its free minutes don’t apply. Cascais has had no shared scooters since Bird’s service there was suspended on 1 December 2026. Heading north? See [e-scooters in Porto](guide:porto).',
          ],
        },
      ],
    },
    {
      heading: 'Gira: Lisbon’s bike share, from €2 a day',
      blocks: [
        'Gira, run by EMEL, has more than 200 stations and more than 2,000 bikes, most of them electric, which helps on the hills. It runs daily from 06:00 to 02:00, and bikes are picked up and returned at stations.',
        {
          table: {
            caption: 'Gira passes and prices (13 October 2026)',
            head: ['Pass', 'Price', 'Rides up to 45 min', '45 to 90 min', 'Each extra 45 min'],
            rows: [
              ['Day pass', '€2 (MB Way or credit card only)', 'Free', '+€2', '+€2'],
              ['Monthly pass', '€15', 'Free', '+€1', '+€2'],
              ['Annual pass', '€25', 'Free', '+€1', '+€2'],
              ['Gira Navegante (Lisbon residents aged 16+ with a monthly Navegante)', 'Free', 'Free', '+€1', '+€2'],
            ],
          },
        },
      ],
    },
    {
      heading: 'Will Lisbon ban shared e-scooters?',
      blocks: [
        'Yes: the council expects them gone by the end of January 2027. On 21 October 2026 the city council approved ending its 2023 agreement with the operators unilaterally, “for reasons of public interest”, and banning shared e-scooters from riding and parking anywhere in the municipality. Once the council gives the operators final notice, they have 60 days to take every scooter off the streets; after that the council may remove them at their cost.',
        'The operators had 10 days to respond in writing before the decision becomes final. The council cites rising complaints and incidents, such as riding against the traffic and on pavements, even with fewer scooters. On 23 October Bolt offered to discuss a model that keeps them.',
        'The council also promises more Gira bikes and a draft soft-mobility regulation within a year. Until the scooters go, the apps and the [map of Lisbon](map:pt:Lisboa) work as before.',
        'On 19 October 2026 the Automóvel Club de Portugal (ACP) handed the Municipal Assembly about 20,000 signatures for a local referendum on shared e-scooters. After the council’s vote it withdrew the request, on 9 November.',
      ],
    },
    {
      heading: 'Did you know?',
      blocks: [
        {
          list: [
            '**Lisbon has cut its shared scooters by two-thirds.** “We went from 15,000 to about 5,000,” deputy mayor Gonçalo Reis said in April 2026.',
            '**Black, red and blue.** The 2023 agreement colour-codes the city: black zones ban riding and parking, red zones ban parking, and in blue zones you must park in an authorised spot.',
            '**The bridge you can’t ride shares the Golden Gate’s colour.** The 25 de Abril bridge opened on 6 August 1966, turned 60 this year and is painted the same International Orange.',
            '**Gira bikes have ridden about 70 million km**, more than 1,700 times round the Earth, according to EMEL.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Until when can you rent an e-scooter in Lisbon?',
      answer: 'Probably until the end of January 2027, when the council expects them gone: once it gives final notice of its 21 October 2026 vote, the operators have 60 days to remove them.',
    },
    {
      question: 'How much does a Lime scooter cost in Lisbon?',
      answer: 'Lime’s app shows the unlock fee and price per minute before you unlock. Bolt advertises minutes from €0.15 across Portugal, plus a small unlock fee.',
    },
    {
      question: 'Can I ride an e-scooter from Lisbon airport?',
      answer: 'Only if Lime’s or Bolt’s app shows a scooter near your terminal; Bird, which had hotspots by Terminal 1, no longer has scooters in Lisbon. With a suitcase the Metro red line is easier.',
    },
    {
      question: 'Why won’t the app let me end my ride?',
      answer: 'You are probably not at a hotspot, or you are in a zone where parking is banned, such as a park, a big square or a station forecourt. Open the app’s map, go to the nearest hotspot and try again.',
    },
    {
      question: 'Do I need a helmet on an e-scooter in Lisbon?',
      answer: 'Not by law (31 October 2026), though strongly advised. Two bills to make helmets compulsory passed a first vote in Parliament on 30 September 2026 but still await their final vote; the PSD’s would fine a scooter rider without one €60–300.',
    },
    {
      question: 'Can I ride a scooter across the 25 de Abril bridge to Almada?',
      answer: 'No: Lisbon’s rules ban shared scooters on road bridges, and the bridge carries a motorway. End your ride and take the ferry from Cais do Sodré to Cacilhas.',
    },
    {
      question: 'Can tourists get free minutes on Lisbon’s scooters?',
      answer: 'No. They are for Lisbon residents with a monthly Navegante pass, who register with their pass and Portuguese tax number. Visitors pay the app price, or ride Gira bikes with a €2 day pass.',
    },
  ],
  sources: [
    { title: 'Lisbon City Council: collaboration agreement with the e-scooter operators, 9 January 2023 (PDF, Portuguese)', url: 'https://www.lisboa.pt/fileadmin/atualidade/noticias/user_upload/Acordo_de_Colaborac__a__o_OperdoresTrot_09_01_23.pdf' },
    { title: 'Lime: free minutes for monthly Navegante pass holders (Portuguese)', url: 'https://navegante.li.me/' },
    { title: 'ECO/Lusa: Lisbon adds no-go zones for e-scooters and makes them free for residents with a Navegante pass, 26 June 2025 (Portuguese)', url: 'https://eco.sapo.pt/2025/06/26/lisboa-cria-novas-zonas-proibidas-a-trotinetas-e-torna-utilizacao-gratuita-para-alfacinhas-com-passe-navegante/' },
    { title: 'Lisboa para Pessoas: free e-scooter rides with the Navegante pass and the 2025 no-go zones, 26 November 2025 (Portuguese)', url: 'https://lisboaparapessoas.pt/2025/11/26/lisboa-trotinetas-navegante-viagens-gratuitas/' },
    { title: 'Correio da Manhã: Lisbon council clears “obsolete bicycles” from public space, 2 February 2026 (Portuguese)', url: 'https://www.cmjornal.pt/sociedade/detalhe/camara-de-lisboa-promove-retirada-de-bicicletas-obsoletas-do-espaco-publico' },
    { title: 'Echo Boomer: the Navegante pass gives 200 minutes of e-scooter riding a month, 26 June 2025 (Portuguese)', url: 'https://echoboomer.pt/passe-navegante-200-minutos-trotinete-mes-lisboa/' },
    { title: 'Bird: city list on its website, with none in Portugal (22 December 2026)', url: 'https://bird.co/' },
    { title: 'Bird: Lisbon open data, with no scooters (GBFS, 22 December 2026)', url: 'https://mds.bird.co/gbfs/v2/public/lisbon/free_bike_status.json' },
    { title: 'Bolt: terms for e-vehicles in Portugal (15 September 2024, Portuguese)', url: 'https://bolt.eu/pt-pt/legal/micromobility/new-terms-for-e-vehicles/' },
    { title: 'Bolt: scooter rentals in Portugal (Portuguese)', url: 'https://bolt.eu/pt-pt/scooters/' },
    { title: 'Gira: passes and prices (Portuguese)', url: 'https://www.gira-bicicletasdelisboa.pt/passes-e-tarifarios/' },
    { title: 'TTSL: bikes and scooters on the Lisbon ferries (Portuguese)', url: 'https://ttsl.pt/passageiros/utilizacao-do-transporte-fluvial/' },
    { title: 'CP: bikes and scooters on trains', url: 'https://www.cp.pt/info/w/bikes-and-scooters' },
    { title: 'Metropolitano de Lisboa: using the Metro (Portuguese)', url: 'https://www.metrolisboa.pt/viajar/como-utilizar-o-metro/' },
    { title: 'Diário de Aveiro/Lusa: helmets for e-scooter and e-bike riders approved at first reading, 2 October 2026 (Portuguese)', url: 'https://www.diarioaveiro.pt/2026/10/02/uso-de-capacete-para-quem-utiliza-trotinete-e-bicicleta-eletrica-aprovado-na-generalidade/' },
    { title: 'Código da Estrada, consolidated text (PGDL, Portuguese)', url: 'https://www.pgdlisboa.pt/leis/lei_mostra_articulado.php?nid=349&tabela=leis' },
    { title: 'ACP: the referendum petition on shared e-scooters in Lisbon (Portuguese)', url: 'https://trotinetessimounao.acp.pt' },
    { title: 'Renascença: Lisbon has fewer scooters, now about five thousand, 16 April 2026 (Portuguese)', url: 'https://rr.pt/noticia/pais/2026/04/16/lisboa-com-menos-trotinetes-sao-agora-cerca-de-cinco-mil-na-cidade/467147/' },
    { title: 'Jornal Económico: “We want the scooters removed by the end of January”, says Gonçalo Reis, 16 October 2026 (Portuguese)', url: 'https://jornaleconomico.sapo.pt/noticias/queremos-as-trotinetes-removidas-ate-ao-final-de-janeiro-afirma-goncalo-reis-que-garante-que-nao-havera-indemnizacoes/' },
    { title: 'Jornal Económico: Bolt open to discussing a model to keep scooters in Lisbon, 23 October 2026 (Portuguese)', url: 'https://jornaleconomico.sapo.pt/noticias/bolt-diz-estar-disponivel-para-discutir-com-a-autarquia-modelo-para-manter-as-trotinetes-em-lisboa' },
    { title: 'DN/Lusa: the ACP on the suspension of shared e-scooters in Lisbon, 19 October 2026 (Portuguese)', url: 'https://www.dn.pt/local-geral/acp-satisfeito-com-suspenso-de-trotinetes-partilhadas-em-lisboa' },
    { title: 'Observador: Lisbon council approves suspending shared e-scooters, 21 October 2026 (Portuguese)', url: 'https://observador.pt/2026/10/21/camara-de-lisboa-aprova-suspensao-das-trotinetes-partilhadas-livre-e-il-votaram-contra/' },
    { title: 'Observador: the ACP withdraws its referendum initiative on shared e-scooters in Lisbon, 10 November 2026 (Portuguese)', url: 'https://observador.pt/2026/11/10/acp-retira-iniciativa-de-referendo-sobre-trotinetes-partilhadas-em-lisboa/' },
    { title: 'MobiCascais: shared micromobility service suspended, 30 November 2026 (Portuguese)', url: 'https://mobi.cascais.pt/aviso/suspensao-do-servico-de-micromobilidade-partilhada' },
  ],
};

export default guide;
