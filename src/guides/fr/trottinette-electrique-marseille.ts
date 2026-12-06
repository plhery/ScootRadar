import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'fr',
  slug: 'trottinette-electrique-marseille',
  topic: 'marseille',
  name: 'Louer une trottinette électrique à Marseille',
  title: 'Trottinette électrique à Marseille en 2026 : Lime, Voi, prix',
  description: 'Louer une trottinette électrique à Marseille : Lime et Voi, prix de Voi, où se garer, zones lentes et interdites, métro RTM, levélo, décision d’ici l’été 2027.',
  headline: 'Trottinette électrique à Marseille : Lime, Voi, prix, zones et stationnement en 2026',
  lede: 'Pour louer une trottinette électrique à Marseille, vous avez le choix entre **Lime** et **Voi**, autorisés à en déployer 1 500 chacun. Chez Voi, comptez 1 € pour déverrouiller puis 0,27 € la minute, soit 3,70 € les 10 minutes (décembre 2026) ; Lime affiche son tarif dans son appli. La location se termine sur un emplacement indiqué dans l’app, et Voi bride la vitesse au Vieux-Port ou au Panier. Les autorisations courent jusqu’en 2027 : la mairie doit trancher d’ici l’été 2027, et le maire penche pour l’interdiction.',
  published: '2026-10-13',
  updated: '2026-12-06',
  city: 'fr:Marseille',
  sections: [
    {
      heading: 'Location de trottinette à Marseille : Lime, Voi et leurs prix',
      blocks: [
        'Depuis le **23 octobre 2023**, la Ville n’autorise plus que **Lime** et **Voi**, avec **1 500 trottinettes chacun** ; Bird, le troisième opérateur, n’a pas été retenu. En septembre, le maire, Benoît Payan, avait annoncé le retrait de 1 500 des quelque 4 000 trottinettes de la ville. Chez Voi, il faut être majeur : l’inscription passe par une double vérification d’identité et un questionnaire sur le code de la route.',
        {
          table: {
            caption: 'Prix d’un trajet à Marseille en trottinette ou en vélo électrique (tarifs publiés, décembre 2026)',
            head: ['Service', 'Déverrouillage', 'Par minute', '10 min', '20 min'],
            rows: [
              ['Voi (trottinette ou vélo électrique)', '1 €', '0,27 €', '3,70 €', '6,40 €'],
              ['Pony (vélo électrique)', '1 €', '0,27 €', 'dans l’app', 'dans l’app'],
              ['levélo (vélo électrique en station)', '1 €, 30 premières minutes comprises', '0,05 € au-delà', '1 €', '1 €'],
            ],
          },
        },
        'Chez Voi, vous pouvez aussi prendre un Pass 24 h ou un abonnement aux trajets illimités de 45 minutes, selon la RTM.',
        '**Les réductions.** Avec l’offre « Voi pour Tous », les abonnés RTM au tarif solidarité ont 80 % de réduction sur les abonnements mensuels de Voi. En 2023, la Ville avait aussi exigé des tarifs réduits pour les demandeurs d’emploi et les étudiants boursiers : renseignez-vous auprès de l’opérateur.',
        'La [carte de Marseille](map:fr:Marseille) de ScootRadar montre les trottinettes Lime et Voi libres autour de vous. Un bouton ouvre l’app de l’opérateur, où vous déverrouillez et payez. Première fois ? Voyez [comment louer une trottinette électrique](guide:how-to-rent).',
      ],
    },
    {
      heading: 'Où garer sa trottinette électrique à Marseille',
      blocks: [
        'Vous terminez la location **uniquement sur un emplacement indiqué dans l’app**. Ces emplacements sont définis avec la Ville, et certains sont marqués au sol. Repérez-en un avant de partir.',
        '**Mal se garer coûte cher.** Qui abandonne sa trottinette en pleine rue paie 25 € de pénalité, selon La Provence (août 2026) ; en 2023, la Ville a aussi imposé aux opérateurs 25 € de pénalité par infraction constatée. Côté police, le stationnement gênant coûte 35 €, fourrière possible.',
        { note: 'Ne laissez jamais une trottinette au bord d’un quai. « Je les retrouve dans l’eau, je les retrouve dans le Vieux-Port », disait le maire en janvier 2026.' },
      ],
    },
    {
      heading: 'Zones lentes et zones interdites : où rouler en trottinette à Marseille',
      blocks: [
        'L’app de Voi ralentit la trottinette, ou l’empêche de rouler, à certains endroits. Ces zones changent souvent : **l’app fait foi**. Exemples du 6 décembre 2026.',
        {
          table: {
            caption: 'Zones lentes et interdites de l’app Voi à Marseille (exemples du 6 décembre 2026)',
            head: ['Dans l’app Voi', 'Exemples'],
            rows: [
              ['5 km/h au plus', 'Stade Vélodrome et ses abords, rond-point du Prado compris'],
              ['Vitesse fortement réduite, autour de 10 km/h', 'Vieux-Port (quai du Port, quai des Belges, Ombrière), Le Panier, esplanade de la Major, MuCEM et J4, place Castellane, une partie de La Joliette, Noailles, Opéra, place Jean-Jaurès'],
              ['20 km/h au plus', 'Corniche Kennedy (plusieurs tronçons), promenade Georges-Pompidou le long des plages du Prado, haut de La Canebière, esplanade de la gare Saint-Charles'],
              ['Interdit d’y rouler', 'Sommet de Notre-Dame de la Garde, parc Borély et son hippodrome, autoroutes'],
              ['Hors de la zone', 'Le sable des plages, les calanques de Sormiou et de Morgiou, L’Estaque'],
            ],
          },
        },
        'L’app suit aussi l’actualité : jusqu’au 8 janvier 2027, Voi interdit de rouler autour du marché de Noël, quai de la Fraternité, au bout du quai des Belges (ouvert jusqu’au 3 janvier), et de la foire aux santons, quai du Port. Un jour de manifestation, regardez l’app avant de descendre en ville. Et dans une aire piétonne, roulez au pas, quoi que permette l’app.',
      ],
    },
    {
      heading: 'Casque, trottoir, amendes : les règles à Marseille',
      blocks: [
        '**Le casque.** Des arrêtés préfectoraux l’imposent à Paris ou dans le Rhône : vérifiez sur le site de la [préfecture](https://www.bouches-du-rhone.gouv.fr/) s’il en existe un dans les Bouches-du-Rhône. Il reste fortement recommandé.',
        {
          table: {
            caption: 'Trottinette électrique à Marseille : les règles nationales qui coûtent le plus cher (décembre 2026)',
            head: ['Règle', 'Ce qu’il faut faire', 'Amende'],
            rows: [
              ['Trottoir', 'Interdit, sauf si la commune l’autorise ; alors au pas, sans gêner les piétons', '135 €'],
              ['Chaussée', 'Piste cyclable s’il y en a une, sinon rue limitée à 50 km/h au plus', '135 €'],
              ['Passager', 'Une seule personne à bord', '135 €'],
              ['Écouteurs, téléphone en main', 'Pas même une oreillette', '135 €'],
              ['Feu rouge', 'S’arrêter', '135 €'],
              ['Alcool', 'Rester sous 0,5 g/l ; à partir de 0,8 g/l, c’est un délit', '135 €, jusqu’à 750 € devant le tribunal ; à partir de 0,8 g/l, jusqu’à 9 000 € et 3 ans de prison'],
              ['Gilet', 'Gilet ou équipement réfléchissant la nuit ou par mauvaise visibilité', '35 €'],
              ['Stationnement gênant', 'Pas dans une aire piétonne hors des emplacements prévus, ni devant une entrée carrossable, entre autres cas', '35 €, fourrière possible'],
            ],
          },
        },
        'Une amende de 135 € tombe à 90 € si vous payez sous 15 jours et passe à 375 € après 45 jours ; une amende de 35 € tombe à 22 € ou passe à 75 €. Le stationnement, lui, n’a pas de montant minoré.',
        'Le reste (âge, assurance, débridage) est dans notre guide de la [réglementation de la trottinette électrique en France](guide:french-rules).',
      ],
    },
    {
      heading: 'Trottinette dans le métro, le tram et le bus de la RTM',
      blocks: [
        'Une trottinette en libre-service ne monte pas dans le métro, le tram ou le bus : le règlement de la RTM interdit d’y entrer en trottinette et n’admet à bord que les objets de 80 cm au plus, tenus à la main. Une trottinette personnelle pliée doit, elle aussi, respecter cette limite. Terminez donc la location près de la station.',
        '**L’aéroport Marseille-Provence**, à Marignane, est relié à la gare Saint-Charles, côté gare routière, par la navette directe A1, en 30 à 50 minutes environ : 15 € l’aller, 16 € avec un ticket RTM, 26 € l’aller-retour et 7 € de 12 à 25 ans, selon l’office de tourisme (tarifs 2026).',
      ],
    },
    {
      heading: 'Rails, escaliers, Calanques : conseils pour rouler à Marseille',
      blocks: [
        {
          list: [
            '**Les rails du tram.** Traversez-les le plus perpendiculairement possible, surtout sous la pluie.',
            '**La gare Saint-Charles.** Son grand escalier se descend à pied.',
            '**Le Vélodrome.** Dans l’app Voi, la trottinette ne dépasse pas 5 km/h autour du stade et au rond-point du Prado.',
            '**Plages et Calanques.** Vous pouvez longer la corniche Kennedy et les plages du Prado, mais pas rouler sur le sable. La zone s’arrête aux Goudes et à Callelongue : les Calanques se découvrent à pied.',
          ],
        },
        'Pour trouver la trottinette la plus proche, Lime ou Voi, ouvrez la [carte de Marseille](map:fr:Marseille).',
      ],
    },
    {
      heading: 'Les trottinettes vont-elles être interdites à Marseille ?',
      blocks: [
        'Rien n’est décidé, mais le libre-service n’est pas assuré au-delà de 2027 :',
        {
          list: [
            '**Octobre 2023** : la Ville retient Lime et Voi pour deux ans renouvelables, et impose des clignotants sur chaque trottinette.',
            '**Octobre 2025** : les autorisations sont prolongées jusqu’en 2027.',
            '**Janvier 2026** : en campagne, Benoît Payan annonce qu’il ne les renouvellera pas : « C’est la dernière fois qu’ils ont le marché. » Les trottinettes personnelles ne sont pas visées.',
            '**22 mars 2026** : Benoît Payan est réélu.',
            '**Août 2026** : « Le maire penche pour l’interdiction, mais nous nous donnons jusqu’à l’été 2027 pour prendre une décision », explique Nicolas Hue, conseiller municipal délégué aux mobilités douces.',
          ],
        },
        'La date exacte de fin reste floue : octobre 2027 selon le maire en janvier, l’été 2027 selon La Provence en août. Si la trottinette vous sert tous les jours, gardez levélo en tête.',
      ],
    },
    {
      heading: 'levélo et vélos électriques : l’alternative à la trottinette',
      blocks: [
        'Le vélo en libre-service de la Métropole Aix-Marseille-Provence, **levélo**, est électrique et se prend en station : 1 € pour 20 minutes, contre 6,40 € en trottinette ou en vélo électrique Voi. Tarifs sur son site en décembre 2026 :',
        {
          list: [
            '**À l’usage** : 1 € les 30 premières minutes, puis 0,05 € la minute.',
            '**Pass 24 h** : 3 €, 30 minutes gratuites par trajet.',
            '**Abonnement** : 6 € par mois sur 12 mois, 3 € avant 26 ans ; gratuit avec certains abonnements RTM ou Métropole.',
          ],
        },
        '**Retour en décembre.** La Métropole a retiré ses vélos en octobre 2026, après des dégradations en marge du mouvement lycéen. Le service revient progressivement à partir du 7 décembre, pour être pleinement opérationnel le 11 décembre ; une vingtaine de stations, près de lycées et dans l’hypercentre, restent fermées pour l’instant.',
        'Depuis le **1er juillet 2026**, les vélos électriques des opérateurs privés sont ceux de **Voi**, au tarif de ses trottinettes, et de **Pony**, qui en propose à deux places, au même tarif affiché : 1 € puis 0,27 € la minute (décembre 2026) ; la Ville n’a pas gardé ceux de Lime.',
      ],
    },
    {
      heading: 'Trottinettes à Marseille : le saviez-vous ?',
      blocks: [
        {
          list: [
            '**Des plongeurs les repêchent.** En 2019, les bénévoles de la Société nautique de la Corniche ont sorti de 150 à 200 trottinettes de la mer, entre l’anse de Malmousque et le Vieux-Port.',
            '**Un record en pleine campagne.** Voi a compté 210 000 trajets en février 2026, 50 % de plus qu’un an plus tôt, quelques semaines après l’annonce du maire.',
            '**Des zones pour les grèves lycéennes.** En octobre 2026, pendant le mouvement lycéen, l’app de Voi a interdit de rouler autour de lycées marseillais, dans des zones intitulées « NRZ grèves lycéens » ou « Demande mairie Grève Lycée ».',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Quelle appli pour louer une trottinette à Marseille ?',
      answer: 'Celle de Lime ou celle de Voi, les deux seuls opérateurs autorisés ; Voi refuse les mineurs. Notre [carte de Marseille](map:fr:Marseille) montre les deux, et un bouton ouvre la bonne app.',
    },
    {
      question: 'Quel est le tarif d’une trottinette Voi à Marseille ?',
      answer: '1 € pour déverrouiller, puis 0,27 € la minute, en décembre 2026 : 3,70 € les 10 minutes, 6,40 € les 20 minutes, hors forfaits.',
    },
    {
      question: 'Le casque est-il obligatoire en trottinette à Marseille ?',
      answer: 'La loi nationale ne l’impose que sur les routes à 80 km/h ouvertes aux trottinettes ; vérifiez auprès de la préfecture si un arrêté l’impose dans les Bouches-du-Rhône. La nuit ou par mauvaise visibilité, le gilet ou un équipement réfléchissant est obligatoire partout (35 €).',
    },
    {
      question: 'Peut-on prendre une trottinette dans le métro à Marseille ?',
      answer: 'Pas une trottinette en libre-service : la RTM n’admet à bord que les objets de 80 cm au plus, tenus à la main. Terminez la location sur un emplacement près de la station.',
    },
    {
      question: 'Les trottinettes Lime et Voi vont-elles disparaître de Marseille ?',
      answer: 'Peut-être dès 2027, à l’échéance de leurs autorisations. Le maire a dit qu’il ne les renouvellerait pas et penche pour l’interdiction, mais la mairie s’est donné jusqu’à l’été 2027 pour décider. Au 13 octobre 2026, rien n’est tranché.',
    },
  ],
  sources: [
    { title: 'Voi : tarif et zones de Marseille (NeTEx)', url: 'https://api.voiapp.io/gbfs/open/v1/66/netex.xml' },
    { title: 'Voi : flux de données public (GBFS) de Marseille', url: 'https://api.voiapp.io/gbfs/fr/6bb6b5dc-1cda-4da7-9216-d3023a0bc54a/v2/66/gbfs.json' },
    { title: 'Banque des Territoires (AFP) : Marseille retire 1 500 trottinettes en libre-service de l’espace public (11 septembre 2023)', url: 'https://www.banquedesterritoires.fr/marseille-retire-1500-trottinettes-en-libre-service-de-lespace-public' },
    { title: 'Banque des Territoires (AFP) : trottinettes en libre-service, Marseille n’autorise plus que deux opérateurs (11 octobre 2023)', url: 'https://www.banquedesterritoires.fr/trottinettes-en-libre-service-marseille-nautorise-plus-que-deux-operateurs' },
    { title: 'Made in Marseille : Lime et Voi continueront à déployer 3 000 trottinettes à Marseille pendant 2 ans (11 octobre 2023)', url: 'https://madeinmarseille.net/actualite/145866-lime-et-voi-continueront-a-deployer-3-000-trottinettes-a-marseille-pendant-2-ans/' },
    { title: 'Marsactu : les trottinettes électriques en libre-service rouleront à Marseille encore pendant deux ans (14 octobre 2025)', url: 'https://marsactu.fr/bref/les-trottinettes-electriques-en-libre-service-rouleront-a-marseille-encore-pendant-deux-ans/' },
    { title: 'Made in Marseille : record d’utilisation des trottinettes à Marseille malgré une campagne électorale défavorable (9 mars 2026)', url: 'https://madeinmarseille.net/actualite/198033-record-dutilisation-des-trottinettes-a-marseille-malgre-une-campagne-electorale-defavorable/' },
    { title: 'L’info durable (AFP) : à Marseille, le fléau des trottinettes jetées à la mer (24 juillet 2019)', url: 'https://www.linfodurable.fr/marseille-le-fleau-des-trottinettes-jetees-la-mer-12936' },
    { title: 'Made in Marseille : la prolongation des trottinettes à Marseille en questions (20 octobre 2025)', url: 'https://madeinmarseille.net/actualite/marseille/188967-nuisances-securite-pollution-la-prolongation-des-trottinettes-a-marseille-en-questions/' },
    { title: 'Sud Radio : trottinettes électriques à Marseille, fin du libre-service pour 2027 (16 janvier 2026)', url: 'https://www.sudradio.fr/sud-radio/trottinettes-electriques-a-marseille-fin-du-libre-service-pour-2027' },
    { title: 'La Provence : les trottinettes en libre-service toujours dans le viseur de la mairie (19 août 2026)', url: 'https://www.laprovence.com/article/region/98187379716061/vitesse-stationnement-anarchique-les-trottinettes-en-libre-service-toujours-dans-le-viseur-de-la-mairie-de-marseille' },
    { title: 'RTM : règlement public d’exploitation du réseau', url: 'https://www.rtm.fr/reglement-public-exploitation' },
    { title: 'RTM : la trottinette Voi et l’offre Voi pour Tous', url: 'https://www.rtm.fr/trottinette' },
    { title: 'Office de tourisme de Marseille : navette aéroport–gare Saint-Charles A1, tarifs 2026 (mis à jour le 26 novembre 2026)', url: 'https://www.marseille-tourisme.com/offres/navette-marseille-aeroport-gare-st-charles-marseille-1er-fr-3382452/' },
    { title: 'levélo (Métropole Aix-Marseille-Provence) : offres et tarifs', url: 'https://levelo.ampmetropole.fr/fr/sharing' },
    { title: 'Made in Marseille : 500 vélos électriques en libre-service de plus et des vélos à deux places (12 juin 2026)', url: 'https://madeinmarseille.net/actualite/205580-500-velos-electriques-en-libre-service-supplementaires-a-marseille-et-des-velos-deux-places/' },
    { title: 'Pony : tarif de Marseille dans ses données ouvertes (GBFS, transport.data.gouv.fr)', url: 'https://proxy.transport.data.gouv.fr/resource/pony-marseille-gbfs/gbfs.json' },
    { title: 'Made in Marseille : les vélos en libre-service enfin de retour à Marseille (2 décembre 2026)', url: 'https://madeinmarseille.net/actualite/215794-les-velos-en-libre-service-enfin-de-retour-a-marseille/' },
    { title: 'Mediaterranee : Marseille installe son marché de Noël gratuit sur le Vieux-Port (28 novembre 2026)', url: 'https://www.mediaterranee.com/2862026-marseille-installe-son-marche-de-noel-gratuit-sur-le-vieux-port.html' },
    { title: 'Code de la route (codes.droit.org, édition du 26 novembre 2026) : articles R412-6-1, R412-30, R412-43-1, R412-43-3 et R417-10 (PDF)', url: 'https://codes.droit.org/PDF/Code%20de%20la%20route.pdf' },
    { title: 'Service-public.fr : amende forfaitaire minorée et majorée (vérifié le 20 novembre 2026)', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F18509' },
    { title: 'Service-public.fr : alcool au volant (vérifié le 27 août 2026)', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F2881' },
  ],
};

export default guide;
