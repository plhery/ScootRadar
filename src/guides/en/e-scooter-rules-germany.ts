import type { Guide } from '@/lib/guides';

const guide: Guide = {
  locale: 'en',
  slug: 'e-scooter-rules-germany',
  topic: 'german-rules',
  name: 'E-scooter rules in Germany',
  title: 'E-scooter rules Germany 2026: law, fines and 2027 changes',
  description: 'German e-scooter law in English: ride from 14 without a licence, 20 km/h, cycle paths, car alcohol limits, insurance sticker, and new fines from March 2027.',
  headline: 'E-scooter rules in Germany: what applies today and what changes in 2027',
  lede: 'In Germany a road-legal e-scooter is a small motor vehicle (Elektrokleinstfahrzeug) built for at most 20 km/h. You may ride one from 14 without a licence or helmet, though Bolt, Dott and Ryde rent only from 18. You ride alone, on the cycle path rather than the pavement, under the car drivers’ alcohol and cannabis limits. New riding rules and fines start on 1 March 2027.',
  published: '2026-12-05',
  updated: '2026-12-08',
  sections: [
    {
      heading: 'What changed in 2026, and what changes on 1 March 2027',
      blocks: [
        'The rules sit in the e-scooter regulation (**eKFV**), the road traffic regulations (**StVO**), the fines catalogue (**BKatV**) and the Road Traffic Act (**StVG**). Three dates matter; the first and the last come from a regulation of 30 January 2026 (**BGBl. 2026 I Nr. 32**):',
        {
          list: [
            '**Since 1 April 2026:** new scooters need indicators, independent front and rear brakes and a battery meeting DIN EN 50604-1. Scooters on the road by 31 March 2026 need no retrofit (§ 15(3) eKFV); types approved before 1 April 2026 may follow the old rules until 31 December 2026 (§ 15(4)).',
            '**Since 1 October 2026:** an e-scooter’s keeper is liable for damage it causes in a crash without proof of fault, as a car’s keeper is (§§ 7, 8 and 65(4) StVG).',
            '**From 1 March 2027:** the riding and parking rules move from the eKFV into the StVO, which then treats e-scooters broadly as bicycles, and the fines change.',
          ],
        },
        {
          table: {
            caption: 'Riding rules for e-scooters in Germany: today and from 1 March 2027',
            head: ['Rule', 'Until 28 February 2027', 'From 1 March 2027'],
            rows: [
              ['Cycle paths', 'Compulsory wherever there is a cycle path, cycle lane or bicycle street (§ 10 eKFV)', 'Only where a blue cycle-path sign (237, 240 or 241) says so (§ 2(4) StVO)'],
              ['Pavements and pedestrian zones', 'Only where an “Elektrokleinstfahrzeuge frei” plate allows it, at walking pace', 'Also where a plate allows bicycles (§ 39(7a) StVO)'],
              ['Roads closed to cars or motor vehicles (signs 251, 260)', 'Only with an “Elektrokleinstfahrzeuge frei” plate (§ 12(2) eKFV)', 'Open to e-scooters'],
              ['Riding side by side', 'Banned (§ 11(1) eKFV)', 'Allowed if it doesn’t hold up traffic (§ 2(4) StVO)'],
              ['Passing queued traffic on the right', 'Only cyclists and moped riders may (§ 5(8) StVO)', 'Allowed where there is room, at moderate speed and with great care'],
              ['Green arrow sign for cyclists only, at red lights', 'Does not apply', 'Applies (§ 37(2) StVO)'],
              ['Parking on the pavement', 'Bicycle parking rules apply (§ 11(5) eKFV)', 'Allowed on pavements and in pedestrian zones if no one can be endangered or obstructed (§ 12(4b) StVO)'],
            ],
          },
        },
      ],
    },
    {
      heading: 'Where you can ride: cycle paths, roads and pavements',
      blocks: [
        'Inside built-up areas you may ride only on cycle paths, including shared foot-and-cycle paths, on cycle lanes and in bicycle streets. Where there are none, you ride on the road or in a traffic-calmed area; outside built-up areas the hard shoulder is allowed too (§ 10 eKFV). On a road with several lanes, keep as far right as possible (§ 11(2)). Motorways and expressways are only for vehicles built for more than 60 km/h (§ 18 StVO).',
        'On cycle paths, match your speed to the cyclists and let faster ones overtake; on shared foot-and-cycle paths, pedestrians have priority (§ 11(4) eKFV). Pavements and pedestrian zones are off limits unless an “Elektrokleinstfahrzeuge frei” plate allows e-scooters (§ 10(3)); then you ride at walking pace and may not obstruct or endanger pedestrians (StVO Annex 2). A sign banning bicycles (254) bans e-scooters too (§ 12(3)).',
        'Police recorded 16,496 e-scooter crashes with injuries in 2025, 38.1% more than in 2024, and using the road or pavement wrongly was the riders’ commonest fault (21.6%), says the Federal Statistical Office (**Destatis**).',
      ],
    },
    {
      heading: 'Age, licence, helmet, passengers and phones',
      blocks: [
        '**Age and licence.** You may ride from 14, with no licence (§ 3 eKFV). Rental operators set their own age: Bolt, Dott and Ryde rent only to riders of 18 or over. Step by step: [how to rent an e-scooter](guide:how-to-rent).',
        '**Helmet.** No law requires one.',
        '**One rider only.** Passengers are banned (§ 8 eKFV, and from 1 March 2027 § 21 StVO). Destatis counted 822 passengers hurt or killed on e-scooters in 2025, up from 508 in 2024.',
        '**Hands and phone.** You may not ride hands-free or hold onto a moving vehicle (§ 11(1) eKFV), and without indicators you signal turns by hand (§ 11(3)). Holding a phone while riding costs €100 today, more with danger or damage, and from 1 March 2027 the cyclists’ €55 (BKatV 246.4).',
      ],
    },
    {
      heading: 'Alcohol and cannabis: the car limits apply',
      blocks: [
        'An e-scooter counts as a motor vehicle, so the limits for car drivers apply, not the cyclists’ ones.',
        {
          table: {
            caption: 'Alcohol and cannabis limits on e-scooters in Germany',
            head: ['Limit', 'What happens'],
            rows: [
              ['Under 21, or in your probationary period as a driver: any alcohol or cannabis (§ 24c StVG)', '€250 and 1 point'],
              ['From 0.3 ‰ with signs of impairment', 'Can be a criminal offence'],
              ['From 0.5 ‰, or 0.25 mg/l in breath (§ 24a(1) StVG)', '€500, 2 points and a one-month driving ban; €1,000 and three months with one earlier offence on record, €1,500 with more'],
              ['From 3.5 ng/ml THC in blood serum (§ 24a(1a)), or under another drug listed in § 24a(2)', 'As for 0.5 ‰'],
              ['THC from 3.5 ng/ml plus alcohol (§ 24a(2a))', '€1,000, 2 points and a one-month ban'],
              ['From 1.1 ‰', 'Criminal offence; the court normally takes away your driving licence (§ 69 StGB)'],
            ],
          },
        },
        {
          note: 'Riding drunk can cost you your car licence: on 8 January 2025 the Higher Regional Court of Hamm held that the 1.1 ‰ limit applies to e-scooter riders, and that using an e-scooter does not on its own spare a drunk rider the loss of their licence (1 ORs 70/24).',
        },
        'Insurance pays for damage you cause to others even if you had been drinking, but from 0.3 ‰ the insurer may, case by case, claim it back from you (City of Cologne). Bolt’s German terms set a strict 0.0 ‰.',
      ],
    },
    {
      heading: 'Fines today and from 1 March 2027',
      blocks: [
        'From 1 March 2027 e-scooter riders are fined as cyclists are: a warning fine is normally €15, and a traffic fine above €55 with no line of its own for them is halved (§§ 2(4) and 3(6) BKatV).',
        {
          table: {
            caption: 'E-scooter fines in Germany: today and from 1 March 2027 (BKatV)',
            head: ['Offence', 'Today', 'From 1 March 2027'],
            rows: [
              ['Riding on the pavement or in a pedestrian zone', '€15; €20–30 with obstruction, danger or damage', '€25; €30–40'],
              ['Not using a cycle path where you must', '€15; €20–30', '€25; €30–40'],
              ['Riding side by side', '€15; €20–30', 'Allowed if it doesn’t hold up traffic'],
              ['Carrying a passenger', 'Banned (§ 8 eKFV): €10', '€25'],
              ['Running a red light', '€60; €100–180 with danger, damage or a red of over a second', 'Unchanged'],
              ['Phone in hand', '€100; €150–200 and a one-month ban with danger or damage', '€55'],
              ['Parked where it obstructs or endangers others', '€20 if it obstructs, €30 if it endangers (§ 1(2) StVO)', '€55 on a pavement or cycle path; €70–100 with obstruction, danger, damage or over an hour'],
              ['No type approval / no valid insurance sticker', '€70 / €40', 'Unchanged'],
              ['Faulty lights / no bell', '€20 / €15', 'Unchanged'],
            ],
          },
        },
      ],
    },
    {
      heading: 'Your own scooter: approval, insurance sticker and foreign models',
      blocks: [
        'A private e-scooter needs a German type approval (ABE) or an individual one (EBE), a design speed above 6 and up to 20 km/h, and at most 500 W of continuous power, or 1,400 W if at least 60% goes to self-balancing (§§ 1 and 2 eKFV).',
        'It also needs third-party liability insurance, shown by a hologram sticker at the rear (**Versicherungsplakette**, § 56 FZV). A sticker is valid from 1 March to the end of February (§ 52), and the lettering changes colour every year: black for 2026–27, blue from 1 March 2027 (§ 53). Riding uninsured is a crime, punished by up to a year in prison or a fine (§ 30 PflVG).',
        'Without German approval a scooter may not be ridden here, with one exception since 1 April 2026: one not kept in Germany, if its permit from another EU or EEA country sets equivalent requirements, it has the insurance foreign vehicles need, and you carry the permit (§ 2a eKFV). A model built for more than 20 km/h is not an e-scooter under these rules, so the exception doesn’t cover it.',
      ],
    },
    {
      heading: 'Taking an e-scooter on trains, buses and the U-Bahn',
      blocks: [
        'Many city transport companies ban e-scooters, as their association, the VDV, advised over battery fire risk. The bans differ:',
        {
          list: [
            '**Berlin:** BVG, all vehicles and stations, since 1 May 2024.',
            '**Munich:** MVG U-Bahn, trams, buses and U-Bahn stations, since 2 April 2024; Augsburg has followed.',
            '**Nuremberg:** U-Bahn, trams and buses across the VGN network, since 13 May 2024.',
            '**Hamburg:** Hochbahn trains, since summer 2023.',
            '**Cologne, Düsseldorf, Dortmund, Essen, Duisburg and Wuppertal:** all the city operators’ buses and trains, since 1 March 2024; Bochum since 1 April 2024.',
            '**Frankfurt:** VGF U-Bahn and trams, since 1 October 2024.',
            '**Leipzig:** buses and trains, since 1 May 2024.',
            '**Bremen:** BSAG trams and buses, since 1 June 2024; in the wider VBN network, e-scooters may go on trains only.',
            '**Schleswig-Holstein:** NSH buses, since July 2024.',
          ],
        },
        'Deutsche Bahn’s long-distance trains (ICE, ECE, IC/EC, RJX, TGV) take e-scooters: folded and safely stowed, free as hand luggage; unfolded, only if it can be stowed safely. You may not remove, charge or otherwise use the battery on board. In Hamburg, hvv takes a folded e-scooter as hand luggage on the S-Bahn, AKN, buses and ferries, but not on the U-Bahn.',
        'For rental fleets, prices and parking zones, see the guides to [Berlin](guide:berlin), [Munich](guide:munich) and [Hamburg](guide:hamburg).',
      ],
    },
  ],
  faq: [
    {
      question: 'Do I need a driving licence to ride an e-scooter in Germany?',
      answer: 'No. You may ride from 14 without a licence (§ 3 eKFV). Bolt, Dott and Ryde rent only to riders of 18 or over.',
    },
    {
      question: 'What is the e-scooter speed limit in Germany?',
      answer: 'A road-legal e-scooter is built for at most 20 km/h (§ 1 eKFV). A 25 km/h model is not an e-scooter under these rules and cannot be approved as one, even if it comes from another EU country.',
    },
    {
      question: 'Can I lose my car licence for riding an e-scooter drunk in Germany?',
      answer: 'Yes. From 0.5 ‰ or 3.5 ng/ml THC you face €500, 2 points and a one-month driving ban; under 21 or on probation, any alcohol or cannabis costs €250 and a point. From 1.1 ‰ it is a crime (from 0.3 ‰ it can be, with signs of impairment), and the court then normally takes your licence.',
    },
    {
      question: 'What changes for e-scooters in Germany on 1 March 2027?',
      answer: 'The cycle path becomes compulsory only where signed, riding side by side is allowed if it doesn’t hold up traffic, and the cyclists’ green arrow applies. Pavement riding costs €25–40, a passenger €25, parking in the way from €55, and a phone in hand €55 instead of €100.',
    },
    {
      question: 'Do e-scooters in Germany need indicators?',
      answer: 'New ones do, since 1 April 2026; types approved before then may follow the old rules until 31 December 2026. A scooter on the road by 31 March 2026 needs no retrofit; without indicators, you signal turns by hand.',
    },
    {
      question: 'Can I take an e-scooter on German buses, the U-Bahn or ICE trains?',
      answer: 'It depends on the city: Berlin’s BVG, Munich’s MVG, Hamburg’s Hochbahn trains and Frankfurt’s VGF U-Bahn and trams ban them. Deutsche Bahn’s long-distance trains take a folded e-scooter free as hand luggage, if you don’t remove or charge the battery.',
    },
  ],
  sources: [
    { title: 'Kraftfahrt-Bundesamt: Bundeseinheitlicher Tatbestandskatalog, no. 608000, carrying a passenger on an e-scooter, €10 (database of 8 October 2026, German)', url: 'https://www.kba.de/DE/Themen/ZentraleRegister/FAER/BT_KAT_OWI/btkat_node.html' },
    { title: 'Elektrokleinstfahrzeuge-Verordnung (eKFV), current text (German)', url: 'https://www.gesetze-im-internet.de/ekfv/BJNR075610019.html' },
    { title: 'Federal Law Gazette 2026 I No. 32: regulation amending the eKFV, the fines catalogue and the StVO, 30 January 2026 (German)', url: 'https://www.recht.bund.de/bgbl/1/2026/32/VO.html' },
    { title: 'StVO § 5: overtaking, including cyclists passing queued traffic on the right (German)', url: 'https://www.gesetze-im-internet.de/stvo_2013/__5.html' },
    { title: 'StVO § 37: traffic lights and the green arrow for cyclists (German)', url: 'https://www.gesetze-im-internet.de/stvo_2013/__37.html' },
    { title: 'StVO Annex 2: traffic signs, including footways, pedestrian zones and cycle paths (German)', url: 'https://www.gesetze-im-internet.de/stvo_2013/anlage_2.html' },
    { title: 'StVO § 18: motorways and expressways (German)', url: 'https://www.gesetze-im-internet.de/stvo_2013/__18.html' },
    { title: 'Fines catalogue (BKatV), annex with the fines (German)', url: 'https://www.gesetze-im-internet.de/bkatv_2013/anlage.html' },
    { title: 'Fines catalogue (BKatV), §§ 2 and 3: warning fines and halved fines (German)', url: 'https://www.gesetze-im-internet.de/bkatv_2013/BJNR049800013.html' },
    { title: 'StVG § 8: exceptions to keeper liability (German)', url: 'https://www.gesetze-im-internet.de/stvg/__8.html' },
    { title: 'StVG § 65: transitional rules, including crashes before 1 October 2026 (German)', url: 'https://www.gesetze-im-internet.de/stvg/__65.html' },
    { title: 'StVG § 24a: 0.5 per mille, THC and drugs (German)', url: 'https://www.gesetze-im-internet.de/stvg/__24a.html' },
    { title: 'StVG § 24c: no alcohol or cannabis under 21 or on probation (German)', url: 'https://www.gesetze-im-internet.de/stvg/__24c.html' },
    { title: 'Driving Licence Regulation (FeV), Annex 13: points (German)', url: 'https://www.gesetze-im-internet.de/fev_2010/anlage_13.html' },
    { title: 'FZV § 52: the insurance year (German)', url: 'https://www.gesetze-im-internet.de/fzv_2023/__52.html' },
    { title: 'FZV § 53: colours by insurance year (German)', url: 'https://www.gesetze-im-internet.de/fzv_2023/__53.html' },
    { title: 'FZV § 56: the insurance sticker for e-scooters (German)', url: 'https://www.gesetze-im-internet.de/fzv_2023/__56.html' },
    { title: 'Compulsory Insurance Act (PflVG) § 30: driving uninsured (German)', url: 'https://www.gesetze-im-internet.de/pflvg/__30.html' },
    { title: 'Higher Regional Court of Hamm, 1 ORs 70/24, 8 January 2025 (German)', url: 'https://nrwe.justiz.nrw.de/olgs/hamm/j2025/1_ORs_70_24_Urteil_20250108.html' },
    { title: 'City of Cologne: questions and answers on e-scooters, licences, alcohol and helmets (German)', url: 'https://www.stadt-koeln.de/artikel/68437/index.html' },
    { title: 'Destatis: e-scooter crashes in 2025, press release of 16 July 2026 (German)', url: 'https://www.destatis.de/DE/Presse/Pressemitteilungen/2026/07/PD26_N049_462.html' },
    { title: 'ADAC: e-scooter bans on local public transport, 17 November 2025 (German)', url: 'https://www.adac.de/news/verkehr-e-scooter-mitnahmeverbot-nahverkehr/' },
    { title: 'BVG: e-scooter ban on Berlin’s buses and trains (German)', url: 'https://www.bvg.de/de/service-und-kontakt/e-tretroller-verbot' },
    { title: 'VGN: e-scooter ban on U-Bahn trains, trams and buses, 13 May 2024 (German)', url: 'https://www.vgn.de/presse/240513_mitnahme-escooter' },
    { title: 'BSAG: conditions of carriage leaflet, no e-scooters on buses or trams (July 2025, PDF)', url: 'https://www.bsag.de/fileadmin/user_upload/redakteure/tickets/pdf/Flyer_ENG_Befoerderungsbedingungen_DL_6s_2025_web.pdf' },
    { title: 'VBN: tariff and conditions of carriage 2026, section 13.3, e-scooters on trains only (version of 23 April 2026, PDF, German)', url: 'https://www.vbn.de/fileadmin/content/_Tickets/Tarifbestimmungen/Tarifbestimmungen_und_Befoerderungsbedingungen_2026.pdf' },
    { title: 'hvv: questions and answers on scooters on Hamburg’s buses and trains (German)', url: 'https://www.hvv.de/de/service/fragen-und-antworten/scooter' },
    { title: 'Deutsche Bahn: taking an e-scooter on long-distance trains (German)', url: 'https://www.bahn.de/faq/15was-muss-ich-bei-der-mitnahme-meines-e-tretrollers-oder-e-scooter-beachten' },
    { title: 'Bolt: terms for e-vehicles in Germany, from 1 December 2026 (German)', url: 'https://bolt.eu/de-de/legal/micromobility/tnc-e-vehicles/' },
    { title: 'Dott: terms and conditions for Germany (German)', url: 'https://ridedott.com/de/allgemeine/deutschland/' },
    { title: 'Ryde: terms and conditions for Germany', url: 'https://www.ryde-technology.com/terms-conditions-germany' },
  ],
};

export default guide;
