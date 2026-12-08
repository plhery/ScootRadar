import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'it',
  slug: 'monopattini-sharing-torino',
  topic: 'turin',
  name: 'Monopattini sharing a Torino',
  title: 'Monopattini sharing Torino 2026: operatori, prezzi, sosta',
  description: 'Monopattini sharing a Torino nel 2026: Dott, Lime e il ricorso al TAR, come noleggiare, dove parcheggiare, via Roma, Valentino, GTT, treni e multe.',
  headline: 'Monopattini sharing a Torino: operatori, prezzi, parcheggio, GTT e multe nel 2026',
  lede: 'A Torino i monopattini sharing sono di Dott, Lime e Voi, autorizzati dal Comune nel 2024 e prorogati fino all’avvio del nuovo servizio della Città metropolitana, che per tre anni autorizza Dott e Voi. Lime, terzo in graduatoria, ha fatto ricorso: il TAR del Piemonte gli permette di continuare a noleggiare almeno fino a febbraio 2027, quando è attesa la sentenza, e intanto ha sospeso l’autorizzazione di Voi. Bird, il quarto, ha smesso di noleggiare in Italia il 30 novembre 2026. Scarichi l’app dell’operatore, ti iscrivi con una carta e, prima del primo noleggio, l’operatore controlla il tuo documento d’identità, come chiede il Comune; servono 18 anni, e il casco lo porti tu. Poi inquadri il QR code e parti. Il prezzo, sblocco più minuti, lo vedi nell’app prima di sbloccare. Si guida su strada e sulle piste ciclabili, mai sul marciapiede né in via Roma, e la corsa si chiude nelle aree di sosta del Comune o dove l’app lo consente.',
  published: '2026-10-24',
  updated: '2026-12-08',
  city: 'it:Torino',
  sections: [
    {
      heading: 'Quali monopattini in sharing ci sono a Torino',
      blocks: [
        'Dal 16 aprile 2024 il Comune ha autorizzato quattro operatori di monopattini, Bird, **Dott**, **Lime** e **Voi**, con al massimo 750 mezzi ciascuno (determinazione 1635/2024). Le autorizzazioni sono scadute il 31 ottobre 2025 e sono state prorogate alle stesse condizioni fino all’avvio del nuovo servizio (determinazione 6850/2025). Bird però ha lasciato l’Italia: dal 30 novembre 2026 non noleggia più, né a Roma né nel resto del Paese, riporta RomaToday, anche se la pagina del Comune, aggiornata al 10 febbraio 2026, lo elenca ancora. Restano Dott, Lime e Voi.',
        'Il nuovo servizio della Città metropolitana copre Torino e altri 15 Comuni per 36 mesi: il 7 agosto 2026 ha autorizzato per i monopattini i primi due in graduatoria, EM Transit, cioè Dott, e Voi; Lime e Bird, terzo e quarto, restano fuori. Il suo disciplinare prevede 3.000 monopattini a Torino e 1.580 negli altri Comuni, metà per operatore: 2.290 a testa. Ogni operatore deve partire entro 90 giorni, con date concordate Comune per Comune.',
        '**Il ricorso di Lime.** Lime ha fatto ricorso al TAR del Piemonte contro le graduatorie e le autorizzazioni. Il TAR ha sospeso in via cautelare l’autorizzazione di Voi per i monopattini e quella di RideMovi per le bici elettriche, e con loro gli atti con cui il Comune di Torino chiedeva a Lime di ritirare a poco a poco i suoi mezzi, riportava La Voce il 31 ottobre 2026. Dott, primo in graduatoria, può partire; Lime può tenere in circolazione monopattini e bici almeno fino all’udienza di febbraio 2027, quando è attesa la sentenza di merito. La sospensiva non annulla le autorizzazioni e non garantisce a Lime un posto tra gli operatori dei prossimi tre anni.',
        'La [mappa di Torino](map:it:Torino) mostra i monopattini di Dott e di Lime; nei Comuni della cintura, come [Collegno](map:it:Collegno) e [Moncalieri](map:it:Moncalieri), quelli di Dott.',
        {
          table: {
            caption: 'Gli operatori di monopattini a Torino, a dicembre 2026',
            head: ['Operatore', 'Situazione'],
            rows: [
              ['Dott (EM Transit)', 'In proroga; primo in graduatoria per monopattini e bici, già partito in alcuni Comuni della cintura; sulla mappa'],
              ['Voi', 'In proroga; secondo in graduatoria per i monopattini, ma il TAR ha sospeso la sua autorizzazione per il nuovo servizio'],
              ['Lime', 'Terzo in graduatoria, non autorizzato per il nuovo servizio; dopo il suo ricorso il TAR gli permette di restare almeno fino a febbraio 2027; sulla mappa'],
              ['Bird', 'Quarto in graduatoria; dal 30 novembre 2026 non noleggia più in Italia'],
              ['RideMovi, Yego, Cooltra', 'Nel nuovo servizio solo per bici (RideMovi) e scooter elettrici (Yego, Cooltra)'],
            ],
          },
        },
      ],
    },
    {
      heading: 'Come noleggiare un monopattino elettrico a Torino',
      blocks: [
        {
          steps: [
            'Scarica l’app dell’operatore e trova il monopattino più vicino; Dott e Lime li vedi anche sulla [mappa di Torino](map:it:Torino).',
            'Iscriviti nell’app con una carta: gli operatori chiedono **18 anni**, non la patente. Prima del primo noleggio l’operatore deve controllare la tua identità con carta d’identità, patente o passaporto: lo chiedono i disciplinari del Comune e del nuovo servizio.',
            'Metti il casco: al contrassegno, sui mezzi in sharing, ci pensa l’operatore.',
            'Inquadra il QR code e guida su strada o su pista ciclabile, mai sul marciapiede.',
            'Chiudi la corsa in un’area consentita dall’app e scatta la foto di fine corsa, obbligatoria.',
          ],
        },
        { note: 'Il casco lo porti tu. È obbligatorio per chiunque guidi un monopattino, anche in sharing, dal 14 dicembre 2024, e va bene un casco da bici (UNI EN 1078). Senza, la multa va da 50 a 250 euro.' },
        'Tutti i passaggi sono nella guida su [come noleggiare un monopattino](guide:how-to-rent).',
      ],
    },
    {
      heading: 'Noleggio monopattino a Torino: quanto costa',
      blocks: [
        'Paghi uno sblocco più una tariffa al minuto.',
        'I pass di Dott cambiano da città a città, sono nell’app e valgono in tutte le sue città italiane, da Torino a [Milano](guide:milan).',
        'Il disciplinare del nuovo servizio chiede agli operatori un buono di almeno 3 euro al mese per chi ha l’abbonamento annuale al trasporto pubblico.',
      ],
    },
    {
      heading: 'Dove parcheggiare i monopattini sharing a Torino',
      blocks: [
        'Con l’ordinanza 1953 del 3 aprile 2025 il Comune ha creato 214 aree «da utilizzarsi in modo esclusivo alla sosta dei monopattini elettrici», fuori dal traffico e segnate a terra con il simbolo del monopattino; l’ordinanza 7144 del 26 novembre 2025 ne ha aggiunte altre: a novembre 2026 erano 231, con circa 1.600 posti. Sul marciapiede, fuori da queste aree, la sosta è vietata e la polizia può rimuovere il mezzo. Puoi usare anche gli stalli per bici, motorini e moto.',
        'Le aree sono sulla [mappa delle aree di sosta](https://www.muoversiatorino.it/it/aree-sosta-monopattini/) di Muoversi a Torino. Le condizioni di Dott per Torino aggiungono che in alcune zone si parcheggia solo nei punti indicati nell’app.',
        'In centro il disciplinare del Comune del 2022, che vale anche con la proroga, vieta di iniziare o chiudere la corsa in piazza San Giovanni e nelle piazze auliche: San Carlo, Castello, Vittorio Veneto, Carlo Alberto, Carignano e Palazzo di Città. Lì si sosta solo nelle aree delimitate, e per ogni mezzo trovato fuori l’operatore rischia 50 euro. Il disciplinare del nuovo servizio tiene il divieto «nelle piazze auliche delle città», salvo nelle aree di sosta apposite.',
        '**La delibera della Giunta.** Con una delibera annunciata a novembre 2026 la Giunta comunale ha confermato che non si chiude il noleggio né si lasciano mezzi in sharing nelle piazze auliche: piazza Castello, piazzetta Reale, piazza San Giovanni, piazza San Carlo, piazza Carlo Alberto, piazza Carignano, piazza Vittorio Veneto, piazza Palazzo di Città, piazza Statuto e piazzale Cesare Augusto, salvo le postazioni individuate dal Comune. Il divieto vale anche per l’area dei Murazzi. La stessa delibera vuole superare a poco a poco il «free floating» e passare a una rete di postazioni dedicate in tutti i quartieri, perché i marciapiedi restino liberi per chi cammina, per le persone con disabilità e per le famiglie con i passeggini; una seconda serie di aree di sosta è prevista entro la fine del 2026.',
        'Se lo lasci nel posto sbagliato, paghi:',
        {
          list: [
            'da 41 a 168 euro di multa per la sosta sul marciapiede fuori dalle aree;',
            'fino a 5 euro di penale di Dott per un parcheggio scorretto;',
            'la multa più 15 euro di spese, se la paga Dott al posto tuo.',
          ],
        },
      ],
    },
    {
      heading: 'Dove si guida: via Roma, Valentino e Murazzi',
      blocks: [
        'Il monopattino va sulle strade urbane con limite fino a 50 km/h e sulle piste ciclabili, a 20 km/h al massimo e a 6 km/h nelle aree pedonali; mai sul marciapiede. Il disciplinare del Comune del 2022 chiede agli operatori di rallentare da soli i mezzi a 6 km/h nelle aree pedonali.',
        '**Via Roma**, la strada che porta dalla stazione di Porta Nuova al Palazzo Reale, è chiusa a monopattini elettrici, bici a pedalata assistita, ciclomotori, moto e quadricicli: lo ha confermato la Giunta comunale nella delibera annunciata a novembre 2026. I portici non sono una scorciatoia: lì il transito dei monopattini «è vietato e comporta sanzioni da 50 a 250 euro», riportava TorinoCronaca il 6 agosto 2026, quando la polizia locale ha fatto i controlli. Scendi e porta il monopattino a mano, o cambia strada.',
        'Su OpenStreetMap sono segnate come pedonali, almeno in parte, via Garibaldi, via Lagrange, via Carlo Alberto, via Mercanti e i Murazzi del Po: fanno fede i cartelli.',
        '**Parchi.** Il regolamento del verde del Comune, in vigore dal 21 luglio 2026, vieta in tutti gli spazi verdi «l’accesso, la circolazione e la sosta di veicoli a motore» e ammette «biciclette e velocipedi in genere», a velocità moderata, su viali, strade e percorsi pedonali, dando la precedenza ai pedoni. Quello del Valentino classifica il parco come «zona pedonale», tiene le bici sui viali e sulle piste ciclabili, fuori dai prati, e chiede agli «altri veicoli atipici» la stessa prudenza e la precedenza ai pedoni. Ai Murazzi, come nei parchi, segui i cartelli.',
      ],
    },
    {
      heading: 'Monopattino su bus, tram, metro e treno a Torino',
      blocks: [
        'Su **bus e tram GTT** il tuo monopattino sale solo «ripiegato su se stesso», come bagaglio: il regolamento (novembre 2026) ammette gratis fino a due bagagli a persona, al massimo 80×50×50 cm.',
        'Il regolamento della **metropolitana** ammette come bagaglio solo «le biciclette pieghevoli»: prima di portare il tuo monopattino in stazione, chiedi a GTT.',
        'Sui **treni regionali Trenitalia** il monopattino viaggia gratis fino a 120×80×45 cm: spento e chiuso prima di salire, va sotto il sedile o tra i posti vis-à-vis.',
        'Un monopattino in sharing non si piega e, finché non chiudi la corsa, paghi: chiudila prima della fermata o della stazione.',
      ],
    },
    {
      heading: 'Regole e multe per il monopattino a Torino',
      blocks: [
        'A Torino valgono le regole nazionali, spiegate nella [guida alle regole del monopattino elettrico](guide:italian-rules). Quelle che contano per chi noleggia:',
        {
          table: {
            caption: 'Le regole principali e le multe, a dicembre 2026',
            head: ['Regola', 'Cosa prevede', 'Multa'],
            rows: [
              ['Casco', 'Per tutti dal 14 dicembre 2024, anche in sharing', '50-250 euro'],
              ['Contrassegno («targa»)', 'Dal 17 maggio 2026; in sharing ci pensa l’operatore', '100-400 euro'],
              ['Assicurazione', 'Dal 16 luglio 2026; in sharing ci pensa l’operatore', '100-400 euro'],
              ['Dove si guida', 'Strade urbane con limite fino a 50 km/h e piste ciclabili; mai sul marciapiede né contromano', '50-250 euro'],
              ['Velocità', '20 km/h; 6 km/h nelle aree pedonali', '50-250 euro'],
              ['Passeggeri', 'Nessuno: una persona sola, senza oggetti né animali', '50-250 euro'],
              ['Di sera', 'Luci accese e giubbotto o bretelle retroriflettenti da mezz’ora dopo il tramonto', '50-250 euro'],
              ['Alcol', 'Limite 0,5 g/l; oltre 0,8 g/l è reato', '543-2.170 euro tra 0,5 e 0,8 g/l; 800-3.200 euro e arresto fino a 6 mesi fino a 1,5 g/l; 1.500-6.000 euro e arresto da 6 mesi a 1 anno oltre 1,5 g/l'],
              ['Telefono', 'Vietato usarlo alla guida', '250-1.000 euro; 350-1.400 euro se lo rifai entro due anni'],
              ['Sosta', 'Mai sul marciapiede, salvo nelle aree riservate ai monopattini', '41-168 euro'],
            ],
          },
        },
        'Se paghi entro 5 giorni, di solito la multa si riduce del 30%.',
      ],
    },
    {
      heading: 'Fuori Torino: i Comuni della cintura',
      blocks: [
        'Il nuovo servizio copre altri 15 Comuni, ma il disciplinare dà monopattini solo a 11: Borgaro Torinese, Collegno, Grugliasco, Mappano, Moncalieri, Nichelino, Pianezza, Rivalta di Torino, Rivoli, San Mauro Torinese e Venaria Reale. Ad Alpignano, Beinasco, Orbassano e Trofarello puoi passare, ma non chiudere la corsa; altrove la chiudi solo nelle aree consentite, che vedi nell’app.',
        'Secondo la stampa Dott è partito a Grugliasco il 19 e a Nichelino il 22 ottobre 2026, e c’è già a Borgaro Torinese e a Settimo Torinese, che non fa parte dell’avviso. A Mappano il servizio era annunciato dal 26 ottobre, con 20 monopattini e il collegamento al parcheggio della stazione Torino Stura.',
      ],
    },
    {
      heading: 'Lo sapevi?',
      blocks: [
        {
          list: [
            'Dott in Italia è partito da Torino, nel 2019, ha raccontato l’azienda a luglio 2026.',
            'Dal 1° gennaio all’8 ottobre 2026 la polizia locale di Torino ha fatto quasi 12.000 multe ai monopattini, 43 al giorno, ha detto in Consiglio comunale l’assessore alla Sicurezza; nella sua ripartizione per circoscrizione, quasi una su due (46,7%) era nella Circoscrizione 1, Centro e Crocetta.',
            'Negli stessi dati la prima causa di multa è la sosta: il 40,2% tra il 16 maggio e il 31 agosto 2026, davanti al casco (22%) e al contrassegno (14,9%).',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Quali monopattini in sharing ci sono a Torino?',
      answer: 'Dott, Lime e Voi, autorizzati dal Comune nel 2024 e in proroga fino all’avvio del nuovo servizio della Città metropolitana, che per tre anni autorizza Dott e Voi, i primi due in graduatoria. Lime, terzo, ha fatto ricorso: il TAR del Piemonte ha sospeso l’autorizzazione di Voi e permette a Lime di continuare a noleggiare almeno fino a febbraio 2027, quando è attesa la sentenza. Bird, il quarto operatore, ha smesso di noleggiare in Italia il 30 novembre 2026.',
    },
    {
      question: 'Dove si lascia il monopattino in sharing a Torino?',
      answer: 'Nelle aree di sosta per monopattini del Comune, più di 200, negli stalli per bici, motorini e moto o nei punti indicati dall’app; mai sul marciapiede. In piazza San Giovanni e nelle piazze auliche, come Castello e San Carlo, la corsa non si chiude fuori dalle aree delimitate.',
    },
    {
      question: 'Si può portare il monopattino sul bus o in metro a Torino?',
      answer: 'Su bus e tram GTT sì, se è tuo e piegato, come bagaglio fino a 80×50×50 cm. Il regolamento della metro ammette come bagaglio solo le bici pieghevoli: chiedi a GTT. Sui treni regionali Trenitalia viaggia gratis, spento e chiuso. Un mezzo in sharing non si piega: chiudi la corsa prima.',
    },
    {
      question: 'Si può andare in monopattino al parco del Valentino?',
      answer: 'Il regolamento del verde vieta i veicoli a motore e ammette bici e velocipedi sui viali, piano e dando la precedenza ai pedoni; quello del Valentino classifica il parco come zona pedonale e chiede agli altri veicoli la stessa prudenza. Segui i cartelli.',
    },
  ],
  sources: [
    { title: 'Comune di Torino: sharing mobility (10 febbraio 2026)', url: 'https://www.comune.torino.it/schede-informative/sharing-mobility' },
    { title: 'RomaToday: Bird saluta Roma e l’Italia, stop alle corse dal 30 novembre (30 novembre 2026)', url: 'https://www.romatoday.it/ristoranti/monopattini-bird-roma-stop-servizio-30-novembre.html' },
    { title: 'Forbes Italia: Voi presente a Torino, Genova, Reggio Emilia e Napoli (27 ottobre 2026)', url: 'https://forbes.it/2026/10/27/voi-technology-400-milioni-cambiare-citta-monopattini' },
    { title: 'Comune di Torino: determinazione 1635/2024, operatori di monopattini (PDF)', url: 'https://risorse.comune.torino.it/bandi/pdf/files/DD-1635-2024.pdf' },
    { title: 'Comune di Torino: disciplinare per i monopattini in sharing (2022, PDF)', url: 'https://risorse.comune.torino.it/bandi/pdf/files/59452022-disciplinare--all_1.pdf' },
    { title: 'Comune di Torino: determinazione 6850/2025, proroga (PDF)', url: 'https://risorse.comune.torino.it/bandi/pdf/DD_6850_2025.pdf' },
    { title: 'Comune di Torino: ordinanza 1953 del 3 aprile 2025, aree di sosta (PDF)', url: 'https://www.comune.torino.it/media/3624' },
    { title: 'Comune di Torino: ordinanza 7144 del 26 novembre 2025, aree di sosta (PDF)', url: 'https://www.comune.torino.it/media/9884' },
    { title: 'La Voce: il TAR blocca due assegnazioni, Lime continua a operare (31 ottobre 2026)', url: 'https://www.giornalelavoce.it/news/attualita/752099/monopattini-e-bici-elettriche-bufera-sul-maxi-bando-il-tar-blocca-due-assegnazioni-e-congela-l-arrivo-dei-nuovi-operatori.html' },
    { title: 'Eco dalle Città: la delibera della Giunta sulla micromobilità in sharing (12 novembre 2026)', url: 'https://www.ecodallecitta.it/torino-mezzi-sharing-fine-free-floating/' },
    { title: 'Il Post: a Torino i mezzi in sharing non si potranno più parcheggiare ovunque (11 novembre 2026)', url: 'https://www.ilpost.it/2026/11/11/torino-mezzi-sharing-parcheggio-free-floating/' },
    { title: 'Città metropolitana di Torino: approvata la graduatoria (30 luglio 2026)', url: 'https://www.cittametropolitana.torino.it/comunicazione/approvata-la-graduatoria-la-micromobilita-sharing' },
    { title: 'Città metropolitana di Torino: determinazione 3782 del 7 agosto 2026 (PDF)', url: 'https://www.cittametropolitana.torino.it/sites/default/files/pagina/allegati/trasporti/SHARING/DD%20n.3782%20del%2007.08.2026_Autorizzazione%20al%20servizio%20in%20sharing.pdf' },
    { title: 'Città metropolitana di Torino: avviso 65/2025 e disciplinare tecnico (Sintel)', url: 'https://www.sintel.regione.lombardia.it/eprocdata/auctionDetail.xhtml?id=209683928' },
    { title: 'Eco dalle Città: Dott si allarga a 16 Comuni (31 luglio 2026)', url: 'https://www.ecodallecitta.it/sharing-mobility-dott-si-allarga-a-16-comuni-oltre-a-torino/' },
    { title: 'TorinoToday: lo sharing arriva in provincia (22 ottobre 2026)', url: 'https://www.torinotoday.it/attualita/dott-monopattini-bici-scooter-sharing-dott-provincia-corse-gratis.html' },
    { title: 'TorinoCronaca: da Mappano a Torino Stura dal 26 ottobre (24 ottobre 2026)', url: 'https://www.torinocronaca.it/news/provincia/717196/in-provincia-arrivano-bici-e-monopattini-in-sharing-dal-26-ottobre-si-potra-arrivare-fino-a-torino-stura.html' },
    { title: 'TorinoCronaca: stop ai monopattini sotto i portici di via Roma (6 agosto 2026)', url: 'https://www.torinocronaca.it/news/torino/677260/stop-ai-monopattini-sotto-i-portici-controlli-della-polizia-locale-e-multe-in-via-roma.html' },
    { title: 'Quotidiano Piemontese: quasi 12 mila multe nel 2026 (12 ottobre 2026)', url: 'https://www.quotidianopiemontese.it/2026/10/12/multe-monopattini-elettrici-torino-2026/' },
    { title: 'Codice della strada, art. 186: guida sotto l’influenza dell’alcool, testo vigente (Normattiva)', url: 'https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:decreto.legislativo:1992-04-30;285~art186' },
    { title: 'Codice della strada, art. 173: telefono e cuffie alla guida, testo vigente (Normattiva)', url: 'https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:decreto.legislativo:1992-04-30;285~art173' },
    { title: 'Comune di Torino: regolamento del verde n. 317 (21 luglio 2026)', url: 'https://www.comune.torino.it/amministrazione/documenti-dati/documenti/n-317-regolamento-verde-pubblico-privato' },
    { title: 'Dott: condizioni generali per l’Italia', url: 'https://ridedott.com/it/termini-condizioni/italia/' },
    { title: 'GTT: regolamento di bus e tram', url: 'https://www.gtt.to.it/cms/linee-e-orari/torino-e-cintura/urbana/250-regolamento' },
    { title: 'GTT: regolamento della metropolitana', url: 'https://www.gtt.to.it/cms/linee-e-orari/torino-e-cintura/urbana/251-regolamento-metro' },
    { title: 'Trenitalia: bici e mezzi elettrici sui treni regionali', url: 'https://www.trenitalia.com/it/regionale/bici-e-mezzi-elettrici.html' },
  ],
};

export default guide;
