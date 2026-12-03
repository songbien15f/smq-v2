/**
 * The suburb wind-region entry point — deliberately **not** part of `@sq/core/domain`.
 *
 * The generated table is ~347 KB of ABS/GA data. Re-exporting it from the domain barrel put it in the
 * Guest page's browser bundle (measured: +225 KB of JS), because the barrel is what every front-end
 * imports. The API is the only reader, so it imports this entry instead
 * (`@sq/core/suburbs`), and `tsup` emits it as its own file — the same reason `branding` and
 * `quoteFile` have their own entries.
 */

export { estimateSuburbWindRegion, normaliseSuburbName } from './suburbWindRegion';
export type { GuestWindRegion } from './windRegion';
