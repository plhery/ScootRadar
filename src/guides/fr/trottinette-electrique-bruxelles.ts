import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'fr',
  slug: 'trottinette-electrique-bruxelles',
  topic: 'brussels',
  name: 'Louer une trottinette électrique à Bruxelles',
  title: 'Trottinette électrique Bruxelles : prix, règles, fin 2026',
  description: 'Trottinette électrique à Bruxelles : il ne reste que Bolt (0,99 € + 0,31 €/min), jusqu’au 30 décembre 2026, dès 18 ans, scan d’identité, dropzones.',
  headline: 'Trottinette électrique à Bruxelles : louer jusqu’au 30 décembre 2026, tarifs, dropzones et fin en 2027',
  lede: 'Louer une trottinette électrique à Bruxelles reste possible pour quelques jours, chez Bolt seulement : Bolt retire ses trottinettes le 30 décembre 2026, et Dott n’en propose plus depuis le 18 décembre. Bolt facture 0,99 € au déverrouillage et 0,31 € la minute : 10 minutes coûtent 4,09 € (tarif en novembre 2026). Il faut avoir 18 ans, scanner une pièce d’identité et terminer la location dans une dropzone. Le gouvernement bruxellois a décidé de mettre fin aux trottinettes partagées le 1er janvier 2027, au profit des vélos partagés ; votre trottinette personnelle reste autorisée.',
  published: '2026-10-12',
  updated: '2026-12-22',
  city: 'be:Bruxelles',
  sections: [
    {
      heading: 'Peut-on encore louer une trottinette électrique à Bruxelles ?',
      blocks: [
        'Oui, mais plus que chez **Bolt**, et pour quelques jours. Bolt et **Dott**, les deux opérateurs retenus par la Région fin 2023, roulaient sous un régime transitoire annoncé le 21 août 2026. Les deux ont annoncé retirer leurs trottinettes le 30 décembre 2026 (BRUZZ, 15 décembre) ; les données ouvertes de Dott n’en listent déjà plus aucune depuis le 18 décembre, seulement ses vélos électriques.',
        { note: 'Tout s’arrête avec l’année 2026 : le gouvernement bruxellois a décidé qu’il n’y aurait plus de trottinettes partagées en Région de Bruxelles-Capitale dès le 1er janvier 2027. Votre trottinette personnelle reste autorisée.' },
        'Le 12 octobre 2026, la [carte autour de Bruxelles](map:be:Bruxelles) en montrait environ 6 000 libres à ce moment-là, dont quelque 3 300 Dott et 2 700 Bolt. Pour en louer une :',
        {
          steps: [
            'Repérez la plus proche sur la carte.',
            'Ouvrez l’app de l’opérateur, créez un compte et scannez votre pièce d’identité.',
            'Scannez le QR code de la trottinette et roulez sur la piste cyclable ou la chaussée.',
            'Garez-la debout dans une dropzone et terminez la location.',
          ],
        },
        'Toutes les étapes en détail : [comment louer une trottinette](guide:how-to-rent).',
      ],
    },
    {
      heading: 'Fin des trottinettes partagées le 1er janvier 2027 : ce qui a été décidé',
      blocks: [
        'Le 11 juin 2026, le gouvernement bruxellois a décidé de ne plus accorder de licence aux trottinettes partagées après 2026. Il a invoqué 666 blessés lors d’accidents de trottinette dans la Région en 2025 (toutes trottinettes confondues, 26 % de plus que l’année précédente), les trottinettes mal garées et leur usage criminel : selon le gouvernement, des trottinettes partagées avaient servi lors de 25 fusillades l’année précédente.',
        'Le 29 juillet 2026, saisi par Lime, le Conseil d’État a annulé toutes les licences bruxelloises de trottinettes et de vélos partagés, dont celles de Bolt et de Dott. Bruxelles Mobilité a d’abord demandé de tout retirer des rues pour le 1er septembre, puis, le 21 août, le ministre-président Boris Dilliès et la ministre de la Mobilité Elke Van den Brandt ont annoncé un régime transitoire : les trottinettes partagées restent jusqu’au 31 décembre 2026, et leur arrêt au 1er janvier 2027 est confirmé.',
        'Le Parlement bruxellois a confirmé cette fin dans l’ordonnance qu’il a votée le 20 novembre 2026. Seules les **trottinettes partagées** disparaissent : votre **trottinette personnelle** reste autorisée, mais dès le 1er juin 2027, avec l’entrée en vigueur du nouveau code de la route, aucune trottinette ne pourra dépasser 20 km/h dans la Région.',
        'Les **vélos partagés** prennent le relais : selon l’ordonnance, jusqu’à 2 500 vélos en free-floating par opérateur jusqu’au 1er mai 2028, puis des licences attribuées par appel d’offres à deux ou trois opérateurs, pour 4 000 à 8 000 vélos chacune.',
      ],
    },
    {
      heading: 'Trottinette Bolt : combien coûte une location à Bruxelles ?',
      blocks: [
        'Vous payez le déverrouillage puis la minute ; le prix final est celui qu’affiche l’app.',
        {
          table: {
            caption: 'Tarifs publiés par Bolt et Dott à Bruxelles en novembre 2026',
            head: ['Opérateur', 'Déverrouillage', 'Par minute', '10 minutes', '20 minutes'],
            rows: [
              ['Bolt, trottinette', '0,99 €', '0,31 €', '4,09 €', '7,19 €'],
              ['Bolt, vélo électrique', 'Gratuit', '0,25 €', '2,50 €', '5,00 €'],
              ['Dott, vélo électrique', '1,00 €', '0,32 €', '4,20 €', '7,40 €'],
            ],
          },
        },
        'Le 7 novembre 2026, toutes les trottinettes Bolt de Bruxelles étaient à ce tarif de 0,99 € plus 0,31 € la minute ; les données ouvertes de Bolt listent aussi un tarif à 0,75 € plus 0,22 €, qui ne s’appliquait à aucune.',
        'Selon leurs conditions, Bolt et Dott peuvent aussi vendre des pass prépayés, dont l’app affiche le prix. À noter : le vélo électrique de Bolt coûte moins cher que sa trottinette.',
      ],
    },
    {
      heading: 'Âge minimum et carte d’identité : qui peut louer une trottinette ?',
      blocks: [
        'La loi autorise la trottinette électrique dès 16 ans, mais Bolt et Dott ne louent qu’à partir de **18 ans** : à 16 ou 17 ans, vous pouvez rouler sur votre propre trottinette, mais pas en louer une.',
        'Depuis le **3 décembre 2025**, à Bruxelles, Bolt et Dott font scanner une pièce d’identité dans l’app, une seule fois, avant la première location. La mesure a suivi les demandes de plusieurs bourgmestres et du procureur du Roi, inquiets du trafic de drogue. Dott accepte la carte d’identité, le permis de conduire, le passeport ou le titre de séjour ; Bolt demande la photo d’un permis de conduire ou d’une pièce d’identité officielle. De passage ? Créez votre compte avant de marcher jusqu’à la trottinette.',
      ],
    },
    {
      heading: 'Dropzones : où garer une trottinette partagée à Bruxelles ?',
      blocks: [
        'Une location ne se termine que dans une **dropzone** : ailleurs, l’app ne vous laisse pas la terminer.',
        'Une dropzone est un emplacement peint au sol ou une zone qui n’existe que dans l’app. Sur son seul territoire, la Ville de Bruxelles en publie 400, dont 226 dans le Pentagone. Repérez la plus proche dans l’app et garez la trottinette debout : elle ne peut pas rester couchée.',
        {
          list: [
            '**Brussels Airport** est à Zaventem, hors de la Région et hors des zones de Bolt et de Dott : impossible d’y terminer une location.',
          ],
        },
        'Une trottinette mal garée coûte cher, en plus d’une éventuelle amende :',
        {
          table: {
            caption: 'Ce que Bolt et Dott facturent pour un mauvais stationnement en Belgique',
            head: ['Opérateur', 'Ce que vous risquez de payer'],
            rows: [
              ['Bolt (conditions à partir du 1er décembre 2026)', '20 € d’office hors zone autorisée ; jusqu’à 100 € de ramassage, 120 € de recherche, 500 € sans retour sous 48 heures ; amendes répercutées, plus 30 € de frais au maximum'],
              ['Dott (conditions du 23 septembre 2025)', 'Jusqu’à 300 € pour récupérer une trottinette mal garée ; 50 € par manquement aux conditions ; amendes répercutées, plus 50 € de frais'],
            ],
          },
        },
      ],
    },
    {
      heading: 'Vitesse et zones interdites : piétonnier, parcs, gares',
      blocks: [
        'Une trottinette partagée roule à **20 km/h** au maximum dans toute la Région, et à **8 km/h** dans les zones piétonnes et les parcs, selon les règles bruxelloises. L’app s’en charge par GPS : la trottinette ralentit d’elle-même ou ne roule plus du tout, et les limites varient entre Bolt et Dott.',
        'Le **piétonnier** comprend le boulevard Anspach, la Bourse, la Grand-Place et les rues voisines ; la partie semi-piétonne de la **chaussée d’Ixelles**, entre la chaussée de Wavre et la place Fernand Cocq, est aussi à 8 km/h. La loi impose d’y rouler au pas et de céder le passage aux piétons, sous peine de 191 €.',
        {
          table: {
            caption: 'Zones de Bolt et de Dott le 3 novembre 2026 (l’app affiche les zones à jour)',
            head: ['Lieu', 'Ce que fait l’app'],
            rows: [
              ['Galeries Royales Saint-Hubert', 'Circulation interdite'],
              ['Gare du Midi', 'Chez Bolt, ni circulation ni fin de location autour de la gare'],
              ['Gare Centrale', 'Chez Bolt, stationnement interdit et 1 km/h au maximum'],
              ['Gare du Nord', 'Chez Bolt, pas de fin de location et 10 km/h au maximum'],
              ['Parc de Bruxelles', 'Circulation interdite chez Dott, 8 km/h chez Bolt'],
              ['Bois de la Cambre', 'Chez Bolt, 10 km/h dans le sud du bois'],
              ['Parcs de Saint-Gilles', 'Circulation le plus souvent interdite'],
              ['Parc de Forest et parc Duden', 'Circulation interdite chez Dott, 15 km/h chez Bolt'],
            ],
          },
        },
        '**Hotspots de la drogue.** Un arrêté de police signé en octobre 2026 par le ministre-président Boris Dilliès instaure une interdiction des trottinettes électriques, partagées comme personnelles, dans 19 hotspots du trafic de drogue, dont les abords de la gare du Nord et de la gare du Midi, la porte de Hal et Matongé, selon VRT NWS. Les bourgmestres revoient la liste tous les trois mois.',
        'Si la trottinette s’arrête, poussez-la hors de la zone.',
      ],
    },
    {
      heading: 'Les règles belges en bref, et les pièges bruxellois',
      blocks: [
        'Pour la loi belge, vous êtes assimilé à un cycliste. L’essentiel :',
        {
          table: {
            caption: 'Règles belges de la trottinette électrique en octobre 2026 (amendes en perception immédiate)',
            head: ['Règle', 'Ce qui s’applique'],
            rows: [
              ['Où rouler', 'Piste cyclable, sinon la chaussée ; jamais sur le trottoir en agglomération'],
              ['Passager', 'Interdit : une personne par trottinette'],
              ['Casque', 'Obligatoire depuis le 1er septembre 2026 si la trottinette peut dépasser 20 km/h, donc pas sur une trottinette partagée'],
              ['GSM en main en roulant', '191 €'],
              ['Alcool', 'Moins de 0,5 g/l, comme en voiture ; au-delà, 197 € ou plus'],
            ],
          },
        },
        'Entre le bas de la ville (Bourse, Grand-Place) et le haut (Mont des Arts, place Royale, Sablon), les rues grimpent fort, souvent sur des pavés, et la trottinette peut s’arrêter net dans les Galeries Royales. Traversez les rails de tram à angle droit. Dans le métro, la STIB demande de ne pas rouler dans les couloirs ni sur les quais, et de laisser les trottinettes partagées en surface.',
        '**Nouvel An.** Du 31 décembre 2025 à midi au 1er janvier 2026 à 9 h, toutes les trottinettes, même personnelles, étaient interdites dans toute la Région.',
      ],
    },
    {
      heading: 'Vélos partagés et Villo! : l’alternative à la trottinette',
      blocks: [
        'Les **vélos électriques partagés** de Bolt et de Dott restent après le 31 décembre 2026 : le 3 novembre 2026 au soir, environ 1 900 de chacun étaient libres à la location à ce moment-là, et Bolt en a ajouté 500 début octobre, selon La Libre. Eux aussi se garent en dropzone.',
        '**Villo!**, le réseau de vélos en stations de JCDecaux, compte 360 stations en novembre 2026. Il continue jusqu’en septembre 2028 au plus tard, le temps que la Région prépare un nouveau réseau, avec davantage de vélos électriques.',
        'Une dernière trottinette avant le 1er janvier ? Trouvez la plus proche sur la [carte de Bruxelles](map:be:Bruxelles).',
      ],
    },
    {
      heading: 'Le saviez-vous ?',
      blocks: [
        {
          list: [
            'Les premières trottinettes partagées sont arrivées à Bruxelles en 2018 : Troty fin juin, puis Bird en septembre, à 1 € plus 0,15 € la minute, à peine la moitié du prix à la minute de Bolt aujourd’hui.',
            'Le 1er février 2024, la Région devait passer de sept opérateurs à deux, Bolt et Dott, et d’environ 20 000 trottinettes partagées à 8 000.',
            'Bruxelles n’est pas la première à les bannir : Paris, Madrid et Prague ont déjà retiré les trottinettes partagées de leurs rues.',
            'Écarté quand la Région a limité le nombre d’opérateurs à deux, Lime a saisi le Conseil d’État en 2023 ; en juillet 2026, son recours a fait annuler les licences de Bolt et de Dott.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Les trottinettes partagées sont-elles interdites à Bruxelles ?',
      answer: 'À partir du 1er janvier 2027, oui : le gouvernement bruxellois l’a décidé et le Parlement l’a confirmé. D’ici là, seul Bolt en loue encore, jusqu’au 30 décembre 2026 ; Dott n’en propose plus depuis le 18 décembre ; les vélos électriques partagés et Villo! restent.',
    },
    {
      question: 'Combien coûte une trottinette électrique à Bruxelles ?',
      answer: 'En novembre 2026, Bolt facture 0,99 € pour déverrouiller et 0,31 € la minute. Une course de 10 minutes coûte donc 4,09 €, une de 20 minutes 7,19 €. Le vélo électrique de Bolt, sans frais de déverrouillage et à 0,25 € la minute, revient moins cher.',
    },
    {
      question: 'Comment louer une trottinette électrique à Bruxelles ?',
      answer: 'Téléchargez l’app de Bolt, créez un compte et scannez une fois votre pièce d’identité : il faut avoir 18 ans. Scannez ensuite le QR code de la trottinette, roulez sur la piste cyclable ou la chaussée et terminez la location dans une dropzone. C’est possible jusqu’au 30 décembre 2026, quand Bolt retire ses trottinettes.',
    },
    {
      question: 'Pourrai-je rouler avec ma propre trottinette à Bruxelles en 2027 ?',
      answer: 'Oui, seules les trottinettes partagées disparaissent le 1er janvier 2027. Dès le 1er juin 2027, toute trottinette, la vôtre comprise, sera toutefois limitée à 20 km/h dans la Région bruxelloise.',
    },
    {
      question: 'Le casque est-il obligatoire sur une trottinette partagée à Bruxelles ?',
      answer: 'Non. Depuis le 1er septembre 2026, le casque n’est obligatoire que sur les trottinettes qui peuvent dépasser 20 km/h, et les trottinettes partagées sont bridées à 20 km/h à Bruxelles. Si votre propre trottinette atteint 25 km/h, vous devez en porter un.',
    },
    {
      question: 'Un touriste peut-il louer une trottinette à Bruxelles ?',
      answer: 'Oui, dès 18 ans, avec l’app de Bolt, jusqu’au 30 décembre 2026. Il faut scanner un permis de conduire ou une pièce d’identité officielle. Créez votre compte avant de partir.',
    },
    {
      question: 'Peut-on aller à l’aéroport de Bruxelles en trottinette partagée ?',
      answer: 'Non. Brussels Airport se trouve à Zaventem, hors de la Région bruxelloise et hors de la zone de Bolt : vous ne pourriez pas y terminer la location.',
    },
  ],
  sources: [
    { title: 'L’Avenir : les trottinettes partagées seront interdites à Bruxelles dès le 1er janvier 2027 (11 juin 2026)', url: 'https://www.lavenir.net/actu/discover/2026/06/11/solide-virage-a-bruxelles-les-trottinettes-electriques-partagees-seront-interdites-des-le-1er-janvier-prochain-HJO5KV253VCX3OGTSRSC32LZ2I/' },
    { title: 'The Brussels Times : Brussels to ban shared e-scooters from 2027 (11 juin 2026, en anglais)', url: 'https://www.brusselstimes.com/2185231/brussels-to-ban-shared-e-scooters-from-2027-tbtb' },
    { title: 'BRUZZ : le Conseil d’État annule toutes les licences de trottinettes et de vélos partagés (29 juillet 2026, en néerlandais)', url: 'https://www.bruzz.be/actua/justitie/raad-van-state-vernietigt-vergunning-voor-alle-deelsteps-en-deelfietsen-brussel-2026-07-29' },
    { title: 'The Brussels Times : Everything you need to know about the upcoming e-scooter ban in Brussels (6 août 2026, en anglais)', url: 'https://www.brusselstimes.com/brussels/2259560/what-is-happening-with-e-scooters-in-brussels' },
    { title: 'The Brussels Times : E-scooters allowed to remain on Brussels’ streets until end of 2026 after all (21 août 2026, en anglais)', url: 'https://www.brusselstimes.com/brussels/2282477/e-scooters-to-remain-on-brussels-streets-until-end-of-2026-after-all-tbtb' },
    { title: 'L’Avenir : les trottinettes finalement autorisées le 1er septembre 2026, mais pas pour longtemps (24 août 2026)', url: 'https://www.lavenir.net/regions/bruxelles/2026/08/24/licences-de-cyclopartage-annulees-a-bruxelles-les-trottinettes-finalement-autorisees-le-1er-septembre-2026-mais-pas-pour-longtemps-SQ74DO25VFHYFLJ6P5PD37N23Y/' },
    { title: 'BRUZZ : le Parlement bruxellois approuve le nouveau cadre de la mobilité partagée (20 novembre 2026, en néerlandais)', url: 'https://www.bruzz.be/actua/mobiliteit/brussels-parlement-keurt-nieuw-kader-voor-deelmobiliteit-goed-2026-11-20' },
    { title: 'Nieuwsfiets : le nouveau cadre bruxellois des vélos partagés (24 novembre 2026, en néerlandais)', url: 'https://nieuwsfiets.nu/2026/11/24/brussel-legt-nieuw-kader-voor-deelfietsen-vast/' },
    { title: 'BRUZZ : Dott et Bolt retirent leurs trottinettes de Bruxelles le 30 décembre (15 décembre 2026, en néerlandais)', url: 'https://www.bruzz.be/actua/mobiliteit/dott-haalt-op-30-december-deelsteps-weg-uit-brussel-2026-12-15' },
    { title: 'La Libre : Bolt prépare déjà l’après-trottinette à Bruxelles (6 octobre 2026)', url: 'https://www.lalibre.be/economie/entreprises-startup/2026/10/06/bolt-prepare-deja-lapres-trottinette-a-bruxelles-F2OGCLOIUBHITDRHIAMV5W5A6U/' },
    { title: 'The Brussels Times : Mandatory ID checks for e-scooter users in Brussels from now on (4 décembre 2025, en anglais)', url: 'https://www.brusselstimes.com/1865985/mandatory-id-checks-for-e-scooter-users-in-brussels-from-now-on' },
    { title: 'The Brussels Times : Helmet requirement for e-scooters in Belgium takes effect (1er septembre 2026, en anglais)', url: 'https://www.brusselstimes.com/belgium/2296512/helmet-requirement-for-e-scooters-in-belgium-takes-effect' },
    { title: 'Arrêté du gouvernement de la Région de Bruxelles-Capitale du 13 juillet 2023 sur les véhicules partagés (sur wegcode.be, en néerlandais)', url: 'https://www.wegcode.be/nl/regelgeving/2023043869~u3gajpiwqf' },
    { title: 'wegcode.be : ce que le nouveau code de la route change pour les trottinettes (en néerlandais)', url: 'https://www.wegcode.be/nl/code-van-de-openbare-weg/wat-verandert-er-voor-jou/wat-verandert-er-voor-steppers' },
    { title: 'wegcode.be : calendrier du nouveau code de la route, en vigueur le 1er juin 2027 (en néerlandais)', url: 'https://www.wegcode.be/nl/code-van-de-openbare-weg/tijdlijn' },
    { title: 'Bruxelles Mobilité : Des règles plus strictes pour les trottinettes à Bruxelles (1er juillet 2022)', url: 'https://mobilite-mobiliteit-brussels.prezly.com/des-regles-plus-strictes-pour-les-trottinettes-a-bruxelles' },
    { title: 'Ville de Bruxelles, données ouvertes : dropzones pour véhicules partagés en free-floating', url: 'https://opendata.bruxelles.be/explore/assets/dropzones-vbx/' },
    { title: 'Bolt : Conditions applicables aux véhicules électriques en Belgique (à partir du 1er décembre 2026)', url: 'https://bolt.eu/fr-be/legal/micromobility/new-terms-for-e-vehicles/' },
    { title: 'Dott : Conditions générales Belgique (23 septembre 2025)', url: 'https://ridedott.com/fr/conditions-generales/belgique/' },
    { title: 'Dott : documents d’identité acceptés à Bruxelles (en anglais)', url: 'https://help.ridedott.com/en/articles/187' },
    { title: 'Bolt : données ouvertes GBFS pour Bruxelles (tarifs, zones, vélos)', url: 'https://mds.bolt.eu/gbfs/3/336/gbfs' },
    { title: 'Dott : données ouvertes GBFS pour Bruxelles (tarifs, zones, vélos)', url: 'https://gbfs.api.ridedott.com/public/v2/brussels/gbfs.json' },
    { title: 'Villo! (JCDecaux) : liste des stations, données ouvertes', url: 'https://api.cyclocity.fr/contracts/bruxelles/gbfs/v2/station_information.json' },
    { title: 'Paris Match Belgique : pourquoi il sera interdit de circuler en trottinette durant le Nouvel An à Bruxelles (19 décembre 2025)', url: 'https://www.parismatch.be/actualites/societe/2025/12/19/pourquoi-il-sera-interdit-de-circuler-en-trottinette-durant-le-nouvel-an-a-bruxelles-PUFB2VP5KNHQBIOJFZSNIRZBEQ/' },
    { title: 'VRT NWS : interdiction des trottinettes dans des hotspots et couvre-feu possible à Bruxelles (21 octobre 2026, en néerlandais)', url: 'https://www.vrt.be/vrtnws/nl/2026/10/21/plan-voor-aanpak-drugsgeweld-brussels-gewest/' },
    { title: 'VRT NWS : Thousands of share scooters to disappear from the Brussels streetscape (23 janvier 2024, en anglais)', url: 'https://www.vrt.be/vrtnws/en/2024/01/23/brussels-scooters-drop-zones-limit-dott-lime-tier-poppy/' },
    { title: 'La DH : Les trottinettes électriques partagées arrivent en force à Bruxelles (19 septembre 2018)', url: 'https://www.dhnet.be/regions/bruxelles/2018/09/19/les-trottinettes-electriques-partagees-arrivent-en-force-a-bruxelles-CGZGHXILRFF2LJE3C2HNIUJ5WA/' },
  ],
};

export default guide;
