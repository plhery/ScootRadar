import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'is',
  slug: 'leigja-rafskutu',
  topic: 'how-to-rent',
  name: 'Leigja rafskútu, skref fyrir skref',
  title: 'Leigja rafskútu: skref fyrir skref, verð og aldur (2026)',
  description: 'Leigja rafskútu á Íslandi, skref fyrir skref: appið, 18 ára aldurstakmark Hopp, verð og passar, heimild á korti, myndin í lok ferðar, slys og vetur.',
  headline: 'Hvernig á að leigja rafskútu (rafhlaupahjól): frá appinu þar til ferðinni lýkur',
  lede: 'Til að leigja rafskútu sækirðu Hopp-appið, skráir þig með símanúmeri, Apple ID eða Google og bætir við greiðslukorti. Svo skannarðu QR-kóðann á stýrinu og ferð af stað, og í lok ferðar leggurðu skútunni þar sem appið leyfir og tekur mynd af henni. Hopp leigir aðeins þeim sem eru orðnir 18 ára, þótt lögin leyfi 13 ára börnum að keyra rafskútu. Ferðin kostar 115 kr. í upphafsgjald og 45 kr. á mínútu (verð í nóvember 2026), svo tíu mínútur kosta 565 kr.',
  published: '2026-10-13',
  updated: '2026-12-08',
  sections: [
    {
      heading: 'Hvernig leigi ég rafskútu? Skref fyrir skref',
      blocks: [
        'Hér er fjallað um rafskútuleigu í appi, þar sem þú borgar fyrir hverja mínútu, ekki um klukkutímaleigu ferðaþjónustufyrirtækja. Hopp, íslenskt fyrirtæki sem hefur leigt út rafskútur frá 2019, er með þær á höfuðborgarsvæðinu og í bæjum víða um land. Skrefin hjá Hopp eru þessi:',
        {
          steps: [
            '**Sæktu Hopp-appið og skráðu þig** með Apple ID, Google-aðgangi eða símanúmeri, sem þú staðfestir með PIN-númeri úr smáskilaboðum.',
            '**Bættu við greiðsluleið:** debet- eða kreditkorti, Apple Pay eða Google Pay. Kortið er staðfest með 3-D Secure.',
            '**Finndu skútu á kortinu í appinu**, og taktu hana frá ef þú vilt vera viss um að ná henni.',
            '**Ýttu á „Hoppa“ og skannaðu QR-kóðann** á stýrinu. Ef hann skannast ekki slærðu inn númerið sem stendur á skútunni.',
            '**Skoðaðu skútuna áður en þú ferð af stað:** bremsur, dekk og ljós. Sé eitthvað bilað tilkynnirðu það í appinu og velur aðra skútu.',
            '**Vertu einn á skútunni**, með báðar hendur á stýrinu, og fylgdu umferðarreglunum. Skútan kemst í 25 km/klst., en í „Cruising mode“, sem þú kveikir á í appinu, fer hún ekki yfir 15 km/klst.',
            '**Leggðu skútunni þar sem það er leyfilegt, ljúktu ferðinni og taktu mynd** af skútunni. Þú borgar þar til appið staðfestir að ferðinni sé lokið.',
            '**Skoðaðu kvittunina.** Heimildin sem Hopp tók á kortinu losnar um leið og ferðinni lýkur.',
          ],
        },
        'Bolt opnaði rafskútuleigu í Reykjavík 9. ágúst 2024 með 800 rafskútum, og 25. október 2026 voru um 850 rafskútur frá Bolt lausar á höfuðborgarsvæðinu, samkvæmt síðustu talningu. Zolo, sem einnig var í Reykjavík, hætti starfsemi í byrjun árs 2025.',
      ],
    },
    {
      heading: 'Hvað þarftu til að leigja rafskútu? Aldurstakmark Hopp, skilríki og greiðsla',
      blocks: [
        'Þú þarft snjallsíma með netsambandi og leið til að borga. Hjá Hopp gildir þetta:',
        {
          table: {
            caption: 'Það sem Hopp krefst á Íslandi, samkvæmt skilmálum og hjálparsíðum í október 2026',
            head: ['Atriði', 'Hjá Hopp', 'Gott að vita'],
            rows: [
              ['Aldur', '18 ára og eldri', 'Lögin miða við 13 ára aldur, og yngri en 16 ára verða að nota hjálm'],
              ['Skilríki', 'Engin fyrir rafskútur', 'Ökuskírteini þarf aðeins að staðfesta fyrir deilibíla Hopp'],
              ['Aðgangur', 'Símanúmer, Apple ID eða Google', 'Einn notandi á hvert símanúmer'],
              ['Greiðsla', 'Debet- og kreditkort, Apple Pay, Google Pay, Hopp-kort og fyrirtækjareikningar', 'Hopp-kort eru gjafakort og fyrirframgreidd kort'],
              ['Heimild á korti', 'Um 800 kr.', 'Losnar strax eftir ferðina, en hjá bankanum getur það tekið nokkra daga'],
            ],
          },
        },
        'Í skilmálum Hopp stendur að notandinn skuli vera 18 ára eða eldri, og á öryggissíðu sinni ráðleggur Hopp yngra fólki að bíða þar til það nær þeim aldri. Hvað lögin segja um aldur, hjálm og hvar má keyra lestu í [reglunum um rafskútur á Íslandi](guide:icelandic-rules).',
        'Bolt krefst líka 18 ára aldurs í íslenskum skilmálum sínum og getur beðið um mynd af ökuskírteini eða öðrum skilríkjum.',
      ],
    },
    {
      heading: 'Hvað kostar Hopp-hjól? Verð, passar og HoppKlipp',
      blocks: [
        'Hjá Hopp borgarðu 115 kr. í upphafsgjald og 45 kr. fyrir hverja mínútu ferðarinnar, líka þegar þú stendur kyrr. Þetta var verðið í nóvember 2026, jafnt á höfuðborgarsvæðinu sem á Akureyri og Selfossi. Endanlegt verð sérðu í appinu.',
        {
          table: {
            caption: 'Hvað ferð með Hopp kostar, í nóvember 2026',
            head: ['Lengd ferðar', 'Upphafsgjald', 'Mínútugjald', 'Samtals'],
            rows: [
              ['5 mínútur', '115 kr.', '225 kr.', '340 kr.'],
              ['10 mínútur', '115 kr.', '450 kr.', '565 kr.'],
              ['15 mínútur', '115 kr.', '675 kr.', '790 kr.'],
              ['20 mínútur', '115 kr.', '900 kr.', '1.015 kr.'],
              ['30 mínútur', '115 kr.', '1.350 kr.', '1.465 kr.'],
            ],
          },
        },
        '**Hopp passar** fella niður upphafsgjaldið og lækka mínútuverðið, en þeir eru seldir í appinu og verðið sést aðeins þar. Passi gildir eingöngu á svæðinu þar sem hann var keyptur, mínútur sem skúta er tekin frá eða á pásu dragast af honum, og í hópferð gildir hann aðeins fyrir fyrstu skútuna. Greiðslukort þarf samt.',
        '**HoppKlipp hjá Nova** kostaði 1.990 kr. í nóvember 2026 fyrir fimm ferðir, 15 mínútur hver, eða 398 kr. ferðin, án upphafsgjalds. Venjuleg 15 mínútna ferð kostar 790 kr., svo með klippinu borgarðu um helming. Klippin gilda í mánuð, endurnýjast samhliða farsímaþjónustunni og virðast því ætluð viðskiptavinum Nova.',
      ],
    },
    {
      heading: 'Get ég tekið frá rafskútu, sett ferð á pásu eða leigt fleiri en eina?',
      blocks: [
        'Já, allt þrennt, og upphæðirnar sérðu í appinu:',
        {
          list: [
            '**Taka frá:** skútan bíður þín meðan þú gengur að henni. Í sumum tilvikum kostar það.',
            '**Pása:** ef þú stígur af í smástund heldurðu skútunni. Pásan kostar líka, en minna á mínútu en aksturinn. Hve löng hún má vera fer eftir staðnum, og þegar tíminn er úti lýkur ferðinni sjálfkrafa.',
            '**Hópferð:** allt að fjórar skútur á einum aðgangi, þar sem hópferðir eru leyfðar. Þú borgar fyrir þær allar og berð ábyrgð á þeim öllum.',
          ],
        },
        'Hopp leyfir aðeins einn á hverri skútu, svo ef þið eruð tvö er hópferð rétta leiðin. Ljúktu ferðinni þegar þú ferð frá skútunni, því þú borgar þar til henni lýkur, líka á pásu.',
      ],
    },
    {
      heading: 'Hvar má leggja rafskútu? Svæðin, myndin og gjöldin',
      blocks: [
        'Litirnir á korti Hopp-appsins segja hvað má hvar:',
        {
          list: [
            '**Gul svæði:** skútan hægir á sér, yfirleitt í 15 km/klst. en stundum niður í 6 km/klst.',
            '**Rauð svæði:** þar er bannað að keyra. Skútan hægir á sér niður í 5–8 km/klst., ekki er hægt að ljúka ferðinni þar, og þú færð sekt ef þú skilur skútuna eftir.',
            '**Hvít svæði:** þar má keyra en ekki leggja, svo ferðinni verður ekki lokið þar.',
            '**Græn svæði og blá „%“-merki (HoppSpot):** afsláttur ef þú leggur þar. Rautt P merkir stæði sem þú verður að nota og blátt P stæði sem best er að enda ferðina á.',
            '**Blátt svæði:** það rammar inn þjónustusvæðið og er utan þess. Farirðu þangað stöðvast skútan og ferðinni lýkur sjálfkrafa eftir stutta stund.',
          ],
        },
        'Í Reykjavík gilda að auki verklagsreglur borgarinnar frá 4. febrúar 2026: leigufyrirtækin verða að takmarka hraðann við 10 km/klst. á grunnskólalóðum og í göngugötum, og notendur skulu senda inn mynd eftir hverja ferð. Vorið 2026 voru níu safnstæði fyrir rafskútur á borgarlandi, og 6. maí samþykkti borgin ný og endurgerð stæði, til dæmis á Lækjartorgi og við Hlemm. Þeim sem leggja þar á að umbuna, svo sem með afslætti. Í Kópavogi var í júní 2024 tekinn upp afsláttur á merktum sleppisvæðum við biðstöðvar Strætó. Meira um borgina er í [leiðarvísinum um rafskútur í Reykjavík](guide:reykjavik).',
        'Í lok ferðar biður appið um mynd af skútunni. Leggðu henni uppréttri þar sem hún er ekki fyrir neinum: ekki á miðri gangstétt, á skábraut, við inngang eða á gangbraut. Þetta eru gjöldin ef illa fer:',
        {
          table: {
            caption: 'Gjöld samkvæmt skilmálum og hjálparsíðum Hopp í nóvember 2026',
            head: ['Tilvik', 'Gjald'],
            rows: [
              ['Engin mynd í lok ferðar', '30 evrur'],
              ['Skúta skilin eftir utan þjónustusvæðis, innan 20 km', '50 evrur'],
              ['Skúta skilin eftir lengra í burtu eða á einkalandi', 'Allt að 500 evrur'],
              ['Skúta skilin eftir á rauðu svæði', 'Sekt'],
              ['Skemmdir á skútunni', 'Allt að 2.000 evrur'],
            ],
          },
        },
        'Gjöldin eru í evrum eða sambærilegri upphæð í krónum. Sektir lögreglunnar fyrir umferðarlagabrot koma til viðbótar; Samgöngustofa nefnir 20.000 kr.',
      ],
    },
    {
      heading: 'Eftir slys: 112, Hopp og tryggingar',
      blocks: [
        {
          steps: [
            'Komdu þér og öðrum úr hættu og hringdu í 112 ef einhver er slasaður.',
            'Ef einhver slasast eða eignir skemmast er það á þína ábyrgð að kalla til lögreglu, samkvæmt skilmálum Hopp.',
            'Fáðu nöfn og símanúmer annarra sem eiga í hlut og taktu myndir af vettvangi, númeri skútunnar og skemmdum.',
            'Tilkynntu Hopp um slysið strax, í spjallinu í appinu eða í síma 788 9988. Síminn er opinn virka daga kl. 9–18 og laugardaga kl. 10–16, en lokað er á sunnudögum.',
          ],
        },
        'Engin tryggingaskylda er á rafskútum. Í skilmálum Hopp segir að á meðan svo sé beri notandinn alltaf ábyrgð á tjóni á eignum annarra og á líkamstjóni, og skemmdir á skútunni sjálfri geta kostað allt að 2.000 evrur.',
        {
          note: '**Gerðu ekki ráð fyrir að leigan tryggi þig.** Spurðu tryggingafélagið þitt hvort heimilis- eða fjölskyldutryggingin nái yfir akstur á rafskútu; Sjóvá segir að rafskútur geti fallið undir slíkar tryggingar.',
        },
      ],
    },
    {
      heading: 'Rafskútur á veturna og á nóttunni',
      blocks: [
        'Hopp heldur úti rafskútum allt árið á höfuðborgarsvæðinu en hefur minnkað þjónustusvæðið á veturna. Veturinn 2023–2024 fóru allar vetrarskútur Hopp á nagladekk, og samkvæmt akureyri.net (janúar 2026) hafa þau reynst vel í Reykjavík. Á Akureyri hafa skúturnar verið teknar af götunum í byrjun nóvember og settar út aftur í apríl, en veturinn 2025–2026 var reynt að hafa þar um 50 skútur á nagladekkjum.',
        'Samkvæmt skilmálum Hopp áttu að haga akstrinum eftir aðstæðum, til dæmis í hálku, og skilmálar Bolt banna akstur í snjókomu, hagléli, hálku og slyddu.',
        'Engin næturlokun er á rafskútuleigu, hvorki í lögum né í reglum Reykjavíkur, þótt borgin megi takmarka leigu eftir tíma. Hopp bannar hins vegar akstur eftir að þú hefur drukkið áfengi, en lögin miða við 0,5‰.',
      ],
    },
    {
      heading: 'Að leigja rafskútu erlendis með Hopp-appinu',
      blocks: [
        'Hopp er íslenskt, en sérleyfishafar reka vörumerkið víða um heim. Fyrsta sérleyfið utan Íslands var opnað í Orihuela Costa á Spáni sumarið 2020, og Hopp Reykjavík segir vörumerkið nú vera í 70 borgum í 17 löndum. Íslenski aðgangurinn virkar því til dæmis á Tenerife og á Costa Blanca, en þar gerirðu samning við sérleyfishafann á staðnum og borgar í evrum:',
        {
          list: [
            'Í nóvember 2026 kostaði ferð hjá Hopp 0,95 evrur í upphafsgjald og 0,25 evrur á mínútu á suðurhluta Tenerife og í Jávea og Dénia, en 0,99 evrur og 0,33 evrur á mínútu í Torrevieja og Pilar de la Horadada.',
            'Heimildin á kortinu er þar yfirleitt 5–8 evrur.',
            'Passar gilda aðeins þar sem þeir eru keyptir, svo íslenskur passi nýtist ekki á Spáni.',
            'Á Spáni hefur hjálmur verið skylda á rafskútu frá 1. október 2026 (sekt 200 evrur), svo taktu þinn með. Í myrkri eða slæmu skyggni þarftu líka vottaðan endurskins- eða ljósabúnað, til dæmis vesti, og á gangstétt má aldrei keyra, öfugt við Ísland.',
          ],
        },
        'Á [kortinu](map:es:Playa de las Américas) sérðu Hopp á suðurhluta Tenerife. Bird er á förum frá Spáni og hættir rekstri 15. desember 2026, að sögn spænska miðilsins OKDIARIO. Annars staðar í Evrópu leigirðu oftast hjá öðrum fyrirtækjum, hverju með sitt app, svo skráðu þig áður en þú ferð, ekki á gangstéttinni.',
      ],
    },
    {
      heading: 'Hvernig finn ég næstu rafskútu?',
      blocks: [
        'Í júní 2024 fór Strætó að sýna rafskútur á rauntímakortinu á vefnum og í Klappinu, og með því að smella á skútu opnaðist hún í appi fyrirtækisins.',
        '[ScootRadar](/map) sýnir á einu korti rafskútur margra fyrirtækja, með hleðslu, göngutíma og áætluðu verði, ókeypis og án skráningar. Þann 13. október 2026 voru um 2.800 Hopp-skútur lausar til leigu á þeim tíma, um 2.200 á [höfuðborgarsvæðinu](map:is:Reykjavík), um 180 á [Akureyri](map:is:Akureyri) og hinar í 15 öðrum bæjum: Selfossi, Reykjanesbæ, Akranesi, Vestmannaeyjum, Sauðárkróki, Stykkishólmi, Borgarnesi, Ólafsvík, Vík, Húsavík, Dalvík, Hellissandi, Sandgerði, Vogum og Garði.',
        'Kortið getur hvorki tekið frá né aflæst skútu: hnappur opnar app fyrirtækisins, þar sem þú aflæsir og borgar, og staðsetningarnar geta verið nokkurra mínútna gamlar.',
      ],
    },
  ],
  faq: [
    {
      question: 'Hvert er aldurstakmark á rafhlaupahjól?',
      answer: 'Samkvæmt umferðarlögum má enginn yngri en 13 ára keyra rafhlaupahjól, og börn yngri en 16 ára verða að nota hjálm. Leigufyrirtækin setja hærri mörk: bæði Hopp og Bolt krefjast 18 ára aldurs í skilmálum sínum. Unglingur á aldrinum 13 til 17 ára má því keyra eigið rafhlaupahjól en getur ekki leigt hjá þeim.',
    },
    {
      question: 'Hopp eða Bolt: hvort er ódýrara?',
      answer: 'Hjá Hopp kostaði ferðin 115 kr. í upphafsgjald og 45 kr. á mínútu í nóvember 2026. Bolt rukkar opnunargjald og mínútugjald sem getur farið eftir staðsetningu og sýnir verðið í appinu áður en ferðin hefst. Berðu verðin saman í báðum öppunum áður en þú aflæsir.',
    },
    {
      question: 'Þarf ég hjálm á leigðri rafskútu?',
      answer: 'Lögin gera hjálm aðeins að skyldu fyrir börn yngri en 16 ára, og Hopp leigir bara 18 ára og eldri. Hopp og Samgöngustofa mæla þó með hjálmi. Í könnun Samgöngustofu frá júní 2026 notuðu aðeins um 6% þeirra sem voru á leigðum rafskútum hjálm, en 51% þeirra sem voru á eigin rafskútum.',
    },
    {
      question: 'Get ég leigt rafskútu án kreditkorts?',
      answer: 'Já. Hopp tekur líka debetkort, Apple Pay og Google Pay, og Hopp-kort, það er gjafakort og fyrirframgreidd kort, þar sem þau bjóðast. Á kortinu er tekin tímabundin heimild upp á um 800 kr., sem losnar strax eftir ferðina.',
    },
    {
      question: 'Í hvaða bæjum er hægt að leigja rafskútu?',
      answer: 'Hopp er með rafskútur á öllu höfuðborgarsvæðinu, og 13. október 2026 voru Hopp-skútur líka lausar til leigu í 17 bæjum utan þess, flestar á Akureyri og Selfossi, í Reykjanesbæ og á Akranesi. Á veturna geta svæðin minnkað.',
    },
  ],
  sources: [
    { title: 'Hopp: skilmálar fyrir Ísland (rafskútuhlutinn á ensku)', url: 'https://hopp.bike/is/tos?group=39lJdAWCMXoGMP394YylB' },
    { title: 'Hopp: öryggi (á ensku)', url: 'https://hopp.bike/is/safety' },
    { title: 'Hopp Reykjavík: Verð á rafskútum', url: 'https://hopp.bike/is/in/reykjavik' },
    { title: 'Hopp Reykjavík: 7 ár saman og við erum rétt að byrja (október 2026)', url: 'https://hopp.bike/is/in/reykjavik/7-ar-saman-og-vid-erum-rett-ad-byrja' },
    { title: 'Hopp: staðsetningar og verð (á ensku)', url: 'https://hopp.bike/locations' },
    { title: 'Hopp: Hopp passar', url: 'https://support.hopp.bike/en/articles/258728-hopp-passar' },
    { title: 'Hopp: Hopp passes (á ensku)', url: 'https://support.hopp.bike/en/articles/258925-hopp-passes' },
    { title: 'Hopp: Greiðsluleiðir í appinu (á ensku)', url: 'https://support.hopp.bike/en/articles/109686-using-the-wallet' },
    { title: 'Hopp: Tímabundin heimild á korti (á ensku)', url: 'https://support.hopp.bike/en/articles/109688-temporary-holding-fee' },
    { title: 'Hopp: Setja upp Hopp notendaaðgang', url: 'https://support.hopp.bike/en/articles/109215-setja-upp-hopp-notendaadgang' },
    { title: 'Hopp: Setja rafskútu á pásu', url: 'https://support.hopp.bike/en/articles/109219-setja-rafskutu-a-pasu' },
    { title: 'Hopp: Hópferðir fyrir rafskútur', url: 'https://support.hopp.bike/en/articles/109220-hopferdir-fyrir-rafskutur' },
    { title: 'Hopp: Cruising mode (á ensku)', url: 'https://support.hopp.bike/en/articles/109689-cruising-mode-on-scooters' },
    { title: 'Hopp: Þjónustuver og opnunartími (á ensku)', url: 'https://support.hopp.bike/en/articles/570052-get-in-touch' },
    { title: 'Hopp: Svæði og kort í appinu', url: 'https://support.hopp.bike/en/articles/114001-zones-area-and-map' },
    { title: 'Nova: HoppKlipp, spurt og svarað', url: 'https://www.nova.is/hoppklipp/spurningar' },
    { title: 'Reykjavíkurborg: Verklagsreglur um stöðvalausar hjólaleigur (4. febrúar 2026)', url: 'https://reykjavik.is/sites/default/files/2026-02/Verklagsreglur_um_st%C3%B6%C3%B0valausar_hj%C3%B3laleigur_2026.pdf' },
    { title: 'Samgöngustofa: Rafmagnshlaupahjól', url: 'https://island.is/rafmagnshlaupahjol' },
    { title: 'Bolt: Skilmálar fyrir rafknúin ökutæki á Íslandi (gilda frá 6. ágúst 2024)', url: 'https://bolt.eu/is-is/legal/micromobility/tnc-bolt-e-vehicles/' },
    { title: 'Bolt: Rafmagnshlaupahjól á Íslandi', url: 'https://bolt.eu/is-is/scooters/' },
    { title: 'OKDIARIO: Bird ætlar að leggja niður starfsemi sína á Spáni (1. desember 2026, á spænsku)', url: 'https://okdiario.com/okgreen/bird-quiere-desmantelar-red-5-000-patinetes-bicicletas-espana-sin-indemnizar-sus-trabajadores-21316029' },
    { title: 'Vísir: Evrópska rafhlaupahjólaleigan Bolt opnar á Íslandi í dag (9. ágúst 2024)', url: 'https://www.visir.is/g/20242605819d/evropska-rafhlaupahjolaleigan-bolt-opnar-a-islandi-i-dag' },
  ],
};

export default guide;
