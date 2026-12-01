import { readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { RegionalScooterSystem } from '../src/lib/regionalScooterSystems';
import catalog from '../data/ryde-bridge-areas.json';
import { boundsContainPoint, polygonContainsPoint } from '../src/lib/geo';
import type { CollectableScooterFeed, SourceVehicles } from '../src/lib/scooterFeeds';
import type { MapBounds, Vehicle } from '../src/lib/types';
import { LAST_SEEN_MAX_AGE_MS } from '../src/lib/dataFreshness';
import { daytimeSweeps } from './appMapCadence';
import { ringsMeetBounds } from './nearestSweep';
import { currentCollection, takeNearest } from './sweeps';
import { RydeBroker, type RydeObservation } from './rydeBridge';

export interface RydeArea {
  id: string; cityId: number; country: 'NO' | 'SE' | 'FI' | 'DE'; city: string;
  bounds: MapBounds; rings: [number, number][][];
  geometryEvidence: string; coverageEvidence: string; coverageValidated: boolean;
  uptimeEvidence: string; uptimeValidated: boolean;
  saturationCount: number; cellM: number;
  tiles?: MapBounds[]; productionPilot?: boolean; geometryKind?: string; excludeBounds?: MapBounds[];
}
interface Cell { bounds: MapBounds; depth: number }
export interface RydeScan {
  observations: (RydeObservation & { observedAt: number })[]; observedAt: number;
  requests: number; unfinished: number; complete: boolean;
}
/**
 * A scan's budget. Its reads share the one worker with every other group being swept, so the reads
 * bound its cost and the time only stops one that outlasts any fair share of them. On 4 November 2026
 * the worker answered about nine reads a minute; central Turku's group got one every 26 seconds or so,
 * and had made 24 of the 34 or so reads it needed when its ten minutes ran out (SCOOTRADAR-CACHE-66).
 * A saturated cell is quartered up to six times, to circles of about 12 m on Linköping's 1 km cells.
 * With three, to 97 m, the racks by Linköping's station failed every scan while they held more than
 * about 120 scooters (150 to 215 at weekends): one or two of their 97 m reads still came back with
 * Ryde's 100, and group 025 expired from 14 November 2026 at 01:12 UTC, with Uppsala's station and
 * Turku's on other days. The densest circles seen there from 6 to 14 November held at most 131 at
 * 49 m, 102 at 24 m and 77 at 12 m; a deeper quarter costs about four reads, within the 80.
 */
export const RYDE_SCAN_LIMITS = { requests: 80, milliseconds: 30 * 60_000, depth: 6 };
/** Overlapping circles cover each cell geometrically. Selection completeness is a separate rollout gate. */
export async function scanRydeArea(area: RydeArea, api: Pick<RydeBroker, 'query'>,
  limits = RYDE_SCAN_LIMITS, now = Date.now, onProgress?: (scan: RydeScan) => void): Promise<RydeScan> {
  if (!Number.isSafeInteger(area.saturationCount) || area.saturationCount < 1 || area.cellM < 250 || area.cellM > 5000 ||
    !area.rings.length || ![area.bounds.south,area.bounds.north,area.bounds.west,area.bounds.east].every(Number.isFinite) ||
    area.bounds.south >= area.bounds.north || area.bounds.west >= area.bounds.east) throw new Error('Invalid Ryde area');
  const began = now(), queue: Cell[] = [], found = new Map<string, RydeObservation & { observedAt: number }>();
  const dy = area.cellM / 111_195, dx = dy / Math.cos((area.bounds.south + area.bounds.north) / 2 * Math.PI / 180);
  if(!area.tiles && Math.ceil((area.bounds.north-area.bounds.south)/dy)*Math.ceil((area.bounds.east-area.bounds.west)/dx)>2000) throw new Error('Ryde area needs smaller refresh groups');
  if(area.tiles)queue.push(...area.tiles.map(bounds=>({bounds,depth:0})));
  else for (let south = area.bounds.south; south < area.bounds.north; south += dy) {
    for (let west = area.bounds.west; west < area.bounds.east; west += dx) {
      if (queue.length >= 500) throw new Error('Ryde area needs smaller independently refreshed groups');
      const bounds={south,west,north:Math.min(south+dy,area.bounds.north),east:Math.min(west+dx,area.bounds.east)};
      if (ringsMeetBounds(area.rings,bounds)) queue.push({bounds,depth:0});
    }
  }
  if(!queue.length)throw new Error('Ryde bounds do not meet the operating rings');
  let requests=0, unresolved=0;
  while (queue.length && requests < limits.requests && now()-began < limits.milliseconds) {
    const cell=takeNearest(queue,c=>c.bounds)!;
    const {south,north,west,east}=cell.bounds, latitude=(south+north)/2, longitude=(west+east)/2;
    const radius=Math.hypot((north-south)*111_195,(east-west)*111_195*Math.cos(latitude*Math.PI/180))/2000*1.1;
    const result=await api.query({cityId:area.cityId,latitude,longitude,radius}); requests++;
    if (result.query.cityId !== area.cityId || result.query.latitude !== latitude || result.query.longitude !== longitude || result.query.radius !== radius) {
      throw new Error('Ryde response query mismatch');
    }
    for (const row of result.scooters) {
      if (area.excludeBounds?.some(b=>boundsContainPoint(b,row.lat,row.lng)) || !boundsContainPoint(area.bounds,row.lat,row.lng) || (area.tiles && !area.tiles.some(b=>boundsContainPoint(b,row.lat,row.lng))) || !area.rings.some(r=>polygonContainsPoint(r,row.lat,row.lng))) continue;
      const at=result.observedAt*1000;
      if ((found.get(row.id)?.observedAt ?? 0) <= at) found.set(row.id,{...row,observedAt:at});
    }
    if ((result.returnedCount ?? result.scooters.length) >= area.saturationCount) {
      if (cell.depth >= limits.depth) unresolved++;
      else for (const [a,b] of [[south,latitude],[latitude,north]]) for (const [c,d] of [[west,longitude],[longitude,east]]) {
        const bounds={south:a,north:b,west:c,east:d};
        if(ringsMeetBounds(area.rings,bounds)) queue.push({bounds,depth:cell.depth+1});
      }
    }
    // Publish positive observations without certifying absence anywhere.
    const observations=[...found.values()];
    onProgress?.({observations,observedAt:observations.reduce((at,row)=>Math.min(at,row.observedAt),now()),requests,unfinished:queue.length+unresolved,complete:false});
  }
  const observations=[...found.values()];
  return {observations,observedAt:observations.length ? Math.min(...observations.map(r=>r.observedAt)) : began,
    requests,unfinished:queue.length+unresolved,complete:area.coverageValidated && queue.length+unresolved===0};
}

/** Compare like-for-like: reference scooters outside the published area are filtered intentionally. */
export function checkRydeReference(area: RydeArea, before: readonly RydeObservation[], after: readonly RydeObservation[],
  observations: readonly RydeObservation[]) {
  const last=new Map(after.map(row=>[row.id,row]));
  const stable=before.filter(row=>{
    const next=last.get(row.id);
    return next && Math.abs(row.lat-next.lat)<.00001 && Math.abs(row.lng-next.lng)<.00001;
  });
  const eligible=(row: RydeObservation)=>boundsContainPoint(area.bounds,row.lat,row.lng) &&
    area.rings.some(ring=>polygonContainsPoint(ring,row.lat,row.lng));
  const found=new Set(observations.map(row=>row.id));
  const missing=stable.filter(row=>!found.has(row.id));
  return {stationaryReference:stable.length,stationaryEligible:stable.filter(eligible).length,
    stationaryOutside:stable.filter(row=>!eligible(row)).length,stationaryMissing:missing.length,
    stationaryMissingEligible:missing.filter(eligible).length};
}

export function rydeVehicles(scan: RydeScan): Vehicle[] {
  return scan.observations.map(row=>({provider:'ryde',vehicle_id:`ryde-app:${row.id}`,lat:row.lat,lng:row.lng,
    battery:null,range_m:null,distance_m:null,deep_link:null,
    rental_uris:{ios:'https://new-web-platform.ryde.vip/app/ios.html',android:'https://new-web-platform.ryde.vip/app/android.html',web:null}}));
}
export async function collectRydeArea(area: RydeArea, api: Pick<RydeBroker,'query'>, productionPilot=false): Promise<SourceVehicles> {
  if (!area.geometryEvidence || (!productionPilot && (!area.coverageEvidence || !area.coverageValidated || !area.uptimeValidated || !area.uptimeEvidence))) throw new Error('Ryde coverage and uptime have not passed review');
  const collecting=productionPilot?{...area,coverageValidated:true}:area;
  const scan=await scanRydeArea(collecting,api,undefined,Date.now,partial=>currentCollection()?.progress(rydeVehicles(partial),[]));
  if (!scan.complete) throw new Error('Ryde scan is incomplete; preserve previous observations');
  // The oldest retained observation sets the feed's age. Partial views never delete an old snapshot.
  return {vehicles:rydeVehicles(scan),observedAt:scan.observedAt,stale:false};
}
/**
 * How often a group is swept while nobody looks at it, in its town's daytime (daytimeSweeps): every three
 * days, and every day in a city a visitor has opened within the week (RydeWatchedViews.looked). A visitor's
 * view is read on its own, within a minute, whatever the sweeps (rydeWatchedViews.ts): they keep the city
 * totals and the groups a wide view shows. Until 18 November 2026 every group was swept about every 16 hours
 * (936 minutes), day and night, some 420 reads an hour of which visitors' were 3%.
 *
 * A sweep by night is as good as one by day: on 18 November 2026 1,277 groups read between 01:00 and 08:00
 * and again by day held 30,157 scooters then and 30,026 after, the same in each country. Until then one was
 * made again at 08:00, as Lime's are (daytimeSweeps), and since the bridge had recovered from an outage by
 * night, every group was swept twice that day. A night ban's sweep is still made again at its end (feedCurfewEnds).
 */
export const RYDE_IDLE_INTERVAL_MS = 72 * 60 * 60_000;
export const RYDE_LOOKED_INTERVAL_MS = 24 * 60 * 60_000;
/**
 * How long past its three days a group may go without a sweep before it expires: two hours, as a Bird area and the
 * app maps (BIRD_IDLE_GRACE_MS), not ten minutes. Its sweep falls due three days after the last and the Mac's worker
 * reads it behind those queued before: on 1 December 2026 from 12:40 to 13:40 UTC the bridge completed 6 to 13 maps in
 * ten minutes instead of some 30 to 100, its launches failing on the datacenter addresses Ryde had stopped answering
 * (docs/ryde-bridge.md), and nine groups due then in Finland and Sweden expired ten minutes on and came back from 13:39
 * (SCOOTRADAR-CACHE-66). It
 * changes no sweep's turn, only when one late is told as stopped and its scooters leave the map.
 */
export const RYDE_IDLE_GRACE_MS = 2 * 60 * 60_000;
/** How long after a visitor's read of a city its groups are swept every day. */
export const RYDE_LOOKED_MS = 7 * 24 * 60 * 60_000;
const RYDE_TIME_ZONES: Record<RydeArea['country'], string> = { NO: 'Europe/Oslo', SE: 'Europe/Stockholm', FI: 'Europe/Helsinki', DE: 'Europe/Berlin' };

export interface RydeRuntimeConfig { token: string; areas: string; productionPilot: boolean }
export function loadRydeRuntimeConfig(path=process.env.RYDE_BRIDGE_CONFIG_PATH ?? join(dirname(process.env.SCOOTER_SNAPSHOT_PATH ?? '/data/scooters.json'),'ryde-bridge.json')): RydeRuntimeConfig | undefined {
  if(process.env.RYDE_BRIDGE_TOKEN)return {token:process.env.RYDE_BRIDGE_TOKEN,areas:process.env.RYDE_BRIDGE_AREAS ?? '',productionPilot:false};
  let stat;
  try{stat=statSync(path);}catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')return undefined;throw error;}
  if(!stat.isFile() || stat.size>4096 || (stat.mode&0o077))throw new Error('Ryde bridge config must be a private 0600 file');
  const config=JSON.parse(readFileSync(path,'utf8'));
  if(config.version!==1 || typeof config.token!=='string' || config.token.length<32 || typeof config.areas!=='string' || typeof config.productionPilot!=='boolean')throw new Error('Invalid Ryde bridge config');
  return config;
}

export function withRydeAppCollectors(feeds: CollectableScooterFeed[], broker: RydeBroker | undefined,
  enabled = process.env.RYDE_BRIDGE_AREAS ?? '', areas = catalog.areas as unknown as RydeArea[],
  systems: readonly RegionalScooterSystem[] = [], productionPilot=false,
  looked: (areaId: string) => boolean = () => false): CollectableScooterFeed[] {
  if(!broker || !enabled)return feeds;
  const selected=new Set(enabled.split(',')),byArea=new Map(areas.map(a=>[a.id,a]));
  if(!selected.has('*'))for(const id of selected)if(!byArea.has(id))throw new Error(`Unknown reviewed Ryde area: ${id}`);
  for(const area of areas.filter(a=>selected.has('*') || selected.has(a.id))){
    if(!area.geometryEvidence || (!productionPilot && (!area.coverageValidated || !area.coverageEvidence || !area.uptimeValidated || !area.uptimeEvidence)))throw new Error('Unreviewed Ryde area enabled');
  }
  const regions=new Map(systems.filter(s=>s.rydeAppArea).map(s=>[`${({NO:'norway',SE:'sweden',FI:'finland',DE:'germany'} as Record<string,string>)[s.country]}:${s.id}`,s]));
  return feeds.map(feed=>{
    const system=regions.get(feed.id);if(!system || (!selected.has('*') && !selected.has(system.rydeAppArea!)))return feed;
    const area=byArea.get(system.rydeAppArea!);if(!area)throw new Error('Missing Ryde market geometry');
    const excludeBounds=systems.filter(s=>s.country===area.country && s.provider==='ryde' && !s.rydeAppArea).flatMap(s=>s.areas?.map(a=>a.bounds) ?? [s.bounds]);
    // Its old positions go after 3 hours, not when a scan is due: a read of the view lists only its
    // circle, and in a wide view of Augsburg on 7 November 2026 82 scooters stood faded 13 hours old.
    const timeZone=RYDE_TIME_ZONES[area.country];
    const daily={intervalMs:RYDE_LOOKED_INTERVAL_MS,phase:daytimeSweeps(feed.id,timeZone,RYDE_LOOKED_INTERVAL_MS).idlePhase};
    // By day, but a sweep by night is not made again at 08:00, as Lime's is: Ryde's map shows the same by night.
    return {...feed,paced:true,keepsIdleTurns:true,idleIntervalMs:RYDE_IDLE_INTERVAL_MS,idleGraceMs:RYDE_IDLE_GRACE_MS,idlePhase:daytimeSweeps(feed.id,timeZone,RYDE_IDLE_INTERVAL_MS).idlePhase,
      idleSooner:()=>looked(area.id)?daily:undefined,watchMs:2*60_000,worker:broker,lastSeenMaxAgeMs:LAST_SEEN_MAX_AGE_MS,
      collect:()=>collectRydeArea({...area,tiles:system.rydeMapTiles,excludeBounds},broker,productionPilot)};
  });
}
