// The words of the page for an address that leads nowhere, src/app/global-not-found.tsx. Its language is
// chosen as the page goes out, by the address and the browser: notFoundLanguage in landingAddress.ts.

import type { LandingLocale } from '@/lib/landingCopy';
import { SITE_NAME } from '@/lib/site';

export interface NotFoundCopy {
  back: string;
  title: string;
  /** Why the visitor may be here. */
  address: string;
  /** Where to go instead: the map, and the guides on a site that has them. One sentence, whose end is the page's. */
  map: string;
  guides: string;
}

export const NOT_FOUND_COPY: Record<LandingLocale, NotFoundCopy> = {
  en: {
    back: `Back to ${SITE_NAME}`,
    title: 'This page doesn’t exist',
    address: 'The address may be old or mistyped.',
    map: 'The <map>map</map> shows the scooters near you',
    guides: ', and the <guides>city guides</guides> are all in one list',
  },
  de: {
    back: `Zurück zu ${SITE_NAME}`,
    title: 'Diese Seite gibt es nicht',
    address: 'Die Adresse ist vielleicht veraltet oder falsch geschrieben.',
    map: 'Die <map>Karte</map> zeigt die Scooter in deiner Nähe',
    guides: ', und die <guides>Stadt-Ratgeber</guides> stehen alle in einer Liste',
  },
  fr: {
    back: `Retour à ${SITE_NAME}`,
    title: 'Cette page n’existe pas',
    address: 'L’adresse est peut-être ancienne ou mal saisie.',
    map: 'La <map>carte</map> montre les trottinettes près de vous',
    guides: ', et les <guides>guides des villes</guides> sont tous réunis dans une liste',
  },
  it: {
    back: `Torna a ${SITE_NAME}`,
    title: 'Questa pagina non esiste',
    address: 'L’indirizzo potrebbe essere vecchio o scritto male.',
    map: 'La <map>mappa</map> mostra i monopattini vicino a te',
    guides: ' e le <guides>guide delle città</guides> sono tutte in un unico elenco',
  },
  nl: {
    back: `Terug naar ${SITE_NAME}`,
    title: 'Deze pagina bestaat niet',
    address: 'Het adres is misschien verouderd of verkeerd getypt.',
    map: 'Op de <map>kaart</map> zie je de steps bij jou in de buurt',
    guides: ', en de <guides>stadsgidsen</guides> staan allemaal in één lijst',
  },
  nb: {
    back: `Tilbake til ${SITE_NAME}`,
    title: 'Denne siden finnes ikke',
    address: 'Adressen er kanskje gammel eller feilskrevet.',
    map: '<map>Kartet</map> viser elsparkesyklene nær deg',
    guides: ', og <guides>byguidene</guides> er samlet i én liste',
  },
  pt: {
    back: `Voltar ao ${SITE_NAME}`,
    title: 'Esta página não existe',
    address: 'O endereço pode ser antigo ou estar mal escrito.',
    map: 'O <map>mapa</map> mostra as trotinetes perto de si',
    guides: ' e os <guides>guias das cidades</guides> estão todos numa só lista',
  },
  es: {
    back: `Volver a ${SITE_NAME}`,
    title: 'Esta página no existe',
    address: 'Puede que la dirección sea antigua o esté mal escrita.',
    map: 'El <map>mapa</map> muestra los patinetes cerca de ti',
    guides: ' y las <guides>guías de las ciudades</guides> están todas en una sola lista',
  },
  is: {
    back: `Aftur á ${SITE_NAME}`,
    title: 'Þessi síða er ekki til',
    address: 'Slóðin er kannski gömul eða rangt slegin inn.',
    map: '<map>Kortið</map> sýnir rafskúturnar nálægt þér',
    guides: ' og <guides>leiðarvísarnir</guides> eru allir á einum lista',
  },
};
