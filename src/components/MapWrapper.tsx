'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState, type ComponentType } from 'react';
import { preload } from 'react-dom';
import { track } from '@/lib/analytics';
import type { MapViewport } from '@/lib/geo';
import type { BikeStation, ParkingLocation, ScooterCluster, Vehicle } from '@/lib/types';
import type { CityGroup } from '@/lib/clustering';
import type { AddressResult } from '@/components/AddressSearch';
import type { MapStyleName, ThemeName } from '@/lib/clientParams';
import type { RefObject } from 'react';
import type { WalkView } from '@/lib/walkState';
import type { MapPopover, MarkerLookup } from './MapComponent';
import type { MapZone } from '@/lib/zones';
import type { LastSeenStatus } from '@/lib/scooterDataState';
import type { RuleZoneShape } from '@/lib/ruleZones';
import type { VehicleMode } from '@/lib/vehicleMode';
import { bringChunk } from './lostChunk';

// The map's code, Leaflet's with it, is asked for as soon as the page's own has run, not once the page has
// hydrated and first drawn it: on a slow phone that is a few hundred milliseconds sooner to the first scooters.
if (typeof window !== 'undefined') void import('./MapComponent');
// And the page itself names it, so that the browser asks for it before that (mapCode.ts). Next names the code of a part
// of the page that the server renders too, which the map can't be: this one is, and is nothing. It doesn't wait for the
// map's code, or the page would be dead until then.
const Nothing = () => null;
const MapCode = dynamic(() => {
  if (typeof window !== 'undefined') void import('./MapComponent');
  return Promise.resolve({ default: Nothing });
}, { loading: Nothing });

interface MapWrapperProps {
  parking?: ParkingLocation[];
  zones?: MapZone[];
  ruleZones?: RuleZoneShape[];
  vehicles: Vehicle[];
  clusters: CityGroup[];
  clustered: boolean;
  lastSeenVehicles?: Vehicle[];
  lastSeenClusters?: ScooterCluster[];
  lastSeenProviders?: Readonly<Record<string, LastSeenStatus>>;
  origin: [number, number];
  initialZoom: number;
  distanceOrigin: [number, number] | null;
  userLocation: [number, number] | null;
  headingEnabled: boolean;
  focusLocation: [number, number] | null;
  focusZoom: number | null;
  focusVersion: number;
  destination: AddressResult | null;
  onViewportChange: (bounds: MapViewport, zoom: number) => void;
  selectedVehicleKey: string | null;
  onVehicleSelect: (vehicle: Vehicle) => void;
  selectedParkingId: string | null;
  onParkingSelect: (location: ParkingLocation) => void;
  stations?: BikeStation[];
  selectedStationId?: string | null;
  onStationSelect?: (station: BikeStation) => void;
  onMapClick?: () => void;
  revealAboveDock?: boolean;
  walk?: WalkView | null;
  hoverTips?: boolean;
  popover?: MapPopover | null;
  zoomStep?: { direction: 1 | -1; version: number };
  markerLookupRef?: RefObject<MarkerLookup | null>;
  theme?: ThemeName;
  mapStyle?: MapStyleName;
  vehicleMode?: VehicleMode;
}

export default function MapWrapper(props: MapWrapperProps) {
  // The map itself, never on the server, which Leaflet can't run on. Set as any state once its code is here, not by
  // next/dynamic: React shows what a Suspense boundary waited for no sooner than 300 ms after the last placeholder it
  // showed, here nothing at all, and the map was held up by as much on every phone.
  const [map, setMap] = useState<{ Component: ComponentType<MapWrapperProps> } | { failure: unknown } | null>(null);
  useEffect(() => {
    return bringChunk(() => import('./MapComponent'), ({ default: Component }, lost) => {
      setMap({ Component });
      // Files of the map, or of the page (lostScripts.ts), that the line lost on the way: counted once they are here.
      if (lost || window.scooterFilesLost) track('data_error', { result: 'page_files' });
      window.scooterFilesLost = false;
    }, failure => setMap({ failure }));
  }, []);
  // A map whose code came and doesn't run fails the page, and its report, as the page's own code would. One whose code
  // is lost on the way doesn't: the page says itself that it is offline.
  if (map && 'failure' in map) throw map.failure;
  // The address of the tiles' build (groundTileUrl in quietGround.ts), asked for with the page while the map's
  // code is on its way, not after it: the map then asks for its first tiles at once, on a connection already
  // open. Anonymous, as its fetch asks, or the browser would not hand it over.
  preload('https://tiles.openfreemap.org/planet', { as: 'fetch', crossOrigin: 'anonymous' });
  return (
    <>
      <MapCode />
      {map && <map.Component {...props} />}
    </>
  );
}
