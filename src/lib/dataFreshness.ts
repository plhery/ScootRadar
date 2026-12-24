/** Maximum age of individual scooter positions, measured from the source timestamp. */
export const VEHICLE_MAX_AGE_MS = 15 * 60_000;

/**
 * How old a slow feed's last positions may be to stand, faded, where its scooters were last seen
 * while it is collected again, when the cache gives it no age of its own (lastSeenMaxAgeMs in
 * server/scooter-cache.ts): an app map's is its idle interval and grace, a day and two hours, Lime's,
 * swept every three days where nobody looks, three days. Ryde's is this one.
 */
export const LAST_SEEN_MAX_AGE_MS = 3 * 60 * 60_000;

/**
 * As old as the last positions of a feed whose file stands still at times (standsStill in scooterSnapshots.ts) may be to
 * stand faded, Pick-e-Bike's in Basel alone. From 23 December 2026 02:52 UTC to the 24th 09:30 its file stood still ten
 * times for over half an hour, once for 7 hours: with 3 hours the map had its bikes, live or faded, 77 % of the time,
 * with 8 it would have all of it. Of its bikes, 28 % had gone or moved over 50 m by day after 3 hours and 33 % after 7,
 * 5 % by night after 3: back to 3 hours should over 40 % have by day.
 */
export const STANDS_STILL_MAX_AGE_MS = 8 * 60 * 60_000;

/** Parking availability expires independently of scooter positions. */
export const PARKING_MAX_AGE_MS = 5 * 60_000;
