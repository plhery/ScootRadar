import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'en',
  slug: 'e-scooters-marseille',
  topic: 'marseille',
  name: 'Renting an e-scooter in Marseille',
  title: 'E-scooters in Marseille 2026: Lime, Voi, prices, zones',
  description: 'E-scooters in Marseille: Lime and Voi until October 2027, Voi at €1 + €0.27 a minute, parking zones, slow and no-ride zones, RTM rules and the 2027 decision.',
  headline: 'E-scooters in Marseille: Lime and Voi, prices, parking, zones and the 2027 decision',
  lede: 'To rent an e-scooter in Marseille, use the Lime or Voi app: since October 2023 they are the only two operators the city allows, with up to 1,500 scooters each. Voi charges €1 to unlock and €0.27 a minute (as of 6 December 2026), so ten minutes cost €3.70; Lime shows its price in the app. You must end every ride in a parking zone the app shows. Voi’s scooters slow down around the MuCEM and the Vieux-Port and won’t run at Notre-Dame de la Garde or in Parc Borély. The operators’ authorisation runs until October 2027, and Mayor Benoît Payan has said it will be their last.',
  published: '2026-12-06',
  updated: '2026-12-06',
  city: 'fr:Marseille',
  sections: [
    {
      heading: 'Which e-scooter apps work in Marseille?',
      blocks: [
        'Only **Lime** and **Voi** may rent out e-scooters in Marseille. After cutting the fleet by a third in 2023, the city chose the two by a call for expressions of interest and dropped Bird: since **23 October 2023** each may put out up to **1,500 scooters**. The two-year authorisation was renewed tacitly in October 2025 and now runs until **October 2027**. The [Marseille map](map:fr:Marseille) shows the scooters of both.',
        'French law lets you ride from 14, but Voi keeps minors out with a double identity check and makes every new rider take a highway-code quiz; Lime shows its own rules in the app. Unlike [Paris](guide:paris), which ended shared e-scooters in September 2023, Marseille still has them. First time? Read [how to rent an e-scooter](guide:how-to-rent).',
      ],
    },
    {
      heading: 'How much does an e-scooter or shared e-bike cost?',
      blocks: [
        {
          table: {
            caption: 'Shared e-scooter and e-bike prices in Marseille (standard rates, as of 6 December 2026)',
            head: ['Service', 'Unlock', 'Per minute', '10 minutes', '20 minutes'],
            rows: [
              ['Voi (e-scooter and e-bike)', '€1.00', '€0.27', '€3.70', '€6.40'],
              ['Lime (e-scooter)', 'In the app', 'In the app', 'In the app', 'In the app'],
              ['Pony (e-bike)', '€1.00', '€0.27', 'In the app', 'In the app'],
              ['levélo (docked e-bike)', '€1.00 for the first 30 minutes', '€0.05 after 30 minutes', '€1.00', '€1.00'],
            ],
          },
        },
        'Voi also sells a **24-hour pass** and subscriptions with unlimited rides of up to 45 minutes. If you hold an RTM solidarity fare, Voi’s **Voi pour Tous** offer takes **80%** off its monthly subscriptions.',
        '**levélo**, the Métropole Aix-Marseille-Provence’s docked e-bikes, costs €1 for 30 minutes and then €0.05 a minute (with a €30 pre-authorisation), €3 for a 24-hour pass with 30 free minutes per ride (€300 deposit), or €6 a month on an annual plan: €3 under 26, and free with eligible RTM or Métropole season tickets, for four 30-minute rides a day. The Métropole withdrew the bikes in October 2026 after vandalism during the school protests; they return from 7 December and should all be back by 11 December, with about twenty stations near schools and in the city centre still closed.',
        'The dockless e-bikes come from **Voi** and **Pony**, 750 each, since **1 July 2026**; the city did not keep Lime’s e-bikes.',
      ],
    },
    {
      heading: 'Where to park, and where you can’t ride',
      blocks: [
        'End every ride in one of the parking zones your app shows; many are marked on the ground. Riders who abandon a scooter in the street face a **€25** penalty. The police can also fine obstructive parking (“stationnement gênant”) **€35**, for example a scooter left in a pedestrian area outside the marked bays, and have it impounded; parking fines get no discount for paying early.',
        'The apps also slow scooters down or stop them in some places. Voi’s zones on 6 December 2026:',
        {
          table: {
            caption: 'Voi’s speed limits and no-ride zones in Marseille (6 December 2026)',
            head: ['Limit', 'Where'],
            rows: [
              ['5 km/h', 'Around the Stade Vélodrome'],
              ['10–12 km/h', 'The MuCEM and the Esplanade de la Major, parts of Le Panier, the Ombrière and parts of the Quai du Port, a stretch of rue de la République, the Quai des Belges, Place Castellane and some streets near La Joliette'],
              ['20 km/h', 'The forecourt of Gare Saint-Charles'],
              ['No riding', 'The summit of Notre-Dame de la Garde, Parc Borély, a patch beside Gare Saint-Charles and the motorways, the A50 included'],
              ['Outside the zone', 'The sand of the Prado beaches and the calanques of Sormiou and Morgiou'],
            ],
          },
        },
        {
          note: 'Until 8 January 2027 Voi also keeps scooters out of the Christmas market on the Quai de la Fraternité, at the end of the Quai des Belges (open until 3 January), and the santons fair on the Quai du Port.',
        },
        'Lime sets its own zones, so check whichever app you use before you set off.',
      ],
    },
    {
      heading: 'French rules, helmets and fines in Marseille',
      blocks: [
        'No helmet is compulsory in Marseille. Some départements require one by prefectural order (Paris, the Alpes-Maritimes and the Vaucluse among them), but none covers the Bouches-du-Rhône as of early December 2026. The rest comes from France’s highway code:',
        {
          table: {
            caption: 'French e-scooter rules and fixed fines (as of 6 December 2026)',
            head: ['Rule', 'What it means', 'Fine'],
            rows: [
              ['Age', '14 or older (Voi: adults only)', '€135 for the adult in charge of a rider under 14'],
              ['Where to ride', 'Cycle lanes and tracks; where there are none, roads limited to 50 km/h or less, never side by side. Not on the pavement unless the local authority allows it, and then at walking pace', '€135'],
              ['Passengers', 'One rider only', '€135'],
              ['Phone and earphones', 'No phone held in the hand, nothing in or on your ears that plays sound', '€135'],
              ['Alcohol', 'Limit 0.5 g per litre of blood; from 0.8 g/l it is a crime', '€135, up to €750 in court; from 0.8 g/l up to €9,000 and three years in prison'],
              ['At night or in poor visibility', 'Wear a high-visibility vest or reflective gear', '€35'],
              ['Speed', 'E-scooters are built to go no faster than 25 km/h', '–'],
            ],
          },
        },
        'A €135 fine drops to €90 if you pay within 15 days and rises to €375 if you haven’t paid after 45; a €35 fine drops to €22 or rises to €75. If you bring your own e-scooter, it needs third-party liability insurance; on a shared one, check the insurance in the operator’s terms.',
      ],
    },
    {
      heading: 'RTM metro, trams and buses, and the airport',
      blocks: [
        'RTM, which runs Marseille’s metro, trams and buses, forbids entering its stations, interchanges and vehicles on a scooter. A scooter travels free only if it fits RTM’s limit for hand luggage, 80 cm at most (or a long item carried upright, up to 2 m and under 20 cm in its other dimensions), and you carry it in your hand from the moment you enter until you leave; staff may refuse it when the network is crowded. End a shared ride in a parking zone before you reach the station.',
        'From **Marseille Provence Airport**, the **A1 shuttle** runs direct to the bus station at **Gare Saint-Charles** (rue Honnorat side) in 30 to 50 minutes; the first leaves the airport at 4:10. A single costs **€15**, €16 with an RTM connection, €26 return and €7 for 12 to 25-year-olds (2026 fares).',
      ],
    },
    {
      heading: 'Will Marseille end shared e-scooters in 2027?',
      blocks: [
        'Lime and Voi may operate until October 2027. Whether the city lets anyone rent out e-scooters after that is not decided yet:',
        {
          list: [
            '**October 2023:** Marseille chooses Lime and Voi for two years, renewable, and drops Bird.',
            '**October 2025:** the authorisation is renewed tacitly until October 2027.',
            '**15 January 2026:** campaigning for re-election, Mayor **Benoît Payan** tells ICI Provence that it is “the last time they have the contract” and that “in two years it will be over”. He says he finds scooters “in the water, in the Vieux-Port”, that he had asked the operators for scooter parking and a top speed of 20 km/h, and that private e-scooters will stay allowed.',
            '**22 March 2026:** Payan is re-elected.',
            '**August 2026:** Nicolas Hue, the councillor for soft mobility, tells La Provence that the mayor leans towards a ban, but that the city gives itself until summer 2027 to decide; after a review in September and regular meetings, it will decide in spring whether to renew the operators’ contract.',
          ],
        },
        'The Voi and Pony e-bike agreement also ends in autumn 2027.',
      ],
    },
    {
      heading: 'Did you know?',
      blocks: [
        {
          list: [
            'In July 2019 an educator and four friends, with a rope and a diving mask, pulled **35 scooters** out of the sea in one evening, at about 15 kg each. Divers of the Société nautique de la Corniche brought up **150 to 200** between the Anse de Malmousque and the Vieux-Port, and reckoned at least **300** were still lying in the Vieux-Port alone.',
            'Riding kept growing during the election campaign: Voi counted a record **210,000 rides** in Marseille in February 2026, 50% more than a year earlier, and Lime says its trips grew **2.5 times** between 2024 and 2026, with 70% of its riders using them to get to work or study.',
            'Pony’s shared e-bikes include **two-seaters**, made for two adults or an adult and a child.',
            'The 2023 selection made the operators fit **indicators** to every scooter, put **a third of their fleet** outside the central districts and offer reduced fares to job seekers and students on grants.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Which e-scooter apps work in Marseille?',
      answer: 'Lime and Voi, the only two operators the city allows, with up to 1,500 scooters each until October 2027. Voi rents to adults only.',
    },
    {
      question: 'How much does a Voi e-scooter cost in Marseille?',
      answer: '€1 to unlock and €0.27 a minute (as of 6 December 2026): €3.70 for 10 minutes and €6.40 for 20. Voi’s e-bikes cost the same. Lime shows its price in the app before you unlock.',
    },
    {
      question: 'Is a helmet compulsory on an e-scooter in Marseille?',
      answer: 'No: as of early December 2026 no prefectural order requires one in the Bouches-du-Rhône. At night or in poor visibility you must wear a high-visibility vest or reflective gear (€35 fine).',
    },
    {
      question: 'Can I take an e-scooter on the Marseille metro, tram or bus?',
      answer: 'Only one that fits RTM’s hand-luggage limit of 80 cm and that you carry from the entrance to the exit; staff may refuse it when it is crowded. You may never ride into a station or vehicle. End a shared ride in a parking zone before the station.',
    },
    {
      question: 'Are shared e-scooters being banned in Marseille?',
      answer: 'Not yet. Lime and Voi may operate until October 2027. Mayor Benoît Payan said in January 2026 that this would be their last contract, and the city expects to decide by spring or summer 2027 whether to renew it. He has said private e-scooters will stay allowed.',
    },
  ],
  sources: [
    { title: 'Voi Marseille: open data, prices and zones (GBFS)', url: 'https://api.voiapp.io/gbfs/fr/6bb6b5dc-1cda-4da7-9216-d3023a0bc54a/v2/66/gbfs.json' },
    { title: 'Pony Marseille: open data, prices (GBFS, transport.data.gouv.fr)', url: 'https://proxy.transport.data.gouv.fr/resource/pony-marseille-gbfs/gbfs.json' },
    { title: 'levélo (Métropole Aix-Marseille-Provence): fares and passes (French)', url: 'https://levelo.ampmetropole.fr/fr/sharing' },
    { title: 'RTM: Voi scooters, passes and Voi pour Tous (French)', url: 'https://www.rtm.fr/trottinette' },
    { title: 'RTM: public operating regulations, articles 2.5.1.3 and 2.5.2 (French)', url: 'https://www.rtm.fr/reglement-public-exploitation' },
    { title: 'Marseille Tourist Office: e-scooters in Marseille (French)', url: 'https://www.marseille-tourisme.com/organisez-votre-sejour/acces-et-infos-pratiques/trottinette-marseille/' },
    { title: 'Marseille Tourist Office: airport–Gare Saint-Charles shuttle A1 (French)', url: 'https://www.marseille-tourisme.com/offres/navette-marseille-aeroport-gare-st-charles-marseille-1er-fr-3382452/' },
    { title: 'Mediaterranee: Marseille’s Christmas market on the Vieux-Port, 28 November 2026 to 3 January 2027 (French)', url: 'https://www.mediaterranee.com/2862026-marseille-installe-son-marche-de-noel-gratuit-sur-le-vieux-port.html' },
    { title: 'Code de la route, edition of 26 November 2026: articles R412-6-1, R412-43-1, R412-43-3 and R417-10 (PDF, French)', url: 'https://codes.droit.org/PDF/Code%20de%20la%20route.pdf' },
    { title: 'Service-Public.gouv.fr: e-scooter (EDPM) rules (French)', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F308' },
    { title: 'Service-Public.gouv.fr: drink-driving limits and penalties (French)', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F2881' },
    { title: 'Service-Public.gouv.fr: fixed fines, reduced and increased amounts (French)', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F18509' },
    { title: 'Le Tech: where a helmet is compulsory in France, updated 3 December 2026 (French)', url: 'https://ledepanneurtech.com/casque-obligatoire-trottinette-electrique-2026' },
    { title: 'Banque des Territoires (AFP): Marseille allows only two operators, 11 October 2023 (French)', url: 'https://www.banquedesterritoires.fr/trottinettes-en-libre-service-marseille-nautorise-plus-que-deux-operateurs' },
    { title: 'Made in Marseille: Lime and Voi chosen for two years, Bird dropped, 11 October 2023 (French)', url: 'https://madeinmarseille.net/actualite/145866-lime-et-voi-continueront-a-deployer-3-000-trottinettes-a-marseille-pendant-2-ans/' },
    { title: 'Marsactu: shared e-scooters stay two more years, 14 October 2025 (French)', url: 'https://marsactu.fr/bref/les-trottinettes-electriques-en-libre-service-rouleront-a-marseille-encore-pendant-deux-ans/' },
    { title: 'ICI Provence: “In two years it will be over”, says Benoît Payan, 15 January 2026 (French)', url: 'https://www.ici.fr/provence-alpes-cote-d-azur/bouches-du-rhone-13/marseille/trottinettes-a-marseille-dans-deux-ans-ca-sera-termine-annonce-benoit-payan-6216155' },
    { title: 'LCP: Benoît Payan stays mayor of Marseille, 22 March 2026 (French)', url: 'https://lcp.fr/actualites/municipales-a-marseille-benoit-payan-reste-maire-en-l-emportant-largement-face-au-rn' },
    { title: 'La Provence: shared e-scooters still in the city’s sights, 19 August 2026 (French)', url: 'https://www.laprovence.com/article/region/98187379716061/vitesse-stationnement-anarchique-les-trottinettes-en-libre-service-toujours-dans-le-viseur-de-la-mairie-de-marseille' },
    { title: 'Made in Marseille: record use of e-scooters during the campaign, 9 March 2026 (French)', url: 'https://madeinmarseille.net/actualite/198033-record-dutilisation-des-trottinettes-a-marseille-malgre-une-campagne-electorale-defavorable/' },
    { title: 'Made in Marseille: Voi and Pony e-bikes and two-seaters from 1 July 2026, 12 June 2026 (French)', url: 'https://madeinmarseille.net/actualite/205580-500-velos-electriques-en-libre-service-supplementaires-a-marseille-et-des-velos-deux-places/' },
    { title: 'Made in Marseille: levélo’s bikes return from 7 December, 2 December 2026 (French)', url: 'https://madeinmarseille.net/actualite/215794-les-velos-en-libre-service-enfin-de-retour-a-marseille/' },
    { title: 'L’info durable (AFP): e-scooters thrown into the sea in Marseille, 24 July 2019 (French)', url: 'https://www.linfodurable.fr/marseille-le-fleau-des-trottinettes-jetees-la-mer-12936' },
  ],
};

export default guide;
