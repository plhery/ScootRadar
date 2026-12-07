# Dott anonymous map adapter

Verified 24 October 2026 against the publisher-signed Android 2.252.0 APK
(build 12863) and fresh, signed-out map calls. The user explicitly authorized
using this route for regions missing from GBFS on that date.

## Coverage

The app exposed 248 region outlines. A single bounded check of each of the
206 candidate regions outside Switzerland, with two concurrent calls, found
167 nonempty scooter regions and 72,276 scooters. The rough initial
classification used bounding-box centres; Abu Dhabi and Dubai were actually
already covered and were removed from the candidates after checking the
vehicle positions. Switzerland continues to use its existing national feeds,
whose scooters stand since 28 October 2026 where the rider map puts them
(`server/swissAppMaps.ts`, DATA_SOURCES.md): Zürich, Basel, St. Gallen,
Romanshorn and Rorschach, whose regions held as many scooters as the national
feeds. The rider map gives no battery; a scooter takes the national feed's
where one stands on it.

The catalog adds 157 app-backed regions and 69,570 scooters from that sweep:

| Country | App regions |
| --- | ---: |
| Austria | 11 |
| Germany | 63 |
| Spain | 3 |
| Finland | 20 |
| Greece | 2 |
| Hungary | 5 |
| Italy | 16 |
| Poland | 37 |

Dott left Hungary in November 2026, and its five Hungarian regions were
retired on 1 December ([Hungarian feeds](hungarian-scooter-feeds.md)), with
Piraeus, empty from 2 November ([Greek feeds](greek-scooter-feeds.md)).

Bochum was also live again through public GBFS and uses that richer source.
Previously excluded small Norwegian, Saudi and Emirati fleets retain their
existing audit decisions. Paris's single scooter was excluded: the city's
shared-scooter service is closed. Empty app regions, including all checked
British, Belgian, Danish and Dutch candidates, were not added. Catalog
region ids are exact app ids; city names were reviewed to avoid using a
suburb returned for the centre of a large bounding box as the city name.
Two separate Szczecin regions count under the same city.

On 8 November 2026 the map was read over a box of about 8 km around each
of the 110 places on Dott's [locations page](https://ridedott.com/locations/)
that no catalog region held (Switzerland aside). 100 held no Dott scooter,
among them 38 of the 39 Polish ones (Łódź, Toruń, Elbląg, Słupsk, Kalisz and
the Baltic resorts), Frankfurt, Kassel, Lübeck, Wuppertal, Copenhagen and its
suburbs, Murcia, Lorca, Ibiza, Lanzarote, Genova, Catania, Eindhoven and
Groningen. The scooters at Markdorf, Quartu Sant'Elena, Salzgitter, Straszyn
and Pörtschach belong to regions already read, and the map shows them. The rest
are regions left out on purpose: Ras Al Khaimah (4), Malvik (14) and Melhus
(13) ([coverage gaps](coverage-gaps.md)), Ghent, whose feed lists
e-bikes (2 scooters on the map), and Aubervilliers (1). The locations page
names many towns where the map held none, so the regions on the map, not the
page, decide what the catalog reads.

## Protocol and collection

The cache uses Node 26, matching the project's toolchain. Dott's frontend
answers an HTML 404 to some TLS handshakes and has changed which. At first,
Node 24 and Node 26 Linux images with OpenSSL 3.5 got it with their default
handshake, which offers TLS 1.2 and 1.3, while TLS 1.2 alone completed a full
Hamburg sync on Netcup (3,548 scooters). From about 16:30 UTC on 7 December
2026 TLS 1.2 got it too, from the Mac as from Netcup, and the default
handshake still did from the cache, while one offering TLS 1.3 alone completed
a full Zurich sync from the production cache (584 vehicles). The client
therefore offers TLS 1.3 only. This transport setting is limited to Dott; no
proxy, credentials, extra runtime dependency or request-signing workaround is
needed. When the feeds report `Dott map HTTP 404` again, compare the three
handshakes (TLS 1.2 only, 1.3 only, both) from inside the cache container: the
Mac's OpenSSL 4 succeeds where Linux's OpenSSL 3.5 does not.

`server/dottApp.ts` opens a bidirectional HTTP/2 gRPC watch at
`https://rider.api.ridedott.com/ridedott.rider.v1.Vehicles/WatchAvailableVehicles`.
No authorization header, rider account, API key or attestation token is used.
The request carries the Android client metadata, a random device id, map
view `1`, the region's bounds and vehicle types `1` (electric kick scooter)
and `2` (e-bike) since 30 November 2026 ([E-bikes](#e-bikes)); before, type
`1` alone.

The protobuf fields verified in the APK are:

| Message | Fields |
| --- | --- |
| Request | view `1`, bounding box `2`, packed vehicle types `3`: scooter `1`, e-bike `2` |
| Bounding box | northeast `1`, southwest `2`; points have latitude `1`, longitude `2` as doubles |
| Response oneof | changed vehicle `1`, removed vehicle `2`, synchronization status `3` |
| Changed vehicle | vehicle `1` |
| Removed vehicle | id `1` |
| Vehicle | id `1`, point `2`, type `3`, region id `5` (in the stream, `6` and `7` repeat the type) |
| Synchronization | status `1`: synchronized `1`, synchronizing `2` |

Changes replace by vehicle id and removals delete by id. A new synchronizing
status clears accumulated state. Only a synchronized status completes the
snapshot, including an empty one; ending or timing out earlier fails it.
Streams close after synchronization and have a 20-second deadline, a 1 MiB
frame limit and a 16 MiB response limit. Collections start at most twice a
second, with at most two streams to the host under the cache scheduler.

Only types `1` and `2`, the exact catalog region and positions inside the
reviewed bounds are published: the e-bikes, `vehicle_type` `"ebike"`, are
shown in beta to a reader asking for bikes (docs/bikes-beta.md). Vehicles in
adjacent regions are excluded.
The source reports no charge, range, pricing, vehicle-specific rental links,
parking, zones or position timestamp. Charge and range remain unknown; the
completed sync is the observation time, so upstream position age cannot be
independently established. Since 29 October 2026 the card's **Open in Dott**
opens Dott's app on `https://v.ridedott.com/`, which the app claims on iOS and
Android; without the app, a phone goes on to ridedott.com, whose page links
both stores (`data/providers.json`).
The usual 15-minute snapshot expiry still applies after errors.

The adapter is limited to the Node cache. It is not imported into the
Cloudflare Worker, and app endpoint URLs are never fetched as GBFS discovery,
parking or zones. `scripts/check-french-feeds.mjs` loads the same collector
for app-backed entries, so the catalog audit checks their actual protocol.

Helsinki, Espoo and Vantaa use the existing weekend-night notice system:
Helsinki Friday/Saturday 23:00–05:00; Espoo and Vantaa 00:00–05:00.
Their municipal boundaries are OpenStreetMap's, simplified to within 100 m
and credited under ODbL. Helsinki, Espoo and Vantaa also close on Vappu night, since 29 October 2026 on the map too ([holiday nights](curfew-holiday-nights.md)).
Sources: [Helsinki](https://www.hel.fi/en/urban-environment-and-traffic/cycling/electric-scooters),
[Espoo](https://www.espoo.fi/en/transport-and-streets/sustainable-forms-transport),
[Vantaa's 2026 permit terms, §6.1](https://www.vantaa.fi/sites/default/files/document/Vantaa-mikroliikennelupa-ehdot-2026.pdf).

### E-bikes

On 30 November 2026 three streams were read over a box of about 2 × 2 km
around Munich's Marienplatz, whose public feed (`dott_de_munich`) lists
Dott's scooters and e-bikes:

- **No types named:** 135 vehicles, all type `1`, each on one of the public
  feed's scooters by position (median 0 m; the two share no ids). None of its
  51 free-floating e-bikes in the box came back: the server gives scooters
  alone.
- **Types `1` to `6`:** refused whole, gRPC status 3,
  `"types[3]" must be one of [0, 1, 2, 3]` (the same for `[4]` and `[5]`).
- **Types `1`, `2` and `3`:** 135 of type `1` and 52 of type `2`, none of
  type `3`, all in region `roA7iFDkyVy83lEiTvTN`. The public feed held 135
  `dott_scooter` and 52 `dott_bicycle` (`electric_assist`, none at a
  station) in the box: each type `1` stood on a scooter and each type `2` on
  an e-bike, median 0 m, all within 15 m. Fields `6` and `7` of a vehicle
  give its type again; `4` and `8` held the same values on all 187.

So type `2` is the e-bike, and the collector asks for `1` and `2`. Type `3`
held nothing there and stays unasked: it may be a moped (Dott took over
TIER, which ran them), which the map would show as a bike, and a type past
`3` has the whole stream refused. The map gives an e-bike no charge, range or price, so
it has none: never a scooter's battery range nor the listed scooter price
(docs/bikes-beta.md). In the Swiss towns its e-bikes take only a national
bike's attributes (`mergeAppMap`), and none where the national feed lists
none. The region filter keeps a box's e-bikes from being shown twice where
it meets a town read from a public feed, as for scooters.

### Towns inside a region

A region can span several towns. As for Voi in North Rhine-Westphalia, a
region's towns are those where at least about 20 of its scooters stand, by
the municipalities' OpenStreetMap outlines, and each town's bounds are its
outline plus about 1 km, here kept inside the region's own box, which the
collector asks for. Counted on the night of 24 to 25 October 2026:

- **Oberhausen** (`kEhECXiFquicoB3acJuH`): 239 scooters in Oberhausen and 301
  in Mülheim an der Ruhr, which all counted under Oberhausen. The region
  reaches no further south than 51.4075°, so the box was not widened.
  Mülheim's outline also drops Voi's few scooters there (9): Voi Duisburg /
  Oberhausen's operating area stops at the town line, and its feed's global
  rule allows no ride to start outside it.
- **Torino** (`C5CS6ie5FIim6JaKNx68`): of 1,789, Torino 1,216, Settimo
  Torinese 123, Moncalieri 122, Collegno 120, Nichelino 100, Rivoli 60,
  Grugliasco 24 and Borgaro Torinese 18 (18 again in a second count);
  Venaria Reale's 6 count under the nearest of these towns.
- **Estepona** (`O1pKEippkF1p2L7JNk0H`): named Marbella until 31 October
  2026, when all 153 of its scooters stood in Estepona, none east of about
  5.1° W, and Dott's [locations page](https://ridedott.com/locations/) listed
  Estepona and not Marbella. The box, which ran east to 4.5935° W, past
  Marbella as far as Fuengirola, now stops at Estepona's outline plus about
  1 km.
- **Sindelfingen** (`IUACuXnotjY7IOBTqrh4`): of 156 on the night of 28 to 29
  October 2026, 86 stood in Böblingen, south of 48.697°, all counted under
  Sindelfingen until then. The box is split there, as Voi's is. Its west edge,
  8.972°, is the region's own: Maichingen station (8.9696°) lies just outside,
  and the westernmost scooter stood at 8.9771°, by Maichingen Nord station.
- **Ludwigshafen am Rhein** (`oK3T6A7SFjqdO9VkywPD`): of 911 on the afternoon
  of 8 November 2026, 733 stood in Mannheim, across the Rhine, and 172 in
  Ludwigshafen, all counted under Ludwigshafen until then; Ilvesheim's 5 and
  Frankenthal's 1 count under the nearest of these towns. The two areas
  overlap between the Rhine's banks plus 1 km, as Bolt's and Voi's do there,
  so a scooter in between counts under the nearer town centre.

### Widened boxes

On 27 October 2026, Dott's map read over larger boxes held scooters of the
Hamm and Chemnitz regions beyond the catalog's boxes, which were widened to
take them:

- **Hamm** (`NDsP0p9CJQvEohJVv9u3`): from 51.6517–51.7214 N, 7.7216–7.934 E
  to 51.625–51.735 N, 7.68–7.98 E. Of 379 scooters, 7 stood outside the old
  box: five to the south, about Pelkum and Herringen, one on its western edge
  and one to the north. None stood east of 7.89° E, nor south of 51.639° N
  between 7.67° and 7.87° E.
- **Chemnitz** (`aweJXIje7a6tmeQ402CL`): from 50.7881–50.8627 N,
  12.868–12.975 E to 50.76–50.89 N, 12.82–13.02 E. Of 34, 7 stood outside
  the old box, on every side.

Dott answered most other boxes asked for that morning from the audit machine
with gRPC status 3 (invalid argument), the larger ones for these towns and
then the boxes above too, so Solingen's and Budapest's boxes stand
unchecked: Burg and Müngsten, and Budapest's districts XVI to XVIII, XXII
and XXIII, lie outside them. No more boxes were asked for once it refused.

## Official access and email

Dott documents authenticated partner GBFS through
[Partner Integrations](https://ridedott.dev/docs/services/gbfs/introduction/),
with [signed JWT credentials](https://ridedott.dev/docs/services/gbfs/guides/authentication/)
and per-region access. A supported integration should request these
credentials and explicit permission for public display and caching.

The Dott-published [Belgian national transport-data listing](https://transportdata.be/fr/dataset/dott)
names Dunya Kirkali, **dunya@ridedott.com**, as its GBFS contact (metadata
updated 18 December 2024). That is a published data contact, not a verified
current Partner Integrations mailbox. Dott's current
[imprint](https://ridedott.com/imprint/) lists **support@ridedott.com**;
ask it to route the request if the data contact no longer handles it.

Suggested email, not sent:

> Subject: ScootRadar — request for official Dott GBFS access
>
> Hello Dott team,
>
> I run ScootRadar (https://scootradar.com), a map that helps riders find
> shared e-scooters and open the operator's app to rent them. Could you put
> me in touch with Partner Integrations about official GBFS access across
> Dott's operating regions?
>
> We would display available scooter positions with Dott attribution and
> links to your app. Our server keeps the latest snapshot, normally
> refreshing a region every 20 minutes, or every minute while viewed;
> individual positions expire after 15 minutes. We do not handle rider
> accounts, bookings or payments.
>
> Could you confirm the credentials, permitted regions, rate limits and
> terms for public display and this short-lived caching? We would also
> welcome pricing, parking and geofencing feeds where available.
>
> Thank you.

## Verification

Fresh automated HTTP/2 retrieval completed for all 206 candidate regions.
The first Hamburg check returned 3,551 scooters; counts changed slightly in
the subsequent sweep. Production collector logic was checked against the
local HTTP/2 test server for fragmented frames, resets, changes, removals,
empty maps, incorrect region/type/bounds, malformed data, incomplete streams,
deadlines, HTTP/gRPC failures and connection cleanup. Actual deployment is
separate from these local and upstream checks. The exact Node 26 Alpine
production runtime was also checked on Netcup before committing.
