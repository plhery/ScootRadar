/**
 * The one request of the daily live contract (scripts/check-live-contract.mjs, .github/workflows/live-contract.yml): the
 * scooters of the middle of Zürich, path and query as the script sends them. GitHub runs it from another address each
 * day, so this request, whole and unchanged, may come with our audit token from anywhere, up to 3 times a day, before
 * the alert "audit token used from elsewhere" (auditPlaces.ts). No import here: the script runs without the app's
 * packages and paths.
 */
export const DAILY_CHECK_REQUEST = '/api/scooters?south=47.36&west=8.52&north=47.39&east=8.57';
