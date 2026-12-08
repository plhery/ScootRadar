// Every guide of the site, src/lib/guides.ts. In each language the order is
// the order of its list: the ones to read first at the top.

import type { Guide } from '@/lib/guides';
import swissRulesEn from './en/e-scooter-rules-switzerland';
import zurichEn from './en/e-scooters-zurich';
import swissPricesEn from './en/e-scooter-prices-switzerland';
import ukLawEn from './en/are-e-scooters-legal-uk';
import swissRulesDe from './de/e-trottinett-regeln-schweiz';
import zurichDe from './de/e-trottinett-zuerich';
import swissPricesDe from './de/e-trottinett-preise-schweiz';
import germanRulesDe from './de/e-scooter-regeln-deutschland';
import swissRulesFr from './fr/trottinette-electrique-regles-suisse';
import frenchRulesFr from './fr/trottinette-electrique-regles-france';
import swissRulesIt from './it/monopattino-elettrico-regole-svizzera';
import italianRulesIt from './it/monopattino-elettrico-regole-italia';
import belgianRulesNl from './nl/elektrische-step-regels-belgie';
import belgianRulesEn from './en/e-scooter-rules-belgium';
import norwegianRulesNb from './nb/elsparkesykkel-regler';
import norwegianRulesEn from './en/e-scooter-rules-norway';
import osloNb from './nb/elsparkesykkel-oslo';
import munichDe from './de/e-scooter-muenchen';
import lyonFr from './fr/trottinette-electrique-lyon';
import brusselsNl from './nl/deelstep-brussel';
import brusselsFr from './fr/trottinette-electrique-bruxelles';
import charleroiFr from './fr/trottinette-electrique-charleroi';
import berlinDe from './de/e-scooter-berlin';
import berlinEn from './en/e-scooters-berlin';
import romeIt from './it/monopattini-sharing-roma';
import romeEn from './en/e-scooters-rome';
import ukHireEn from './en/e-scooter-hire-uk';
import parisFr from './fr/trottinette-libre-service-paris';
import parisEn from './en/e-scooters-paris';
import bernDe from './de/e-trottinett-bern';
import bernEn from './en/e-scooters-bern';
import howToRentEn from './en/how-to-rent-an-e-scooter';
import howToRentDe from './de/e-scooter-mieten';
import howToRentFr from './fr/louer-trottinette-electrique';
import howToRentIt from './it/noleggio-monopattino-elettrico';
import howToRentNl from './nl/deelstep-huren';
import howToRentNb from './nb/leie-elsparkesykkel';
import baselDe from './de/e-trottinett-basel';
import baselEn from './en/e-scooters-basel';
import munichEn from './en/e-scooters-munich';
import osloEn from './en/e-scooters-oslo';
import brusselsEn from './en/e-scooters-brussels';
import portugueseRulesPt from './pt/trotinete-eletrica-regras-portugal';
import lisbonPt from './pt/trotinetes-lisboa';
import lisbonEn from './en/e-scooters-lisbon';
import portoPt from './pt/trotinetes-porto';
import portoEn from './en/e-scooters-porto';
import frankfurtDe from './de/e-scooter-frankfurt';
import icelandicRulesIs from './is/rafskutur-reglur';
import spanishRulesEs from './es/normativa-patinete-electrico-espana';
import reykjavikIs from './is/rafskutur-reykjavik';
import reykjavikEn from './en/e-scooters-reykjavik';
import cologneDe from './de/e-scooter-koeln';
import howToRentPt from './pt/alugar-trotinete-eletrica';
import cascaisPt from './pt/trotinetes-cascais';
import coimbraPt from './pt/trotinetes-coimbra';
import howToRentEs from './es/alquilar-patinete-electrico';
import howToRentIs from './is/leigja-rafskutu';
import marseilleFr from './fr/trottinette-electrique-marseille';
import marseilleEn from './en/e-scooters-marseille';
import bristolEn from './en/e-scooters-bristol';
import bordeauxFr from './fr/trottinette-electrique-bordeaux';
import stuttgartDe from './de/e-scooter-stuttgart';
import stuttgartEn from './en/e-scooters-stuttgart';
import winterthurDe from './de/e-trottinett-winterthur';
import tenerifeEn from './en/e-scooters-tenerife';
import tenerifeEs from './es/alquiler-patinete-electrico-tenerife-sur';
import trondheimNb from './nb/elsparkesykkel-trondheim';
import naplesIt from './it/monopattini-sharing-napoli';
import naplesEn from './en/e-scooters-naples';
import antwerpNl from './nl/deelstep-antwerpen';
import antwerpEn from './en/e-scooters-antwerp';
import lilleFr from './fr/trottinette-electrique-lille';
import liverpoolEn from './en/e-scooters-liverpool';
import nottinghamEn from './en/e-scooters-nottingham';
import norwichEn from './en/e-scooters-norwich';
import dusseldorfDe from './de/e-scooter-duesseldorf';
import dusseldorfEn from './en/e-scooters-dusseldorf';
import hanoverDe from './de/e-scooter-hannover';
import stavangerNb from './nb/elsparkesykkel-stavanger';
import stavangerEn from './en/e-scooters-stavanger';
import palermoIt from './it/monopattini-sharing-palermo';
import palermoEn from './en/e-scooters-palermo';
import stGallenDe from './de/e-trottinett-st-gallen';
import grenobleFr from './fr/trottinette-electrique-grenoble';
import karlsruheDe from './de/e-scooter-karlsruhe';
import freiburgDe from './de/e-scooter-freiburg';
import wuppertalDe from './de/e-scooter-wuppertal';
import leipzigDe from './de/e-scooter-leipzig';
import leipzigEn from './en/e-scooters-leipzig';
import mannheimDe from './de/e-scooter-mannheim';
import tromsoNb from './nb/elsparkesykkel-tromso';
import tromsoEn from './en/e-scooters-tromso';
import munsterDe from './de/e-scooter-muenster';
import kristiansandNb from './nb/elsparkesykkel-kristiansand';
import fredrikstadNb from './nb/elsparkesykkel-fredrikstad';
import leHavreFr from './fr/trottinette-electrique-le-havre';
import saintQuentinEnYvelinesFr from './fr/trottinette-electrique-saint-quentin-en-yvelines';
import angersFr from './fr/trottinette-electrique-angers';
import rhodesEn from './en/e-scooters-rhodes';
import kosEn from './en/e-scooters-kos';
import rigaEn from './en/e-scooters-riga';
import fuerteventuraEn from './en/e-scooters-fuerteventura';
import dubaiEn from './en/e-scooters-dubai';
import abuDhabiEn from './en/e-scooters-abu-dhabi';
import telAvivEn from './en/e-scooters-tel-aviv';
import washingtonEn from './en/e-scooters-washington-dc';
import chicagoEn from './en/e-scooters-chicago';
import seattleEn from './en/e-scooters-seattle';
import calgaryEn from './en/e-scooters-calgary';
import aucklandEn from './en/e-scooters-auckland';
import fuerteventuraEs from './es/alquiler-patinete-electrico-fuerteventura';
import torreviejaEs from './es/alquiler-patinete-electrico-torrevieja';
import cataniaIt from './it/monopattini-sharing-catania';
import losAngelesEn from './en/e-scooters-los-angeles';
import essenDe from './de/e-scooter-essen';
import essenEn from './en/e-scooters-essen';
import baerumNb from './nb/elsparkesykkel-baerum';
import newYorkEn from './en/e-scooters-new-york';
import sanFranciscoEn from './en/e-scooters-san-francisco';
import heidelbergDe from './de/e-scooter-heidelberg';
import heidelbergEn from './en/e-scooters-heidelberg';
import edmontonEn from './en/e-scooters-edmonton';
import atlantaEn from './en/e-scooters-atlanta';
import baltimoreEn from './en/e-scooters-baltimore';
import kaiserslauternDe from './de/e-scooter-kaiserslautern';
import lillestromNb from './nb/elsparkesykkel-lillestrom';
import denverEn from './en/e-scooters-denver';
import coloradoSpringsEn from './en/e-scooters-colorado-springs';
import norfolkEn from './en/e-scooters-norfolk';
import aachenDe from './de/e-scooter-aachen';
import vancouverEn from './en/e-scooters-vancouver';
import sandefjordNb from './nb/elsparkesykkel-sandefjord';
import tubingenDe from './de/e-scooter-tuebingen';
import detroitEn from './en/e-scooters-detroit';
import bournemouthEn from './en/e-scooters-bournemouth';
import alesundNb from './nb/elsparkesykkel-alesund';
import ostendNl from './nl/deelstep-oostende';
import columbusEn from './en/e-scooters-columbus';
import skienNb from './nb/elsparkesykkel-skien';
import portimaoPt from './pt/trotinetes-portimao';
import ottawaEn from './en/e-scooters-ottawa';
import mississaugaEn from './en/e-scooters-mississauga';
import halifaxEn from './en/e-scooters-halifax';
import ajaxEn from './en/e-scooters-ajax';
import hamiltonOntarioEn from './en/e-scooters-hamilton-ontario';
import charlottesvilleEn from './en/e-scooters-charlottesville';
import berkeleyEn from './en/e-scooters-berkeley';
import konstanzDe from './de/e-scooter-konstanz';
import tonsbergNb from './nb/elsparkesykkel-tonsberg';
import sanAntonioEn from './en/e-scooters-san-antonio';
import bodoNb from './nb/elsparkesykkel-bodo';
import tempeEn from './en/e-scooters-tempe';
import askerNb from './nb/elsparkesykkel-asker';
import nashvilleEn from './en/e-scooters-nashville';
import flughafenZuerichDe from './de/e-trottinett-flughafen-zuerich';
import gainesvilleEn from './en/e-scooters-gainesville';
import zurichAirportEn from './en/e-scooters-zurich-airport';
import santaMonicaEn from './en/e-scooters-santa-monica';
import leedsEn from './en/e-scooters-leeds';
import christchurchEn from './en/e-scooters-christchurch';
import wellingtonEn from './en/e-scooters-wellington';
import brightonEn from './en/e-scooters-brighton';
import erfurtDe from './de/e-scooter-erfurt';
import potsdamDe from './de/e-scooter-potsdam';
import regensburgDe from './de/e-scooter-regensburg';
import heilbronnDe from './de/e-scooter-heilbronn';
import plymouthEn from './en/e-scooters-plymouth';
import wuerzburgDe from './de/e-scooter-wuerzburg';
import goettingenDe from './de/e-scooter-goettingen';
import pforzheimDe from './de/e-scooter-pforzheim';
import sanDiegoEn from './en/e-scooters-san-diego';
import reutlingenDe from './de/e-scooter-reutlingen';
import phoenixEn from './en/e-scooters-phoenix';
import villingenSchwenningenDe from './de/e-scooter-villingen-schwenningen';
import openingHoursNb from './nb/elsparkesykkel-apningstider';
import oeirasPt from './pt/trotinetes-oeiras';
import matosinhosPt from './pt/trotinetes-matosinhos';
import bielDe from './de/e-trottinett-biel';
import gijonEs from './es/alquiler-patinete-electrico-gijon';
import bathEn from './en/e-scooters-bath';
import mechelenNl from './nl/deelstep-mechelen';
import cherbourgFr from './fr/trottinette-electrique-cherbourg';
import hamburgDe from './de/e-scooter-hamburg';
import milanIt from './it/monopattini-sharing-milano';
import milanEn from './en/e-scooters-milan';
import londonEn from './en/e-scooters-london';
import nurembergDe from './de/e-scooter-nuernberg';
import nurembergEn from './en/e-scooters-nuremberg';
import bonnDe from './de/e-scooter-bonn';
import kielDe from './de/e-scooter-kiel';
import dortmundDe from './de/e-scooter-dortmund';
import wiesbadenDe from './de/e-scooter-wiesbaden';
import turinIt from './it/monopattini-sharing-torino';
import turinEn from './en/e-scooters-turin';
import duisburgDe from './de/e-scooter-duisburg';
import saarbrueckenDe from './de/e-scooter-saarbruecken';
import moenchengladbachDe from './de/e-scooter-moenchengladbach';
import kasselDe from './de/e-scooter-kassel';
import braunschweigDe from './de/e-scooter-braunschweig';
import wienDe from './de/e-scooter-wien';
import viennaEn from './en/e-scooters-vienna';
import osnabrueckDe from './de/e-scooter-osnabrueck';
import northamptonEn from './en/e-scooters-northampton';
import oxfordEn from './en/e-scooters-oxford';
import ingolstadtDe from './de/e-scooter-ingolstadt';
import bielefeldDe from './de/e-scooter-bielefeld';
import southamptonEn from './en/e-scooters-southampton';
import cambridgeEn from './en/e-scooters-cambridge';
import cheltenhamEn from './en/e-scooters-cheltenham';
import padovaIt from './it/monopattini-sharing-padova';
import portlandEn from './en/e-scooters-portland';
import bremenDe from './de/e-scooter-bremen';
import bremenEn from './en/e-scooters-bremen';
import rostockDe from './de/e-scooter-rostock';
import paderbornDe from './de/e-scooter-paderborn';
import augsburgDe from './de/e-scooter-augsburg';
import flensburgDe from './de/e-scooter-flensburg';
import birminghamEn from './en/e-scooters-birmingham';
import miltonKeynesEn from './en/e-scooters-milton-keynes';
import wolfsburgDe from './de/e-scooter-wolfsburg';
import ulmDe from './de/e-scooter-ulm';
import salfordEn from './en/e-scooters-salford';
import liegeFr from './fr/trottinette-electrique-liege';
import santiagoEs from './es/scooters-electricos-santiago-chile';
import saoPauloEn from './en/e-scooters-sao-paulo';
import helsinkiEn from './en/e-scooters-helsinki';
import gdanskEn from './en/e-scooters-gdansk';
import warsawEn from './en/e-scooters-warsaw';
import stockholmEn from './en/e-scooters-stockholm';
import krakowEn from './en/e-scooters-krakow';
import istanbulEn from './en/e-scooters-istanbul';
import portoAlegreEn from './en/e-scooters-porto-alegre';
import florianopolisEn from './en/e-scooters-florianopolis';
import bucharestEn from './en/e-scooters-bucharest';
import seoulEn from './en/e-scooters-seoul';
import poznanEn from './en/e-scooters-poznan';
import tallinnEn from './en/e-scooters-tallinn';
import curitibaEn from './en/e-scooters-curitiba';
import monterreyEs from './es/scooters-electricos-monterrey';
import monterreyEn from './en/e-scooters-monterrey';
import wroclawEn from './en/e-scooters-wroclaw';
import antalyaEn from './en/e-scooters-antalya';
import tokyoEn from './en/e-scooters-tokyo';
import yokohamaEn from './en/e-scooters-yokohama';
import budapestEn from './en/e-scooters-budapest';
import recifeEn from './en/e-scooters-recife';
import newarkEn from './en/e-scooters-newark';
import campoGrandeEn from './en/e-scooters-campo-grande';
import fayettevilleEn from './en/e-scooters-fayetteville';
import indianapolisEn from './en/e-scooters-indianapolis';
import tampaEn from './en/e-scooters-tampa';
import stPetersburgEn from './en/e-scooters-st-petersburg';
import saltLakeCityEn from './en/e-scooters-salt-lake-city';
import clevelandEn from './en/e-scooters-cleveland';
import richmondEn from './en/e-scooters-richmond';
import dallasEn from './en/e-scooters-dallas';
import minneapolisEn from './en/e-scooters-minneapolis';
import stPaulEn from './en/e-scooters-st-paul';
import raleighEn from './en/e-scooters-raleigh';
import camposDoJordaoEn from './en/e-scooters-campos-do-jordao';
import durhamEn from './en/e-scooters-durham';
import lexingtonEn from './en/e-scooters-lexington';
import culverCityEn from './en/e-scooters-culver-city';
import fairfaxEn from './en/e-scooters-fairfax';
import bariIt from './it/monopattini-sharing-bari';
import darmstadtDe from './de/e-scooter-darmstadt';
import bochumDe from './de/e-scooter-bochum';
import mainzDe from './de/e-scooter-mainz';
import veronaIt from './it/monopattini-sharing-verona';
import luebeckDe from './de/e-scooter-luebeck';
import oberhausenDe from './de/e-scooter-oberhausen';
import neussDe from './de/e-scooter-neuss';
import muelheimDe from './de/e-scooter-muelheim';
import linzDe from './de/e-scooter-linz';
import hagenDe from './de/e-scooter-hagen';
import oldenburgDe from './de/e-scooter-oldenburg';
import dresdenDe from './de/e-scooter-dresden';
import dresdenEn from './en/e-scooters-dresden';
import magdeburgDe from './de/e-scooter-magdeburg';
import halleDe from './de/e-scooter-halle';
import hammDe from './de/e-scooter-hamm';
import chemnitzDe from './de/e-scooter-chemnitz';
import solingenDe from './de/e-scooter-solingen';
import fuerthDe from './de/e-scooter-fuerth';
import bergenNb from './nb/elsparkesykkel-bergen';
import bergenEn from './en/e-scooters-bergen';
import innsbruckDe from './de/e-scooter-innsbruck';
import malmoEn from './en/e-scooters-malmo';
import austinEn from './en/e-scooters-austin';
import gothenburgEn from './en/e-scooters-gothenburg';
import halmstadEn from './en/e-scooters-halmstad';
import sindelfingenDe from './de/e-scooter-sindelfingen';
import tampereEn from './en/e-scooters-tampere';
import linkopingEn from './en/e-scooters-linkoping';
import vaxjoEn from './en/e-scooters-vaxjo';
import osakaEn from './en/e-scooters-osaka';
import milwaukeeEn from './en/e-scooters-milwaukee';
import turkuEn from './en/e-scooters-turku';
import uppsalaEn from './en/e-scooters-uppsala';
import orebroEn from './en/e-scooters-orebro';
import eskilstunaEn from './en/e-scooters-eskilstuna';
import spokaneEn from './en/e-scooters-spokane';
import charlotteEn from './en/e-scooters-charlotte';
import winstonSalemEn from './en/e-scooters-winston-salem';
import sacramentoEn from './en/e-scooters-sacramento';
import longBeachEn from './en/e-scooters-long-beach';
import kyotoEn from './en/e-scooters-kyoto';
import boiseEn from './en/e-scooters-boise';
import jyvaskylaEn from './en/e-scooters-jyvaskyla';
import arlingtonEn from './en/e-scooters-arlington';
import ramatGanEn from './en/e-scooters-ramat-gan';
import sanJoseEn from './en/e-scooters-san-jose';
import oaklandEn from './en/e-scooters-oakland';
import albuquerqueEn from './en/e-scooters-albuquerque';
import vasterasEn from './en/e-scooters-vasteras';
import borasEn from './en/e-scooters-boras';
import norrkopingEn from './en/e-scooters-norrkoping';
import vinaDelMarEs from './es/scooters-electricos-vina-del-mar';
import gavleEn from './en/e-scooters-gavle';
import boulderEn from './en/e-scooters-boulder';
import fortCollinsEn from './en/e-scooters-fort-collins';
import yonkersEn from './en/e-scooters-yonkers';
import newRochelleEn from './en/e-scooters-new-rochelle';
import hartfordEn from './en/e-scooters-hartford';
import nagoyaEn from './en/e-scooters-nagoya';
import hiroshimaEn from './en/e-scooters-hiroshima';
import orlandoEn from './en/e-scooters-orlando';
import lahtiEn from './en/e-scooters-lahti';
import hamiltonEn from './en/e-scooters-hamilton';
import omahaEn from './en/e-scooters-omaha';
import tucsonEn from './en/e-scooters-tucson';
import petahTikvaEn from './en/e-scooters-petah-tikva';
import helsingborgEn from './en/e-scooters-helsingborg';
import kansasCityEn from './en/e-scooters-kansas-city';
import manhattanKansasEn from './en/e-scooters-manhattan-kansas';
import ashdodEn from './en/e-scooters-ashdod';
import namurFr from './fr/trottinette-electrique-namur';
import poitiersFr from './fr/trottinette-electrique-poitiers';
import tulsaEn from './en/e-scooters-tulsa';
import mobileAlabamaEn from './en/e-scooters-mobile-alabama';
import szekesfehervarEn from './en/e-scooters-szekesfehervar';
import szombathelyEn from './en/e-scooters-szombathely';
import riminiIt from './it/monopattini-sharing-rimini';
import dunedinEn from './en/e-scooters-dunedin';
import lanzaroteEn from './en/e-scooters-lanzarote';
import chelmsfordEn from './en/e-scooters-chelmsford';
import laSerenaEs from './es/scooters-electricos-la-serena';
import hildesheimDe from './de/e-scooter-hildesheim';
import palmerstonNorthEn from './en/e-scooters-palmerston-north';
import taurangaEn from './en/e-scooters-tauranga';
import puertoMonttEs from './es/scooters-electricos-puerto-montt';
import temucoEs from './es/scooters-electricos-temuco';
import elmshornDe from './de/e-scooter-elmshorn';
import recklinghausenDe from './de/e-scooter-recklinghausen';
import erlangenDe from './de/e-scooter-erlangen';
import puconEs from './es/scooters-electricos-pucon';
import rancaguaEs from './es/scooters-electricos-rancagua';
import cottbusDe from './de/e-scooter-cottbus';
import bryneNb from './nb/elsparkesykkel-bryne';
import mossNb from './nb/elsparkesykkel-moss';
import portsmouthEn from './en/e-scooters-portsmouth';
import isleOfWightEn from './en/e-scooters-isle-of-wight';
import aylesburyEn from './en/e-scooters-aylesbury';
import arendalNb from './nb/elsparkesykkel-arendal';
import friedrichshafenDe from './de/e-scooter-friedrichshafen';
import larvikNb from './nb/elsparkesykkel-larvik';
import neumuensterDe from './de/e-scooter-neumuenster';
import sloughEn from './en/e-scooters-slough';
import esteponaEn from './en/e-scooters-estepona';
import knarvikNb from './nb/elsparkesykkel-knarvik';
import jenaDe from './de/e-scooter-jena';
import schwerinDe from './de/e-scooter-schwerin';
import gloucesterEn from './en/e-scooters-gloucester';
import santaCruzDeTenerifeEs from './es/alquiler-patinete-electrico-santa-cruz-de-tenerife';
import vilniusEn from './en/e-scooters-vilnius';
import tartuEn from './en/e-scooters-tartu';
import parnuEn from './en/e-scooters-parnu';
import bergamoIt from './it/monopattini-sharing-bergamo';
import grimstadNb from './nb/elsparkesykkel-grimstad';
import lodzEn from './en/e-scooters-lodz';
import szczecinEn from './en/e-scooters-szczecin';
import torunEn from './en/e-scooters-torun';
import katowiceEn from './en/e-scooters-katowice';
import bydgoszczEn from './en/e-scooters-bydgoszcz';
import kaunasEn from './en/e-scooters-kaunas';
import clujNapocaEn from './en/e-scooters-cluj-napoca';
import sibiuEn from './en/e-scooters-sibiu';
import ferraraIt from './it/monopattini-sharing-ferrara';
import reggioEmiliaIt from './it/monopattini-sharing-reggio-emilia';
import singenDe from './de/e-scooter-singen';
import bremerhavenDe from './de/e-scooter-bremerhaven';
import klagenfurtDe from './de/e-scooter-klagenfurt';
import sanktAugustinDe from './de/e-scooter-sankt-augustin';
import pinnebergDe from './de/e-scooter-pinneberg';
import meerbuschDe from './de/e-scooter-meerbusch';
import welsDe from './de/e-scooter-wels';
import szegedEn from './en/e-scooters-szeged';
import athensEn from './en/e-scooters-athens';
import thessalonikiEn from './en/e-scooters-thessaloniki';
import heraklionEn from './en/e-scooters-heraklion';
import rethymnoEn from './en/e-scooters-rethymno';
import copenhagenEn from './en/e-scooters-copenhagen';
import aarhusEn from './en/e-scooters-aarhus';
import odenseEn from './en/e-scooters-odense';
import sotraNb from './nb/elsparkesykkel-sotra';
import parmaIt from './it/monopattini-sharing-parma';
import parmaEn from './en/e-scooters-parma';
import piacenzaIt from './it/monopattini-sharing-piacenza';
import piacenzaEn from './en/e-scooters-piacenza';
import vicenzaIt from './it/monopattini-sharing-vicenza';
import vicenzaEn from './en/e-scooters-vicenza';
import lecceIt from './it/monopattini-sharing-lecce';
import lecceEn from './en/e-scooters-lecce';
import algheroIt from './it/monopattini-sharing-alghero';
import algheroEn from './en/e-scooters-alghero';
import imperiaIt from './it/monopattini-sharing-imperia';
import imperiaEn from './en/e-scooters-imperia';
import eilatEn from './en/e-scooters-eilat';
import holonEn from './en/e-scooters-holon';
import batYamEn from './en/e-scooters-bat-yam';
import ludwigshafenDe from './de/e-scooter-ludwigshafen';
import herneDe from './de/e-scooter-herne';
import modenaIt from './it/monopattini-sharing-modena';
import modenaEn from './en/e-scooters-modena';
import herzliyaEn from './en/e-scooters-herzliya';
import herfordDe from './de/e-scooter-herford';
import langenfeldDe from './de/e-scooter-langenfeld';
import ruesselsheimDe from './de/e-scooter-ruesselsheim';
import siegburgDe from './de/e-scooter-siegburg';
import rheineDe from './de/e-scooter-rheine';
import laatzenDe from './de/e-scooter-laatzen';
import germeringDe from './de/e-scooter-germering';
import ludwigsburgDe from './de/e-scooter-ludwigsburg';
import hamburgEn from './en/e-scooters-hamburg';
import santiagoEn from './en/e-scooters-santiago';
import richmondBcEn from './en/e-scooters-richmond-bc';
import napierEn from './en/e-scooters-napier';
import faroEn from './en/e-scooters-faro';
import highWycombeEn from './en/e-scooters-high-wycombe';
import germanRulesEn from './en/e-scooter-rules-germany';
import cologneEn from './en/e-scooters-cologne';
import portugueseRulesEn from './en/e-scooter-rules-portugal';
import newPlymouthEn from './en/e-scooters-new-plymouth';
import frankfurtEn from './en/e-scooters-frankfurt';
import vinaDelMarEn from './en/e-scooters-vina-del-mar';
import coquitlamEn from './en/e-scooters-coquitlam';
import faroPt from './pt/trotinetes-faro';
import hanoverEn from './en/e-scooters-hanover';
import busanEn from './en/e-scooters-busan';
import louisvilleEn from './en/e-scooters-louisville';
import birminghamAlEn from './en/e-scooters-birmingham-al';
import incheonEn from './en/e-scooters-incheon';

export const GUIDES: readonly Guide[] = [
  swissRulesEn,
  howToRentEn,
  swissPricesEn,
  zurichEn,
  baselEn,
  bernEn,
  ukLawEn,
  ukHireEn,
  bristolEn,
  liverpoolEn,
  nottinghamEn,
  norwichEn,
  berlinEn,
  munichEn,
  hamburgEn,
  parisEn,
  romeEn,
  brusselsEn,
  lisbonEn,
  portoEn,
  osloEn,
  tromsoEn,
  reykjavikEn,
  tenerifeEn,
  fuerteventuraEn,
  rhodesEn,
  kosEn,
  rigaEn,
  dubaiEn,
  abuDhabiEn,
  telAvivEn,
  washingtonEn,
  chicagoEn,
  seattleEn,
  calgaryEn,
  aucklandEn,
  swissRulesDe,
  howToRentDe,
  swissPricesDe,
  zurichDe,
  baselDe,
  bernDe,
  winterthurDe,
  stGallenDe,
  germanRulesDe,
  germanRulesEn,
  berlinDe,
  munichDe,
  cologneDe,
  cologneEn,
  frankfurtDe,
  frankfurtEn,
  stuttgartDe,
  stuttgartEn,
  dusseldorfDe,
  dusseldorfEn,
  hanoverDe,
  hanoverEn,
  karlsruheDe,
  munsterDe,
  freiburgDe,
  wuppertalDe,
  leipzigDe,
  leipzigEn,
  mannheimDe,
  swissRulesFr,
  howToRentFr,
  frenchRulesFr,
  parisFr,
  lyonFr,
  marseilleFr,
  marseilleEn,
  bordeauxFr,
  lilleFr,
  grenobleFr,
  leHavreFr,
  saintQuentinEnYvelinesFr,
  angersFr,
  brusselsFr,
  charleroiFr,
  swissRulesIt,
  howToRentIt,
  italianRulesIt,
  romeIt,
  naplesIt,
  naplesEn,
  palermoIt,
  palermoEn,
  cataniaIt,
  belgianRulesNl,
  belgianRulesEn,
  howToRentNl,
  brusselsNl,
  antwerpNl,
  antwerpEn,
  norwegianRulesNb,
  norwegianRulesEn,
  howToRentNb,
  osloNb,
  trondheimNb,
  stavangerNb,
  stavangerEn,
  tromsoNb,
  kristiansandNb,
  fredrikstadNb,
  portugueseRulesPt,
  portugueseRulesEn,
  howToRentPt,
  lisbonPt,
  portoPt,
  faroPt,
  faroEn,
  cascaisPt,
  coimbraPt,
  spanishRulesEs,
  howToRentEs,
  tenerifeEs,
  fuerteventuraEs,
  torreviejaEs,
  icelandicRulesIs,
  howToRentIs,
  reykjavikIs,
  essenDe,
  essenEn,
  losAngelesEn,
  baerumNb,
  newYorkEn,
  sanFranciscoEn,
  heidelbergDe,
  heidelbergEn,
  edmontonEn,
  atlantaEn,
  baltimoreEn,
  kaiserslauternDe,
  lillestromNb,
  denverEn,
  coloradoSpringsEn,
  norfolkEn,
  aachenDe,
  vancouverEn,
  richmondBcEn,
  coquitlamEn,
  sandefjordNb,
  tubingenDe,
  detroitEn,
  bournemouthEn,
  alesundNb,
  ostendNl,
  columbusEn,
  skienNb,
  portimaoPt,
  ottawaEn,
  mississaugaEn,
  halifaxEn,
  ajaxEn,
  hamiltonOntarioEn,
  charlottesvilleEn,
  berkeleyEn,
  konstanzDe,
  tonsbergNb,
  sanAntonioEn,
  bodoNb,
  tempeEn,
  askerNb,
  nashvilleEn,
  flughafenZuerichDe,
  gainesvilleEn,
  zurichAirportEn,
  santaMonicaEn,
  leedsEn,
  christchurchEn,
  wellingtonEn,
  brightonEn,
  erfurtDe,
  potsdamDe,
  regensburgDe,
  heilbronnDe,
  plymouthEn,
  wuerzburgDe,
  goettingenDe,
  pforzheimDe,
  sanDiegoEn,
  reutlingenDe,
  phoenixEn,
  villingenSchwenningenDe,
  openingHoursNb,
  oeirasPt,
  matosinhosPt,
  bielDe,
  gijonEs,
  bathEn,
  mechelenNl,
  cherbourgFr,
  hamburgDe,
  milanIt,
  milanEn,
  londonEn,
  nurembergDe,
  nurembergEn,
  bonnDe,
  kielDe,
  dortmundDe,
  wiesbadenDe,
  turinIt,
  turinEn,
  duisburgDe,
  saarbrueckenDe,
  moenchengladbachDe,
  kasselDe,
  braunschweigDe,
  wienDe,
  viennaEn,
  osnabrueckDe,
  northamptonEn,
  oxfordEn,
  ingolstadtDe,
  bielefeldDe,
  southamptonEn,
  cambridgeEn,
  cheltenhamEn,
  padovaIt,
  portlandEn,
  bremenDe,
  bremenEn,
  rostockDe,
  paderbornDe,
  augsburgDe,
  flensburgDe,
  birminghamEn,
  miltonKeynesEn,
  wolfsburgDe,
  ulmDe,
  salfordEn,
  liegeFr,
  santiagoEs,
  santiagoEn,
  saoPauloEn,
  helsinkiEn,
  gdanskEn,
  warsawEn,
  stockholmEn,
  krakowEn,
  istanbulEn,
  portoAlegreEn,
  florianopolisEn,
  bucharestEn,
  seoulEn,
  busanEn,
  incheonEn,
  poznanEn,
  tallinnEn,
  curitibaEn,
  monterreyEs,
  monterreyEn,
  wroclawEn,
  antalyaEn,
  tokyoEn,
  yokohamaEn,
  budapestEn,
  recifeEn,
  newarkEn,
  campoGrandeEn,
  fayettevilleEn,
  indianapolisEn,
  tampaEn,
  stPetersburgEn,
  saltLakeCityEn,
  clevelandEn,
  richmondEn,
  dallasEn,
  minneapolisEn,
  stPaulEn,
  raleighEn,
  camposDoJordaoEn,
  durhamEn,
  lexingtonEn,
  culverCityEn,
  fairfaxEn,
  bariIt,
  darmstadtDe,
  bochumDe,
  mainzDe,
  veronaIt,
  luebeckDe,
  oberhausenDe,
  neussDe,
  muelheimDe,
  linzDe,
  hagenDe,
  oldenburgDe,
  dresdenDe,
  dresdenEn,
  magdeburgDe,
  halleDe,
  hammDe,
  chemnitzDe,
  solingenDe,
  fuerthDe,
  bergenNb,
  bergenEn,
  innsbruckDe,
  malmoEn,
  austinEn,
  gothenburgEn,
  halmstadEn,
  sindelfingenDe,
  tampereEn,
  linkopingEn,
  vaxjoEn,
  osakaEn,
  milwaukeeEn,
  turkuEn,
  uppsalaEn,
  orebroEn,
  eskilstunaEn,
  spokaneEn,
  charlotteEn,
  winstonSalemEn,
  sacramentoEn,
  longBeachEn,
  kyotoEn,
  boiseEn,
  jyvaskylaEn,
  arlingtonEn,
  ramatGanEn,
  sanJoseEn,
  oaklandEn,
  albuquerqueEn,
  vasterasEn,
  borasEn,
  norrkopingEn,
  vinaDelMarEs,
  vinaDelMarEn,
  gavleEn,
  boulderEn,
  fortCollinsEn,
  yonkersEn,
  newRochelleEn,
  hartfordEn,
  nagoyaEn,
  hiroshimaEn,
  orlandoEn,
  lahtiEn,
  hamiltonEn,
  omahaEn,
  tucsonEn,
  petahTikvaEn,
  helsingborgEn,
  kansasCityEn,
  manhattanKansasEn,
  ashdodEn,
  namurFr,
  poitiersFr,
  tulsaEn,
  mobileAlabamaEn,
  louisvilleEn,
  birminghamAlEn,
  szekesfehervarEn,
  szombathelyEn,
  riminiIt,
  dunedinEn,
  lanzaroteEn,
  chelmsfordEn,
  laSerenaEs,
  hildesheimDe,
  palmerstonNorthEn,
  taurangaEn,
  napierEn,
  newPlymouthEn,
  puertoMonttEs,
  temucoEs,
  elmshornDe,
  recklinghausenDe,
  erlangenDe,
  puconEs,
  rancaguaEs,
  cottbusDe,
  bryneNb,
  mossNb,
  portsmouthEn,
  isleOfWightEn,
  aylesburyEn,
  highWycombeEn,
  arendalNb,
  friedrichshafenDe,
  larvikNb,
  neumuensterDe,
  sloughEn,
  esteponaEn,
  knarvikNb,
  jenaDe,
  schwerinDe,
  gloucesterEn,
  santaCruzDeTenerifeEs,
  vilniusEn,
  tartuEn,
  parnuEn,
  bergamoIt,
  grimstadNb,
  lodzEn,
  szczecinEn,
  torunEn,
  katowiceEn,
  bydgoszczEn,
  kaunasEn,
  clujNapocaEn,
  sibiuEn,
  ferraraIt,
  reggioEmiliaIt,
  singenDe,
  bremerhavenDe,
  klagenfurtDe,
  sanktAugustinDe,
  pinnebergDe,
  meerbuschDe,
  welsDe,
  szegedEn,
  athensEn,
  thessalonikiEn,
  heraklionEn,
  rethymnoEn,
  copenhagenEn,
  aarhusEn,
  odenseEn,
  sotraNb,
  parmaIt,
  parmaEn,
  piacenzaIt,
  piacenzaEn,
  vicenzaIt,
  vicenzaEn,
  lecceIt,
  lecceEn,
  algheroIt,
  algheroEn,
  imperiaIt,
  imperiaEn,
  eilatEn,
  holonEn,
  batYamEn,
  ludwigshafenDe,
  herneDe,
  modenaIt,
  modenaEn,
  herzliyaEn,
  herfordDe,
  langenfeldDe,
  ruesselsheimDe,
  siegburgDe,
  rheineDe,
  laatzenDe,
  germeringDe,
  ludwigsburgDe,
];
