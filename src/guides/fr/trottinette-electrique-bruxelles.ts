import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'fr',
  slug: 'trottinette-electrique-bruxelles',
  topic: 'brussels',
  name: 'Trottinette électrique à Bruxelles',
  title: 'Trottinette électrique Bruxelles : interdite, que louer ?',
  description: 'Trottinette électrique à Bruxelles : la location est interdite dès le 1er janvier 2027. Prix des vélos Bolt, Voi et Dott, dropzones, règles pour la vôtre.',
  headline: 'Trottinette électrique à Bruxelles : la location interdite dès le 1er janvier 2027, que louer à la place ?',
  lede: 'On ne peut plus louer de trottinette électrique à Bruxelles : la Région interdit les trottinettes partagées à partir du 1er janvier 2027, et Bolt et Dott, les deux derniers opérateurs, ont retiré les leurs. À la place, louez un vélo électrique partagé : 0,25 € la minute chez Bolt et 0,32 € chez Voi, sans frais de déverrouillage, ou 1 € puis 0,32 € la minute chez Dott (tarifs publiés, 31 décembre 2026), à rendre dans une dropzone. Votre trottinette personnelle reste autorisée, mais ne pourra dépasser 20 km/h nulle part dans la Région dès le 1er juin 2027.',
  published: '2026-10-12',
  updated: '2026-12-31',
  city: 'be:Bruxelles',
  sections: [
    {
      heading: 'Peut-on encore louer une trottinette électrique à Bruxelles ?',
      blocks: [
        'Non. À partir du **1er janvier 2027**, plus aucune trottinette partagée ne se loue en Région de Bruxelles-Capitale. **Dott** n’en propose plus depuis le 18 décembre 2026, et **Bolt**, le dernier à en louer, a retiré les siennes à la fin du mois : ses données ouvertes en listaient 3 le 31 décembre au matin, contre environ 2 400 dix jours plus tôt.',
        { note: 'Seules les trottinettes partagées sont interdites. Les vélos partagés restent, et votre trottinette personnelle aussi.' },
        'Les apps de Bolt et de Dott louent toujours des vélos électriques à Bruxelles, et des trottinettes dans d’autres villes belges : tous deux à [Liège](guide:liege) et à [Charleroi](guide:charleroi), et Bolt à [Namur](guide:namur) et à [Anvers](map:be:Antwerpen).',
      ],
    },
    {
      heading: 'Que louer à la place : vélos Bolt, Voi et Dott, et Villo!',
      blocks: [
        '**Bolt**, **Voi** et **Dott** louent des vélos électriques sans station dans la Région. Le 31 décembre 2026 au matin, environ 2 100 vélos de Voi, 1 900 de Dott et 1 550 de Bolt étaient libres. Pour les voir sur la [carte de Bruxelles](map:be:Bruxelles), choisissez Vélos.',
        {
          table: {
            caption: 'Vélos électriques partagés à Bruxelles : tarifs publiés le 31 décembre 2026',
            head: ['Opérateur', 'Déverrouillage', 'Par minute', '10 minutes', '20 minutes'],
            rows: [
              ['Bolt', 'Gratuit', '0,25 €', '2,50 €', '5,00 €'],
              ['Voi', 'Gratuit', '0,32 €', '3,20 €', '6,40 €'],
              ['Dott', '1,00 €', '0,32 €', '4,20 €', '7,40 €'],
            ],
          },
        },
        'Les pass et abonnements n’ont de prix que dans les apps, qui affichent aussi le prix final. Bolt et Dott ne louent qu’à partir de 18 ans en Belgique.',
        '**Villo!**, le réseau de vélos en stations de JCDecaux, compte 360 stations. Il continue jusqu’en septembre 2028 au plus tard, le temps que la Région prépare un nouveau réseau, avec davantage de vélos électriques.',
        '**D’autres vélos partagés arrivent.** Jusqu’au 1er mai 2028, tout opérateur qui remplit les conditions peut en déployer 2 500 au plus. Lime a dit à BRUZZ en décembre 2026 vouloir revenir avec des vélos d’ici janvier, une fois l’accord de la Région obtenu. Ensuite, des licences seront attribuées par appel d’offres à deux ou trois opérateurs, pour 4 000 à 8 000 vélos chacune.',
      ],
    },
    {
      heading: 'Dropzones : où garer un vélo partagé à Bruxelles ?',
      blocks: [
        'Depuis le **1er février 2024**, la location d’un véhicule partagé, vélo compris, ne se termine que dans une **dropzone**. Ailleurs, l’app ne vous laisse pas le verrouiller, et vous payez tant que la location court.',
        'Une dropzone est un emplacement peint au sol ou une zone qui n’existe que dans l’app. Sur son seul territoire, la Ville de Bruxelles en publie 400, dont 226 dans le Pentagone. Repérez la plus proche dans l’app avant d’arriver, et laissez le vélo debout.',
        'Dans les zones piétonnes, et dans les parcs ouverts aux vélos, le moteur d’un vélo partagé ne vous aide que jusqu’à 8 km/h. Les jours de manifestation, la Région peut faire vider le centre : du 22 au 24 octobre 2026, impossible de terminer une location dans le Pentagone.',
        'Un véhicule mal garé coûte cher, en plus d’une éventuelle amende :',
        {
          table: {
            caption: 'Ce que Bolt et Dott facturent pour un mauvais stationnement en Belgique, vélos et trottinettes confondus',
            head: ['Opérateur', 'Ce que vous risquez de payer'],
            rows: [
              ['Bolt (conditions à partir du 1er décembre 2026)', '20 € d’office hors zone autorisée ; jusqu’à 100 € de ramassage, 120 € de recherche, 500 € sans retour sous 48 heures ; amendes répercutées, plus 30 € de frais au maximum'],
              ['Dott (conditions du 23 septembre 2025)', 'Jusqu’à 300 € pour récupérer un véhicule mal garé ; 50 € par manquement aux conditions ; amendes répercutées, plus 50 € de frais'],
            ],
          },
        },
      ],
    },
    {
      heading: 'Pourquoi Bruxelles a interdit les trottinettes partagées',
      blocks: [
        'Le 11 juin 2026, le gouvernement bruxellois a décidé de ne plus accorder de licence aux trottinettes partagées après 2026. Il a invoqué 666 blessés lors d’accidents de trottinette dans la Région en 2025 (toutes trottinettes confondues, 26 % de plus que l’année précédente), les trottinettes mal garées et leur usage criminel : selon le gouvernement, des trottinettes partagées avaient servi lors de 25 fusillades l’année précédente.',
        'Le 29 juillet 2026, saisi par Lime, le Conseil d’État a annulé toutes les licences bruxelloises de trottinettes et de vélos partagés, dont celles de Bolt et de Dott. La Région a d’abord demandé de tout retirer des rues pour le 1er septembre, puis a annoncé le 21 août un régime transitoire, qui laissait les trottinettes jusqu’au 31 décembre. Le Parlement bruxellois a confirmé leur interdiction dans l’ordonnance votée le 20 novembre 2026.',
        'Dott a résisté jusqu’au bout, avec une pétition qui a réuni 1 786 signatures en ligne. En décembre, l’entreprise a prévenu que les accidents pourraient ne pas baisser : à Anvers, selon elle, la police en compte cinq avec une trottinette privée pour un avec une trottinette partagée. Le 29 décembre, la ministre de la Mobilité, Elke Van den Brandt, a évoqué un risque d’accident grave « jusqu’à 10 fois plus » élevé en trottinette qu’à vélo.',
      ],
    },
    {
      heading: 'Votre propre trottinette à Bruxelles : les règles',
      blocks: [
        'Les trottinettes privées relèvent du fédéral : l’interdiction régionale ne les vise pas. Pour la loi belge, vous êtes assimilé à un cycliste. L’essentiel :',
        {
          table: {
            caption: 'Règles belges de la trottinette électrique en décembre 2026 (amendes en perception immédiate)',
            head: ['Règle', 'Ce qui s’applique'],
            rows: [
              ['Âge', '16 ans'],
              ['Où rouler', 'Piste cyclable, sinon la chaussée ; jamais sur le trottoir en agglomération'],
              ['Vitesse', 'Conçue pour 25 km/h au plus ; 20 km/h partout dans la Région bruxelloise dès le 1er juin 2027'],
              ['Passager', 'Interdit : une personne par trottinette'],
              ['Casque', 'Obligatoire depuis le 1er septembre 2026 si la trottinette peut dépasser 20 km/h'],
              ['Zone piétonne', 'Seulement si un panneau l’autorise, et au pas, sous peine de 191 €'],
              ['GSM en main en roulant', '191 €'],
              ['Alcool', 'Moins de 0,5 g/l, comme en voiture ; au-delà, 197 € ou plus'],
            ],
          },
        },
        '**Le piétonnier** comprend le boulevard Anspach, la Bourse, la Grand-Place et les rues voisines : roulez-y au pas et cédez le passage aux piétons.',
        '**Hotspots de la drogue.** Un arrêté de police signé en octobre 2026 par le ministre-président Boris Dilliès interdit les trottinettes électriques, même personnelles, dans 19 hotspots du trafic de drogue, dont les abords de la gare du Nord et de la gare du Midi, la porte de Hal et Matongé, selon VRT NWS. Les bourgmestres revoient la liste tous les trois mois.',
        '**Nouvel An.** Du 31 décembre 2026 à midi au 1er janvier 2027 à 9 h, toutes les trottinettes, même personnelles, étaient interdites dans toute la Région, comme un an plus tôt, sous peine d’une amende de 200 à 20 000 €.',
        'Entre le bas de la ville (Bourse, Grand-Place) et le haut (Mont des Arts, place Royale, Sablon), les rues grimpent fort, souvent sur des pavés. Traversez les rails de tram à angle droit. Dans le métro, la STIB demande de ne pas rouler dans les couloirs ni sur les quais.',
      ],
    },
    {
      heading: 'Le saviez-vous ?',
      blocks: [
        {
          list: [
            'Les trottinettes partagées auront duré 3 108 jours à Bruxelles, a compté la RTBF : Troty a lancé les 50 premières le 29 juin 2018. Bird a suivi en septembre, à 1 € plus 0,15 € la minute, à peine la moitié du dernier prix à la minute de Bolt.',
            'En 2025, leur dernière année complète, elles ont fait 10 millions de trajets, soit environ 27 500 par jour et 1 million de plus qu’en 2024, selon BRUZZ.',
            'Bruxelles n’est pas la première à les bannir : [Paris](guide:paris), Madrid et Prague avaient déjà retiré les trottinettes partagées de leurs rues.',
            'Écarté quand la Région a limité le nombre d’opérateurs à deux, Lime a saisi le Conseil d’État en 2023 ; en juillet 2026, son recours a fait annuler les licences de Bolt et de Dott.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Les trottinettes partagées sont-elles interdites à Bruxelles ?',
      answer: 'Oui, à partir du 1er janvier 2027 : le gouvernement bruxellois l’a décidé en juin 2026 et le Parlement l’a confirmé en novembre. Bolt et Dott ont retiré leurs trottinettes. Les vélos électriques partagés et Villo! restent.',
    },
    {
      question: 'Puis-je encore rouler avec ma propre trottinette à Bruxelles ?',
      answer: 'Oui, seules les trottinettes partagées sont interdites. Dès le 1er juin 2027, toute trottinette, la vôtre comprise, sera toutefois limitée à 20 km/h dans la Région bruxelloise.',
    },
    {
      question: 'Que louer à la place d’une trottinette à Bruxelles ?',
      answer: 'Un vélo électrique partagé de Bolt, Voi ou Dott, dans l’app de l’opérateur ; Bolt et Dott exigent 18 ans. Quinze minutes coûtent 3,75 € chez Bolt, 4,80 € chez Voi et 5,80 € chez Dott, aux tarifs publiés le 31 décembre 2026. Terminez la location dans une dropzone.',
    },
    {
      question: 'Quel est le vélo partagé le moins cher à Bruxelles ?',
      answer: 'Parmi les vélos électriques sans station, celui de Bolt, aux tarifs publiés le 31 décembre 2026 : 2,50 € les 10 minutes, contre 3,20 € chez Voi et 4,20 € chez Dott. L’app affiche le prix final, et un pass peut changer l’ordre.',
    },
    {
      question: 'Le casque est-il obligatoire en trottinette à Bruxelles ?',
      answer: 'Oui, si votre trottinette peut dépasser 20 km/h : c’est la règle dans toute la Belgique depuis le 1er septembre 2026.',
    },
  ],
  sources: [
    { title: 'Région de Bruxelles-Capitale : fin des trottinettes électriques partagées à Bruxelles dès le 1er janvier 2027 (22 décembre 2026)', url: 'https://be.brussels/fr/transport-mobilite/fin-des-trottinettes-electriques-partagees-bruxelles-des-le-1er-janvier-2027' },
    { title: 'La Libre : les trottinettes partagées à Bruxelles, c’est fini (29 décembre 2026)', url: 'https://www.lalibre.be/regions/bruxelles/2026/12/29/les-trottinettes-partagees-a-bruxelles-cest-fini-le-gouvernement-devait-agir-TPVZAXGGLBFMRDELRJAW5EEWRI/' },
    { title: 'RTBF : retour sur huit ans de trottinettes partagées à Bruxelles (30 décembre 2026)', url: 'https://www.rtbf.be/article/les-trottinettes-partagees-disparaissent-des-rues-de-la-region-bruxelloise-le-1er-janvier-retour-sur-une-saga-de-huit-ans-11834989' },
    { title: 'L’Avenir : les trottinettes partagées bannies des rues de Bruxelles dès ce 1er janvier 2027 (29 décembre 2026)', url: 'https://www.lavenir.net/regions/bruxelles/2026/12/29/les-trottinettes-partagees-bannies-des-rues-de-bruxelles-des-ce-vendredi-1er-janvier-2027-une-mesure-pro-securite-routiere-CYOR7XRE2JEETDWP6SWM6FGRTI/' },
    { title: 'Bruxelles Today : les trottinettes électriques interdites de circulation au Nouvel An (24 décembre 2026)', url: 'https://www.bruxellestoday.be/actualite/nouvel-an-bruxelles-trottinettes-interdites1.html' },
    { title: 'BRUZZ : Dott et Bolt retirent leurs trottinettes de Bruxelles le 30 décembre (15 décembre 2026, en néerlandais)', url: 'https://www.bruzz.be/actua/mobiliteit/dott-haalt-op-30-december-deelsteps-weg-uit-brussel-2026-12-15' },
    { title: 'L’Avenir : les trottinettes partagées seront interdites à Bruxelles dès le 1er janvier 2027 (11 juin 2026)', url: 'https://www.lavenir.net/actu/discover/2026/06/11/solide-virage-a-bruxelles-les-trottinettes-electriques-partagees-seront-interdites-des-le-1er-janvier-prochain-HJO5KV253VCX3OGTSRSC32LZ2I/' },
    { title: 'BRUZZ : le Conseil d’État annule toutes les licences de trottinettes et de vélos partagés (29 juillet 2026, en néerlandais)', url: 'https://www.bruzz.be/actua/justitie/raad-van-state-vernietigt-vergunning-voor-alle-deelsteps-en-deelfietsen-brussel-2026-07-29' },
    { title: 'L’Avenir : les trottinettes finalement autorisées le 1er septembre 2026, mais pas pour longtemps (24 août 2026)', url: 'https://www.lavenir.net/regions/bruxelles/2026/08/24/licences-de-cyclopartage-annulees-a-bruxelles-les-trottinettes-finalement-autorisees-le-1er-septembre-2026-mais-pas-pour-longtemps-SQ74DO25VFHYFLJ6P5PD37N23Y/' },
    { title: 'BRUZZ : le Parlement bruxellois approuve le nouveau cadre de la mobilité partagée (20 novembre 2026, en néerlandais)', url: 'https://www.bruzz.be/actua/mobiliteit/brussels-parlement-keurt-nieuw-kader-voor-deelmobiliteit-goed-2026-11-20' },
    { title: 'Nieuwsfiets : le nouveau cadre bruxellois des vélos partagés (24 novembre 2026, en néerlandais)', url: 'https://nieuwsfiets.nu/2026/11/24/brussel-legt-nieuw-kader-voor-deelfietsen-vast/' },
    { title: 'democratie.brussels : pétition pour garder les trottinettes partagées à Bruxelles', url: 'https://democratie.brussels/initiatives/i-271?locale=fr' },
    { title: 'BRUZZ : trottinettes et vélos partagés écartés du centre avant une manifestation (22 octobre 2026, en néerlandais)', url: 'https://www.bruzz.be/actua/mobiliteit/opnieuw-stepverbod-stadscentrum-vanwege-aangekondigd-scholierenprotest-2026-10-22' },
    { title: 'The Brussels Times : Helmet requirement for e-scooters in Belgium takes effect (1er septembre 2026, en anglais)', url: 'https://www.brusselstimes.com/belgium/2296512/helmet-requirement-for-e-scooters-in-belgium-takes-effect' },
    { title: 'Arrêté du gouvernement de la Région de Bruxelles-Capitale du 13 juillet 2023 sur les véhicules partagés (sur wegcode.be, en néerlandais)', url: 'https://www.wegcode.be/nl/regelgeving/2023043869~u3gajpiwqf' },
    { title: 'wegcode.be : ce que le nouveau code de la route change pour les trottinettes (en néerlandais)', url: 'https://www.wegcode.be/nl/code-van-de-openbare-weg/wat-verandert-er-voor-jou/wat-verandert-er-voor-steppers' },
    { title: 'wegcode.be : calendrier du nouveau code de la route, en vigueur le 1er juin 2027 (en néerlandais)', url: 'https://www.wegcode.be/nl/code-van-de-openbare-weg/tijdlijn' },
    { title: 'wegcode.be : infractions par degré et amendes 2026 (en néerlandais)', url: 'https://www.wegcode.be/nl/verkeersovertredingen/overtredingen-per-graad' },
    { title: 'Bruxelles Mobilité : Des règles plus strictes pour les trottinettes à Bruxelles (1er juillet 2022)', url: 'https://mobilite-mobiliteit-brussels.prezly.com/des-regles-plus-strictes-pour-les-trottinettes-a-bruxelles' },
    { title: 'Ville de Bruxelles, données ouvertes : dropzones pour véhicules partagés en free-floating', url: 'https://opendata.bruxelles.be/explore/assets/dropzones-vbx/' },
    { title: 'Bolt : Conditions applicables aux véhicules électriques en Belgique (à partir du 1er décembre 2026)', url: 'https://bolt.eu/fr-be/legal/micromobility/new-terms-for-e-vehicles/' },
    { title: 'Dott : Conditions générales Belgique (23 septembre 2025)', url: 'https://ridedott.com/fr/conditions-generales/belgique/' },
    { title: 'Bolt : données ouvertes GBFS pour Bruxelles (tarifs, vélos)', url: 'https://mds.bolt.eu/gbfs/3/336/gbfs' },
    { title: 'Voi : données ouvertes GBFS pour Bruxelles (tarifs, vélos)', url: 'https://api.voiapp.io/gbfs/be/7a4cb689-a2ee-409d-a5fe-49d2e8d50717/v2/253/gbfs.json' },
    { title: 'Dott : données ouvertes GBFS pour Bruxelles (tarifs, vélos)', url: 'https://gbfs.api.ridedott.com/public/v2/brussels/gbfs.json' },
    { title: 'Villo! (JCDecaux) : liste des stations, données ouvertes', url: 'https://api.cyclocity.fr/contracts/bruxelles/gbfs/v2/station_information.json' },
    { title: 'VRT NWS : interdiction des trottinettes dans des hotspots et couvre-feu possible à Bruxelles (21 octobre 2026, en néerlandais)', url: 'https://www.vrt.be/vrtnws/nl/2026/10/21/plan-voor-aanpak-drugsgeweld-brussels-gewest/' },
    { title: 'La DH : Les trottinettes électriques partagées arrivent en force à Bruxelles (19 septembre 2018)', url: 'https://www.dhnet.be/regions/bruxelles/2018/09/19/les-trottinettes-electriques-partagees-arrivent-en-force-a-bruxelles-CGZGHXILRFF2LJE3C2HNIUJ5WA/' },
  ],
};

export default guide;
