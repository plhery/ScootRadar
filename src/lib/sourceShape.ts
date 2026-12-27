// The readers of a docked share's own station list, where it has no GBFS feed we can read (Malmö by bike's, Le Vélo par
// TBM's) or where it is read first (NS's list of OV-fiets' locations), and of CROW's list of the Netherlands' shared
// vehicles, count each answer whose shape they don't know: a list gone, a field renamed so that nothing reads. The cache
// gives the counts as scootradar_source_shape_errors_total, by reader, which Grafana's "ScootRadar source changed shape"
// watches (observability/grafana-alerts/scootradar-alerts.json): the reader then needs looking at, as the source's owner
// changed it without a word, which a GBFS feed's would not do.

const shapeErrors = new Map<string, number>();

/** A reader in the counts from the start, at 0, so that its first error is an increase. */
export function watchSourceShape(reader: string): void {
  if (!shapeErrors.has(reader)) shapeErrors.set(reader, 0);
}

/** An answer whose shape the reader doesn't know, counted: the error its validation throws. */
export function sourceShapeError(reader: string, message: string): Error {
  shapeErrors.set(reader, (shapeErrors.get(reader) ?? 0) + 1);
  return new Error(`${reader}: ${message}`);
}

/** The answers of an unknown shape since the start, by reader. */
export const sourceShapeErrors = (): ReadonlyMap<string, number> => shapeErrors;
