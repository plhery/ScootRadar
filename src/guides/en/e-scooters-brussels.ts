import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'en',
  slug: 'e-scooters-brussels',
  topic: 'brussels',
  name: 'E-scooters in Brussels',
  title: 'E-scooter Brussels 2027: the ban and what to ride instead',
  description: 'Can you rent an e-scooter in Brussels? No: shared ones are banned from 1 January 2027. What Bolt, Voi and Dott e-bikes cost, and the rules for your own.',
  headline: 'E-scooters in Brussels: shared ones are banned from 1 January 2027, and what to ride instead',
  lede: 'You can no longer rent an e-scooter in Brussels: the region bans shared e-scooters from 1 January 2027, and Bolt and Dott, the last two operators, have taken theirs away. Ride a shared e-bike instead: Bolt charges €0.25 a minute and Voi €0.32, both without an unlock fee, and Dott €1 to unlock plus €0.32 a minute (published rates, 31 December 2026). You end the ride in a drop zone. Your own e-scooter stays legal, but from 1 June 2027 it may not go faster than 20 km/h anywhere in the region.',
  published: '2026-10-13',
  updated: '2026-12-31',
  city: 'be:Bruxelles',
  sections: [
    {
      heading: 'Can you rent an e-scooter in Brussels?',
      blocks: [
        'No. From **1 January 2027** no shared e-scooter can be rented anywhere in the Brussels-Capital Region. **Dott** has listed none since 18 December 2026, and **Bolt**, the last to rent them, cleared its own by the end of the month: its open data showed 3 on the morning of 31 December, against about 2,400 ten days earlier.',
        { note: 'Only shared e-scooters are banned. Shared bikes stay, and so does your own e-scooter.' },
        'The Bolt and Dott apps still rent e-bikes in Brussels, and e-scooters in other Belgian towns: Bolt in [Antwerp](guide:antwerp) and Dott in [Charleroi](map:be:Charleroi) and [Liège](map:be:Liège), for example.',
      ],
    },
    {
      heading: 'What to ride instead: Bolt, Voi and Dott e-bikes, and Villo!',
      blocks: [
        '**Bolt**, **Voi** and **Dott** rent e-bikes without stations across the region. On the morning of 31 December 2026 about 2,100 Voi, 1,900 Dott and 1,550 Bolt e-bikes were free to rent. To see them on the [map of Brussels](map:be:Bruxelles), choose Bikes.',
        {
          table: {
            caption: 'Shared e-bikes in Brussels: published rates on 31 December 2026',
            head: ['Operator', 'Unlock', 'Per minute', '10 minutes', '20 minutes'],
            rows: [
              ['Bolt', 'Free', '€0.25', '€2.50', '€5.00'],
              ['Voi', 'Free', '€0.32', '€3.20', '€6.40'],
              ['Dott', '€1.00', '€0.32', '€4.20', '€7.40'],
            ],
          },
        },
        'Ride passes and subscriptions are priced only in the apps, which show the final price. Bolt and Dott rent only to over-18s in Belgium.',
        '**Villo!**, JCDecaux’s docked bike network, has 360 stations and runs until September 2028, before a new station-based network with more e-bikes. It works by subscription; prices are on [villo.be](https://www.villo.be).',
        '**More shared bikes are coming.** Until spring 2028 any operator that meets the conditions may put out up to 2,500. Lime told BRUZZ in December 2026 that it wants to return with bikes by January, once the region agrees. From 2 May 2028, Brussels is to award licences by tender to two or three operators, for 4,000 to 8,000 bikes each.',
      ],
    },
    {
      heading: 'Drop zones: where to park a shared bike in Brussels',
      blocks: [
        'Since **1 February 2024** you can end a ride on a shared vehicle, bikes included, only in a **drop zone**. The app won’t let you lock it elsewhere, and until the ride ends you pay.',
        'A drop zone is either a box painted on the ground or an area that exists only in the app. The City of Brussels alone lists **400**, 226 of them in the Pentagon, the old centre inside the inner ring. **Uccle** has none on its own municipal streets, only on regional roads. Find the nearest in the app before you arrive, and leave the bike upright.',
        'In pedestrian zones, and in parks where cycling is allowed, a shared e-bike’s motor may help you only up to 8 km/h. On protest days the region can have shared bikes cleared from the centre: from 22 to 24 October 2026 you couldn’t end a ride in the Pentagon.',
        'Bad parking costs money, on top of any police fine:',
        {
          table: {
            caption: 'What Bolt and Dott charge for bad parking in Belgium, bikes and scooters alike',
            head: ['Operator', 'What you may pay'],
            rows: [
              ['Bolt (terms in force from 1 December 2026)', '€20 automatic fee if you leave it outside an authorised area; up to €100 to collect it, up to €120 to search for it, up to €500 if it isn’t back within 48 hours; fines passed on, plus up to €30 in fees'],
              ['Dott (terms of 23 September 2025)', 'Up to €300 to recover a badly parked vehicle; €50 per breach of the terms; fines passed on, plus €50 in fees'],
            ],
          },
        },
      ],
    },
    {
      heading: 'Why Brussels banned shared e-scooters',
      blocks: [
        'On 11 June 2026 the Brussels government decided to grant no more licences for shared e-scooters after 2026. It pointed to 666 people injured in e-scooter accidents in the region in 2025 (all e-scooters, not only shared ones; 26% more than in 2024), to blocked pavements and to crime: the Brussels prosecutor said shared scooters had been used in 25 shootings over the previous year.',
        'On 29 July 2026, ruling on appeals by Lime, the Council of State annulled every Brussels licence for shared scooters and free-floating bikes, Bolt’s and Dott’s included. The region first told the operators to clear the streets by 1 September; then, on 21 August, it announced a transitional arrangement that let the scooters stay until 31 December. On 20 November the Brussels Parliament confirmed the ban in an ordinance.',
        'Dott fought the ban to the end, with a petition that gathered 1,786 signatures online. In December it said accidents may not fall: in Antwerp, it argued, the police count five with private scooters for every one with a shared scooter. On 29 December mobility minister Elke Van den Brandt put the risk of a serious accident at up to ten times higher on an e-scooter than on a bike.',
      ],
    },
    {
      heading: 'Your own e-scooter in Brussels: the rules',
      blocks: [
        'Private e-scooters are a federal matter, so the region’s ban doesn’t touch them. Under Belgian law you count as a cyclist. The essentials:',
        {
          table: {
            caption: 'Belgian rules for your own e-scooter in December 2026 (on-the-spot fines, plus a €10.67 administrative fee)',
            head: ['Rule', 'What applies'],
            rows: [
              ['Age', '16'],
              ['Where to ride', 'The cycle lane or path if there is one, otherwise the road; never the pavement in built-up areas'],
              ['Speed', 'Built for 25 km/h at most; 20 km/h anywhere in the Brussels Region from 1 June 2027'],
              ['Passengers', 'Banned: one person per scooter'],
              ['Helmet', 'Required since 1 September 2026 if your scooter can go faster than 20 km/h; €64 if you ride without'],
              ['Phone in your hand', '€191'],
              ['Pedestrian zone', 'Only where a sign allows it, and at walking pace: €191 if you go faster'],
              ['Alcohol', 'Under 0.5 g/l, as for drivers; above that, from €197 and a 12-hour riding ban'],
            ],
          },
        },
        '**The city centre.** The pedestrian zone, the piétonnier, covers Boulevard Anspach, the Bourse, the Grand-Place and the streets around them. The City of Brussels plans to close its north–south axis to bikes and e-scooters outside 4:00–11:00; on 16 October 2026 that still had no date, La DH reported: follow the signs.',
        '**Drug-dealing hotspots.** A police order signed in October 2026 by Minister-President Boris Dilliès bans e-scooters, private ones too, in 19 drug-dealing hotspots, among them the areas around Gare du Nord and Gare du Midi, Porte de Hal and Matongé, VRT NWS reported. The mayors review the list every three months.',
        '**New Year’s Eve.** From noon on 31 December 2026 to 9:00 on 1 January 2027 every e-scooter, private ones included, is banned across the region, as a year earlier. The fine runs from €200 to €20,000.',
        'Between the lower town (the Bourse, the Grand-Place) and the upper town (Mont des Arts, the Sablon), the streets climb steeply, often over cobblestones. Cross tram rails as close to a right angle as you can. In the metro, STIB asks you not to ride in corridors or on platforms.',
        'Insurance, parking and every fine: [e-scooter rules in Belgium](guide:belgian-rules).',
      ],
    },
    {
      heading: 'Did you know? Brussels e-scooter facts',
      blocks: [
        {
          list: [
            'Shared e-scooters lasted 3,108 days in Brussels, RTBF counted: Troty put out the first 50 on 29 June 2018. Bird followed in September, at €1 plus €0.15 a minute, half what Bolt charged per minute at the end.',
            'In 2025, their last full year, they made 10 million trips, about 27,500 a day and 1 million more than in 2024, BRUZZ reported.',
            'On 1 February 2024 Brussels went from seven operators to two, and from about 20,000 shared scooters to 8,000. Lime, left out, went to court; its appeal brought down Bolt’s and Dott’s licences in July 2026.',
            'Brussels isn’t the first: [Paris](guide:paris), Madrid and Prague took shared e-scooters off their streets before it.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Are shared e-scooters banned in Brussels?',
      answer: 'Yes, from 1 January 2027: the Brussels government decided it in June 2026 and Parliament confirmed it in November. Bolt and Dott have taken their scooters away. Shared e-bikes and Villo! stay.',
    },
    {
      question: 'Can I still ride my own e-scooter in Brussels?',
      answer: 'Yes: only shared scooters are banned. From 1 June 2027, though, no e-scooter, yours included, may go faster than 20 km/h in the Brussels Region.',
    },
    {
      question: 'What can tourists rent instead of an e-scooter in Brussels?',
      answer: 'A shared e-bike from Bolt, Voi or Dott, in the operator’s app; Bolt and Dott ask for 18. Fifteen minutes cost €3.75 with Bolt, €4.80 with Voi and €5.80 with Dott at the rates published on 31 December 2026. End the ride in a drop zone.',
    },
    {
      question: 'Which shared bike is cheapest in Brussels?',
      answer: 'Of the e-bikes without stations, Bolt, on the rates published on 31 December 2026: €2.50 for 10 minutes, against €3.20 with Voi and €4.20 with Dott. The app shows the final price, and passes can change the order.',
    },
    {
      question: 'Do I need a helmet on an e-scooter in Brussels?',
      answer: 'If your scooter can go faster than 20 km/h, yes: a helmet has been compulsory on those across Belgium since 1 September 2026, and riding without one costs €64.',
    },
  ],
  sources: [
    { title: 'Brussels-Capital Region: no more shared electric scooters in Brussels from 1 January 2027 (22 December 2026)', url: 'https://be.brussels/en/transport-mobility/no-more-shared-electric-scooters-brussels-1-january-2027' },
    { title: 'La Libre: shared scooters in Brussels are over (29 December 2026, French)', url: 'https://www.lalibre.be/regions/bruxelles/2026/12/29/les-trottinettes-partagees-a-bruxelles-cest-fini-le-gouvernement-devait-agir-TPVZAXGGLBFMRDELRJAW5EEWRI/' },
    { title: 'RTBF: eight years of shared scooters in Brussels (30 December 2026, French)', url: 'https://www.rtbf.be/article/les-trottinettes-partagees-disparaissent-des-rues-de-la-region-bruxelloise-le-1er-janvier-retour-sur-une-saga-de-huit-ans-11834989' },
    { title: 'BRUZZ: Dott and Bolt take their shared scooters out of Brussels on 30 December (15 December 2026, Dutch)', url: 'https://www.bruzz.be/actua/mobiliteit/dott-haalt-op-30-december-deelsteps-weg-uit-brussel-2026-12-15' },
    { title: 'L’Avenir: shared scooters banned from Brussels’ streets, more bikes to come (29 December 2026, French)', url: 'https://www.lavenir.net/regions/bruxelles/2026/12/29/les-trottinettes-partagees-bannies-des-rues-de-bruxelles-des-ce-vendredi-1er-janvier-2027-une-mesure-pro-securite-routiere-CYOR7XRE2JEETDWP6SWM6FGRTI/' },
    { title: 'Bruxelles Today: e-scooters banned in Brussels on New Year’s Eve (24 December 2026, French)', url: 'https://www.bruxellestoday.be/actualite/nouvel-an-bruxelles-trottinettes-interdites1.html' },
    { title: 'VRT NWS: Brussels bans shared e-scooters from 2027 (11 June 2026, Dutch)', url: 'https://www.vrt.be/vrtnws/nl/2026/06/11/brussel-verbiedt-deelsteps-vanaf-2027/' },
    { title: 'BRUZZ: Brussels’ transitional arrangement for shared bikes and scooters (21 August 2026, Dutch)', url: 'https://www.bruzz.be/actua/mobiliteit/deelfietsen-blijven-beschikbaar-na-1-september-brussel-heeft-overgangsregeling-klaar-2026-08-21' },
    { title: 'Nieuwsfiets: Brussels sets a new framework for shared bikes (24 November 2026, Dutch)', url: 'https://nieuwsfiets.nu/2026/11/24/brussel-legt-nieuw-kader-voor-deelfietsen-vast/' },
    { title: 'democratie.brussels: petition to keep shared e-scooters in Brussels (French)', url: 'https://democratie.brussels/initiatives/i-271?locale=fr' },
    { title: 'BRUZZ: shared scooters barred from the city centre again ahead of a pupils’ protest (22 October 2026, Dutch)', url: 'https://www.bruzz.be/actua/mobiliteit/opnieuw-stepverbod-stadscentrum-vanwege-aangekondigd-scholierenprotest-2026-10-22' },
    { title: 'La DH: no date yet for the ban on bikes and scooters in the piétonnier (16 October 2026, French)', url: 'https://www.dhnet.be/regions/bruxelles/bruxelles-mobilite/2026/10/16/a-quand-linterdiction-des-velos-sur-le-pietonnier-de-bruxelles-la-mesure-annoncee-pour-janvier-dernier-peine-a-se-concretiser-STP4637UTZH6TOTYP2RYNI7V5Y/' },
    { title: 'Brussels government decree of 13 July 2023 on shared vehicles (wegcode.be, Dutch)', url: 'https://www.wegcode.be/nl/regelgeving/2023043869~u3gajpiwqf' },
    { title: 'City of Brussels open data: drop zones for free-floating shared vehicles (French)', url: 'https://opendata.bruxelles.be/explore/assets/dropzones-vbx/' },
    { title: 'VRT NWS: e-scooter ban in drug-dealing hotspots and a possible curfew in Brussels (21 October 2026, Dutch)', url: 'https://www.vrt.be/vrtnws/nl/2026/10/21/plan-voor-aanpak-drugsgeweld-brussels-gewest/' },
    { title: 'Bolt: terms for e-vehicles in Belgium, in force from 1 December 2026 (French)', url: 'https://bolt.eu/fr-be/legal/micromobility/new-terms-for-e-vehicles/' },
    { title: 'Dott: terms and conditions for Belgium, 23 September 2025 (French)', url: 'https://ridedott.com/fr/conditions-generales/belgique/' },
    { title: 'Bolt: open GBFS data for Brussels (prices, bikes)', url: 'https://mds.bolt.eu/gbfs/3/336/gbfs' },
    { title: 'Voi: open GBFS data for Brussels (prices, bikes)', url: 'https://api.voiapp.io/gbfs/be/7a4cb689-a2ee-409d-a5fe-49d2e8d50717/v2/253/gbfs.json' },
    { title: 'Dott: open GBFS data for Brussels (prices, bikes)', url: 'https://gbfs.api.ridedott.com/public/v2/brussels/gbfs.json' },
    { title: 'The Brussels Times: helmet requirement for e-scooters in Belgium takes effect (1 September 2026)', url: 'https://www.brusselstimes.com/belgium/2296512/helmet-requirement-for-e-scooters-in-belgium-takes-effect' },
    { title: 'wegcode.be: traffic offences by degree, 2026 fines (Dutch)', url: 'https://www.wegcode.be/nl/verkeersovertredingen/overtredingen-per-graad' },
    { title: 'wegcode.be: what the new road code changes for e-scooter riders from 1 June 2027 (Dutch)', url: 'https://www.wegcode.be/nl/code-van-de-openbare-weg/wat-verandert-er-voor-jou/wat-verandert-er-voor-steppers' },
    { title: 'La DH: shared e-scooters arrive in force in Brussels (19 September 2018, French)', url: 'https://www.dhnet.be/regions/bruxelles/2018/09/19/les-trottinettes-electriques-partagees-arrivent-en-force-a-bruxelles-CGZGHXILRFF2LJE3C2HNIUJ5WA/' },
    { title: 'Villo! (JCDecaux): station list, open data', url: 'https://api.cyclocity.fr/contracts/bruxelles/gbfs/v2/station_information.json' },
  ],
};

export default guide;
