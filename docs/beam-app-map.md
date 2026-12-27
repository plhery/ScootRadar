# Beam rider map

Beam's standing scooters are collected from the authenticated map of the
unmodified official Android app, `com.escooterapp` 2.67.0 / 296145. The user
completed Google sign-in on 24 October 2026. The prior
[app investigation](jet-whoosh-beam-luup-app-maps.md#beam) records the verified
publisher certificate and signed-out refusals.

## Coverage and data

The reviewed catalogs contain 52 collection regions: 11 in Australia, nine in
Malaysia (Penang, empty from 25 October 2026, was retired on 1 December), 27 in
South Korea (Pyeongtaek, empty from 27 November 2026, was retired on 15
December) and five in Türkiye. Some app regions combine towns or campuses, so
these are collection regions rather than 52 municipal fleets.
South Korea's are named after the municipalities they stand in, as the other
Korean operators' towns are, with Beam's names kept as aliases (see
[the Korean guide](south-korean-scooter-feeds.md#beam)). The initial complete samples contained 44,585 standing scooters. Counts are
observations, not expected fleet totals. Country notes list the reviewed feeds
for [Australia](australian-scooter-feeds.md), [Malaysia](malaysian-scooter-feeds.md),
[South Korea](south-korean-scooter-feeds.md) and [Türkiye](turkish-scooter-feeds.md).

`server/beamApp.ts` reads `POST https://gateway.ridebeam.com/query`:

```graphql
query($indexes: [String]!) {
  vehiclesByH3(indexes: $indexes) {
    id latitude longitude batteryLevel formFactor cityId
  }
}
```

A Beam access token in `Authorization: Bearer …` and numeric `latitude` and
`longitude` headers suffice, including from Netcup's Node 26 cache runtime.
The location headers are required: a valid rider token without them returns
`Invalid location`. No device fingerprint, app signing key, attestation or
Google token is needed by the collector.

`ESCOOTER` becomes a scooter and, since bikes came in beta
([bikes-beta.md](bikes-beta.md)), `EBIKE` a bike of `vehicle_type` `"ebike"`,
with its charge; mopeds, seated scooters and the observed unclassified empty
form factor are excluded. Markers use stable `beam:<numeric id>` identities,
one id space for every form factor, coordinates and percentage charge. Range,
price and per-vehicle rental links remain unknown: since 23 December 2026 a card's
Open in opens Beam's app on `deeplink.ridebeam.com`, which it claims and which sends
a phone without it to its store. Each response is filtered
by the reviewed `cityId` and bounds, because overlapping H3 cells also contain
neighboring regions' scooters. An unknown nonempty form factor fails the
collection instead of silently replacing its map. A standing scooter whose id,
city or position is malformed is left out and logged as
`beam_scooters_malformed`, with its first wrong field; the collection fails
only when every scooter is, as a change of Beam's format would make them,
whatever bikes stand. A malformed bike is left out alone, neither logged nor
counted. A charge outside 0 to 100 is unknown.

Each city's reviewed envelope is covered by overlapping resolution-8 H3 cells,
including cells crossing its boundary. Batches contain at most 500 cells. Eight
regions use reviewed disjoint operating envelopes to avoid querying large
empty gaps between campuses or towns; Johor's 193 cells replace a 21,168-cell
rectangle. The envelopes come from the app's operating polygons, with a small
margin. The union is limited to 10,000 cells and a sweep has a 90-second
budget. All batches must succeed before publication; errors, failed batches
and malformed GraphQL replies leave the last complete snapshot intact.

Requests start at least two seconds apart across all regions, those of a region
someone looks at too, as bursts returned empty maps at the first startup (below);
for two days from 8 November 2026 a minute's worth, 30, could start at once. HTTP 429 honors
`Retry-After`; rejected authentication gets one renewal and retry, then a
one-minute cooldown. Responses have streaming size limits and deadlines.
The scheduler reads an idle region once a day, between 08:00 and 21:00 there
(`APP_MAP_IDLE_INTERVAL_MS`), and a watched region every minute.

The discovery sweep reviewed 198 non-test candidate regions. Regions with no
standing scooters, retired/test entries and unresolved service areas are not
published. The sampled New Zealand, Thailand, Indonesia and US regions were
empty. These observations do not establish that the operators have permanently
left those markets. The public region list alone is not evidence of operation.

Neuron's vehicles are a query of their own, below, and never in Beam's answer.

Zones and parking guidance are not published yet. In particular, `CityGlobal`
is a no-go mask containing holes for many service areas, not an ordinary local
no-go polygon; publishing it as one would misrepresent the service area.

## Neuron

Beam and Neuron have been one company since September 2025, and the same map
lists Neuron's vehicles when `vehiclesByH3` is given `isNeuron: true`, an
argument Beam's app never sends. The user took the risk to Beam's account on
26 December 2026, "in Brisbane or anywhere", and Neuron is on the map with it,
under its own name and colour, with ids of its own (`neuron:<numeric id>`).
Its regions are `neuron_au_*` in `data/australian-scooter-feeds.json`, with
Beam's city id in `beamAppCity`; `server/beamApp.ts` asks for Neuron's
vehicles where the region's `provider` is `neuron`, in the same pace and with
the same session.

The full sweeps of 26 December 2026, from Netcup at 17:47 UTC:

| Town | City id | Scooters |
| --- | ---: | ---: |
| Brisbane | 6570 | 2,621 |
| Adelaide | 7089 | 573 |
| Townsville | 6665 | 411 |
| Rockhampton | 1708 | 250 |
| Wollongong | 2117 | 227 |
| Bundaberg | 3165 | 213 |
| Busselton, with Dunsborough | 6621 | 209, and one e-bike |
| Port Phillip, with Hobsons Bay | 20 | 208 |
| Yeppoon | 2124 | 96 |

- **Apart from Beam's.** In ten towns asked both ways, no id, code or position
  was in both answers. Adelaide has both brands: 468 of Beam's, 574 of
  Neuron's. The other eight had none of Beam's, and Darwin none of Neuron's.
- **Where it is not.** Five kilometres around the centres of 85 other places held
  none: Neuron's former towns in New Zealand, Canada and the United Kingdom,
  the rest of Australia, and Beam's cities in Asia and the United States.
- **The rider's place counts.** The answer depends on the `latitude` and
  `longitude` headers. At 04:46, 04:53 and 04:58 in Wollongong, a rider said to
  stand there was given no scooter, one in Brisbane 224 and one in Sydney 220; at
  05:00:09 the first was given the 224 too. The next midnight, that rider was
  given 200 at 23:59:20 and none at 00:00:10, one in Brisbane 200 and 201. Hire
  is closed there at night
  ([Australia's guide](australian-scooter-feeds.md#night-bans)). The collector
  sends the region's own centre, so a closed town empties on the map as it does
  for its riders.
- **Bounds.** Each is Neuron's service area, from the public `geoFences` around
  the town, and every vehicle of the sweep, with about a kilometre to spare.
- **No link.** Neuron's app (`Neuron.NeuronApp`, `com.hhyu.neuron`) was updated
  in December 2026 and still rents them; no web address it claims was found, so
  Open in opens its store page.

## Private session

The Node cache reads `/data/beam-session.json`, mode 0600, owned by UID 1000.
`BEAM_SESSION_PATH` overrides the path. Its private structure is:

```json
{"version":1,"userId":123,"authToken":"<Beam access token>","refreshToken":"<Beam refresh token>"}
```

Neither token nor the actual user id belongs in Git, a public catalog, a Worker
variable or a build argument. The collector requires no Google credentials,
phone number, SMS code, profile, payment or trip data.

The observed Beam access tokens last 30 days. Five minutes before expiry, or
once after the server rejects a token, the collector calls:

```graphql
mutation($userId: Int, $refreshToken: String!) {
  refreshToken(userId: $userId, refreshToken: $refreshToken) {
    authToken refreshToken
  }
}
```

Concurrent readers share one renewal. Both returned tokens are saved atomically
with mode 0600, so refresh-token rotation survives restarts. Renewal checks the
access token's account id and expiry. Upstream authentication bodies and
request errors are not logged. A revoked session requires another official-app
sign-in and replacement of the private file, followed by a normal CI-gated
restart. The Android emulator does not need to stay running.

The current Android sign-up flow offers Google. Phone verification is routed
to an existing-account-only mutation while Google SSO is enabled; an
unregistered number returns `No account found` without sending an SMS.
There is no shared rider token or guest login in the app files. Beam, Neuron
and partner vehicle queries all returned `Unauthorized` signed out; regions,
zones and parking counts are separate public reads.

## Verification

Authenticated map reads and refresh-token renewal succeeded from the Mac and
from the running production Node 26.12.1 container. A correct Darwin cell
returned 115 standing scooters from Netcup. Early renewal also succeeded;
the observed refresh token did not rotate. The saved runtime file is mode
0600 and survives normal cache deployments. The compiled collector also completed
a full Darwin read from that runtime, returning 706 standing scooters.

The first production startup also returned transient empty maps late in its
initial burst; complete rereads of the same Korean regions returned scooters.
The shared request pacing was reduced to two seconds to keep startup sweeps
gentle. No particular upstream rate-limit threshold is inferred from those
empty responses.

All 54 raw city samples pass the production parser. Repeated complete city
reads found 144 moved scooters in Darwin, 122 in Kuala Lumpur, 138 in Seoul,
ten in Johor and 789 in Antalya; the first Seoul sweep was also
repeated in 100-cell batches to check the 500-cell batch's completeness.
Tests cover H3 boundary coverage, disjoint areas, standing-scooter and geographic
filtering, complete sweeps, renewal/rotation across restarts, concurrent
readers, token rejection, rate limits, invalid replies, size bounds and
secret-safe failures. APKs, decompiled code, raw responses and credentials stay
outside the repository.
