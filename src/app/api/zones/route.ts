import { NextRequest, NextResponse } from 'next/server';
import { feedLeft } from '@/lib/departedProviders';
import { coverageIntersects } from '@/lib/feedCoverage';
import { rateLimitAllows } from '@/lib/rateLimit';
import { isBikesOnlyFeed } from '@/lib/regionalScooterSystems';
import { discoverCollectableFeeds } from '@/lib/scooterFeeds';
import { parseScooterQuery } from '@/lib/scooterQuery';
import { feedPaused } from '@/lib/seasonalPauses';
import { fetchFeedZones } from '@/lib/zoneFeeds';
import { zoneQueryError, zoneResponse, zonesForAll } from '@/lib/zones';

// Where the cache serves the map (worker.ts), it answers this too; here the feeds are read
// directly, as /api/scooters does without it, for development.
export async function GET(request: NextRequest) {
  const headers = { 'Cache-Control': 'private, no-store' };
  if (!await rateLimitAllows(request, 'SCOOTER_API_RATE_LIMITER')) {
    return NextResponse.json({ error: 'Too many scooter requests. Please try again shortly.' },
      { status: 429, headers: { ...headers, 'Retry-After': '60' } });
  }
  const parsed = parseScooterQuery(request.nextUrl.searchParams);
  const error = parsed.ok ? zoneQueryError(parsed.zoom, parsed.query.bounds) : parsed.error;
  if (!parsed.ok || error) return NextResponse.json({ error }, { status: 400, headers });
  const { query } = parsed;
  if (query.outsideCoverage) return NextResponse.json(zoneResponse([], query.bounds, { pending: false }), { headers });
  try {
    const inView = (await discoverCollectableFeeds()).filter(feed => !feedLeft(feed.id, Date.now()) && !feedPaused(feed.id, Date.now()) &&
      (!query.providers || query.providers.has(feed.provider)) && coverageIntersects(feed.coverage, query.bounds));
    const alone = inView.filter(feed => !isBikesOnlyFeed(feed)).length <= 1;
    const zones = await Promise.allSettled(inView.filter(feed => feed.zoneSource)
      .map(feed => fetchFeedZones(feed.id, feed.provider, feed.zoneSource!)));
    return NextResponse.json(zoneResponse(
      zonesForAll(zones.flatMap(result => result.status === 'fulfilled' ? result.value : []), alone), query.bounds, { pending: false, unavailable: zones.some(result => result.status === 'rejected') }), { headers });
  } catch (failure) {
    console.error(JSON.stringify({ event: 'zones_api_failure', message: failure instanceof Error ? failure.message : String(failure) }));
    return NextResponse.json({ error: 'Zones are temporarily unavailable.' }, { status: 503, headers: { ...headers, 'Retry-After': '30' } });
  }
}
