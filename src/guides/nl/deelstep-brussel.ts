import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'nl',
  slug: 'deelstep-brussel',
  topic: 'brussels',
  name: 'Deelsteps in Brussel',
  title: 'Deelstep Brussel 2027: verboden, wat huur je in de plaats?',
  description: 'Deelstep in Brussel: huren kan niet meer, want deelsteps zijn verboden vanaf 1 januari 2027. Prijzen van deelfietsen, dropzones en regels voor je eigen step.',
  headline: 'Deelstep Brussel: verboden vanaf 1 januari 2027, en wat je in de plaats huurt',
  lede: 'Een deelstep huren in Brussel kan niet meer: het gewest verbiedt deelsteps vanaf 1 januari 2027, en Bolt en Dott, de laatste twee aanbieders, hebben de hunne weggehaald. In de plaats huur je een elektrische deelfiets: € 0,25 per minuut bij Bolt en € 0,32 bij Voi, allebei zonder ontgrendelprijs, of € 1 plus € 0,32 per minuut bij Dott (tarieven van 31 december 2026). Je rit eindigt in een dropzone. Je eigen elektrische step blijft toegelaten, maar mag vanaf 1 juni 2027 nergens in het gewest sneller dan 20 km/u.',
  published: '2026-10-12',
  updated: '2026-12-31',
  city: 'be:Bruxelles',
  sections: [
    {
      heading: 'Kan je nog een deelstep huren in Brussel?',
      blocks: [
        'Nee. Vanaf **1 januari 2027** huur je nergens in het Brussels Hoofdstedelijk Gewest nog een deelstep. **Dott** verhuurt er sinds 18 december 2026 geen meer, en **Bolt**, de laatste aanbieder, haalde de zijne eind december weg: in zijn open data stonden er op de ochtend van 31 december nog 3, tegenover zo’n 2400 tien dagen eerder.',
        { note: 'Alleen deelsteps zijn verboden. Deelfietsen blijven, en je eigen elektrische step ook.' },
        'De apps van Bolt en Dott verhuren in Brussel nog wel elektrische fietsen, en in andere Belgische steden ook steps: Bolt in [Antwerpen](guide:antwerp), Dott in [Charleroi](map:be:Charleroi) en [Luik](map:be:Liège).',
      ],
    },
    {
      heading: 'Wat huur je in de plaats? Deelfietsen van Bolt, Voi en Dott, en Villo!',
      blocks: [
        '**Bolt**, **Voi** en **Dott** verhuren in het gewest elektrische fietsen zonder vaste stations. Op de ochtend van 31 december 2026 waren er ongeveer 2100 van Voi, 1900 van Dott en 1550 van Bolt vrij. Op de [kaart van Brussel](map:be:Bruxelles) zie je ze als je Deelfietsen kiest.',
        {
          table: {
            caption: 'Elektrische deelfietsen in Brussel: tarieven op 31 december 2026',
            head: ['Aanbieder', 'Ontgrendelen', 'Per minuut', '10 minuten', '20 minuten'],
            rows: [
              ['Bolt', 'Gratis', '€ 0,25', '€ 2,50', '€ 5,00'],
              ['Voi', 'Gratis', '€ 0,32', '€ 3,20', '€ 6,40'],
              ['Dott', '€ 1,00', '€ 0,32', '€ 4,20', '€ 7,40'],
            ],
          },
        },
        'Wat passen en abonnementen kosten, zie je alleen in de apps, net als de eindprijs. Bolt en Dott verhuren in België pas vanaf 18 jaar.',
        '**Villo!**, het fietsdeelsysteem met stations van JCDecaux, telt 360 stations. Het blijft tot uiterlijk september 2028, terwijl het gewest een nieuw netwerk voorbereidt, met meer elektrische fietsen.',
        '**Er komen deelfietsen bij.** Tot 1 mei 2028 mag elke aanbieder die aan de voorwaarden voldoet er tot 2500 zetten. Lime zei in december 2026 aan BRUZZ dat het tegen januari met deelfietsen wil terugkeren, zodra het gewest daarmee instemt. Daarna komen er via een aanbesteding vergunningen voor twee of drie aanbieders, met elk 4000 tot 8000 fietsen.',
      ],
    },
    {
      heading: 'Dropzones: waar parkeer je een deelfiets in Brussel?',
      blocks: [
        'Sinds **1 februari 2024** beëindig je een rit met een deelvoertuig, ook met een deelfiets, alleen in een **dropzone**. Daarbuiten kan je hem niet vergrendelen, en zolang je rit loopt, betaal je.',
        'Een dropzone is een geschilderd vak of een zone die alleen in de app bestaat. Op het grondgebied van de Stad Brussel zijn er 400, waarvan 226 in de Vijfhoek. Zoek de dichtstbijzijnde in de app voor je aankomt, en zet de fiets rechtop.',
        'In voetgangerszones, en in parken waar je mag fietsen, helpt de motor van een deelfiets je maar tot 8 km/u. Op dagen met betogingen kan het gewest het centrum laten leegmaken: van 22 tot 24 oktober 2026 kon je in de Vijfhoek geen rit beëindigen.',
        'Fout parkeren kost geld, bovenop een eventuele boete:',
        {
          table: {
            caption: 'Wat Bolt en Dott aanrekenen voor fout parkeren in België, voor fietsen en steps',
            head: ['Aanbieder', 'Wat je kan betalen'],
            rows: [
              ['Bolt (voorwaarden vanaf 1 december 2026)', '€ 20 automatisch buiten een toegelaten parkeerplaats; tot € 100 om het voertuig op te halen, tot € 120 om het te zoeken, tot € 500 als het na 48 uur niet terug is; boetes doorgerekend, plus tot € 30 kosten'],
              ['Dott (voorwaarden van 23 september 2025)', 'Tot € 300 om een fout geparkeerd voertuig op te halen; € 50 per inbreuk op de voorwaarden; boetes doorgerekend, plus € 50 kosten'],
            ],
          },
        },
      ],
    },
    {
      heading: 'Waarom heeft Brussel de deelsteps verboden?',
      blocks: [
        'Op 11 juni 2026 besliste de Brusselse regering dat er na 2026 geen vergunningen meer komen voor deelsteps. Ze wees op 666 gewonden bij stepongevallen in het gewest in 2025 (alle steps samen, 26% meer dan het jaar voordien), op slordig geparkeerde steps en op criminaliteit: volgens de Brusselse procureur des Konings waren deelsteps het voorbije jaar gebruikt bij 25 schietpartijen.',
        'Op 29 juli 2026 vernietigde de Raad van State, na een beroep van Lime, alle Brusselse vergunningen voor deelsteps en deelfietsen, ook die van Bolt en Dott. Het gewest vroeg eerst om alles tegen 1 september van straat te halen, maar kondigde op 21 augustus een overgangsregeling aan: de deelsteps mochten blijven tot 31 december. Het Brussels Parlement bevestigde het verbod in de ordonnantie die het op 20 november 2026 goedkeurde.',
        'Dott verzette zich tot het einde, met een petitie die online 1786 handtekeningen kreeg. In december waarschuwde het dat het aantal ongevallen misschien niet daalt: in Antwerpen telt de politie volgens Dott vijf ongevallen met een privéstep voor één met een deelstep. Mobiliteitsminister Elke Van den Brandt zei op 29 december dat het risico op een zwaar ongeval op een step tot tien keer groter is dan op een fiets.',
      ],
    },
    {
      heading: 'Je eigen step in Brussel: welke regels gelden?',
      blocks: [
        'Privésteps zijn een federale bevoegdheid, dus het Brusselse verbod geldt er niet voor. Dit zijn de belangrijkste regels:',
        {
          list: [
            'je bent minstens **16 jaar**, en je step kan niet sneller dan 25 km/u;',
            'fietspad als er een is, anders de rijbaan, en **nooit het voetpad** binnen de bebouwde kom;',
            'één persoon per step;',
            'een helm sinds 1 september 2026 als je step sneller kan dan 20 km/u;',
            'geen gsm in de hand tijdens het rijden: € 191;',
            'minder dan 0,5 promille alcohol, zoals in de auto; daarboven betaal je minstens € 197;',
            'vanaf **1 juni 2027** hooguit **20 km/u** in het hele Brussels Gewest.',
          ],
        },
        '**De voetgangerszone** in het centrum omvat de Anspachlaan, de Beurs, de Grote Markt en de straten errond. Je rijdt er stapvoets en geeft voorrang aan voetgangers, anders riskeer je € 191.',
        '**Drugshotspots.** Een politiebesluit dat minister-president Boris Dilliès in oktober 2026 ondertekende, verbiedt elektrische steps, ook je eigen, in 19 hotspots van drugshandel, onder meer rond het Noordstation en het Zuidstation, de Hallepoort en Matongé, meldde VRT NWS. De burgemeesters bekijken de lijst om de drie maanden opnieuw.',
        '**Oudejaarsnacht.** Van 31 december 2026 om 12 uur ’s middags tot 1 januari 2027 om 9 uur was elke elektrische step verboden in het hele gewest, ook je eigen, net als een jaar eerder. De boete ging van € 200 tot € 20.000.',
        'Tussen de benedenstad (Beurs, Grote Markt) en de bovenstad (Kunstberg, Koningsplein, Zavel) gaat het steil bergop, vaak over kasseien. Tramsporen steek je zo haaks mogelijk over. In de metro vraagt de MIVB om niet te steppen in de gangen en op de perrons.',
        'Alle details en boetes staan in [de regels voor de elektrische step in België](guide:belgian-rules).',
      ],
    },
    {
      heading: 'Wist je dat?',
      blocks: [
        {
          list: [
            'Deelsteps reden 3108 dagen in Brussel, telde de RTBF: Troty zette de eerste 50 op 29 juni 2018 op straat. In september volgde Bird, voor € 1 plus € 0,15 per minuut, minder dan de helft van wat Bolt op het einde per minuut vroeg.',
            'In 2025, hun laatste volledige jaar, waren ze goed voor 10 miljoen ritten, zo’n 27.500 per dag en 1 miljoen meer dan in 2024, meldde BRUZZ.',
            'Brussel is niet de eerste stad die ze weert: Parijs, Madrid en Praag haalden de deelsteps al van straat.',
            'Lime viel uit de boot toen het gewest het aantal aanbieders tot twee beperkte en stapte in 2023 naar de Raad van State; in juli 2026 deed dat beroep de vergunningen van Bolt en Dott sneuvelen.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Zijn deelsteps verboden in Brussel?',
      answer: 'Ja, vanaf 1 januari 2027: de Brusselse regering besliste het in juni 2026 en het parlement bevestigde het in november. Bolt en Dott hebben hun steps weggehaald. Elektrische deelfietsen en Villo! blijven.',
    },
    {
      question: 'Mag ik nog met mijn eigen elektrische step rijden in Brussel?',
      answer: 'Ja, alleen deelsteps zijn verboden. Vanaf 1 juni 2027 mag elke step in het Brussels Gewest wel hooguit 20 km/u rijden, ook die van jou.',
    },
    {
      question: 'Wat huur je in Brussel in de plaats van een deelstep?',
      answer: 'Een elektrische deelfiets van Bolt, Voi of Dott, in de app van de aanbieder; bij Bolt en Dott moet je 18 zijn. Een kwartier kost € 3,75 bij Bolt, € 4,80 bij Voi en € 5,80 bij Dott, volgens de tarieven van 31 december 2026. Je rit eindigt in een dropzone.',
    },
    {
      question: 'Welke deelfiets is het goedkoopst in Brussel?',
      answer: 'Van de elektrische fietsen zonder stations is dat Bolt, volgens de tarieven van 31 december 2026: € 2,50 voor 10 minuten, tegenover € 3,20 bij Voi en € 4,20 bij Dott. De eindprijs zie je in de app, en met een pas kan de volgorde veranderen.',
    },
    {
      question: 'Is een helm verplicht op een elektrische step in Brussel?',
      answer: 'Ja, als je step sneller kan dan 20 km/u: dat geldt sinds 1 september 2026 in heel België.',
    },
  ],
  sources: [
    { title: 'Brussels Hoofdstedelijk Gewest: Geen deelsteps meer in Brussel vanaf 1 januari 2027 (22 december 2026)', url: 'https://be.brussels/nl/transport-mobiliteit/geen-deelsteps-meer-brussel-vanaf-1-januari-2027' },
    { title: 'BRUZZ: Wat verandert er voor de Brusselaar in 2027? (27 december 2026)', url: 'https://www.bruzz.be/actua/samenleving/wat-verandert-er-voor-de-brusselaar-2027-2026-12-27' },
    { title: 'BRUZZ: Dott en Bolt halen op 30 december deelsteps weg uit Brussel (15 december 2026)', url: 'https://www.bruzz.be/actua/mobiliteit/dott-haalt-op-30-december-deelsteps-weg-uit-brussel-2026-12-15' },
    { title: 'La Libre: De deelsteps in Brussel, het is voorbij (29 december 2026, in het Frans)', url: 'https://www.lalibre.be/regions/bruxelles/2026/12/29/les-trottinettes-partagees-a-bruxelles-cest-fini-le-gouvernement-devait-agir-TPVZAXGGLBFMRDELRJAW5EEWRI/' },
    { title: 'RTBF: Acht jaar deelsteps in Brussel (30 december 2026, in het Frans)', url: 'https://www.rtbf.be/article/les-trottinettes-partagees-disparaissent-des-rues-de-la-region-bruxelloise-le-1er-janvier-retour-sur-une-saga-de-huit-ans-11834989' },
    { title: 'Bruxelles Today: Elektrische steps verboden op oudejaarsnacht (24 december 2026, in het Frans)', url: 'https://www.bruxellestoday.be/actualite/nouvel-an-bruxelles-trottinettes-interdites1.html' },
    { title: 'VRT NWS: Na Parijs en Madrid volgt nu ook Brussel: deelsteps verdwijnen volgend jaar uit het straatbeeld (11 juni 2026)', url: 'https://www.vrt.be/vrtnws/nl/2026/06/11/brussel-verbiedt-deelsteps-vanaf-2027/' },
    { title: 'BRUZZ: Raad van State vernietigt vergunning voor alle deelsteps en deelfietsen in Brussel (29 juli 2026)', url: 'https://www.bruzz.be/actua/justitie/raad-van-state-vernietigt-vergunning-voor-alle-deelsteps-en-deelfietsen-brussel-2026-07-29' },
    { title: 'BRUZZ: Deelfietsen blijven beschikbaar na 1 september, Brussel heeft overgangsregeling klaar (21 augustus 2026)', url: 'https://www.bruzz.be/actua/mobiliteit/deelfietsen-blijven-beschikbaar-na-1-september-brussel-heeft-overgangsregeling-klaar-2026-08-21' },
    { title: 'BRUZZ: Brussels Parlement keurt nieuw kader voor deelmobiliteit goed (20 november 2026)', url: 'https://www.bruzz.be/actua/mobiliteit/brussels-parlement-keurt-nieuw-kader-voor-deelmobiliteit-goed-2026-11-20' },
    { title: 'Nieuwsfiets: Brussel legt nieuw kader voor deelfietsen vast (24 november 2026)', url: 'https://nieuwsfiets.nu/2026/11/24/brussel-legt-nieuw-kader-voor-deelfietsen-vast/' },
    { title: 'democratie.brussels: Petitie om de deelsteps in Brussel te behouden', url: 'https://democratie.brussels/initiatives/i-271?locale=nl' },
    { title: 'BRUZZ: Opnieuw stepverbod in stadscentrum vanwege aangekondigd scholierenprotest (22 oktober 2026)', url: 'https://www.bruzz.be/actua/mobiliteit/opnieuw-stepverbod-stadscentrum-vanwege-aangekondigd-scholierenprotest-2026-10-22' },
    { title: 'The Brussels Times: Helmet requirement for e-scooters in Belgium takes effect (1 september 2026, in het Engels)', url: 'https://www.brusselstimes.com/belgium/2296512/helmet-requirement-for-e-scooters-in-belgium-takes-effect' },
    { title: 'VRT NWS: Verbod op steps in hotspots en mogelijkheid tot avondklok in Brussel (21 oktober 2026)', url: 'https://www.vrt.be/vrtnws/nl/2026/10/21/plan-voor-aanpak-drugsgeweld-brussels-gewest/' },
    { title: 'VRT NWS (BRUZZ): Duizenden deelsteps verdwijnen uit Brusselse straatbeeld (23 januari 2024)', url: 'https://www.vrt.be/vrtnws/nl/2024/01/23/duizenden-deelsteps-verdwijnen-uit-brusselse-straatbeeld/' },
    { title: 'Wegcode.be: Besluit van de Brusselse regering van 13 juli 2023 over deelvoertuigen', url: 'https://www.wegcode.be/nl/regelgeving/2023043869~u3gajpiwqf' },
    { title: 'Brussel Mobiliteit: Strengere regels voor steps in Brussel (1 juli 2022)', url: 'https://mobilite-mobiliteit-brussels.prezly.com/strengere-regels-voor-steps-in-brussel' },
    { title: 'Wegcode.be: Code van de openbare weg, wat verandert er voor steppers', url: 'https://www.wegcode.be/nl/code-van-de-openbare-weg/wat-verandert-er-voor-jou/wat-verandert-er-voor-steppers' },
    { title: 'Stad Brussel, open data: dropzones voor deelvoertuigen', url: 'https://opendata.bruxelles.be/explore/assets/dropzones-vbx/' },
    { title: 'Bolt: Algemene voorwaarden Bolt Electric Vehicles in België (vanaf 1 december 2026)', url: 'https://bolt.eu/nl-be/legal/micromobility/new-terms-for-e-vehicles/' },
    { title: 'Dott: Algemene voorwaarden België (23 september 2025)', url: 'https://ridedott.com/nl/algemene-voorwaarden/belgie/' },
    { title: 'Bolt: open GBFS-data voor Brussel (tarieven, fietsen)', url: 'https://mds.bolt.eu/gbfs/3/336/gbfs' },
    { title: 'Voi: open GBFS-data voor Brussel (tarieven, fietsen)', url: 'https://api.voiapp.io/gbfs/be/7a4cb689-a2ee-409d-a5fe-49d2e8d50717/v2/253/gbfs.json' },
    { title: 'Dott: open GBFS-data voor Brussel (tarieven, fietsen)', url: 'https://gbfs.api.ridedott.com/public/v2/brussels/gbfs.json' },
    { title: 'Villo! (JCDecaux): lijst van de stations, open data', url: 'https://api.cyclocity.fr/contracts/bruxelles/gbfs/v2/station_information.json' },
    { title: 'La DH: De deelsteps rukken massaal op in Brussel (19 september 2018, in het Frans)', url: 'https://www.dhnet.be/regions/bruxelles/2018/09/19/les-trottinettes-electriques-partagees-arrivent-en-force-a-bruxelles-CGZGHXILRFF2LJE3C2HNIUJ5WA/' },
  ],
};

export default guide;
