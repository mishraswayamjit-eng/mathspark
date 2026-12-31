/**
 * The question lookup (`./lookup`: figures, narration and content fixes),
 * loaded on first use instead of when a route's module loads.
 *
 * `./lookup` pulls in about 8 MB of JSON (figures.json 2.6 MB, speech.json
 * 4.8 MB, fixes.json 0.5 MB). Imported statically, all of it is evaluated
 * before the route's handler can start, so on a cold start the database reads
 * wait behind it. Loaded through here, the route starts its database reads
 * first and the JSON is evaluated while they are in flight. Once loaded it
 * stays loaded (one evaluation per server instance, as before).
 *
 * What a question looks like when served is unchanged: the same `withVisual`.
 * Server only, like `./lookup`.
 */

type Lookup = typeof import('./lookup');

let loading: Promise<Lookup> | null = null;

/** The lookup module, loaded once. A failed load is not kept, so the next request tries again. */
export function loadLookup(): Promise<Lookup> {
  if (!loading) {
    loading = import('./lookup').catch((err: unknown) => {
      loading = null;
      throw err;
    });
  }
  return loading;
}

/**
 * Starts loading the lookup on the next turn of the event loop, so that
 * database reads started just before this call have been sent first; the
 * JSON is then evaluated while they wait for their answers.
 */
export function loadLookupSoon(): Promise<Lookup> {
  return new Promise<void>((resolve) => setTimeout(resolve, 0)).then(loadLookup);
}
